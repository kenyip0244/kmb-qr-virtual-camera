// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KmbQrVirtualCam",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .library(
            name: "KmbQrVirtualCam",
            targets: ["KmbQrVirtualCam"]
        )
    ],
    targets: [
        .target(
            name: "KmbQrVirtualCam",
            path: "Sources/KmbQrVirtualCam"
        )
    ]
)
