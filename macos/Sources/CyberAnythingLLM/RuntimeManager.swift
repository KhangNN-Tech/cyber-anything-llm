import Foundation
import CryptoKit

enum RuntimeError: LocalizedError {
    case invalidManifest
    case downloadFailed(String)
    case checksumMismatch(expected: String, actual: String)
    case extractionFailed(String)
    case invalidArchiveLayout
    case prismaGenerateFailed(String)
    case migrationFailed(String)
    case missingExistingComponent(String)
    case startupHealthCheckFailed
    case cancelled

    var errorDescription: String? {
        switch self {
        case .invalidManifest:
            return "Could not parse latest.json from GitHub Releases."
        case .downloadFailed(let msg):
            return "Download failed: \(msg)"
        case .checksumMismatch(let expected, let actual):
            return "Checksum mismatch (expected \(expected.prefix(12))..., got \(actual.prefix(12))...)."
        case .extractionFailed(let msg):
            return "Failed to extract runtime archive: \(msg)"
        case .invalidArchiveLayout:
            return "Extracted runtime archive is missing bin/node, server/, or collector/."
        case .prismaGenerateFailed(let msg):
            return "Prisma client generation failed: \(msg)"
        case .migrationFailed(let msg):
            return "Database migration failed: \(msg)"
        case .missingExistingComponent(let name):
            return "Cannot reuse unchanged layer '\(name)' because it is missing on disk."
        case .startupHealthCheckFailed:
            return "Updated runtime failed health check and was rolled back to the previous version."
        case .cancelled:
            return "Update cancelled."
        }
    }
}

private final class DownloadDelegate: NSObject, URLSessionDownloadDelegate {
    let onBytes: (Int64, Int64) -> Void
    private var continuation: CheckedContinuation<URL, Error>?

    init(onBytes: @escaping (Int64, Int64) -> Void) {
        self.onBytes = onBytes
    }

    func waitForCompletion(task: URLSessionDownloadTask) async throws -> URL {
        try await withCheckedThrowingContinuation { cont in
            self.continuation = cont
            task.resume()
        }
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64
    ) {
        onBytes(totalBytesWritten, totalBytesExpectedToWrite)
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        if let http = downloadTask.response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
            continuation?.resume(throwing: RuntimeError.downloadFailed("HTTP \(http.statusCode)"))
            continuation = nil
            return
        }
        let tempCopy = FileManager.default.temporaryDirectory
            .appendingPathComponent("runtime-\(UUID().uuidString).tar.gz")
        do {
            if FileManager.default.fileExists(atPath: tempCopy.path) {
                try FileManager.default.removeItem(at: tempCopy)
            }
            try FileManager.default.copyItem(at: location, to: tempCopy)
            continuation?.resume(returning: tempCopy)
        } catch {
            continuation?.resume(throwing: error)
        }
        continuation = nil
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let error else { return }
        if (error as NSError).code == NSURLErrorCancelled {
            continuation?.resume(throwing: RuntimeError.cancelled)
        } else {
            continuation?.resume(throwing: error)
        }
        continuation = nil
    }
}

@MainActor
final class RuntimeManager: ObservableObject {
    @Published var isInstalled: Bool = false
    @Published var installedVersion: String? = nil
    @Published var installedManifest: InstalledManifest? = nil
    @Published var availableUpdate: RuntimeManifest? = nil
    @Published var availableUpdatePlan: PatchPlan? = nil
    @Published var isBusy: Bool = false
    @Published var isCheckingUpdates: Bool = false
    @Published var statusMessage: String = ""
    @Published var detailMessage: String = ""
    @Published var progress: Double = 0.0
    @Published var errorMessage: String? = nil
    @Published var lastCheckedAt: Date? = nil
    @Published var releases: [GitHubRelease] = []
    @Published var isLoadingReleases: Bool = false
    @Published var releasesError: String? = nil

    private let releaseService = ReleaseService()
    private var activeDownloadTasks: [URLSessionDownloadTask] = []
    private var isCancelled = false

    init() {
        refreshInstalledState()
    }

