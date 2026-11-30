import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getDatabase,
  ref,
  runTransaction,
  onValue,
  set,
  remove,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

(function () {
  // ===== 1. سروس ورکر رجسٹریشن =====
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => {
        console.log("SW registration failed:", err);
      });
    });
  }

  // ===== 2. فائر بیس کنکشن =====
  const firebaseConfig = {
    apiKey: "AIzaSyC8BPwK7PGa9hk0o6isRMfxl-n6cnGop2s",
    authDomain: "fhpage-cda87.firebaseapp.com",
    databaseURL: "https://fhpage-cda87-default-rtdb.firebaseio.com",
    projectId: "fhpage-cda87",
    storageBucket: "fhpage-cda87.firebasestorage.app",
    messagingSenderId: "536731659210",
    appId: "1:536731659210:web:6649e9fa7c568f0931bd33",
    measurementId: "G-B40934Z090"
  };

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const db = getDatabase(app);

  // ===== 3. مستقل آلہ شناخت (Device ID) =====
  function getDeviceId() {
    const key = "fh_pwa_device_id_v1";
    let id = null;
    try {
      id = localStorage.getItem(key);
      if (!id) {
        id = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 10);
        localStorage.setItem(key, id);
      }
    } catch (_) {
      id = "dev_temp_" + Math.random().toString(36).substring(2, 10);
    }
    return id;
  }

  const deviceId = getDeviceId();
  const INSTALL_COUNTED_KEY = "fh_pwa_install_recorded_v1";
  const ACTIVE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 دن تک ایپ استعمال کرنے والے فعال صارفین

  let latestInstallsCount = 0;
  let latestActiveCount = 0;

  // انسٹالیشن شمار کرنے کا محفوظ فنکشن (ڈپلیکیٹ گنتی سے بچاؤ کے ساتھ)
  async function ensureInstallRecorded() {
    let alreadyCountedLocally = false;
    try {
      alreadyCountedLocally = localStorage.getItem(INSTALL_COUNTED_KEY) === "1";
    } catch (_) {}

    if (alreadyCountedLocally) return;

    const totalInstallsRef = ref(db, "app_installs/total");
    try {
      await runTransaction(totalInstallsRef, (curr) => {
        return typeof curr === "number" && !Number.isNaN(curr) ? curr + 1 : 1;
      });
      try {
        localStorage.setItem(INSTALL_COUNTED_KEY, "1");
      } catch (_) {}
    } catch (err) {
      console.error("Install counter error:", err);
    }
  }

  // اس بات کی یقین دہانی کہ انسٹال کردہ صارفین ہمیشہ فعال صارفین کے برابر یا زیادہ ہوں
  async function syncInstallsAtLeastActive(activeTotal) {
    if (typeof activeTotal !== "number" || activeTotal <= 0) return;

    const totalInstallsRef = ref(db, "app_installs/total");
    try {
      const snap = await get(totalInstallsRef);
      const currentInstalls = snap.exists() && typeof snap.val() === "number" ? snap.val() : 0;

      if (currentInstalls < activeTotal) {
        await runTransaction(totalInstallsRef, (curr) => {
          const safeCurr = typeof curr === "number" && !Number.isNaN(curr) ? curr : 0;
          return safeCurr < activeTotal ? activeTotal : safeCurr;
        });
      }
    } catch (err) {
      console.error("Sync installs >= active error:", err);
    }
  }

  // فعال صارف کی حاضری درج کرنا اور پہلے سے انسٹال شدہ صارف کو بھی انسٹال میں شمار کرنا
  async function markDeviceAsActive(fromInstalledApp = false) {
    if (fromInstalledApp) {
      await ensureInstallRecorded();
    }

    const userRef = ref(db, `app_active_users/${deviceId}`);
    try {
      await set(userRef, {
        lastActive: Date.now(),
        installed: true
      });
    } catch (err) {
      console.error("Active user sync error:", err);
    }
  }

  // ===== 4. لائیو کاؤنٹرز کی فائر بیس سے ہم آہنگی =====
  function formatUrduCount(num) {
    return typeof num === "number" && !Number.isNaN(num) && num >= 0
      ? num.toLocaleString("en-US")
      : "0";
  }

  function renderCombinedCounts(installsEl, activeEl) {
    // یقینی بنائیں کہ دکھائی جانے والی انسٹالیشنز ہمیشہ فعال صارفین کے برابر یا زیادہ ہوں
    const displayInstalls = Math.max(latestInstallsCount, latestActiveCount);

    if (installsEl) {
      try { localStorage.setItem("fh_cache_installs", String(displayInstalls)); } catch (_) {}
      installsEl.textContent = formatUrduCount(displayInstalls);
    }

    if (activeEl) {
      try { localStorage.setItem("fh_cache_active_users", String(latestActiveCount)); } catch (_) {}
      activeEl.textContent = formatUrduCount(latestActiveCount);
    }
  }

  function bindAppCounters() {
    const installsEl = document.getElementById("fh-app-total-installs");
    const activeEl = document.getElementById("fh-app-active-users");

    if (installsEl) {
      const cachedInstalls = parseInt(localStorage.getItem("fh_cache_installs") || "", 10);
      if (!Number.isNaN(cachedInstalls)) {
        latestInstallsCount = cachedInstalls;
        installsEl.textContent = formatUrduCount(cachedInstalls);
      }
    }

    if (activeEl) {
      const cachedActive = parseInt(localStorage.getItem("fh_cache_active_users") || "", 10);
      if (!Number.isNaN(cachedActive)) {
        latestActiveCount = cachedActive;
        activeEl.textContent = formatUrduCount(cachedActive);
      }
    }

    if (installsEl) {
      onValue(ref(db, "app_installs/total"), (snap) => {
        latestInstallsCount = snap.exists() && typeof snap.val() === "number" ? snap.val() : 0;
        renderCombinedCounts(installsEl, activeEl);
      });
    }

    if (activeEl) {
      onValue(ref(db, "app_active_users"), (snap) => {
        const data = snap.val();
        let activeCount = 0;
        const now = Date.now();

        if (data && typeof data === "object") {
          Object.entries(data).forEach(([key, item]) => {
            if (item && typeof item.lastActive === "number") {
              if (now - item.lastActive <= ACTIVE_WINDOW_MS) {
                activeCount++;
              } else {
                // غیر فعال آلات (جنہوں نے ایپ ڈیلیٹ کر دی یا طویل عرصہ استعمال نہ کی) کو ہٹائیں
                remove(ref(db, `app_active_users/${key}`)).catch(() => {});
              }
            }
          });
        }

        latestActiveCount = activeCount;
        renderCombinedCounts(installsEl, activeEl);
        syncInstallsAtLeastActive(activeCount);
      });
    }
  }

  // ===== 5. انسٹال بٹن اور 5 سیکنڈ کا پاپ اپ =====
  let deferredPrompt = null;
  let popupTimer = null;

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  // اگر صارف پہلے سے انسٹال شدہ ایپ میں داخل ہو رہا ہے تو اسے فعال اور انسٹال شدہ دونوں میں شمار کریں
  if (isStandalone) {
    markDeviceAsActive(true);
  }

  function createInstallPopup() {
    if (document.getElementById("fh-install-toast")) return null;

    const toast = document.createElement("div");
    toast.id = "fh-install-toast";
    toast.className = "fh-install-toast";
    toast.setAttribute("dir", "rtl");
    toast.setAttribute("lang", "ur");
    toast.innerHTML = `
      <div class="fh-toast-content">
        <div class="fh-toast-icon">
          <i class="fas fa-mobile-alt" aria-hidden="true"></i>
        </div>
        <div class="fh-toast-text">
          <strong>فکرِ حق ایپ انسٹال کریں</strong>
          <span>تیز رفتار رسائی اور آف لائن مطالعے کے لیے ایپ اپنے آلے میں شامل کریں۔</span>
        </div>
        <div class="fh-toast-actions">
          <button type="button" id="fh-toast-install-btn" class="fh-toast-btn-install">
            انسٹال کریں
          </button>
          <button type="button" id="fh-toast-close-btn" class="fh-toast-btn-close" aria-label="بند کریں">
            &times;
          </button>
        </div>
      </div>
      <div class="fh-toast-progress"><div class="fh-toast-progress-bar"></div></div>
    `;

    document.body.appendChild(toast);

    const closeBtn = document.getElementById("fh-toast-close-btn");
    const popupInstallBtn = document.getElementById("fh-toast-install-btn");

    const hidePopup = () => {
      if (popupTimer) clearTimeout(popupTimer);
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 350);
    };

    closeBtn.addEventListener("click", hidePopup);

    popupInstallBtn.addEventListener("click", () => {
      hidePopup();
      triggerInstallPrompt();
    });

    return { toast, hidePopup };
  }

  function showAutoPopup() {
    if (isStandalone || !deferredPrompt) return;
    if (sessionStorage.getItem("fh_install_popup_shown") === "1") return;
    sessionStorage.setItem("fh_install_popup_shown", "1");

    const popup = createInstallPopup();
    if (!popup) return;

    requestAnimationFrame(() => {
      popup.toast.classList.add("show");
    });

    popupTimer = setTimeout(() => {
      popup.hidePopup();
    }, 5000);
  }

  async function triggerInstallPrompt() {
    if (!deferredPrompt) return;

    const mainBtn = document.getElementById("installAppBtn");
    if (mainBtn) mainBtn.disabled = true;

    deferredPrompt.prompt();

    try {
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        hideInstallControls();
      } else {
        if (mainBtn) mainBtn.disabled = false;
      }
    } catch (_) {
      if (mainBtn) mainBtn.disabled = false;
    }

    deferredPrompt = null;
  }

  function hideInstallControls() {
    const mainBtn = document.getElementById("installAppBtn");
    const btnWrapper = document.getElementById("fh-install-btn-wrapper");
    const toast = document.getElementById("fh-install-toast");

    if (mainBtn) mainBtn.style.display = "none";
    if (btnWrapper) btnWrapper.style.display = "none";
    if (toast) toast.remove();
  }

  function initInstallUI() {
    bindAppCounters();

    const mainBtn = document.getElementById("installAppBtn");
    const btnWrapper = document.getElementById("fh-install-btn-wrapper");

    if (isStandalone) {
      hideInstallControls();
      return;
    }

    if (mainBtn) {
      mainBtn.addEventListener("click", triggerInstallPrompt);
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;

      if (mainBtn) mainBtn.style.display = "inline-flex";
      if (btnWrapper) btnWrapper.style.display = "block";

      setTimeout(showAutoPopup, 1200);
    });

    window.addEventListener("appinstalled", () => {
      hideInstallControls();
      deferredPrompt = null;
      markDeviceAsActive(true);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initInstallUI, { once: true });
  } else {
    initInstallUI();
  }
})();
