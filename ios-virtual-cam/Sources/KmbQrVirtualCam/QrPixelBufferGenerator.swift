import Foundation
import CoreImage
import CoreGraphics
import CoreVideo
import CoreMedia

public enum QrAspectRatio: String, CaseIterable, Sendable {
    case ratio16x9 = "16:9"
    case ratio4x3 = "4:3"
    case ratio1x1 = "1:1"

    public func dimensions(baseHeight: Int = 720) -> (width: Int, height: Int) {
        switch self {
        case .ratio16x9: return (baseHeight * 16 / 9, baseHeight)
        case .ratio4x3: return (baseHeight * 4 / 3, baseHeight)
        case .ratio1x1: return (baseHeight, baseHeight)
        }
    }
}

/// Shared App Group state store so the host app, Floating Widget, and CoreMediaIO Camera Extension
/// stay synchronized on the active license plate.
public final class KmbSharedPlateStore {
    public static let defaultSuiteName = "group.hk.kmb.qrvirtualcam"
    private static let plateKey = "active_plate"
    private static let aspectKey = "active_aspect"

    private let defaults: UserDefaults

    public init(suiteName: String = KmbSharedPlateStore.defaultSuiteName) {
        self.defaults = UserDefaults(suiteName: suiteName) ?? .standard
    }

    public var activePlate: String {
        get { defaults.string(forKey: Self.plateKey) ?? "AB1234" }
        set {
            let formatted = QrPixelBufferGenerator.formatPlate(newValue)
            if !formatted.isEmpty {
                defaults.set(formatted, forKey: Self.plateKey)
            }
        }
    }

    public var activeAspect: QrAspectRatio {
        get {
            guard let raw = defaults.string(forKey: Self.aspectKey),
                  let ratio = QrAspectRatio(rawValue: raw) else {
                return .ratio16x9
            }
            return ratio
        }
        set { defaults.set(newValue.rawValue, forKey: Self.aspectKey) }
    }
}

/// High-contrast Level-H QR Code renderer producing CVPixelBuffer & CMSampleBuffer frames
/// with a guaranteed 15% Quiet Zone around all four sides.
public final class QrPixelBufferGenerator {
    public static let kmbBaseURL = "https://www.kmb.hk/?action=vc&vid="
    public static let quietZoneRatio: CGFloat = 0.15

    private let ciContext = CIContext(options: [.useSoftwareRenderer: false])

    public init() {}

    public static func formatPlate(_ raw: String) -> String {
        raw.components(separatedBy: .whitespacesAndNewlines)
            .joined()
            .uppercased()
    }

    public static func buildKmbURL(for rawPlate: String) -> String {
        let clean = formatPlate(rawPlate)
        guard !clean.isEmpty else { return "" }
        return "\(kmbBaseURL)\(clean)"
    }

    /// Generates a crisp BGRA32 CVPixelBuffer with white background, black QR modules,
    /// Level-H error correction, and 15% quiet zone.
    public func makePixelBuffer(
        plate: String,
        width: Int = 1280,
        height: Int = 720,
        darkSurround: Bool = false
    ) -> CVPixelBuffer? {
        let urlString = Self.buildKmbURL(for: plate)
        guard !urlString.isEmpty, let payload = urlString.data(using: .utf8) else {
            return nil
        }

        guard let filter = CIFilter(name: "CIQRCodeGenerator") else { return nil }
        filter.setValue(payload, forKey: "inputMessage")
        filter.setValue("H", forKey: "inputCorrectionLevel")
        guard let qrCIImage = filter.outputImage else { return nil }

        let attrs: [CFString: Any] = [
            kCVPixelBufferCGImageCompatibilityKey: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey: true,
            kCVPixelBufferIOSurfacePropertiesKey: [:]
        ]

        var pixelBufferOut: CVPixelBuffer?
        let status = CVPixelBufferCreate(
            kCFAllocatorDefault,
            width,
            height,
            kCVPixelFormatType_32BGRA,
            attrs as CFDictionary,
            &pixelBufferOut
        )
        guard status == kCVReturnSuccess, let pixelBuffer = pixelBufferOut else {
            return nil
        }

        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }

        guard let baseAddress = CVPixelBufferGetBaseAddress(pixelBuffer) else { return nil }
        let bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer)
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue

        guard let ctx = CGContext(
            data: baseAddress,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: colorSpace,
            bitmapInfo: bitmapInfo
        ) else {
            return nil
        }

        ctx.interpolationQuality = .none
        ctx.setShouldAntialias(false)

        // Outer frame background
        if darkSurround {
            ctx.setFillColor(red: 11.0 / 255.0, green: 15.0 / 255.0, blue: 25.0 / 255.0, alpha: 1.0)
        } else {
            ctx.setFillColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 1.0)
        }
        ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))

        // Centered pure-white QR square (includes 15% Quiet Zone)
        let squareSize = CGFloat(min(width, height))
        let squareX = floor((CGFloat(width) - squareSize) / 2.0)
        let squareY = floor((CGFloat(height) - squareSize) / 2.0)
        ctx.setFillColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 1.0)
        ctx.fill(CGRect(x: squareX, y: squareY, width: squareSize, height: squareSize))

        // Render nearest-neighbor QR matrix inside the 70% inner area (15% quiet zone per side)
        let quietZone = ceil(squareSize * Self.quietZoneRatio)
        let innerSize = squareSize - quietZone * 2.0
        let moduleCount = qrCIImage.extent.width
        let scale = max(1.0, floor(innerSize / moduleCount))
        let drawSize = moduleCount * scale
        let drawX = squareX + floor((squareSize - drawSize) / 2.0)
        let drawY = squareY + floor((squareSize - drawSize) / 2.0)

        if let cgQR = ciContext.createCGImage(qrCIImage, from: qrCIImage.extent) {
            ctx.draw(cgQR, in: CGRect(x: drawX, y: drawY, width: drawSize, height: drawSize))
        }

        return pixelBuffer
    }

    /// Wraps a CVPixelBuffer into a CMSampleBuffer with presentation timestamp.
    public func makeSampleBuffer(from pixelBuffer: CVPixelBuffer, pts: CMTime) -> CMSampleBuffer? {
        var formatDesc: CMVideoFormatDescription?
        guard CMVideoFormatDescriptionCreateForImageBuffer(
            allocator: kCFAllocatorDefault,
            imageBuffer: pixelBuffer,
            formatDescriptionOut: &formatDesc
        ) == noErr, let desc = formatDesc else {
            return nil
        }

        var timing = CMSampleTimingInfo(
            duration: CMTime(value: 1, timescale: 30),
            presentationTimeStamp: pts,
            decodeTimeStamp: .invalid
        )

        var sampleBufferOut: CMSampleBuffer?
        let status = CMSampleBufferCreateReadyWithImageBuffer(
            allocator: kCFAllocatorDefault,
            imageBuffer: pixelBuffer,
            formatDescription: desc,
            sampleTiming: &timing,
            sampleBufferOut: &sampleBufferOut
        )
        return status == noErr ? sampleBufferOut : nil
    }
}
