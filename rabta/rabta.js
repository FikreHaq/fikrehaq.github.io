(function () {
  const form = document.getElementById('fhContactForm');
  const submitBtn = document.getElementById('fhSubmitBtn');
  const thankYouBox = document.getElementById('fhThankYouBox');
  const thankYouHeading = document.getElementById('fhThankYouHeading');
  const thankYouText = document.getElementById('fhThankYouText');
  const sendAnotherBtn = document.getElementById('fhSendAnotherBtn');
  const statusAlert = document.getElementById('fhStatusAlert');
  const categorySelect = document.getElementById('messageCategory');
  const nameInput = document.getElementById('senderName');
  const emailInput = document.getElementById('senderEmail');
  const topicInput = document.getElementById('messageSubject');
  const messageInput = document.getElementById('senderMessage');
  const hiddenSubjectInput = document.getElementById('hiddenEmailSubject');
  const charCounter = document.getElementById('fhCharCounter');
  const copyHandleBtn = document.getElementById('fhCopyHandleBtn');

  if (!form || !submitBtn || !thankYouBox || !categorySelect) return;

  const originalBtnHTML = submitBtn.innerHTML;
  const maxChars = Number(messageInput && messageInput.getAttribute('maxlength')) || 2500;

  const SOCIAL_CHANNELS = {
    whatsapp: 'https://whatsapp.com/channel/0029VbEmbcJFi8xae3c33W1A',
    facebook: 'https://www.facebook.com/share/18sEo6a3Zi/',
    telegram: 'https://t.me/FikreHaq',
    instagram: 'https://www.instagram.com/FikreHaq',
    twitter: 'https://x.com/FikreHaq'
  };

  document.querySelectorAll('a[data-fh-social]').forEach(function (link) {
    const key = link.getAttribute('data-fh-social');
    if (SOCIAL_CHANNELS[key]) {
      link.setAttribute('href', SOCIAL_CHANNELS[key]);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  });

  const categoryMessages = {
    'دینی مسئلہ': {
      heading: 'جزاک اللہ خیر! آپ کا دینی مسئلہ موصول ہو گیا ہے',
      body: 'آپ کا دینی مسئلہ علماء کرام کی بارگاہ میں پیش کیا جائے گا اور جلد ہی اس کا جواب ویب سائٹ پر یا براہِ راست آپ کے درست ای میل پر ارسال کیا جائے گا ان شاء اللہ تعالیٰ عزوجل۔'
    },
    'ویب سائٹ کی شکایت': {
      heading: 'جزاک اللہ خیر! آپ کی شکایت موصول ہو گئی ہے',
      body: 'ویب سائٹ کے حوالے سے آپ کی اطلاع موصول ہو گئی ہے۔ منتظمین جلد اس کا جائزہ لے کر درپیش دشواری کو دور کرنے کی کوشش کریں گے ان شاء اللہ تعالیٰ عزوجل۔'
    },
    'ویب سائٹ میں ترمیم': {
      heading: 'جزاک اللہ خیر! آپ کی ترمیمی تجویز موصول ہو گئی ہے',
      body: 'ویب سائٹ میں ترمیم کے لیے آپ کی گزارش موصول ہو گئی ہے۔ ہم مناسب جائزے کے بعد ضروری اصلاح و ترمیم عمل میں لائیں گے ان شاء اللہ تعالیٰ عزوجل۔'
    },
    'ویب سائٹ میں اضافہ': {
      heading: 'جزاک اللہ خیر! آپ کی تجویز برائے اضافہ موصول ہو گئی ہے',
      body: 'ویب سائٹ میں نئے اضافے کے حوالے سے آپ کی رائے موصول ہو گئی ہے۔ منتظمین اس کا جائزہ لے کر مفید اضافوں کو شامل کرنے کی کوشش کریں گے ان شاء اللہ تعالیٰ عزوجل۔'
    },
    'نئے بیان کی اطلاع': {
      heading: 'جزاک اللہ خیر! نئے بیان کی اطلاع موصول ہو گئی ہے',
      body: 'نئے بیان سے متعلق آپ کی اطلاع موصول ہو گئی ہے۔ ہم اس کا جائزہ لے کر مواد کو مزید بہتر و منظم بنانے کی کوشش کریں گے ان شاء اللہ تعالیٰ عزوجل۔'
    },
    'نیا بیان شریف شامل کروانے کی درخواست': {
      heading: 'جزاک اللہ خیر! بیان شریف شامل کروانے کی درخواست موصول ہو گئی ہے',
      body: 'نیا بیان شریف ویب سائٹ پر شامل کروانے کی آپ کی درخواست موصول ہو گئی ہے۔ منتظمین اس کا جائزہ لے کر شمولیت کی مناسب صورت نکالیں گے ان شاء اللہ تعالیٰ عزوجل۔'
    }
  };

  function syncSubject() {
    if (!hiddenSubjectInput) return;
    const cat = categorySelect.value.trim() || 'عمومی پیغام';
    const topic = topicInput ? topicInput.value.trim() : '';
    hiddenSubjectInput.value = topic
      ? 'فکر حق [' + cat + ']: ' + topic
      : 'فکر حق [' + cat + ']';
  }

  function updateCounter() {
    if (!messageInput || !charCounter) return;
    const len = messageInput.value.length;
    charCounter.textContent = len + ' / ' + maxChars;
  }

  function clearInvalidMarks() {
    [categorySelect, nameInput, emailInput, topicInput, messageInput].forEach(function (el) {
      if (el) el.classList.remove('is-invalid');
    });
  }

  function showAlert(msg, invalidEls) {
    clearInvalidMarks();
    if (Array.isArray(invalidEls)) {
      invalidEls.forEach(function (el) {
        if (el) el.classList.add('is-invalid');
      });
    }
    if (!statusAlert) return;
    statusAlert.textContent = msg;
    statusAlert.classList.add('is-visible');
  }

  function hideAlert() {
    clearInvalidMarks();
    if (!statusAlert) return;
    statusAlert.textContent = '';
    statusAlert.classList.remove('is-visible');
  }

  categorySelect.addEventListener('change', syncSubject);
  if (topicInput) topicInput.addEventListener('input', syncSubject);
  if (messageInput) messageInput.addEventListener('input', updateCounter);

  // @FikreHaq کاپی بٹن
  if (copyHandleBtn) {
    copyHandleBtn.addEventListener('click', async function () {
      const value = copyHandleBtn.getAttribute('data-copy') || '@FikreHaq';
      try {
        await navigator.clipboard.writeText(value);
        copyHandleBtn.classList.add('is-copied');
        copyHandleBtn.innerHTML = '<i class="fas fa-check"></i><span>کاپی ہو گیا</span>';
        setTimeout(function () {
          copyHandleBtn.classList.remove('is-copied');
          copyHandleBtn.innerHTML = '<i class="far fa-copy"></i><span>کاپی کریں</span>';
        }, 1800);
      } catch (_) {
        showAlert('براہِ کرم @FikreHaq دستی طور پر کاپی کر لیں۔');
      }
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideAlert();

    const selectedCategory = categorySelect.value.trim();
    const senderName = nameInput ? nameInput.value.trim() : '';
    const senderEmail = emailInput ? emailInput.value.trim() : '';
    const senderTopic = topicInput ? topicInput.value.trim() : '';
    const senderMessage = messageInput ? messageInput.value.trim() : '';

    const missing = [];
    if (!selectedCategory) missing.push(categorySelect);
    if (!senderName) missing.push(nameInput);
    if (!senderEmail || !emailRegex.test(senderEmail)) missing.push(emailInput);
    if (!senderTopic) missing.push(topicInput);
    if (!senderMessage) missing.push(messageInput);

    if (missing.length > 0) {
      showAlert('براہِ مہربانی پیغام کی نوعیت منتخب کریں اور تمام مطلوبہ خانے درست ای میل کے ساتھ پُر کریں۔', missing);
      if (missing[0] && typeof missing[0].focus === 'function') missing[0].focus();
      return;
    }

    syncSubject();

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>پیغام بھیجا جا رہا ہے...</span><i class="fas fa-spinner fa-spin"></i>';

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      });

      const data = await response.json();

      if (response.ok && data.success) {
        const cfg = categoryMessages[selectedCategory] || {
          heading: 'جزاک اللہ خیر! آپ کا پیغام موصول ہو گیا ہے',
          body: 'آپ کا پیغام کامیابی کے ساتھ بھیج دیا گیا ہے ان شاء اللہ تعالیٰ عزوجل۔'
        };

        form.reset();
        updateCounter();
        form.style.display = 'none';

        thankYouHeading.textContent = cfg.heading;
        thankYouText.textContent = 'محترم ' + senderName + '، ' + cfg.body;
        thankYouBox.classList.add('is-visible');
        thankYouBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        showAlert(data.message || 'پیغام ارسال کرنے میں عارضی دشواری پیش آئی ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔');
      }
    } catch (_) {
      showAlert('انٹرنیٹ کنکشن یا سرور سے رابطے میں دشواری پیش آئی ہے۔ براہِ مہربانی دوبارہ کوشش کریں۔');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnHTML;
    }
  });

  if (sendAnotherBtn) {
    sendAnotherBtn.addEventListener('click', function () {
      thankYouBox.classList.remove('is-visible');
      hideAlert();
      form.style.display = 'block';
      categorySelect.focus();
    });
  }

  updateCounter();
})();
