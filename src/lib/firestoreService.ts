import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  CombinedUserProfile,
  Friendship,
  PrivateProfile,
  PublicProfile,
  SharedUserEntry,
  TravelPlan,
  TripShareToken,
} from '../types/travel';
import { decryptEmailForUsername, encryptEmailForUsername } from '../utils/crypto';
import { resolveProfileLoadStatus, type ProfileLoadStatus } from '../utils/profileLoadState';
import { buildPairId, generateSafeId, normalizeUsername, pickCoverKey } from '../utils/travelLogic';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

const PROFILE_CACHE_PREFIX = 'wf_profile_cache_';

function readCachedProfile(uid: string): CombinedUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CombinedUserProfile;
    return parsed && parsed.uid === uid ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: CombinedUserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PROFILE_CACHE_PREFIX}${profile.uid}`, JSON.stringify(profile));
  } catch {
    try {
      // Retry without photoBase64 if localStorage quota is tight
      window.localStorage.setItem(
        `${PROFILE_CACHE_PREFIX}${profile.uid}`,
        JSON.stringify({ ...profile, photoBase64: '' }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

function clearCachedProfiles(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PROFILE_CACHE_PREFIX)) keysToDelete.push(k);
    }
    keysToDelete.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export interface SignUpInput {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  interests: string[];
  travelStyles: string[];
}

export async function isUsernameAvailable(rawUsername: string): Promise<boolean> {
  const usernameLower = normalizeUsername(rawUsername);
  if (!usernameLower || usernameLower.length < 3) return false;
  const path = `usernameClaims/${usernameLower}`;
  try {
    const snap = await getDoc(doc(db, 'usernameClaims', usernameLower));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function signUpWithDetails(input: SignUpInput): Promise<User> {
  const usernameLower = normalizeUsername(input.username);
  const cleanEmail = input.email.trim().toLowerCase();

  // Check unique username first
  const available = await isUsernameAvailable(usernameLower);
  if (!available) {
    throw new Error('That username is already taken. Please choose another.');
  }

  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Enable it under Authentication -> Sign-in method, or use Google Sign-In below.',
      );
    }
    if (code === 'auth/email-already-in-use') {
      throw new Error('An account with this email already exists.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('Password should be at least 6 characters.');
    }
    throw error;
  }

  const user = credential.user;
  await updateProfile(user, {
    displayName: `${input.firstName.trim()} ${input.lastName.trim()}`,
  });

  const { encryptedEmail, salt } = await encryptEmailForUsername(
    usernameLower,
    input.password,
    cleanEmail,
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernameClaims', usernameLower), {
    uid: user.uid,
    username: input.username.trim().replace(/^@/, ''),
    encryptedEmail,
    salt,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'publicProfiles', user.uid), {
    uid: user.uid,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    username: input.username.trim().replace(/^@/, ''),
    usernameLower,
    interests: input.interests.slice(0, 15),
    travelStyles: input.travelStyles.slice(0, 10),
    photoBase64: '',
    bio: '',
    homeCity: '',
    isDiscoverable: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'privateProfiles', user.uid), {
    uid: user.uid,
    email: cleanEmail,
    phone: '',
    reminderDaysBefore: 3,
    smsRemindersEnabled: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${user.uid}`);
  }

  return user;
}

export async function signInWithUsernameOrEmail(
  identifier: string,
  password: string,
): Promise<User> {
  const trimmed = identifier.trim();
  if (!trimmed || !password) {
    throw new Error('Enter your username (or email) and password.');
  }

  let emailToUse = trimmed;
  if (!trimmed.includes('@')) {
    const usernameLower = normalizeUsername(trimmed);
    let claimSnap;
    try {
      claimSnap = await getDoc(doc(db, 'usernameClaims', usernameLower));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `usernameClaims/${usernameLower}`);
    }

    if (!claimSnap.exists()) {
      throw new Error('No account found for that username.');
    }
    const claim = claimSnap.data() as {
      encryptedEmail: string;
      salt: string;
    };
    if (claim.encryptedEmail === 'oauth-google') {
      throw new Error('This account uses Google Sign-In. Tap "Continue with Google" below.');
    }
    const decrypted = await decryptEmailForUsername(
      usernameLower,
      password,
      claim.encryptedEmail,
      claim.salt,
    );
    if (!decrypted) {
      throw new Error('Incorrect username or password.');
    }
    emailToUse = decrypted;
  }

  try {
    const result = await signInWithEmailAndPassword(auth, emailToUse, password);
    return result.user;
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication -> Sign-in method, or use Google Sign-In.',
      );
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error('Incorrect username or password.');
    }
    throw error;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export interface GoogleOnboardingInput {
  user: User;
  firstName: string;
  lastName: string;
  username: string;
  interests: string[];
  travelStyles: string[];
}

