import Foundation

enum ComponentLayerType: String, Codable, Equatable {
    case file
    case directory
    case overlay
}

struct RuntimeComponentSpec: Codable, Equatable {
    let fingerprint: String
    let url: String
    let sha256: String
    let size: Int64
    let targetPath: String
    let type: ComponentLayerType
}

struct RuntimeManifest: Codable, Equatable {
    let schemaVersion: Int?
    let version: String
    let arch: String?
    let url: String?
    let sha256: String?
    let notes: String?
    let publishedAt: String?
    let minAppVersion: String?
    let dmgUrl: String?
    let prismaSchemaHash: String?
    let components: [String: RuntimeComponentSpec]?

    var isLayered: Bool {
        (schemaVersion ?? 1) >= 2 && !(components?.isEmpty ?? true)
    }

    static let orderedComponentKeys = [
        "node",
        "server-src",
        "frontend",
        "server-deps",
        "collector-src",
        "collector-deps",
    ]
}

struct InstalledComponent: Codable, Equatable {
    let fingerprint: String
    let sha256: String
    let size: Int64
    let targetPath: String
    let type: ComponentLayerType
}

struct InstalledManifest: Codable, Equatable {
    let schemaVersion: Int
    let version: String
    let installedAt: String
    let prismaSchemaHash: String?
    let components: [String: InstalledComponent]
}

struct PatchComponentItem: Identifiable, Equatable {
    let name: String
    let spec: RuntimeComponentSpec
    let willDownload: Bool

    var id: String { name }

    var displayName: String {
        switch name {
        case "node": return "Node.js Runtime"
        case "server-src": return "Server Source"
        case "frontend": return "Web Interface"
        case "server-deps": return "Server Dependencies"
        case "collector-src": return "Collector Source"
        case "collector-deps": return "Collector Dependencies"
        default: return name
        }
    }
}

struct PatchPlan: Equatable {
    let manifest: RuntimeManifest
    let items: [PatchComponentItem]
    let isLegacyFullArchive: Bool
    let requiresPrismaGenerate: Bool
    let requiresAppUpdate: Bool
    let schemaChanged: Bool

    var toDownload: [PatchComponentItem] {
        items.filter { $0.willDownload }
    }

    var toReuse: [PatchComponentItem] {
        items.filter { !$0.willDownload }
    }

    var totalDownloadBytes: Int64 {
        toDownload.reduce(0) { $0 + $1.spec.size }
    }

    var savedBytes: Int64 {
        toReuse.reduce(0) { $0 + $1.spec.size }
    }

    var totalBytes: Int64 {
        items.reduce(0) { $0 + $1.spec.size }
    }

    var savingsPercent: Int {
        guard totalBytes > 0 else { return 0 }
        return Int((Double(savedBytes) / Double(totalBytes)) * 100.0)
    }
}

struct GitHubReleaseAsset: Codable, Equatable, Identifiable {
    let id: Int
    let name: String
    let size: Int64
    let browserDownloadUrl: String

    enum CodingKeys: String, CodingKey {
        case id, name, size
        case browserDownloadUrl = "browser_download_url"
    }
}

struct GitHubRelease: Codable, Equatable, Identifiable {
    let id: Int
    let tagName: String
    let name: String?
    let body: String?
    let publishedAt: String?
    let prerelease: Bool
    let draft: Bool
    let htmlUrl: String
    let assets: [GitHubReleaseAsset]

    enum CodingKeys: String, CodingKey {
        case id, name, body, prerelease, draft, assets
        case tagName = "tag_name"
        case publishedAt = "published_at"
        case htmlUrl = "html_url"
    }

    var cleanVersion: String {
        tagName.trimmingCharacters(in: CharacterSet(charactersIn: "vV \n\t"))
    }

    var manifestAsset: GitHubReleaseAsset? {
        assets.first { $0.name == "latest.json" }
    }

    var dmgAsset: GitHubReleaseAsset? {
        assets.first { $0.name.hasSuffix(".dmg") }
    }

    var hasLayeredAssets: Bool {
        assets.contains { $0.name.hasPrefix("layer-") && $0.name.hasSuffix(".tar.gz") } || manifestAsset != nil
    }
}

enum ByteFormat {
    static func string(_ bytes: Int64) -> String {
        let formatter = ByteCountFormatter()
        formatter.allowedUnits = [.useKB, .useMB, .useGB]
        formatter.countStyle = .file
        return formatter.string(fromByteCount: max(0, bytes))
    }
}
