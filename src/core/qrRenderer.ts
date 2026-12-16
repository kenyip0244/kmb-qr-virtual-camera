import QRCode from 'qrcode';

export type AspectRatioMode = '16:9' | '4:3' | '1:1';
export type SurroundMode = 'white' | 'dark';

export interface QrRenderOptions {
  /** Target payload string (e.g. https://www.kmb.hk/?action=vc&vid=AB1234) */
  text: string;
  /** Output canvas width in pixels */
  width: number;
  /** Output canvas height in pixels */
  height: number;
  /** Quiet zone fraction on each side of the QR square (default 0.15 = 15%) */
  quietZoneRatio?: number;
  /** Surround fill color outside the centered QR square when aspect ratio != 1:1 */
  surround?: SurroundMode;
  /** Optional subtle debug caption drawn in the letterbox margin (never inside the 15% quiet zone) */
  plateCaption?: string;
}

export interface QrMatrixInfo {
  moduleCount: number;
  version: number;
  errorCorrectionLevel: 'H';
}

export const DEFAULT_QUIET_ZONE_RATIO = 0.15;

export function getAspectDimensions(mode: AspectRatioMode, baseHeight = 720): { width: number; height: number } {
  switch (mode) {
    case '16:9':
      return { width: Math.round((baseHeight * 16) / 9), height: baseHeight };
    case '4:3':
      return { width: Math.round((baseHeight * 4) / 3), height: baseHeight };
    case '1:1':
    default:
      return { width: baseHeight, height: baseHeight };
  }
}

/**
 * Generates a pure Level-H QR matrix and renders it onto a Canvas with:
 * - Pure white (#FFFFFF) background & pure black (#000000) modules
 * - Guaranteed 15% Quiet Zone around all four sides of the QR square
 * - Crisp integer-pixel module rendering (zero anti-aliasing blur)
 */
export function renderHighContrastQr(
  canvas: HTMLCanvasElement,
  options: QrRenderOptions
): QrMatrixInfo | null {
  const {
    text,
    width,
    height,
    quietZoneRatio = DEFAULT_QUIET_ZONE_RATIO,
    surround = 'white',
    plateCaption,
  } = options;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  ctx.imageSmoothingEnabled = false;

  // Fill outer frame
  ctx.fillStyle = surround === 'dark' ? '#0b0f19' : '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  if (!text) {
    return null;
  }

  // Generate QR matrix with Error Correction Level H
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const moduleCount = qr.modules.size;
  const data = qr.modules.data;

  // Centered square inside the aspect-ratio viewport
  const squareSize = Math.min(width, height);
  const squareX = Math.floor((width - squareSize) / 2);
  const squareY = Math.floor((height - squareSize) / 2);

  // Fill the entire centered QR square with pure #FFFFFF (includes 15% quiet zone)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(squareX, squareY, squareSize, squareSize);

  // Reserve 15% quiet zone on each side -> 70% active QR matrix region
  const quietZonePx = Math.ceil(squareSize * quietZoneRatio);
  const maxMatrixPx = squareSize - quietZonePx * 2;
  const modulePx = Math.max(1, Math.floor(maxMatrixPx / moduleCount));
  const actualMatrixPx = modulePx * moduleCount;

  // Center the crisp integer-scaled matrix inside the white square
  const offsetX = squareX + Math.floor((squareSize - actualMatrixPx) / 2);
  const offsetY = squareY + Math.floor((squareSize - actualMatrixPx) / 2);

  ctx.fillStyle = '#000000';
  for (let row = 0; row < moduleCount; row++) {
    const rowOffset = row * moduleCount;
    for (let col = 0; col < moduleCount; col++) {
      if (data[rowOffset + col]) {
        ctx.fillRect(offsetX + col * modulePx, offsetY + row * modulePx, modulePx, modulePx);
      }
    }
  }

  // Optional caption in the outer letterbox area (only if there is horizontal margin outside the QR square)
  if (plateCaption && squareX > 90) {
    ctx.fillStyle = surround === 'dark' ? '#94a3b8' : '#64748b';
    ctx.font = `600 ${Math.max(14, Math.round(height * 0.028))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plateCaption, squareX / 2, height / 2);
    ctx.fillText('ECC-H · 15% QZ', width - squareX / 2, height / 2);
  }

  return {
    moduleCount,
    version: qr.version,
    errorCorrectionLevel: 'H',
  };
}

/**
 * Exports a high-contrast QR Code PNG Blob at custom dimensions.
 */
export async function exportQrPngBlob(options: QrRenderOptions): Promise<Blob> {
  const offscreen = document.createElement('canvas');
  renderHighContrastQr(offscreen, options);
  return new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob'));
    }, 'image/png');
  });
}

/**
 * Creates a live MediaStream from a Canvas for virtual camera / WebRTC / video testing.
 */
export function createCanvasVideoStream(canvas: HTMLCanvasElement, fps = 30): MediaStream | null {
  if (typeof canvas.captureStream !== 'function') {
    return null;
  }
  return canvas.captureStream(fps);
}
