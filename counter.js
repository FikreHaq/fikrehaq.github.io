import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
    getDatabase,
    ref,
    runTransaction,
    onValue,
    set,
    push,
    remove,
    onDisconnect,
    update,
    get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const FH_IDS = Object.freeze({
    footerRoot: "fhpage-custom-footer",
    footerMount: "fhpage-footer-mount",

    // سیشن کے مطابق زائرین
    totalVisits: "fhpage-total-visits-count",
    pageVisits: "fhpage-page-visits-count",

    // ہر لوڈ/ریفریش پر بڑھنے والے ملاحظات
    totalViews: "fhpage-total-views-count",
    pageViews: "fhpage-page-views-count",

    // براہِ راست موجود افراد
    liveTotal: "fhpage-live-total-count",
    livePage: "fhpage-live-page-count",

    // PWA انسٹال اور ایکٹو ایپ صارفین
    pwaInstalls: "fh-pwa-installs-count",
    pwaActiveUsers: "fh-pwa-active-count",

    copyrightYear: "fhpage-copyright-year-val",

    cacheTotalVisits: "fhpage_rtdb_total_v4",
    cachePageVisitsPrefix: "fhpage_rtdb_page_v4_",
    cacheTotalViews: "fhpage_rtdb_views_total_v1",
    cachePageViewsPrefix: "fhpage_rtdb_views_page_v1_",
    cachePwaInstalls: "fhpage_rtdb_pwa_installs_v1",
    cachePwaActive: "fhpage_rtdb_pwa_active_v1"
});

const PWA_PATHS = Object.freeze({
    installsTotal: "pwa/installs_count",
    installLogs: "pwa/install_events",
    devices: "pwa/devices",
    activeWindowMs: 30 * 24 * 60 * 60 * 1000 // 30 دن کے اندر فعال آلہ ایکٹو شمار ہوگا
});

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

const pendingInstallQueue = new Set();
let pwaListenersReady = false;

