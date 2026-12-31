import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
    getDatabase,
    ref,
    get,
    runTransaction,
    onValue,
    set,
    push,
    remove,
    onDisconnect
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

    // ایپ انسٹال اور ایکٹو یوزرز
    appTotalInstalls: "fhpage-app-total-installs-count",
    appActiveUsers: "fhpage-app-active-users-count",

    copyrightYear: "fhpage-copyright-year-val",

    cacheTotalVisits: "fhpage_rtdb_total_v4",
    cachePageVisitsPrefix: "fhpage_rtdb_page_v4_",
    cacheTotalViews: "fhpage_rtdb_views_total_v1",
    cachePageViewsPrefix: "fhpage_rtdb_views_page_v1_",
    cacheAppInstalls: "fhpage_rtdb_app_installs_v1",
    cacheAppActive: "fhpage_rtdb_app_active_v1"
});

const ACTIVE_USER_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 دن تک ایپ استعمال کرنے والے صارفین
const PRESENCE_TTL_MS = 2 * 60 * 1000; // 2 منٹ سے پرانا ڈیڈ/اسٹیل آن لائن ریکارڈ شمار نہ ہو
const PRESENCE_HEARTBEAT_MS = 45 * 1000; // ہر 45 سیکنڈ بعد حاضری تازہ ہو
const DEVICE_ID_KEY = "fh_pwa_device_uuid_v1";
const INSTALLED_FLAG_KEY = "fh_pwa_installed_v1";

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

let latestTotalInstalls = 0;
let latestActiveUsers = 0;
let latestSitePresenceRaw = 0;
let latestPagesPresenceSum = 0;
let liveTotalElRef = null;
const syncInFlightByDevice = new Map();

function sanitizeKey(str) {
    return str
        .replace(/[\/\-.#$\[\]]+/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "");
}

function getOrCreateDeviceId() {
    try {
        let id = localStorage.getItem(DEVICE_ID_KEY);
        if (!id) {
            id = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 10);
            localStorage.setItem(DEVICE_ID_KEY, id);
        }
        return id;
    } catch (_) {
        return "dev_fallback_" + Math.random().toString(36).substring(2, 10);
    }
}

function isStandaloneMode() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
    );
}

