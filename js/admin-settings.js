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
  serviceFeeRate: 5,
  vatRate: 0,
  bankName: '',
  bankAccount: '',
  bankHolder: '',
  alerts: true,
  alertTime: 15,
  dark: false,
  language: 'vi'
};

let settingsIsDirty = false;

function getSystemSettings() {
  const stored = getStore('settings', DEFAULT_SETTINGS) || {};
  return { ...DEFAULT_SETTINGS, ...stored };
}

function setSettingsDirty(dirty) {
  settingsIsDirty = Boolean(dirty);
  const note = document.querySelector('#settings-unsaved-note');
  const form = document.querySelector('#settings-form');
  if (note) note.hidden = !settingsIsDirty;
  if (form) {
    if (settingsIsDirty) form.dataset.dirty = 'true';
    else delete form.dataset.dirty;
  }
}

function updateBillingPreview() {
  const preview = document.querySelector('#billing-formula-preview');
  if (!preview) return;
  const serviceFeeRate = Number(document.querySelector('#setting-service-fee')?.value ?? 5);
  const vatRate = Number(document.querySelector('#setting-vat-rate')?.value ?? 0);
  if (!Number.isFinite(serviceFeeRate) || !Number.isFinite(vatRate)) return;
  const sample = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(200000, { serviceFeeRate, vatRate })
    : { subtotal: 200000, serviceFee: Math.round(200000 * serviceFeeRate / 100), vatAmount: 0, grandTotal: 200000 + Math.round(200000 * serviceFeeRate / 100) };
  preview.textContent = `Ví dụ đơn 200.000₫: Phí PV ${serviceFeeRate}% (${money(sample.serviceFee)}) + VAT ${vatRate}% (${money(sample.vatAmount)}) → Khách trả ${money(sample.grandTotal)}.`;
}

function populateSettingsForm(cfg) {
  const merged = { ...DEFAULT_SETTINGS, ...(cfg || {}) };
  const nameInput = document.querySelector('#setting-name');
  const phoneInput = document.querySelector('#setting-phone');
  const currencySelect = document.querySelector('#setting-currency');
  const serviceFeeInput = document.querySelector('#setting-service-fee');
  const vatInput = document.querySelector('#setting-vat-rate');
  const bankNameInput = document.querySelector('#setting-bank-name');
  const bankAccountInput = document.querySelector('#setting-bank-account');
  const bankHolderInput = document.querySelector('#setting-bank-holder');
  const alertsInput = document.querySelector('#setting-alerts');
  const alertTimeInput = document.querySelector('#setting-alert-time');
  const darkInput = document.querySelector('#setting-dark');
  const langSelect = document.querySelector('#setting-lang');

  if (nameInput) nameInput.value = merged.name;
  if (phoneInput) phoneInput.value = merged.phone;
  if (currencySelect) currencySelect.value = merged.currency;
  if (serviceFeeInput) serviceFeeInput.value = merged.serviceFeeRate;
  if (vatInput) vatInput.value = merged.vatRate;
  if (bankNameInput) bankNameInput.value = merged.bankName || '';
  if (bankAccountInput) bankAccountInput.value = merged.bankAccount || '';
  if (bankHolderInput) bankHolderInput.value = merged.bankHolder || '';
  if (alertsInput) alertsInput.checked = Boolean(merged.alerts);
  if (alertTimeInput) alertTimeInput.value = merged.alertTime;
  if (darkInput) darkInput.checked = Boolean(merged.dark);
  if (langSelect) langSelect.value = 'vi';

  document.documentElement.classList.toggle('high-contrast', Boolean(merged.dark));
  updateBillingPreview();
  setSettingsDirty(false);
}

function settingsPage() {
  const cfg = getSystemSettings();
  populateSettingsForm(cfg);
}

window.addEventListener('beforeunload', e => {
  if (!settingsIsDirty) return;
  e.preventDefault();
  e.returnValue = '';
});

