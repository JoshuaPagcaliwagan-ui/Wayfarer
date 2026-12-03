import React, { useState } from 'react';
import { MapPin, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import type { PublicProfile } from '../types/travel';
import { addFriend, removeFriend } from '../lib/firestoreService';
import { UserAvatar } from './UserAvatar';

interface PublicProfileModalProps {
  profile: PublicProfile;
  currentUid: string;
  isFriend: boolean;
  onClose: () => void;
}

export const PublicProfileModal: React.FC<PublicProfileModalProps> = ({
  profile,
  currentUid,
  isFriend,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);

  const handleToggleFriend = async () => {
    setBusy(true);
    try {
      if (isFriend) {
        await removeFriend(currentUid, profile.uid);
      } else {
        await addFriend(currentUid, profile.uid);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-[#0F292E]/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-[#0F292E]/10 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0F292E] font-display">Traveler Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close traveler profile"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <UserAvatar
              firstName={profile.firstName}
              lastName={profile.lastName}
              username={profile.username}
              photoBase64={profile.photoBase64}
              size="lg"
            />
            <div className="min-w-0">
              <h3 className="text-xl font-bold text-[#0F292E] truncate font-display">
                {profile.firstName} {profile.lastName}
              </h3>
              <p className="text-sm text-[#4A6166]">@{profile.username}</p>
              {profile.homeCity && (
                <p className="mt-0.5 text-xs text-[#4A6166] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#D95D39]" />
                  {profile.homeCity}
                </p>
              )}
            </div>
          </div>

          {profile.bio && (
            <p className="text-sm text-[#0F292E] leading-relaxed bg-[#F8F7F4] rounded-2xl p-3.5">
              {profile.bio}
            </p>
          )}

          <div>
            <h4 className="text-xs font-semibold text-[#4A6166]">Interests</h4>
            {profile.interests.length === 0 ? (
              <p className="mt-1 text-sm text-[#4A6166]">None listed</p>
            ) : (
              <p className="mt-1 text-sm font-medium text-[#0F292E]">
                {profile.interests.join(' · ')}
              </p>
            )}
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#4A6166]">Preferred travel styles</h4>
            {profile.travelStyles.length === 0 ? (
              <p className="mt-1 text-sm text-[#4A6166]">None listed</p>
            ) : (
              <p className="mt-1 text-sm font-medium text-[#0F292E]">
                {profile.travelStyles.join(' · ')}
              </p>
            )}
          </div>

          {profile.uid !== currentUid && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleFriend()}
              className={`w-full min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                isFriend
                  ? 'border border-red-200 text-red-700 hover:bg-red-50'
                  : 'bg-[#D95D39] text-white hover:bg-[#c24d2c]'
              }`}
            >
              {isFriend ? (
                <>
                  <UserMinus className="w-4 h-4" />
                  {busy ? 'Updating...' : 'Remove Friend'}
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {busy ? 'Adding...' : 'Add Friend'}
                </>
              )}
            </button>
          )}

          {isFriend && (
            <p className="text-center text-xs text-[#4A6166] inline-flex items-center justify-center gap-1 w-full">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              Connected as friends
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
