import type {
  CoverKey,
  ItineraryItem,
  PublicProfile,
  SimilarMatch,
  TravelPlan,
  TripDay,
  TripSharePayload,
  UpcomingReminder,
} from '../types/travel';

export const SUGGESTED_INTERESTS = [
  'Food & Street Markets',
  'Photography',
  'Hiking & Nature',
  'Museums & Art',
  'Beaches & Diving',
  'Architecture',
  'Nightlife & Music',
  'Local Cafes',
  'History & Heritage',
  'Shopping & Crafts',
];

export const SUGGESTED_TRAVEL_STYLES = [
  'Backpacking',
  'Slow Travel',
  'Luxury & Boutique',
  'Road Trips',
  'Solo Explorer',
  'Group Adventures',
  'City Breaks',
  'Eco & Sustainable',
  'Cultural Immersion',
  'Weekend Escapes',
];

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@/, '');
}

export function isValidUsernameFormat(username: string): boolean {
  const norm = normalizeUsername(username);
  return /^[a-z0-9_]{3,30}$/.test(norm);
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface SignUpValidationInput {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
}

export function validateSignUpForm(input: SignUpValidationInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.firstName.trim()) {
    errors.firstName = 'First name is required.';
  }
  if (!input.lastName.trim()) {
    errors.lastName = 'Last name is required.';
  }
  if (!isValidEmailFormat(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!isValidUsernameFormat(input.username)) {
    errors.username = 'Username must be 3–30 characters (letters, numbers, underscores).';
  }
  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export interface TripValidationInput {
  name: string;
  startDate: string;
  endDate: string;
  locationName: string;
}

export function validateTripForm(input: TripValidationInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Trip name is required.';
  }
  if (!input.startDate) {
    errors.startDate = 'Start date is required.';
  }
  if (!input.endDate) {
    errors.endDate = 'End date is required.';
  }
  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    errors.endDate = 'End date cannot be earlier than start date.';
  }
  if (!input.locationName.trim()) {
    errors.locationName = 'Destination location is required.';
  }
  return errors;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTripDays(startDate: string, endDate: string): TripDay[] {
  if (!startDate) return [];
  const start = parseLocalDate(startDate);
  const end = endDate && endDate >= startDate ? parseLocalDate(endDate) : start;
  const days: TripDay[] = [];
  const cursor = new Date(start.getTime());

  let count = 0;
  while (cursor.getTime() <= end.getTime() && count < 60) {
    const iso = toIsoDateString(cursor);
    const label = cursor.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    days.push({
      dayNumber: count + 1,
      date: iso,
      label,
    });
    cursor.setDate(cursor.getDate() + 1);
    count += 1;
  }
  return days;
}

export function formatDateRange(startDate: string, endDate: string): string {
  if (!startDate) return '';
  const start = parseLocalDate(startDate);
  const end = endDate && endDate >= startDate ? parseLocalDate(endDate) : start;

  const startFmt = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: start.getFullYear() !== end.getFullYear() ? 'numeric' : undefined,
  });

  if (startDate === endDate || !endDate) {
    return start.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  const endFmt = end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startFmt} – ${endFmt}`;
}

export function sortItineraryItems(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) {
      return a.dayNumber - b.dayNumber;
    }
    return a.time.localeCompare(b.time);
  });
}

export function getUpcomingReminders(
  plans: TravelPlan[],
  reminderDaysBefore: number,
  referenceDateStr?: string,
): UpcomingReminder[] {
  const safeGap = Math.max(0, Math.min(90, Math.floor(reminderDaysBefore)));
  const todayStr = referenceDateStr ?? toIsoDateString(new Date());
  const today = parseLocalDate(todayStr);

  const reminders: UpcomingReminder[] = [];
  for (const plan of plans) {
    if (!plan.startDate) continue;
    const tripDate = parseLocalDate(plan.startDate);
    const diffMs = tripDate.getTime() - today.getTime();
    const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (daysUntil >= 0 && daysUntil <= safeGap) {
      const isToday = daysUntil === 0;
      const message = isToday
        ? `${plan.name} starts today in ${plan.locationName}!`
        : daysUntil === 1
          ? `${plan.name} starts tomorrow in ${plan.locationName}.`
          : `${plan.name} in ${plan.locationName} is in ${daysUntil} days.`;
      reminders.push({ plan, daysUntil, isToday, message });
    }
  }

  return reminders.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function findSimilarTravelers(
  currentUser: Pick<PublicProfile, 'uid' | 'interests' | 'travelStyles'>,
  candidates: PublicProfile[],
): SimilarMatch[] {
  const myInterests = new Set(currentUser.interests.map((i) => i.trim().toLowerCase()));
  const myStyles = new Set(currentUser.travelStyles.map((s) => s.trim().toLowerCase()));

  const matches: SimilarMatch[] = [];

  for (const candidate of candidates) {
    if (candidate.uid === currentUser.uid) continue;
    if (!candidate.isDiscoverable) continue;

    const sharedInterests = candidate.interests.filter((i) =>
      myInterests.has(i.trim().toLowerCase()),
    );
    const sharedTravelStyles = candidate.travelStyles.filter((s) =>
      myStyles.has(s.trim().toLowerCase()),
    );
    const matchCount = sharedInterests.length + sharedTravelStyles.length;

    if (matchCount >= 1) {
      matches.push({
        profile: candidate,
        sharedInterests,
        sharedTravelStyles,
        matchCount,
      });
    }
  }

  return matches.sort((a, b) => {
    if (b.matchCount !== a.matchCount) {
      return b.matchCount - a.matchCount;
    }
    return a.profile.firstName.localeCompare(b.profile.firstName);
  });
}

export function buildPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function encodeQrSharePayload(payload: TripSharePayload): string {
  return JSON.stringify(payload);
}

export function decodeQrSharePayload(raw: string): TripSharePayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed) as Partial<TripSharePayload>;
    if (
      parsed &&
      parsed.type === 'wayfarer-trip' &&
      typeof parsed.planId === 'string' &&
      parsed.planId.length > 0 &&
      typeof parsed.shareCode === 'string' &&
      parsed.shareCode.length >= 8
    ) {
      return {
        type: 'wayfarer-trip',
        planId: parsed.planId,
        shareCode: parsed.shareCode,
      };
    }
  } catch {
    // Support fallback query or colon format: "planId:shareCode"
    if (trimmed.includes(':')) {
      const [planId, shareCode] = trimmed.split(':').map((s) => s.trim());
      if (planId && shareCode && shareCode.length >= 8) {
        return {
          type: 'wayfarer-trip',
          planId,
          shareCode,
        };
      }
    }
  }
  return null;
}

export function getUserInitials(
  firstName?: string,
  lastName?: string,
  username?: string,
): string {
  const f = (firstName || '').trim();
  const l = (lastName || '').trim();
  if (f && l) {
    return `${f[0]}${l[0]}`.toUpperCase();
  }
  if (f) {
    return f.slice(0, 2).toUpperCase();
  }
  if (username) {
    return username.replace(/^@/, '').slice(0, 2).toUpperCase();
  }
  return 'WF';
}

export function pickCoverKey(locationName: string): CoverKey {
  const lower = locationName.toLowerCase();
  if (
    lower.includes('kyoto') ||
    lower.includes('tokyo') ||
    lower.includes('japan') ||
    lower.includes('seoul') ||
    lower.includes('temple') ||
    lower.includes('taipei') ||
    lower.includes('bangkok')
  ) {
    return 'kyoto';
  }
  if (
    lower.includes('swiss') ||
    lower.includes('alps') ||
    lower.includes('zermatt') ||
    lower.includes('mountain') ||
    lower.includes('banff') ||
    lower.includes('patagonia') ||
    lower.includes('chamonix') ||
    lower.includes('colorado')
  ) {
    return 'alpine';
  }
  return 'coastal';
}

export function generateSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function buildSmsReminderUri(
  phone: string,
  plan: TravelPlan,
  daysUntil: number,
): string {
  const cleanPhone = phone.replace(/[^\d+]/g, '');
  const when = daysUntil === 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
  const body = `Wayfarer Trip Reminder: "${plan.name}" in ${plan.locationName} starts ${when} (${plan.startDate}).`;
  return `sms:${cleanPhone}?body=${encodeURIComponent(body)}`;
}
