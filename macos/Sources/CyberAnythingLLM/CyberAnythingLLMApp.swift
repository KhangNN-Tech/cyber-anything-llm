import SwiftUI
import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    var onWillTerminate: (() -> Void)?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationWillTerminate(_ notification: Notification) {
        onWillTerminate?()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }
}

@main
struct CyberAnythingLLMApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var runtimeManager = RuntimeManager()
    @StateObject private var processManager = ProcessManager()
    @State private var reloadTrigger = UUID()
    @State private var showUpdatesSheet = false

    var body: some Scene {
        WindowGroup("Cyber AnythingLLM") {
            ContentView(
                runtimeManager: runtimeManager,
                processManager: processManager,
                reloadTrigger: $reloadTrigger,
                showUpdatesSheet: $showUpdatesSheet
            )
            .onAppear {
                appDelegate.onWillTerminate = { [processManager] in
                    processManager.stopServicesSync()
                }
            }
        }
        .commands {
            CommandGroup(after: .appInfo) {
                Button("Updates & Versions...") {
                    showUpdatesSheet = true
                }
                .keyboardShortcut("u", modifiers: .command)
                Divider()
                Button("Open Data Folder") {
                    try? AppConfig.ensureDirectories()
                    NSWorkspace.shared.open(AppConfig.appSupportDir)
                }
                Button("Open Logs Folder") {
                    try? AppConfig.ensureDirectories()
                    NSWorkspace.shared.open(AppConfig.logsDir)
                }
            }

            CommandMenu("App") {
                Button("Reload Page") {
                    reloadTrigger = UUID()
                }
                .keyboardShortcut("r", modifiers: .command)

                Button("Restart Backend") {
                    Task {
                        await processManager.restartServices()
                        reloadTrigger = UUID()
                    }
                }
                .keyboardShortcut("r", modifiers: [.command, .shift])
            }
        }
    }
}
