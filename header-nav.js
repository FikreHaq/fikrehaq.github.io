document.addEventListener('DOMContentLoaded', () => {
  const navbar = document.querySelector('.navbar');
  const navContainer = document.querySelector('.nav-container');
  const desktopNavLinks = document.getElementById('desktopNavLinks');
  const moreMenuContainer = document.getElementById('moreMenuContainer');
  const dynamicMoreMenu = document.getElementById('dynamicMoreMenu');
  const moreMenuDropdown = dynamicMoreMenu?.querySelector('.dropdown-menu');
  const logo = document.querySelector('.logo');
  const navActions = document.querySelector('.nav-actions');

  // اسکرول پر ہیڈر اسٹیٹ
  const handleScroll = () => {
    if (!navbar) return;
    navbar.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // ===== ڈائنامک "مزید..." مینیو ہینڈلر (بہتر کارکردگی) =====
  let isAdjusting = false;

  const adjustNavbar = () => {
    if (window.innerWidth <= 1024 || isAdjusting) return;
    isAdjusting = true;

    requestAnimationFrame(() => {
      // 1. ری سیٹ: تمام آئٹمز کو واپس مین نیو میں لائیں
      document.querySelectorAll('.nav-item.is-overflowed').forEach(item => {
        item.classList.remove('is-overflowed');
        desktopNavLinks.appendChild(item); // DOM میں واپس منتقل کریں (بغیر کلون کیے)
      });
      moreMenuContainer.style.display = 'none';
      if (moreMenuDropdown) moreMenuDropdown.innerHTML = '';

      // 2. جگہ کی پیمائش
      const containerWidth = navContainer.offsetWidth;
      const logoWidth = logo ? logo.offsetWidth : 0;
      const actionsWidth = navActions ? navActions.offsetWidth : 0;
      const availableWidth = containerWidth - logoWidth - actionsWidth - 40; // 40px حفاظتی بفر

      let currentWidth = 0;
      const gap = 16; // 1rem gap
      let needsMoreMenu = false;

      // 3. اوورفلو چیک کریں
      const items = Array.from(desktopNavLinks.querySelectorAll('.nav-item'));
      items.forEach((item, index) => {
        if (needsMoreMenu) {
          item.classList.add('is-overflowed');
          if (moreMenuDropdown) {
            moreMenuDropdown.appendChild(item); // DOM نوڈ کو منتقل کریں (Event listeners محفوظ رہیں گے)
            item.style.display = 'block'; // مینیو کے اندر نظر آنے کے لیے
          }
        } else {
          currentWidth += item.offsetWidth + gap;
          if (currentWidth > availableWidth && index > 0) {
            needsMoreMenu = true;
            // موجودہ آئٹم جو فٹ نہیں ہوا، اسے بھی منتقل کریں
            item.classList.add('is-overflowed');
            if (moreMenuDropdown) {
              moreMenuDropdown.appendChild(item);
              item.style.display = 'block';
            }
          }
        }
      });

      // 4. اگر "مزید..." مینیو فعال ہے تو اسے دکھائیں
      if (needsMoreMenu && moreMenuDropdown && moreMenuDropdown.children.length > 0) {
        moreMenuContainer.style.display = 'flex';
      }

      isAdjusting = false;
    });
  };

  // ResizeObserver کی بجائے ہلکا پھلکا debounce استعمال کریں
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(adjustNavbar, 100);
  });
  
  // ابتدائی سیٹ اپ
  adjustNavbar();

  // ===== ڈراپ ڈاؤن اور سب مینیو لاجک (Event Delegation) =====
  // Event Delegation استعمال کرنے سے DOM میں آئٹم منتقل ہونے پر بھی کلکس کام کرتے ہیں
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
      const scope = isSubmenu ? item.closest('.dropdown-menu') || document : document;
      scope.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
        el.classList.remove('is-open', 'is-sub-open');
        el.querySelector('.dropdown-trigger, .submenu-trigger')?.setAttribute('aria-expanded', 'false');
      });
    }

    // موجودہ مینیو ٹوگل کریں
    item.classList.toggle(isSubmenu ? 'is-sub-open' : 'is-open', !isOpen);
    trigger.setAttribute('aria-expanded', String(!isOpen));

    // سب مینیو کی پوزیشننگ (RTL کے لیے)
    if (!isSubmenu) return;
    const submenuList = item.querySelector('.submenu-list');
    if (submenuList && !isOpen) {
      requestAnimationFrame(() => {
        const rect = submenuList.getBoundingClientRect();
        if (rect.left < 10) { // اگر بائیں جانب جگہ نہ ہو
          submenuList.classList.add('open-left');
        } else {
          submenuList.classList.remove('open-left');
        }
      });
    }
  });

  // باہر کلک کرنے پر بند کریں
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.nav-item')) {
      document.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
        el.classList.remove('is-open', 'is-sub-open');
        el.querySelector('.dropdown-trigger, .submenu-trigger')?.setAttribute('aria-expanded', 'false');
      });
    }
  });

  // ===== موبائل مینیو لاجک =====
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

  // موبائل سب مینیو اینیمیٹڈ ٹوگل
  document.querySelectorAll('.mobile-submenu-toggle').forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const group = toggle.closest('.mobile-group');
      const isOpen = group.classList.contains('is-open');
      
      // دوسرے گروپس بند کریں (Accordion effect - اختیاری، اگر چاہیں تو ہٹا دیں)
      document.querySelectorAll('.mobile-group.is-open').forEach(g => {
        if (g !== group) {
          g.classList.remove('is-open');
          g.querySelector('.mobile-submenu-toggle').setAttribute('aria-expanded', 'false');
        }
      });

      group.classList.toggle('is-open', !isOpen);
      toggle.setAttribute('aria-expanded', String(!isOpen));
    });
  });

  // موبائل لنک پر کلک کرنے پر مینیو بند ہو
  if (mobileDropdown) {
    mobileDropdown.addEventListener('click', (e) => {
      if (e.target.closest('a.mobile-link') && isMobileOpen) {
        setMobileOpen(false);
      }
    });
  }

  // Escape کلید
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.is-open, .is-sub-open').forEach(el => {
        el.classList.remove('is-open', 'is-sub-open');
        el.querySelector('.dropdown-trigger, .submenu-trigger')?.setAttribute('aria-expanded', 'false');
      });
      if (isMobileOpen) setMobileOpen(false);
    }
  });
});
