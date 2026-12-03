import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ImageUp, KeyRound, X } from 'lucide-react';
import type { CombinedUserProfile, TripShareToken } from '../types/travel';
import { joinPlanViaShareToken, previewShareToken } from '../lib/firestoreService';
import { decodeQrSharePayload, formatDateRange } from '../utils/travelLogic';
import { detectQrInImageElement, detectQrInVideoFrame } from '../utils/qrScan';

interface QrScannerModalProps {
  currentUser: CombinedUserProfile;
  onJoined: (planId: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  currentUser,
  onJoined,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanningLockRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [previewToken, setPreviewToken] = useState<TripShareToken | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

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

  const handleDecodedString = useCallback(
    async (raw: string): Promise<boolean> => {
      setErrorMsg('');
      const payload = decodeQrSharePayload(raw);
      const shareCode = payload?.shareCode ?? raw.trim();
      if (!shareCode || shareCode.length < 8) {
        setErrorMsg('That QR code is not a valid Wayfarer trip pass.');
        return false;
      }

      setBusy(true);
      try {
        const token = await previewShareToken(shareCode);
        if (!token) {
          setErrorMsg('No active travel plan found for that share code.');
          return false;
        }
        stopCamera();
        setPreviewToken(token);
        return true;
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to look up share code.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [stopCamera],
  );

  // Attach MediaStream to <video> whenever cameraActive becomes true
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setCameraError('Could not start live camera preview. Upload a QR image or enter the share code below.');
      });
    }
  }, [cameraActive]);

  const startCameraScanner = async () => {
    setCameraError('');
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera access is not supported in this browser. Upload a QR image or enter the share code below.',
      );
      return;
    }

    setStartingCamera(true);
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      // Enable continuous autofocus where supported (helps phones focus on nearby QR screens)
      const [track] = stream.getVideoTracks();
      if (track && typeof track.applyConstraints === 'function') {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
          });
        } catch {
          // Focus mode constraint not supported on all cameras
        }
      }

      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied or blocked. Allow camera access in browser settings, or upload a QR image below.',
        );
      } else {
        setCameraError('Could not access rear camera. Upload a QR image or paste the share code below.');
      }
    } finally {
      setStartingCamera(false);
    }
  };

  useEffect(() => {
    if (!cameraActive || previewToken) return;
    let cancelled = false;
    let rafId = 0;
    let lastScanAt = 0;
    let cooldownUntil = 0;

    const scanLoop = async (timestamp: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        !scanningLockRef.current &&
        timestamp >= cooldownUntil &&
        timestamp - lastScanAt >= 130
      ) {
        lastScanAt = timestamp;
        scanningLockRef.current = true;
        try {
          const decoded = await detectQrInVideoFrame(video, canvas);
          if (decoded && !cancelled) {
            const matched = await handleDecodedString(decoded);
            if (!matched) {
              // Brief pause before re-scanning so an invalid code doesn't spam lookups
              cooldownUntil = performance.now() + 1800;
            }
          }
        } finally {
          scanningLockRef.current = false;
        }
      }

      if (!cancelled) {
        rafId = window.requestAnimationFrame((ts) => void scanLoop(ts));
      }
    };

    rafId = window.requestAnimationFrame((ts) => void scanLoop(ts));
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [cameraActive, previewToken, handleDecodedString]);

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setBusy(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        void (async () => {
          try {
            const decoded = await detectQrInImageElement(img);
            if (decoded) {
              await handleDecodedString(decoded);
            } else {
              setBusy(false);
              setErrorMsg('No readable QR code found in that image.');
            }
          } catch {
            setBusy(false);
            setErrorMsg('Could not read that image. Try cropping closer to the QR code.');
          }
        })();
      };
      img.onerror = () => {
        setBusy(false);
        setErrorMsg('Unsupported image file.');
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      } else {
        setBusy(false);
      }
    };
    reader.onerror = () => {
      setBusy(false);
      setErrorMsg('Failed to read selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmJoin = async () => {
    if (!previewToken) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await joinPlanViaShareToken(previewToken, currentUser);
      onJoined(previewToken.planId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to join trip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-[#0F292E]/10 flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-[#0F292E]/10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#0F292E] font-display">Scan Trip QR Code</h2>
            <p className="text-xs text-[#4A6166]">Join a friend&apos;s itinerary via QR or share code.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR scanner"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {previewToken ? (
            <div className="rounded-2xl bg-[#F8F7F4] p-5 border border-[#0F292E]/10 space-y-3">
              <p className="text-xs font-semibold text-[#D95D39]">Trip found</p>
              <h3 className="text-xl font-bold text-[#0F292E] font-display">{previewToken.planName}</h3>
              <p className="text-sm text-[#4A6166]">
                {previewToken.locationName} · {formatDateRange(previewToken.startDate, previewToken.endDate)}
              </p>
              <p className="text-xs text-[#4A6166]">Organized by {previewToken.ownerName}</p>
              <div className="pt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewToken(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E]"
                >
                  Scan another
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmJoin()}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {busy ? 'Joining...' : 'Join Trip'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#0F292E] overflow-hidden relative aspect-square max-h-64 w-full flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover transform-gpu ${cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'}`}
                />
                <canvas ref={canvasRef} className="hidden" />
                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                    <div className="w-40 h-40 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,41,46,0.28)]" />
                    <span className="absolute bottom-2.5 px-2.5 py-1 rounded-lg bg-black/60 text-[11px] font-medium text-white">
                      Center QR code inside frame
                    </span>
                  </div>
                )}
                {!cameraActive && (
                  <div className="p-6 text-center text-[#F8F7F4] relative z-10">
                    <Camera className="w-10 h-10 mx-auto opacity-80" />
                    <p className="mt-2 text-sm font-medium">Camera QR Scanner</p>
                    <button
                      type="button"
                      disabled={startingCamera}
                      onClick={() => void startCameraScanner()}
                      className="mt-3 min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-xs font-semibold hover:bg-[#c24d2c] disabled:opacity-50"
                    >
                      {startingCamera ? 'Starting Camera...' : 'Start Camera'}
                    </button>
                  </div>
                )}
              </div>

              {cameraError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {cameraError}
                </p>
              )}

              <div className="flex items-center gap-3">
                <label
                  className={`w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4] text-sm font-semibold text-[#0F292E] hover:bg-[#EAE6DD] inline-flex items-center justify-center gap-2 cursor-pointer focus-within:ring-2 focus-within:ring-[#D95D39] ${
                    busy ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <ImageUp className="w-4 h-4" />
                  <span>Upload QR image from gallery</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={busy}
                    onChange={handleUploadQrImage}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-[#0F292E]/10">
                <label htmlFor="manual-share-code" className="block text-xs font-semibold text-[#0F292E] mb-1.5">
                  Or enter share code
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleDecodedString(manualCode);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-[#4A6166] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="manual-share-code"
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder="e.g. sh_m4k9..."
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 pl-9 pr-3 text-sm font-mono text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F292E] text-white text-sm font-semibold hover:bg-[#173d44] disabled:opacity-50"
                  >
                    Lookup
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
