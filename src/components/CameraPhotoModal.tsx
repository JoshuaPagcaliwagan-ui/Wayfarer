import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImageUp, RefreshCw, Smartphone, Trash2, X } from 'lucide-react';
import { captureVideoFrameBase64, fileToCompressedBase64 } from '../utils/imageBase64';
import { isMobileDevice } from '../utils/device';

interface CameraPhotoModalProps {
  hasExistingPhoto: boolean;
  onSaveBase64: (base64: string) => Promise<void>;
  onClose: () => void;
}

type CameraFacing = 'user' | 'environment';

async function requestCameraStream(facing: CameraFacing): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    },
    { video: { facingMode: facing }, audio: false },
    { video: true, audio: false },
  ];

  let lastError: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        throw err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Unable to access camera.');
}

export const CameraPhotoModal: React.FC<CameraPhotoModalProps> = ({
  hasExistingPhoto,
  onSaveBase64,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const showMobileCameraAppOption = useMemo(() => isMobileDevice(), []);

  const [facingMode, setFacingMode] = useState<CameraFacing>('user');
  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Bind MediaStream to the always-sized <video> element identically to QrScannerModal
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', 'true');
    video.setAttribute('muted', '');
    if (video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setErrorMsg(
          showMobileCameraAppOption
            ? 'Live camera preview could not start. Tap "Open Phone Camera App" or upload from gallery below.'
            : 'Live camera preview could not start. Upload a photo from your computer below.',
        );
      });
    }
  }, [cameraActive, showMobileCameraAppOption]);

  const startLiveCamera = async (targetFacing: CameraFacing) => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        showMobileCameraAppOption
          ? 'Live camera preview is unavailable here. Tap "Open Phone Camera App" below instead.'
          : 'Live camera preview is unavailable in this browser. Please upload an image instead.',
      );
      return;
    }

    setStartingCamera(true);
    try {
      stopCamera();
      const stream = await requestCameraStream(targetFacing);
      streamRef.current = stream;
      setFacingMode(targetFacing);
      if (videoRef.current) {
        videoRef.current.muted = true;
        videoRef.current.defaultMuted = true;
        videoRef.current.playsInline = true;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.setAttribute('muted', '');
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          showMobileCameraAppOption
            ? 'Camera permission is blocked. Allow camera access in browser/app settings, or tap "Open Phone Camera App" below.'
            : 'Camera permission was denied. Allow camera access in your browser settings to use the webcam.',
        );
      } else {
        setErrorMsg(
          showMobileCameraAppOption
            ? 'Could not open live camera preview. Tap "Open Phone Camera App" or upload from gallery below.'
            : 'Could not open webcam. Please check your camera connection or upload an image.',
        );
      }
    } finally {
      setStartingCamera(false);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing: CameraFacing = facingMode === 'user' ? 'environment' : 'user';
    void startLiveCamera(nextFacing);
  };

  const handleCapturePhoto = async () => {
    if (!videoRef.current) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const base64 = captureVideoFrameBase64(videoRef.current);
      stopCamera();
      await onSaveBase64(base64);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save camera photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const base64 = await fileToCompressedBase64(file);
      await onSaveBase64(base64);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePhoto = async () => {
    setSaving(true);
    try {
      await onSaveBase64('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl border border-[#0F292E]/10 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0F292E] font-display">Profile Photo</h2>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close photo picker"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Match QrScannerModal's always-sized viewfinder so mobile WebViews render live video immediately */}
        <div className="rounded-2xl bg-[#0F292E] overflow-hidden relative aspect-square max-h-64 w-full flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover transform-gpu ${
              cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'
            }`}
          />
          {cameraActive && showMobileCameraAppOption && (
            <button
              type="button"
              disabled={startingCamera || saving}
              onClick={handleFlipCamera}
              aria-label="Switch front or back camera"
              className="absolute top-2.5 right-2.5 z-10 min-h-[38px] px-3 rounded-xl bg-black/60 text-white text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-sm hover:bg-black/75 disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Flip
            </button>
          )}
          {!cameraActive && (
            <div className="p-6 text-center text-[#F8F7F4] relative z-10">
              <Camera className="w-10 h-10 mx-auto opacity-80" />
              <p className="mt-2 text-sm font-medium">Live Profile Camera</p>
              <button
                type="button"
                disabled={saving || startingCamera}
                onClick={() => void startLiveCamera(facingMode)}
                className="mt-3 min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c24d2c] disabled:opacity-50"
              >
                {startingCamera ? 'Starting Camera...' : 'Start Camera'}
              </button>
            </div>
          )}
        </div>

        {cameraActive ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={stopCamera}
              className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCapturePhoto()}
              className="flex-1 min-h-[44px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Take Photo'}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {showMobileCameraAppOption && (
              <label
                className={`w-full min-h-[48px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4] text-sm font-semibold text-[#0F292E] hover:bg-[#EAE6DD] inline-flex items-center justify-center gap-2 cursor-pointer relative focus-within:ring-2 focus-within:ring-[#D95D39] ${
                  saving ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>{saving ? 'Processing photo...' : 'Open Phone Camera App'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  disabled={saving}
                  onChange={(e) => void handleFileSelected(e)}
                  className="sr-only"
                />
              </label>
            )}

            <label
              className={`w-full min-h-[48px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4] text-sm font-semibold text-[#0F292E] hover:bg-[#EAE6DD] inline-flex items-center justify-center gap-2 cursor-pointer relative focus-within:ring-2 focus-within:ring-[#D95D39] ${
                saving ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <ImageUp className="w-4 h-4" />
              <span>{saving ? 'Processing photo...' : 'Upload Photo from Gallery'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={saving}
                onChange={(e) => void handleFileSelected(e)}
                className="sr-only"
              />
            </label>

            {hasExistingPhoto && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleRemovePhoto()}
                className="w-full min-h-[44px] rounded-xl border border-red-200 text-sm font-medium text-red-700 hover:bg-red-50 inline-flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Revert to Initial Avatar
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