function getPageKey() {
    const rawPath = window.location.pathname || "";
    const hasTrailingSlash = /\/+$/.test(rawPath);
    const trimmed = rawPath.replace(/^\/+|\/+$/g, "");

    if (!trimmed) return "index";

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
    if (!cleanDir) return "index";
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

function renderAppMetricsUI() {
    const installsEl = document.getElementById(FH_IDS.appTotalInstalls);
    const activeEl = document.getElementById(FH_IDS.appActiveUsers);

    // توازن کا اصول: مجموعی تنصیبات ہمیشہ فعال صارفین کے برابر یا زیادہ ہوں
    const normalizedInstalls = Math.max(latestTotalInstalls, latestActiveUsers);

    updateUI(installsEl, FH_IDS.cacheAppInstalls, normalizedInstalls);
    updateUI(activeEl, FH_IDS.cacheAppActive, latestActiveUsers);
}

function renderLiveTotalUI() {
    if (!liveTotalElRef) return;
    const combinedTotal = Math.max(latestPagesPresenceSum, latestSitePresenceRaw);
    updateUI(liveTotalElRef, null, combinedTotal);
}

function isFreshPresenceItem(item, now = Date.now()) {
    if (!item || item.online !== true) return false;
    if (typeof item.updatedAt !== "number") return true;
    return (now - item.updatedAt) <= PRESENCE_TTL_MS;
}

async function recordAppInstallAndHeartbeat(deviceId) {
    if (!deviceId) return;
    const cleanId = sanitizeKey(deviceId);
    if (!cleanId) return;

    if (syncInFlightByDevice.has(cleanId)) {
        return syncInFlightByDevice.get(cleanId);
    }

    const task = (async () => {
        const userRef = ref(db, `pwa_users/${cleanId}`);
        const totalInstallsRef = ref(db, "pwa_stats/total_installs");
        const now = Date.now();

        try {
            const snap = await get(userRef);
            const existing = snap.exists() ? snap.val() : null;
            const alreadyCountedInInstalls = Boolean(existing && existing.countedInstalled === true);

            await set(userRef, {
                installedAt: existing && typeof existing.installedAt === "number" ? existing.installedAt : now,
                lastSeen: now,
                active: true,
                countedInstalled: true
            });

            try {
                localStorage.setItem(INSTALLED_FLAG_KEY, "1");
            } catch (_) {}

            if (!alreadyCountedInInstalls) {
                await runTransaction(totalInstallsRef, (curr) => {
                    return typeof curr === "number" && !Number.isNaN(curr) ? curr + 1 : 1;
                });
            }
        } catch (err) {
            console.error("[FH Counter] App install sync error:", err);
        } finally {
            syncInFlightByDevice.delete(cleanId);
        }
    })();

    syncInFlightByDevice.set(cleanId, task);
    return task;
}

async function markAppUninstalled(deviceId) {
    if (!deviceId) return;
    const cleanId = sanitizeKey(deviceId);
    if (!cleanId) return;
    const userRef = ref(db, `pwa_users/${cleanId}`);

    try {
        const snap = await get(userRef);
        if (!snap.exists()) return;
        const existing = snap.val();
        await set(userRef, {
            installedAt: typeof existing.installedAt === "number" ? existing.installedAt : Date.now(),
            lastSeen: typeof existing.lastSeen === "number" ? existing.lastSeen : 0,
            active: false,
            countedInstalled: Boolean(existing.countedInstalled)
        });
    } catch (err) {
        console.error("[FH Counter] App uninstall sync error:", err);
    }
}

function subscribeAppStats() {
    onValue(ref(db, "pwa_stats/total_installs"), (snap) => {
        const val = snap.val();
        latestTotalInstalls = typeof val === "number" && val >= 0 ? val : 0;
        renderAppMetricsUI();
    });

    onValue(ref(db, "pwa_users"), (snap) => {
        const data = snap.val();
        const now = Date.now();
        let activeCount = 0;

        if (data && typeof data === "object") {
            activeCount = Object.values(data).filter((u) => {
                return (
                    u &&
                    u.active === true &&
                    typeof u.lastSeen === "number" &&
                    (now - u.lastSeen) <= ACTIVE_USER_WINDOW_MS
                );
            }).length;
        }

        latestActiveUsers = activeCount;
        renderAppMetricsUI();

        if (activeCount > latestTotalInstalls) {
            set(ref(db, "pwa_stats/total_installs"), activeCount).catch(() => {});
        }
    });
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
            const now = Date.now();
            let count = 0;
            if (data && typeof data === "object") {
                count = Object.values(data).filter((item) => isFreshPresenceItem(item, now)).length;
            }
            updateUI(uiEl, null, count);
        },
        (err) => {
            console.error(`[FH Counter] Presence read failed at "${presencePath}":`, err);
        }
    );
}

function subscribeSiteTotalPresence(uiEl) {
    if (!uiEl) return;
    liveTotalElRef = uiEl;

    onValue(
        ref(db, "presence/pages"),
        (snapshot) => {
            const pagesData = snapshot.val();
            const now = Date.now();
            let sum = 0;

            if (pagesData && typeof pagesData === "object") {
                for (const pageEntries of Object.values(pagesData)) {
                    if (pageEntries && typeof pageEntries === "object") {
                        sum += Object.values(pageEntries).filter((item) =>
                            isFreshPresenceItem(item, now)
                        ).length;
                    }
                }
            }

            latestPagesPresenceSum = sum;
            renderLiveTotalUI();
        },
        (err) => {
            console.error("[FH Counter] Pages total presence read failed:", err);
        }
    );

    onValue(
        ref(db, "presence/site"),
        (snapshot) => {
            const siteData = snapshot.val();
            const now = Date.now();
            let count = 0;

            if (siteData && typeof siteData === "object") {
                count = Object.values(siteData).filter((item) =>
                    isFreshPresenceItem(item, now)
                ).length;
            }

            latestSitePresenceRaw = count;
            renderLiveTotalUI();
        },
        (err) => {
            console.error("[FH Counter] Site presence read failed:", err);
        }
    );
}

