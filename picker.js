/* A shuffled deck and optional pins. Every activity is available on equal terms. */
(function (root) {
  'use strict';
  const VERSION = 1;

  function validIds(raw, activities) {
    const allowed = new Set(activities.map(activity => activity.id));
    return Array.isArray(raw) ? [...new Set(raw.filter(id => typeof id === 'string' && allowed.has(id)))] : [];
  }

  function shuffled(ids, random = Math.random) {
    const result = [...ids];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function createDeck(activities, random = Math.random, previous = null) {
    const order = shuffled(validIds(activities.map(activity => activity.id), activities), random);
    if (order.length > 1 && order[0] === previous) [order[0], order[1]] = [order[1], order[0]];
    return { version: VERSION, order, index: 0 };
  }

  function currentId(deck) {
    return deck.order[deck.index] || null;
  }

  function restoreDeck(raw, activities, random = Math.random) {
    if (!raw || raw.version !== VERSION || !Array.isArray(raw.order) ||
        !Number.isInteger(raw.index) || raw.index < 0 || raw.index >= raw.order.length) {
      return createDeck(activities, random);
    }
    const order = validIds(raw.order, activities);
    const index = order.indexOf(raw.order[raw.index]);
    if (index < 0) return createDeck(activities, random);
    const added = activities.map(activity => activity.id).filter(id => !order.includes(id));
    return { version: VERSION, order: [...order, ...shuffled(added, random)], index };
  }

  function nextDeck(deck, activities, random = Math.random) {
    return deck.index + 1 < deck.order.length ? { ...deck, index: deck.index + 1 } :
      createDeck(activities, random, currentId(deck));
  }

  function restorePins(raw, activities, oldFavorites = [], oldPlan = null) {
    // An explicitly empty pin list must not bring back old favorites.
    if (Array.isArray(raw)) return validIds(raw, activities);
    return validIds([
      ...(Array.isArray(oldFavorites) ? oldFavorites : []),
      ...(Array.isArray(oldPlan?.manualIds) ? oldPlan.manualIds : [])
    ], activities);
  }

  function togglePin(pins, id, activities) {
    if (!activities.some(activity => activity.id === id)) return pins;
    return pins.includes(id) ? pins.filter(value => value !== id) : [id, ...pins];
  }

  function localDate(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')].join('-');
  }

  function restoreDone(raw, date, activities, oldPlan = null) {
    if (raw && raw.date === date && Array.isArray(raw.ids)) return { date, ids: validIds(raw.ids, activities) };
    if (!raw && oldPlan?.date === date) return { date, ids: validIds(oldPlan.completedIds, activities) };
    return { date, ids: [] };
  }

  function toggleDone(done, id, activities) {
    if (!activities.some(activity => activity.id === id)) return done;
    return { ...done, ids: done.ids.includes(id) ? done.ids.filter(value => value !== id) : [...done.ids, id] };
  }

  function swipeDirection(dx, dy, width, elapsed = Infinity) {
    const distance = Math.abs(dx);
    const threshold = Math.max(40, Math.min(80, width * .18));
    const flick = distance >= 28 && distance / Math.max(1, elapsed) >= .45;
    return (distance >= threshold || flick) && distance > Math.abs(dy) * 1.1 ? Math.sign(dx) : 0;
  }

  const api = { VERSION, validIds, createDeck, currentId, restoreDeck, nextDeck, restorePins,
    togglePin, localDate, restoreDone, toggleDone, swipeDirection };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AlmaPicker = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
