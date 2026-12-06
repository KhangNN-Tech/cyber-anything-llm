import Foundation
import Darwin

private final class ProcessTracker: @unchecked Sendable {
    private let lock = NSLock()
    private var processes: [Process] = []

    func track(_ proc: Process) {
        lock.lock()
        processes.append(proc)
        lock.unlock()
    }

    func stopAll() {
        lock.lock()
        let procs = processes
        processes.removeAll()
        lock.unlock()

        for proc in procs where proc.isRunning {
            proc.terminate()
            let deadline = Date().addingTimeInterval(1.5)
            while proc.isRunning && Date() < deadline {
                Thread.sleep(forTimeInterval: 0.05)
            }
            if proc.isRunning {
                kill(proc.processIdentifier, SIGKILL)
            }
        }
    }
}

@MainActor
final class ProcessManager: ObservableObject {
    @Published var isRunning: Bool = false
    @Published var isStarting: Bool = false
    @Published var serverPort: Int = 3001
    @Published var collectorPort: Int = 8888
    @Published var startError: String? = nil

    private var serverProcess: Process?
    private var collectorProcess: Process?
    private var serverLogHandle: FileHandle?
    private var collectorLogHandle: FileHandle?
    private let tracker = ProcessTracker()

    var appURL: URL {
        URL(string: "http://127.0.0.1:\(serverPort)")!
    }

    func startServices() async {
        if isRunning || isStarting { return }
        isStarting = true
        startError = nil
        defer { isStarting = false }

        do {
            try AppConfig.ensureDirectories()
            let nodePath = AppConfig.nodeBinary.path
            guard FileManager.default.isExecutableFile(atPath: nodePath) else {
                startError = "Runtime Node binary not found."
                return
            }

            let sPort = Self.findAvailablePort(preferred: 3001)
            let cPort = Self.findAvailablePort(preferred: 8888, excluding: [sPort])
            self.serverPort = sPort
            self.collectorPort = cPort

            var env = ProcessInfo.processInfo.environment
            env["NODE_ENV"] = "production"
            env["PATH"] = AppConfig.enrichedPATH()
            env["STORAGE_DIR"] = AppConfig.storageDir.path
            env["SERVER_PORT"] = String(sPort)
            env["COLLECTOR_PORT"] = String(cPort)

            collectorLogHandle = try Self.openLogHandle(at: AppConfig.collectorLogFile)
            serverLogHandle = try Self.openLogHandle(at: AppConfig.serverLogFile)

            let collector = Process()
            collector.executableURL = URL(fileURLWithPath: nodePath)
            collector.arguments = ["index.js"]
            collector.currentDirectoryURL = AppConfig.collectorDir
            collector.environment = env
            collector.standardOutput = collectorLogHandle
            collector.standardError = collectorLogHandle
            try collector.run()
            collectorProcess = collector
            tracker.track(collector)

            let server = Process()
            server.executableURL = URL(fileURLWithPath: nodePath)
            server.arguments = ["index.js"]
            server.currentDirectoryURL = AppConfig.serverDir
            server.environment = env
            server.standardOutput = serverLogHandle
            server.standardError = serverLogHandle
            try server.run()
            serverProcess = server
            tracker.track(server)

            let ready = await waitForHealthCheck(port: sPort, timeoutSeconds: 30)
            if ready {
                isRunning = true
            } else {
                await stopServices()
                startError = "Backend did not respond on port \(sPort). Check server.log in Logs folder."
            }
        } catch {
            await stopServices()
            startError = error.localizedDescription
        }
    }

    func stopServices() async {
        isRunning = false
        stopServicesSync()
        serverProcess = nil
        collectorProcess = nil
        try? serverLogHandle?.close()
        try? collectorLogHandle?.close()
        serverLogHandle = nil
        collectorLogHandle = nil
    }

    nonisolated func stopServicesSync() {
        tracker.stopAll()
    }

    func restartServices() async {
        await stopServices()
        try? await Task.sleep(nanoseconds: 400_000_000)
        await startServices()
    }

    private func terminateProcess(_ process: Process?) {
        guard let process, process.isRunning else { return }
        process.terminate()
        let deadline = Date().addingTimeInterval(2.0)
        while process.isRunning && Date() < deadline {
            Thread.sleep(forTimeInterval: 0.05)
        }
        if process.isRunning {
            kill(process.processIdentifier, SIGKILL)
        }
    }

    private func waitForHealthCheck(port: Int, timeoutSeconds: Int) async -> Bool {
        let url = URL(string: "http://127.0.0.1:\(port)/api/ping")!
        let deadline = Date().addingTimeInterval(TimeInterval(timeoutSeconds))
        while Date() < deadline {
            if let serverProcess, !serverProcess.isRunning {
                return false
            }
            var req = URLRequest(url: url)
            req.timeoutInterval = 1.5
            if let (_, response) = try? await URLSession.shared.data(for: req),
               let http = response as? HTTPURLResponse,
               http.statusCode == 200 {
                return true
            }
            try? await Task.sleep(nanoseconds: 300_000_000)
        }
        return false
    }

    private static func openLogHandle(at url: URL) throws -> FileHandle {
        let fm = FileManager.default
        if !fm.fileExists(atPath: url.path) {
            fm.createFile(atPath: url.path, contents: nil)
        }
        let handle = try FileHandle(forWritingTo: url)
        try handle.seekToEnd()
        return handle
    }

    private static func findAvailablePort(preferred: Int, excluding: Set<Int> = []) -> Int {
        if !excluding.contains(preferred), isPortFree(preferred) {
            return preferred
        }
        for candidate in (preferred + 1)..<(preferred + 100) {
            if !excluding.contains(candidate), isPortFree(candidate) {
                return candidate
            }
        }
        return preferred
    }

    private static func isPortFree(_ port: Int) -> Bool {
        let sock = socket(AF_INET, SOCK_STREAM, 0)
        guard sock >= 0 else { return false }
        defer { close(sock) }

        var addr = sockaddr_in()
        addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = in_port_t(UInt16(port).bigEndian)
        addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

        let result = withUnsafePointer(to: &addr) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                Darwin.bind(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        return result == 0
    }
}
