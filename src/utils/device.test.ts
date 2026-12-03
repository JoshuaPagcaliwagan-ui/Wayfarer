import test from 'node:test';
import assert from 'node:assert/strict';
import { isMobileUserAgentOrPointer } from './device';

test('isMobileUserAgentOrPointer identifies mobile devices and coarse pointers', () => {
  assert.equal(isMobileUserAgentOrPointer('Mozilla/5.0 (Linux; Android 14)', false), true);
  assert.equal(isMobileUserAgentOrPointer('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', false), true);
  assert.equal(isMobileUserAgentOrPointer('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', true), true);
});

test('isMobileUserAgentOrPointer excludes standard desktop PC browsers', () => {
  assert.equal(
    isMobileUserAgentOrPointer(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      false,
    ),
    false,
  );
  assert.equal(
    isMobileUserAgentOrPointer(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      false,
    ),
    false,
  );
});
