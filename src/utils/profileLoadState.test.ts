import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveProfileLoadStatus } from './profileLoadState';

test('resolveProfileLoadStatus returns ready when Firestore doc or local fallback exists', () => {
  assert.equal(
    resolveProfileLoadStatus({
      pubExists: true,
      pubFromCache: true,
      hasLocalFallback: false,
      isOnline: false,
    }),
    'ready',
  );
  assert.equal(
    resolveProfileLoadStatus({
      pubExists: false,
      pubFromCache: true,
      hasLocalFallback: true,
      isOnline: false,
    }),
    'ready',
  );
});

test('resolveProfileLoadStatus only returns missing_confirmed when server confirms missing profile', () => {
  assert.equal(
    resolveProfileLoadStatus({
      pubExists: false,
      pubFromCache: false,
      hasLocalFallback: false,
      isOnline: true,
    }),
    'missing_confirmed',
  );
});

test('resolveProfileLoadStatus returns offline_unavailable when offline without cache', () => {
  assert.equal(
    resolveProfileLoadStatus({
      pubExists: false,
      pubFromCache: true,
      hasLocalFallback: false,
      isOnline: false,
    }),
    'offline_unavailable',
  );
});

test('resolveProfileLoadStatus keeps loading while online and awaiting server confirmation', () => {
  assert.equal(
    resolveProfileLoadStatus({
      pubExists: false,
      pubFromCache: true,
      hasLocalFallback: false,
      isOnline: true,
    }),
    'loading',
  );
});
