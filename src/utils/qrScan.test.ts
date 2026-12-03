import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import {
  computeCenterSquareCrop,
  computeScaledDimensions,
  decodeQrFromImageData,
} from './qrScan';

test('computeScaledDimensions preserves aspect ratio and caps longest side', () => {
  assert.deepEqual(computeScaledDimensions(1920, 1080, 640), { width: 640, height: 360 });
  assert.deepEqual(computeScaledDimensions(480, 360, 640), { width: 480, height: 360 });
  assert.deepEqual(computeScaledDimensions(0, 480, 640), { width: 0, height: 0 });
});

test('computeCenterSquareCrop centers a square region inside rectangular video frames', () => {
  const crop = computeCenterSquareCrop(1280, 720, 0.75);
  assert.equal(crop.sw, 540);
  assert.equal(crop.sh, 540);
  assert.equal(crop.sx, 370);
  assert.equal(crop.sy, 90);
});

test('decodeQrFromImageData decodes a rendered Wayfarer trip QR code payload', () => {
  const payload = JSON.stringify({
    type: 'wayfarer-trip',
    planId: 'plan_abc123',
    shareCode: 'sh_demo12345',
  });
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const modules = qr.modules;
  const moduleCount = modules.size;
  const scale = 6;
  const quietZone = 4;
  const size = (moduleCount + quietZone * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mx = Math.floor(x / scale) - quietZone;
      const my = Math.floor(y / scale) - quietZone;
      const isDark =
        mx >= 0 &&
        my >= 0 &&
        mx < moduleCount &&
        my < moduleCount &&
        modules.get(my, mx);
      const idx = (y * size + x) * 4;
      // Match Wayfarer's #0F292E dark color on #FFFFFF background
      data[idx] = isDark ? 0x0f : 0xff;
      data[idx + 1] = isDark ? 0x29 : 0xff;
      data[idx + 2] = isDark ? 0x2e : 0xff;
      data[idx + 3] = 255;
    }
  }

  const decoded = decodeQrFromImageData({
    data,
    width: size,
    height: size,
    colorSpace: 'srgb',
  } as ImageData);

  assert.equal(decoded, payload);
});
