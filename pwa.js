(function () {
  'use strict';
  const button = document.getElementById('install-app');
  const dialog = document.getElementById('install-dialog');
  const status = document.getElementById('offline-status');
  const standalone = window.matchMedia('(display-mode: standalone)');
  let installPrompt = null;
  let offlineReady = false;

  function updateInstallButton() {
    button.hidden = standalone.matches || navigator.standalone === true;
  }
  function updateStatus() {
    status.hidden = !offlineReady;
    status.textContent = navigator.onLine ? 'זמין גם בלי אינטרנט' : 'ללא חיבור · הפעילויות זמינות';
  }
  updateInstallButton();
  standalone.addEventListener('change', updateInstallButton);
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    button.hidden = true;
    if (dialog.open) dialog.close();
  });
  button.addEventListener('click', async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome === 'accepted') button.hidden = true;
        return;
      } catch (_) { /* Show manual installation instructions if the prompt is unavailable. */ }
    }
    dialog.showModal();
  });
  document.getElementById('close-install').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (!button.hidden) button.focus({ preventScroll: true }); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  // Keep npm's live development server free of offline caches.
  const localDevelopment = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !localDevelopment) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => { offlineReady = true; updateStatus(); })
      .catch(() => { /* The online site remains usable when offline storage is unavailable. */ });
  }
})();
