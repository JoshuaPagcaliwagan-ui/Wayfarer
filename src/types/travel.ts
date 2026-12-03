export type AppTab = 'trips' | 'discover' | 'friends' | 'profile';

export type CoverKey = 'coastal' | 'kyoto' | 'alpine';

export interface PublicProfile {
  uid: string;
  firstName: string;
  lastName: string;
  username: string;
  usernameLower: string;
  interests: string[];
  travelStyles: string[];
  photoBase64: string;
  bio: string;
  homeCity: string;
  isDiscoverable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateProfile {
  uid: string;
  email: string;
  phone: string;
  reminderDaysBefore: number;
  smsRemindersEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CombinedUserProfile extends PublicProfile {
  email: string;
  phone: string;
  reminderDaysBefore: number;
  smsRemindersEnabled: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type ItineraryCategory =
  | 'transport'
  | 'activity'
  | 'dining'
  | 'lodging'
  | 'sightseeing';

export interface ItineraryItem {
  id: string;
  dayNumber: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  title: string;
  location: string;
  category: ItineraryCategory;
  notes: string;
}

export interface SharedUserEntry {
  uid: string;
  username: string;
  fullName: string;
}

export interface TravelPlan {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  locationName: string;
  locationLat: number;
  locationLng: number;
  hasCoordinates: boolean;
  flightDetails: string;
  accommodation: string;
  notes: string;
  checklist: ChecklistItem[];
  itinerary: ItineraryItem[];
  sharedWithUids: string[];
  sharedUsers: SharedUserEntry[];
  shareCode: string;
  coverKey: CoverKey;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TripShareToken {
  shareCode: string;
  planId: string;
  ownerId: string;
  ownerName: string;
  planName: string;
  startDate: string;
  endDate: string;
  locationName: string;
  createdAt?: unknown;
}

export interface Friendship {
  id: string;
  memberUids: [string, string];
  initiatorId: string;
  createdAt?: unknown;
}

export interface TripSharePayload {
  type: 'wayfarer-trip';
  planId: string;
  shareCode: string;
}

export interface LocationSuggestion {
  label: string;
  shortName: string;
  lat: number;
  lng: number;
}

export interface TripDay {
  dayNumber: number;
  date: string;
  label: string;
}

export interface SimilarMatch {
  profile: PublicProfile;
  sharedInterests: string[];
  sharedTravelStyles: string[];
  matchCount: number;
}

export interface UpcomingReminder {
  plan: TravelPlan;
  daysUntil: number;
  isToday: boolean;
  message: string;
}
