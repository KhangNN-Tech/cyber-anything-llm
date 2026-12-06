import SwiftUI
import AppKit
import UniformTypeIdentifiers

struct ContentView: View {
    @ObservedObject var runtimeManager: RuntimeManager
    @ObservedObject var processManager: ProcessManager
    @Binding var reloadTrigger: UUID
    @Binding var showUpdatesSheet: Bool

    var body: some View {
        ZStack {
            Color(nsColor: NSColor(red: 0.08, green: 0.09, blue: 0.11, alpha: 1.0))
                .ignoresSafeArea()

            if !runtimeManager.isInstalled || (runtimeManager.isBusy && !showUpdatesSheet) {
                setupView
            } else if let err = processManager.startError {
                errorView(err)
            } else if processManager.isRunning {
                VStack(spacing: 0) {
                    if let update = runtimeManager.availableUpdate {
                        updateBanner(update)
                    }
                    WebViewContainer(
                        url: processManager.appURL,
                        reloadTrigger: $reloadTrigger,
                        onOpenUpdates: { showUpdatesSheet = true }
                    )
                }
            } else {
                startingView
            }
        }
        .frame(minWidth: 1024, minHeight: 700)
        .toolbar {
            ToolbarItem(placement: .automatic) {
                Button {
                    showUpdatesSheet = true
                } label: {
                    HStack(spacing: 6) {
                        if runtimeManager.availableUpdate != nil {
                            Circle()
                                .fill(Color.cyan)
                                .frame(width: 7, height: 7)
                        }
                        Image(systemName: "arrow.triangle.2.circlepath")
                            .font(.system(size: 11, weight: .medium))
                        Text(runtimeManager.installedVersion.map { "v\($0)" } ?? "Updates")
                            .font(.system(size: 11, weight: .medium).monospacedDigit())
                    }
                    .padding(.horizontal, 6)
                }
                .help("Check for updates and view releases (⌘U)")
            }
        }
        .sheet(isPresented: $showUpdatesSheet) {
            UpdatesView(
                runtimeManager: runtimeManager,
                processManager: processManager,
                reloadTrigger: $reloadTrigger,
                onClose: { showUpdatesSheet = false }
            )
        }
        .task {
            await bootstrap()
        }
    }

    private var setupView: some View {
        VStack(spacing: 20) {
            Image(systemName: "sparkles.rectangle.stack")
                .font(.system(size: 52))
                .foregroundStyle(.cyan)

            Text("Cyber AnythingLLM")
                .font(.system(size: 26, weight: .bold))
                .foregroundStyle(.white)

            Text(
                runtimeManager.isBusy
                    ? runtimeManager.statusMessage
                    : "First-time setup will download the local AI runtime (~150–200 MB) from GitHub Releases into Application Support."
            )
            .font(.system(size: 13))
            .foregroundStyle(.white.opacity(0.75))
            .multilineTextAlignment(.center)
            .frame(maxWidth: 460)

            if runtimeManager.isBusy {
                VStack(spacing: 8) {
                    ProgressView(value: runtimeManager.progress)
                        .progressViewStyle(.linear)
                        .frame(width: 340)
                    Text("\(Int(runtimeManager.progress * 100))%")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(.white.opacity(0.65))
                }
            } else {
                HStack(spacing: 12) {
                    Button {
                        Task { await installOnlineAndStart() }
                    } label: {
                        Text("Download & Setup Runtime")
                            .padding(.horizontal, 16)
                            .padding(.vertical, 8)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)

                    Button("Install from local .tar.gz...") {
                        pickLocalArchive()
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.large)
                }
            }

            if let err = runtimeManager.errorMessage {
                Text(err)
                    .font(.caption)
                    .foregroundStyle(.red)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 480)
                    .padding(.top, 4)
            }
        }
        .padding(40)
    }

    private var startingView: some View {
        VStack(spacing: 14) {
            ProgressView()
                .controlSize(.large)
            Text("Starting Cyber AnythingLLM...")
                .font(.headline)
                .foregroundStyle(.white)
            if let ver = runtimeManager.installedVersion {
                Text("Runtime v\(ver)")
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }

    private func errorView(_ message: String) -> some View {
        VStack(spacing: 16) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 40))
                .foregroundStyle(.yellow)
            Text("Failed to Start Backend")
                .font(.title2.bold())
                .foregroundStyle(.white)
            Text(message)
                .font(.body)
                .foregroundStyle(.white.opacity(0.8))
                .multilineTextAlignment(.center)
                .frame(maxWidth: 480)
            HStack(spacing: 12) {
                Button("Retry") {
                    Task { await processManager.startServices() }
                }
                .buttonStyle(.borderedProminent)

                Button("Open Logs Folder") {
                    NSWorkspace.shared.open(AppConfig.logsDir)
                }
                .buttonStyle(.bordered)
            }
        }
        .padding(32)
    }

    private func updateBanner(_ update: RuntimeManifest) -> some View {
        HStack {
            Image(systemName: "arrow.down.circle.fill")
                .foregroundStyle(.cyan)
            if let plan = runtimeManager.availableUpdatePlan, !plan.isLegacyFullArchive {
                Text("Update available: v\(update.version) — \(ByteFormat.string(plan.totalDownloadBytes)) patch")
                    .font(.system(size: 12, weight: .medium).monospacedDigit())
                    .foregroundStyle(.white)
            } else {
                Text("New runtime update available: v\(update.version)")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(.white)
            }
            Spacer()
            Button("Details") {
                showUpdatesSheet = true
            }
            .buttonStyle(.bordered)
            .controlSize(.small)

            Button("Update Now") {
                Task { await performUpdate(update) }
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.small)

            Button("Later") {
                runtimeManager.availableUpdate = nil
                runtimeManager.availableUpdatePlan = nil
            }
            .buttonStyle(.plain)
            .font(.system(size: 12))
            .foregroundStyle(.white.opacity(0.65))
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color(nsColor: NSColor(red: 0.11, green: 0.15, blue: 0.21, alpha: 1.0)))
    }

    private func bootstrap() async {
        runtimeManager.refreshInstalledState()
        if runtimeManager.isInstalled {
            await processManager.startServices()
            await runtimeManager.checkForUpdates(silent: true)
        }
    }

    private func installOnlineAndStart() async {
        do {
            try await runtimeManager.installFromManifest(
                beforeSwap: {
                    await processManager.stopServices()
                },
                afterSwap: {
                    await processManager.startServices()
                    return processManager.isRunning
                }
            )
            reloadTrigger = UUID()
        } catch {
            runtimeManager.errorMessage = error.localizedDescription
        }
    }

    private func performUpdate(_ manifest: RuntimeManifest) async {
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
        } catch {
            runtimeManager.errorMessage = error.localizedDescription
            if !processManager.isRunning {
                await processManager.startServices()
            }
        }
    }

    private func pickLocalArchive() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.allowedContentTypes = [.gzip, UTType(filenameExtension: "tgz") ?? .data]
        panel.begin { response in
            guard response == .OK, let url = panel.url else { return }
            Task {
                do {
                    try await runtimeManager.installFromLocalArchive(url) {
                        await processManager.stopServices()
                    }
                    await processManager.startServices()
                    reloadTrigger = UUID()
                } catch {
                    runtimeManager.errorMessage = error.localizedDescription
                }
            }
        }
    }
}
