(function () {
  const POLICY_VERSION = 'fh_policy_consent_2026_12_v2';

  function initConsentModal() {
    const backdrop = document.getElementById('fhConsentBackdrop');
    const termsCheckbox = document.getElementById('fhTermsCheckbox');
    const privacyCheckbox = document.getElementById('fhPrivacyCheckbox');
    const acceptBtn = document.getElementById('fhConsentAcceptBtn');
    const declineBtn = document.getElementById('fhConsentDeclineBtn');
    const noteEl = document.getElementById('fhConsentNote');

    if (!backdrop || !termsCheckbox || !privacyCheckbox || !acceptBtn || !declineBtn) return;

    function hasAccepted() {
      try {
        return localStorage.getItem(POLICY_VERSION) === 'accepted';
      } catch (_) {
        return false;
      }
    }

    function syncButtonState() {
      const bothChecked = termsCheckbox.checked && privacyCheckbox.checked;
      acceptBtn.disabled = !bothChecked;
      if (bothChecked && noteEl) {
        noteEl.textContent = '';
      }
    }

    function openModal() {
      backdrop.hidden = false;
      backdrop.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      syncButtonState();
    }

    function closeModal() {
      backdrop.classList.remove('is-open');
      backdrop.hidden = true;
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }

    if (hasAccepted()) {
      closeModal();
      return;
    }

    openModal();

    termsCheckbox.addEventListener('change', syncButtonState);
    privacyCheckbox.addEventListener('change', syncButtonState);

    acceptBtn.addEventListener('click', function () {
      if (!termsCheckbox.checked || !privacyCheckbox.checked) {
        if (noteEl) {
          noteEl.textContent = 'آگے بڑھنے کے لیے شرائط و ضوابط اور پرائیویسی پالیسی دونوں کو چیک کرنا ضروری ہے۔';
        }
        return;
      }
      try {
        localStorage.setItem(POLICY_VERSION, 'accepted');
      } catch (_) {}
      closeModal();
    });

    declineBtn.addEventListener('click', function () {
      if (noteEl) {
        noteEl.textContent = 'ویب گاہ اور ایپ کے استعمال کے لیے دونوں دستاویزات سے اتفاق ضروری ہے۔';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initConsentModal, { once: true });
  } else {
    initConsentModal();
  }
})();
