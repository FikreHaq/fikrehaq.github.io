// ===== 1. DOM CONTENT LOADED (Ultra-Fast & Layout-Safe UI Logic) =====
document.addEventListener('DOMContentLoaded', function () {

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

    // --- C. SMART RESPONSIVE "مزید..." MENU (Layout-Safe & Always Accessible) ---
    (function initSmartMoreMenu() {
        const navbar = document.querySelector('.navbar');
        const navContainer = document.querySelector('.nav-container');
        const desktopNavLinks = document.getElementById('desktopNavLinks');
        const logo = document.querySelector('.navbar .logo');
        const navActions = document.querySelector('.nav-actions');
        const btn3d = document.querySelector('.navbar .btn-3d');

        if (!navContainer || !desktopNavLinks) return;

        const BREAKPOINT = 750;
        const GAP = 8;
        const MORE_BUTTON_WIDTH = 136;
        const SAFETY_PADDING = 20;

        let desktopNavGroup = document.querySelector('.desktop-nav-group');
        if (!desktopNavGroup) {
            desktopNavGroup = document.createElement('div');
            desktopNavGroup.className = 'desktop-nav-group';
            desktopNavLinks.parentNode.insertBefore(desktopNavGroup, desktopNavLinks);
            desktopNavGroup.appendChild(desktopNavLinks);
        }

        let moreMenuWrapper = null;
        let moreMenuDropdown = null;
        let moreNavItem = null;
        let originalItemsOrder = [];
        let itemWidthsCache = new Map();
        let rafPending = false;
        let lastLayoutState = null;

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

        function cacheOriginalOrderAndWidths() {
            originalItemsOrder = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
            itemWidthsCache.clear();
            originalItemsOrder.forEach(item => {
                itemWidthsCache.set(item, item.offsetWidth || 0);
            });
        }
        cacheOriginalOrderAndWidths();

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
            trigger.innerHTML = '<span>مزید...</span><i class="fas fa-chevron-down caret-icon" aria-hidden="true"></i>';

            moreMenuDropdown = document.createElement('ul');
            moreMenuDropdown.className = 'dropdown-menu';
            moreMenuDropdown.setAttribute('role', 'menu');
            moreMenuDropdown.setAttribute('aria-label', 'مزید روابط');

            moreNavItem.appendChild(trigger);
            moreNavItem.appendChild(moreMenuDropdown);
            moreMenuWrapper.appendChild(moreNavItem);

            desktopNavGroup.appendChild(moreMenuWrapper);
        }

        function destroyMoreMenuStructure() {
            if (moreMenuWrapper && moreMenuWrapper.parentNode) {
                moreMenuWrapper.parentNode.removeChild(moreMenuWrapper);
            }
            moreMenuWrapper = null;
            moreMenuDropdown = null;
            moreNavItem = null;
        }

        function getAvailableWidth() {
            const containerStyles = window.getComputedStyle(navContainer);
            const containerPadX = (parseFloat(containerStyles.paddingLeft) || 0) + (parseFloat(containerStyles.paddingRight) || 0);
            const containerInnerWidth = (navContainer.clientWidth || navContainer.offsetWidth || 0) - containerPadX;

            const groupStyles = window.getComputedStyle(desktopNavGroup);
            const groupStartMargin = (parseFloat(groupStyles.marginInlineStart) || 0) +
                (parseFloat(groupStyles.marginLeft) || 0) +
                (parseFloat(groupStyles.marginRight) || 0);
            // چون margin-inline-start ایک طرف لگتا ہے، اس لیے اصل شروع کا مارجن الگ سے لیں:
            const isRtl = window.getComputedStyle(desktopNavGroup).direction === 'rtl';
            const actualOffset = parseFloat(isRtl ? groupStyles.marginRight : groupStyles.marginLeft) || 0;
            void groupStartMargin;

            const logoWidth = logo ? (logo.offsetWidth || 0) : 0;
            const actionsWidth = navActions ? (navActions.offsetWidth || 0) : 0;
            const btn3dWidth = btn3d ? (btn3d.offsetWidth || 0) : 0;

            return Math.max(
                MORE_BUTTON_WIDTH + 20,
                containerInnerWidth - logoWidth - actualOffset - actionsWidth - btn3dWidth - SAFETY_PADDING - (GAP * 2)
            );
        }

        function restoreAllItems() {
            const fragment = document.createDocumentFragment();
            originalItemsOrder.forEach(item => {
                fragment.appendChild(item);
            });
            desktopNavLinks.appendChild(fragment);
        }

        function adjustNavbar(forceRecalculate) {
            if (window.innerWidth <= BREAKPOINT) {
                if (lastLayoutState !== 'mobile') {
                    restoreAllItems();
                    destroyMoreMenuStructure();
                    lastLayoutState = 'mobile';
                }
                return;
            }

            const currentWidth = navContainer.clientWidth || navContainer.offsetWidth || 0;
            const logoWidth = logo ? (logo.offsetWidth || 0) : 0;
            const currentStateKey = `${currentWidth}-${logoWidth}-${originalItemsOrder.length}`;

            if (!forceRecalculate && lastLayoutState === currentStateKey) {
                return;
            }

            if (rafPending) return;
            rafPending = true;

            requestAnimationFrame(() => {
                try {
                    restoreAllItems();

                    originalItemsOrder.forEach(item => {
                        const w = item.offsetWidth;
                        if (w > 0) itemWidthsCache.set(item, w);
                    });

                    const availableWidth = getAvailableWidth();
                    const items = originalItemsOrder;

                    if (items.length === 0) {
                        destroyMoreMenuStructure();
                        lastLayoutState = currentStateKey;
                        return;
                    }

                    let currentWidthUsed = 0;
                    const visibleItems = [];
                    const overflowItems = [];

                    for (let i = 0; i < items.length; i++) {
                        const item = items[i];
                        const itemWidth = (itemWidthsCache.get(item) || item.offsetWidth || 0) + GAP;

                        const remainingAfterThis = items.length - i - 1;
                        const needMoreButtonAfter = remainingAfterThis > 0;
                        const spaceNeededForMoreButton = needMoreButtonAfter ? (MORE_BUTTON_WIDTH + GAP) : 0;

                        if (currentWidthUsed + itemWidth + spaceNeededForMoreButton <= availableWidth) {
                            visibleItems.push(item);
                            currentWidthUsed += itemWidth;
                        } else if (visibleItems.length === 0) {
                            // اگر پہلا لنک بھی بہت لمبا ہو تو "(مزید...)" کے لیے جگہ چھوڑ کر اسے اوور فلو میں ڈالیں
                            if (itemWidth + MORE_BUTTON_WIDTH + GAP <= availableWidth) {
                                visibleItems.push(item);
                                currentWidthUsed += itemWidth;
                            } else {
                                overflowItems.push(item);
                            }
                        } else if (currentWidthUsed + MORE_BUTTON_WIDTH + GAP <= availableWidth) {
                            overflowItems.push(item);
                        } else if (visibleItems.length > 1) {
                            const lastVisible = visibleItems.pop();
                            currentWidthUsed -= ((itemWidthsCache.get(lastVisible) || lastVisible.offsetWidth || 0) + GAP);
                            overflowItems.unshift(lastVisible);
                            overflowItems.push(item);
                        } else {
                            overflowItems.push(item);
                        }
                    }

                    if (overflowItems.length > 0) {
                        createMoreMenuStructure();
                        const dropFragment = document.createDocumentFragment();
                        overflowItems.forEach(item => dropFragment.appendChild(item));
                        moreMenuDropdown.appendChild(dropFragment);
                    } else {
                        destroyMoreMenuStructure();
                    }

                    lastLayoutState = currentStateKey;
                } catch (err) {
                    console.warn('adjustNavbar error:', err);
                } finally {
                    rafPending = false;
                }
            });
        }

        let resizeTimer = null;
        function handleResize() {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                adjustNavbar(false);
            }, 140);
        }

        window.addEventListener('resize', handleResize, { passive: true });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                cacheOriginalOrderAndWidths();
                adjustNavbar(true);
            });
        }

        if (document.readyState === 'complete') {
            adjustNavbar(true);
        } else {
            window.addEventListener('load', () => adjustNavbar(true), { once: true });
        }

        // ============================================================
        // ڈیسک ٹاپ + "مزید..." ڈراپ ڈاؤن اور سب مینیو ٹوگل
        // ============================================================
        const allDesktopDropdownTriggers = '.nav-links .dropdown-trigger, .more-menu-wrapper .dropdown-trigger';
        let activeOpenItem = null;

        function closeSubmenusInside(item) {
            if (!item) return;
            const openSubs = item.querySelectorAll('.dropdown-item.is-sub-open');
            for (let i = 0; i < openSubs.length; i++) {
                openSubs[i].classList.remove('is-sub-open');
                const st = openSubs[i].querySelector('.submenu-trigger');
                if (st) st.setAttribute('aria-expanded', 'false');
            }
        }

        function closeAllDesktopDropdowns(exceptItem) {
            if (activeOpenItem && activeOpenItem !== exceptItem) {
                activeOpenItem.classList.remove('is-open');
                const t = activeOpenItem.querySelector('.dropdown-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
                closeSubmenusInside(activeOpenItem);
                activeOpenItem = null;
            }
        }

        navContainer.addEventListener('click', (e) => {
            // 1. سب مینیو ٹرگر
            const submenuTrigger = e.target.closest('.submenu-trigger');
            if (submenuTrigger) {
                e.preventDefault();
                e.stopPropagation();

                const subItem = submenuTrigger.closest('.dropdown-item.has-submenu');
                if (!subItem) return;

                const isOpen = subItem.classList.contains('is-sub-open');
                const parentDropdown = subItem.closest('.dropdown-menu');
                if (parentDropdown) {
                    const siblings = parentDropdown.querySelectorAll('.dropdown-item.is-sub-open');
                    for (let i = 0; i < siblings.length; i++) {
                        if (siblings[i] !== subItem) {
                            siblings[i].classList.remove('is-sub-open');
                            const t = siblings[i].querySelector('.submenu-trigger');
                            if (t) t.setAttribute('aria-expanded', 'false');
                        }
                    }
                }

                subItem.classList.toggle('is-sub-open', !isOpen);
                submenuTrigger.setAttribute('aria-expanded', String(!isOpen));

                if (!isOpen) {
                    const submenuList = subItem.querySelector('.submenu-list');
                    if (submenuList) {
                        const rect = submenuList.getBoundingClientRect();
                        submenuList.classList.toggle('open-left', rect.left < 10);
                    }
                }
                return;
            }

            // 2. ڈیسک ٹاپ ڈراپ ڈاؤن ٹرگر
            const dropdownTrigger = e.target.closest(allDesktopDropdownTriggers);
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

        document.addEventListener('click', (e) => {
            if (!activeOpenItem) return;
            if (!e.target.closest('#desktopNavLinks') && !e.target.closest('.more-menu-wrapper')) {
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
        const lockBody = !interactive && window.innerWidth <= 750;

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
        if (window.innerWidth > 750 && isMobileOpen) {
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
