(function () {
  // ===== 1. سروس ورکر رجسٹریشن =====
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((registration) => {
          console.log('SW registered:', registration);
        })
        .catch((error) => {
          console.log('SW registration failed:', error);
        });
    });
  }

  // ===== 2. ڈیوائس کی منفرد شناخت اور انسٹال اسٹیٹس =====
  const DEVICE_ID_KEY = 'fh_pwa_device_uuid_v1';
  const INSTALLED_FLAG_KEY = 'fh_pwa_installed_v1';

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 10);
      try {
        localStorage.setItem(DEVICE_ID_KEY, id);
      } catch (_) {}
    }
    return id;
  }

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    try {
      localStorage.setItem(INSTALLED_FLAG_KEY, '1');
    } catch (_) {}
  }

  // ایپ انسٹال ہونے کی اطلاع counter.js کو بھیجنے کا فنکشن
  function notifyInstallToFirebase() {
    try {
      localStorage.setItem(INSTALLED_FLAG_KEY, '1');
    } catch (_) {}
    const deviceId = getDeviceId();
    window.dispatchEvent(new CustomEvent('fh-pwa-installed', {
      detail: { deviceId, isStandalone }
    }));
  }

  // اگر ایپ اسٹینڈ الون موڈ میں کھلی ہے تو حاضری اور انسٹال کی تصدیق کریں
  if (isStandalone) {
    window.addEventListener('load', () => {
      notifyInstallToFirebase();
    });
  }

  // ===== 3. مستقل بٹن اور 5 سیکنڈ پاپ اپ کنٹرول =====
  let deferredPrompt = null;
  let popupTimer = null;

  const installBtn = document.getElementById('installAppBtn');
  const installWrap = document.getElementById('fh-pwa-install-wrap');
  const popupEl = document.getElementById('fh-pwa-popup');
  const popupInstallBtn = document.getElementById('fh-pwa-popup-install-btn');
  const popupCloseBtn = document.getElementById('fh-pwa-popup-close');

  function hideInstallPrompts() {
    if (installBtn) installBtn.style.display = 'none';
    if (installWrap) installWrap.style.display = 'none';
    if (popupEl) {
      popupEl.classList.remove('is-visible');
      setTimeout(() => { popupEl.style.display = 'none'; }, 300);
    }
    if (popupTimer) clearTimeout(popupTimer);
  }

  // اگر ایپ پہلے سے انسٹال ہو چکی ہے یا ایپ موڈ میں کھلی ہے تو انسٹال بٹن چھپا دیں
  if (isStandalone || localStorage.getItem(INSTALLED_FLAG_KEY) === '1') {
    hideInstallPrompts();
    return;
  }

  function showFiveSecondPopup() {
    if (!popupEl || sessionStorage.getItem('fh_pwa_popup_shown') === '1') return;
    sessionStorage.setItem('fh_pwa_popup_shown', '1');

    popupEl.style.display = 'flex';
    requestAnimationFrame(() => {
      popupEl.classList.add('is-visible');
    });

    popupTimer = setTimeout(() => {
      if (popupEl) {
        popupEl.classList.remove('is-visible');
        setTimeout(() => { popupEl.style.display = 'none'; }, 350);
      }
    }, 5000);
  }

  if (popupCloseBtn) {
    popupCloseBtn.addEventListener('click', () => {
      if (popupTimer) clearTimeout(popupTimer);
      if (popupEl) {
        popupEl.classList.remove('is-visible');
        setTimeout(() => { popupEl.style.display = 'none'; }, 300);
      }
    });
  }

  async function triggerInstallFlow(triggerBtn) {
    if (!deferredPrompt) return;
    if (triggerBtn) triggerBtn.disabled = true;

    deferredPrompt.prompt();
    try {
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        hideInstallPrompts();
        notifyInstallToFirebase();
      } else {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    } catch (err) {
      if (triggerBtn) triggerBtn.disabled = false;
    }
    deferredPrompt = null;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;

    if (installWrap) installWrap.style.display = 'block';
    if (installBtn) installBtn.style.display = 'inline-flex';

    // صفحہ کھلنے کے فوراً بعد 5 سیکنڈ کا پاپ اپ دکھائیں
    showFiveSecondPopup();
  });

  if (installBtn) {
    installBtn.addEventListener('click', () => triggerInstallFlow(installBtn));
  }

  if (popupInstallBtn) {
    popupInstallBtn.addEventListener('click', () => triggerInstallFlow(popupInstallBtn));
  }

  window.addEventListener('appinstalled', () => {
    hideInstallPrompts();
    notifyInstallToFirebase();
    deferredPrompt = null;
  });
})();
