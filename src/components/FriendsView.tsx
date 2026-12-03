import React, { useState } from 'react';
import { Send, UserMinus, UserPlus, Users } from 'lucide-react';
import type { CombinedUserProfile, PublicProfile, TravelPlan } from '../types/travel';
import {
  addFriend,
  lookupUserByUsername,
  removeFriend,
  sharePlanWithUser,
} from '../lib/firestoreService';
import { PublicProfileModal } from './PublicProfileModal';
import { UserAvatar } from './UserAvatar';

interface FriendsViewProps {
  currentUser: CombinedUserProfile;
  friends: PublicProfile[];
  myOwnedPlans: TravelPlan[];
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  currentUser,
  friends,
  myOwnedPlans,
}) => {
  const [usernameQuery, setUsernameQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<PublicProfile | null>(null);
  const [shareTargetFriend, setShareTargetFriend] = useState<PublicProfile | null>(null);

  const handleAddByUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const target = usernameQuery.trim();
    if (!target) return;

    setBusy(true);
    try {
      const profile = await lookupUserByUsername(target);
      if (!profile) {
        setErrorMsg('No discoverable user found with that username.');
        setBusy(false);
        return;
      }
      if (profile.uid === currentUser.uid) {
        setErrorMsg('You cannot add yourself as a friend.');
        setBusy(false);
        return;
      }
      await addFriend(currentUser.uid, profile.uid);
      setStatusMsg(`Added @${profile.username} to your friends.`);
      setUsernameQuery('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add friend.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareTripWithFriend = async (plan: TravelPlan) => {
    if (!shareTargetFriend) return;
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await sharePlanWithUser(plan, shareTargetFriend);
      setStatusMsg(`Shared "${plan.name}" with @${shareTargetFriend.username}.`);
      setShareTargetFriend(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not share trip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F292E] font-display">
          Friends
        </h1>
        <p className="mt-1 text-sm text-[#4A6166]">
          Manage your travel connections and invite friends directly to your trips.
        </p>
      </div>

      {/* Add Friend by Username */}
      <div className="rounded-2xl bg-white border border-[#0F292E]/10 p-5">
        <form onSubmit={(e) => void handleAddByUsername(e)} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={usernameQuery}
            onChange={(e) => setUsernameQuery(e.target.value)}
            placeholder="Add friend by exact username (e.g. leo_travels)"
            aria-label="Add friend by username"
            className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            Add Friend
          </button>
        </form>

        {errorMsg && <p className="mt-2.5 text-sm text-red-600">{errorMsg}</p>}
        {statusMsg && <p className="mt-2.5 text-sm text-emerald-700">{statusMsg}</p>}
      </div>

      {friends.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-10 text-center">
          <Users className="w-10 h-10 text-[#4A6166]/60 mx-auto" />
          <h2 className="mt-3 text-lg font-bold text-[#0F292E] font-display">No friends added yet</h2>
          <p className="mt-1 text-sm text-[#4A6166] max-w-md mx-auto">
            Add a friend by username above or browse Find Similar People to connect with compatible travelers.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#0F292E]/10 rounded-3xl bg-white border border-[#0F292E]/10 overflow-hidden">
          {friends.map((friend) => (
            <div
              key={friend.uid}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => setSelectedProfile(friend)}
                className="flex items-center gap-3.5 text-left min-w-0"
              >
                <UserAvatar
                  firstName={friend.firstName}
                  lastName={friend.lastName}
                  username={friend.username}
                  photoBase64={friend.photoBase64}
                  size="md"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#0F292E] truncate font-display">
                    {friend.firstName} {friend.lastName}
                  </h3>
                  <p className="text-xs text-[#4A6166]">
                    @{friend.username}
                    {friend.travelStyles.length > 0
                      ? ` · ${friend.travelStyles.slice(0, 2).join(', ')}`
                      : ''}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {myOwnedPlans.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShareTargetFriend(friend)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F292E] text-white text-xs font-semibold hover:bg-[#173d44] inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Share Trip
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void removeFriend(currentUser.uid, friend.uid)}
                  aria-label={`Remove ${friend.firstName} ${friend.lastName}`}
                  className="min-h-[40px] px-3 rounded-xl border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProfile && (
        <PublicProfileModal
          profile={selectedProfile}
          currentUid={currentUser.uid}
          isFriend={true}
          onClose={() => setSelectedProfile(null)}
        />
      )}

      {shareTargetFriend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#0F292E]/10">
            <h3 className="text-lg font-bold text-[#0F292E] font-display">
              Share trip with @{shareTargetFriend.username}
            </h3>
            <div className="mt-3 divide-y divide-[#0F292E]/10 max-h-64 overflow-y-auto">
              {myOwnedPlans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleShareTripWithFriend(plan)}
                  className="w-full py-3 text-left hover:bg-[#F8F7F4] px-2 rounded-lg transition-colors"
                >
                  <div className="text-sm font-semibold text-[#0F292E]">{plan.name}</div>
                  <div className="text-xs text-[#4A6166]">{plan.locationName}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShareTargetFriend(null)}
              className="mt-4 w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
