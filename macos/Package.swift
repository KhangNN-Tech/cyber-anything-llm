// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CyberAnythingLLM",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(
            name: "CyberAnythingLLM",
            targets: ["CyberAnythingLLM"]
        )
    ],
    targets: [
        .executableTarget(
            name: "CyberAnythingLLM",
            path: "Sources/CyberAnythingLLM"
        )
    ]
)
