import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, UserMinus, UserPlus, X } from 'lucide-react';
import type { PublicProfile, TravelPlan } from '../types/travel';
import {
  lookupUserByUsername,
  removeSharedUserFromPlan,
  sharePlanWithUser,
} from '../lib/firestoreService';
import { encodeQrSharePayload } from '../utils/travelLogic';

interface ShareTripModalProps {
  plan: TravelPlan;
  friends: PublicProfile[];
  onClose: () => void;
}

export const ShareTripModal: React.FC<ShareTripModalProps> = ({ plan, friends, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const qrPayload = encodeQrSharePayload({
    type: 'wayfarer-trip',
    planId: plan.id,
    shareCode: plan.shareCode,
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, qrPayload, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0F292E',
        light: '#FFFFFF',
      },
    }).catch(() => {
      // Ignore canvas render issue
    });
  }, [qrPayload]);

  const handleSaveQrImage = async () => {
    try {
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 520,
        margin: 2,
        color: { dark: '#0F292E', light: '#FFFFFF' },
      });

      const img = new Image();
      img.onload = () => {
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = 640;
        exportCanvas.height = 760;
        const ctx = exportCanvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#F8F7F4';
        ctx.fillRect(0, 0, 640, 760);

        ctx.fillStyle = '#0F292E';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Wayfarer Trip Pass', 320, 64);

        ctx.fillStyle = '#D95D39';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(plan.name.slice(0, 34), 320, 108);

        ctx.fillStyle = '#4A6166';
        ctx.font = '18px sans-serif';
        ctx.fillText(`${plan.locationName.slice(0, 40)} · ${plan.startDate}`, 320, 142);

        ctx.drawImage(img, 60, 175, 520, 520);

        ctx.fillStyle = '#4A6166';
        ctx.font = '16px monospace';
        ctx.fillText(`Code: ${plan.shareCode}`, 320, 728);

        const pngUrl = exportCanvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `wayfarer-${plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setStatusMsg('QR code image saved to your device storage.');
      };
      img.src = qrDataUrl;
    } catch {
      setErrorMsg('Could not export QR code image.');
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(plan.shareCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setErrorMsg('Could not copy share code.');
    }
  };

  const handleShareByUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const target = usernameInput.trim();
    if (!target) return;

    setBusy(true);
    try {
      const profile = await lookupUserByUsername(target);
      if (!profile) {
        setErrorMsg('No discoverable user found with that username.');
        setBusy(false);
        return;
      }
      await sharePlanWithUser(plan, profile);
      setStatusMsg(`Shared trip with @${profile.username}.`);
      setUsernameInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not share trip.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickShareFriend = async (friend: PublicProfile) => {
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await sharePlanWithUser(plan, friend);
      setStatusMsg(`Shared trip with @${friend.username}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not share trip.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveUser = async (uid: string, username: string) => {
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await removeSharedUserFromPlan(plan, uid);
      setStatusMsg(`Removed @${username} from this itinerary.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove user.');
    } finally {
      setBusy(false);
    }
  };

  const unsharedFriends = friends.filter(
    (f) => f.uid !== plan.ownerId && !plan.sharedWithUids.includes(f.uid),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-[#0F292E]/10 flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-[#0F292E]/10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#0F292E] font-display">Share Travel Plan</h2>
            <p className="text-xs text-[#4A6166] truncate max-w-[260px]">{plan.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
              {statusMsg}
            </div>
          )}

          {/* QR Code Block */}
          <div className="rounded-2xl bg-[#F8F7F4] p-5 flex flex-col items-center text-center border border-[#0F292E]/10">
            <div className="p-3 bg-white rounded-2xl shadow-sm">
              <canvas ref={canvasRef} data-testid="trip-qr-canvas" />
            </div>
            <p className="mt-3 text-xs text-[#4A6166]">
              Friends can scan this QR code in Wayfarer to join your trip.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                onClick={() => void handleSaveQrImage()}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F292E] text-white text-xs font-semibold hover:bg-[#173d44] inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Save QR to phone
              </button>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="min-h-[44px] px-4 rounded-xl border border-[#0F292E]/15 bg-white text-[#0F292E] text-xs font-semibold hover:bg-[#EAE6DD] inline-flex items-center gap-2 font-mono"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copiedCode ? 'Copied code' : plan.shareCode}
              </button>
            </div>
          </div>

          {/* Share via Username */}
          <div>
            <label htmlFor="share-username-input" className="block text-xs font-semibold text-[#0F292E] mb-1.5">
              Invite by friend&apos;s username
            </label>
            <form onSubmit={(e) => void handleShareByUsername(e)} className="flex gap-2">
              <input
                id="share-username-input"
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="Enter username (e.g. leo_travels)"
                className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-4 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                Invite
              </button>
            </form>

            {unsharedFriends.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-[#4A6166] mb-1.5">Quick invite from friends:</p>
                <div className="flex flex-wrap gap-1.5">
                  {unsharedFriends.map((f) => (
                    <button
                      key={f.uid}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQuickShareFriend(f)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#EAE6DD] text-xs font-medium text-[#0F292E] hover:bg-[#DFDAD0]"
                    >
                      + @{f.username}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Currently Shared Collaborators */}
          <div className="pt-4 border-t border-[#0F292E]/10">
            <h3 className="text-sm font-semibold text-[#0F292E]">
              Shared travelers ({plan.sharedUsers.length})
            </h3>
            {plan.sharedUsers.length === 0 ? (
              <p className="mt-1 text-xs text-[#4A6166]">
                No one else has been added to this itinerary yet.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[#0F292E]/10">
                {plan.sharedUsers.map((member) => (
                  <li key={member.uid} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F292E] truncate">
                        {member.fullName}
                      </p>
                      <p className="text-xs text-[#4A6166]">@{member.username}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemoveUser(member.uid, member.username)}
                      className="min-h-[40px] px-3 rounded-xl border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
