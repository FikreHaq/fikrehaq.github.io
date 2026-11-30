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
    let id = null;
    try {
      id = localStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 10);
        localStorage.setItem(DEVICE_ID_KEY, id);
      }
    } catch (_) {
      id = 'dev_fallback_' + Math.random().toString(36).substring(2, 10);
    }
    return id;
  }

  function isRunningStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function setInstalledState(installed) {
    try {
      if (installed) {
        localStorage.setItem(INSTALLED_FLAG_KEY, '1');
      } else {
        localStorage.removeItem(INSTALLED_FLAG_KEY);
      }
    } catch (_) {}
  }

  function isMarkedInstalled() {
    try {
      return localStorage.getItem(INSTALLED_FLAG_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  // ===== 3. UI عناصر =====
  let deferredPrompt = null;
  let popupTimer = null;

  const installBtn = document.getElementById('installAppBtn');
  const installWrap = document.getElementById('fh-pwa-install-wrap');
  const popupEl = document.getElementById('fh-pwa-popup');
  const popupInstallBtn = document.getElementById('fh-pwa-popup-install-btn');
  const popupCloseBtn = document.getElementById('fh-pwa-popup-close');

  function hideInstallUI() {
    if (installBtn) installBtn.style.display = 'none';
    if (installWrap) installWrap.style.display = 'none';
    if (popupTimer) {
      clearTimeout(popupTimer);
      popupTimer = null;
    }
    if (popupEl) {
      popupEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!popupEl.classList.contains('is-visible')) {
          popupEl.style.display = 'none';
        }
      }, 300);
    }
  }

  function showFiveSecondPopup() {
    if (!popupEl || !deferredPrompt || isRunningStandalone()) return;
    if (sessionStorage.getItem('fh_pwa_popup_shown') === '1') return;

    sessionStorage.setItem('fh_pwa_popup_shown', '1');
    popupEl.style.display = 'flex';
    requestAnimationFrame(() => {
      popupEl.classList.add('is-visible');
    });

    if (popupTimer) clearTimeout(popupTimer);
    popupTimer = setTimeout(() => {
      if (popupEl) {
        popupEl.classList.remove('is-visible');
        setTimeout(() => {
          if (!popupEl.classList.contains('is-visible')) {
            popupEl.style.display = 'none';
          }
        }, 350);
      }
    }, 9000);
  }

  function showInstallUI() {
    if (isRunningStandalone() || !deferredPrompt) return;

    if (installWrap) installWrap.style.display = 'block';
    if (installBtn) {
      installBtn.style.display = 'inline-flex';
      installBtn.disabled = false;
    }
    if (popupInstallBtn) {
      popupInstallBtn.disabled = false;
    }

    showFiveSecondPopup();
  }

  // ===== 4. فائر بیس کو انسٹال یا ان انسٹال/غیر فعال ہونے کی اطلاع =====
  function notifyInstallToFirebase() {
    setInstalledState(true);
    const deviceId = getDeviceId();
    window.dispatchEvent(new CustomEvent('fh-pwa-installed', {
      detail: { deviceId, isStandalone: isRunningStandalone() }
    }));
  }

  function notifyUninstallOrRePrompt() {
    setInstalledState(false);
    const deviceId = getDeviceId();
    window.dispatchEvent(new CustomEvent('fh-pwa-uninstalled', {
      detail: { deviceId }
    }));
  }

  if (popupCloseBtn) {
    popupCloseBtn.addEventListener('click', () => {
      if (popupTimer) {
        clearTimeout(popupTimer);
        popupTimer = null;
      }
      if (popupEl) {
        popupEl.classList.remove('is-visible');
        setTimeout(() => {
          if (!popupEl.classList.contains('is-visible')) {
            popupEl.style.display = 'none';
          }
        }, 300);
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
        hideInstallUI();
        notifyInstallToFirebase();
      } else {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    } catch (err) {
      if (triggerBtn) triggerBtn.disabled = false;
    }
    deferredPrompt = null;
  }

  if (installBtn) {
    installBtn.addEventListener('click', () => triggerInstallFlow(installBtn));
  }

  if (popupInstallBtn) {
    popupInstallBtn.addEventListener('click', () => triggerInstallFlow(popupInstallBtn));
  }

  // جب براؤزر یہ بتائے کہ ایپ انسٹال نہیں ہے (نیا صارف یا جس نے ڈیلیٹ کر دی)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;

    // اگر پہلے انسٹال کا فلیگ لگا تھا مگر اب براؤزر دوبارہ انسٹال پرامپٹ دے رہا ہے، تو مطلب صارف نے ایپ ہٹا/ان انسٹال کر دی ہے
    if (isMarkedInstalled() && !isRunningStandalone()) {
      try {
        sessionStorage.removeItem('fh_pwa_popup_shown');
      } catch (_) {}
      notifyUninstallOrRePrompt();
    }

    showInstallUI();
  });

  // جب صارف ایپ کامیابی سے انسٹال کر لے
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    hideInstallUI();
    notifyInstallToFirebase();
  });

  // جب ڈسپلے موڈ تبدیل ہو یا ایپ موڈ میں کھلے
  const standaloneMedia = window.matchMedia('(display-mode: standalone)');
  const handleDisplayModeChange = () => {
    if (isRunningStandalone()) {
      deferredPrompt = null;
      hideInstallUI();
      notifyInstallToFirebase();
    } else if (deferredPrompt) {
      showInstallUI();
    }
  };

  if (standaloneMedia.addEventListener) {
    standaloneMedia.addEventListener('change', handleDisplayModeChange);
  } else if (standaloneMedia.addListener) {
    standaloneMedia.addListener(handleDisplayModeChange);
  }

  // صفحہ لوڈ یا فوکس پر اسٹیٹس کی تصدیق
  window.addEventListener('load', () => {
    getDeviceId();
    if (isRunningStandalone()) {
      hideInstallUI();
      notifyInstallToFirebase();
    } else if (isMarkedInstalled() && !deferredPrompt) {
      hideInstallUI();
    }
  });

  window.addEventListener('focus', () => {
    if (isRunningStandalone()) {
      hideInstallUI();
      notifyInstallToFirebase();
    } else if (deferredPrompt) {
      showInstallUI();
    }
  });
})();
