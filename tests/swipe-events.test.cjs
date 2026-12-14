const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const picker = require('../picker.js');
const activities = require('../activities.js');
const source = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');

// Exercise the actual app listeners with the event order used by touch browsers.
// A lostpointercapture from a child bubbles through the card stack when ownership
// moves to the stack; it does not mean the stack itself lost the user's gesture.
function app({ touchEvents = false } = {}) {
  const nodes = new Map();
  const stored = new Map();
  let document;
  function node(id) {
    if (nodes.has(id)) return nodes.get(id);
    const listeners = new Map();
    const classes = new Set();
    const captures = new Set();
    const element = {
      id, dataset: {}, hidden: false, open: false, innerHTML: '',
      classList: { add: (...values) => values.forEach(value => classes.add(value)),
        remove: (...values) => values.forEach(value => classes.delete(value)), contains: value => classes.has(value) },
      style: { transform: '', setProperty(key, value) { this[key] = value; } },
      addEventListener(type, callback, options) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push({ callback, options });
      },
      emit(type, event) {
        for (const { callback, options } of listeners.get(type) || []) {
          event.passive = options?.passive ?? ['touchstart', 'touchmove'].includes(type);
          callback(event);
        }
        delete event.passive;
      },
      setAttribute(name, value) { this[name] = value; },
      setPointerCapture(pointer) { captures.add(pointer); },
      hasPointerCapture(pointer) { return captures.has(pointer); },
      releasePointerCapture(pointer) { captures.delete(pointer); },
      getBoundingClientRect: () => ({ width: 340 }),
      focus() { document.activeElement = this; },
      closest() { return null; },
      showModal() { this.open = true; },
      close() { this.open = false; this.emit('close', {}); }
    };
    nodes.set(id, element);
    return element;
  }
  const nav = ['activities', 'pinned'].map(view => {
    const button = node('nav-' + view);
    button.dataset.view = view;
    return button;
  });
  document = {
    activeElement: null, hidden: false,
    getElementById: node,
    querySelectorAll: selector => selector === '.view-button' ? nav : [],
    querySelector: () => nav[0],
    addEventListener() {}
  };
  vm.runInNewContext(source, {
    document,
    window: { AlmaActivities: activities, AlmaPicker: picker, addEventListener() {},
      ...(touchEvents ? { ontouchstart: null } : {}) },
    localStorage: { getItem: key => stored.get(key) || null, setItem: (key, value) => stored.set(key, value) },
    location: { hash: '' }, history: { pushState() {}, replaceState() {} },
    setInterval() {}, setTimeout() {}, clearTimeout() {}
  });
  const stage = node('card-stack');
  const card = node('test-card');
  card.classList.add('deck-card');
  const child = node('card-text');
  child.closest = selector => selector === '.deck-card' ? card : null;
  const pin = node('pin-icon');
  pin.closest = selector => selector.includes('button') ? pin : card;
  const send = (type, values = {}) => {
    const event = { target: child, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0,
      clientX: 150, clientY: 150, cancelable: true, defaultPrevented: false,
      preventDefault() { if (!this.passive) this.defaultPrevented = true; }, ...values };
    stage.emit(type, event);
    return event;
  };
  const touch = (type, { x = 150, y = 150, id = 7, ...values } = {}) => {
    const point = { identifier: id, clientX: x, clientY: y };
    return send(type, { touches: ['touchend', 'touchcancel'].includes(type) ? [] : [point],
      changedTouches: [point], ...values });
  };
  return { send, touch, stage, card, child, pin,
    current: () => picker.currentId(JSON.parse(stored.get('alma-activities-deck-v1'))) };
}

test('touch swipes over nested card content survive a bubbling capture transfer and advance once', () => {
  for (const direction of [-1, 1]) {
    const page = app();
    const before = page.current();
    page.send('pointerdown');
    page.send('pointermove', { clientX: 150 + direction * 25 });
    page.send('lostpointercapture', { target: page.child });
    page.send('pointermove', { target: page.stage, clientX: 150 + direction * 120 });
    page.send('pointerup', { target: page.stage, clientX: 150 + direction * 120 });
    assert.notEqual(page.current(), before, 'the touch gesture must reach the next card');
    const after = page.current();
    page.send('lostpointercapture', { target: page.stage });
    page.send('pointerup', { target: page.stage, clientX: 300 });
    assert.equal(page.current(), after, 'release events must not advance a second time');
  }
});

test('vertical touch scrolling and short taps leave the activity in place', () => {
  const page = app();
  const before = page.current();
  page.send('pointerdown');
  const move = page.send('pointermove', { clientX: 155, clientY: 220 });
  page.send('pointerup', { clientX: 155, clientY: 260 });
  assert.equal(move.defaultPrevented, false);
  assert.equal(page.stage.hasPointerCapture(1), false);
  assert.equal(page.current(), before);
  page.send('pointerdown');
  page.send('pointerup', { clientX: 155, clientY: 152 });
  assert.equal(page.current(), before);
});

