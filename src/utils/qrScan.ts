import jsQR from 'jsqr';

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

export interface ScanDimensions {
  width: number;
  height: number;
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimension: number,
): ScanDimensions {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: 0, height: 0 };
  }
  const maxSide = Math.max(srcWidth, srcHeight);
  const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Computes a centered square crop covering `fraction` of the shorter edge.
 * Helps jsQR lock onto QR codes framed inside a square viewfinder on wide camera feeds.
 */
export function computeCenterSquareCrop(
  srcWidth: number,
  srcHeight: number,
  fraction = 0.72,
): CropRect {
  const safeFraction = Math.max(0.25, Math.min(1, fraction));
  const side = Math.max(1, Math.round(Math.min(srcWidth, srcHeight) * safeFraction));
  return {
    sx: Math.max(0, Math.round((srcWidth - side) / 2)),
    sy: Math.max(0, Math.round((srcHeight - side) / 2)),
    sw: side,
    sh: side,
  };
}

export function decodeQrFromImageData(imageData: ImageData): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data?.trim() ? result.data.trim() : null;
}

let cachedDetector: BarcodeDetectorInstance | null | undefined;

function getNativeQrDetector(): BarcodeDetectorInstance | null {
  if (cachedDetector !== undefined) {
    return cachedDetector;
  }
  const win = typeof window !== 'undefined' ? (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }) : undefined;
  if (!win?.BarcodeDetector) {
    cachedDetector = null;
    return null;
  }
  try {
    cachedDetector = new win.BarcodeDetector({ formats: ['qr_code'] });
  } catch {
    cachedDetector = null;
  }
  return cachedDetector;
}

export async function detectQrInVideoFrame(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement,
): Promise<string | null> {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  // 1. Prefer hardware-accelerated BarcodeDetector when available (Android Chrome, Edge, WebView)
  const detector = getNativeQrDetector();
  if (detector) {
    try {
      const codes = await detector.detect(video);
      const match = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim().length > 0);
      if (match?.rawValue) {
        return match.rawValue.trim();
      }
    } catch {
      // Fall through to jsQR
    }
  }

  // 2. Fallback to jsQR on a downscaled full frame (fast on mobile CPUs)
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const scaled = computeScaledDimensions(video.videoWidth, video.videoHeight, 640);
  if (scaled.width <= 0 || scaled.height <= 0) return null;

  scratchCanvas.width = scaled.width;
  scratchCanvas.height = scaled.height;
  ctx.drawImage(video, 0, 0, scaled.width, scaled.height);
  const fullData = ctx.getImageData(0, 0, scaled.width, scaled.height);
  const fullHit = decodeQrFromImageData(fullData);
  if (fullHit) return fullHit;

  // 3. Also check a centered square crop at higher effective QR resolution
  const crop = computeCenterSquareCrop(video.videoWidth, video.videoHeight, 0.72);
  const cropSize = Math.min(480, crop.sw);
  scratchCanvas.width = cropSize;
  scratchCanvas.height = cropSize;
  ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cropSize, cropSize);
  const cropData = ctx.getImageData(0, 0, cropSize, cropSize);
  return decodeQrFromImageData(cropData);
}

export async function detectQrInImageElement(img: HTMLImageElement): Promise<string | null> {
  const detector = getNativeQrDetector();
  if (detector) {
    try {
      const codes = await detector.detect(img);
      const match = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim().length > 0);
      if (match?.rawValue) {
        return match.rawValue.trim();
      }
    } catch {
      // Fall through to jsQR
    }
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Try multiple scales so both small QR exports and large phone screenshots decode reliably
  const targetMaxSizes = [960, 560, 1400];
  for (const maxDim of targetMaxSizes) {
    const dims = computeScaledDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim);
    if (dims.width <= 0 || dims.height <= 0) continue;
    canvas.width = dims.width;
    canvas.height = dims.height;
    ctx.drawImage(img, 0, 0, dims.width, dims.height);
    const data = ctx.getImageData(0, 0, dims.width, dims.height);
    const hit = decodeQrFromImageData(data);
    if (hit) return hit;
  }

  // Also check center crop (common in phone screenshots of QR cards)
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w > 0 && h > 0) {
    const crop = computeCenterSquareCrop(w, h, 0.8);
    const cropSide = Math.min(640, crop.sw);
    canvas.width = cropSide;
    canvas.height = cropSide;
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cropSide, cropSide);
    const cropData = ctx.getImageData(0, 0, cropSide, cropSide);
    const cropHit = decodeQrFromImageData(cropData);
    if (cropHit) return cropHit;
  }

  return null;
}
