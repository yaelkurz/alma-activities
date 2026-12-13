const test = require('node:test');
const assert = require('node:assert/strict');
const planner = require('../planner.js');
const activities = require('../activities.js');
const date = '2026-12-13';
const required = ['activity-06', 'activity-11', 'activity-12', 'activity-29'];

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('every daily plan contains all four daily habits and exactly one optional suggestion', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const plan = planner.createPlan(date, activities, seeded(seed));
    const ids = planner.planIds(plan, activities);
    assert.equal(ids.length, 5);
    for (const id of required) assert.ok(ids.includes(id));
    assert.equal(plan.extraIds.length, 1);
    const extras = activities.filter(activity => plan.extraIds.includes(activity.id));
    assert.ok(extras.every(activity => !activity.daily && !activity.guided));
  }
});

test('saved plans and completion survive a same-day reload without rerolling', () => {
  let plan = planner.createPlan(date, activities, seeded(7));
  plan = planner.toggleComplete(plan, required[0], activities);
  plan = planner.toggleSelected(plan, 'activity-01', activities);
  const restored = planner.restorePlan(JSON.parse(JSON.stringify(plan)), date, activities, () => { throw Error('Unexpected reroll'); });
  assert.deepEqual(restored, plan);
});

test('drawing after completion keeps progress and manual choices while showing one fresh suggestion', () => {
  let plan = planner.createPlan(date, activities, seeded(9));
  const doneExtra = plan.extraIds[0];
  const previous = [...plan.extraIds];
  plan = planner.toggleComplete(plan, doneExtra, activities);
  plan = planner.toggleComplete(plan, 'activity-06', activities);
  plan = planner.toggleSelected(plan, 'activity-01', activities);
  const next = planner.reshuffle(plan, activities, seeded(10));
  assert.equal(next.extraIds.length, 1);
  assert.ok(!next.extraIds.includes(doneExtra));
  assert.ok(planner.planIds(next, activities).includes(doneExtra));
  assert.deepEqual(next.manualIds, ['activity-01']);
  assert.deepEqual(next.completedIds, [doneExtra, 'activity-06']);
  for (const id of next.extraIds.filter(id => id !== doneExtra)) assert.ok(!previous.includes(id));
  for (const id of required) assert.ok(planner.planIds(next, activities).includes(id));
  assert.equal(planner.planIds(next, activities).length, 7);
  assert.deepEqual(planner.restorePlan(next, date, activities), next);
});

test('marking a suggestion done leaves it visible until the next draw, and can be undone', () => {
  let plan = planner.createPlan(date, activities, seeded(11));
  const id = plan.extraIds[0];
  plan = planner.toggleComplete(plan, id, activities);
  assert.deepEqual(plan.extraIds, [id]);
  assert.deepEqual(plan.completedIds, [id]);
  plan = planner.toggleComplete(plan, id, activities);
  assert.deepEqual(plan.completedIds, []);
  plan = planner.toggleComplete(plan, id, activities);
  plan = planner.replaceExtra(plan, id, activities, seeded(12));
  assert.notEqual(plan.extraIds[0], id);
  assert.deepEqual(plan.completedIds, [id]);
  plan = planner.toggleComplete(plan, id, activities);
  assert.ok(!planner.planIds(plan, activities).includes(id));
});

test('skipping repeatedly replaces the suggestion without marking or accumulating activities', () => {
  let plan = planner.createPlan(date, activities, seeded(23));
  for (let seed = 24; seed < 124; seed++) {
    const next = planner.replaceExtra(plan, plan.extraIds[0], activities, seeded(seed));
    assert.equal(next.extraIds.length, 1);
    assert.notEqual(next.extraIds[0], plan.extraIds[0]);
    assert.equal(new Set(planner.planIds(next, activities)).size, 5);
    assert.deepEqual(next.completedIds, []);
    plan = next;
  }
});

test('daily habits cannot be removed, and invalid actions do not alter the plan', () => {
  const plan = planner.createPlan(date, activities);
  for (const id of required) assert.equal(planner.toggleSelected(plan, id, activities), plan);
  assert.equal(planner.toggleSelected(plan, 'not-an-activity', activities), plan);
  assert.equal(planner.toggleComplete(plan, 'activity-01', activities), plan);
  assert.equal(planner.replaceExtra(plan, required[0], activities), plan);
});

test('manual selections are deduplicated and removal clears their completion', () => {
  let plan = planner.createPlan(date, activities);
  plan = planner.toggleSelected(plan, 'activity-01', activities);
  plan = planner.toggleComplete(plan, 'activity-01', activities);
  assert.deepEqual(plan.manualIds, ['activity-01']);
  plan = planner.toggleSelected(plan, 'activity-01', activities);
  assert.deepEqual(plan.manualIds, []);
  assert.ok(!plan.completedIds.includes('activity-01'));
});

