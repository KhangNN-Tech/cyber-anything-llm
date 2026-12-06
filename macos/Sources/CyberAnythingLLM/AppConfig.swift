import Foundation

enum AppConfig {
    static let appName = "CyberAnythingLLM"
    static let bundleIdentifier = "com.khangnn.cyber-anything-llm"
    static let githubRepo = "KhangNN-Tech/cyber-anything-llm"

    static var defaultManifestURL: URL {
        URL(string: "https://github.com/\(githubRepo)/releases/latest/download/latest.json")!
    }

    static var releasesAPIURL: URL {
        URL(string: "https://api.github.com/repos/\(githubRepo)/releases?per_page=20")!
    }

    static var releasesPageURL: URL {
        URL(string: "https://github.com/\(githubRepo)/releases")!
    }

    static var currentAppVersion: String {
        (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "0.0.0"
    }

    static var manifestURL: URL {
        if let custom = UserDefaults.standard.string(forKey: "CustomManifestURL"),
           !custom.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
           let url = URL(string: custom.trimmingCharacters(in: .whitespacesAndNewlines)) {
            return url
        }
        return defaultManifestURL
    }

    static var appSupportDir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        return base.appendingPathComponent("cyber-anything-llm", isDirectory: true)
    }

    static var runtimeDir: URL {
        appSupportDir.appendingPathComponent("runtime", isDirectory: true)
    }

    static var currentRuntimeDir: URL {
        runtimeDir.appendingPathComponent("current", isDirectory: true)
    }

    static var storageDir: URL {
        appSupportDir.appendingPathComponent("storage", isDirectory: true)
    }

    static var envDir: URL {
        appSupportDir.appendingPathComponent("env", isDirectory: true)
    }

    static var serverEnvFile: URL {
        envDir.appendingPathComponent("server.env", isDirectory: false)
    }

    static var logsDir: URL {
        appSupportDir.appendingPathComponent("logs", isDirectory: true)
    }

    static var serverLogFile: URL {
        logsDir.appendingPathComponent("server.log", isDirectory: false)
    }

    static var collectorLogFile: URL {
        logsDir.appendingPathComponent("collector.log", isDirectory: false)
    }

    static var nodeBinary: URL {
        currentRuntimeDir.appendingPathComponent("bin/node", isDirectory: false)
    }

    static var serverDir: URL {
        currentRuntimeDir.appendingPathComponent("server", isDirectory: true)
    }

    static var collectorDir: URL {
        currentRuntimeDir.appendingPathComponent("collector", isDirectory: true)
    }

    static var versionFile: URL {
        currentRuntimeDir.appendingPathComponent("version.txt", isDirectory: false)
    }

    static var installedManifestFile: URL {
        currentRuntimeDir.appendingPathComponent("manifest.json", isDirectory: false)
    }

    static var cacheDir: URL {
        appSupportDir.appendingPathComponent("cache", isDirectory: true)
    }

    static var releasesCacheFile: URL {
        cacheDir.appendingPathComponent("releases-cache.json", isDirectory: false)
    }

    static var dbBackupsDir: URL {
        appSupportDir.appendingPathComponent("backups", isDirectory: true)
    }

    static func ensureDirectories() throws {
        let fm = FileManager.default
        for dir in [appSupportDir, runtimeDir, storageDir, envDir, logsDir, cacheDir, dbBackupsDir] {
            try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        }
    }

    static func enrichedPATH() -> String {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        let existing = ProcessInfo.processInfo.environment["PATH"] ?? "/usr/bin:/bin:/usr/sbin:/sbin"
        let prefix = [
            currentRuntimeDir.appendingPathComponent("bin").path,
            "\(home)/.local/bin",
            "/opt/homebrew/bin",
            "/usr/local/bin",
            "\(home)/.npm-global/bin",
        ]
        let combined = (prefix + existing.split(separator: ":").map(String.init))
        var seen = Set<String>()
        return combined.filter { !$0.isEmpty && seen.insert($0).inserted }.joined(separator: ":")
    }
}
