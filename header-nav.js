// ===== 1. DOM CONTENT LOADED (2-Zone Auto-Responsive Navigation & Nested Submenu Engine) =====
document.addEventListener('DOMContentLoaded', function () {

    // خودکار مینیو سیٹنگز (JSON کنفیگریشن)
    const NAV_CONFIG = {
        mobileBreakpoint: 750,
        itemGap: 7,
        moreLabel: 'مزید...',
        safetyBuffer: 12
    };

    // --- A. SMOOTH REVEAL ON SCROLL (بڑے پیجز پر زیرو لیگ) ---
    const cards = document.querySelectorAll('.cat-card, .scholar-card, .bayan-item, .stat-box');
    const MAX_ANIMATED_CARDS = 45;

    if (cards.length > 0) {
        if ('IntersectionObserver' in window && cards.length <= MAX_ANIMATED_CARDS) {
            const observer = new IntersectionObserver((entries, obs) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-revealed');
                        obs.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.04, rootMargin: '80px' });

            cards.forEach(el => {
                el.classList.add('fh-reveal-init');
                observer.observe(el);
            });
        } else {
            cards.forEach(el => {
                el.classList.remove('fh-reveal-init');
                el.classList.add('is-revealed');
            });
        }
    }

    // --- B. SMART AUTO-HIDE & BIDIRECTIONAL SCROLL BUTTON ---
    let scrollBtn = document.getElementById('scrollToTopBtn');

    if (!scrollBtn) {
        scrollBtn = document.createElement('button');
        scrollBtn.id = 'scrollToTopBtn';
        scrollBtn.type = 'button';
        scrollBtn.setAttribute('aria-label', 'سکرول کریں');
        scrollBtn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>';
        document.body.appendChild(scrollBtn);
    }

    let lastScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    let scrollDirection = 'down';
    let scrollTimer = null;
    let scrollRafId = null;

    let cachedWindowHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    let cachedFullHeight = Math.max(
        document.body ? document.body.scrollHeight : 0,
        document.documentElement ? document.documentElement.scrollHeight : 0
    );

    function refreshPageMetrics() {
        cachedWindowHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        cachedFullHeight = Math.max(
            document.body ? document.body.scrollHeight : 0,
            document.documentElement ? document.documentElement.scrollHeight : 0
        );
    }

    function setButtonDirection(dir) {
        if (scrollDirection === dir) return;
        scrollDirection = dir;
        if (dir === 'down') {
            scrollBtn.classList.add('scroll-down');
            scrollBtn.setAttribute('title', 'نیچے جائیں');
            scrollBtn.setAttribute('aria-label', 'نیچے جائیں');
        } else {
            scrollBtn.classList.remove('scroll-down');
            scrollBtn.setAttribute('title', 'اوپر جائیں');
            scrollBtn.setAttribute('aria-label', 'اوپر جائیں');
        }
    }

    function updateScrollButton() {
        scrollRafId = null;

        if (cachedFullHeight <= cachedWindowHeight + 100) {
            scrollBtn.classList.remove('show');
            return;
        }

        const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;

        if (currentScrollY <= 15) {
            setButtonDirection('down');
        } else if (currentScrollY + cachedWindowHeight >= cachedFullHeight - 15) {
            setButtonDirection('up');
        } else if (currentScrollY > lastScrollY + 4) {
            setButtonDirection('down');
        } else if (currentScrollY < lastScrollY - 4) {
            setButtonDirection('up');
        }

        lastScrollY = currentScrollY;
        scrollBtn.classList.add('show');

        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            scrollBtn.classList.remove('show');
        }, 3000);
    }

    function handleScrollBehavior() {
        if (!scrollRafId) {
            scrollRafId = requestAnimationFrame(updateScrollButton);
        }
    }

    window.addEventListener('scroll', handleScrollBehavior, { passive: true });
    window.addEventListener('resize', () => {
        refreshPageMetrics();
        handleScrollBehavior();
    }, { passive: true });
    window.addEventListener('load', refreshPageMetrics, { once: true });

    scrollBtn.addEventListener('click', function (e) {
        e.preventDefault();
        refreshPageMetrics();
        window.scrollTo({
            top: scrollDirection === 'down' ? cachedFullHeight : 0,
            behavior: 'smooth'
        });
    });

    // --- C. 2-ZONE AUTO-RESPONSIVE DESKTOP MENU & NESTED "مزید..." ENGINE ---
    (function initSmartTwoZoneMenu() {
        const navbar = document.querySelector('.navbar');
        const navContainer = document.querySelector('.nav-container');
        const desktopNavLinks = document.getElementById('desktopNavLinks');

        if (!navContainer || !desktopNavLinks) return;

        // 1. حصہ دوم (desktop-nav-zone) بنائیں جو 300px لوگو زون کے بعد پوری بقیہ جگہ سنبھالے گا
        let desktopNavZone = document.querySelector('.desktop-nav-zone');
        if (!desktopNavZone) {
            desktopNavZone = document.createElement('div');
            desktopNavZone.className = 'desktop-nav-zone';
            desktopNavLinks.parentNode.insertBefore(desktopNavZone, desktopNavLinks);
            desktopNavZone.appendChild(desktopNavLinks);
        }

        let moreMenuWrapper = null;
        let moreMenuDropdown = null;
        let moreNavItem = null;
        let measuredMoreWidth = 112;
        let originalItemsOrder = [];
        let itemWidthsCache = new Map();
        let rafPending = false;
        let lastZoneWidth = -1;

        if (navbar) {
            let isNavbarScrolled = false;
            const handleNavbarScroll = () => {
                const shouldBeScrolled = (window.scrollY || 0) > 12;
                if (shouldBeScrolled !== isNavbarScrolled) {
                    isNavbarScrolled = shouldBeScrolled;
                    navbar.classList.toggle('is-scrolled', isNavbarScrolled);
                }
            };
            window.addEventListener('scroll', handleNavbarScroll, { passive: true });
            handleNavbarScroll();
        }

        // اصل ٹاپ لیول مینیو آئٹمز محفوظ کریں
        function captureOriginalItems() {
            originalItemsOrder = Array.from(desktopNavLinks.children).filter(el => el.classList.contains('nav-item'));
        }
        captureOriginalItems();

        // ہر آئٹم کی درست چوڑائی ناپیں
        function measureAllItemWidths() {
            itemWidthsCache.clear();
            originalItemsOrder.forEach(item => {
                const rect = item.getBoundingClientRect();
                const w = Math.ceil(rect.width) || item.offsetWidth || 0;
                if (w > 0) itemWidthsCache.set(item, w);
            });
        }

        // آئٹم کو "مزید..." ڈراپ ڈاؤن کے اندر رکھنے کے لیے ڈھالیں (تاکہ اس کے اندر موجود ڈراپ ڈاؤن سب مینیو بن کر کھلے)
        function adaptItemForMoreDropdown(item) {
            item.classList.remove('is-open');
            item.classList.add('in-more-menu');

            const topTrigger = item.querySelector(':scope > .nav-link');
            const topDropdown = item.querySelector(':scope > .dropdown-menu');

            if (topTrigger) {
                topTrigger.setAttribute('aria-expanded', 'false');
                if (topDropdown) {
                    item.classList.add('dropdown-item', 'has-submenu');
                    topTrigger.classList.add('dropdown-link', 'submenu-trigger');

                    // تیر کے نشان (caret) کو سب مینیو انداز دیں
                    const caret = topTrigger.querySelector('.caret-icon');
                    if (caret) {
                        caret.classList.add('submenu-caret');
                    }
                }
            }

            if (topDropdown) {
                topDropdown.classList.add('submenu-list');
            }
        }

        // آئٹم کو واپس مین بار میں لانے کے لیے اصل حالت بحال کریں
        function restoreItemFromMoreDropdown(item) {
            item.classList.remove('in-more-menu', 'dropdown-item', 'has-submenu', 'is-sub-open', 'is-open');

            const topTrigger = item.querySelector(':scope > .nav-link');
            const topDropdown = item.querySelector(':scope > .dropdown-menu');

            if (topTrigger) {
                topTrigger.classList.remove('dropdown-link', 'submenu-trigger');
                topTrigger.setAttribute('aria-expanded', 'false');

                const caret = topTrigger.querySelector('.caret-icon');
                if (caret) {
                    caret.classList.remove('submenu-caret');
                }
            }

            if (topDropdown) {
                topDropdown.classList.remove('submenu-list', 'open-left', 'open-right');
            }

            // اندرونی سب مینیوز بھی بند کریں
            item.querySelectorAll('.is-sub-open').forEach(sub => {
                sub.classList.remove('is-sub-open');
                const st = sub.querySelector('.submenu-trigger');
                if (st) st.setAttribute('aria-expanded', 'false');
            });
        }

        function createMoreMenuStructure() {
            if (moreMenuWrapper) return;

            moreMenuWrapper = document.createElement('ul');
            moreMenuWrapper.className = 'more-menu-wrapper';
            moreMenuWrapper.setAttribute('role', 'menubar');

            moreNavItem = document.createElement('li');
            moreNavItem.className = 'nav-item has-dropdown';
            moreNavItem.setAttribute('role', 'none');

            const trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'nav-link dropdown-trigger';
            trigger.setAttribute('role', 'menuitem');
            trigger.setAttribute('aria-expanded', 'false');
            trigger.setAttribute('aria-haspopup', 'true');
            trigger.innerHTML = `<span>${NAV_CONFIG.moreLabel}</span><i class="fas fa-chevron-down caret-icon" aria-hidden="true"></i>`;

            moreMenuDropdown = document.createElement('ul');
            moreMenuDropdown.className = 'dropdown-menu';
            moreMenuDropdown.setAttribute('role', 'menu');
            moreMenuDropdown.setAttribute('aria-label', NAV_CONFIG.moreLabel);

            moreNavItem.appendChild(trigger);
            moreNavItem.appendChild(moreMenuDropdown);
            moreMenuWrapper.appendChild(moreNavItem);

            desktopNavZone.appendChild(moreMenuWrapper);

            const rect = moreMenuWrapper.getBoundingClientRect();
            if (rect.width > 0) {
                measuredMoreWidth = Math.ceil(rect.width);
            }
        }

        function destroyMoreMenuStructure() {
            if (moreMenuWrapper && moreMenuWrapper.parentNode) {
                moreMenuWrapper.parentNode.removeChild(moreMenuWrapper);
            }
            moreMenuWrapper = null;
            moreMenuDropdown = null;
            moreNavItem = null;
        }

        function restoreAllItemsToBar() {
            const fragment = document.createDocumentFragment();
            originalItemsOrder.forEach(item => {
                restoreItemFromMoreDropdown(item);
                fragment.appendChild(item);
            });
            desktopNavLinks.appendChild(fragment);
        }

        // خودکار لے آؤٹ کیلکولیٹر (300px لوگو زون کے بعد بقیہ دستیاب جگہ کے مطابق)
        function adjustNavbar(forceRecalculate) {
            if (window.innerWidth <= NAV_CONFIG.mobileBreakpoint) {
                if (lastZoneWidth !== -2) {
                    restoreAllItemsToBar();
                    destroyMoreMenuStructure();
                    lastZoneWidth = -2;
                }
                return;
            }

            const zoneRect = desktopNavZone.getBoundingClientRect();
            const availableZoneWidth = Math.floor(zoneRect.width) - NAV_CONFIG.safetyBuffer;

            if (availableZoneWidth <= 0) return;
            if (!forceRecalculate && Math.abs(availableZoneWidth - lastZoneWidth) < 2) {
                return;
            }

            if (rafPending) return;
            rafPending = true;

            requestAnimationFrame(() => {
                try {
                    restoreAllItemsToBar();
                    measureAllItemWidths();

                    const items = originalItemsOrder;
                    if (items.length === 0) {
                        destroyMoreMenuStructure();
                        lastZoneWidth = availableZoneWidth;
                        return;
                    }

                    // چیک کریں کہ آیا تمام آئٹمز بغیر "مزید..." کے پورے آ سکتے ہیں
                    let totalAllWidth = 0;
                    items.forEach((item, idx) => {
                        totalAllWidth += (itemWidthsCache.get(item) || 0) + (idx > 0 ? NAV_CONFIG.itemGap : 0);
                    });

                    if (totalAllWidth <= availableZoneWidth) {
                        destroyMoreMenuStructure();
                        lastZoneWidth = availableZoneWidth;
                        return;
                    }

                    // اگر جگہ کم ہے تو "مزید..." بٹن کی اصل چوڑائی کے لیے جگہ ریزرو کریں
                    createMoreMenuStructure();
                    const moreReserve = measuredMoreWidth + NAV_CONFIG.itemGap;
                    const maxAllowedForLinks = Math.max(0, availableZoneWidth - moreReserve);

                    let usedWidth = 0;
                    const visibleItems = [];
                    const overflowItems = [];

                    for (let i = 0; i < items.length; i++) {
                        const item = items[i];
                        const w = itemWidthsCache.get(item) || 0;
                        const gapBefore = visibleItems.length > 0 ? NAV_CONFIG.itemGap : 0;

                        if (usedWidth + gapBefore + w <= maxAllowedForLinks) {
                            visibleItems.push(item);
                            usedWidth += gapBefore + w;
                        } else {
                            overflowItems.push(item);
                        }
                    }

                    if (overflowItems.length > 0) {
                        const dropFragment = document.createDocumentFragment();
                        overflowItems.forEach(item => {
                            adaptItemForMoreDropdown(item);
                            dropFragment.appendChild(item);
                        });
                        moreMenuDropdown.appendChild(dropFragment);
                    } else {
                        destroyMoreMenuStructure();
                    }

                    lastZoneWidth = availableZoneWidth;
                } catch (err) {
                    console.warn('adjustNavbar error:', err);
                } finally {
                    rafPending = false;
                }
            });
        }

        // ResizeObserver سے کنٹینر یا زون کی چوڑائی بدلتے ہی فوری خودکار ایڈجسٹمنٹ
        if ('ResizeObserver' in window) {
            const zoneObserver = new ResizeObserver(() => {
                adjustNavbar(false);
            });
            zoneObserver.observe(desktopNavZone);
        }

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                adjustNavbar(false);
            }, 100);
        }, { passive: true });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                adjustNavbar(true);
            });
        }

        if (document.readyState === 'complete') {
            adjustNavbar(true);
        } else {
            window.addEventListener('load', () => adjustNavbar(true), { once: true });
        }

        // ============================================================
        // ڈیسک ٹاپ + "مزید..." ڈراپ ڈاؤن اور ملٹی لیول سب مینیو کنٹرولر
        // ============================================================
        let activeOpenItem = null;

        function closeSubmenusInside(container) {
            if (!container) return;
            const openSubs = container.querySelectorAll('.dropdown-item.is-sub-open');
            for (let i = 0; i < openSubs.length; i++) {
                openSubs[i].classList.remove('is-sub-open');
                const st = openSubs[i].querySelector(':scope > .submenu-trigger');
                if (st) st.setAttribute('aria-expanded', 'false');
            }
        }

        function closeAllDesktopDropdowns(exceptItem) {
            if (activeOpenItem && activeOpenItem !== exceptItem) {
                activeOpenItem.classList.remove('is-open');
                const t = activeOpenItem.querySelector(':scope > .dropdown-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
                closeSubmenusInside(activeOpenItem);
                activeOpenItem = null;
            }
        }

        navContainer.addEventListener('click', (e) => {
            // 1. سب مینیو ٹرگر (چاہے عام ڈراپ ڈاؤن کے اندر ہو یا "مزید..." کے اندر منتقل شدہ آئٹم ہو)
            const submenuTrigger = e.target.closest('.submenu-trigger');
            if (submenuTrigger) {
                e.preventDefault();
                e.stopPropagation();

                const subItem = submenuTrigger.closest('.dropdown-item.has-submenu');
                if (!subItem) return;

                const isOpen = subItem.classList.contains('is-sub-open');

                // اسی سطح کے دیگر کھلے سب مینیو بند کریں
                const parentList = subItem.parentElement;
                if (parentList) {
                    const siblings = parentList.querySelectorAll(':scope > .dropdown-item.is-sub-open');
                    for (let i = 0; i < siblings.length; i++) {
                        if (siblings[i] !== subItem) {
                            siblings[i].classList.remove('is-sub-open');
                            closeSubmenusInside(siblings[i]);
                            const t = siblings[i].querySelector(':scope > .submenu-trigger');
                            if (t) t.setAttribute('aria-expanded', 'false');
                        }
                    }
                }

                subItem.classList.toggle('is-sub-open', !isOpen);
                submenuTrigger.setAttribute('aria-expanded', String(!isOpen));

                if (!isOpen) {
                    const submenuList = subItem.querySelector(':scope > .submenu-list');
                    if (submenuList) {
                        submenuList.classList.remove('open-left', 'open-right');
                        const rect = submenuList.getBoundingClientRect();
                        const isInsideMore = Boolean(subItem.closest('.more-menu-wrapper'));

                        if (isInsideMore) {
                            // "مزید..." بائیں طرف ہوتا ہے، اس لیے سب مینیو دائیں طرف کھلے گا، اگر جگہ کم ہو تو بائیں
                            if (rect.right > window.innerWidth - 10) {
                                submenuList.classList.add('open-right');
                            }
                        } else {
                            if (rect.left < 10) {
                                submenuList.classList.add('open-left');
                            }
                        }
                    }
                } else {
                    closeSubmenusInside(subItem);
                }
                return;
            }

            // 2. مین بار کا ڈراپ ڈاؤن ٹرگر یا "مزید..." کا بٹن
            const dropdownTrigger = e.target.closest('.nav-links > .nav-item > .dropdown-trigger, .more-menu-wrapper > .nav-item > .dropdown-trigger');
            if (dropdownTrigger) {
                e.preventDefault();
                e.stopPropagation();

                const item = dropdownTrigger.closest('.nav-item.has-dropdown');
                if (!item) return;

                const isOpen = item.classList.contains('is-open');
                closeAllDesktopDropdowns(item);

                if (!isOpen) {
                    item.classList.add('is-open');
                    dropdownTrigger.setAttribute('aria-expanded', 'true');
                    activeOpenItem = item;
                } else {
                    item.classList.remove('is-open');
                    dropdownTrigger.setAttribute('aria-expanded', 'false');
                    closeSubmenusInside(item);
                    if (activeOpenItem === item) activeOpenItem = null;
                }
            }
        });

        // ڈراپ ڈاؤن کے اندر خالی جگہ پر کلک کرنے سے مینیو بند نہ ہو
        navContainer.addEventListener('click', (e) => {
            if (e.target.closest('.dropdown-menu') && !e.target.closest('a[href]')) {
                e.stopPropagation();
            }
        });

        document.addEventListener('click', (e) => {
            if (!activeOpenItem) return;
            if (!e.target.closest('.desktop-nav-zone')) {
                closeAllDesktopDropdowns(null);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && activeOpenItem) {
                closeAllDesktopDropdowns(null);
            }
        });
    })();

    // --- D. MOBILE MENU LOGIC (صرف موبائل مینیو کھلے ہونے پر نیچے کی باڈی پر کلک/ٹیب روکنا) ---
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileDropdown = document.getElementById('mobileDropdownMenu');
    const mobileBackdrop = document.getElementById('mobileBackdrop');
    const pageBodyTargets = document.querySelectorAll('main, section, footer');
    let isMobileOpen = false;
    let backdropTimer = null;

    const setBodyInteractive = (interactive) => {
        const lockBody = !interactive && window.innerWidth <= NAV_CONFIG.mobileBreakpoint;

        pageBodyTargets.forEach(el => {
            el.style.pointerEvents = lockBody ? 'none' : '';
            if ('inert' in el) {
                el.inert = lockBody;
            }
        });
    };

    const setMobileOpen = (open) => {
        isMobileOpen = open;
        if (mobileMenuBtn) {
            mobileMenuBtn.classList.toggle('is-active', open);
            mobileMenuBtn.setAttribute('aria-expanded', String(open));
            mobileMenuBtn.setAttribute('aria-label', open ? 'مینو بند کریں' : 'مینو کھولیں');
        }
        if (mobileDropdown) {
            mobileDropdown.classList.toggle('is-open', open);
            mobileDropdown.setAttribute('aria-hidden', String(!open));
        }
        if (mobileBackdrop) {
            clearTimeout(backdropTimer);
            if (open) {
                mobileBackdrop.hidden = false;
                mobileBackdrop.style.pointerEvents = 'auto';
                requestAnimationFrame(() => mobileBackdrop.classList.add('is-open'));
            } else {
                mobileBackdrop.classList.remove('is-open');
                backdropTimer = setTimeout(() => {
                    if (!isMobileOpen) {
                        mobileBackdrop.hidden = true;
                        mobileBackdrop.style.pointerEvents = '';
                    }
                }, 220);
            }
        }

        setBodyInteractive(!open);
    };

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setMobileOpen(!isMobileOpen);
        });
    }

    if (mobileBackdrop) {
        mobileBackdrop.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setMobileOpen(false);
        });
    }

    if (mobileDropdown) {
        mobileDropdown.addEventListener('click', (e) => {
            if (e.target.closest('a.mobile-link') && isMobileOpen) {
                setMobileOpen(false);
            }
        });
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth > NAV_CONFIG.mobileBreakpoint && isMobileOpen) {
            setMobileOpen(false);
        } else if (!isMobileOpen) {
            setBodyInteractive(true);
        }
    }, { passive: true });

    // --- E. MOBILE SUBMENU TOGGLE (Grid Accordion) ---
    document.querySelectorAll('.mobile-submenu-toggle').forEach(toggle => {
        toggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const group = toggle.closest('.mobile-group');
            if (!group) return;

            const isOpen = group.classList.contains('is-open');

            document.querySelectorAll('.mobile-group.is-open').forEach(g => {
                if (g !== group) {
                    g.classList.remove('is-open');
                    const t = g.querySelector('.mobile-submenu-toggle');
                    if (t) t.setAttribute('aria-expanded', 'false');
                }
            });

            group.classList.toggle('is-open', !isOpen);
            toggle.setAttribute('aria-expanded', String(!isOpen));
        });
    });

});

