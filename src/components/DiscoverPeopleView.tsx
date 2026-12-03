import React, { useMemo, useState } from 'react';
import { Compass, Search, UserCheck, UserPlus } from 'lucide-react';
import type { CombinedUserProfile, PublicProfile } from '../types/travel';
import { addFriend } from '../lib/firestoreService';
import { findSimilarTravelers } from '../utils/travelLogic';
import { PublicProfileModal } from './PublicProfileModal';
import { UserAvatar } from './UserAvatar';

interface DiscoverPeopleViewProps {
  currentUser: CombinedUserProfile;
  discoverableProfiles: PublicProfile[];
  friendUids: Set<string>;
  onGoToProfile: () => void;
}

export const DiscoverPeopleView: React.FC<DiscoverPeopleViewProps> = ({
  currentUser,
  discoverableProfiles,
  friendUids,
  onGoToProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<PublicProfile | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const matches = useMemo(
    () => findSimilarTravelers(currentUser, discoverableProfiles),
    [currentUser, discoverableProfiles],
  );

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(({ profile }) => {
      const full = `${profile.firstName} ${profile.lastName} ${profile.username}`.toLowerCase();
      const tags = [...profile.interests, ...profile.travelStyles].join(' ').toLowerCase();
      return full.includes(q) || tags.includes(q);
    });
  }, [matches, searchQuery]);

  const handleQuickAddFriend = async (e: React.MouseEvent, targetUid: string) => {
    e.stopPropagation();
    setBusyUid(targetUid);
    try {
      await addFriend(currentUser.uid, targetUid);
    } finally {
      setBusyUid(null);
    }
  };

  const hasOwnTags = currentUser.interests.length > 0 || currentUser.travelStyles.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F292E] font-display">
            Find Similar People
          </h1>
          <p className="mt-1 text-sm text-[#4A6166]">
            Travelers who share at least one interest or travel style with you.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#4A6166] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by name or interest..."
            aria-label="Filter similar travelers"
            className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white pl-10 pr-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
          />
        </div>
      </div>

      {!hasOwnTags ? (
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-8 text-center">
          <Compass className="w-10 h-10 text-[#D95D39] mx-auto" />
          <h2 className="mt-3 text-lg font-bold text-[#0F292E] font-display">
            Add interests or travel styles to match
          </h2>
          <p className="mt-1 text-sm text-[#4A6166] max-w-md mx-auto">
            You skipped preferences during sign-up. Add a few interests or travel styles in your profile so Wayfarer can match you with kindred travelers.
          </p>
          <button
            type="button"
            onClick={onGoToProfile}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c]"
          >
            Edit Profile Preferences
          </button>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-8 text-center">
          <Compass className="w-10 h-10 text-[#4A6166]/60 mx-auto" />
          <h2 className="mt-3 text-lg font-bold text-[#0F292E] font-display">
            No matching travelers yet
          </h2>
          <p className="mt-1 text-sm text-[#4A6166] max-w-md mx-auto">
            As more travelers join with overlapping interests or travel styles, they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMatches.map(({ profile, sharedInterests, sharedTravelStyles, matchCount }) => {
            const isFriend = friendUids.has(profile.uid);
            const sharedSummary = [...sharedInterests, ...sharedTravelStyles].join(' · ');

            return (
              <div
                key={profile.uid}
                className="rounded-2xl bg-white border border-[#0F292E]/10 p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setSelectedProfile(profile)}
                  className="text-left flex items-start gap-3.5 w-full group"
                >
                  <UserAvatar
                    firstName={profile.firstName}
                    lastName={profile.lastName}
                    username={profile.username}
                    photoBase64={profile.photoBase64}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#0F292E] group-hover:text-[#D95D39] transition-colors truncate font-display">
                        {profile.firstName} {profile.lastName}
                      </h2>
                      <span className="text-xs font-semibold text-[#D95D39] tabular-nums shrink-0">
                        {matchCount} {matchCount === 1 ? 'match' : 'matches'}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A6166]">
                      @{profile.username}
                      {profile.homeCity ? ` · ${profile.homeCity}` : ''}
                    </p>
                    <p className="mt-2 text-xs text-[#0F292E]/85 line-clamp-2">
                      Shared: {sharedSummary}
                    </p>
                  </div>
                </button>

                <div className="pt-3 border-t border-[#0F292E]/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedProfile(profile)}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#0F292E] hover:bg-[#F8F7F4]"
                  >
                    View Profile
                  </button>

                  {isFriend ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 px-3 min-h-[40px]">
                      <UserCheck className="w-4 h-4" />
                      Friends
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyUid === profile.uid}
                      onClick={(e) => void handleQuickAddFriend(e, profile.uid)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0F292E] text-white text-xs font-semibold hover:bg-[#173d44] inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {busyUid === profile.uid ? 'Adding...' : 'Add Friend'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedProfile && (
        <PublicProfileModal
          profile={selectedProfile}
          currentUid={currentUser.uid}
          isFriend={friendUids.has(selectedProfile.uid)}
          onClose={() => setSelectedProfile(null)}
        />
      )}
    </div>
  );
};
