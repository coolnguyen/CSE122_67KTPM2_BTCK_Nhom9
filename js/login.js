// ==========================================================================
// js/login.js - Xác thực vai trò nhân viên & Kiểm tra trạng thái hoạt động
// ==========================================================================

let isLoggingIn = false;

function getMockStaff(email) {
  const storedStaff = getStore('staff', null);
  const staffList = (Array.isArray(storedStaff) && storedStaff.length)
    ? storedStaff
    : (appData && Array.isArray(appData.staff) && appData.staff.length)
      ? appData.staff
      : [
          { id: 'u03', name: 'Thu Hà', email: 'thuha@menumind.vn', role: 'manager', status: 'active', shift: 'Cả ngày' },
          { id: 'u04', name: 'Hoàng Nam', email: 'hoangnam@menumind.vn', role: 'admin', status: 'active', shift: 'Cả ngày' },
          { id: 'u01', name: 'Minh Anh', email: 'minhanh@menumind.vn', role: 'kitchen', status: 'active', shift: 'Chiều' },
          { id: 'u05', name: 'Linh Chi', email: 'linhchi@menumind.vn', role: 'service', status: 'active', shift: 'Sáng' }
        ];
  return staffList.find(s => String(s.email || '').toLowerCase() === String(email || '').toLowerCase());
}

function setLoginBusy(busy, button) {
  isLoggingIn = busy;
  if (button) {
    button.disabled = busy;
    button.textContent = busy ? 'Đang xác thực...' : 'Đăng nhập';
    if (busy) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
  }
  document.querySelectorAll('.chip-account').forEach(btn => {
    btn.disabled = busy;
  });
}

function showLoginError(feedback, message, invalidFieldIds = []) {
  if (feedback) {
    feedback.className = 'form-feedback error';
    feedback.setAttribute('role', 'alert');
    feedback.textContent = message;
  }
  invalidFieldIds.forEach(id => {
    const el = document.querySelector(`#${id}`);
    if (el) el.setAttribute('aria-invalid', 'true');
  });
  if (invalidFieldIds[0]) {
    document.querySelector(`#${invalidFieldIds[0]}`)?.focus?.();
  }
}

async function performLogin(email, password, button, feedback) {
  if (isLoggingIn) return;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    showLoginError(feedback, 'Vui lòng nhập địa chỉ email công việc hợp lệ.', ['login-email']);
    return;
  }
  if (cleanPass.length < 6) {
    showLoginError(feedback, 'Mật khẩu cần tối thiểu 6 ký tự.', ['login-password']);
    return;
  }

  setLoginBusy(true, button);
  if (feedback) {
    feedback.className = 'form-feedback';
    feedback.setAttribute('role', 'status');
    feedback.textContent = '';
  }

  let session = null;
  let staff = null;
  const remoteActive = typeof isRemoteEnabled === 'function' ? isRemoteEnabled() : false;
  const localRecord = getMockStaff(cleanEmail);

  if (localRecord && localRecord.status === 'inactive') {
    setLoginBusy(false, button);
    showLoginError(
      feedback,
      `Tài khoản ${localRecord.name} (${localRecord.email}) đã bị vô hiệu hóa. Vui lòng liên hệ Quản trị viên.`,
      ['login-email']
    );
    toast('Tài khoản đã bị vô hiệu hóa', 'error');
    return;
  }

  try {
    if (remoteActive) {
      session = await signIn(cleanEmail, cleanPass);
      staff = await getStaffRole(session.user.email, session.access_token);
      if (staff && staff.status === 'inactive') {
        throw new Error('Tài khoản của bạn đã bị vô hiệu hóa.');
      }
    } else {
      // Chế độ ngoại tuyến cục bộ: yêu cầu đúng email nhân sự đang hoạt động và mật khẩu khớp
      const expectedPassword = localRecord?.demoPassword || '123456';
      if (!localRecord || cleanPass !== expectedPassword) {
        throw new Error('Email hoặc mật khẩu chưa chính xác.');
      }
      if (localRecord.status !== 'active') {
        throw new Error('Tài khoản này hiện đang bị khóa hoặc vô hiệu hóa.');
      }
      staff = localRecord;
      session = {
        access_token: 'demo-local-token',
        refresh_token: 'demo-local-refresh',
        user: { email: localRecord.email, id: localRecord.id }
      };
    }
  } catch (error) {
    setLoginBusy(false, button);
    showLoginError(
      feedback,
      error.message || 'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.',
      ['login-email', 'login-password']
    );
    return;
  }

  if (session && staff) {
    sessionStorage.setItem('menumind:session', JSON.stringify({
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      user: session.user,
      staff
    }));

    toast(`Đăng nhập thành công: ${staff.name} (${statusLabel(staff.role) || staff.role})`);

    const rawNext = new URLSearchParams(location.search).get('next');
    const safeDestination = typeof sanitizeNextPage === 'function'
      ? sanitizeNextPage(rawNext, staff.role)
      : roleHome(staff.role);

    setTimeout(() => {
      location.href = safeDestination;
    }, 280);
  }
}