test('a new local day clears yesterday’s plan and progress', () => {
  let plan = planner.createPlan(date, activities);
  plan = planner.toggleComplete(plan, 'activity-06', activities);
  plan = planner.toggleSelected(plan, 'activity-01', activities);
  const next = planner.restorePlan(plan, '2026-12-14', activities);
  assert.equal(next.date, '2026-12-14');
  assert.deepEqual(next.completedIds, []);
  assert.deepEqual(next.manualIds, []);
  assert.equal(planner.planIds(next, activities).length, 5);
  // The date key uses the device's calendar day, including near midnight.
  assert.equal(planner.localDate(new Date(2026, 11, 13, 0, 1)), date);
  assert.equal(planner.localDate(new Date(2026, 11, 13, 23, 59)), date);
});

test('invalid storage is repaired and unknown or duplicate IDs cannot enter a plan', () => {
  for (const invalid of [null, [], 'broken', {}, { version: 1, date, extraIds: null }]) {
    assert.equal(planner.planIds(planner.restorePlan(invalid, date, activities), activities).length, 5);
  }
  const restored = planner.restorePlan({
    version: 1, date, extraIds: ['activity-06', 'activity-01', 'activity-18', 'activity-18', 'missing'],
    manualIds: ['activity-18', 'activity-01', 'activity-01', null, 'missing'],
    completedIds: ['activity-06', 'activity-18', 'missing', 'activity-19']
  }, date, activities);
  assert.deepEqual(restored.extraIds, ['activity-18']);
  assert.deepEqual(restored.manualIds, ['activity-01']);
  assert.deepEqual(restored.completedIds, ['activity-06', 'activity-18']);
});

test('old three-suggestion plans migrate to one while preserving all valid completion records', () => {
  const oldPlan = {
    version: 1, date, extraIds: ['activity-18', 'activity-19', 'activity-20'],
    manualIds: ['activity-01'], completedIds: ['activity-19', 'activity-20', 'activity-06', 'activity-01', 'activity-28']
  };
  const restored = planner.restorePlan(oldPlan, date, activities, () => { throw Error('Unexpected reroll'); });
  assert.equal(restored.version, 2);
  assert.deepEqual(restored.extraIds, ['activity-18']);
  assert.deepEqual(restored.completedIds, ['activity-19', 'activity-20', 'activity-06', 'activity-01']);
  assert.deepEqual(restored.manualIds, ['activity-01']);
  assert.deepEqual(planner.restorePlan(restored, date, activities), restored);
});

test('all eligible suggestions can be completed once and exhaustion never repeats a finished activity', () => {
  let plan = planner.createPlan(date, activities, seeded(4));
  const eligible = activities.filter(activity => !activity.daily && !activity.guided);
  const done = new Set();
  for (let index = 0; index < eligible.length; index++) {
    assert.equal(plan.extraIds.length, 1);
    const id = plan.extraIds[0];
    assert.ok(!done.has(id));
    done.add(id);
    plan = planner.toggleComplete(plan, id, activities);
    plan = planner.reshuffle(plan, activities, seeded(index));
  }
  assert.deepEqual(plan.extraIds, []);
  assert.equal(plan.completedIds.length, eligible.length);
  assert.deepEqual(planner.reshuffle(plan, activities), plan);
  assert.deepEqual(planner.restorePlan(plan, date, activities), plan);
  for (const id of required) assert.ok(planner.planIds(plan, activities).includes(id));
});

test('an intentionally shortened plan stays shortened on reload', () => {
  let plan = planner.createPlan(date, activities);
  for (const id of [...plan.extraIds]) plan = planner.toggleSelected(plan, id, activities);
  assert.deepEqual(planner.restorePlan(plan, date, activities).extraIds, []);
  assert.equal(planner.planIds(plan, activities).length, 4);
});

test('a fully selected library does not create duplicates or loop during a shuffle', () => {
  let plan = planner.createPlan(date, activities);
  for (const activity of activities.filter(item => !item.daily && !planner.planIds(plan, activities).includes(item.id))) {
    plan = planner.toggleSelected(plan, activity.id, activities);
  }
  const next = planner.reshuffle(plan, activities);
  const ids = planner.planIds(next, activities);
  assert.equal(ids.length, activities.length);
  assert.equal(new Set(ids).size, activities.length);
});

test('Hebrew search preserves letters, strips niqqud and handles punctuation', () => {
  assert.equal(planner.normalizeSearch('שִׁיר'), planner.normalizeSearch('שיר'));
  assert.equal(planner.normalizeSearch('  שיר—קטן  '), 'שיר קטן');
  assert.equal(planner.normalizeSearch('TUMMY Time'), 'tummy time');
  assert.notEqual(planner.normalizeSearch('ספר'), planner.normalizeSearch('שיר'));
});
