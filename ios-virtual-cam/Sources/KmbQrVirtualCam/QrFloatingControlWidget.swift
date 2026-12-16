import SwiftUI

/// In-App Floating Widget for iOS / iPadOS / macOS test hosts.
/// Allows developers to drag the panel anywhere on screen and quickly switch license plates
/// or aspect ratios while testing QR scanner views.
@available(iOS 16.0, macOS 13.0, *)
public struct QrFloatingControlWidget: View {
    @ObservedObject private var source: QrAVFoundationTestSource
    private let favoritePlates: [String]

    @State private var draftPlate: String = ""
    @State private var isExpanded: Bool = true
    @State private var dragOffset: CGSize = .zero
    @State private var committedOffset: CGSize = .zero

    public init(
        source: QrAVFoundationTestSource,
        favoritePlates: [String] = ["AB1234", "VK8296", "WA756"]
    ) {
        self.source = source
        self.favoritePlates = favoritePlates
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Image(systemName: "qrcode.viewfinder")
                    .foregroundColor(.pink)
                Text("KMB 懸浮快切 · \(source.currentPlate)")
                    .font(.caption.bold())
                    .foregroundColor(.white)
                Spacer()
                Button(action: { withAnimation(.spring()) { isExpanded.toggle() } }) {
                    Image(systemName: isExpanded ? "chevron.down" : "chevron.up")
                        .font(.caption.bold())
                        .foregroundColor(.gray)
                }
            }

            if isExpanded {
                HStack(spacing: 6) {
                    TextField("車牌 (如 AB1234)", text: $draftPlate)
                        .textFieldStyle(.roundedBorder)
                        .font(.system(.caption, design: .monospaced))
                        .onChange(of: draftPlate) { value in
                            let formatted = QrPixelBufferGenerator.formatPlate(value)
                            if formatted != value { draftPlate = formatted }
                        }
                    Button("套用") {
                        let clean = QrPixelBufferGenerator.formatPlate(draftPlate)
                        if !clean.isEmpty {
                            source.currentPlate = clean
                            draftPlate = ""
                        }
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.pink)
                    .controlSize(.small)
                }

                HStack(spacing: 6) {
                    ForEach(favoritePlates, id: \.self) { plate in
                        Button(plate) {
                            source.currentPlate = plate
                        }
                        .font(.system(.caption2, design: .monospaced).bold())
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(source.currentPlate == plate ? Color.pink : Color.white.opacity(0.12))
                        .foregroundColor(.white)
                        .cornerRadius(6)
                    }
                }

                Picker("比例", selection: $source.aspectRatio) {
                    ForEach(QrAspectRatio.allCases, id: \.self) { mode in
                        Text(mode.rawValue).tag(mode)
                    }
                }
                .pickerStyle(.segmented)
            }
        }
        .padding(12)
        .frame(width: 280)
        .background(.ultraThinMaterial.opacity(0.95))
        .background(Color(red: 0.07, green: 0.09, blue: 0.15).opacity(0.9))
        .cornerRadius(14)
        .overlay(
            RoundedRectangle(cornerRadius: 14)
                .stroke(Color.white.opacity(0.16), lineWidth: 1)
        )
        .shadow(color: .black.opacity(0.45), radius: 14, x: 0, y: 8)
        .offset(
            x: committedOffset.width + dragOffset.width,
            y: committedOffset.height + dragOffset.height
        )
        .gesture(
            DragGesture()
                .onChanged { value in
                    dragOffset = value.translation
                }
                .onEnded { value in
                    committedOffset.width += value.translation.width
                    committedOffset.height += value.translation.height
                    dragOffset = .zero
                }
        )
    }
}
