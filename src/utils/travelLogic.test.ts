import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPairId,
  buildSmsReminderUri,
  decodeQrSharePayload,
  encodeQrSharePayload,
  findSimilarTravelers,
  formatDateRange,
  getTripDays,
  getUpcomingReminders,
  getUserInitials,
  isValidEmailFormat,
  isValidUsernameFormat,
  normalizeUsername,
  pickCoverKey,
  sortItineraryItems,
  validateSignUpForm,
  validateTripForm,
} from './travelLogic';
import { decryptEmailForUsername, encryptEmailForUsername } from './crypto';
import type { PublicProfile, TravelPlan } from '../types/travel';

const makePlan = (overrides: Partial<TravelPlan> = {}): TravelPlan => ({
  id: 'plan_1',
  ownerId: 'u1',
  ownerName: 'Maya Lin',
  ownerUsername: 'mayalin',
  name: 'Kyoto Autumn',
  startDate: '2026-12-05',
  endDate: '2026-12-07',
  locationName: 'Kyoto, Japan',
  locationLat: 35.0116,
  locationLng: 135.7681,
  hasCoordinates: true,
  flightDetails: '',
  accommodation: '',
  notes: '',
  checklist: [],
  itinerary: [],
  sharedWithUids: [],
  sharedUsers: [],
  shareCode: 'share_12345678',
  coverKey: 'kyoto',
  ...overrides,
});

test('username and email validation rules', () => {
  assert.equal(normalizeUsername(' @Maya_Lin '), 'maya_lin');
  assert.equal(isValidUsernameFormat('maya_lin'), true);
  assert.equal(isValidUsernameFormat('ab'), false);
  assert.equal(isValidUsernameFormat('bad name!'), false);
  assert.equal(isValidEmailFormat('maya@example.com'), true);
  assert.equal(isValidEmailFormat('not-an-email'), false);

  const badSignUp = validateSignUpForm({
    firstName: '',
    lastName: 'Lin',
    email: 'invalid',
    username: 'a',
    password: '123',
  });
  assert.ok(badSignUp.firstName);
  assert.ok(badSignUp.email);
  assert.ok(badSignUp.username);
  assert.ok(badSignUp.password);
  assert.equal(badSignUp.lastName, undefined);
});

test('trip validation rejects endDate earlier than startDate', () => {
  const errors = validateTripForm({
    name: 'Weekend',
    startDate: '2026-12-10',
    endDate: '2026-12-08',
    locationName: 'Lisbon',
  });
  assert.ok(errors.endDate);
  assert.equal(errors.name, undefined);
});

test('getTripDays and formatDateRange compute multi-day spans cleanly', () => {
  const days = getTripDays('2026-12-05', '2026-12-07');
  assert.equal(days.length, 3);
  assert.equal(days[0].dayNumber, 1);
  assert.equal(days[0].date, '2026-12-05');
  assert.equal(days[2].dayNumber, 3);
  assert.equal(days[2].date, '2026-12-07');

  const formatted = formatDateRange('2026-12-05', '2026-12-07');
  assert.match(formatted, /Dec 5/);
  assert.match(formatted, /Dec 7, 2026/);
});

test('sortItineraryItems orders by dayNumber then time', () => {
  const sorted = sortItineraryItems([
    {
      id: '2',
      dayNumber: 2,
      date: '2026-12-06',
      time: '09:00',
      title: 'Fushimi Inari',
      location: 'Kyoto',
      category: 'sightseeing',
      notes: '',
    },
    {
      id: '1',
      dayNumber: 1,
      date: '2026-12-05',
      time: '14:30',
      title: 'Check in',
      location: 'Gion',
      category: 'lodging',
      notes: '',
    },
    {
      id: '3',
      dayNumber: 1,
      date: '2026-12-05',
      time: '08:15',
      title: 'Shinkansen',
      location: 'Tokyo Station',
      category: 'transport',
      notes: '',
    },
  ]);

  assert.deepEqual(
    sorted.map((s) => s.id),
    ['3', '1', '2'],
  );
});