    func refreshInstalledState() {
        let fm = FileManager.default
        let hasNode = fm.isExecutableFile(atPath: AppConfig.nodeBinary.path)
        let hasServer = fm.fileExists(atPath: AppConfig.serverDir.appendingPathComponent("index.js").path)
        let hasCollector = fm.fileExists(atPath: AppConfig.collectorDir.appendingPathComponent("index.js").path)
        isInstalled = hasNode && hasServer && hasCollector

        if isInstalled {
            if let data = try? Data(contentsOf: AppConfig.installedManifestFile),
               let parsed = try? JSONDecoder().decode(InstalledManifest.self, from: data) {
                installedManifest = parsed
                installedVersion = parsed.version
            } else if let ver = try? String(contentsOf: AppConfig.versionFile, encoding: .utf8) {
                installedManifest = nil
                installedVersion = ver.trimmingCharacters(in: .whitespacesAndNewlines)
            } else {
                installedManifest = nil
                installedVersion = nil
            }
        } else {
            installedManifest = nil
            installedVersion = nil
        }
    }

    func fetchLatestManifest() async throws -> RuntimeManifest {
        var req = URLRequest(url: AppConfig.manifestURL)
        req.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        req.timeoutInterval = 20

        let (data, response) = try await URLSession.shared.data(for: req)
        if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
            throw RuntimeError.downloadFailed("Manifest HTTP \(http.statusCode)")
        }
        guard let manifest = try? JSONDecoder().decode(RuntimeManifest.self, from: data) else {
            throw RuntimeError.invalidManifest
        }
        return manifest
    }

    func checkForUpdates(silent: Bool = true) async {
        isCheckingUpdates = true
        if !silent {
            errorMessage = nil
        }
        defer {
            isCheckingUpdates = false
            lastCheckedAt = Date()
        }

        do {
            let manifest = try await fetchLatestManifest()
            if !isInstalled {
                availableUpdate = manifest
                availableUpdatePlan = computePatchPlan(for: manifest)
                return
            }
            if let current = installedVersion, Self.isNewerVersion(manifest.version, than: current) {
                availableUpdate = manifest
                availableUpdatePlan = computePatchPlan(for: manifest)
            } else {
                availableUpdate = nil
                availableUpdatePlan = nil
                if !silent {
                    statusMessage = "You are on the latest version (v\(installedVersion ?? manifest.version))."
                }
            }
        } catch {
            if !silent {
                errorMessage = error.localizedDescription
            }
        }
    }

    func loadReleases(forceRefresh: Bool = false) async {
        isLoadingReleases = true
        releasesError = nil
        defer { isLoadingReleases = false }

        do {
            releases = try await releaseService.fetchReleases(forceRefresh: forceRefresh)
        } catch {
            releasesError = error.localizedDescription
        }
    }

    func fetchManifest(for release: GitHubRelease) async throws -> RuntimeManifest {
        try await releaseService.fetchManifest(for: release)
    }

    func computePatchPlan(for manifest: RuntimeManifest) -> PatchPlan {
        Self.buildPatchPlan(
            target: manifest,
            installed: isInstalled ? installedManifest : nil,
            currentAppVersion: AppConfig.currentAppVersion,
            currentRuntimeDir: AppConfig.currentRuntimeDir
        )
    }

    static func buildPatchPlan(
        target: RuntimeManifest,
        installed: InstalledManifest?,
        currentAppVersion: String,
        currentRuntimeDir: URL? = nil
    ) -> PatchPlan {
        let requiresAppUpdate: Bool
        if let minApp = target.minAppVersion, !minApp.isEmpty, currentAppVersion != "0.0.0" {
            requiresAppUpdate = isNewerVersion(minApp, than: currentAppVersion)
        } else {
            requiresAppUpdate = false
        }

        guard target.isLayered, let components = target.components else {
            return PatchPlan(
                manifest: target,
                items: [],
                isLegacyFullArchive: true,
                requiresPrismaGenerate: false,
                requiresAppUpdate: requiresAppUpdate,
                schemaChanged: true
            )
        }

        let orderedKeys = RuntimeManifest.orderedComponentKeys.filter { components[$0] != nil }
            + components.keys.filter { !RuntimeManifest.orderedComponentKeys.contains($0) }.sorted()

        let fm = FileManager.default
        var items: [PatchComponentItem] = []

        for key in orderedKeys {
            guard let spec = components[key] else { continue }
            var canReuse = false
            if let installedComp = installed?.components[key],
               installedComp.fingerprint == spec.fingerprint {
                if let root = currentRuntimeDir {
                    let existingPath = root.appendingPathComponent(spec.targetPath).path
                    canReuse = fm.fileExists(atPath: existingPath)
                } else {
                    canReuse = true
                }
            }
            items.append(PatchComponentItem(name: key, spec: spec, willDownload: !canReuse))
        }

        let schemaChanged = installed?.prismaSchemaHash != target.prismaSchemaHash
        let serverDepsDownloading = items.first { $0.name == "server-deps" }?.willDownload ?? false
        let requiresPrismaGenerate = schemaChanged || serverDepsDownloading || installed == nil

        return PatchPlan(
            manifest: target,
            items: items,
            isLegacyFullArchive: false,
            requiresPrismaGenerate: requiresPrismaGenerate,
            requiresAppUpdate: requiresAppUpdate,
            schemaChanged: schemaChanged
        )
    }

    func cancelActiveInstall() {
        isCancelled = true
        for task in activeDownloadTasks {
            task.cancel()
        }
        activeDownloadTasks.removeAll()
    }

    func installFromManifest(
        _ manifest: RuntimeManifest? = nil,
        beforeSwap: (() async -> Void)? = nil,
        afterSwap: (() async -> Bool)? = nil
    ) async throws {
        isBusy = true
        isCancelled = false
        errorMessage = nil
        detailMessage = ""
        progress = 0.0
        defer {
            isBusy = false
            activeDownloadTasks.removeAll()
        }

        let targetManifest: RuntimeManifest
        if let manifest {
            targetManifest = manifest
        } else {
            statusMessage = "Checking latest release on GitHub..."
            targetManifest = try await fetchLatestManifest()
        }

        let plan = computePatchPlan(for: targetManifest)
        if plan.isLegacyFullArchive {
            try await installLegacyManifest(targetManifest, beforeSwap: beforeSwap, afterSwap: afterSwap)
        } else {
            try await installLayeredPlan(plan, beforeSwap: beforeSwap, afterSwap: afterSwap)
        }

        if let available = availableUpdate, available.version == targetManifest.version {
            availableUpdate = nil
            availableUpdatePlan = nil
        }
    }

    func installFromLocalArchive(
        _ archiveURL: URL,
        beforeSwap: (() async -> Void)? = nil,
        afterSwap: (() async -> Bool)? = nil
    ) async throws {
        isBusy = true
        errorMessage = nil
        detailMessage = ""
        progress = 0.2
        defer { isBusy = false }

        try await installMonolithicArchive(archiveURL, versionOverride: nil, beforeSwap: beforeSwap, afterSwap: afterSwap)
        availableUpdate = nil
        availableUpdatePlan = nil
    }

    // MARK: - Layered Patch Installer

    private func installLayeredPlan(
        _ plan: PatchPlan,
        beforeSwap: (() async -> Void)?,
        afterSwap: (() async -> Bool)?
    ) async throws {
        try AppConfig.ensureDirectories()
        try Self.ensurePersistentEnvFile()

        let fm = FileManager.default
        let stagingRoot = AppConfig.runtimeDir.appendingPathComponent("staging-\(UUID().uuidString)", isDirectory: true)
        let downloadsDir = stagingRoot.appendingPathComponent("_downloads", isDirectory: true)
        let assembledRoot = stagingRoot.appendingPathComponent("runtime", isDirectory: true)
        try fm.createDirectory(at: downloadsDir, withIntermediateDirectories: true)
        try fm.createDirectory(at: assembledRoot, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: stagingRoot) }

        let toDownload = plan.toDownload
        let totalBytes = max(1, plan.totalDownloadBytes)
        var downloadedFiles: [String: URL] = [:]

        if !toDownload.isEmpty {
            let countText = "\(toDownload.count) of \(plan.items.count) component\(plan.items.count == 1 ? "" : "s")"
            statusMessage = "Downloading patch v\(plan.manifest.version) (\(ByteFormat.string(plan.totalDownloadBytes)))..."
            detailMessage = "\(countText) changed • saving \(ByteFormat.string(plan.savedBytes))"

            var perLayerBytes: [String: Int64] = [:]
            for item in toDownload {
                if isCancelled { throw RuntimeError.cancelled }
                guard let url = URL(string: item.spec.url) else {
                    throw RuntimeError.downloadFailed("Invalid URL for \(item.name)")
                }

                detailMessage = "Downloading \(item.displayName) (\(ByteFormat.string(item.spec.size)))..."
                let tempFile = try await downloadFile(from: url) { [weak self] written, _ in
                    Task { @MainActor in
                        guard let self else { return }
                        perLayerBytes[item.name] = min(written, item.spec.size)
                        let sum = perLayerBytes.values.reduce(0, +)
                        let dlRatio = min(1.0, Double(sum) / Double(totalBytes))
                        self.progress = dlRatio * 0.65
                        self.detailMessage = "\(item.displayName): \(ByteFormat.string(sum)) / \(ByteFormat.string(totalBytes))"
                    }
                }
                perLayerBytes[item.name] = item.spec.size

                statusMessage = "Verifying \(item.displayName)..."
                let actualSha = try Self.sha256Hex(of: tempFile)
                if actualSha.lowercased() != item.spec.sha256.lowercased() {
                    try? fm.removeItem(at: tempFile)
                    throw RuntimeError.checksumMismatch(expected: item.spec.sha256, actual: actualSha)
                }

                let destFile = downloadsDir.appendingPathComponent("\(item.name).tar.gz")
                try fm.moveItem(at: tempFile, to: destFile)
                downloadedFiles[item.name] = destFile
            }
        }

        if isCancelled { throw RuntimeError.cancelled }

        statusMessage = "Assembling runtime v\(plan.manifest.version)..."
        detailMessage = "Cloning unchanged layers & applying patches..."
        progress = 0.72

        // 1. Assemble overlay layers first (server-src, collector-src) so deleted files are cleaned up
        let overlayItems = plan.items.filter { $0.spec.type == .overlay }
        for item in overlayItems {
            try await applyLayer(item, downloadedFiles: downloadedFiles, into: assembledRoot)
        }

        // 2. Assemble file & directory layers (node, server-deps, frontend, collector-deps)
        let nonOverlayItems = plan.items.filter { $0.spec.type != .overlay }
        for item in nonOverlayItems {
            try await applyLayer(item, downloadedFiles: downloadedFiles, into: assembledRoot)
        }

        let stagedNode = assembledRoot.appendingPathComponent("bin/node")
        let stagedServer = assembledRoot.appendingPathComponent("server")
        let stagedCollector = assembledRoot.appendingPathComponent("collector")
        guard fm.fileExists(atPath: stagedNode.path),
              fm.fileExists(atPath: stagedServer.appendingPathComponent("index.js").path),
              fm.fileExists(atPath: stagedCollector.appendingPathComponent("index.js").path) else {
            throw RuntimeError.invalidArchiveLayout
        }

        try fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: stagedNode.path)

        // Write version.txt & manifest.json into staged runtime
        try plan.manifest.version.write(
            to: assembledRoot.appendingPathComponent("version.txt"),
            atomically: true,
            encoding: .utf8
        )

        var installedComponents: [String: InstalledComponent] = [:]
        for item in plan.items {
            installedComponents[item.name] = InstalledComponent(
                fingerprint: item.spec.fingerprint,
                sha256: item.spec.sha256,
                size: item.spec.size,
                targetPath: item.spec.targetPath,
                type: item.spec.type
            )
        }
        let installedRecord = InstalledManifest(
            schemaVersion: 2,
            version: plan.manifest.version,
            installedAt: ISO8601DateFormatter().string(from: Date()),
            prismaSchemaHash: plan.manifest.prismaSchemaHash,
            components: installedComponents
        )
        let manifestData = try JSONEncoder().encode(installedRecord)
        try manifestData.write(to: assembledRoot.appendingPathComponent("manifest.json"), options: .atomic)

        // Link persistent storage & env
        try Self.linkPersistentStorage(into: stagedServer)

        // Backup SQLite DB before any schema generation / migration
        Self.backupDatabaseIfExists(label: "pre-\(plan.manifest.version)")

        let prismaClientPath = stagedServer.appendingPathComponent("node_modules/.prisma/client/index.js").path
        if plan.requiresPrismaGenerate || !fm.fileExists(atPath: prismaClientPath) {
            statusMessage = "Generating Prisma client..."
            detailMessage = "Syncing database client with schema..."
            progress = 0.84
            try await Self.runPrismaGenerate(nodeBin: stagedNode, serverDir: stagedServer)
        }

        statusMessage = "Running database migrations..."
        detailMessage = ""
        progress = 0.90
        try await Self.runPrismaMigrations(nodeBin: stagedNode, serverDir: stagedServer)

        try await activateStagedRuntime(assembledRoot, beforeSwap: beforeSwap, afterSwap: afterSwap)
    }

    private func applyLayer(
        _ item: PatchComponentItem,
        downloadedFiles: [String: URL],
        into assembledRoot: URL
    ) async throws {
        let fm = FileManager.default
        let targetURL = assembledRoot.appendingPathComponent(item.spec.targetPath)
        let parentDir = targetURL.deletingLastPathComponent()
        try fm.createDirectory(at: parentDir, withIntermediateDirectories: true)

        if item.willDownload, let archiveURL = downloadedFiles[item.name] {
            if fm.fileExists(atPath: targetURL.path) {
                try fm.removeItem(at: targetURL)
            }
            let extractResult = try await Self.runCommand("/usr/bin/tar", ["-xzf", archiveURL.path, "-C", parentDir.path])
            if extractResult.code != 0 {
                throw RuntimeError.extractionFailed(
                    extractResult.stderr.isEmpty ? "tar exited with \(extractResult.code)" : extractResult.stderr
                )
            }
        } else {
            let sourceURL = AppConfig.currentRuntimeDir.appendingPathComponent(item.spec.targetPath)
            guard fm.fileExists(atPath: sourceURL.path) else {
                throw RuntimeError.missingExistingComponent(item.name)
            }
            if item.spec.type == .overlay {
                // Copy only top-level source files/dirs excluding managed sub-layers (node_modules, public, storage, .env)
                try fm.createDirectory(at: targetURL, withIntermediateDirectories: true)
                let excluded: Set<String> = ["node_modules", "public", "storage", ".env", "hotdir"]
                let entries = try fm.contentsOfDirectory(atPath: sourceURL.path)
                for entry in entries where !excluded.contains(entry) {
                    let src = sourceURL.appendingPathComponent(entry)
                    let dst = targetURL.appendingPathComponent(entry)
                    if fm.fileExists(atPath: dst.path) {
                        try fm.removeItem(at: dst)
                    }
                    try fm.copyItem(at: src, to: dst)
                }
            } else {
                if fm.fileExists(atPath: targetURL.path) {
                    try fm.removeItem(at: targetURL)
                }
                // On APFS, copyItem performs an instant copy-on-write clone
                try fm.copyItem(at: sourceURL, to: targetURL)
            }
        }
    }

    // MARK: - Legacy Monolithic Archive Installer

    private func installLegacyManifest(
        _ targetManifest: RuntimeManifest,
        beforeSwap: (() async -> Void)?,
        afterSwap: (() async -> Bool)?
    ) async throws {
        guard let urlStr = targetManifest.url, let downloadURL = URL(string: urlStr) else {
            throw RuntimeError.downloadFailed("Invalid download URL in manifest.")
        }

        statusMessage = "Downloading runtime v\(targetManifest.version)..."
        let archiveURL = try await downloadFile(from: downloadURL) { [weak self] written, expected in
            guard expected > 0 else { return }
            let ratio = min(1.0, max(0.0, Double(written) / Double(expected)))
            Task { @MainActor in
                self?.progress = ratio * 0.70
                self?.detailMessage = "\(ByteFormat.string(written)) / \(ByteFormat.string(expected))"
            }
        }
        defer { try? FileManager.default.removeItem(at: archiveURL) }

        if let expectedSha = targetManifest.sha256?.trimmingCharacters(in: .whitespacesAndNewlines),
           !expectedSha.isEmpty {
            statusMessage = "Verifying archive checksum..."
            let actual = try Self.sha256Hex(of: archiveURL)
            if actual.lowercased() != expectedSha.lowercased() {
                throw RuntimeError.checksumMismatch(expected: expectedSha, actual: actual)
            }
        }

        try await installMonolithicArchive(
            archiveURL,
            versionOverride: targetManifest.version,
            beforeSwap: beforeSwap,
            afterSwap: afterSwap
        )
    }

    private func installMonolithicArchive(
        _ archiveURL: URL,
        versionOverride: String?,
        beforeSwap: (() async -> Void)?,
        afterSwap: (() async -> Bool)?
    ) async throws {
        try AppConfig.ensureDirectories()
        try Self.ensurePersistentEnvFile()

        let fm = FileManager.default
        let stagingParent = AppConfig.runtimeDir.appendingPathComponent("staging-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: stagingParent, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: stagingParent) }

        statusMessage = "Extracting runtime..."
        progress = 0.75
        let extractResult = try await Self.runCommand("/usr/bin/tar", ["-xzf", archiveURL.path, "-C", stagingParent.path])
        if extractResult.code != 0 {
            throw RuntimeError.extractionFailed(extractResult.stderr.isEmpty ? "tar exited with \(extractResult.code)" : extractResult.stderr)
        }

        let candidateNested = stagingParent.appendingPathComponent("runtime", isDirectory: true)
        let extractedRoot: URL
        if fm.fileExists(atPath: candidateNested.appendingPathComponent("server/index.js").path) {
            extractedRoot = candidateNested
        } else {
            extractedRoot = stagingParent
        }

        let stagedNode = extractedRoot.appendingPathComponent("bin/node")
        let stagedServer = extractedRoot.appendingPathComponent("server")
        let stagedCollector = extractedRoot.appendingPathComponent("collector")
        guard fm.fileExists(atPath: stagedNode.path),
              fm.fileExists(atPath: stagedServer.appendingPathComponent("index.js").path),
              fm.fileExists(atPath: stagedCollector.appendingPathComponent("index.js").path) else {
            throw RuntimeError.invalidArchiveLayout
        }

        try fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: stagedNode.path)

        if let versionOverride {
            try versionOverride.write(
                to: extractedRoot.appendingPathComponent("version.txt"),
                atomically: true,
                encoding: .utf8
            )
        }

        try Self.linkPersistentStorage(into: stagedServer)
        Self.backupDatabaseIfExists(label: "pre-\(versionOverride ?? "local")")

        statusMessage = "Running database migrations..."
        progress = 0.90
        try await Self.runPrismaMigrations(nodeBin: stagedNode, serverDir: stagedServer)

        try await activateStagedRuntime(extractedRoot, beforeSwap: beforeSwap, afterSwap: afterSwap)
    }

    // MARK: - Atomic Activation with Healthcheck Rollback

    private func activateStagedRuntime(
        _ stagedRoot: URL,
        beforeSwap: (() async -> Void)?,
        afterSwap: (() async -> Bool)?
    ) async throws {
        let fm = FileManager.default
        if let beforeSwap {
            statusMessage = "Stopping running services..."
            detailMessage = ""
            await beforeSwap()
        }

        statusMessage = "Activating new runtime..."
        progress = 0.95
        let backupDir = AppConfig.runtimeDir.appendingPathComponent("backup-\(UUID().uuidString)", isDirectory: true)
        let hadPrevious = fm.fileExists(atPath: AppConfig.currentRuntimeDir.path)
        if hadPrevious {
            try fm.moveItem(at: AppConfig.currentRuntimeDir, to: backupDir)
        }

        do {
            try fm.moveItem(at: stagedRoot, to: AppConfig.currentRuntimeDir)
        } catch {
            if hadPrevious, fm.fileExists(atPath: backupDir.path), !fm.fileExists(atPath: AppConfig.currentRuntimeDir.path) {
                try? fm.moveItem(at: backupDir, to: AppConfig.currentRuntimeDir)
            }
            throw error
        }

        refreshInstalledState()

        if let afterSwap {
            statusMessage = "Verifying updated runtime..."
            let healthy = await afterSwap()
            if !healthy {
                if hadPrevious, fm.fileExists(atPath: backupDir.path) {
                    statusMessage = "Rolling back to previous runtime..."
                    try? fm.removeItem(at: AppConfig.currentRuntimeDir)
                    try? fm.moveItem(at: backupDir, to: AppConfig.currentRuntimeDir)
                    refreshInstalledState()
                    _ = await afterSwap()
                }
                throw RuntimeError.startupHealthCheckFailed
            }
        }

        try? fm.removeItem(at: backupDir)
        progress = 1.0
        statusMessage = "Runtime ready!"
        detailMessage = ""
        refreshInstalledState()
    }

    // MARK: - Helpers

    private func downloadFile(from url: URL, onBytes: @escaping (Int64, Int64) -> Void) async throws -> URL {
        let delegate = DownloadDelegate(onBytes: onBytes)
        let session = URLSession(configuration: .default, delegate: delegate, delegateQueue: nil)
        let task = session.downloadTask(with: url)
        activeDownloadTasks.append(task)
        defer {
            activeDownloadTasks.removeAll { $0 === task }
            session.finishTasksAndInvalidate()
        }
        return try await delegate.waitForCompletion(task: task)
    }

    private static func backupDatabaseIfExists(label: String) {
        let fm = FileManager.default
        let dbFile = AppConfig.storageDir.appendingPathComponent("anythingllm.db")
        guard fm.fileExists(atPath: dbFile.path) else { return }
        let safeLabel = label.replacingOccurrences(of: "/", with: "-")
        let ts = Int(Date().timeIntervalSince1970)
        let dest = AppConfig.dbBackupsDir.appendingPathComponent("anythingllm-\(safeLabel)-\(ts).db")
        try? fm.copyItem(at: dbFile, to: dest)
    }

    private static func ensurePersistentEnvFile() throws {
        let fm = FileManager.default
        if fm.fileExists(atPath: AppConfig.serverEnvFile.path) { return }

        let jwtSecret = randomHex(length: 32)
        let sigKey = randomHex(length: 32)
        let sigSalt = randomHex(length: 32)
        let contents = """
        NODE_ENV=production
        STORAGE_DIR="\(AppConfig.storageDir.path)"
        JWT_SECRET="\(jwtSecret)"
        SIG_KEY="\(sigKey)"
        SIG_SALT="\(sigSalt)"
        """
        try contents.write(to: AppConfig.serverEnvFile, atomically: true, encoding: .utf8)
    }

    private static func linkPersistentStorage(into serverDir: URL) throws {
        let fm = FileManager.default

        let serverStorage = serverDir.appendingPathComponent("storage", isDirectory: true)
        if fm.fileExists(atPath: serverStorage.path) {
            try fm.removeItem(at: serverStorage)
        }
        try fm.createSymbolicLink(at: serverStorage, withDestinationURL: AppConfig.storageDir)

        let serverEnv = serverDir.appendingPathComponent(".env", isDirectory: false)
        if fm.fileExists(atPath: serverEnv.path) {
            try fm.removeItem(at: serverEnv)
        }
        try fm.createSymbolicLink(at: serverEnv, withDestinationURL: AppConfig.serverEnvFile)
    }

    private static func runPrismaGenerate(nodeBin: URL, serverDir: URL) async throws {
        let prismaEntry = serverDir.appendingPathComponent("node_modules/prisma/build/index.js")
        guard FileManager.default.fileExists(atPath: prismaEntry.path) else { return }

        let result = try await runCommand(
            nodeBin.path,
            [
                prismaEntry.path,
                "generate",
                "--schema=./prisma/schema.prisma",
            ],
            cwd: serverDir,
            env: [
                "STORAGE_DIR": AppConfig.storageDir.path,
                "NODE_ENV": "production",
                "PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING": "1",
            ]
        )
        if result.code != 0 {
            throw RuntimeError.prismaGenerateFailed(result.stderr.isEmpty ? result.stdout : result.stderr)
        }
    }

    private static func runPrismaMigrations(nodeBin: URL, serverDir: URL) async throws {
        let prismaEntry = serverDir.appendingPathComponent("node_modules/prisma/build/index.js")
        guard FileManager.default.fileExists(atPath: prismaEntry.path) else { return }

        let result = try await runCommand(
            nodeBin.path,
            [
                prismaEntry.path,
                "migrate",
                "deploy",
                "--schema=./prisma/schema.prisma",
            ],
            cwd: serverDir,
            env: [
                "STORAGE_DIR": AppConfig.storageDir.path,
                "NODE_ENV": "production",
            ]
        )
        if result.code != 0 {
            throw RuntimeError.migrationFailed(result.stderr.isEmpty ? result.stdout : result.stderr)
        }
    }

    private static func randomHex(length: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: length / 2)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        return bytes.map { String(format: "%02x", $0) }.joined()
    }

    private static func sha256Hex(of fileURL: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: fileURL)
        defer { try? handle.close() }
        var hasher = SHA256()
        while autoreleasepool(invoking: {
            let data = handle.readData(ofLength: 1024 * 1024)
            guard !data.isEmpty else { return false }
            hasher.update(data: data)
            return true
        }) {}
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    static func isNewerVersion(_ candidate: String, than current: String) -> Bool {
        let cleanA = candidate.trimmingCharacters(in: CharacterSet(charactersIn: "vV \n\t"))
        let cleanB = current.trimmingCharacters(in: CharacterSet(charactersIn: "vV \n\t"))
        if cleanA == cleanB { return false }

        let partsA = cleanA.split(separator: ".").map { Int($0.prefix(while: \.isNumber)) ?? 0 }
        let partsB = cleanB.split(separator: ".").map { Int($0.prefix(while: \.isNumber)) ?? 0 }
        let count = max(partsA.count, partsB.count)
        for i in 0..<count {
            let a = i < partsA.count ? partsA[i] : 0
            let b = i < partsB.count ? partsB[i] : 0
            if a != b { return a > b }
        }
        return cleanA > cleanB
    }

    private static func runCommand(
        _ executable: String,
        _ args: [String],
        cwd: URL? = nil,
        env extraEnv: [String: String] = [:]
    ) async throws -> (code: Int32, stdout: String, stderr: String) {
        try await withCheckedThrowingContinuation { cont in
            DispatchQueue.global(qos: .userInitiated).async {
                let proc = Process()
                proc.executableURL = URL(fileURLWithPath: executable)
                proc.arguments = args
                if let cwd { proc.currentDirectoryURL = cwd }
                var env = ProcessInfo.processInfo.environment
                env["PATH"] = AppConfig.enrichedPATH()
                for (k, v) in extraEnv { env[k] = v }
                proc.environment = env

                let outPipe = Pipe()
                let errPipe = Pipe()
                proc.standardOutput = outPipe
                proc.standardError = errPipe

                do {
                    try proc.run()
                    proc.waitUntilExit()
                    let out = String(data: outPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
                    let err = String(data: errPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
                    cont.resume(returning: (proc.terminationStatus, out, err))
                } catch {
                    cont.resume(throwing: error)
                }
            }
        }
    }
}
