/**
 * ============================================================================
 * MENUMIND - MODULE CÀI ĐẶT HỆ THỐNG NHÀ HÀNG THỜI GIAN THỰC (S16)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

const DEFAULT_SETTINGS = {
  name: 'MenuMind Bistro',
  phone: '024 7300 1220',
  currency: 'VND',
  alerts: true,
  alertTime: 15,
  dark: false,
  language: 'vi'
};

function getSystemSettings() {
  return getStore('settings', DEFAULT_SETTINGS);
}

function setSettingsDirty(dirty) {
  const note = document.querySelector('#settings-unsaved-note');
  if (note) note.hidden = !dirty;
}

function populateSettingsForm(cfg) {
  const nameInput = document.querySelector('#setting-name');
  const phoneInput = document.querySelector('#setting-phone');
  const currencySelect = document.querySelector('#setting-currency');
  const alertsInput = document.querySelector('#setting-alerts');
  const alertTimeInput = document.querySelector('#setting-alert-time');
  const darkInput = document.querySelector('#setting-dark');
  const langSelect = document.querySelector('#setting-lang');

  if (nameInput) nameInput.value = cfg.name || DEFAULT_SETTINGS.name;
  if (phoneInput) phoneInput.value = cfg.phone || DEFAULT_SETTINGS.phone;
  if (currencySelect) currencySelect.value = cfg.currency || DEFAULT_SETTINGS.currency;
  if (alertsInput) alertsInput.checked = Boolean(cfg.alerts);
  if (alertTimeInput) alertTimeInput.value = cfg.alertTime || DEFAULT_SETTINGS.alertTime;
  if (darkInput) darkInput.checked = Boolean(cfg.dark);
  if (langSelect) langSelect.value = 'vi';

  document.documentElement.classList.toggle('high-contrast', Boolean(cfg.dark));
  setSettingsDirty(false);
}

function settingsPage() {
  const cfg = getSystemSettings();
  populateSettingsForm(cfg);
}

document.addEventListener('input', e => {
  const target = e.target;
  if (target.closest('#settings-form')) {
    setSettingsDirty(true);
    target.removeAttribute('aria-invalid');
  }
  if (target.id === 'setting-name') {
    const err = document.querySelector('#err-setting-name');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
  if (target.id === 'setting-phone') {
    const err = document.querySelector('#err-setting-phone');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
  if (target.id === 'setting-alert-time') {
    const err = document.querySelector('#err-setting-alert-time');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
});

document.addEventListener('change', e => {
  if (e.target.closest('#settings-form')) {
    setSettingsDirty(true);
  }
  if (e.target.id === 'setting-dark') {
    document.documentElement.classList.toggle('high-contrast', e.target.checked);
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'settings-form') return;
  e.preventDefault();

  const fd = new FormData(f);
  const name = String(fd.get('name') || '').trim();
  const phone = String(fd.get('phone') || '').trim();
  const alertTime = parseInt(fd.get('alertTime'), 10);
  const currency = String(fd.get('currency') || 'VND');
  const alerts = fd.has('alerts');
  const dark = fd.has('dark');
  const language = 'vi';

  const nameInput = document.querySelector('#setting-name');
  const phoneInput = document.querySelector('#setting-phone');
  const alertInput = document.querySelector('#setting-alert-time');
  const errName = document.querySelector('#err-setting-name');
  const errPhone = document.querySelector('#err-setting-phone');
  const errAlertTime = document.querySelector('#err-setting-alert-time');

  let firstInvalid = null;

  if (!name || name.length < 3) {
    if (errName) { errName.textContent = 'Tên nhà hàng phải có ít nhất 3 ký tự.'; errName.classList.add('active'); }
    nameInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || nameInput;
  }

  const digitsOnly = phone.replace(/\D/g, '');
  const phoneCharsOk = /^[0-9\s+()-]+$/.test(phone);
  if (!phone || !phoneCharsOk || digitsOnly.length < 9 || digitsOnly.length > 15) {
    if (errPhone) { errPhone.textContent = 'Số điện thoại phải chứa 9 đến 15 chữ số hợp lệ (ví dụ: 024 7300 1220).'; errPhone.classList.add('active'); }
    phoneInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || phoneInput;
  }

  if (isNaN(alertTime) || alertTime < 5 || alertTime > 60) {
    if (errAlertTime) { errAlertTime.textContent = 'Thời gian cảnh báo phải từ 5 đến 60 phút.'; errAlertTime.classList.add('active'); }
    alertInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || alertInput;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const submitButton = document.querySelector('#btn-save-settings');
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Đang lưu cài đặt...';
  }

  try {
    const updatedSettings = {
      name,
      phone,
      currency,
      alerts,
      alertTime,
      dark,
      language,
      updatedAt: new Date().toISOString()
    };

    setStore('settings', updatedSettings);
    applySystemSettingsToDOM();
    setSettingsDirty(false);

    toast('Đã lưu cấu hình hệ thống và đồng bộ sang toàn bộ các màn hình!');
  } catch (error) {
    toast(`Không thể lưu cấu hình: ${error.message}`, 'error');
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Lưu cài đặt';
    }
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-reset-settings') {
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: 'Đặt lại cài đặt hiển thị',
          message: 'Khôi phục tên quán, hotline, tiền tệ và tùy chọn hiển thị về mặc định? Toàn bộ đơn hàng, bàn ăn, thực đơn và tài khoản nhân sự sẽ được giữ nguyên.',
          confirmLabel: 'Đặt lại cài đặt'
        })
      : true;
    if (!confirmed) return;

    const resetCfg = typeof resetSettingsOnly === 'function' ? resetSettingsOnly() : DEFAULT_SETTINGS;
    populateSettingsForm(resetCfg || DEFAULT_SETTINGS);
    applySystemSettingsToDOM();
    document.querySelectorAll('.field-error').forEach(el => {
      el.textContent = '';
      el.classList.remove('active');
    });
    toast('Đã đặt lại cài đặt hiển thị về mặc định (dữ liệu vận hành được giữ nguyên)');
    return;
  }

  if (b.id === 'btn-reset-defaults') {
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: 'Xóa dữ liệu ca hiện tại & Khôi phục dữ liệu mẫu',
          message: 'CẢNH BÁO: Thao tác này sẽ XÓA toàn bộ đơn hàng, hóa đơn thanh toán, phản hồi thực khách và trạng thái bàn hiện tại trên trình duyệt để nạp lại bộ dữ liệu mẫu ban đầu. Bạn chắc chắn muốn tiếp tục?',
          confirmLabel: 'Xóa & Khôi phục dữ liệu mẫu',
          tone: 'danger'
        })
      : true;
    if (!confirmed) return;

    if (typeof resetAllRestaurantData === 'function') {
      await resetAllRestaurantData();
    }
    setStore('settings', DEFAULT_SETTINGS);
    populateSettingsForm(DEFAULT_SETTINGS);
    applySystemSettingsToDOM();

    document.querySelectorAll('.field-error').forEach(el => {
      el.textContent = '';
      el.classList.remove('active');
    });

    toast('Đã khôi phục toàn bộ dữ liệu mẫu nhà hàng về trạng thái ban đầu!', 'info');
  }
});

bootPage(settingsPage);