test('getUpcomingReminders filters by user reminderDaysBefore gap', () => {
  const plans = [
    makePlan({ id: 'today', name: 'Today Trip', startDate: '2026-12-02' }),
    makePlan({ id: 'soon', name: 'Soon Trip', startDate: '2026-12-05' }),
    makePlan({ id: 'far', name: 'Far Trip', startDate: '2026-12-20' }),
    makePlan({ id: 'past', name: 'Past Trip', startDate: '2026-11-30' }),
  ];

  const reminders = getUpcomingReminders(plans, 5, '2026-12-02');
  assert.deepEqual(
    reminders.map((r) => ({ id: r.plan.id, days: r.daysUntil })),
    [
      { id: 'today', days: 0 },
      { id: 'soon', days: 3 },
    ],
  );
  assert.equal(reminders[0].isToday, true);
  assert.match(buildSmsReminderUri('+1 555-0199', plans[1], 3), /^sms:\+15550199\?body=/);
});

test('findSimilarTravelers respects isDiscoverable and ranks by shared count', () => {
  const me: PublicProfile = {
    uid: 'u1',
    firstName: 'Maya',
    lastName: 'Lin',
    username: 'mayalin',
    usernameLower: 'mayalin',
    interests: ['Photography', 'Hiking & Nature'],
    travelStyles: ['Slow Travel'],
    photoBase64: '',
    bio: '',
    homeCity: 'Seattle',
    isDiscoverable: true,
  };

  const candidates: PublicProfile[] = [
    me,
    {
      ...me,
      uid: 'u2',
      firstName: 'Hidden',
      username: 'hidden',
      usernameLower: 'hidden',
      isDiscoverable: false,
    },
    {
      ...me,
      uid: 'u3',
      firstName: 'Leo',
      username: 'leo',
      usernameLower: 'leo',
      interests: ['Photography'],
      travelStyles: ['Luxury & Boutique'],
      isDiscoverable: true,
    },
    {
      ...me,
      uid: 'u4',
      firstName: 'Aria',
      username: 'aria',
      usernameLower: 'aria',
      interests: ['Photography', 'Hiking & Nature'],
      travelStyles: ['Slow Travel'],
      isDiscoverable: true,
    },
    {
      ...me,
      uid: 'u5',
      firstName: 'NoMatch',
      username: 'nomatch',
      usernameLower: 'nomatch',
      interests: ['Nightlife & Music'],
      travelStyles: ['Road Trips'],
      isDiscoverable: true,
    },
  ];

  const matches = findSimilarTravelers(me, candidates);
  assert.deepEqual(
    matches.map((m) => ({ uid: m.profile.uid, count: m.matchCount })),
    [
      { uid: 'u4', count: 3 },
      { uid: 'u3', count: 1 },
    ],
  );
});

test('QR share payload encode/decode roundtrips JSON and compact colon format', () => {
  const encoded = encodeQrSharePayload({
    type: 'wayfarer-trip',
    planId: 'plan_abc',
    shareCode: 'token_98765432',
  });
  assert.deepEqual(decodeQrSharePayload(encoded), {
    type: 'wayfarer-trip',
    planId: 'plan_abc',
    shareCode: 'token_98765432',
  });
  assert.deepEqual(decodeQrSharePayload('plan_abc:token_98765432'), {
    type: 'wayfarer-trip',
    planId: 'plan_abc',
    shareCode: 'token_98765432',
  });
  assert.equal(decodeQrSharePayload('invalid'), null);
});

test('pairId, initials, and coverKey helpers are deterministic', () => {
  assert.equal(buildPairId('uidB', 'uidA'), 'uidA_uidB');
  assert.equal(buildPairId('uidA', 'uidB'), 'uidA_uidB');
  assert.equal(getUserInitials('Maya', 'Lin', 'mayalin'), 'ML');
  assert.equal(getUserInitials('', '', 'wayfarer'), 'WA');
  assert.equal(pickCoverKey('Kyoto, Japan'), 'kyoto');
  assert.equal(pickCoverKey('Zermatt Swiss Alps'), 'alpine');
  assert.equal(pickCoverKey('Amalfi Coast, Italy'), 'coastal');
});

test('Web Crypto email encryption/decryption roundtrips and rejects wrong password', async () => {
  const { encryptedEmail, salt } = await encryptEmailForUsername(
    'mayalin',
    'secretPass99',
    'Maya@Example.com',
  );
  assert.ok(!encryptedEmail.includes('maya'));

  const decrypted = await decryptEmailForUsername('mayalin', 'secretPass99', encryptedEmail, salt);
  assert.equal(decrypted, 'maya@example.com');

  const wrong = await decryptEmailForUsername('mayalin', 'wrongPass', encryptedEmail, salt);
  assert.equal(wrong, null);
});
