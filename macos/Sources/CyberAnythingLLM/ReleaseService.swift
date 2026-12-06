import Foundation

private struct CachedReleasesEnvelope: Codable {
    let etag: String?
    let fetchedAt: Date
    let releases: [GitHubRelease]
}

final class ReleaseService {
    private var manifestCache: [String: RuntimeManifest] = [:]

    func fetchReleases(forceRefresh: Bool = false) async throws -> [GitHubRelease] {
        try? AppConfig.ensureDirectories()
        let cached = loadCache()

        var req = URLRequest(url: AppConfig.releasesAPIURL)
        req.timeoutInterval = 20
        req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        req.setValue("CyberAnythingLLM/\(AppConfig.currentAppVersion)", forHTTPHeaderField: "User-Agent")
        if !forceRefresh, let etag = cached?.etag {
            req.setValue(etag, forHTTPHeaderField: "If-None-Match")
        }

        do {
            let (data, response) = try await URLSession.shared.data(for: req)
            guard let http = response as? HTTPURLResponse else {
                throw RuntimeError.downloadFailed("Invalid response from GitHub API.")
            }

            if http.statusCode == 304, let cached {
                return cached.releases
            }

            if http.statusCode == 403 || http.statusCode == 429 {
                if let cached {
                    return cached.releases
                }
                throw RuntimeError.downloadFailed("GitHub API rate limit reached. Try again later.")
            }

            guard (200...299).contains(http.statusCode) else {
                throw RuntimeError.downloadFailed("GitHub Releases API HTTP \(http.statusCode)")
            }

            let decoded = try JSONDecoder().decode([GitHubRelease].self, from: data)
            let published = decoded.filter { !$0.draft }
            let etag = http.value(forHTTPHeaderField: "ETag")
            saveCache(CachedReleasesEnvelope(etag: etag, fetchedAt: Date(), releases: published))
            return published
        } catch {
            if let cached {
                return cached.releases
            }
            throw error
        }
    }

    func fetchManifest(for release: GitHubRelease) async throws -> RuntimeManifest {
        if let existing = manifestCache[release.tagName] {
            return existing
        }

        guard let asset = release.manifestAsset,
              let url = URL(string: asset.browserDownloadUrl) else {
            throw RuntimeError.invalidManifest
        }

        var req = URLRequest(url: url)
        req.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        req.timeoutInterval = 20
        let (data, response) = try await URLSession.shared.data(for: req)
        if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
            throw RuntimeError.downloadFailed("Manifest HTTP \(http.statusCode)")
        }
        guard let manifest = try? JSONDecoder().decode(RuntimeManifest.self, from: data) else {
            throw RuntimeError.invalidManifest
        }
        manifestCache[release.tagName] = manifest
        return manifest
    }

    private func loadCache() -> CachedReleasesEnvelope? {
        guard let data = try? Data(contentsOf: AppConfig.releasesCacheFile) else { return nil }
        return try? JSONDecoder().decode(CachedReleasesEnvelope.self, from: data)
    }

    private func saveCache(_ envelope: CachedReleasesEnvelope) {
        guard let data = try? JSONEncoder().encode(envelope) else { return }
        try? data.write(to: AppConfig.releasesCacheFile, options: .atomic)
    }
}