export async function completeGoogleOnboarding(input: GoogleOnboardingInput): Promise<void> {
  const usernameLower = normalizeUsername(input.username);
  const available = await isUsernameAvailable(usernameLower);
  if (!available) {
    throw new Error('That username is already taken. Please pick another.');
  }

  const cleanEmail = (input.user.email || `${input.user.uid}@google.local`).toLowerCase();
  const batch = writeBatch(db);

  batch.set(doc(db, 'usernameClaims', usernameLower), {
    uid: input.user.uid,
    username: input.username.trim().replace(/^@/, ''),
    encryptedEmail: 'oauth-google',
    salt: 'oauth-google',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'publicProfiles', input.user.uid), {
    uid: input.user.uid,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    username: input.username.trim().replace(/^@/, ''),
    usernameLower,
    interests: input.interests.slice(0, 15),
    travelStyles: input.travelStyles.slice(0, 10),
    photoBase64: '',
    bio: '',
    homeCity: '',
    isDiscoverable: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'privateProfiles', input.user.uid), {
    uid: input.user.uid,
    email: cleanEmail,
    phone: '',
    reminderDaysBefore: 3,
    smsRemindersEnabled: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${input.user.uid}`);
  }
}

export async function signOutUser(): Promise<void> {
  clearCachedProfiles();
  await signOut(auth);
}

export function subscribeToMyProfile(
  uid: string,
  onData: (profile: CombinedUserProfile | null, status: ProfileLoadStatus) => void,
): Unsubscribe {
  const localFallback = readCachedProfile(uid);
  let pubData: PublicProfile | null = null;
  let privData: PrivateProfile | null = null;
  let pubLoaded = false;
  let privLoaded = false;
  let pubFromCache = true;

  // If offline at startup and a local cached profile exists, unblock UI immediately
  const initialOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!initialOnline && localFallback) {
    onData(localFallback, 'ready');
  }

  const emit = () => {
    if (!pubLoaded) return;

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    const status = resolveProfileLoadStatus({
      pubExists: Boolean(pubData),
      pubFromCache,
      hasLocalFallback: Boolean(localFallback),
      isOnline,
    });

    if (status === 'ready') {
      if (pubData) {
        // Wait for private profile if online & still loading; offline can use cached fallback immediately
        if (!privLoaded && isOnline && !localFallback) {
          return;
        }
        const combined: CombinedUserProfile = {
          ...pubData,
          email: privData?.email ?? localFallback?.email ?? '',
          phone: privData?.phone ?? localFallback?.phone ?? '',
          reminderDaysBefore: privData?.reminderDaysBefore ?? localFallback?.reminderDaysBefore ?? 3,
          smsRemindersEnabled:
            privData?.smsRemindersEnabled ?? localFallback?.smsRemindersEnabled ?? false,
        };
        writeCachedProfile(combined);
        onData(combined, 'ready');
        return;
      }
      if (localFallback) {
        onData(localFallback, 'ready');
        return;
      }
    }

    if (status === 'missing_confirmed') {
      clearCachedProfiles();
      onData(null, 'missing_confirmed');
      return;
    }

    onData(null, status);
  };

  const unsubPub = onSnapshot(
    doc(db, 'publicProfiles', uid),
    { includeMetadataChanges: true },
    (snap) => {
      pubLoaded = true;
      pubFromCache = snap.metadata.fromCache;
      pubData = snap.exists() ? (snap.data() as PublicProfile) : null;
      emit();
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'unavailable' && localFallback) {
        onData(localFallback, 'ready');
        return;
      }
      if (code === 'unavailable') {
        onData(null, 'offline_unavailable');
        return;
      }
      handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
    },
  );

  const unsubPriv = onSnapshot(
    doc(db, 'privateProfiles', uid),
    { includeMetadataChanges: true },
    (snap) => {
      privLoaded = true;
      privData = snap.exists() ? (snap.data() as PrivateProfile) : null;
      emit();
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'unavailable') {
        privLoaded = true;
        emit();
        return;
      }
      handleFirestoreError(error, OperationType.GET, `privateProfiles/${uid}`);
    },
  );

  return () => {
    unsubPub();
    unsubPriv();
  };
}

export async function updateMyProfile(
  uid: string,
  updates: {
    firstName: string;
    lastName: string;
    phone: string;
    interests: string[];
    travelStyles: string[];
    bio: string;
    homeCity: string;
    isDiscoverable: boolean;
    reminderDaysBefore: number;
    smsRemindersEnabled: boolean;
    photoBase64?: string;
  },
): Promise<void> {
  const batch = writeBatch(db);
  const pubUpdate: Record<string, unknown> = {
    firstName: updates.firstName.trim(),
    lastName: updates.lastName.trim(),
    interests: updates.interests.slice(0, 15),
    travelStyles: updates.travelStyles.slice(0, 10),
    bio: updates.bio.trim().slice(0, 280),
    homeCity: updates.homeCity.trim().slice(0, 80),
    isDiscoverable: updates.isDiscoverable,
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.photoBase64 === 'string') {
    pubUpdate.photoBase64 = updates.photoBase64;
  }

  batch.update(doc(db, 'publicProfiles', uid), pubUpdate);
  batch.update(doc(db, 'privateProfiles', uid), {
    phone: updates.phone.trim().slice(0, 32),
    reminderDaysBefore: Math.max(0, Math.min(90, Math.floor(updates.reminderDaysBefore))),
    smsRemindersEnabled: updates.smsRemindersEnabled,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function updateProfilePhotoBase64(uid: string, photoBase64: string): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      photoBase64,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToMyTravelPlans(
  uid: string,
  onPlans: (plans: TravelPlan[]) => void,
): Unsubscribe {
  let ownedPlans: TravelPlan[] = [];
  let sharedPlans: TravelPlan[] = [];

  const mergeAndEmit = () => {
    const map = new Map<string, TravelPlan>();
    for (const p of ownedPlans) map.set(p.id, p);
    for (const p of sharedPlans) map.set(p.id, p);
    const merged = Array.from(map.values()).sort((a, b) =>
      a.startDate.localeCompare(b.startDate),
    );
    onPlans(merged);
  };

  const unsubOwned = onSnapshot(
    query(collection(db, 'travelPlans'), where('ownerId', '==', uid)),
    (snap) => {
      ownedPlans = snap.docs.map((d) => d.data() as TravelPlan);
      mergeAndEmit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'travelPlans(owned)');
    },
  );

  const unsubShared = onSnapshot(
    query(collection(db, 'travelPlans'), where('sharedWithUids', 'array-contains', uid)),
    (snap) => {
      sharedPlans = snap.docs.map((d) => d.data() as TravelPlan);
      mergeAndEmit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'travelPlans(shared)');
    },
  );

  return () => {
    unsubOwned();
    unsubShared();
  };
}

export interface CreateTripInput {
  owner: CombinedUserProfile;
  name: string;
  startDate: string;
  endDate: string;
  locationName: string;
  locationLat: number;
  locationLng: number;
  hasCoordinates: boolean;
  flightDetails: string;
  accommodation: string;
  notes: string;
  checklist: { id: string; text: string; done: boolean }[];
}

export async function createTravelPlan(input: CreateTripInput): Promise<string> {
  const planId = generateSafeId('plan');
  const shareCode = generateSafeId('sh');
  const ownerName = `${input.owner.firstName} ${input.owner.lastName}`.trim();

  const batch = writeBatch(db);
  batch.set(doc(db, 'travelPlans', planId), {
    id: planId,
    ownerId: input.owner.uid,
    ownerName,
    ownerUsername: input.owner.username,
    name: input.name.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    locationName: input.locationName.trim(),
    locationLat: input.locationLat,
    locationLng: input.locationLng,
    hasCoordinates: input.hasCoordinates,
    flightDetails: input.flightDetails.trim(),
    accommodation: input.accommodation.trim(),
    notes: input.notes.trim(),
    checklist: input.checklist.slice(0, 50),
    itinerary: [],
    sharedWithUids: [],
    sharedUsers: [],
    shareCode,
    coverKey: pickCoverKey(input.locationName),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'tripShareTokens', shareCode), {
    shareCode,
    planId,
    ownerId: input.owner.uid,
    ownerName,
    planName: input.name.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    locationName: input.locationName.trim(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `travelPlans/${planId}`);
  }
}

export async function updateTravelPlan(
  planId: string,
  updates: Partial<
    Pick<
      TravelPlan,
      | 'name'
      | 'startDate'
      | 'endDate'
      | 'locationName'
      | 'locationLat'
      | 'locationLng'
      | 'hasCoordinates'
      | 'flightDetails'
      | 'accommodation'
      | 'notes'
      | 'checklist'
      | 'itinerary'
      | 'coverKey'
    >
  >,
): Promise<void> {
  const path = `travelPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'travelPlans', planId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTravelPlan(plan: TravelPlan): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'travelPlans', plan.id));
  if (plan.shareCode) {
    batch.delete(doc(db, 'tripShareTokens', plan.shareCode));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `travelPlans/${plan.id}`);
  }
}

