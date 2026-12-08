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
        // Fallback for older browsers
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

        // اگر پیج سکرول کے قابل نہیں تو بٹن چھپا دیں
        if (fullHeight <= windowHeight + 100) {
            scrollBtn.classList.remove('show');
            return;
        }

        // سکرول کی سمت کا تعین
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

        // 3 سیکنڈ بعد بٹن خودکار طور پر چھپ جائے
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            scrollBtn.classList.remove('show');
        }, 3000);
    }

    // Passive event listener for better scroll performance
    window.addEventListener('scroll', handleScrollBehavior, { passive: true });

    // بٹن پر کلک کرنے کا ایکشن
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

});

// ===== صرف لانگ پریس پر ٹیکسٹ سلیکشن کی اجازت دینا (عام ٹچ/اسکرول پر بند) =====
(function () {
    let pressTimer = null;
    let startX = 0;
    let startY = 0;

    document.addEventListener('touchstart', function (e) {
        if (e.target.closest('input, textarea, a, button')) return;

        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;

        pressTimer = setTimeout(function () {
            document.body.style.webkitUserSelect = 'text';
            document.body.style.userSelect = 'text';
        }, 950); // 950 ملی سیکنڈ دبا کر رکھنے پر سلیکشن کھلے گی
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
        if (!pressTimer) return;
        const touch = e.touches[0];
        if (Math.abs(touch.clientX - startX) > 8 || Math.abs(touch.clientY - startY) > 8) {
            clearTimeout(pressTimer);
            pressTimer = null;
        }
    }, { passive: true });

    document.addEventListener('touchend', function () {
        clearTimeout(pressTimer);
        pressTimer = null;
        setTimeout(function () {
            if (!window.getSelection || window.getSelection().toString() === '') {
                document.body.style.webkitUserSelect = 'none';
                document.body.style.userSelect = 'none';
            }
        }, 150);
    }, { passive: true });
})();

// ===== HEADER BOTTOM 2PX RTL THEME SCROLL PROGRESS BAR =====
(function initHeaderScrollProgressBar() {
    if (window.__fhHeaderProgressInit) return;
    window.__fhHeaderProgressInit = true;

    const BAR_ID = 'fh-header-scroll-progress';
    let progressTrack = null;
    let progressFill = null;
    let rafId = null;
    let maxScrollable = 0;
    let lastProgress = -1;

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
                'direction:rtl'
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
                'transition:transform 70ms linear'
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

    function recalculateMetrics() {
        const docEl = document.documentElement;
        const body = document.body;
        const scrollHeight = Math.max(
            docEl ? docEl.scrollHeight : 0,
            body ? body.scrollHeight : 0
        );
        const clientHeight = window.innerHeight || (docEl ? docEl.clientHeight : 0) || 0;
        maxScrollable = Math.max(0, scrollHeight - clientHeight);
    }

    function renderProgress() {
        rafId = null;
        if (!progressFill) {
            if (!createProgressBar()) return;
        }

        const scrollY = Math.max(
            0,
            window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0
        );

        let ratio = 0;
        if (maxScrollable > 0) {
            ratio = Math.min(1, Math.max(0, scrollY / maxScrollable));
        }

        if (Math.abs(ratio - lastProgress) < 0.0005 && ratio !== 0 && ratio !== 1) {
            return;
        }
        lastProgress = ratio;

        progressFill.style.transform = `scale3d(${ratio.toFixed(4)}, 1, 1)`;

        if (progressTrack) {
            const percent = Math.round(ratio * 100);
            progressTrack.setAttribute('aria-valuenow', String(percent));
        }
    }

    function scheduleUpdate(recalcFirst) {
        if (recalcFirst) {
            recalculateMetrics();
        }
        if (!rafId) {
            rafId = requestAnimationFrame(renderProgress);
        }
    }

    function boot() {
        createProgressBar();
        recalculateMetrics();
        renderProgress();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }

    window.addEventListener('scroll', () => scheduleUpdate(false), { passive: true });
    window.addEventListener('resize', () => scheduleUpdate(true), { passive: true });
    window.addEventListener('load', () => {
        createProgressBar();
        scheduleUpdate(true);
    }, { once: true });

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => scheduleUpdate(true));
    }

    if ('ResizeObserver' in window) {
        const resizeObserver = new ResizeObserver(() => scheduleUpdate(true));
        if (document.body) {
            resizeObserver.observe(document.body);
        }
        if (document.documentElement) {
            resizeObserver.observe(document.documentElement);
        }
    }
})();
