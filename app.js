(function () {
  'use strict';
  const activities = window.AlmaActivities;
  const planner = window.AlmaPlanner;
  const byId = new Map(activities.map(activity => [activity.id, activity]));
  // Keep the original key so existing daily progress is migrated by restorePlan.
  const PLAN_KEY = 'alma-activities-plan-v1';
  const FAVORITES_KEY = 'baby-activities-favorites-v1';
  const categories = { movement: 'תנועה וגוף', language: 'שפה וספרים', music: 'מוזיקה וקצב', sensory: 'חושים וקשר' };
  const sources = {
    who: { label: 'WHO: תנועה ומשחק בכל יום ↗', href: 'https://www.who.int/news-room/detail/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more' },
    tummy: { label: 'AAP: זמן בטן בטוח ↗', href: 'https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/back-to-sleep-tummy-to-play.aspx' },
    tummyReach: { label: 'HSE: זמן בטן והושטת יד עם התפתחות היכולת ↗', href: 'https://www2.hse.ie/babies-children/parenting-advice/caring-for-a-new-baby/tummy-time/' },
    clothPlay: { label: 'אגודת רופאי הילדים הקנדית: משחקי בד בגיל 3–6 חודשים ↗', href: 'https://caringforkids.cps.ca/handouts/pregnancy-and-babies/playtime_with_your_baby' },
    clothTouch: { label: 'NHS: דוגמאות למגע בבד ולמעקב אחריו ↗', href: 'https://www.wchc.nhs.uk/resources/ages-and-stages-asq-activities/' },
    reading: { label: 'AAP: קריאה, שיחה ומשחק בכל יום ↗', href: 'https://www.healthychildren.org/English/ages-stages/baby/Pages/The-Secret-to-a-Smarter-Baby.aspx' }
  };
  const icons = {
    movement: '<path d="M4 21h24M7 18l5-7 6 3 7-2M12 11l3-5M18 14l2 7"/><circle cx="22" cy="7" r="3"/>',
    language: '<path d="M16 8C11 4 5 5 3 6v20c4-2 9-2 13 1 4-3 9-3 13-1V6c-2-1-8-2-13 2Zm0 0v19M7 11l5 1m-5 5 5 1m8-6 5-1m-5 7 5-1"/>',
    music: '<path d="M12 23V7l14-3v16M12 12l14-3"/><ellipse cx="8" cy="24" rx="4" ry="3"/><ellipse cx="22" cy="21" rx="4" ry="3"/>',
    sensory: '<path d="M16 27S3 20 3 11a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 9-13 16-13 16Z"/>',
    talk: '<path d="M6 22 3 28l8-3h10a9 9 0 0 0 0-18H12a9 9 0 0 0-6 15Z"/><path d="M10 15h1m5 0h1m5 0h1"/>'
  };
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  let storageAvailable = true;
  function readStored(key) {
    try {
      const value = localStorage.getItem(key);
      try { return value ? JSON.parse(value) : null; } catch (_) { return null; }
    } catch (_) {
      storageAvailable = false;
      return null;
    }
  }
  function writeStored(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { storageAvailable = false; }
    $('storage-note').hidden = storageAvailable;
  }
  function validFavorites(value) {
    return new Set(Array.isArray(value) ? value.filter(id => byId.has(id)) : []);
  }
  let favorites = validFavorites(readStored(FAVORITES_KEY));
  let plan = planner.restorePlan(readStored(PLAN_KEY), planner.localDate(), activities);
  let currentView = 'today';
  let category = 'all';
  let onlyFavorites = false;
  let dialogId = null;
  let returnFocus = null;
  let toastTimer;
  const dialog = $('activity-dialog');
  const searchIndex = new Map(activities.map(activity => [activity.id, planner.normalizeSearch([
    activity.title, activity.goal, activity.summary, categories[activity.category], ...activity.steps
  ].join(' '))]));

  function announce(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3600);
  }

  function ensureToday() {
    const date = planner.localDate();
    if (plan.date === date) return false;
    plan = planner.restorePlan(readStored(PLAN_KEY), date, activities);
    writeStored(PLAN_KEY, plan);
    renderAll();
    announce('יום חדש — התוכנית להיום מוכנה. המועדפים נשמרו.');
    return true;
  }

  function actionButton(action, activity, label, className, context, attributes = '') {
    return '<button type="button" class="' + className + '" data-action="' + action + '" data-id="' + activity.id +
      '" data-context="' + context + '" ' + attributes + '>' + label + '</button>';
  }

  function favoriteButton(activity, context) {
    const selected = favorites.has(activity.id);
    return actionButton('favorite', activity, '<span aria-hidden="true">' + (selected ? '♥' : '♡') + '</span>',
      'icon-button favorite-button', context, 'aria-pressed="' + selected + '" aria-label="' +
      escape((selected ? 'הסרה מהמועדפים: ' : 'שמירה למועדפים: ') + activity.title) + '"');
  }

  function completeButton(activity, context) {
    const done = plan.completedIds.includes(activity.id);
    return actionButton('complete', activity, '<span class="complete-mark" aria-hidden="true">' + (done ? '✓' : '') +
      '</span><span>' + (done ? 'עשינו היום' : 'סימון שעשינו') + '</span>', 'complete-button', context,
      'aria-pressed="' + done + '" aria-label="' + escape((done ? 'ביטול הסימון: ' : 'סימון שעשינו: ') + activity.title) + '"');
  }

  function addButton(activity, context) {
    if (activity.daily) return '<button type="button" class="add-button" disabled>קבוע בתוכנית ✦</button>';
    const selected = planner.planIds(plan, activities).includes(activity.id);
    return actionButton('select', activity, selected ? 'בתוכנית להיום ✓' : '＋ הוספה להיום', 'add-button', context,
      'aria-pressed="' + selected + '" aria-label="' + escape((selected ? 'הסרה מהתוכנית: ' : 'הוספה לתוכנית: ') + activity.title) + '"');
  }

  function card(activity, context) {
    const isLibrary = context === 'library';
    const done = !isLibrary && plan.completedIds.includes(activity.id);
    const symbol = activity.id === 'activity-11' ? icons.talk : icons[activity.category];
    const kicker = activity.daily ? 'בכל יום' : categories[activity.category];
    const tags = [
      activity.equipmentFree ? '<span class="card-tag">בלי ציוד מיוחד</span>' : '',
      activity.sideContext ? '<span class="card-tag context">העדפת צד · ראו הנחיות</span>' : '',
      activity.readiness ? '<span class="card-tag context">לפי היכולת</span>' : ''
    ].join('');
    let option = '';
    if (context === 'extra') {
      option = actionButton('replace', activity, done ? '↻ הגרילו פעילות נוספת' : '↻ לא עכשיו — הגרילו פעילות אחרת',
        'draw-button', context);
    } else if (context === 'manual') {
      option = actionButton('select', activity, 'הסרה מהתוכנית', '', context, 'aria-label="' + escape('הסרה מהתוכנית: ' + activity.title) + '"');
    }
    return '<article id="' + context + '-' + activity.id + '" class="activity-card category-' + activity.category +
      (done ? ' is-complete' : '') + '" aria-labelledby="' + context + '-' + activity.id + '-title">' +
      '<div class="card-top"><span class="activity-icon" aria-hidden="true"><svg viewBox="0 0 32 32">' + symbol +
      '</svg></span><div class="card-kicker"><strong>' + kicker + '</strong>' +
      (activity.daily ? escape(activity.frequency) : 'רגע של משחק יחד') + '</div>' + favoriteButton(activity, context) + '</div>' +
      '<h3 id="' + context + '-' + activity.id + '-title">' + escape(activity.title) + '</h3>' +
      '<p class="card-description">' + escape(activity.summary) + '</p><div class="card-tags">' + tags + '</div>' +
      '<div class="card-actions">' + actionButton('details', activity, 'איך משחקים? ←', 'details-button', context,
        'aria-label="' + escape('איך משחקים: ' + activity.title) + '" aria-haspopup="dialog"') +
      (isLibrary ? addButton(activity, context) : completeButton(activity, context)) + '</div>' +
      (option ? '<div class="card-option">' + option + '</div>' : '') +
      (!isLibrary ? '<ol class="print-instructions">' + activity.steps.map(step => '<li>' + escape(step) + '</li>').join('') + '</ol>' : '') +
      '</article>';
  }

  function renderToday() {
    const dailyOrder = ['activity-06', 'activity-29', 'activity-12', 'activity-11'];
    $('daily-grid').innerHTML = dailyOrder.map(id => card(byId.get(id), 'daily')).join('');
    $('extras-grid').innerHTML = plan.extraIds.map(id => card(byId.get(id), 'extra')).join('');
    const finished = plan.completedIds.filter(id => !byId.get(id).daily &&
      !plan.extraIds.includes(id) && !plan.manualIds.includes(id));
    $('completed-grid').innerHTML = finished.map(id => card(byId.get(id), 'completed')).join('');
    $('completed-section').hidden = !finished.length;
    $('completed-count').textContent = finished.length;
    $('manual-grid').innerHTML = plan.manualIds.map(id => card(byId.get(id), 'manual')).join('');
    $('manual-section').hidden = !plan.manualIds.length;
    $('extras-empty').hidden = !!plan.extraIds.length;
    $('shuffle-label').textContent = plan.extraIds.some(id => !plan.completedIds.includes(id)) ?
      'הגרילו פעילות אחרת' : 'הגרילו לי פעילות';
    const ids = planner.planIds(plan, activities);
    const done = ids.filter(id => plan.completedIds.includes(id)).length;
    $('plan-count').textContent = ids.length;
    $('progress-label').textContent = done + ' מתוך ' + ids.length + ' פעילויות שסימנתם להיום';
    $('day-progress').max = ids.length;
    $('day-progress').value = done;
    $('today-date').textContent = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  }

  function renderLibrary() {
    document.querySelectorAll('[data-activity-count]').forEach(element => { element.textContent = activities.length; });
    const query = planner.normalizeSearch($('search').value);
    const words = query.split(' ').filter(Boolean);
    const matching = activities.filter(activity =>
      (category === 'all' || activity.category === category) &&
      (!onlyFavorites || favorites.has(activity.id)) &&
      (!$('no-equipment').checked || activity.equipmentFree) &&
      words.every(word => searchIndex.get(activity.id).includes(word)));
    $('library-grid').innerHTML = matching.map(activity => card(activity, 'library')).join('');
    $('library-empty').hidden = !!matching.length;
    $('results').textContent = matching.length + ' פעילויות' + (onlyFavorites ? ' מהמועדפים' : '') +
      (category === 'all' ? '' : ' · ' + categories[category]);
    $('clear-search').hidden = !$('search').value;
    $('favorite-count').textContent = favorites.size;
    $('favorites-filter').setAttribute('aria-pressed', String(onlyFavorites));
    document.querySelectorAll('[data-category]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
    $('empty-title').textContent = onlyFavorites && !favorites.size ? 'עוד לא שמרתם מועדפים' : 'לא מצאנו פעילות מתאימה';
    $('empty-description').textContent = onlyFavorites && !favorites.size ?
      'לחצו על הלב ליד פעילות שתרצו למצוא בקלות בפעם הבאה.' : 'נסו מילה אחרת או הרחיבו את הסינון.';
  }

  function focusDescriptor(element) {
    return element && element.dataset && element.dataset.action ?
      { action: element.dataset.action, id: element.dataset.id, context: element.dataset.context } : null;
  }
  function restoreFocus(descriptor) {
    if (!descriptor) return;
    const target = [...document.querySelectorAll('[data-action]')].find(element =>
      element.dataset.action === descriptor.action && element.dataset.id === descriptor.id &&
      element.dataset.context === descriptor.context);
    if (target) target.focus({ preventScroll: true });
    else if (!dialog.open) document.querySelector('.view-button[data-view="' + currentView + '"]').focus({ preventScroll: true });
  }
  function renderAll() {
    const focused = focusDescriptor(document.activeElement);
    renderToday();
    renderLibrary();
    if (dialog.open) renderDialogActions();
    $('storage-note').hidden = storageAvailable;
    restoreFocus(focused);
  }
  function savePlan() {
    writeStored(PLAN_KEY, plan);
    renderAll();
  }

  function drawActivity() {
    ensureToday();
    const previous = plan.extraIds[0];
    plan = planner.reshuffle(plan, activities);
    savePlan();
    const id = plan.extraIds[0];
    const heading = id ? $('extra-' + id + '-title') : $('extras-title');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    $('random-section').scrollIntoView({ block: 'nearest' });
    announce(!id ? 'כל הרעיונות כבר סומנו או נוספו לתוכנית. אפשר לבחור פעילות מהספרייה.' :
      id === previous ? 'זה הרעיון האחרון שעדיין זמין. אפשר גם לבחור מהספרייה.' :
      'הפעילות שעלתה בהגרלה: ' + byId.get(id).title);
  }

  function renderDialogActions() {
    if (!dialogId) return;
    const activity = byId.get(dialogId);
    const selected = planner.planIds(plan, activities).includes(dialogId);
    $('dialog-actions').innerHTML = (selected ? completeButton(activity, 'dialog') : addButton(activity, 'dialog')) +
      favoriteButton(activity, 'dialog');
  }
  function openDetails(id, opener) {
    const activity = byId.get(id);
    if (!activity) return;
    dialogId = id;
    returnFocus = focusDescriptor(opener);
    $('dialog-title').textContent = activity.title;
    $('dialog-goal').textContent = activity.goal;
    $('dialog-category').textContent = activity.daily ? 'בכל יום · ' + activity.frequency : categories[activity.category];
    $('dialog-daily-note').hidden = !activity.daily;
    $('dialog-daily-note').innerHTML = activity.daily ?
      '<strong>למה זה נשאר בכל יום?</strong>' + escape(activity.dailyNote) : '';
    $('dialog-side-note').hidden = !activity.sideContext;
    $('dialog-readiness').hidden = !activity.readiness;
    $('dialog-steps').innerHTML = activity.steps.map(step => '<li>' + escape(step) + '</li>').join('');
    $('dialog-links').innerHTML = [...activity.links, ...activity.sources.map(key => sources[key])].map(link =>
      '<a href="' + escape(link.href) + '" target="_blank" rel="noopener noreferrer">' + escape(link.label) + '</a>').join('');
    renderDialogActions();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    history.replaceState(null, '', '#' + id);
  }
  dialog.addEventListener('close', () => {
    dialogId = null;
    if (location.hash.startsWith('#activity-')) history.replaceState(null, '', '#' + currentView);
    if (returnFocus) restoreFocus(returnFocus);
    else document.querySelector('.view-button[data-view="' + currentView + '"]').focus({ preventScroll: true });
  });
  $('close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rectangle = dialog.getBoundingClientRect();
    if (event.clientX < rectangle.left || event.clientX > rectangle.right ||
        event.clientY < rectangle.top || event.clientY > rectangle.bottom) dialog.close();
  });

  function showView(view, updateHash = true) {
    if (!['today', 'library', 'guide'].includes(view)) view = 'today';
    currentView = view;
    ['today', 'library', 'guide'].forEach(name => { $(name + '-panel').hidden = view !== name; });
    document.querySelectorAll('.view-button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    if (updateHash) history.replaceState(null, '', '#' + view);
  }
  function openGuide(id) {
    const section = $(id === 'sources' ? id : 'guide-' + id);
    if (!section) return;
    section.open = true;
    section.scrollIntoView({ block: 'start' });
    section.querySelector('summary').focus({ preventScroll: true });
  }
  function loadRoute() {
    const route = location.hash.slice(1);
    if (byId.has(route)) {
      showView('library', false);
      openDetails(route);
      return;
    }
    if (dialog.open) dialog.close();
    const oldCategories = { 'back-play': 'movement', 'position-play': 'movement', 'general-motor': 'movement',
      'general-language': 'language', music: 'music', 'general-sensory': 'sensory' };
    if (oldCategories[route] || route === 'favorites' || route === 'all') {
      category = oldCategories[route] || 'all';
      onlyFavorites = route === 'favorites';
      renderLibrary();
      showView('library', false);
    } else if (['sources', 'intro', 'handling', 'baby-signs', 'milestones', 'routine', 'daily-plan'].includes(route)) {
      showView('guide', false);
      openGuide(route);
    } else showView(route || 'today', false);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const changedDay = ensureToday();
    if (button.dataset.view) {
      showView(button.dataset.view);
      if (button.dataset.guide) openGuide(button.dataset.guide);
      else {
        document.querySelector('.view-nav').scrollIntoView({ block: 'start' });
        if (!button.classList.contains('view-button')) {
          const heading = $(currentView + '-panel').querySelector('h2');
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (button.dataset.category) {
      category = button.dataset.category;
      renderLibrary();
      return;
    }
    const { action, id } = button.dataset;
    if (!action || !byId.has(id)) return;
    if (action === 'details') { openDetails(id, button); return; }
    if (action === 'favorite') {
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      writeStored(FAVORITES_KEY, [...favorites]);
      renderAll();
      return;
    }
    // A stale optional card from yesterday must not alter the newly generated day.
    if (changedDay && ['complete', 'replace'].includes(action) && !planner.planIds(plan, activities).includes(id)) return;
    if (action === 'complete') {
      plan = planner.toggleComplete(plan, id, activities);
      savePlan();
      announce(plan.completedIds.includes(id) ? 'סומן שעשיתם היום: ' + byId.get(id).title : 'הסימון בוטל.');
    } else if (action === 'select') {
      const wasSelected = planner.planIds(plan, activities).includes(id);
      plan = planner.toggleSelected(plan, id, activities);
      savePlan();
      announce(wasSelected ? 'הפעילות הוסרה מהתוכנית להיום.' : 'הפעילות נוספה לתוכנית להיום.');
    } else if (action === 'replace') {
      if (plan.extraIds.includes(id)) drawActivity();
    }
  });
  $('shuffle').addEventListener('click', drawActivity);
  $('search').addEventListener('input', renderLibrary);
  $('no-equipment').addEventListener('change', renderLibrary);
  $('clear-search').addEventListener('click', () => { $('search').value = ''; renderLibrary(); $('search').focus(); });
  $('favorites-filter').addEventListener('click', () => { onlyFavorites = !onlyFavorites; renderLibrary(); });
  $('reset-filters').addEventListener('click', () => {
    category = 'all'; onlyFavorites = false; $('search').value = ''; $('no-equipment').checked = false;
    renderLibrary(); $('search').focus();
  });
  $('print-plan').addEventListener('click', () => { ensureToday(); window.print(); });
  window.addEventListener('hashchange', loadRoute);
  window.addEventListener('focus', ensureToday);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureToday(); });
  window.addEventListener('storage', event => {
    if (event.key === PLAN_KEY || event.key === null) plan = planner.restorePlan(readStored(PLAN_KEY), planner.localDate(), activities);
    if (event.key === FAVORITES_KEY || event.key === null) favorites = validFavorites(readStored(FAVORITES_KEY));
    renderAll();
  });
  setInterval(ensureToday, 60000);
  writeStored(PLAN_KEY, plan);
  renderAll();
  loadRoute();
})();
