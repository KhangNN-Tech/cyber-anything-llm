import SwiftUI
import AppKit

struct UpdatesView: View {
    @ObservedObject var runtimeManager: RuntimeManager
    @ObservedObject var processManager: ProcessManager
    @Binding var reloadTrigger: UUID
    var onClose: () -> Void

    @State private var selectedReleaseId: Int? = nil
    @State private var selectedManifest: RuntimeManifest? = nil
    @State private var selectedPlan: PatchPlan? = nil
    @State private var isLoadingManifest: Bool = false
    @State private var manifestLoadError: String? = nil
    @State private var confirmRollbackRelease: GitHubRelease? = nil
    @State private var actionNotice: String? = nil

    private let canvasBg = Color(nsColor: NSColor(red: 0.08, green: 0.09, blue: 0.11, alpha: 1.0))
    private let sidebarBg = Color(nsColor: NSColor(red: 0.10, green: 0.12, blue: 0.15, alpha: 1.0))
    private let cardBg = Color(nsColor: NSColor(red: 0.12, green: 0.14, blue: 0.17, alpha: 1.0))
    private let accentCyan = Color(nsColor: NSColor(red: 0.22, green: 0.74, blue: 0.97, alpha: 1.0))
    private let emerald = Color(nsColor: NSColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 1.0))
    private let amber = Color(nsColor: NSColor(red: 0.98, green: 0.75, blue: 0.14, alpha: 1.0))

    private var selectedRelease: GitHubRelease? {
        runtimeManager.releases.first { $0.id == selectedReleaseId } ?? runtimeManager.releases.first
    }

    var body: some View {
        VStack(spacing: 0) {
            headerBar
            Divider().overlay(Color.white.opacity(0.08))
            statusStrip
            Divider().overlay(Color.white.opacity(0.08))

            HStack(spacing: 0) {
                releaseListPane
                    .frame(width: 240)
                    .background(sidebarBg)

                Divider().overlay(Color.white.opacity(0.08))

                detailPane
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(canvasBg)
            }
        }
        .frame(minWidth: 780, idealWidth: 860, minHeight: 540, idealHeight: 600)
        .background(canvasBg)
        .preferredColorScheme(.dark)
        .task {
            await refreshAll(force: false)
        }
        .onChange(of: selectedReleaseId) { _ in
            Task { await loadSelectedManifest() }
        }
        .alert(
            "Roll back to v\(confirmRollbackRelease?.cleanVersion ?? "")?",
            isPresented: Binding(
                get: { confirmRollbackRelease != nil },
                set: { if !$0 { confirmRollbackRelease = nil } }
            )
        ) {
            Button("Cancel", role: .cancel) { confirmRollbackRelease = nil }
            Button("Install v\(confirmRollbackRelease?.cleanVersion ?? "")", role: .destructive) {
                if let manifest = selectedManifest {
                    confirmRollbackRelease = nil
                    Task { await runInstall(manifest) }
                }
            }
        } message: {
            Text(
                selectedPlan?.schemaChanged == true
                    ? "This version uses a different database schema. A backup of anythingllm.db will be saved automatically before switching."
                    : "Your workspace data and settings in Application Support will be preserved."
            )
        }
    }

    // MARK: - Header

    private var headerBar: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Updates and versions")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(.white)
                Text("Patch-based runtime updates from GitHub Releases")
                    .font(.system(size: 12))
                    .foregroundStyle(.white.opacity(0.55))
            }

            Spacer()

            Button {
                Task { await refreshAll(force: true) }
            } label: {
                HStack(spacing: 6) {
                    if runtimeManager.isCheckingUpdates || runtimeManager.isLoadingReleases {
                        ProgressView()
                            .controlSize(.small)
                    } else {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 12, weight: .medium))
                    }
                    Text("Check for updates")
                        .font(.system(size: 12, weight: .medium))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
            }
            .buttonStyle(.bordered)
            .disabled(runtimeManager.isBusy || runtimeManager.isCheckingUpdates)

            Button {
                onClose()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.65))
                    .frame(width: 24, height: 24)
                    .background(Color.white.opacity(0.06))
                    .clipShape(Circle())
            }
            .buttonStyle(.plain)
            .help("Close")
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
        .background(sidebarBg)
    }

    // MARK: - Current Status Strip

    private var statusStrip: some View {
        HStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                    Circle()
                        .fill(runtimeManager.availableUpdate != nil ? accentCyan : emerald)
                        .frame(width: 8, height: 8)

                    if let installed = runtimeManager.installedVersion {
                        Text("Installed runtime v\(installed)")
                            .font(.system(size: 13, weight: .semibold).monospacedDigit())
                            .foregroundStyle(.white)
                    } else {
                        Text("Runtime not installed")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.white)
                    }

                    Text("Desktop app v\(AppConfig.currentAppVersion)")
                        .font(.system(size: 11).monospacedDigit())
                        .foregroundStyle(.white.opacity(0.5))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2)
                        .background(Color.white.opacity(0.06))
                        .clipShape(Capsule())
                }

                if runtimeManager.isBusy {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(runtimeManager.statusMessage)
                            .font(.system(size: 12))
                            .foregroundStyle(accentCyan)
                        if !runtimeManager.detailMessage.isEmpty {
                            Text(runtimeManager.detailMessage)
                                .font(.system(size: 11).monospacedDigit())
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    }
                } else if let err = runtimeManager.errorMessage {
                    Text(err)
                        .font(.system(size: 12))
                        .foregroundStyle(.red.opacity(0.9))
                } else if let notice = actionNotice {
                    Text(notice)
                        .font(.system(size: 12))
                        .foregroundStyle(emerald)
                } else if let update = runtimeManager.availableUpdate {
                    if let plan = runtimeManager.availableUpdatePlan, !plan.isLegacyFullArchive {
                        Text("v\(update.version) is available — patch download is \(ByteFormat.string(plan.totalDownloadBytes)) (saves \(plan.savingsPercent)%)")
                            .font(.system(size: 12).monospacedDigit())
                            .foregroundStyle(.white.opacity(0.8))
                    } else {
                        Text("v\(update.version) is available")
                            .font(.system(size: 12).monospacedDigit())
                            .foregroundStyle(.white.opacity(0.8))
                    }
                } else if let checked = runtimeManager.lastCheckedAt {
                    Text("Up to date. Last checked \(Self.relativeTime(checked)).")
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.6))
                } else {
                    Text("Click Check for updates to inspect available releases.")
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.6))
                }
            }

            Spacer()

            if runtimeManager.isBusy {
                HStack(spacing: 10) {
                    VStack(alignment: .trailing, spacing: 4) {
                        ProgressView(value: runtimeManager.progress)
                            .progressViewStyle(.linear)
                            .frame(width: 150)
                        Text("\(Int(runtimeManager.progress * 100))%")
                            .font(.system(size: 11).monospacedDigit())
                            .foregroundStyle(.white.opacity(0.6))
                    }
                    Button("Cancel") {
                        runtimeManager.cancelActiveInstall()
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.small)
                }
            } else if let update = runtimeManager.availableUpdate {
                Button {
                    Task { await runInstall(update) }
                } label: {
                    if let plan = runtimeManager.availableUpdatePlan, !plan.isLegacyFullArchive {
                        Text("Install patch (\(ByteFormat.string(plan.totalDownloadBytes)))")
                            .font(.system(size: 12, weight: .semibold))
                    } else {
                        Text("Update to v\(update.version)")
                            .font(.system(size: 12, weight: .semibold))
                    }
                }
                .buttonStyle(.borderedProminent)
                .tint(accentCyan)
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
        .background(cardBg)
    }

    // MARK: - Left Pane: Releases List

    private var releaseListPane: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Releases")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.65))
                Spacer()
                if !runtimeManager.releases.isEmpty {
                    Text("\(runtimeManager.releases.count)")
                        .font(.system(size: 11).monospacedDigit())
                        .foregroundStyle(.white.opacity(0.45))
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)

            Divider().overlay(Color.white.opacity(0.06))

            if runtimeManager.isLoadingReleases && runtimeManager.releases.isEmpty {
                VStack(spacing: 10) {
                    ProgressView()
                    Text("Loading releases...")
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.55))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let err = runtimeManager.releasesError, runtimeManager.releases.isEmpty {
                VStack(spacing: 10) {
                    Text(err)
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.65))
                        .multilineTextAlignment(.center)
                    Button("Retry") {
                        Task { await runtimeManager.loadReleases(forceRefresh: true) }
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.small)
                }
                .padding(16)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if runtimeManager.releases.isEmpty {
                VStack(spacing: 8) {
                    Text("No releases found")
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.55))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                ScrollView {
                    LazyVStack(spacing: 2) {
                        ForEach(Array(runtimeManager.releases.enumerated()), id: \.element.id) { index, release in
                            releaseRow(release, isLatest: index == 0)
                        }
                    }
                    .padding(8)
                }
            }
        }
    }

    private func releaseRow(_ release: GitHubRelease, isLatest: Bool) -> some View {
        let isSelected = selectedRelease?.id == release.id
        let isInstalled = runtimeManager.installedVersion == release.cleanVersion

        return Button {
            selectedReleaseId = release.id
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text("v\(release.cleanVersion)")
                        .font(.system(size: 13, weight: .semibold).monospacedDigit())
                        .foregroundStyle(.white)

                    Spacer()

                    if isInstalled {
                        badge("Installed", color: emerald)
                    } else if isLatest {
                        badge("Latest", color: accentCyan)
                    } else if release.prerelease {
                        badge("Pre", color: amber)
                    }
                }

                Text(Self.formatDate(release.publishedAt))
                    .font(.system(size: 11))
                    .foregroundStyle(.white.opacity(0.5))
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(isSelected ? Color.white.opacity(0.10) : Color.clear)
            .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    // MARK: - Right Pane: Release Details & Patch Plan

    private var detailPane: some View {
        Group {
            if let release = selectedRelease {
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        releaseHeader(release)
                        patchPlanSection(release)
                        releaseNotesSection(release)
                    }
                    .padding(22)
                }
            } else {
                VStack(spacing: 8) {
                    Text("Select a release to inspect its patch plan and notes.")
                        .font(.system(size: 13))
                        .foregroundStyle(.white.opacity(0.55))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }

    private func releaseHeader(_ release: GitHubRelease) -> some View {
        let isInstalled = runtimeManager.installedVersion == release.cleanVersion
        let isOlder: Bool = {
            guard let current = runtimeManager.installedVersion else { return false }
            return RuntimeManager.isNewerVersion(current, than: release.cleanVersion)
        }()

        return HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(release.name?.isEmpty == false ? release.name! : "v\(release.cleanVersion)")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(.white)
                Text("Published \(Self.formatDate(release.publishedAt))")
                    .font(.system(size: 12))
                    .foregroundStyle(.white.opacity(0.55))
            }

            Spacer()

            HStack(spacing: 8) {
                if let url = URL(string: release.htmlUrl) {
                    Button("View on GitHub") {
                        NSWorkspace.shared.open(url)
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.small)
                }

                if let manifest = selectedManifest {
                    if isInstalled {
                        Button("Reinstall") {
                            Task { await runInstall(manifest) }
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.small)
                        .disabled(runtimeManager.isBusy)
                    } else if isOlder {
                        Button("Roll back") {
                            confirmRollbackRelease = release
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.small)
                        .disabled(runtimeManager.isBusy)
                    } else {
                        Button {
                            Task { await runInstall(manifest) }
                        } label: {
                            if let plan = selectedPlan, !plan.isLegacyFullArchive {
                                Text("Install patch (\(ByteFormat.string(plan.totalDownloadBytes)))")
                            } else {
                                Text("Install v\(release.cleanVersion)")
                            }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(accentCyan)
                        .controlSize(.small)
                        .disabled(runtimeManager.isBusy)
                    }
                }
            }
        }
    }

    private func patchPlanSection(_ release: GitHubRelease) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Patch breakdown")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(.white.opacity(0.9))

            if isLoadingManifest {
                HStack(spacing: 8) {
                    ProgressView().controlSize(.small)
                    Text("Calculating patch diff...")
                        .font(.system(size: 12))
                        .foregroundStyle(.white.opacity(0.6))
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(cardBg)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            } else if let err = manifestLoadError {
                Text(err)
                    .font(.system(size: 12))
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(cardBg)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            } else if let plan = selectedPlan {
                VStack(alignment: .leading, spacing: 10) {
                    if plan.requiresAppUpdate {
                        HStack(spacing: 8) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .foregroundStyle(amber)
                            Text("Desktop app v\(plan.manifest.minAppVersion ?? "") or newer is recommended for this release.")
                                .font(.system(size: 12))
                                .foregroundStyle(.white.opacity(0.85))
                            Spacer()
                            if let dmgStr = plan.manifest.dmgUrl ?? release.dmgAsset?.browserDownloadUrl,
                               let dmgURL = URL(string: dmgStr) {
                                Button("Download .dmg") {
                                    NSWorkspace.shared.open(dmgURL)
                                }
                                .buttonStyle(.bordered)
                                .controlSize(.small)
                            }
                        }
                        .padding(10)
                        .background(amber.opacity(0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
                    }

                    if plan.isLegacyFullArchive {
                        Text("This is a legacy monolithic release and requires downloading the full runtime archive.")
                            .font(.system(size: 12))
                            .foregroundStyle(.white.opacity(0.7))
                    } else {
                        // Summary line
                        HStack {
                            Text("Download \(ByteFormat.string(plan.totalDownloadBytes)) of \(ByteFormat.string(plan.totalBytes))")
                                .font(.system(size: 12, weight: .medium).monospacedDigit())
                                .foregroundStyle(.white)
                            Spacer()
                            if plan.savedBytes > 0 {
                                Text("Skipping \(plan.toReuse.count) unchanged (\(ByteFormat.string(plan.savedBytes)) saved)")
                                    .font(.system(size: 11).monospacedDigit())
                                    .foregroundStyle(emerald)
                            }
                        }

                        Divider().overlay(Color.white.opacity(0.07))

                        VStack(spacing: 6) {
                            ForEach(plan.items) { item in
                                HStack(spacing: 10) {
                                    Image(systemName: item.willDownload ? "arrow.down.circle.fill" : "checkmark.circle")
                                        .font(.system(size: 12))
                                        .foregroundStyle(item.willDownload ? accentCyan : .white.opacity(0.35))

                                    Text(item.displayName)
                                        .font(.system(size: 12))
                                        .foregroundStyle(item.willDownload ? .white : .white.opacity(0.5))

                                    Spacer()

                                    if item.willDownload {
                                        Text(ByteFormat.string(item.spec.size))
                                            .font(.system(size: 11, weight: .medium).monospacedDigit())
                                            .foregroundStyle(accentCyan)
                                    } else {
                                        Text("Unchanged (\(ByteFormat.string(item.spec.size)))")
                                            .font(.system(size: 11).monospacedDigit())
                                            .foregroundStyle(.white.opacity(0.4))
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(14)
                .background(cardBg)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            }
        }
    }

    private func releaseNotesSection(_ release: GitHubRelease) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Release notes")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(.white.opacity(0.9))

            let bodyText = (release.body ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            Text(bodyText.isEmpty ? "No release notes provided for this version." : bodyText)
                .font(.system(size: 12.5))
                .foregroundStyle(.white.opacity(0.78))
                .lineSpacing(4)
                .textSelection(.enabled)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .background(cardBg)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
    }

    private func badge(_ text: String, color: Color) -> some View {
        Text(text)
            .font(.system(size: 10, weight: .semibold))
            .foregroundStyle(color)
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(color.opacity(0.14))
            .clipShape(Capsule())
    }

    // MARK: - Actions

    private func refreshAll(force: Bool) async {
        actionNotice = nil
        await runtimeManager.checkForUpdates(silent: false)
        await runtimeManager.loadReleases(forceRefresh: force)
        if selectedReleaseId == nil, let first = runtimeManager.releases.first {
            selectedReleaseId = first.id
        }
        await loadSelectedManifest()
    }

    private func loadSelectedManifest() async {
        guard let release = selectedRelease else {
            selectedManifest = nil
            selectedPlan = nil
            manifestLoadError = nil
            return
        }
        isLoadingManifest = true
        manifestLoadError = nil
        defer { isLoadingManifest = false }

        do {
            let manifest = try await runtimeManager.fetchManifest(for: release)
            selectedManifest = manifest
            selectedPlan = runtimeManager.computePatchPlan(for: manifest)
        } catch {
            selectedManifest = nil
            selectedPlan = nil
            manifestLoadError = "No latest.json manifest attached to v\(release.cleanVersion)."
        }
    }

    private func runInstall(_ manifest: RuntimeManifest) async {
        actionNotice = nil
        do {
            try await runtimeManager.installFromManifest(
                manifest,
                beforeSwap: {
                    await processManager.stopServices()
                },
                afterSwap: {
                    await processManager.startServices()
                    return processManager.isRunning
                }
            )
            reloadTrigger = UUID()
            actionNotice = "Updated to runtime v\(manifest.version)."
            if let currentManifest = selectedManifest {
                selectedPlan = runtimeManager.computePatchPlan(for: currentManifest)
            }
        } catch {
            runtimeManager.errorMessage = error.localizedDescription
            if !processManager.isRunning {
                await processManager.startServices()
            }
        }
    }

    // MARK: - Formatting

    private static func formatDate(_ iso: String?) -> String {
        guard let iso else { return "Unknown date" }
        let parser = ISO8601DateFormatter()
        parser.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let date = parser.date(from: iso) ?? ISO8601DateFormatter().date(from: iso)
        guard let date else { return iso }
        let fmt = DateFormatter()
        fmt.dateStyle = .medium
        fmt.timeStyle = .none
        return fmt.string(from: date)
    }

    private static func relativeTime(_ date: Date) -> String {
        let fmt = RelativeDateTimeFormatter()
        fmt.unitsStyle = .short
        return fmt.localizedString(for: date, relativeTo: Date())
    }
}
