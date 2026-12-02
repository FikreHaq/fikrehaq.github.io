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

    // --- C. DYNAMIC "مزید..." MENU LOGIC ---
    const navbar = document.querySelector('.navbar');
    const navContainer = document.querySelector('.nav-container');
    const desktopNavLinks = document.getElementById('desktopNavLinks');
    const moreMenuContainer = document.getElementById('moreMenuContainer');
    const dynamicMoreMenu = document.getElementById('dynamicMoreMenu');
    const moreMenuDropdown = dynamicMoreMenu ? dynamicMoreMenu.querySelector('.dropdown-menu') : null;
    const logo = document.querySelector('.navbar .logo');
    const navActions = document.querySelector('.nav-actions');
    const btn3d = document.querySelector('.btn-3d');

    // اسکرول پر ہیڈر اسٹیٹ
    const handleNavbarScroll = () => {
        if (!navbar) return;
        navbar.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    handleNavbarScroll();

    let isAdjusting = false;

    const adjustNavbar = () => {
        if (!navContainer || !desktopNavLinks || !moreMenuContainer || !moreMenuDropdown) return;
        if (window.innerWidth <= 1024 || isAdjusting) return;
        
        isAdjusting = true;

        requestAnimationFrame(() => {
            // 1. ری سیٹ: تمام آئٹمز کو واپس مین نیو میں لائیں
            const overflowedItems = Array.from(moreMenuDropdown.querySelectorAll('.nav-item'));
            overflowedItems.forEach(item => {
                item.classList.remove('is-overflowed');
                item.style.removeProperty('display');
                desktopNavLinks.appendChild(item);
            });
            moreMenuContainer.style.display = 'none';

            // تھوڑا انتظار کریں تاکہ DOM اپ ڈیٹ ہو
            requestAnimationFrame(() => {
                // 2. جگہ کی پیمائش
                const containerWidth = navContainer.offsetWidth;
                const logoWidth = logo ? logo.offsetWidth : 0;
                const actionsWidth = navActions ? navActions.offsetWidth : 0;
                const btn3dWidth = btn3d ? btn3d.offsetWidth : 0;
                const gap = 16;
                const padding = 60; // حفاظتی بفر
                
                const availableWidth = containerWidth - logoWidth - actionsWidth - btn3dWidth - padding - (gap * 2);

                // 3. تمام آئٹمز کی چوڑائی ناپیں
                const items = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
                let currentWidth = 0;
                let needsMoreMenu = false;
                let itemsToMove = [];

                items.forEach((item) => {
                    if (needsMoreMenu) {
                        itemsToMove.push(item);
                    } else {
                        const itemWidth = item.offsetWidth + gap;
                        if (currentWidth + itemWidth > availableWidth && itemsToMove.length === 0 && items.indexOf(item) > 0) {
                            needsMoreMenu = true;
                            // "مزید..." بٹن کی چوڑائی کا اندازہ (تقریباً 120px)
                            const moreMenuWidth = 120;
                            if (currentWidth + moreMenuWidth + gap > availableWidth) {
                                // اگر "مزید..." بٹن بھی نہیں سما رہا تو پچھلا آئٹم بھی منتقل کریں
                                const prevItem = items[items.indexOf(item) - 1];
                                if (prevItem) {
                                    currentWidth -= (prevItem.offsetWidth + gap);
                                    itemsToMove.push(prevItem);
                                }
                            }
                            itemsToMove.push(item);
                        } else {
                            currentWidth += itemWidth;
                        }
                    }
                });

                // 4. اگر اوورفلو ہے تو آئٹمز منتقل کریں
                if (needsMoreMenu && itemsToMove.length > 0) {
                    itemsToMove.forEach(item => {
                        // پہلے DOM میں منتقل کریں
                        moreMenuDropdown.appendChild(item);
                        // پھر کلاس ہٹائیں تاکہ !important والا display:none اثر انداز نہ ہو
                        item.classList.remove('is-overflowed');
                        item.style.removeProperty('display');
                    });
                    moreMenuContainer.style.display = 'flex';
                }

                isAdjusting = false;
            });
        });
    };

    // Resize پر ایڈجسٹ کریں
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(adjustNavbar, 100);
    });

    // ابتدائی سیٹ اپ (تھوڑی دیری سے تاکہ فونٹس لوڈ ہو جائیں)
    setTimeout(adjustNavbar, 50);
    window.addEventListener('load', adjustNavbar);

    // --- D. DROPDOWN & SUBMENU LOGIC (Event Delegation) ---
    if (navContainer) {
        navContainer.addEventListener('click', (e) => {
            const trigger = e.target.closest('.dropdown-trigger, .submenu-trigger');
            if (!trigger) return;

            e.preventDefault();
            e.stopPropagation();

            const item = trigger.closest('.nav-item, .dropdown-item');
            const isSubmenu = trigger.classList.contains('submenu-trigger');
            const isOpen = item.classList.contains(isSubmenu ? 'is-sub-open' : 'is-open');

            // دوسرے مینیوز بند کریں
            if (!isOpen) {
                const scope = isSubmenu ? (item.closest('.dropdown-menu') || document) : document;
                scope.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
                    el.classList.remove('is-open', 'is-sub-open');
                    const t = el.querySelector('.dropdown-trigger, .submenu-trigger');
                    if (t) t.setAttribute('aria-expanded', 'false');
                });
            }

            // موجودہ مینیو ٹوگل کریں
            item.classList.toggle(isSubmenu ? 'is-sub-open' : 'is-open', !isOpen);
            trigger.setAttribute('aria-expanded', String(!isOpen));

            // سب مینیو کی پوزیشننگ
            if (isSubmenu && !isOpen) {
                const submenuList = item.querySelector('.submenu-list');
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
        });
    }

    // باہر کلک کرنے پر بند کریں
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.nav-item')) {
            document.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
                el.classList.remove('is-open', 'is-sub-open');
                const t = el.querySelector('.dropdown-trigger, .submenu-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
            });
        }
    });

    // Escape کلید
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
                el.classList.remove('is-open', 'is-sub-open');
                const t = el.querySelector('.dropdown-trigger, .submenu-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
            });
        }
    });

    // --- E. MOBILE MENU LOGIC ---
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
            if (e.target.closest('a.mobile-link') && isMobileOpen) {
                setMobileOpen(false);
            }
        });
    }

});
