const test = require('node:test');
const assert = require('node:assert/strict');
const picker = require('../picker.js');
const activities = require('../activities.js');

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('each random cycle shows every activity once, including formerly fixed and guided activities', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let deck = picker.createDeck(activities, seeded(seed));
    const seen = [];
    for (let index = 0; index < activities.length; index++) {
      seen.push(picker.currentId(deck));
      deck = picker.nextDeck(deck, activities, seeded(seed + index));
    }
    assert.equal(new Set(seen).size, activities.length);
    assert.deepEqual([...seen].sort(), activities.map(activity => activity.id).sort());
    assert.notEqual(picker.currentId(deck), seen.at(-1));
  }
});

test('nothing is automatically pinned, and any activity can be pinned and unpinned', () => {
  let pins = picker.restorePins(null, activities);
  assert.deepEqual(pins, []);
  for (const activity of activities) {
    pins = picker.togglePin(pins, activity.id, activities);
    assert.equal(pins[0], activity.id);
    assert.equal(new Set(pins).size, pins.length);
  }
  assert.equal(pins.length, activities.length);
  for (const activity of activities) pins = picker.togglePin(pins, activity.id, activities);
  assert.deepEqual(pins, []);
  assert.equal(picker.togglePin(pins, 'unknown', activities), pins);
});

test('pins survive reloads independently of the deck or the calendar day', () => {
  let pins = ['activity-06', 'activity-30', 'activity-01'];
  let deck = picker.createDeck(activities, seeded(10));
  for (let index = 0; index < 85; index++) deck = picker.nextDeck(deck, activities, seeded(index));
  pins = picker.restorePins(JSON.parse(JSON.stringify(pins)), activities);
  assert.deepEqual(pins, ['activity-06', 'activity-30', 'activity-01']);
  picker.restoreDone({ date: '2026-12-13', ids: ['activity-06'] }, '2026-12-14', activities);
  assert.deepEqual(picker.restorePins(pins, activities), pins);
});

test('existing favorites and manual choices become pins, without automatically pinning daily or completed activities', () => {
  const oldPlan = { manualIds: ['activity-30', 'activity-01'], extraIds: ['activity-18'], completedIds: ['activity-06'] };
  assert.deepEqual(picker.restorePins(null, activities, ['activity-12', 'activity-30', 'missing'], oldPlan),
    ['activity-12', 'activity-30', 'activity-01']);
  assert.deepEqual(picker.restorePins([], activities, ['activity-12'], oldPlan), []);
});

test('saved pins reject corrupt IDs and preserve their order without duplicates', () => {
  assert.deepEqual(picker.restorePins(['activity-30', null, 'missing', 'activity-30', 'activity-06'], activities),
    ['activity-30', 'activity-06']);
  assert.deepEqual(picker.restorePins('broken', activities, {}, { manualIds: null }), []);
});

test('reloading preserves the current card and upcoming shuffled order', () => {
  let deck = picker.createDeck(activities, seeded(8));
  for (let index = 0; index < 12; index++) deck = picker.nextDeck(deck, activities);
  const restored = picker.restoreDeck(JSON.parse(JSON.stringify(deck)), activities,
    () => { throw Error('Unexpected reshuffle'); });
  assert.deepEqual(restored, deck);
  assert.equal(picker.currentId(picker.nextDeck(restored, activities)), deck.order[13]);
});

test('catalog changes retain the current card, discard deleted cards and include new ones', () => {
  const original = activities.slice(0, 5);
  let deck = picker.createDeck(original, seeded(4));
  deck = picker.nextDeck(deck, original);
  const current = picker.currentId(deck);
  const removed = deck.order.find(id => id !== current);
  const updated = activities.filter(activity => activity.id !== removed);
  const restored = picker.restoreDeck(deck, updated, seeded(5));
  assert.equal(picker.currentId(restored), current);
  assert.ok(!restored.order.includes(removed));
  assert.deepEqual([...restored.order].sort(), updated.map(activity => activity.id).sort());
});

test('invalid stored decks, empty catalogs and single-card catalogs remain usable', () => {
  for (const raw of [null, {}, 'broken', { version: 1, order: ['missing'], index: 0 },
    { version: 1, order: ['activity-06'], index: -1 }]) {
    assert.equal(picker.restoreDeck(raw, activities).order.length, activities.length);
  }
  assert.equal(picker.currentId(picker.nextDeck(picker.createDeck([]), [])), null);
  let single = picker.createDeck(activities.slice(0, 1));
  for (let index = 0; index < 10; index++) single = picker.nextDeck(single, activities.slice(0, 1));
  assert.equal(picker.currentId(single), activities[0].id);
});

test('optional done marks never pin an activity or remove it from the deck', () => {
  const deck = picker.createDeck(activities, seeded(3));
  let done = picker.restoreDone(null, '2026-12-14', activities);
  for (const activity of activities) done = picker.toggleDone(done, activity.id, activities);
  assert.equal(done.ids.length, activities.length);
  assert.deepEqual(picker.restorePins(null, activities), []);
  assert.equal(picker.nextDeck(deck, activities).order.length, activities.length);
  done = picker.toggleDone(done, 'activity-06', activities);
  assert.ok(!done.ids.includes('activity-06'));
  assert.deepEqual(picker.restoreDone(done, '2026-12-15', activities), { date: '2026-12-15', ids: [] });
});

test('existing same-day completion migrates while old-day completion clears', () => {
  const oldPlan = { date: '2026-12-14', completedIds: ['activity-06', 'activity-06', 'missing'] };
  assert.deepEqual(picker.restoreDone(null, '2026-12-14', activities, oldPlan),
    { date: '2026-12-14', ids: ['activity-06'] });
  assert.deepEqual(picker.restoreDone(null, '2026-12-15', activities, oldPlan),
    { date: '2026-12-15', ids: [] });
  assert.equal(picker.localDate(new Date(2026, 11, 14, 0, 1)), '2026-12-14');
});

test('horizontal swipes advance in either direction while taps and vertical scrolling do not', () => {
  assert.equal(picker.swipeDirection(90, 8, 340), 1);
  assert.equal(picker.swipeDirection(-90, 8, 340), -1);
  assert.equal(picker.swipeDirection(15, 2, 340), 0);
  assert.equal(picker.swipeDirection(90, 130, 340), 0);
  assert.equal(picker.swipeDirection(80, 80, 340), 0);
  assert.equal(picker.swipeDirection(0, 190, 340), 0);
});

test('short deliberate flicks advance but small taps and slow short drags do not', () => {
  assert.equal(picker.swipeDirection(35, 3, 340, 60), 1);
  assert.equal(picker.swipeDirection(-35, 3, 340, 60), -1);
  assert.equal(picker.swipeDirection(15, 2, 340, 10), 0);
  assert.equal(picker.swipeDirection(35, 3, 340, 500), 0);
  assert.equal(picker.swipeDirection(35, 70, 340, 60), 0);
});
