import React, { useState } from 'react';
import { Bell, Camera, Check, Eye, EyeOff, LogOut, Plus, X } from 'lucide-react';
import type { CombinedUserProfile } from '../types/travel';
import {
  signOutUser,
  updateMyProfile,
  updateProfilePhotoBase64,
} from '../lib/firestoreService';
import { SUGGESTED_INTERESTS, SUGGESTED_TRAVEL_STYLES } from '../utils/travelLogic';
import { CameraPhotoModal } from './CameraPhotoModal';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  currentUser: CombinedUserProfile;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ currentUser }) => {
  const [firstName, setFirstName] = useState(currentUser.firstName);
  const [lastName, setLastName] = useState(currentUser.lastName);
  const [phone, setPhone] = useState(currentUser.phone);
  const [homeCity, setHomeCity] = useState(currentUser.homeCity);
  const [bio, setBio] = useState(currentUser.bio);
  const [interests, setInterests] = useState<string[]>(currentUser.interests);
  const [travelStyles, setTravelStyles] = useState<string[]>(currentUser.travelStyles);
  const [isDiscoverable, setIsDiscoverable] = useState(currentUser.isDiscoverable);
  const [reminderDaysBefore, setReminderDaysBefore] = useState(currentUser.reminderDaysBefore);
  const [smsRemindersEnabled, setSmsRemindersEnabled] = useState(currentUser.smsRemindersEnabled);

  const [customInterest, setCustomInterest] = useState('');
  const [customStyle, setCustomStyle] = useState('');
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const toggleTag = (list: string[], setList: (v: string[]) => void, value: string, max: number) => {
    if (list.includes(value)) {
      setList(list.filter((item) => item !== value));
    } else if (list.length < max) {
      setList([...list, value]);
    }
  };

  const addCustomTag = (
    raw: string,
    clearRaw: (v: string) => void,
    list: string[],
    setList: (v: string[]) => void,
    max: number,
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((x) => x.toLowerCase() === clean.toLowerCase()) && list.length < max) {
      setList([...list, clean]);
    }
    clearRaw('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('First name and last name cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile(currentUser.uid, {
        firstName,
        lastName,
        phone,
        interests,
        travelStyles,
        bio,
        homeCity,
        isDiscoverable,
        reminderDaysBefore,
        smsRemindersEnabled,
      });
      setStatusMsg('Profile changes saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) {
      setErrorMsg('Browser notifications are not supported on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('Wayfarer Reminders Active', {
        body: `You will be reminded ${reminderDaysBefore} day(s) before your upcoming trips.`,
        icon: '/pwa-192x192.png',
      });
      setStatusMsg('Push reminder notifications enabled!');
    } else {
      setErrorMsg('Notification permission was declined in your browser settings.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F292E] font-display">
            Profile
          </h1>
          <p className="mt-1 text-sm text-[#4A6166]">
            Update your travel identity, visibility, and trip reminder preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="min-h-[44px] px-3.5 rounded-xl border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Avatar Header Card */}
      <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-6 flex flex-col sm:flex-row items-center gap-5">
        <button
          type="button"
          onClick={() => setShowPhotoModal(true)}
          aria-label="Change profile picture"
          className="relative group rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D39]"
        >
          <UserAvatar
            firstName={currentUser.firstName}
            lastName={currentUser.lastName}
            username={currentUser.username}
            photoBase64={currentUser.photoBase64}
            size="xl"
          />
          <span className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#D95D39] text-white flex items-center justify-center shadow-md border-2 border-white group-hover:scale-105 transition-transform">
            <Camera className="w-4 h-4" />
          </span>
        </button>

        <div className="text-center sm:text-left">
          <h2 className="text-xl font-bold text-[#0F292E] font-display">
            {currentUser.firstName} {currentUser.lastName}
          </h2>
          <p className="text-sm text-[#4A6166]">
            @{currentUser.username} · {currentUser.email}
          </p>
          <button
            type="button"
            onClick={() => setShowPhotoModal(true)}
            className="mt-2 text-xs font-semibold text-[#D95D39] hover:underline min-h-[36px]"
          >
            Tap avatar to take a photo or upload from gallery
          </button>
        </div>
      </div>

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

      <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-6">
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F292E] font-display">Personal Details</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-first" className="block text-xs font-semibold text-[#4A6166] mb-1">
                First name
              </label>
              <input
                id="prof-first"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E]"
              />
            </div>

            <div>
              <label htmlFor="prof-last" className="block text-xs font-semibold text-[#4A6166] mb-1">
                Last name
              </label>
              <input
                id="prof-last"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E]"
              />
            </div>

            <div>
              <label htmlFor="prof-username" className="block text-xs font-semibold text-[#4A6166] mb-1">
                Username (immutable)
              </label>
              <input
                id="prof-username"
                type="text"
                value={`@${currentUser.username}`}
                readOnly
                disabled
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/10 bg-[#EAE6DD]/60 px-3.5 text-sm text-[#4A6166] cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-[#4A6166] mb-1">
                Email (immutable)
              </label>
              <input
                id="prof-email"
                type="email"
                value={currentUser.email}
                readOnly
                disabled
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/10 bg-[#EAE6DD]/60 px-3.5 text-sm text-[#4A6166] cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#4A6166] mb-1">
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 014 8920"
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E]"
              />
            </div>

            <div>
              <label htmlFor="prof-city" className="block text-xs font-semibold text-[#4A6166] mb-1">
                Home city (public)
              </label>
              <input
                id="prof-city"
                type="text"
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                placeholder="e.g. Manila, Philippines"
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#4A6166] mb-1">
              Travel bio (public)
            </label>
            <textarea
              id="prof-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what kind of trips you love..."
              className="w-full rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 p-3 text-sm text-[#0F292E]"
            />
          </div>
        </div>

        {/* Interests & Travel Styles */}
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0F292E] font-display">
              Interests ({interests.length}/15)
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SUGGESTED_INTERESTS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleTag(interests, setInterests, item, 15)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] ${
                      active
                        ? 'bg-[#0F292E] text-white'
                        : 'bg-[#F1EFEA] text-[#0F292E] hover:bg-[#E7E4DC]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {item}
                  </button>
                );
              })}
              {interests
                .filter((i) => !SUGGESTED_INTERESTS.includes(i))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleTag(interests, setInterests, custom, 15)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F292E] text-white min-h-[36px]"
                  >
                    {custom}
                    <X className="w-3 h-3" />
                  </button>
                ))}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                placeholder="Add another interest..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm"
              />
              <button
                type="button"
                aria-label="Add interest"
                onClick={() =>
                  addCustomTag(customInterest, setCustomInterest, interests, setInterests, 15)
                }
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EAE6DD] text-[#0F292E] flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#0F292E]/10">
            <h3 className="text-base font-bold text-[#0F292E] font-display">
              Preferred Travel Styles ({travelStyles.length}/10)
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SUGGESTED_TRAVEL_STYLES.map((style) => {
                const active = travelStyles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleTag(travelStyles, setTravelStyles, style, 10)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] ${
                      active
                        ? 'bg-[#D95D39] text-white'
                        : 'bg-[#F1EFEA] text-[#0F292E] hover:bg-[#E7E4DC]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {style}
                  </button>
                );
              })}
              {travelStyles
                .filter((s) => !SUGGESTED_TRAVEL_STYLES.includes(s))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleTag(travelStyles, setTravelStyles, custom, 10)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#D95D39] text-white min-h-[36px]"
                  >
                    {custom}
                    <X className="w-3 h-3" />
                  </button>
                ))}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customStyle}
                onChange={(e) => setCustomStyle(e.target.value)}
                placeholder="Add another travel style..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm"
              />
              <button
                type="button"
                aria-label="Add travel style"
                onClick={() =>
                  addCustomTag(customStyle, setCustomStyle, travelStyles, setTravelStyles, 10)
                }
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EAE6DD] text-[#0F292E] flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Privacy & Reminder Preferences */}
        <div className="rounded-3xl bg-white border border-[#0F292E]/10 p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {isDiscoverable ? (
                <Eye className="w-5 h-5 text-[#0F292E] mt-0.5 shrink-0" />
              ) : (
                <EyeOff className="w-5 h-5 text-[#4A6166] mt-0.5 shrink-0" />
              )}
              <div>
                <h3 className="text-sm font-bold text-[#0F292E]">
                  Allow other travelers to see my profile
                </h3>
                <p className="text-xs text-[#4A6166]">
                  Toggle off to hide your profile from Find Similar People.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDiscoverable}
              onClick={() => setIsDiscoverable((v) => !v)}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                isDiscoverable ? 'bg-[#0F292E]' : 'bg-[#D6D2C9]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  isDiscoverable ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-4 border-t border-[#0F292E]/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label htmlFor="reminder-days" className="text-sm font-bold text-[#0F292E]">
                  Trip reminder lead time (days before departure)
                </label>
                <p className="text-xs text-[#4A6166]">
                  Receive push notifications when a trip is within this many days.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="reminder-days"
                  type="number"
                  min={0}
                  max={90}
                  value={reminderDaysBefore}
                  onChange={(e) => setReminderDaysBefore(Number(e.target.value) || 0)}
                  className="w-20 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm text-center font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => void handleRequestNotifications()}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#EAE6DD] text-xs font-semibold text-[#0F292E] hover:bg-[#DFDAD0] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Enable Push
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2">
              <div>
                <h4 className="text-sm font-semibold text-[#0F292E]">
                  SMS reminder option (optional)
                </h4>
                <p className="text-xs text-[#4A6166]">
                  Show quick SMS reminder action on upcoming trip alerts using your phone number.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={smsRemindersEnabled}
                onClick={() => setSmsRemindersEnabled((v) => !v)}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  smsRemindersEnabled ? 'bg-[#D95D39]' : 'bg-[#D6D2C9]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    smsRemindersEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-8 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {showPhotoModal && (
        <CameraPhotoModal
          hasExistingPhoto={Boolean(currentUser.photoBase64)}
          onSaveBase64={async (base64) => {
            await updateProfilePhotoBase64(currentUser.uid, base64);
            setStatusMsg(base64 ? 'Profile photo updated.' : 'Reverted to initial avatar.');
          }}
          onClose={() => setShowPhotoModal(false)}
        />
      )}
    </div>
  );
};