function loginPage() {
  const params = new URLSearchParams(location.search);
  const noticeBox = document.querySelector('#login-redirect-notice');
  const demoBox = document.querySelector('#demo-accounts-box');
  const remoteActive = typeof isRemoteEnabled === 'function' ? isRemoteEnabled() : false;

  if (demoBox && remoteActive) {
    demoBox.hidden = true;
  }

  if (noticeBox) {
    const reason = params.get('reason');
    const next = params.get('next');
    if (reason === 'inactive') {
      noticeBox.innerHTML = `<div class="notice-banner danger" role="alert"><div><strong>Phiên làm việc đã kết thúc</strong><p>Tài khoản của bạn vừa bị Quản trị viên vô hiệu hóa.</p></div></div>`;
    } else if (next) {
      noticeBox.innerHTML = `<div class="notice-banner info" role="status"><div><strong>Yêu cầu đăng nhập</strong><p>Vui lòng đăng nhập bằng tài khoản có quyền phù hợp để truy cập trang yêu cầu.</p></div></div>`;
    } else {
      noticeBox.innerHTML = '';
    }
  }

  const current = getAuthSession();
  const feedback = document.querySelector('#login-feedback');
  if (current?.staff && feedback) {
    feedback.className = 'form-feedback current-session-badge';
    feedback.innerHTML = `
      <span>Đang đăng nhập: <strong>${escapeHtml(current.staff.name)}</strong> (${escapeHtml(statusLabel(current.staff.role))})</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <a class="button small primary" href="${roleHome(current.staff.role)}">Vào khu vực làm việc</a>
        <button type="button" class="button small quiet" id="btn-logout">Đăng xuất</button>
      </div>
    `;
  }
}

document.addEventListener('click', e => {
  if (e.target.id === 'toggle-password') {
    const passInput = document.querySelector('#login-password');
    if (!passInput) return;
    const isHidden = passInput.type === 'password';
    passInput.type = isHidden ? 'text' : 'password';
    e.target.textContent = isHidden ? 'Ẩn' : 'Hiện';
    e.target.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    e.target.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    return;
  }

  if (e.target.id === 'btn-logout' || e.target.closest('#btn-logout')) {
    sessionStorage.removeItem('menumind:session');
    toast('Đã đăng xuất khỏi phiên làm việc', 'info');
    setTimeout(() => location.reload(), 250);
    return;
  }

  const chip = e.target.closest('[data-login-email]');
  if (chip) {
    if (isLoggingIn) return;
    const email = chip.dataset.loginEmail;
    const form = document.querySelector('#login-form');
    if (form) {
      const emailInput = form.querySelector('input[name="email"]');
      const passInput = form.querySelector('input[name="password"]');
      if (emailInput) {
        emailInput.value = email;
        emailInput.removeAttribute('aria-invalid');
      }
      if (passInput) {
        passInput.value = '123456';
        passInput.removeAttribute('aria-invalid');
      }
    }
    const button = document.querySelector('#login-form button[type="submit"]');
    const feedback = document.querySelector('#login-feedback');
    performLogin(email, '123456', button, feedback);
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'login-email' || e.target.id === 'login-password') {
    e.target.removeAttribute('aria-invalid');
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'login-form') return;
  e.preventDefault();

  const feedback = document.querySelector('#login-feedback');
  const button = f.querySelector('button[type="submit"]');
  const fd = new FormData(f);
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const password = String(fd.get('password') || '');

  await performLogin(email, password, button, feedback);
});

bootPage(loginPage);
