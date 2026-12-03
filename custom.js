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
        }, 450); // 450 ملی سیکنڈ دبا کر رکھنے پر سلیکشن کھلے گی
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
