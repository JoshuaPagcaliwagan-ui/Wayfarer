export type ProfileLoadStatus =
  | 'loading'
  | 'ready'
  | 'missing_confirmed'
  | 'offline_unavailable';

export interface ProfileSnapshotInput {
  pubExists: boolean;
  pubFromCache: boolean;
  hasLocalFallback: boolean;
  isOnline: boolean;
}

/**
 * Prevents offline or unconfirmed cache-miss Firestore snapshots from falsely
 * routing an existing signed-in user into first-time Google onboarding.
 */
export function resolveProfileLoadStatus(input: ProfileSnapshotInput): ProfileLoadStatus {
  if (input.pubExists || input.hasLocalFallback) {
    return 'ready';
  }
  if (!input.pubFromCache) {
    return 'missing_confirmed';
  }
  if (!input.isOnline) {
    return 'offline_unavailable';
  }
  return 'loading';
}
