import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, Check, ChevronLeft, Eye, EyeOff, Plus, X } from 'lucide-react';
import {
  completeGoogleOnboarding,
  isUsernameAvailable,
  signInWithGoogle,
  signInWithUsernameOrEmail,
  signUpWithDetails,
} from '../lib/firestoreService';
import {
  isValidUsernameFormat,
  normalizeUsername,
  SUGGESTED_INTERESTS,
  SUGGESTED_TRAVEL_STYLES,
  validateSignUpForm,
} from '../utils/travelLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  pendingGoogleUser: User | null;
  onCancelGoogleOnboarding: () => Promise<void>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  pendingGoogleUser,
  onCancelGoogleOnboarding,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);

  // Sign In state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Sign Up state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showSignUpPw, setShowSignUpPw] = useState(false);

  // Skippable preferences
  const [interests, setInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState('');
  const [travelStyles, setTravelStyles] = useState<string[]>([]);
  const [customStyle, setCustomStyle] = useState('');

  // Google onboarding state
  const googleNames = (pendingGoogleUser?.displayName || '').trim().split(' ');
  const [gFirstName, setGFirstName] = useState(googleNames[0] || '');
  const [gLastName, setGLastName] = useState(googleNames.slice(1).join(' ') || 'Traveler');
  const [gUsername, setGUsername] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState('');
  const [googleError, setGoogleError] = useState('');
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string, max: number) => {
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
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!list.some((x) => x.toLowerCase() === cleaned.toLowerCase()) && list.length < max) {
      setList([...list, cleaned]);
    }
    clearRaw('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    setGoogleError('');
    if (!loginIdentifier.trim() || !loginPassword) {
      setGlobalError('Enter your username (or email) and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signInWithUsernameOrEmail(loginIdentifier, loginPassword);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGlobalError('');
    setGoogleError('');
    setGoogleSubmitting(true);

    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setGoogleError('');
      } else if (code === 'auth/operation-not-allowed') {
        setGoogleError(
          'Google Sign-In is not enabled in the Firebase Console for this project yet.',
        );
      } else {
        setGoogleError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const renderGoogleAuthBlock = () => (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={submitting || googleSubmitting}
        onClick={() => void handleGoogleSignIn()}
        className="w-full min-h-[48px] rounded-xl border border-[#0F292E]/15 bg-white text-sm font-semibold text-[#0F292E] hover:bg-[#F8F7F4] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
        </svg>
        {googleSubmitting ? 'Signing in...' : 'Continue with Google'}
      </button>

      {googleError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700"
        >
          {googleError}
        </div>
      )}
    </div>
  );

  const handleContinueToPreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    const errors = validateSignUpForm({
      firstName,
      lastName,
      email,
      username,
      password,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const available = await isUsernameAvailable(username);
      if (!available) {
        setFieldErrors({ username: 'This username is already taken.' });
        setSubmitting(false);
        return;
      }
      setSignUpStep(2);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not verify username.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSignUp = async (skipPreferences: boolean) => {
    setGlobalError('');
    setSubmitting(true);
    try {
      await signUpWithDetails({
        firstName,
        lastName,
        email,
        username,
        password,
        interests: skipPreferences ? [] : interests,
        travelStyles: skipPreferences ? [] : travelStyles,
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Sign-up failed.');
      setSignUpStep(1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleOnboardingSubmit = async (skipPreferences: boolean) => {
    if (!pendingGoogleUser) return;
    setGlobalError('');
    const errors: Record<string, string> = {};
    if (!gFirstName.trim()) errors.gFirstName = 'First name is required.';
    if (!gLastName.trim()) errors.gLastName = 'Last name is required.';
    if (!isValidUsernameFormat(gUsername)) {
      errors.gUsername = 'Username must be 3–30 characters (letters, numbers, underscores).';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await completeGoogleOnboarding({
        user: pendingGoogleUser,
        firstName: gFirstName,
        lastName: gLastName,
        username: normalizeUsername(gUsername),
        interests: skipPreferences ? [] : interests,
        travelStyles: skipPreferences ? [] : travelStyles,
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not finish profile setup.');
    } finally {
      setSubmitting(false);
    }
  };

  // Google first-time profile onboarding view
  if (pendingGoogleUser) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 border border-[#0F292E]/10 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/app_icon_wayfarer_1796232569140.jpg"
                alt="Wayfarer logo"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover"
              />
              <div>
                <h1 className="text-xl font-bold text-[#0F292E]">Finish your Wayfarer profile</h1>
                <p className="text-xs text-[#4A6166]">{pendingGoogleUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onCancelGoogleOnboarding()}
              className="text-xs font-medium text-[#4A6166] hover:text-[#0F292E] min-h-[44px] px-2"
            >
              Sign out
            </button>
          </div>

          {globalError && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {globalError}
            </div>
          )}

          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A6166] mb-1">First name</label>
                <input
                  type="text"
                  value={gFirstName}
                  onChange={(e) => setGFirstName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                />
                {fieldErrors.gFirstName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.gFirstName}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A6166] mb-1">Last name</label>
                <input
                  type="text"
                  value={gLastName}
                  onChange={(e) => setGLastName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                />
                {fieldErrors.gLastName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.gLastName}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A6166] mb-1">
                Choose a unique username
              </label>
              <input
                type="text"
                value={gUsername}
                onChange={(e) => setGUsername(e.target.value)}
                placeholder="e.g. maya_explores"
                className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
              />
              {fieldErrors.gUsername && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.gUsername}</p>
              )}
            </div>

            <div className="pt-2 border-t border-[#0F292E]/10">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#4A6166]">
                  Interests (optional — you can skip)
                </label>
                <span className="text-xs text-[#4A6166]">{interests.length}/15</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUGGESTED_INTERESTS.map((item) => {
                  const selected = interests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleItem(interests, setInterests, item, 15)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                        selected
                          ? 'bg-[#0F292E] text-white'
                          : 'bg-[#F1EFEA] text-[#0F292E] hover:bg-[#E7E4DC]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#4A6166]">
                  Preferred travel styles (optional — you can skip)
                </label>
                <span className="text-xs text-[#4A6166]">{travelStyles.length}/10</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUGGESTED_TRAVEL_STYLES.map((item) => {
                  const selected = travelStyles.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleItem(travelStyles, setTravelStyles, item, 10)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                        selected
                          ? 'bg-[#D95D39] text-white'
                          : 'bg-[#F1EFEA] text-[#0F292E] hover:bg-[#E7E4DC]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleOnboardingSubmit(true)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/20 text-sm font-medium text-[#0F292E] hover:bg-[#F1EFEA] transition-colors disabled:opacity-50"
              >
                Skip preferences
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleOnboardingSubmit(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Complete setup'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] lg:grid lg:grid-cols-12 items-stretch">
      {/* Editorial Hero Column */}
      <div className="relative lg:col-span-6 xl:col-span-7 bg-[#0F292E] text-[#F8F7F4] flex flex-col justify-between overflow-hidden min-h-[180px] lg:min-h-screen">
        {!imgFailed && (
          <img
            src="/src/assets/images/hero_coastal_journey_1796232572048.jpg"
            alt="Sunlit Mediterranean coastal trail"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F292E] via-[#0F292E]/55 to-[#0F292E]/35" />

        <div className="relative z-10 px-5 pt-5 pb-3 sm:p-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/app_icon_wayfarer_1796232569140.jpg"
              alt="Wayfarer emblem"
              referrerPolicy="no-referrer"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover bg-[#F8F7F4]"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight font-display">Wayfarer</span>
          </div>
          <PWAInstallButton compact />
        </div>

        <div className="relative z-10 px-5 pb-5 sm:p-10 max-w-xl">
          <h1 className="text-2xl sm:text-5xl font-bold tracking-tight leading-[1.1] font-display [text-wrap:balance]">
            Plan every route together, down to the hour.
          </h1>
          <p className="mt-2 sm:mt-4 text-xs sm:text-base text-[#F8F7F4]/85 leading-relaxed">
            Build day-by-day itineraries, pin destinations on the map, share trips with a single QR code, and meet travelers who move at your pace.
          </p>
        </div>
      </div>

      {/* Auth Form Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-1 p-1 bg-[#EAE6DD] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setGlobalError('');
                setGoogleError('');
                setFieldErrors({});
              }}
              className={`flex-1 min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-[#0F292E] shadow-sm'
                  : 'text-[#4A6166] hover:text-[#0F292E]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setSignUpStep(1);
                setGlobalError('');
                setGoogleError('');
                setFieldErrors({});
              }}
              className={`flex-1 min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-[#0F292E] shadow-sm'
                  : 'text-[#4A6166] hover:text-[#0F292E]'
              }`}
            >
              Create Account
            </button>
          </div>

          {globalError && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {globalError}
            </div>
          )}

          {mode === 'signin' ? (
            <div className="rounded-2xl bg-white p-6 sm:p-7 border border-[#0F292E]/10 shadow-sm">
              <h2 className="text-2xl font-bold text-[#0F292E] font-display">Welcome back</h2>
              <p className="mt-1 text-sm text-[#4A6166]">
                Sign in with your username and password or Google account.
              </p>

              <form onSubmit={(e) => void handleSignIn(e)} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="signin-identifier" className="block text-xs font-semibold text-[#4A6166] mb-1.5">
                    Username or Email
                  </label>
                  <input
                    id="signin-identifier"
                    type="text"
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. maya_lin"
                    className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                </div>

                <div>
                  <label htmlFor="signin-password" className="block text-xs font-semibold text-[#4A6166] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signin-password"
                      type={showLoginPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 pl-3.5 pr-11 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-0 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#4A6166]"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-[#4A6166]">
                <div className="h-px flex-1 bg-[#0F292E]/10" />
                <span>or</span>
                <div className="h-px flex-1 bg-[#0F292E]/10" />
              </div>

              {renderGoogleAuthBlock()}
            </div>
          ) : signUpStep === 1 ? (
            <div className="rounded-2xl bg-white p-6 sm:p-7 border border-[#0F292E]/10 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-[#0F292E] font-display">Create account</h2>
                <span className="text-xs font-medium text-[#4A6166] tabular-nums">Step 1 of 2</span>
              </div>
              <p className="mt-1 text-sm text-[#4A6166]">
                Set up your traveler credentials.
              </p>

              <form onSubmit={(e) => void handleContinueToPreferences(e)} className="mt-5 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="signup-first" className="block text-xs font-semibold text-[#4A6166] mb-1">
                      First name
                    </label>
                    <input
                      id="signup-first"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Maya"
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                    {fieldErrors.firstName && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.firstName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="signup-last" className="block text-xs font-semibold text-[#4A6166] mb-1">
                      Last name
                    </label>
                    <input
                      id="signup-last"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Lin"
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                    {fieldErrors.lastName && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.lastName}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-email" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Email address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="maya@example.com"
                    className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="signup-username" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Username (unique)
                  </label>
                  <input
                    id="signup-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="maya_lin"
                    className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3.5 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                  {fieldErrors.username && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.username}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="signup-password" className="block text-xs font-semibold text-[#4A6166] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showSignUpPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 pl-3.5 pr-11 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPw((v) => !v)}
                      aria-label={showSignUpPw ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-0 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#4A6166]"
                    >
                      {showSignUpPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {submitting ? 'Checking username...' : 'Next: Travel Preferences'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="my-4 flex items-center gap-3 text-xs text-[#4A6166]">
                <div className="h-px flex-1 bg-[#0F292E]/10" />
                <span>or</span>
                <div className="h-px flex-1 bg-[#0F292E]/10" />
              </div>

              {renderGoogleAuthBlock()}
            </div>
          ) : (
            <div className="rounded-2xl bg-white p-6 sm:p-7 border border-[#0F292E]/10 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSignUpStep(1)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#4A6166] hover:text-[#0F292E] min-h-[44px]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>
                <span className="text-xs font-medium text-[#4A6166] tabular-nums">Step 2 of 2 (Skippable)</span>
              </div>

              <h2 className="text-2xl font-bold text-[#0F292E] font-display">Personalize your matches</h2>
              <p className="mt-1 text-sm text-[#4A6166]">
                Pick or type interests and travel styles, or skip to start planning right away.
              </p>

              {/* Interests (skippable) */}
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#0F292E]">
                    Interests ({interests.length}/15)
                  </label>
                  <span className="text-xs text-[#4A6166]">Skippable</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_INTERESTS.map((item) => {
                    const active = interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleItem(interests, setInterests, item, 15)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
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
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={customInterest}
                    onChange={(e) => setCustomInterest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTag(customInterest, setCustomInterest, interests, setInterests, 15);
                      }
                    }}
                    placeholder="Add custom interest..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                  <button
                    type="button"
                    aria-label="Add custom interest"
                    onClick={() =>
                      addCustomTag(customInterest, setCustomInterest, interests, setInterests, 15)
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EAE6DD] text-[#0F292E] flex items-center justify-center hover:bg-[#DFDAD0]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {interests.some((i) => !SUGGESTED_INTERESTS.includes(i)) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {interests
                      .filter((i) => !SUGGESTED_INTERESTS.includes(i))
                      .map((custom) => (
                        <button
                          key={custom}
                          type="button"
                          onClick={() => toggleItem(interests, setInterests, custom, 15)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F292E] text-white text-xs"
                        >
                          {custom}
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Preferred Travel Styles (skippable) */}
              <div className="mt-5 pt-4 border-t border-[#0F292E]/10">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#0F292E]">
                    Preferred travel styles ({travelStyles.length}/10)
                  </label>
                  <span className="text-xs text-[#4A6166]">Skippable</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_TRAVEL_STYLES.map((style) => {
                    const active = travelStyles.includes(style);
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => toggleItem(travelStyles, setTravelStyles, style, 10)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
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
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={customStyle}
                    onChange={(e) => setCustomStyle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTag(customStyle, setCustomStyle, travelStyles, setTravelStyles, 10);
                      }
                    }}
                    placeholder="Add custom travel style..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-[#F8F7F4]/60 px-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                  />
                  <button
                    type="button"
                    aria-label="Add custom travel style"
                    onClick={() =>
                      addCustomTag(customStyle, setCustomStyle, travelStyles, setTravelStyles, 10)
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EAE6DD] text-[#0F292E] flex items-center justify-center hover:bg-[#DFDAD0]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {travelStyles.some((s) => !SUGGESTED_TRAVEL_STYLES.includes(s)) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {travelStyles
                      .filter((s) => !SUGGESTED_TRAVEL_STYLES.includes(s))
                      .map((custom) => (
                        <button
                          key={custom}
                          type="button"
                          onClick={() => toggleItem(travelStyles, setTravelStyles, custom, 10)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-xs"
                        >
                          {custom}
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCompleteSignUp(true)}
                  className="flex-1 min-h-[48px] rounded-xl border border-[#0F292E]/20 text-sm font-semibold text-[#0F292E] hover:bg-[#F1EFEA] transition-colors disabled:opacity-50"
                >
                  Skip &amp; Sign Up
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCompleteSignUp(false)}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Complete Sign Up'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
