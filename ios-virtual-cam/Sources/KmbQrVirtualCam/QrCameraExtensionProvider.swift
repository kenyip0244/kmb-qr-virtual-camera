import Foundation
import CoreMedia
import CoreVideo

#if canImport(CoreMediaIO) && os(macOS)
import CoreMediaIO

/// Apple official CoreMediaIO Camera Extension provider for KMB QR Virtual Camera.
/// Generates 30fps BGRA32 CMSampleBuffers containing Level-H QR Codes with 15% Quiet Zone.
@available(macOS 12.3, *)
public final class QrCameraExtensionProvider: NSObject, CMIOExtensionProviderSource {
    public private(set) var provider: CMIOExtensionProvider!
    private var deviceSource: QrCameraExtensionDevice!

    public init(clientQueue: DispatchQueue?) {
        super.init()
        provider = CMIOExtensionProvider(source: self, clientQueue: clientQueue)
        deviceSource = QrCameraExtensionDevice(localizedName: "KMB QR Virtual Camera")
        do {
            try provider.addDevice(deviceSource.device)
        } catch {
            fatalError("Failed to register CoreMediaIO virtual camera device: \(error)")
        }
    }

    public func connect(to client: CMIOExtensionClient) throws {}
    public func disconnect(from client: CMIOExtensionClient) {}

    public var availableProperties: Set<CMIOExtensionProperty> {
        [.providerManufacturer]
    }

    public func providerProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionProviderProperties {
        let props = CMIOExtensionProviderProperties(dictionary: [:])
        if properties.contains(.providerManufacturer) {
            props.manufacturer = "KMB QR Virtual Camera Test Suite"
        }
        return props
    }

    public func setProviderProperties(_ providerProperties: CMIOExtensionProviderProperties) throws {}
}

@available(macOS 12.3, *)
public final class QrCameraExtensionDevice: NSObject, CMIOExtensionDeviceSource {
    public private(set) var device: CMIOExtensionDevice!
    private var streamSource: QrCameraExtensionStream!

    public init(localizedName: String) {
        super.init()
        let deviceID = UUID()
        device = CMIOExtensionDevice(
            localizedName: localizedName,
            deviceID: deviceID,
            legacyDeviceID: nil,
            source: self
        )

        let dims = CMVideoDimensions(width: 1280, height: 720)
        var formatDesc: CMFormatDescription?
        CMVideoFormatDescriptionCreate(
            allocator: kCFAllocatorDefault,
            codecType: kCVPixelFormatType_32BGRA,
            width: dims.width,
            height: dims.height,
            extensions: nil,
            formatDescriptionOut: &formatDesc
        )

        let videoStreamFormat = CMIOExtensionStreamFormat(
            formatDescription: formatDesc!,
            maxFrameDuration: CMTime(value: 1, timescale: 30),
            minFrameDuration: CMTime(value: 1, timescale: 30),
            validFrameDurations: nil
        )

        streamSource = QrCameraExtensionStream(
            localizedName: "KMB QR Video Stream",
            streamID: UUID(),
            streamFormat: videoStreamFormat,
            device: device
        )

        do {
            try device.addStream(streamSource.stream)
        } catch {
            fatalError("Failed to add CoreMediaIO video stream: \(error)")
        }
    }

    public var availableProperties: Set<CMIOExtensionProperty> {
        [.deviceTransportType, .deviceModel]
    }

    public func deviceProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionDeviceProperties {
        let props = CMIOExtensionDeviceProperties(dictionary: [:])
        if properties.contains(.deviceTransportType) {
            props.transportType = kIOAudioDeviceTransportTypeVirtual
        }
        if properties.contains(.deviceModel) {
            props.model = "KMB QR Virtual Camera v1.0"
        }
        return props
    }

    public func setDeviceProperties(_ deviceProperties: CMIOExtensionDeviceProperties) throws {}
}

@available(macOS 12.3, *)
public final class QrCameraExtensionStream: NSObject, CMIOExtensionStreamSource {
    public private(set) var stream: CMIOExtensionStream!
    private let device: CMIOExtensionDevice
    private let streamFormat: CMIOExtensionStreamFormat
    private let generator = QrPixelBufferGenerator()
    private let plateStore = KmbSharedPlateStore()
    private let timerQueue = DispatchQueue(label: "hk.kmb.qrvirtualcam.cmio.stream")
    private var timer: DispatchSourceTimer?
    private var activeClients = 0

    public init(
        localizedName: String,
        streamID: UUID,
        streamFormat: CMIOExtensionStreamFormat,
        device: CMIOExtensionDevice
    ) {
        self.device = device
        self.streamFormat = streamFormat
        super.init()
        self.stream = CMIOExtensionStream(
            localizedName: localizedName,
            streamID: streamID,
            direction: .source,
            clockType: .hostTime,
            source: self
        )
    }

    public var formats: [CMIOExtensionStreamFormat] { [streamFormat] }

    public var availableProperties: Set<CMIOExtensionProperty> {
        [.streamActiveFormatIndex, .streamFrameDuration]
    }

    public func streamProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionStreamProperties {
        let props = CMIOExtensionStreamProperties(dictionary: [:])
        if properties.contains(.streamActiveFormatIndex) {
            props.activeFormatIndex = 0
        }
        if properties.contains(.streamFrameDuration) {
            props.frameDuration = CMTime(value: 1, timescale: 30)
        }
        return props
    }

    public func setStreamProperties(_ streamProperties: CMIOExtensionStreamProperties) throws {}

    public func authorizedToStartStream(for client: CMIOExtensionClient) -> Bool { true }

    public func startStream() throws {
        activeClients += 1
        guard timer == nil else { return }

        let source = DispatchSource.makeTimerSource(queue: timerQueue)
        source.schedule(deadline: .now(), repeating: .milliseconds(33))
        source.setEventHandler { [weak self] in
            self?.emitFrame()
        }
        timer = source
        source.resume()
    }

    public func stopStream() throws {
        activeClients = max(0, activeClients - 1)
        if activeClients == 0 {
            timer?.cancel()
            timer = nil
        }
    }

    private func emitFrame() {
        let plate = plateStore.activePlate
        let dims = plateStore.activeAspect.dimensions(baseHeight: 720)
        guard let pixelBuffer = generator.makePixelBuffer(plate: plate, width: dims.width, height: dims.height) else {
            return
        }
        let now = CMClockGetTime(CMClockGetHostTimeClock())
        guard let sampleBuffer = generator.makeSampleBuffer(from: pixelBuffer, pts: now) else {
            return
        }
        stream.send(
            sampleBuffer,
            discontinuity: [],
            hostTimeInNanoseconds: UInt64(now.seconds * Double(NSEC_PER_SEC))
        )
    }
}
#endif
