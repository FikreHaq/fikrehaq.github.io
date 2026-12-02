// ===== 1. DOM CONTENT LOADED (UI Logic) =====
document.addEventListener('DOMContentLoaded', function () {

    // --- A. SMOOTH REVEAL ON SCROLL ---
    const cards = document.querySelectorAll('.cat-card, .scholar-card, .bayan-item, .stat-box');
    
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(e => {
                if (e.isIntersecting) {
                    e.target.style.opacity = '1';
                    e.target.style.transform = 'translateY(0)';
                    obs.unobserve(e.target);
                }
            });
        }, { threshold: 0.05, rootMargin: '50px' });

        cards.forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px)';
            el.style.transition = 'opacity 0.5s ease-out, transform 0.5s ease-out';
            observer.observe(el);
        });
    } else {
        cards.forEach(el => {
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        });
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

    function setButtonDirection(dir) {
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

    function handleScrollBehavior() {
        const currentScrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
        const windowHeight = window.innerHeight || document.documentElement.clientHeight;
        const fullHeight = Math.max(
            document.body.scrollHeight,
            document.documentElement.scrollHeight
        );

        if (fullHeight <= windowHeight + 100) {
            scrollBtn.classList.remove('show');
            return;
        }

        if (currentScrollY <= 15) {
            setButtonDirection('down');
        } else if (currentScrollY + windowHeight >= fullHeight - 15) {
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

    window.addEventListener('scroll', handleScrollBehavior, { passive: true });

    scrollBtn.addEventListener('click', function (e) {
        e.preventDefault();
        const fullHeight = Math.max(
            document.body.scrollHeight,
            document.documentElement.scrollHeight
        );

        if (scrollDirection === 'down') {
            window.scrollTo({ top: fullHeight, behavior: 'smooth' });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // --- C. SMART RESPONSIVE "مزید..." MENU (Crash-Proof) ---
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
        const MORE_BUTTON_WIDTH = 130;
        const SAFETY_PADDING = 24;

        let moreMenuWrapper = null;
        let moreMenuDropdown = null;
        let moreNavItem = null;
        let originalItemsOrder = [];
        let isAdjusting = false;
        let lastLayoutState = null;

        // اسکرول پر ہیڈر اسٹیٹ
        if (navbar) {
            const handleNavbarScroll = () => {
                navbar.classList.toggle('is-scrolled', window.scrollY > 12);
            };
            window.addEventListener('scroll', handleNavbarScroll, { passive: true });
            handleNavbarScroll();
        }

        // اصل ترتیب محفوظ کریں
        function cacheOriginalOrder() {
            originalItemsOrder = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
        }
        cacheOriginalOrder();

        // Dynamic "مزید..." مینیو بنائیں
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

            if (navActions && navActions.parentNode) {
                navActions.parentNode.insertBefore(moreMenuWrapper, navActions);
            } else {
                navContainer.appendChild(moreMenuWrapper);
            }
        }

        // Dynamic "مزید..." مینیو ہٹائیں
        function destroyMoreMenuStructure() {
            if (moreMenuWrapper && moreMenuWrapper.parentNode) {
                moreMenuWrapper.parentNode.removeChild(moreMenuWrapper);
            }
            moreMenuWrapper = null;
            moreMenuDropdown = null;
            moreNavItem = null;
        }

        // دستیاب چوڑائی
        function getAvailableWidth() {
            const containerWidth = navContainer.offsetWidth;
            const logoWidth = logo ? logo.offsetWidth : 0;
            const actionsWidth = navActions ? navActions.offsetWidth : 0;
            const btn3dWidth = btn3d ? btn3d.offsetWidth : 0;
            
            return containerWidth - logoWidth - actionsWidth - btn3dWidth - SAFETY_PADDING - (GAP * 3);
        }

        // تمام آئٹمز کو اصل ترتیب میں واپس لائیں
        function restoreAllItems() {
            if (moreMenuDropdown) {
                const movedItems = Array.from(moreMenuDropdown.querySelectorAll('.nav-item'));
                movedItems.forEach(item => {
                    desktopNavLinks.appendChild(item);
                });
            }

            originalItemsOrder.forEach(item => {
                if (item.parentNode !== desktopNavLinks) {
                    desktopNavLinks.appendChild(item);
                }
            });
        }

        // مین ایڈجسٹ فنکشن (Crash-Proof)
        function adjustNavbar() {
            if (isAdjusting) return;
            
            // موبائل ہو تو سب ری سیٹ
            if (window.innerWidth <= BREAKPOINT) {
                if (moreMenuWrapper) {
                    isAdjusting = true;
                    restoreAllItems();
                    destroyMoreMenuStructure();
                    lastLayoutState = 'mobile';
                    isAdjusting = false;
                }
                return;
            }

            const currentWidth = navContainer.offsetWidth;
            const currentItemsCount = originalItemsOrder.length;
            const currentStateKey = `${currentWidth}-${currentItemsCount}`;
            
            if (lastLayoutState === currentStateKey) {
                return;
            }

            isAdjusting = true;

            try {
                restoreAllItems();
                destroyMoreMenuStructure();

                requestAnimationFrame(() => {
                    try {
                        const availableWidth = getAvailableWidth();
                        const items = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
                        
                        if (items.length === 0) {
                            lastLayoutState = currentStateKey;
                            isAdjusting = false;
                            return;
                        }

                        let currentWidthUsed = 0;
                        let visibleItems = [];
                        let overflowItems = [];

                        for (let i = 0; i < items.length; i++) {
                            const item = items[i];
                            const itemWidth = item.offsetWidth + GAP;

                            if (i === 0) {
                                visibleItems.push(item);
                                currentWidthUsed += itemWidth;
                                continue;
                            }

                            const remainingAfterThis = items.length - i - 1;
                            const needMoreButtonAfter = remainingAfterThis > 0;
                            const spaceNeededForMoreButton = needMoreButtonAfter ? (MORE_BUTTON_WIDTH + GAP) : 0;

                            if (currentWidthUsed + itemWidth + spaceNeededForMoreButton <= availableWidth) {
                                visibleItems.push(item);
                                currentWidthUsed += itemWidth;
                            } else {
                                if (currentWidthUsed + MORE_BUTTON_WIDTH + GAP <= availableWidth) {
                                    overflowItems.push(item);
                                } else {
                                    const lastVisible = visibleItems.pop();
                                    currentWidthUsed -= (lastVisible.offsetWidth + GAP);
                                    overflowItems.unshift(lastVisible);
                                    overflowItems.push(item);
                                }
                            }
                        }

                        if (overflowItems.length > 0) {
                            createMoreMenuStructure();
                            overflowItems.forEach(item => {
                                moreMenuDropdown.appendChild(item);
                            });
                        }

                        lastLayoutState = currentStateKey;
                    } catch (err) {
                        console.warn('adjustNavbar inner error:', err);
                    } finally {
                        isAdjusting = false;
                    }
                });
            } catch (err) {
                console.warn('adjustNavbar error:', err);
                isAdjusting = false;
            }
        }

        // Debounced Resize Handler
        let resizeTimer = null;
        function handleResize() {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                adjustNavbar();
            }, 150);
        }

        window.addEventListener('resize', handleResize, { passive: true });

        // ابتدائی ایڈجسٹمنٹ
        function initialAdjust() {
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(() => {
                    setTimeout(adjustNavbar, 100);
                });
            } else {
                setTimeout(adjustNavbar, 100);
            }
        }

        if (document.readyState === 'complete') {
            initialAdjust();
        } else {
            window.addEventListener('load', initialAdjust);
        }

        setTimeout(adjustNavbar, 200);

// ============================================================
        // 🔧 ڈیسک ٹاپ + "مزید..." ڈراپ ڈاؤن اور سب مینیو ٹوگل
        // ============================================================
        
        // تمام ڈیسک ٹاپ ڈراپ ڈاؤن ٹرگرز کے لیے مشترکہ selector
        // (یہ desktopNavLinks اور more-menu-wrapper دونوں کو کور کرتا ہے)
        const allDesktopDropdownTriggers = '.nav-links .dropdown-trigger, .more-menu-wrapper .dropdown-trigger';
        const allDesktopContainers = '#desktopNavLinks, .more-menu-wrapper';

        navContainer.addEventListener('click', (e) => {
            // 1. سب مینیو ٹرگر (عقائد و کلام، اصلاحی مجالس وغیرہ)
            const submenuTrigger = e.target.closest('.submenu-trigger');
            if (submenuTrigger) {
                e.preventDefault();
                e.stopPropagation();

                const subItem = submenuTrigger.closest('.dropdown-item.has-submenu');
                if (!subItem) return;

                const isOpen = subItem.classList.contains('is-sub-open');

                // اسی ڈراپ ڈاؤن کے دوسرے سب مینیوز بند کریں
                const parentDropdown = subItem.closest('.dropdown-menu');
                if (parentDropdown) {
                    parentDropdown.querySelectorAll('.dropdown-item.is-sub-open').forEach(el => {
                        if (el !== subItem) {
                            el.classList.remove('is-sub-open');
                            const t = el.querySelector('.submenu-trigger');
                            if (t) t.setAttribute('aria-expanded', 'false');
                        }
                    });
                }

                // موجودہ سب مینیو ٹوگل کریں
                subItem.classList.toggle('is-sub-open', !isOpen);
                submenuTrigger.setAttribute('aria-expanded', String(!isOpen));

                // سب مینیو کی پوزیشننگ
                if (!isOpen) {
                    const submenuList = subItem.querySelector('.submenu-list');
                    if (submenuList) {
                        requestAnimationFrame(() => {
                            const rect = submenuList.getBoundingClientRect();
                            if (rect.left < 10) {
                                submenuList.classList.add('open-left');
                            } else {
                                submenuList.classList.remove('open-left');
                            }
                        });
                    }
                }
                return;
            }

            // 2. ڈیسک ٹاپ ڈراپ ڈاؤن ٹرگر (زمرہ جات، "مزید..." وغیرہ)
            const dropdownTrigger = e.target.closest(allDesktopDropdownTriggers);
            if (dropdownTrigger) {
                e.preventDefault();
                e.stopPropagation();

                const item = dropdownTrigger.closest('.nav-item.has-dropdown');
                if (!item) return;

                const isOpen = item.classList.contains('is-open');

                // تمام ڈیسک ٹاپ ڈراپ ڈاؤنز بند کریں (desktopNavLinks + more-menu-wrapper دونوں میں)
                document.querySelectorAll(allDesktopContainers).forEach(container => {
                    container.querySelectorAll('.nav-item.is-open').forEach(el => {
                        if (el !== item) {
                            el.classList.remove('is-open');
                            const t = el.querySelector('.dropdown-trigger');
                            if (t) t.setAttribute('aria-expanded', 'false');
                            el.querySelectorAll('.dropdown-item.is-sub-open').forEach(sub => {
                                sub.classList.remove('is-sub-open');
                                const st = sub.querySelector('.submenu-trigger');
                                if (st) st.setAttribute('aria-expanded', 'false');
                            });
                        }
                    });
                });

                // موجودہ ڈراپ ڈاؤن ٹوگل کریں
                item.classList.toggle('is-open', !isOpen);
                dropdownTrigger.setAttribute('aria-expanded', String(!isOpen));

                // بند کرتے وقت اندر کے سب مینیوز بھی بند کریں
                if (isOpen) {
                    item.querySelectorAll('.dropdown-item.is-sub-open').forEach(sub => {
                        sub.classList.remove('is-sub-open');
                        const st = sub.querySelector('.submenu-trigger');
                        if (st) st.setAttribute('aria-expanded', 'false');
                    });
                }
                return;
            }
        });

        // باہر کلک پر تمام ڈیسک ٹاپ ڈراپ ڈاؤنز بند کریں
        document.addEventListener('click', (e) => {
            // اگر کلک desktopNavLinks یا more-menu-wrapper کے باہر ہے
            if (!e.target.closest('#desktopNavLinks') && !e.target.closest('.more-menu-wrapper')) {
                document.querySelectorAll(allDesktopContainers).forEach(container => {
                    container.querySelectorAll('.nav-item.is-open').forEach(el => {
                        el.classList.remove('is-open');
                        const t = el.querySelector('.dropdown-trigger');
                        if (t) t.setAttribute('aria-expanded', 'false');
                        el.querySelectorAll('.dropdown-item.is-sub-open').forEach(sub => {
                            sub.classList.remove('is-sub-open');
                            const st = sub.querySelector('.submenu-trigger');
                            if (st) st.setAttribute('aria-expanded', 'false');
                        });
                    });
                });
            }
        });

        // Escape کلید سے ڈیسک ٹاپ ڈراپ ڈاؤنز بند کریں
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                desktopNavLinks.querySelectorAll('.nav-item.is-open, .dropdown-item.is-sub-open').forEach(el => {
                    el.classList.remove('is-open', 'is-sub-open');
                    const t = el.querySelector('.dropdown-trigger, .submenu-trigger');
                    if (t) t.setAttribute('aria-expanded', 'false');
                });
            }
        });
        // ============================================================
        // 🔧 نیا اضافہ یہاں تک ختم
        // ============================================================

    })();

    // --- D. MOBILE MENU LOGIC ---
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileDropdown = document.getElementById('mobileDropdownMenu');
    const mobileBackdrop = document.getElementById('mobileBackdrop');
    let isMobileOpen = false;
    let backdropTimer = null;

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
                requestAnimationFrame(() => mobileBackdrop.classList.add('is-open'));
            } else {
                mobileBackdrop.classList.remove('is-open');
                backdropTimer = setTimeout(() => {
                    if (!isMobileOpen) mobileBackdrop.hidden = true;
                }, 240);
            }
        }
    };

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setMobileOpen(!isMobileOpen);
        });
    }

    if (mobileBackdrop) {
        mobileBackdrop.addEventListener('click', () => setMobileOpen(false));
    }

    if (mobileDropdown) {
        mobileDropdown.addEventListener('click', (e) => {
            // لنک پر کلک کرنے پر مینیو بند ہو
            if (e.target.closest('a.mobile-link') && isMobileOpen) {
                setMobileOpen(false);
            }
        });
    }

    // ============================================================
    // 🔧 نیا اضافہ: موبائل سب مینیو ٹوگل (Grid Accordion)
    // ============================================================
    document.querySelectorAll('.mobile-submenu-toggle').forEach(toggle => {
        toggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const group = toggle.closest('.mobile-group');
            if (!group) return;

            const isOpen = group.classList.contains('is-open');

            // Accordion effect: دوسرے گروپس بند کریں (اختیاری — اگر ایک سے زیادہ کھلے رکھنے ہوں تو یہ حصہ ہٹا دیں)
            document.querySelectorAll('.mobile-group.is-open').forEach(g => {
                if (g !== group) {
                    g.classList.remove('is-open');
                    const t = g.querySelector('.mobile-submenu-toggle');
                    if (t) t.setAttribute('aria-expanded', 'false');
                }
            });

            // موجودہ گروپ ٹوگل کریں
            group.classList.toggle('is-open', !isOpen);
            toggle.setAttribute('aria-expanded', String(!isOpen));
        });
    });
    // ============================================================
    // 🔧 نیا اضافہ یہاں تک ختم
    // ============================================================

});
