(function () {
  'use strict';
  const activities = window.AlmaActivities;
  const picker = window.AlmaPicker;
  const byId = new Map(activities.map(activity => [activity.id, activity]));
  const keys = { pins: 'alma-activities-pins-v1', deck: 'alma-activities-deck-v1', done: 'alma-activities-done-v1' };
  const categories = { movement: 'תנועה וגוף', language: 'שפה וספרים', music: 'מוזיקה וקצב', sensory: 'חושים וקשר' };
  const sources = {
    who: { label: 'WHO: תנועה ומשחק ↗', href: 'https://www.who.int/news-room/detail/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more' },
    tummy: { label: 'AAP: זמן בטן בטוח ↗', href: 'https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/back-to-sleep-tummy-to-play.aspx' },
    tummyReach: { label: 'HSE: זמן בטן והושטת יד ↗', href: 'https://www2.hse.ie/babies-children/parenting-advice/caring-for-a-new-baby/tummy-time/' },
    clothPlay: { label: 'אגודת רופאי הילדים הקנדית: משחקי בד ↗', href: 'https://caringforkids.cps.ca/handouts/pregnancy-and-babies/playtime_with_your_baby' },
    clothTouch: { label: 'NHS: מגע בבד ומעקב אחריו ↗', href: 'https://www.wchc.nhs.uk/resources/ages-and-stages-asq-activities/' },
    reading: { label: 'AAP: קריאה, שיחה ומשחק ↗', href: 'https://www.healthychildren.org/English/ages-stages/baby/Pages/The-Secret-to-a-Smarter-Baby.aspx' }
  };
  const drawings = {
    movement: '<path d="M4 25h24M7 21l5-7 6 3 7-2M12 14l3-5M18 17l2 8"/><circle cx="22" cy="8" r="3"/>',
    language: '<path d="M16 8C11 4 5 5 3 6v20c4-2 9-2 13 1 4-3 9-3 13-1V6c-2-1-8-2-13 2Zm0 0v19M7 11l5 1m-5 5 5 1m8-6 5-1m-5 7 5-1"/>',
    music: '<path d="M12 23V7l14-3v16M12 12l14-3"/><ellipse cx="8" cy="24" rx="4" ry="3"/><ellipse cx="22" cy="21" rx="4" ry="3"/>',
    sensory: '<path d="M16 27S3 20 3 11a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 9-13 16-13 16Z"/>'
  };
  const pinIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v2H5v-2l4-4-1-7Zm4 13v6"/></svg>';
  const checkIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  let storageAvailable = true;
  function readStored(key) {
    try {
      const value = localStorage.getItem(key);
      try { return value ? JSON.parse(value) : null; } catch (_) { return null; }
    } catch (_) { storageAvailable = false; return null; }
  }
  function writeStored(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { storageAvailable = false; }
    $('storage-note').hidden = storageAvailable;
  }
  const oldPlan = readStored('alma-activities-plan-v1');
  let pins = picker.restorePins(readStored(keys.pins), activities, readStored('baby-activities-favorites-v1'), oldPlan);
  let deck = picker.restoreDeck(readStored(keys.deck), activities);
  let done = picker.restoreDone(readStored(keys.done), picker.localDate(), activities, oldPlan);
  let currentView = 'activities';
  let dialogId = null;
  let returnFocus = null;
  let toastTimer;
  let gesture = null;
  let suppressClickUntil = 0;
  let ignoreMouseUntil = 0;
  const supportsTouchEvents = 'ontouchstart' in window || typeof window.TouchEvent === 'function';
  const dialog = $('activity-dialog');
  const stage = $('card-stack');

  function announce(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3000);
  }

  function ensureDay() {
    const date = picker.localDate();
    if (done.date === date) return;
    done = picker.restoreDone(readStored(keys.done), date, activities);
    writeStored(keys.done, done);
    renderAll();
  }

  function actionButton(action, activity, label, className, context, attributes = '') {
    return '<button type="button" class="' + className + '" data-action="' + action + '" data-id="' +
      activity.id + '" data-context="' + context + '" ' + attributes + '>' + label + '</button>';
  }

  function pinButton(activity, context) {
    const pinned = pins.includes(activity.id);
    const label = escape((pinned ? 'ביטול הצמדה: ' : 'הצמדת פעילות: ') + activity.title);
    return actionButton('pin', activity, pinIcon, 'pin-button', context,
      'aria-pressed="' + pinned + '" aria-label="' + label + '" title="' + label + '"');
  }

  function doneButton(activity, context) {
    const completed = done.ids.includes(activity.id);
    return actionButton('done', activity, checkIcon + '<span>עשינו היום</span>', 'done-button', context,
      'aria-pressed="' + completed + '" aria-label="' + escape((completed ? 'ביטול הסימון: ' : 'סימון שעשינו: ') + activity.title) + '"');
  }

  function illustration(activity) {
    return '<div class="card-art" aria-hidden="true"><svg viewBox="0 0 180 116">' +
      '<path class="art-blob" d="M48 15c25-13 67-5 82 19 16 27 8 60-22 69-31 9-71-3-78-31-6-24-1-47 18-57Z"/>' +
      '<g class="art-drawing" transform="translate(56 23) scale(2.1)">' + drawings[activity.category] + '</g>' +
      '<path class="art-spark" d="M24 31v10m-5-5h10m123 41v10m-5-5h10"/><circle class="art-dot" cx="146" cy="29" r="3"/>' +
      '<circle class="art-dot" cx="33" cy="94" r="2"/></svg></div>';
  }

  function sidePreferenceLabel(activity) {
    if (!activity.sideContext) return '';
    return activity.guided ? 'תרגול להעדפת צד' : 'כולל התאמה להעדפת צד';
  }

  function card(activity, context, animate = false) {
    const isDeck = context === 'deck';
    const sideLabel = sidePreferenceLabel(activity);
    const tags = [
      '<span class="card-tag">' + (activity.equipmentFree ? 'בלי ציוד מיוחד' : 'עם צעצוע או אביזר') + '</span>',
      activity.guided ? '<span class="card-tag context">לפי הנחיה מקצועית</span>' : '',
      activity.readiness ? '<span class="card-tag context">לפי היכולת</span>' : ''
    ].join('');
    return '<article id="' + context + '-' + activity.id + '" class="activity-card category-' + activity.category +
      (isDeck ? ' deck-card' : ' pinned-card') + (animate ? ' card-enter' : '') +
      '" aria-labelledby="' + context + '-' + activity.id + '-title"' +
      (isDeck ? ' tabindex="0" aria-describedby="swipe-help"' : '') + '>' +
      '<div class="card-top"><div class="card-labels"><span class="category-label"><span class="category-dot"></span>' +
      categories[activity.category] + '</span>' +
      (sideLabel ? '<span class="side-badge">' + sideLabel + '</span>' : '') +
      '</div>' + pinButton(activity, context) + '</div>' +
      (isDeck ? illustration(activity) + '<span class="swipe-stamp" aria-hidden="true">לרעיון הבא</span>' : '') +
      '<div class="card-copy"><h2 id="' + context + '-' + activity.id + '-title" tabindex="-1">' + escape(activity.title) +
      '</h2><p class="card-description">' + escape(activity.summary) + '</p><div class="card-tags">' + tags + '</div>' +
      (activity.sideContext ? '<p class="side-hint">' + (activity.guided ?
        'תרגול מותאם להעדפת צד, לפי הנחיה מקצועית.' : 'פעילות כללית עם התאמה להעדפת צד.') + '</p>' : '') + '</div>' +
      '<div class="card-actions">' + actionButton('details', activity, 'איך משחקים? ←', 'details-button', context,
        'aria-haspopup="dialog" aria-label="' + escape('איך משחקים: ' + activity.title) + '"') +
      doneButton(activity, context) + '</div></article>';
  }

  function renderDeck(animate = false) {
    resetGesture();
    const activity = byId.get(picker.currentId(deck));
    stage.innerHTML = activity ? card(activity, 'deck', animate) : '';
    stage.hidden = !activity;
    $('deck-empty').hidden = !!activity;
    $('next-activity').disabled = activities.length < 2;
  }

  function renderPins() {
    $('pinned-grid').innerHTML = pins.map(id => card(byId.get(id), 'pinned')).join('');
    $('pinned-empty').hidden = pins.length > 0;
    $('pin-count').textContent = pins.length;
    $('pin-count').hidden = !pins.length;
  }

  function focusDescriptor(element) {
    return element?.dataset?.action ?
      { action: element.dataset.action, id: element.dataset.id, context: element.dataset.context } : null;
  }
  function restoreFocus(descriptor) {
    if (!descriptor) return;
    const target = [...document.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === descriptor.action && element.dataset.id === descriptor.id &&
      element.dataset.context === descriptor.context);
    if (target && !target.closest('[hidden]')) target.focus({ preventScroll: true });
    else if (!dialog.open) document.querySelector('.view-button[data-view="' + currentView + '"]').focus({ preventScroll: true });
  }
  function renderDialogActions() {
    if (!dialogId) return;
    $('dialog-pin').innerHTML = pinButton(byId.get(dialogId), 'dialog');
    $('dialog-actions').innerHTML = doneButton(byId.get(dialogId), 'dialog');
  }
  function renderAll() {
    const focused = focusDescriptor(document.activeElement);
    renderDeck();
    renderPins();
    if (dialog.open) renderDialogActions();
    $('storage-note').hidden = storageAvailable;
    restoreFocus(focused);
  }

  function advance() {
    if (activities.length < 2) return;
    ensureDay();
    deck = picker.nextDeck(deck, activities);
    writeStored(keys.deck, deck);
    renderDeck(true);
    const id = picker.currentId(deck);
    $('deck-' + id + '-title').focus({ preventScroll: true });
    announce(byId.get(id).title);
  }

  function openDetails(id, opener) {
    const activity = byId.get(id);
    if (!activity) return;
    dialogId = id;
    returnFocus = focusDescriptor(opener);
    $('dialog-title').textContent = activity.title;
    $('dialog-goal').textContent = activity.goal;
    $('dialog-category').textContent = categories[activity.category];
    $('dialog-side-label').textContent = sidePreferenceLabel(activity);
    $('dialog-side-label').hidden = !activity.sideContext;
    $('dialog-side-note').hidden = !activity.sideContext;
    $('dialog-readiness').hidden = !activity.readiness;
    $('dialog-steps').innerHTML = activity.steps.map(step => '<li>' + escape(step) + '</li>').join('');
    $('dialog-links').innerHTML = [...activity.links, ...activity.sources.map(key => sources[key])].filter(Boolean)
      .map(link => '<a href="' + escape(link.href) + '" target="_blank" rel="noopener noreferrer">' + escape(link.label) + '</a>').join('');
    renderDialogActions();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  $('close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialogId = null;
    if (location.hash.startsWith('#activity-')) history.replaceState(null, '', '#' + currentView);
    restoreFocus(returnFocus);
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  function showView(view, updateHash = true) {
    currentView = view === 'pinned' ? 'pinned' : 'activities';
    resetGesture();
    $('activities-panel').hidden = currentView !== 'activities';
    $('pinned-panel').hidden = currentView !== 'pinned';
    document.querySelectorAll('.view-button').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.view === currentView)));
    if (updateHash && location.hash !== '#' + currentView) history.pushState(null, '', '#' + currentView);
  }
  function loadRoute() {
    const route = location.hash.slice(1);
    if (dialog.open) dialog.close();
    showView(route === 'favorites' ? 'pinned' : route, false);
    if (byId.has(route)) openDetails(route);
  }

  document.addEventListener('click', event => {
    if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); return; }
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    ensureDay();
    if (button.dataset.view) {
      showView(button.dataset.view);
      if (!button.classList.contains('view-button')) document.querySelector('.view-button[data-view="' + currentView + '"]').focus();
      return;
    }
    const { action, id } = button.dataset;
    if (!byId.has(id)) return;
    if (action === 'details') openDetails(id, button);
    if (action === 'pin') {
      pins = picker.togglePin(pins, id, activities);
      writeStored(keys.pins, pins);
      renderAll();
      announce(pins.includes(id) ? 'נשמר בפעילויות המוצמדות.' : 'הפעילות הוסרה מהמוצמדות.');
    }
    if (action === 'done') {
      done = picker.toggleDone(done, id, activities);
      writeStored(keys.done, done);
      renderAll();
      announce(done.ids.includes(id) ? 'סומן שעשיתם היום.' : 'הסימון בוטל.');
    }
  }, true);
  $('next-activity').addEventListener('click', advance);

  function resetGesture() {
    const previous = gesture;
    gesture = null;
    if (previous) {
      previous.card.classList.remove('is-dragging');
      previous.card.style.transform = '';
      previous.card.style.setProperty('--swipe-opacity', '0');
      if (previous.input === 'pointer' && stage.hasPointerCapture(previous.id)) stage.releasePointerCapture(previous.id);
    }
  }

  function startGesture(target, x, y, input, id) {
    const element = target?.nodeType === 3 ? target.parentElement : target;
    if (!element?.closest || element.closest('button, a, input, select, textarea')) return false;
    const card = element.closest('.deck-card');
    if (!card) return false;
    resetGesture();
    gesture = { input, id, x, y, card, startedAt: Date.now(),
      width: card.getBoundingClientRect().width, dragging: false };
    return true;
  }

  function moveGesture(x, y, event) {
    const dx = x - gesture.x;
    const dy = y - gesture.y;
    if (!gesture.dragging) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.35) { resetGesture(); return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
      gesture.dragging = true;
      gesture.card.classList.remove('card-enter');
      gesture.card.classList.add('is-dragging');
    }
    if (event.cancelable) event.preventDefault();
    gesture.card.style.transform = 'translateX(' + dx + 'px) rotate(' + Math.max(-12, Math.min(12, dx / 22)) + 'deg)';
    gesture.card.style.setProperty('--swipe-opacity', String(Math.min(1, Math.abs(dx) / 110)));
  }

  function finishGesture(x, y, event) {
    const direction = picker.swipeDirection(x - gesture.x, y - gesture.y,
      gesture.width, Date.now() - gesture.startedAt);
    const dragged = gesture.dragging || direction !== 0;
    resetGesture();
    if (dragged) {
      if (event.cancelable) event.preventDefault();
      suppressClickUntil = Date.now() + 400;
    }
    if (direction) advance();
  }

  // Use the native touch stream on phones. Touch events remain tied to the
  // original card even when WebKit cancels or transfers its pointer stream.
  stage.addEventListener('touchstart', event => {
    ignoreMouseUntil = Date.now() + 800;
    if (event.touches.length !== 1) { resetGesture(); return; }
    const touch = event.touches[0];
    startGesture(event.target, touch.clientX, touch.clientY, 'touch', touch.identifier);
  }, { passive: true });
  stage.addEventListener('touchmove', event => {
    if (gesture?.input !== 'touch') return;
    if (event.touches.length !== 1) { resetGesture(); return; }
    const touch = Array.from(event.touches).find(item => item.identifier === gesture.id);
    if (touch) moveGesture(touch.clientX, touch.clientY, event);
  }, { passive: false });
  stage.addEventListener('touchend', event => {
    ignoreMouseUntil = Date.now() + 800;
    if (gesture?.input !== 'touch') return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
    if (touch) finishGesture(touch.clientX, touch.clientY, event);
  }, { passive: false });
  stage.addEventListener('touchcancel', event => {
    if (gesture?.input === 'touch' &&
        Array.from(event.changedTouches).some(touch => touch.identifier === gesture.id)) resetGesture();
  }, { passive: true });

  // Retain mouse/pen dragging and a fallback for browsers without Touch Events.
  stage.addEventListener('pointerdown', event => {
    if ((event.pointerType === 'touch' && supportsTouchEvents) ||
        Date.now() < ignoreMouseUntil || event.isPrimary === false || event.button !== 0) return;
    if (startGesture(event.target, event.clientX, event.clientY, 'pointer', event.pointerId)) {
      stage.setPointerCapture(event.pointerId);
    }
  });
  stage.addEventListener('pointermove', event => {
    if (gesture?.input === 'pointer' && event.pointerId === gesture.id) moveGesture(event.clientX, event.clientY, event);
  });
  stage.addEventListener('pointerup', event => {
    if (gesture?.input === 'pointer' && event.pointerId === gesture.id) finishGesture(event.clientX, event.clientY, event);
  });
  stage.addEventListener('pointercancel', event => {
    if (gesture?.input === 'pointer' && event.pointerId === gesture.id) resetGesture();
  });
  stage.addEventListener('lostpointercapture', event => {
    // A descendant losing its implicit capture bubbles here during a handoff.
    // Only losing this stack's capture for the active pointer cancels the swipe.
    if (event.target === stage && gesture?.input === 'pointer' && event.pointerId === gesture.id) resetGesture();
  });
  stage.addEventListener('keydown', event => {
    if (event.target.closest('button, a, input')) return;
    if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); advance(); }
    if (event.key === 'Enter' && event.target.classList.contains('deck-card')) {
      event.preventDefault();
      openDetails(picker.currentId(deck));
    }
  });
  window.addEventListener('hashchange', loadRoute);
  window.addEventListener('popstate', loadRoute);
  window.addEventListener('focus', ensureDay);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureDay(); });
  window.addEventListener('storage', event => {
    if (event.key === keys.pins || event.key === null) pins = picker.restorePins(readStored(keys.pins), activities);
    if (event.key === keys.deck || event.key === null) deck = picker.restoreDeck(readStored(keys.deck), activities);
    if (event.key === keys.done || event.key === null) done = picker.restoreDone(readStored(keys.done), picker.localDate(), activities);
    renderAll();
  });
  setInterval(ensureDay, 60000);
  writeStored(keys.pins, pins);
  writeStored(keys.deck, deck);
  writeStored(keys.done, done);
  renderAll();
  loadRoute();
})();
