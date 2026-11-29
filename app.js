(function () {
  const STORAGE_INSTALLED_KEY = "fh_pwa_installed_v1";
  const STORAGE_DEVICE_ID_KEY = "fh_pwa_device_id_v1";
  const POPUP_DISMISSED_SESSION_KEY = "fh_pwa_popup_dismissed_v1";
  const POPUP_DURATION_MS = 5000;

  let deferredPrompt = null;
  let popupTimerId = null;

  function isStandaloneMode() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.navigator.standalone === true
    );
  }

  function hasInstalledFlag() {
    try {
      return isStandaloneMode() || localStorage.getItem(STORAGE_INSTALLED_KEY) === "1";
    } catch (_) {
      return isStandaloneMode();
    }
  }

  function markInstalledLocally() {
    try {
      localStorage.setItem(STORAGE_INSTALLED_KEY, "1");
    } catch (_) {}
  }

  function getOrCreateDeviceId() {
    try {
      let id = localStorage.getItem(STORAGE_DEVICE_ID_KEY);
      if (!id) {
        id = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(STORAGE_DEVICE_ID_KEY, id);
      }
      return id;
    } catch (_) {
      return "dev_fallback_" + Math.random().toString(36).slice(2, 10);
    }
  }

  function notifyInstallTracked() {
    window.dispatchEvent(
      new CustomEvent("fh:pwa-install-recorded", {
        detail: { deviceId: getOrCreateDeviceId(), timestamp: Date.now() }
      })
    );
  }

  function notifyAppHeartbeat() {
    if (!isStandaloneMode()) return;
    markInstalledLocally();
    window.dispatchEvent(
      new CustomEvent("fh:pwa-heartbeat", {
        detail: { deviceId: getOrCreateDeviceId(), timestamp: Date.now() }
      })
    );
  }

  function hideInstallUI() {
    const bottomBtn = document.getElementById("installAppBtn");
    const bottomWrap = document.getElementById("fhInstallBottomWrap");
    const popupEl = document.getElementById("fhInstallPopup");

    if (bottomBtn) bottomBtn.style.display = "none";
    if (bottomWrap) bottomWrap.style.display = "none";
    if (popupEl) {
      popupEl.classList.remove("is-visible");
      popupEl.setAttribute("aria-hidden", "true");
    }
    if (popupTimerId) {
      clearTimeout(popupTimerId);
      popupTimerId = null;
    }
  }

  function showBottomInstallUI() {
    if (hasInstalledFlag()) {
      hideInstallUI();
      return;
    }
    const bottomBtn = document.getElementById("installAppBtn");
    const bottomWrap = document.getElementById("fhInstallBottomWrap");
    if (bottomWrap) bottomWrap.style.display = "block";
    if (bottomBtn) bottomBtn.style.display = "inline-flex";
  }

  function ensureBottomAndStatsUI() {
    const installBtn = document.getElementById("installAppBtn");
    let bottomWrap = document.getElementById("fhInstallBottomWrap");

    if (!bottomWrap) {
      bottomWrap = document.createElement("div");
      bottomWrap.id = "fhInstallBottomWrap";
      bottomWrap.className = "fh-install-bottom-wrap";
      bottomWrap.style.display = "none";

      if (installBtn) {
        const oldCenter = installBtn.closest("center");
        bottomWrap.appendChild(installBtn);
        if (oldCenter && oldCenter.children.length === 0) {
          oldCenter.remove();
        }
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = "installAppBtn";
        btn.className = "btn-3d fh-install-btn";
        btn.innerHTML = 'ایپ انسٹال کریں <i class="fas fa-download" aria-hidden="true"></i>';
        bottomWrap.appendChild(btn);
      }

      const footerEl =
        document.getElementById("fhpage-custom-footer") || document.querySelector("footer");
      if (footerEl && footerEl.parentNode) {
        footerEl.parentNode.insertBefore(bottomWrap, footerEl);
      } else {
        document.body.appendChild(bottomWrap);
      }
    }

    let statsSection = document.getElementById("fhPwaStatsSection");
    if (!statsSection) {
      statsSection = document.createElement("section");
      statsSection.id = "fhPwaStatsSection";
      statsSection.className = "fh-pwa-stats-section";
      statsSection.setAttribute("aria-label", "ایپ انسٹالیشن اور فعال صارفین کی شماریات");

      statsSection.innerHTML = `
        <div class="fh-pwa-stats-grid">
          <div class="fh-pwa-stat-card">
            <div class="fh-pwa-stat-icon" aria-hidden="true">
              <i class="fas fa-cloud-arrow-down"></i>
            </div>
            <div class="fh-pwa-stat-content">
              <span class="fh-pwa-stat-title">کل مرتبہ ایپ انسٹال کی گئی</span>
              <span class="fh-pwa-stat-sub">کامیاب تنصیبات کا مجموعی ریکارڈ</span>
            </div>
            <strong class="fh-pwa-stat-num" id="fh-pwa-installs-count">0</strong>
          </div>

          <div class="fh-pwa-stat-card fh-pwa-stat-active">
            <div class="fh-pwa-stat-icon" aria-hidden="true">
              <i class="fas fa-mobile-screen-button"></i>
            </div>
            <div class="fh-pwa-stat-content">
              <span class="fh-pwa-stat-title">ایپ کے فعال صارفین</span>
              <span class="fh-pwa-stat-sub">موجودہ فعال آلات (حذف نہ کی گئی ایپ)</span>
            </div>
            <strong class="fh-pwa-stat-num" id="fh-pwa-active-count">0</strong>
          </div>
        </div>
      `;

      bottomWrap.insertAdjacentElement("afterend", statsSection);
    }
  }

  function ensurePopupUI(onInstallClick) {
    let popupEl = document.getElementById("fhInstallPopup");
    if (popupEl) return popupEl;

    popupEl = document.createElement("div");
    popupEl.id = "fhInstallPopup";
    popupEl.className = "fh-install-popup";
    popupEl.setAttribute("role", "dialog");
    popupEl.setAttribute("aria-live", "polite");
    popupEl.setAttribute("aria-hidden", "true");
    popupEl.setAttribute("dir", "rtl");

    popupEl.innerHTML = `
      <div class="fh-install-popup-card">
        <button type="button" class="fh-install-popup-close" id="fhCloseInstallPopup" aria-label="پاپ اپ بند کریں">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
        <div class="fh-install-popup-body">
          <img src="https://fikrehaq.github.io/icon-512.png" alt="فکرِ حق لوگو" class="fh-install-popup-logo">
          <div class="fh-install-popup-text">
            <h4 class="fh-install-popup-title">فکرِ حق ایپ انسٹال کریں</h4>
            <p class="fh-install-popup-desc">تیز رسائی اور بہتر تجربے کے لیے ایپ اپنے آلے پر محفوظ کریں۔</p>
          </div>
        </div>
        <div class="fh-install-popup-actions">
          <button type="button" class="btn-3d small fh-popup-install-btn" id="fhPopupInstallBtn">
            ابھی انسٹال کریں <i class="fas fa-download" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(popupEl);

    const closeBtn = document.getElementById("fhCloseInstallPopup");
    const popupInstallBtn = document.getElementById("fhPopupInstallBtn");

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        try {
          sessionStorage.setItem(POPUP_DISMISSED_SESSION_KEY, "1");
        } catch (_) {}
        popupEl.classList.remove("is-visible");
        popupEl.setAttribute("aria-hidden", "true");
        if (popupTimerId) {
          clearTimeout(popupTimerId);
          popupTimerId = null;
        }
      });
    }

    if (popupInstallBtn) {
      popupInstallBtn.addEventListener("click", onInstallClick);
    }

    return popupEl;
  }

  function showTimedInstallPopup(onInstallClick) {
    if (hasInstalledFlag()) return;
    try {
      if (sessionStorage.getItem(POPUP_DISMISSED_SESSION_KEY) === "1") return;
    } catch (_) {}

    const popupEl = ensurePopupUI(onInstallClick);
    popupEl.classList.add("is-visible");
    popupEl.setAttribute("aria-hidden", "false");

    if (popupTimerId) clearTimeout(popupTimerId);
    popupTimerId = setTimeout(() => {
      popupEl.classList.remove("is-visible");
      popupEl.setAttribute("aria-hidden", "true");
      popupTimerId = null;
    }, POPUP_DURATION_MS);
  }

  // ===== 1. Service Worker Register =====
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((registration) => {
          console.log("SW registered:", registration);
        })
        .catch((error) => {
          console.log("SW registration failed:", error);
        });
    });
  }

  // ===== 2. PWA Install Flow, Popup & Heartbeat =====
  document.addEventListener("DOMContentLoaded", () => {
    ensureBottomAndStatsUI();

    const bottomBtn = document.getElementById("installAppBtn");

    async function handleInstallAction() {
      if (!deferredPrompt) return;

      if (bottomBtn) bottomBtn.disabled = true;
      const popupInstallBtn = document.getElementById("fhPopupInstallBtn");
      if (popupInstallBtn) popupInstallBtn.disabled = true;

      deferredPrompt.prompt();

      try {
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          markInstalledLocally();
          notifyInstallTracked();
          notifyAppHeartbeat();
          hideInstallUI();
        } else {
          if (bottomBtn) bottomBtn.disabled = false;
          if (popupInstallBtn) popupInstallBtn.disabled = false;
        }
      } catch (_) {
        if (bottomBtn) bottomBtn.disabled = false;
        if (popupInstallBtn) popupInstallBtn.disabled = false;
      }

      deferredPrompt = null;
    }

    if (bottomBtn) {
      bottomBtn.addEventListener("click", handleInstallAction);
    }

    if (isStandaloneMode()) {
      markInstalledLocally();
      hideInstallUI();
      notifyAppHeartbeat();
      setInterval(notifyAppHeartbeat, 5 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          notifyAppHeartbeat();
        }
      });
      return;
    }

    if (hasInstalledFlag()) {
      hideInstallUI();
      return;
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      if (hasInstalledFlag()) {
        hideInstallUI();
        return;
      }
      e.preventDefault();
      deferredPrompt = e;
      showBottomInstallUI();
      showTimedInstallPopup(handleInstallAction);
    });

    window.addEventListener("appinstalled", () => {
      markInstalledLocally();
      notifyInstallTracked();
      notifyAppHeartbeat();
      hideInstallUI();
      deferredPrompt = null;
    });
  });
})();
