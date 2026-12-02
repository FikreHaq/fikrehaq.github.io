// ===== C. SMART RESPONSIVE "مزید..." MENU (Dynamic, ResizeObserver-based) =====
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
    const MORE_BUTTON_ESTIMATED_WIDTH = 130; // "مزید..." بٹن کی محتاط چوڑائی
    const SAFETY_PADDING = 24; // حفاظتی بفر

    let moreMenuWrapper = null; // Dynamic wrapper
    let moreMenuDropdown = null; // Dynamic dropdown
    let moreNavItem = null; // Dynamic nav-item
    let isAdjusting = false;
    let originalItemsOrder = []; // اصل ترتیب محفوظ رکھنے کے لیے

    // اسکرول پر ہیڈر اسٹیٹ
    const handleNavbarScroll = () => {
        if (!navbar) return;
        navbar.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    handleNavbarScroll();

    // اصل آئٹمز کی ترتیب ایک بار محفوظ کریں
    function cacheOriginalOrder() {
        originalItemsOrder = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
    }
    cacheOriginalOrder();

    // ===== Dynamic "مزید..." مینیو بنائیں =====
    function createMoreMenuStructure() {
        if (moreMenuWrapper) return; // پہلے سے موجود ہے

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

        // navContainer میں desktopNavLinks کے بعد شامل کریں
        navContainer.insertBefore(moreMenuWrapper, navActions);
    }

    // ===== Dynamic "مزید..." مینیو ہٹائیں =====
    function destroyMoreMenuStructure() {
        if (moreMenuWrapper && moreMenuWrapper.parentNode) {
            moreMenuWrapper.parentNode.removeChild(moreMenuWrapper);
        }
        moreMenuWrapper = null;
        moreMenuDropdown = null;
        moreNavItem = null;
    }

    // ===== دستیاب چوڑائی کا حساب =====
    function getAvailableWidth() {
        const containerWidth = navContainer.offsetWidth;
        const logoWidth = logo ? logo.offsetWidth : 0;
        const actionsWidth = navActions ? navActions.offsetWidth : 0;
        const btn3dWidth = btn3d ? btn3d.offsetWidth : 0;
        
        return containerWidth - logoWidth - actionsWidth - btn3dWidth - SAFETY_PADDING - (GAP * 3);
    }

    // ===== تمام آئٹمز کو اصل ترتیب میں واپس لائیں =====
    function restoreAllItems() {
        // پہلے moreMenu سے آئٹمز واپس لائیں
        if (moreMenuDropdown) {
            const movedItems = Array.from(moreMenuDropdown.querySelectorAll('.nav-item'));
            movedItems.forEach(item => {
                desktopNavLinks.appendChild(item);
            });
        }

        // پھر اصل ترتیب کے مطابق ترتیب دیں
        originalItemsOrder.forEach(item => {
            if (item.parentNode !== desktopNavLinks) {
                desktopNavLinks.appendChild(item);
            }
        });
    }

    // ===== مین "ایڈجسٹ" فنکشن =====
    function adjustNavbar() {
        if (isAdjusting) return;
        isAdjusting = true;

        requestAnimationFrame(() => {
            // موبائل ہو تو سب ری سیٹ
            if (window.innerWidth <= BREAKPOINT) {
                restoreAllItems();
                destroyMoreMenuStructure();
                isAdjusting = false;
                return;
            }

            // 1. پہلے سب آئٹمز کو اصل جگہ پر واپس لائیں (تاکہ درست ناپ ہو)
            restoreAllItems();
            destroyMoreMenuStructure();

            // ایک frame انتظار کریں تاکہ DOM اپ ڈیٹ ہو اور چوڑائیاں درست ہوں
            requestAnimationFrame(() => {
                const availableWidth = getAvailableWidth();
                const items = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
                
                if (items.length === 0) {
                    isAdjusting = false;
                    return;
                }

                // 2. ہر آئٹم کی چوڑائی ناپیں اور فٹ ہونے والے آئٹمز الگ کریں
                let currentWidth = 0;
                let visibleItems = [];
                let overflowItems = [];
                let needsMoreMenu = false;

                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    const itemWidth = item.offsetWidth + GAP;

                    // پہلا آئٹم ہمیشہ نظر آنا چاہیے
                    if (i === 0) {
                        visibleItems.push(item);
                        currentWidth += itemWidth;
                        continue;
                    }

                    // اگر یہ آئٹم فٹ ہو رہا ہے تو شامل کریں
                    // لیکن یہ بھی چیک کریں کہ اگر بعد میں آئٹمز بچ جائیں تو "مزید..." بٹن کے لیے جگہ ہو
                    const remainingItems = items.length - i - 1;
                    const willNeedMoreButton = remainingItems > 0 && 
                        (currentWidth + itemWidth > availableWidth);

                    if (!willNeedMoreButton && currentWidth + itemWidth <= availableWidth) {
                        visibleItems.push(item);
                        currentWidth += itemWidth;
                    } else if (willNeedMoreButton) {
                        // "مزید..." بٹن کے لیے جگہ reserve کریں
                        const spaceForMoreButton = availableWidth - currentWidth;
                        if (spaceForMoreButton >= MORE_BUTTON_ESTIMATED_WIDTH + GAP) {
                            // "مزید..." بٹن سما جائے گا، لیکن یہ آئٹم نہیں سما رہا
                            needsMoreMenu = true;
                            overflowItems.push(item);
                        } else {
                            // "مزید..." بٹن بھی نہیں سما رہا، تو پچھلا آئٹم بھی منتقل کریں
                            needsMoreMenu = true;
                            const lastVisible = visibleItems.pop();
                            currentWidth -= (lastVisible.offsetWidth + GAP);
                            overflowItems.unshift(lastVisible);
                            overflowItems.push(item);
                        }
                    } else {
                        // آئٹم فٹ نہیں ہو رہا
                        needsMoreMenu = true;
                        overflowItems.push(item);
                    }
                }

                // 3. اگر کوئی overflow ہے تو "مزید..." مینیو بنائیں
                if (needsMoreMenu && overflowItems.length > 0) {
                    createMoreMenuStructure();
                    overflowItems.forEach(item => {
                        moreMenuDropdown.appendChild(item);
                    });
                }

                isAdjusting = false;
            });
        });
    }

    // ===== ResizeObserver — Flickering سے بچنے کے لیے =====
    let resizeRafId = null;
    const resizeObserver = new ResizeObserver(() => {
        if (resizeRafId) cancelAnimationFrame(resizeRafId);
        resizeRafId = requestAnimationFrame(() => {
            adjustNavbar();
        });
    });

    resizeObserver.observe(navContainer);

    // ونڈو resize پر بھی ایڈجسٹ کریں (کیونکہ ResizeObserver صرف container دیکھتا ہے)
    let windowResizeTimer = null;
    window.addEventListener('resize', () => {
        if (windowResizeTimer) clearTimeout(windowResizeTimer);
        windowResizeTimer = setTimeout(() => {
            adjustNavbar();
        }, 80);
    }, { passive: true });

    // ابتدائی ایڈجسٹمنٹ (فونٹس لوڈ ہونے کے بعد)
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            setTimeout(adjustNavbar, 50);
        });
    } else {
        window.addEventListener('load', () => {
            setTimeout(adjustNavbar, 50);
        });
    }

    // پہلی بار فوری ایڈجسٹ
    setTimeout(adjustNavbar, 100);

    // ===== "مزید..." ڈراپ ڈاؤن ٹوگل (Event Delegation) =====
    document.addEventListener('click', (e) => {
        const trigger = e.target.closest('.more-menu-wrapper .dropdown-trigger');
        if (trigger) {
            e.preventDefault();
            e.stopPropagation();
            
            const item = trigger.closest('.nav-item');
            const isOpen = item.classList.contains('is-open');
            
            item.classList.toggle('is-open', !isOpen);
            trigger.setAttribute('aria-expanded', String(!isOpen));
            return;
        }

        // باہر کلک پر بند کریں
        if (!e.target.closest('.more-menu-wrapper')) {
            document.querySelectorAll('.more-menu-wrapper .is-open').forEach(el => {
                el.classList.remove('is-open');
                const t = el.querySelector('.dropdown-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
            });
        }
    });

    // Escape کلید سے بند کریں
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.more-menu-wrapper .is-open').forEach(el => {
                el.classList.remove('is-open');
                const t = el.querySelector('.dropdown-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
            });
        }
    });

})();
