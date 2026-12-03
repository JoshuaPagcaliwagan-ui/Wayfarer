export async function fileToCompressedBase64(
  file: File,
  maxDimension = 360,
  quality = 0.78,
): Promise<string> {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await compressImageDataUrl(objectUrl, maxDimension, quality);
    } catch {
      // Fall back to FileReader DataURL if object URL decoding fails
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.readAsDataURL(file);
  });

  return compressImageDataUrl(dataUrl, maxDimension, quality);
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxDimension = 360,
  quality = 0.78,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image format.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas rendering unavailable.');
  }

  ctx.drawImage(img, 0, 0, width, height);

  let currentQuality = quality;
  let result = canvas.toDataURL('image/jpeg', currentQuality);
  // Ensure Base64 string stays strictly below Firestore schema maxLength (200,000)
  while (result.length > 160000 && currentQuality > 0.3) {
    currentQuality -= 0.12;
    result = canvas.toDataURL('image/jpeg', currentQuality);
  }
  return result;
}

export function captureVideoFrameBase64(
  video: HTMLVideoElement,
  maxDimension = 360,
  quality = 0.78,
): string {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error('Camera feed is still initializing. Please wait a moment and try again.');
  }
  const scale = Math.min(1, maxDimension / Math.max(vw, vh));
  const width = Math.max(1, Math.round(vw * scale));
  const height = Math.max(1, Math.round(vh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas rendering unavailable.');
  }
  ctx.drawImage(video, 0, 0, width, height);

  let currentQuality = quality;
  let result = canvas.toDataURL('image/jpeg', currentQuality);
  while (result.length > 160000 && currentQuality > 0.3) {
    currentQuality -= 0.12;
    result = canvas.toDataURL('image/jpeg', currentQuality);
  }
  return result;
}