test('real loss of the stack capture and cancellation stop the active swipe', () => {
  for (const type of ['lostpointercapture', 'pointercancel']) {
    const page = app();
    const before = page.current();
    page.send('pointerdown');
    page.send('pointermove', { clientX: 200 });
    page.send(type, { target: page.stage });
    page.send('pointerup', { clientX: 290 });
    assert.equal(page.current(), before);
  }
});

test('events from another touch do not cancel the primary swipe', () => {
  const page = app();
  const before = page.current();
  page.send('pointerdown');
  page.send('pointermove', { clientX: 180 });
  page.send('lostpointercapture', { target: page.stage, pointerId: 2 });
  page.send('pointercancel', { pointerId: 2 });
  page.send('pointerup', { target: page.stage, clientX: 290 });
  assert.notEqual(page.current(), before);
});

test('swiping starts outside interactive controls and mouse dragging still advances', () => {
  const page = app();
  const before = page.current();
  page.send('pointerdown', { target: page.pin });
  page.send('pointermove', { target: page.pin, clientX: 290 });
  page.send('pointerup', { target: page.pin, clientX: 290 });
  assert.equal(page.current(), before);
  page.send('pointerdown', { pointerType: 'mouse' });
  page.send('pointermove', { pointerType: 'mouse', clientX: 290 });
  page.send('pointerup', { pointerType: 'mouse', target: page.stage, clientX: 290 });
  assert.notEqual(page.current(), before);
});

test('native phone touches advance in both directions even if the parallel pointer stream is canceled', () => {
  for (const direction of [-1, 1]) {
    const page = app({ touchEvents: true });
    const before = page.current();
    page.send('pointerdown');
    page.touch('touchstart');
    const move = page.touch('touchmove', { x: 150 + direction * 35 });
    assert.equal(move.defaultPrevented, true, 'horizontal touch movement must be non-passive');
    assert.notEqual(page.card.style.transform, '', 'the card follows the finger');
    page.send('pointercancel', { target: page.stage });
    page.send('lostpointercapture', { target: page.stage });
    page.touch('touchmove', { x: 150 + direction * 100 });
    page.touch('touchend', { x: 150 + direction * 100 });
    assert.notEqual(page.current(), before);
    const after = page.current();
    page.send('pointerup', { target: page.stage, clientX: 280 });
    page.send('pointerdown', { pointerType: 'mouse' });
    page.send('pointermove', { pointerType: 'mouse', clientX: 280 });
    page.send('pointerup', { pointerType: 'mouse', clientX: 280 });
    assert.equal(page.current(), after, 'compatibility events must not skip another card');
  }
});

test('quick phone flicks use touchend coordinates even without a delivered touchmove', () => {
  const page = app({ touchEvents: true });
  const before = page.current();
  page.touch('touchstart');
  const end = page.touch('touchend', { x: 240 });
  assert.notEqual(page.current(), before);
  assert.equal(end.defaultPrevented, true, 'do not synthesize a click after the swipe');
});

test('native phone scrolling, taps, and pin taps retain their normal behavior', () => {
  const page = app({ touchEvents: true });
  const before = page.current();
  page.touch('touchstart');
  const move = page.touch('touchmove', { x: 156, y: 230 });
  page.touch('touchend', { x: 156, y: 270 });
  assert.equal(move.defaultPrevented, false, 'vertical scrolling remains native');
  assert.equal(page.current(), before);
  page.touch('touchstart');
  assert.equal(page.touch('touchend', { x: 155 }).defaultPrevented, false);
  page.touch('touchstart', { target: page.pin });
  assert.equal(page.touch('touchend', { target: page.pin }).defaultPrevented, false);
  assert.equal(page.current(), before);
});

test('pinching or a canceled native touch never advances the activity', () => {
  const page = app({ touchEvents: true });
  const before = page.current();
  page.touch('touchstart');
  page.touch('touchmove', { x: 180 });
  const pinch = page.touch('touchmove', { touches: [
    { identifier: 7, clientX: 180, clientY: 150 }, { identifier: 8, clientX: 250, clientY: 150 }
  ] });
  assert.equal(pinch.defaultPrevented, false);
  page.touch('touchend', { x: 290 });
  assert.equal(page.current(), before);
  page.touch('touchstart');
  page.touch('touchmove', { x: 185 });
  page.touch('touchcancel');
  page.touch('touchend', { x: 290 });
  assert.equal(page.current(), before);
});
