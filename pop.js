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

  // ===== 2. کلیدیں اور شناخت =====
  const POLICY_VERSION_KEY = 'fh_policy_consent_2026_12_v2';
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

  function hasAcceptedPolicies() {
    try {
      return localStorage.getItem(POLICY_VERSION_KEY) === 'accepted';
    } catch (_) {
      return false;
    }
  }

  function initUnifiedFlow() {
    const consentBackdrop = document.getElementById('fhUnifiedBackdrop');
    const modalScrollEl = document.getElementById('fhUnifiedModalScroll');
    const scrollHintBtn = document.getElementById('fhModalScrollHint');
    const termsCheckbox = document.getElementById('fhTermsCheckbox');
    const privacyCheckbox = document.getElementById('fhPrivacyCheckbox');
    const acceptBtn = document.getElementById('fhConsentAcceptBtn');
    const declineBtn = document.getElementById('fhConsentDeclineBtn');
    const noteEl = document.getElementById('fhConsentNote');

    let deferredPrompt = null;
    let popupTimer = null;
    const installBtn = document.getElementById('installAppBtn');
    const installWrap = document.getElementById('fh-pwa-install-wrap');
    const popupEl = document.getElementById('fh-pwa-popup');
    const popupInstallBtn = document.getElementById('fh-pwa-popup-install-btn');
    const popupCloseBtn = document.getElementById('fh-pwa-popup-close');

    function updateScrollHint() {
      if (!modalScrollEl || !scrollHintBtn) return;
      const remaining = modalScrollEl.scrollHeight - modalScrollEl.clientHeight - modalScrollEl.scrollTop;
      const hasOverflow = modalScrollEl.scrollHeight > modalScrollEl.clientHeight + 16;
      const atBottom = remaining <= 24;

      modalScrollEl.classList.toggle('is-at-bottom', !hasOverflow || atBottom);
      scrollHintBtn.classList.toggle('is-visible', hasOverflow && !atBottom);
    }

    function syncBodyScrollLock() {
      const consentOpen = consentBackdrop && consentBackdrop.classList.contains('is-open');
      document.documentElement.style.overflow = consentOpen ? 'hidden' : '';
      document.body.style.overflow = consentOpen ? 'hidden' : '';
    }

    function openConsentModal() {
      if (!consentBackdrop) return;
      consentBackdrop.hidden = false;
      consentBackdrop.classList.add('is-open');
      syncBodyScrollLock();
      requestAnimationFrame(() => {
        updateScrollHint();
        setTimeout(updateScrollHint, 120);
      });
    }

    function closeConsentModal() {
      if (!consentBackdrop) return;
      consentBackdrop.classList.remove('is-open');
      consentBackdrop.hidden = true;
      if (scrollHintBtn) scrollHintBtn.classList.remove('is-visible');
      syncBodyScrollLock();
    }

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

    function showInstallPopup() {
      if (!popupEl || !deferredPrompt || isRunningStandalone() || !hasAcceptedPolicies()) return;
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

      if (hasAcceptedPolicies()) {
        showInstallPopup();
      }
    }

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

    if (modalScrollEl) {
      modalScrollEl.addEventListener('scroll', updateScrollHint, { passive: true });
    }
    window.addEventListener('resize', updateScrollHint, { passive: true });

    if (scrollHintBtn && modalScrollEl) {
      scrollHintBtn.addEventListener('click', () => {
        modalScrollEl.scrollBy({
          top: Math.max(220, Math.round(modalScrollEl.clientHeight * 0.72)),
          behavior: 'smooth'
        });
      });
    }

    if (consentBackdrop && termsCheckbox && privacyCheckbox && acceptBtn && declineBtn) {
      function syncConsentButton() {
        const bothChecked = termsCheckbox.checked && privacyCheckbox.checked;
        acceptBtn.disabled = !bothChecked;
        if (bothChecked && noteEl) noteEl.textContent = '';
      }

      termsCheckbox.addEventListener('change', syncConsentButton);
      privacyCheckbox.addEventListener('change', syncConsentButton);

      acceptBtn.addEventListener('click', () => {
        if (!termsCheckbox.checked || !privacyCheckbox.checked) {
          if (noteEl) {
            noteEl.textContent = 'آگے بڑھنے کے لیے شرائط و ضوابط اور پرائیویسی پالیسی دونوں کو چیک کرنا ضروری ہے۔';
          }
          return;
        }
        try {
          localStorage.setItem(POLICY_VERSION_KEY, 'accepted');
        } catch (_) {}
        closeConsentModal();
        showInstallUI();
      });

      declineBtn.addEventListener('click', () => {
        if (noteEl) {
          noteEl.textContent = 'ویب گاہ اور ایپ کے استعمال کے لیے دونوں دستاویزات سے اتفاق ضروری ہے۔';
        }
      });

      if (hasAcceptedPolicies()) {
        closeConsentModal();
      } else {
        openConsentModal();
      }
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
        } else if (triggerBtn) {
          triggerBtn.disabled = false;
        }
      } catch (_) {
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

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;

      if (isMarkedInstalled() && !isRunningStandalone()) {
        try {
          sessionStorage.removeItem('fh_pwa_popup_shown');
        } catch (_) {}
        notifyUninstallOrRePrompt();
      }

      showInstallUI();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      hideInstallUI();
      notifyInstallToFirebase();
    });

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

    getDeviceId();
    if (isRunningStandalone()) {
      hideInstallUI();
      notifyInstallToFirebase();
    } else if (isMarkedInstalled() && !deferredPrompt) {
      hideInstallUI();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUnifiedFlow, { once: true });
  } else {
    initUnifiedFlow();
  }
})();