export async function lookupUserByUsername(rawUsername: string): Promise<PublicProfile | null> {
  const usernameLower = normalizeUsername(rawUsername);
  if (!usernameLower || usernameLower.length < 3) return null;

  let claimSnap;
  try {
    claimSnap = await getDoc(doc(db, 'usernameClaims', usernameLower));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernameClaims/${usernameLower}`);
  }
  if (!claimSnap.exists()) return null;

  const { uid } = claimSnap.data() as { uid: string };
  let pubSnap;
  try {
    pubSnap = await getDoc(doc(db, 'publicProfiles', uid));
  } catch (error) {
    // If profile has isDiscoverable === false, rules deny read
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
  }

  return pubSnap.exists() ? (pubSnap.data() as PublicProfile) : null;
}

export async function sharePlanWithUser(
  plan: TravelPlan,
  targetUser: PublicProfile,
): Promise<void> {
  if (targetUser.uid === plan.ownerId) {
    throw new Error('You are already the owner of this trip.');
  }
  if (plan.sharedWithUids.includes(targetUser.uid)) {
    throw new Error(`@${targetUser.username} already has access to this trip.`);
  }
  if (plan.sharedWithUids.length >= 25) {
    throw new Error('Maximum 25 collaborators per trip reached.');
  }

  const nextUids = [...plan.sharedWithUids, targetUser.uid];
  const nextUsers: SharedUserEntry[] = [
    ...plan.sharedUsers,
    {
      uid: targetUser.uid,
      username: targetUser.username,
      fullName: `${targetUser.firstName} ${targetUser.lastName}`.trim(),
    },
  ];

  try {
    await updateDoc(doc(db, 'travelPlans', plan.id), {
      sharedWithUids: nextUids,
      sharedUsers: nextUsers,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `travelPlans/${plan.id}`);
  }
}

export async function removeSharedUserFromPlan(
  plan: TravelPlan,
  targetUid: string,
): Promise<void> {
  const nextUids = plan.sharedWithUids.filter((id) => id !== targetUid);
  const nextUsers = plan.sharedUsers.filter((u) => u.uid !== targetUid);

  try {
    await updateDoc(doc(db, 'travelPlans', plan.id), {
      sharedWithUids: nextUids,
      sharedUsers: nextUsers,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `travelPlans/${plan.id}`);
  }
}

export async function previewShareToken(shareCode: string): Promise<TripShareToken | null> {
  const path = `tripShareTokens/${shareCode}`;
  try {
    const snap = await getDoc(doc(db, 'tripShareTokens', shareCode));
    return snap.exists() ? (snap.data() as TripShareToken) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinPlanViaShareToken(
  token: TripShareToken,
  currentUser: CombinedUserProfile,
): Promise<void> {
  if (token.ownerId === currentUser.uid) {
    throw new Error('You already own this travel plan.');
  }

  // Note: If already joined, getDoc succeeds; if not yet joined, update via array append
  const planRef = doc(db, 'travelPlans', token.planId);
  try {
    const existingSnap = await getDoc(planRef);
    if (existingSnap.exists()) {
      throw new Error('You already have access to this travel plan.');
    }
  } catch (err) {
    // Expected permission-denied when not yet in sharedWithUids
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('already have access')) {
      throw err;
    }
  }

  // Since rules check array size == existing + 1 and last item == currentUser.uid,
  // we read current shared arrays? Wait: user cannot read travelPlans before joining!
  // Let's check: arrayUnion cannot guarantee index ordering if existing array unknown?
  // Wait: in Firestore SDK, arrayUnion DOES append at the end! Let's verify how rules handle arrayUnion.
  // Actually in Firestore rules, arrayUnion evaluates incoming() as existing + [newElem], so incoming()[existing.size()] == newElem!
  const { arrayUnion } = await import('firebase/firestore');
  try {
    await updateDoc(planRef, {
      sharedWithUids: arrayUnion(currentUser.uid),
      sharedUsers: arrayUnion({
        uid: currentUser.uid,
        username: currentUser.username,
        fullName: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `travelPlans/${token.planId}`);
  }
}

export function subscribeToDiscoverableProfiles(
  onProfiles: (profiles: PublicProfile[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'publicProfiles'), where('isDiscoverable', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      onProfiles(snap.docs.map((d) => d.data() as PublicProfile));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'publicProfiles(discoverable)');
    },
  );
}

export function subscribeToMyFriendships(
  uid: string,
  onFriendships: (friendships: Friendship[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'friendships'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      onFriendships(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Friendship, 'id'>),
        })),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'friendships');
    },
  );
}

export async function addFriend(myUid: string, targetUid: string): Promise<void> {
  if (myUid === targetUid) return;
  const pairId = buildPairId(myUid, targetUid);
  const path = `friendships/${pairId}`;
  const ref = doc(db, 'friendships', pairId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
  } catch (error) {
    // If document doesn't exist and rules reject get, continue to create; otherwise rethrow
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('Missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      memberUids: myUid < targetUid ? [myUid, targetUid] : [targetUid, myUid],
      initiatorId: myUid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFriend(myUid: string, targetUid: string): Promise<void> {
  const pairId = buildPairId(myUid, targetUid);
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
