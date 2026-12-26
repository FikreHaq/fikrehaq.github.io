  (function () {
    const POLICY_VERSION = 'fh_policy_consent_2026_12';
    const backdrop = document.getElementById('fhConsentBackdrop');
    const checkbox = document.getElementById('fhConsentCheckbox');
    const acceptBtn = document.getElementById('fhConsentAcceptBtn');
    const declineBtn = document.getElementById('fhConsentDeclineBtn');
    const noteEl = document.getElementById('fhConsentNote');

    if (!backdrop || !checkbox || !acceptBtn || !declineBtn) return;

    function hasAccepted() {
      try {
        return localStorage.getItem(POLICY_VERSION) === 'accepted';
      } catch (_) {
        return false;
      }
    }

    function openModal() {
      backdrop.hidden = false;
      backdrop.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      backdrop.classList.remove('is-open');
      backdrop.hidden = true;
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }

    if (!hasAccepted()) {
      openModal();
    }

    checkbox.addEventListener('change', function () {
      acceptBtn.disabled = !checkbox.checked;
      if (checkbox.checked && noteEl) noteEl.textContent = '';
    });

    acceptBtn.addEventListener('click', function () {
      if (!checkbox.checked) return;
      try {
        localStorage.setItem(POLICY_VERSION, 'accepted');
      } catch (_) {}
      closeModal();
    });

    declineBtn.addEventListener('click', function () {
      if (noteEl) {
        noteEl.textContent = 'ویب گاہ اور ایپ کے استعمال کے لیے شرائط و ضوابط اور پرائیویسی پالیسی سے اتفاق ضروری ہے۔';
      }
    });
  })();