document.addEventListener('input', e => {
  const target = e.target;
  if (target.closest('#settings-form') && target.id !== 'input-restore-json') {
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
  if (target.id === 'setting-service-fee') {
    const err = document.querySelector('#err-setting-service-fee');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
    updateBillingPreview();
  }
  if (target.id === 'setting-vat-rate') {
    const err = document.querySelector('#err-setting-vat-rate');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
    updateBillingPreview();
  }
});

document.addEventListener('change', async e => {
  if (e.target.id === 'input-restore-json') {
    const file = e.target.files?.[0];
    const noteEl = document.querySelector('#backup-status-note');
    if (!file) return;
    try {
      const text = await file.text();
      if (typeof validateBackupPayload !== 'function' || typeof importRestaurantBackup !== 'function') {
        throw new Error('Mô-đun khôi phục dữ liệu chưa sẵn sàng');
      }
      const parsed = validateBackupPayload(text);
      const d = parsed.data;
      const confirmed = typeof confirmAction === 'function'
        ? await confirmAction({
            title: 'Xác nhận khôi phục bản sao lưu JSON',
            message: `Tệp "${file.name}" chứa: ${d.menuItems.length} món ăn, ${d.tables.length} bàn, ${d.orders.length} đơn hàng, ${d.payments.length} hóa đơn, ${d.staff.length} nhân sự và ${d.feedback.length} phản hồi. Dữ liệu hiện tại trên trình duyệt sẽ được thay thế nguyên tử. Tiếp tục?`,
            confirmLabel: 'Khôi phục dữ liệu',
            tone: 'danger'
          })
        : true;
      if (!confirmed) return;

      const result = importRestaurantBackup(parsed);
      populateSettingsForm(getSystemSettings());
      if (noteEl) {
        noteEl.textContent = `✓ Đã khôi phục thành công từ "${file.name}" (${result.counts.menuItems} món, ${result.counts.orders} đơn, ${result.counts.payments} hóa đơn).`;
      }
      toast('Đã khôi phục toàn bộ dữ liệu nhà hàng từ tệp JSON!');
    } catch (err) {
      if (noteEl) noteEl.textContent = `⚠ Khôi phục thất bại: ${err.message}`;
      toast(`Không thể khôi phục tệp sao lưu: ${err.message}`, 'error');
    } finally {
      e.target.value = '';
    }
    return;
  }

  if (e.target.closest('#settings-form')) {
    setSettingsDirty(true);
  }
  if (e.target.id === 'setting-dark') {
    document.documentElement.classList.toggle('high-contrast', e.target.checked);
  }
});

document.addEventListener('keydown', e => {
  if (e.target?.classList?.contains('backup-upload-label') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    document.querySelector('#input-restore-json')?.click?.();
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
  const serviceFeeRate = Number(fd.get('serviceFeeRate'));
  const vatRate = Number(fd.get('vatRate'));
  const bankName = String(fd.get('bankName') || '').trim();
  const bankAccount = String(fd.get('bankAccount') || '').trim();
  const bankHolder = String(fd.get('bankHolder') || '').trim();
  const currency = String(fd.get('currency') || 'VND');
  const alerts = fd.has('alerts');
  const dark = fd.has('dark');
  const language = 'vi';

  const nameInput = document.querySelector('#setting-name');
  const phoneInput = document.querySelector('#setting-phone');
  const alertInput = document.querySelector('#setting-alert-time');
  const serviceFeeInput = document.querySelector('#setting-service-fee');
  const vatInput = document.querySelector('#setting-vat-rate');
  const errName = document.querySelector('#err-setting-name');
  const errPhone = document.querySelector('#err-setting-phone');
  const errAlertTime = document.querySelector('#err-setting-alert-time');
  const errServiceFee = document.querySelector('#err-setting-service-fee');
  const errVat = document.querySelector('#err-setting-vat-rate');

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

  if (Number.isNaN(serviceFeeRate) || serviceFeeRate < 0 || serviceFeeRate > 20) {
    if (errServiceFee) { errServiceFee.textContent = 'Phí phục vụ hợp lệ từ 0% đến 20%.'; errServiceFee.classList.add('active'); }
    serviceFeeInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || serviceFeeInput;
  }

  if (Number.isNaN(vatRate) || vatRate < 0 || vatRate > 15) {
    if (errVat) { errVat.textContent = 'Thuế VAT hợp lệ từ 0% đến 15%.'; errVat.classList.add('active'); }
    vatInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || vatInput;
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
    const prevSettings = getSystemSettings();
    const ratesChanged = Number(prevSettings.serviceFeeRate) !== serviceFeeRate || Number(prevSettings.vatRate) !== vatRate;

    const updatedSettings = {
      name,
      phone,
      currency,
      serviceFeeRate,
      vatRate,
      bankName,
      bankAccount,
      bankHolder,
      alerts,
      alertTime,
      dark,
      language,
      updatedAt: new Date().toISOString()
    };

    setStore('settings', updatedSettings);
    applySystemSettingsToDOM();
    updateBillingPreview();
    setSettingsDirty(false);

    let recalculatedCount = 0;
    if (ratesChanged && typeof recalculatePendingPayment === 'function') {
      const pendingTables = [...new Set(
        getStore('payments', [])
          .filter(p => p && p.status === 'pending' && p.table_code)
          .map(p => p.table_code)
      )];
      pendingTables.forEach(code => {
        if (recalculatePendingPayment(code)) recalculatedCount += 1;
      });
    }

    toast(
      recalculatedCount > 0
        ? `Đã lưu cấu hình & tự tính lại ${recalculatedCount} phiếu chờ thanh toán (biên lai đã chốt giữ nguyên)!`
        : 'Đã lưu cấu hình hệ thống và đồng bộ sang toàn bộ các màn hình!'
    );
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

  if (b.id === 'btn-backup-json') {
    try {
      if (typeof exportRestaurantBackup !== 'function') {
        throw new Error('Mô-đun sao lưu chưa sẵn sàng');
      }
      const payload = exportRestaurantBackup();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `menumind-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 500);

      const noteEl = document.querySelector('#backup-status-note');
      if (noteEl) {
        noteEl.textContent = `✓ Đã xuất bản sao lưu lúc ${new Date().toLocaleTimeString('vi-VN')} (${payload.data.menuItems.length} món, ${payload.data.orders.length} đơn, ${payload.data.payments.length} hóa đơn).`;
      }
      toast('Đã tải xuống bản sao lưu dữ liệu JSON');
    } catch (err) {
      toast(`Không thể tạo bản sao lưu: ${err.message}`, 'error');
    }
    return;
  }

  if (b.id === 'btn-reset-settings') {
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: 'Đặt lại cài đặt hiển thị',
          message: 'Khôi phục tên quán, hotline, phí phục vụ/VAT, tiền tệ và tùy chọn hiển thị về mặc định? Toàn bộ đơn hàng, bàn ăn, thực đơn và tài khoản nhân sự sẽ được giữ nguyên.',
          confirmLabel: 'Đặt lại cài đặt'
        })
      : true;
    if (!confirmed) return;

    const prevSettings = getSystemSettings();
    const resetCfg = typeof resetSettingsOnly === 'function' ? resetSettingsOnly() : DEFAULT_SETTINGS;
    populateSettingsForm(resetCfg || DEFAULT_SETTINGS);
    applySystemSettingsToDOM();

    let recalculatedCount = 0;
    const ratesChanged = Number(prevSettings.serviceFeeRate) !== Number((resetCfg || DEFAULT_SETTINGS).serviceFeeRate)
      || Number(prevSettings.vatRate) !== Number((resetCfg || DEFAULT_SETTINGS).vatRate);
    if (ratesChanged && typeof recalculatePendingPayment === 'function') {
      const pendingTables = [...new Set(
        getStore('payments', [])
          .filter(p => p && p.status === 'pending' && p.table_code)
          .map(p => p.table_code)
      )];
      pendingTables.forEach(code => {
        if (recalculatePendingPayment(code)) recalculatedCount += 1;
      });
    }

    document.querySelectorAll('.field-error').forEach(el => {
      el.textContent = '';
      el.classList.remove('active');
    });
    toast(
      recalculatedCount > 0
        ? `Đã đặt lại cài đặt mặc định & cập nhật ${recalculatedCount} phiếu chờ thanh toán (dữ liệu vận hành được giữ nguyên)`
        : 'Đã đặt lại cài đặt hiển thị về mặc định (dữ liệu vận hành được giữ nguyên)'
    );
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

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: 'Ctrl / ⌘ + S', desc: 'Lưu nhanh cấu hình hệ thống' }
  ]);
}

bootPage(settingsPage);