function sanitizeKey(str) {
    return String(str || "")
        .replace(/[\/\-.#$\[\]]+/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "");
}

function getPageKey() {
    const rawPath = window.location.pathname || "";
    const hasTrailingSlash = /\/+$/.test(rawPath);
    const trimmed = rawPath.replace(/^\/+|\/+$/g, "");

    if (!trimmed) {
        return "index";
    }

    if (/(?:^|\/)index(?:\.html)?$/i.test(trimmed)) {
        const folderPart = trimmed.replace(/(?:^|\/)index(?:\.html)?$/i, "");
        const cleanFolder = sanitizeKey(folderPart);
        return cleanFolder ? `${cleanFolder}_index` : "index";
    }

    if (/\.html$/i.test(trimmed)) {
        const withoutHtml = trimmed.replace(/\.html$/i, "");
        return sanitizeKey(withoutHtml) || "index";
    }

    const cleanDir = sanitizeKey(trimmed);
    if (!cleanDir) {
        return "index";
    }
    return hasTrailingSlash || !cleanDir.endsWith("_index") ? `${cleanDir}_index` : cleanDir;
}

function formatCount(val) {
    return typeof val === "number" && !Number.isNaN(val) && val >= 0
        ? val.toLocaleString("en-US")
        : "0";
}

function updateUI(el, cacheKey, value) {
    if (!el) return;
    const safeVal = typeof value === "number" && !Number.isNaN(value) ? value : 0;
    if (cacheKey) {
        try {
            localStorage.setItem(cacheKey, String(safeVal));
        } catch (_) {}
    }
    el.textContent = formatCount(safeVal);
}

function incrementDbPath(dbPath) {
    return runTransaction(ref(db, dbPath), (curr) => {
        if (typeof curr === "number" && !Number.isNaN(curr)) {
            return curr + 1;
        }
        return 1;
    }).catch((err) => {
        console.error(`[FH Counter] Increment failed at "${dbPath}":`, err);
    });
}

function subscribeLiveCount(dbPath, uiEl, cacheKey = null) {
    if (!uiEl) return;
    onValue(
        ref(db, dbPath),
        (snapshot) => {
            const val = snapshot.val();
            if (typeof val === "number") {
                updateUI(uiEl, cacheKey, val);
            } else if (!snapshot.exists()) {
                updateUI(uiEl, cacheKey, 0);
            }
        },
        (err) => {
            console.error(`[FH Counter] Live read failed at "${dbPath}":`, err);
        }
    );
}

function subscribeLivePresenceCount(presencePath, uiEl) {
    if (!uiEl) return;
    onValue(
        ref(db, presencePath),
        (snapshot) => {
            const data = snapshot.val();
            let count = 0;
            if (data && typeof data === "object") {
                count = Object.values(data).filter((item) => item && item.online === true).length;
            }
            updateUI(uiEl, null, count);
        },
        (err) => {
            console.error(`[FH Counter] Presence read failed at "${presencePath}":`, err);
        }
    );
}

function subscribePwaActiveUsers(uiEl, cacheKey = null) {
    if (!uiEl) return;
    onValue(
        ref(db, PWA_PATHS.devices),
        (snapshot) => {
            const data = snapshot.val();
            let activeCount = 0;
            const now = Date.now();

            if (data && typeof data === "object") {
                activeCount = Object.values(data).filter((dev) => {
                    if (!dev || typeof dev !== "object") return false;
                    const lastSeen = typeof dev.lastSeen === "number" ? dev.lastSeen : 0;
                    const isInstalled = dev.installed !== false;
                    return isInstalled && lastSeen > 0 && now - lastSeen <= PWA_PATHS.activeWindowMs;
                }).length;
            }

            updateUI(uiEl, cacheKey, activeCount);
        },
        (err) => {
            console.error("[FH Counter] PWA active users read failed:", err);
        }
    );
}

// کسی آلے کو صرف ایک بار انسٹالز میں گننے اور ایکٹو میں اپڈیٹ کرنے کا فنکشن
async function recordPwaInstallOnce(deviceId, source = "install") {
    const safeDeviceId = sanitizeKey(deviceId || "unknown_device") || "unknown_device";
    const now = Date.now();
    const devRef = ref(db, `${PWA_PATHS.devices}/${safeDeviceId}`);

    try {
        const snap = await get(devRef);
        const existing = snap.exists() ? snap.val() : null;
        const alreadyCounted = existing && existing.countedInstall === true;

        await update(devRef, {
            installed: true,
            countedInstall: true,
            installedAt: existing && typeof existing.installedAt === "number" ? existing.installedAt : now,
            lastSeen: now,
            lastPage: getPageKey(),
            platform: navigator.platform || "unknown"
        });

        if (!alreadyCounted) {
            await Promise.allSettled([
                incrementDbPath(PWA_PATHS.installsTotal),
                set(push(ref(db, PWA_PATHS.installLogs)), {
                    deviceId: safeDeviceId,
                    source,
                    installedAt: now,
                    page: getPageKey()
                })
            ]);
        }
    } catch (err) {
        console.error("[FH Counter] PWA install tracking failed:", err);
    }
}

function recordPwaDeviceHeartbeat(deviceId) {
    const safeDeviceId = sanitizeKey(deviceId || "unknown_device") || "unknown_device";
    const now = Date.now();

    return update(ref(db, `${PWA_PATHS.devices}/${safeDeviceId}`), {
        installed: true,
        lastSeen: now,
        lastPage: getPageKey()
    }).catch((err) => {
        console.error("[FH Counter] PWA device heartbeat failed:", err);
    });
}

function isRunningInAppMode() {
    try {
        return (
            window.matchMedia("(display-mode: standalone)").matches ||
            window.matchMedia("(display-mode: fullscreen)").matches ||
            window.matchMedia("(display-mode: minimal-ui)").matches ||
            window.navigator.standalone === true ||
            document.referrer.startsWith("android-app://")
        );
    } catch (_) {
        return false;
    }
}

function bindPwaTrackingListeners() {
    if (pwaListenersReady) return;
    pwaListenersReady = true;

    window.addEventListener("fh:pwa-install-recorded", (event) => {
        const deviceId = event && event.detail ? event.detail.deviceId : "";
        recordPwaInstallOnce(deviceId, "install_event");
    });

    window.addEventListener("fh:pwa-heartbeat", (event) => {
        const deviceId = event && event.detail ? event.detail.deviceId : "";
        if (isRunningInAppMode()) {
            recordPwaInstallOnce(deviceId, "app_open");
        } else {
            recordPwaDeviceHeartbeat(deviceId);
        }
    });

    for (const queuedId of pendingInstallQueue) {
        recordPwaInstallOnce(queuedId, "queued_install");
    }
    pendingInstallQueue.clear();

    if (isRunningInAppMode()) {
        let devId = "";
        try {
            devId = localStorage.getItem("fh_pwa_device_id_v1") || "";
            if (!devId) {
                devId = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
                localStorage.setItem("fh_pwa_device_id_v1", devId);
            }
            localStorage.setItem("fh_pwa_installed_v1", "1");
        } catch (_) {}
        recordPwaInstallOnce(devId || "app_device", "first_app_open");
    }
}

window.addEventListener("fh:pwa-install-recorded", (event) => {
    if (!pwaListenersReady && event && event.detail && event.detail.deviceId) {
        pendingInstallQueue.add(event.detail.deviceId);
    }
});

function setupPresence(pageKey) {
    const connectedRef = ref(db, ".info/connected");
    const siteEntryRef = push(ref(db, "presence/site"));
    const pageEntryRef = push(ref(db, `presence/pages/${pageKey}`));

    const markOnline = () => {
        const data = { online: true, page: pageKey, updatedAt: Date.now() };
        onDisconnect(siteEntryRef).remove().catch(() => {});
        onDisconnect(pageEntryRef).remove().catch(() => {});
        set(siteEntryRef, data).catch((err) => console.error("[FH Counter] Site presence error:", err));
        set(pageEntryRef, data).catch((err) => console.error("[FH Counter] Page presence error:", err));
    };

    const markOffline = () => {
        remove(siteEntryRef).catch(() => {});
        remove(pageEntryRef).catch(() => {});
    };

    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            markOnline();
        }
    });

    window.addEventListener("pagehide", markOffline);
    window.addEventListener("beforeunload", markOffline);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            markOffline();
        } else if (document.visibilityState === "visible") {
            markOnline();
        }
    });
}