function setupPresence(pageKey) {
    const connectedRef = ref(db, ".info/connected");
    const siteEntryRef = push(ref(db, "presence/site"));
    const pageEntryRef = push(ref(db, `presence/pages/${pageKey}`));
    let heartbeatTimer = null;

    const writePresence = () => {
        const data = { online: true, page: pageKey, updatedAt: Date.now() };
        onDisconnect(siteEntryRef).remove().catch(() => {});
        onDisconnect(pageEntryRef).remove().catch(() => {});
        set(siteEntryRef, data).catch((err) => console.error("[FH Counter] Site presence error:", err));
        set(pageEntryRef, data).catch((err) => console.error("[FH Counter] Page presence error:", err));
    };

    const startHeartbeat = () => {
        if (heartbeatTimer) return;
        heartbeatTimer = setInterval(() => {
            if (document.visibilityState === "visible") {
                writePresence();
            }
        }, PRESENCE_HEARTBEAT_MS);
    };

    const stopHeartbeat = () => {
        if (!heartbeatTimer) return;
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    };

    const markOnline = () => {
        writePresence();
        startHeartbeat();
    };

    const markOffline = () => {
        stopHeartbeat();
        remove(siteEntryRef).catch(() => {});
        remove(pageEntryRef).catch(() => {});
    };

    onValue(connectedRef, (snap) => {
        if (snap.val() === true) markOnline();
        else stopHeartbeat();
    });

    window.addEventListener("pagehide", markOffline);
    window.addEventListener("beforeunload", markOffline);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") markOffline();
        else if (document.visibilityState === "visible") markOnline();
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

    const sessionKey = "fhpage_counted_" + pageKey;

    const totalVisitsEl = document.getElementById(FH_IDS.totalVisits);
    const pageVisitsEl = document.getElementById(FH_IDS.pageVisits);
    const totalViewsEl = document.getElementById(FH_IDS.totalViews);
    const pageViewsEl = document.getElementById(FH_IDS.pageViews);
    const liveTotalEl = document.getElementById(FH_IDS.liveTotal);
    const livePageEl = document.getElementById(FH_IDS.livePage);

    const cachedTotalVisits = parseInt(localStorage.getItem(totalVisitsCacheKey) || "", 10);
    const cachedPageVisits = parseInt(localStorage.getItem(pageVisitsCacheKey) || "", 10);
    const cachedTotalViews = parseInt(localStorage.getItem(totalViewsCacheKey) || "", 10);
    const cachedPageViews = parseInt(localStorage.getItem(pageViewsCacheKey) || "", 10);
    const cachedAppInstalls = parseInt(localStorage.getItem(FH_IDS.cacheAppInstalls) || "", 10);
    const cachedAppActive = parseInt(localStorage.getItem(FH_IDS.cacheAppActive) || "", 10);

    if (!Number.isNaN(cachedTotalVisits)) updateUI(totalVisitsEl, null, cachedTotalVisits);
    if (!Number.isNaN(cachedPageVisits)) updateUI(pageVisitsEl, null, cachedPageVisits);
    if (!Number.isNaN(cachedTotalViews)) updateUI(totalViewsEl, null, cachedTotalViews);
    if (!Number.isNaN(cachedPageViews)) updateUI(pageViewsEl, null, cachedPageViews);
    if (!Number.isNaN(cachedAppInstalls)) {
        latestTotalInstalls = cachedAppInstalls;
        renderAppMetricsUI();
    }
    if (!Number.isNaN(cachedAppActive)) {
        latestActiveUsers = cachedAppActive;
        renderAppMetricsUI();
    }

    // اگر ایپ پہلے سے انسٹال شدہ ہے یا ایپ (standalone) موڈ میں کھلی ہے تو ایک بار انسٹال میں شامل اور فعال حاضری درج کریں
    const isInstalledFlag = localStorage.getItem(INSTALLED_FLAG_KEY) === "1";
    const standaloneNow = isStandaloneMode();

    if (standaloneNow || isInstalledFlag) {
        const deviceId = getOrCreateDeviceId();
        await recordAppInstallAndHeartbeat(deviceId);
    }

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

    subscribeSiteTotalPresence(liveTotalEl);
    subscribeLivePresenceCount(`presence/pages/${pageKey}`, livePageEl);
    setupPresence(pageKey);

    subscribeAppStats();
}

window.addEventListener("fh-pwa-installed", (e) => {
    const deviceId = e.detail?.deviceId || getOrCreateDeviceId();
    if (deviceId) {
        recordAppInstallAndHeartbeat(deviceId);
    }
});

window.addEventListener("fh-pwa-uninstalled", (e) => {
    const deviceId = e.detail?.deviceId || getOrCreateDeviceId();
    if (deviceId) {
        markAppUninstalled(deviceId);
    }
});

function initDeferred() {
    syncFooter();
    const runner = window.requestIdleCallback || ((cb) => setTimeout(cb, 200));
    runner(() => {
        runCounters();
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDeferred, { once: true });
} else {
    initDeferred();
}