// ===== ULTRA-SMOOTH ZERO-JITTER 2PX RTL HEADER SCROLL PROGRESS BAR =====
(function initHeaderScrollProgressBar() {
    if (window.__fhHeaderProgressInit) return;
    window.__fhHeaderProgressInit = true;

    const BAR_ID = 'fh-header-scroll-progress';
    let progressTrack = null;
    let progressFill = null;
    let rafId = null;
    let metricsDirty = true;
    let maxScrollable = 0;
    let lastRatio = -1;

    function createProgressBar() {
        const header = document.querySelector('header.navbar, header, .navbar');
        if (!header) return null;

        let track = document.getElementById(BAR_ID);
        if (!track) {
            track = document.createElement('div');
            track.id = BAR_ID;
            track.setAttribute('role', 'progressbar');
            track.setAttribute('aria-label', 'صفحہ پڑھنے کی پیش رفت');
            track.setAttribute('aria-valuemin', '0');
            track.setAttribute('aria-valuemax', '100');
            track.setAttribute('aria-valuenow', '0');

            track.style.cssText = [
                'position:absolute',
                'left:0',
                'right:0',
                'bottom:0',
                'height:2px',
                'width:100%',
                'background:rgba(184,134,107,0.18)',
                'overflow:hidden',
                'pointer-events:none',
                'z-index:1050',
                'direction:rtl',
                'contain:strict'
            ].join(';');

            const fill = document.createElement('div');
            fill.className = 'fh-header-progress-fill';
            fill.style.cssText = [
                'width:100%',
                'height:100%',
                'background:var(--gradient-main, linear-gradient(270deg, #6B4423 0%, #8B5E3C 50%, #B8866B 100%))',
                'box-shadow:0 0 6px rgba(107,68,35,0.28)',
                'transform-origin:right center',
                'transform:scale3d(0,1,1)',
                'will-change:transform',
                'backface-visibility:hidden'
            ].join(';');

            track.appendChild(fill);
            header.appendChild(track);
        }

        const headerPos = window.getComputedStyle(header).position;
        if (headerPos === 'static') {
            header.style.position = 'relative';
        }

        progressTrack = track;
        progressFill = track.querySelector('.fh-header-progress-fill') || track.firstElementChild;
        return track;
    }

    function computeMaxScrollable() {
        const docEl = document.documentElement;
        const body = document.body;
        const scrollHeight = Math.max(
            docEl ? docEl.scrollHeight : 0,
            body ? body.scrollHeight : 0
        );
        const clientHeight = window.innerHeight || (docEl ? docEl.clientHeight : 0) || 0;
        maxScrollable = Math.max(0, scrollHeight - clientHeight);
        metricsDirty = false;
    }

    function updateBar() {
        rafId = null;

        if (!progressFill && !createProgressBar()) return;
        if (metricsDirty) computeMaxScrollable();

        const scrollY = Math.max(
            0,
            window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0
        );

        const ratio = maxScrollable > 0
            ? Math.min(1, Math.max(0, scrollY / maxScrollable))
            : 0;

        if (ratio === lastRatio) return;
        lastRatio = ratio;

        progressFill.style.transform = `scale3d(${ratio.toFixed(5)}, 1, 1)`;

        if (progressTrack) {
            progressTrack.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        }
    }

    function requestFrame(markMetricsDirty) {
        if (markMetricsDirty) metricsDirty = true;
        if (!rafId) {
            rafId = requestAnimationFrame(updateBar);
        }
    }

    function init() {
        createProgressBar();
        requestFrame(true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    window.addEventListener('scroll', () => requestFrame(false), { passive: true });
    window.addEventListener('resize', () => requestFrame(true), { passive: true });
    window.addEventListener('load', () => {
        createProgressBar();
        requestFrame(true);
    }, { once: true });

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => requestFrame(true));
    }

    if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(() => requestFrame(true));
        if (document.body) ro.observe(document.body);
    }
})();
