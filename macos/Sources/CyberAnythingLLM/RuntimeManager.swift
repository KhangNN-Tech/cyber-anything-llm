import Foundation
import CryptoKit

struct RuntimeManifest: Codable, Equatable {
    let version: String
    let url: String
    let sha256: String?
    let notes: String?
    let publishedAt: String?
}

enum RuntimeError: LocalizedError {
    case invalidManifest
    case downloadFailed(String)
    case checksumMismatch(expected: String, actual: String)
    case extractionFailed(String)
    case invalidArchiveLayout
    case migrationFailed(String)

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
        case .migrationFailed(let msg):
            return "Database migration failed: \(msg)"
        }
    }
}

private final class DownloadDelegate: NSObject, URLSessionDownloadDelegate {
    let onProgress: (Double) -> Void
    private var continuation: CheckedContinuation<URL, Error>?

    init(onProgress: @escaping (Double) -> Void) {
        self.onProgress = onProgress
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
        guard totalBytesExpectedToWrite > 0 else { return }
        let ratio = Double(totalBytesWritten) / Double(totalBytesExpectedToWrite)
        onProgress(min(1.0, max(0.0, ratio)))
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
        continuation?.resume(throwing: error)
        continuation = nil
    }
}

@MainActor
final class RuntimeManager: ObservableObject {
    @Published var isInstalled: Bool = false
    @Published var installedVersion: String? = nil
    @Published var availableUpdate: RuntimeManifest? = nil
    @Published var isBusy: Bool = false
    @Published var statusMessage: String = ""
    @Published var progress: Double = 0.0
    @Published var errorMessage: String? = nil

    init() {
        refreshInstalledState()
    }

    func refreshInstalledState() {
        let fm = FileManager.default
        let hasNode = fm.isExecutableFile(atPath: AppConfig.nodeBinary.path)
        let hasServer = fm.fileExists(atPath: AppConfig.serverDir.appendingPathComponent("index.js").path)
        let hasCollector = fm.fileExists(atPath: AppConfig.collectorDir.appendingPathComponent("index.js").path)
        isInstalled = hasNode && hasServer && hasCollector

        if isInstalled, let ver = try? String(contentsOf: AppConfig.versionFile, encoding: .utf8) {
            installedVersion = ver.trimmingCharacters(in: .whitespacesAndNewlines)
        } else {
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
        do {
            let manifest = try await fetchLatestManifest()
            if !isInstalled {
                availableUpdate = manifest
                return
            }
            if let current = installedVersion, Self.isNewerVersion(manifest.version, than: current) {
                availableUpdate = manifest
            } else {
                availableUpdate = nil
                if !silent {
                    statusMessage = "You are on the latest version (\(installedVersion ?? manifest.version))."
                }
            }
        } catch {
            if !silent {
                errorMessage = error.localizedDescription
            }
        }
    }

    func installFromManifest(_ manifest: RuntimeManifest? = nil, beforeSwap: (() async -> Void)? = nil) async throws {
        isBusy = true
        errorMessage = nil
        progress = 0.0
        defer { isBusy = false }

        let targetManifest: RuntimeManifest
        if let manifest {
            targetManifest = manifest
        } else {
            statusMessage = "Checking latest release on GitHub..."
            targetManifest = try await fetchLatestManifest()
        }

        guard let downloadURL = URL(string: targetManifest.url) else {
            throw RuntimeError.downloadFailed("Invalid download URL in manifest.")
        }

        statusMessage = "Downloading runtime v\(targetManifest.version)..."
        let delegate = DownloadDelegate { [weak self] ratio in
            Task { @MainActor in
                self?.progress = ratio
            }
        }
        let session = URLSession(configuration: .default, delegate: delegate, delegateQueue: nil)
        let task = session.downloadTask(with: downloadURL)
        let archiveURL = try await delegate.waitForCompletion(task: task)
        defer { try? FileManager.default.removeItem(at: archiveURL) }

        if let expectedSha = targetManifest.sha256?.trimmingCharacters(in: .whitespacesAndNewlines),
           !expectedSha.isEmpty {
            statusMessage = "Verifying archive checksum..."
            let actual = try Self.sha256Hex(of: archiveURL)
            if actual.lowercased() != expectedSha.lowercased() {
                throw RuntimeError.checksumMismatch(expected: expectedSha, actual: actual)
            }
        }

        try await installArchive(archiveURL, versionOverride: targetManifest.version, beforeSwap: beforeSwap)
        availableUpdate = nil
    }

    func installFromLocalArchive(_ archiveURL: URL, beforeSwap: (() async -> Void)? = nil) async throws {
        isBusy = true
        errorMessage = nil
        progress = 0.2
        defer { isBusy = false }

        try await installArchive(archiveURL, versionOverride: nil, beforeSwap: beforeSwap)
        availableUpdate = nil
    }

    private func installArchive(
        _ archiveURL: URL,
        versionOverride: String?,
        beforeSwap: (() async -> Void)?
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

        // Support archives with either top-level `runtime/` or direct `bin/ server/ collector/`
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

        // Ensure node binary is executable
        try fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: stagedNode.path)

        if let versionOverride {
            try versionOverride.write(
                to: extractedRoot.appendingPathComponent("version.txt"),
                atomically: true,
                encoding: .utf8
            )
        }

        // Link persistent storage & env into staged server so SQLite DB & .env survive updates
        try Self.linkPersistentStorage(into: stagedServer)

        statusMessage = "Running database migrations..."
        progress = 0.9
        try await Self.runPrismaMigrations(nodeBin: stagedNode, serverDir: stagedServer)

        if let beforeSwap {
            statusMessage = "Stopping running services..."
            await beforeSwap()
        }

        statusMessage = "Activating new runtime..."
        let backupDir = AppConfig.runtimeDir.appendingPathComponent("backup-\(UUID().uuidString)", isDirectory: true)
        if fm.fileExists(atPath: AppConfig.currentRuntimeDir.path) {
            try fm.moveItem(at: AppConfig.currentRuntimeDir, to: backupDir)
        }
        do {
            try fm.moveItem(at: extractedRoot, to: AppConfig.currentRuntimeDir)
            try? fm.removeItem(at: backupDir)
        } catch {
            if fm.fileExists(atPath: backupDir.path), !fm.fileExists(atPath: AppConfig.currentRuntimeDir.path) {
                try? fm.moveItem(at: backupDir, to: AppConfig.currentRuntimeDir)
            }
            throw error
        }

        progress = 1.0
        statusMessage = "Runtime ready!"
        refreshInstalledState()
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
