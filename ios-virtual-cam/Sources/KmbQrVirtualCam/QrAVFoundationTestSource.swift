import Foundation
import AVFoundation
import CoreMedia
import CoreVideo

/// AVFoundation test video source for iOS / iPadOS / Simulator.
/// Continuously emits high-contrast Level-H QR CMSampleBuffers at 30fps to a callback
/// or an AVSampleBufferDisplayLayer so scanner pipelines can be tested without a physical camera.
public final class QrAVFoundationTestSource: ObservableObject {
    @Published public var currentPlate: String {
        didSet {
            let formatted = QrPixelBufferGenerator.formatPlate(currentPlate)
            if formatted != currentPlate {
                currentPlate = formatted
                return
            }
            plateStore.activePlate = formatted
        }
    }

    @Published public var aspectRatio: QrAspectRatio = .ratio16x9 {
        didSet { plateStore.activeAspect = aspectRatio }
    }

    @Published public private(set) var isRunning: Bool = false

    private let generator = QrPixelBufferGenerator()
    private let plateStore: KmbSharedPlateStore
    private let queue = DispatchQueue(label: "hk.kmb.qrvirtualcam.avfoundation")
    private var timer: DispatchSourceTimer?

    public var onSampleBuffer: ((CMSampleBuffer) -> Void)?
    public weak var displayLayer: AVSampleBufferDisplayLayer?

    public init(plateStore: KmbSharedPlateStore = KmbSharedPlateStore()) {
        self.plateStore = plateStore
        self.currentPlate = plateStore.activePlate
        self.aspectRatio = plateStore.activeAspect
    }

    public func start(fps: Int = 30) {
        guard !isRunning else { return }
        isRunning = true

        let intervalMs = max(16, 1000 / max(1, fps))
        let source = DispatchSource.makeTimerSource(queue: queue)
        source.schedule(deadline: .now(), repeating: .milliseconds(intervalMs))
        source.setEventHandler { [weak self] in
            self?.produceFrame()
        }
        timer = source
        source.resume()
    }

    public func stop() {
        timer?.cancel()
        timer = nil
        isRunning = false
    }

    private func produceFrame() {
        let dims = aspectRatio.dimensions(baseHeight: 720)
        guard let pb = generator.makePixelBuffer(plate: currentPlate, width: dims.width, height: dims.height) else {
            return
        }
        let now = CMClockGetTime(CMClockGetHostTimeClock())
        guard let sb = generator.makeSampleBuffer(from: pb, pts: now) else {
            return
        }
        onSampleBuffer?(sb)
        if let layer = displayLayer {
            DispatchQueue.main.async {
                if layer.isReadyForMoreMediaData {
                    layer.enqueue(sb)
                }
            }
        }
    }
}
