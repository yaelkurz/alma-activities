/* Pure planning functions, shared by the browser and the tests. */
(function (root) {
  'use strict';
  const VERSION = 2;
  const EXTRA_COUNT = 1;

  function localDate(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function dailyIds(activities) {
    return activities.filter(activity => activity.daily).map(activity => activity.id);
  }

  function planIds(plan, activities) {
    return [...new Set([...dailyIds(activities), ...plan.extraIds, ...plan.manualIds, ...plan.completedIds])];
  }

  function shuffled(items, random = Math.random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function pickExtras(activities, count, { excluded = [], previous = [], random = Math.random, represented = [] } = {}) {
    const allowed = activities.filter(activity => !activity.daily && !activity.guided && !excluded.includes(activity.id));
    const fresh = allowed.filter(activity => !previous.includes(activity.id));
    const repeat = allowed.filter(activity => previous.includes(activity.id));
    const chosen = [];
    const categories = new Set(represented);
    // Prefer fresh suggestions, then spread them across different kinds of play.
    for (const group of [fresh, repeat]) {
      const pool = shuffled(group, random);
      while (pool.length && chosen.length < count) {
        const diverse = pool.findIndex(activity => !categories.has(activity.category));
        const [activity] = pool.splice(diverse < 0 ? 0 : diverse, 1);
        chosen.push(activity.id);
        categories.add(activity.category);
      }
    }
    return chosen;
  }

  function createPlan(date, activities, random = Math.random) {
    return { version: VERSION, date, extraIds: pickExtras(activities, EXTRA_COUNT, { random }), manualIds: [], completedIds: [] };
  }

  function restorePlan(raw, date, activities, random = Math.random) {
    if (!raw || ![1, VERSION].includes(raw.version) || raw.date !== date ||
        !Array.isArray(raw.extraIds) || !Array.isArray(raw.manualIds) || !Array.isArray(raw.completedIds)) {
      return createPlan(date, activities, random);
    }
    const valid = new Map(activities.map(activity => [activity.id, activity]));
    const unique = ids => [...new Set(ids.filter(id => typeof id === 'string' && valid.has(id)))];
    const extraIds = unique(raw.extraIds).filter(id => !valid.get(id).daily && !valid.get(id).guided).slice(0, EXTRA_COUNT);
    const manualIds = unique(raw.manualIds).filter(id => !valid.get(id).daily && !extraIds.includes(id));
    // Older plans had three suggestions. Keep one and retain every valid completion.
    const previousSelection = new Set([...dailyIds(activities), ...unique(raw.extraIds), ...unique(raw.manualIds)]);
    const completedIds = unique(raw.completedIds).filter(id => raw.version !== 1 || previousSelection.has(id));
    return { version: VERSION, date, extraIds, manualIds, completedIds };
  }

  function reshuffle(plan, activities, random = Math.random) {
    return {
      ...plan,
      extraIds: pickExtras(activities, EXTRA_COUNT, {
        excluded: [...plan.completedIds, ...plan.manualIds],
        previous: plan.extraIds,
        random
      })
    };
  }

  function replaceExtra(plan, id, activities, random = Math.random) {
    if (!plan.extraIds.includes(id)) return plan;
    return reshuffle(plan, activities, random);
  }

  function toggleSelected(plan, id, activities) {
    const activity = activities.find(item => item.id === id);
    if (!activity || activity.daily) return plan;
    if (planIds(plan, activities).includes(id)) {
      return { ...plan, extraIds: plan.extraIds.filter(value => value !== id),
        manualIds: plan.manualIds.filter(value => value !== id),
        completedIds: plan.completedIds.filter(value => value !== id) };
    }
    return { ...plan, manualIds: [...plan.manualIds, id] };
  }

  function toggleComplete(plan, id, activities) {
    if (!planIds(plan, activities).includes(id)) return plan;
    return { ...plan, completedIds: plan.completedIds.includes(id) ?
      plan.completedIds.filter(value => value !== id) : [...plan.completedIds, id] };
  }

  // Hebrew letters such as shin and tav must stay intact when removing niqqud.
  function normalizeSearch(value) {
    return String(value).toLowerCase().normalize('NFKD')
      .replace(/[\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]/g, '')
      .replace(/[״׳“”'"\u05be–—]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const api = { VERSION, EXTRA_COUNT, localDate, dailyIds, planIds, pickExtras, createPlan, restorePlan,
    reshuffle, replaceExtra, toggleSelected, toggleComplete, normalizeSearch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AlmaPlanner = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