function syncFooter() {
    const footerEl =
        document.getElementById(FH_IDS.footerRoot) ||
        document.getElementById(FH_IDS.footerMount) ||
        document.querySelector("footer.fh-footer");

    if (footerEl) {
        footerEl.setAttribute("dir", "rtl");
        footerEl.setAttribute("lang", "ur");
    }

    const yearEl = document.getElementById(FH_IDS.copyrightYear);
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }
}

async function runCounters() {
    const pageKey = getPageKey();

    const totalVisitsCacheKey = FH_IDS.cacheTotalVisits;
    const pageVisitsCacheKey = FH_IDS.cachePageVisitsPrefix + pageKey;
    const totalViewsCacheKey = FH_IDS.cacheTotalViews;
    const pageViewsCacheKey = FH_IDS.cachePageViewsPrefix + pageKey;
    const pwaInstallsCacheKey = FH_IDS.cachePwaInstalls;
    const pwaActiveCacheKey = FH_IDS.cachePwaActive;

    const sessionKey = "fhpage_counted_" + pageKey;

    const totalVisitsEl = document.getElementById(FH_IDS.totalVisits);
    const pageVisitsEl = document.getElementById(FH_IDS.pageVisits);
    const totalViewsEl = document.getElementById(FH_IDS.totalViews);
    const pageViewsEl = document.getElementById(FH_IDS.pageViews);
    const liveTotalEl = document.getElementById(FH_IDS.liveTotal);
    const livePageEl = document.getElementById(FH_IDS.livePage);
    const pwaInstallsEl = document.getElementById(FH_IDS.pwaInstalls);
    const pwaActiveEl = document.getElementById(FH_IDS.pwaActiveUsers);

    const cachedTotalVisits = parseInt(localStorage.getItem(totalVisitsCacheKey) || "", 10);
    const cachedPageVisits = parseInt(localStorage.getItem(pageVisitsCacheKey) || "", 10);
    const cachedTotalViews = parseInt(localStorage.getItem(totalViewsCacheKey) || "", 10);
    const cachedPageViews = parseInt(localStorage.getItem(pageViewsCacheKey) || "", 10);
    const cachedPwaInstalls = parseInt(localStorage.getItem(pwaInstallsCacheKey) || "", 10);
    const cachedPwaActive = parseInt(localStorage.getItem(pwaActiveCacheKey) || "", 10);

    if (!Number.isNaN(cachedTotalVisits)) updateUI(totalVisitsEl, null, cachedTotalVisits);
    if (!Number.isNaN(cachedPageVisits)) updateUI(pageVisitsEl, null, cachedPageVisits);
    if (!Number.isNaN(cachedTotalViews)) updateUI(totalViewsEl, null, cachedTotalViews);
    if (!Number.isNaN(cachedPageViews)) updateUI(pageViewsEl, null, cachedPageViews);
    if (!Number.isNaN(cachedPwaInstalls)) updateUI(pwaInstallsEl, null, cachedPwaInstalls);
    if (!Number.isNaN(cachedPwaActive)) updateUI(pwaActiveEl, null, cachedPwaActive);

    const writes = [];
    if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, "1");
        writes.push(incrementDbPath("total"));
        writes.push(incrementDbPath(pageKey));
    }
    writes.push(incrementDbPath("views_total"));
    writes.push(incrementDbPath(`views_${pageKey}`));

    await Promise.allSettled(writes);

    subscribeLiveCount("total", totalVisitsEl, totalVisitsCacheKey);
    subscribeLiveCount(pageKey, pageVisitsEl, pageVisitsCacheKey);
    subscribeLiveCount("views_total", totalViewsEl, totalViewsCacheKey);
    subscribeLiveCount(`views_${pageKey}`, pageViewsEl, pageViewsCacheKey);

    subscribeLiveCount(PWA_PATHS.installsTotal, pwaInstallsEl, pwaInstallsCacheKey);
    subscribePwaActiveUsers(pwaActiveEl, pwaActiveCacheKey);
    bindPwaTrackingListeners();

    subscribeLivePresenceCount("presence/site", liveTotalEl);
    subscribeLivePresenceCount(`presence/pages/${pageKey}`, livePageEl);
    setupPresence(pageKey);
}

function initDeferred() {
    syncFooter();
    bindPwaTrackingListeners();
    runCounters();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDeferred, { once: true });
} else {
    initDeferred();
}
