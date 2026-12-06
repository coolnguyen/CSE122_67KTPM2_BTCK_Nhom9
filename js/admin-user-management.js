/**
 * ============================================================================
 * MENUMIND - MODULE QUẢN LÝ TÀI KHOẢN NHÂN SỰ & PHÂN QUYỀN THỜI GIAN THỰC (S15)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

function staffDirectory() {
  const remoteStaff = getStore('staff', appData.staff || []);
  const currentStaff = getAuthSession()?.staff;
  const directory = Array.isArray(remoteStaff) ? [...remoteStaff] : [];
  if (currentStaff?.email && !directory.some(item => String(item.email).toLowerCase() === String(currentStaff.email).toLowerCase())) {
    directory.unshift({ ...currentStaff, shift: currentStaff.shift || 'Cả ngày', currentSession: true });
  }
  return directory;
}

function roleDisplayName(role) {
  const roles = {
    kitchen: 'Nhân viên bếp',
    manager: 'Quản lý',
    admin: 'Quản trị viên',
    service: 'Phục vụ'
  };
  return roles[role] || role || 'Chưa gán';
}

function renderUserTableRows(staffList) {
  const currentEmail = String(getAuthSession()?.staff?.email || '').toLowerCase();

  return staffList.map(user => {
    const name = String(user.name || user.email || 'Tài khoản');
    const email = String(user.email || 'Chưa có email');
    const isCurrent = email.toLowerCase() === currentEmail;
    const initial = escapeHtml((name.split(' ').slice(-1)[0] || '?')[0].toUpperCase());

    return `
      <tr>
        <td data-label="Nhân viên">
          <div class="table-title">
            <span class="avatar" aria-hidden="true">${initial}</span>
            <div>
              <strong>${escapeHtml(name)}${isCurrent ? ' <small class="current-account">Bạn</small>' : ''}</strong>
              <small>${escapeHtml(email)}</small>
            </div>
          </div>
        </td>
        <td data-label="Vai trò">${escapeHtml(roleDisplayName(user.role))}</td>
        <td data-label="Ca làm">${escapeHtml(user.shift || 'Linh hoạt')}</td>
        <td data-label="Trạng thái">${badge(user.status || 'active')}</td>
        <td data-label="Thao tác">
          <button 
            type="button"
            class="link-button ${user.status === 'active' ? 'danger-text' : ''}" 
            data-toggle-user="${escapeHtml(user.id)}" 
            ${isCurrent ? 'disabled title="Không thể vô hiệu hóa tài khoản đang đăng nhập"' : ''}>
            ${isCurrent ? 'Đang đăng nhập' : user.status === 'active' ? 'Vô hiệu hóa' : 'Kích hoạt'}
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function applyFilters() {
  const query = (document.querySelector('#user-search')?.value || '').trim();
  const roleFilter = document.querySelector('#user-role-filter')?.value || 'all';
  const statusFilter = document.querySelector('#user-status-filter')?.value || 'all';

  const allStaff = staffDirectory();

  const filtered = allStaff.filter(user => {
    const searchable = `${user.name || ''} ${user.email || ''} ${roleDisplayName(user.role)} ${user.shift || ''}`;
    const matchesQuery = typeof matchesSearchText === 'function'
      ? matchesSearchText(searchable, query)
      : (!query || searchable.toLowerCase().includes(query.toLowerCase()));
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || (user.status || 'active') === statusFilter;
    return matchesQuery && matchesRole && matchesStatus;
  });

  const tableEl = document.querySelector('#user-table');
  const countBadge = document.querySelector('#user-count-badge');

  if (countBadge) {
    countBadge.textContent = `Hiển thị ${filtered.length}/${allStaff.length} nhân sự (${allStaff.filter(u => u.status === 'active').length} đang hoạt động)`;
  }

  if (!tableEl) return;

  if (filtered.length === 0) {
    tableEl.innerHTML = `
      <div class="table-empty-state">
        <span class="empty-icon" aria-hidden="true">👥</span>
        <h3>Không tìm thấy nhân viên phù hợp</h3>
        <p>Thử điều chỉnh lại từ khóa tìm kiếm hoặc đặt lại các bộ lọc vai trò, trạng thái.</p>
        <button type="button" class="button quiet" id="btn-reset-filters">Xóa bộ lọc</button>
      </div>
    `;
  } else {
    tableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th scope="col">Nhân viên</th>
            <th scope="col">Vai trò</th>
            <th scope="col">Ca làm việc</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${renderUserTableRows(filtered)}
        </tbody>
      </table>
    `;
  }
}

function adminUsersPage() {
  applyFilters();
}

const debouncedUserSearch = typeof debounce === 'function'
  ? debounce(() => applyFilters(), 220)
  : () => applyFilters();

document.addEventListener('input', e => {
  if (e.target.id === 'user-search') {
    debouncedUserSearch();
  }
  if (e.target.id === 'add-user-name') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#err-name');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
  if (e.target.id === 'add-user-email') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#err-email');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'user-role-filter' || e.target.id === 'user-status-filter') {
    applyFilters();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.open === 'user-dialog') {
    const form = document.querySelector('#add-user-form');
    form?.reset();
    form?.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    document.querySelectorAll('#user-dialog .field-error').forEach(el => {
      el.textContent = '';
      el.classList.remove('active');
    });
    return;
  }

  if (b.id === 'btn-reset-filters') {
    const searchInput = document.querySelector('#user-search');
    const roleSelect = document.querySelector('#user-role-filter');
    const statusSelect = document.querySelector('#user-status-filter');
    if (searchInput) searchInput.value = '';
    if (roleSelect) roleSelect.value = 'all';
    if (statusSelect) statusSelect.value = 'all';
    applyFilters();
    toast('Đã đặt lại tất cả bộ lọc');
    return;
  }

  if (b.dataset.toggleUser) {
    const allStaff = staffDirectory();
    const user = allStaff.find(u => u.id === b.dataset.toggleUser);
    if (!user) return;

    const currentEmail = String(getAuthSession()?.staff?.email || '').toLowerCase();
    if (String(user.email || '').toLowerCase() === currentEmail) {
      toast('Không thể tự vô hiệu hóa tài khoản đang đăng nhập', 'error');
      return;
    }

    const willDisable = user.status === 'active';
    if (willDisable) {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Vô hiệu hóa tài khoản ${user.name}`,
            message: `${user.name} (${user.email}) sẽ lập tức bị đăng xuất khỏi hệ thống và không thể truy cập cho đến khi được kích hoạt lại. Bạn chắc chắn muốn tiếp tục?`,
            confirmLabel: 'Vô hiệu hóa tài khoản',
            tone: 'danger'
          })
        : true;
      if (!ok) return;
    }

    user.status = willDisable ? 'inactive' : 'active';
    setStore('staff', allStaff);
    if (appData) appData.staff = allStaff;
    if (typeof setStaffStatusRemote === 'function') {
      setStaffStatusRemote(user.id, user.status).catch(console.warn);
    }
    applyFilters();
    toast(`Đã ${user.status === 'active' ? 'kích hoạt' : 'vô hiệu hóa'} tài khoản ${user.name}`);
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'add-user-form') return;
  e.preventDefault();

  const fd = new FormData(f);
  const name = String(fd.get('name') || '').trim();
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const role = String(fd.get('role') || 'service');
  const shift = String(fd.get('shift') || 'Linh hoạt');

  const nameInput = document.querySelector('#add-user-name');
  const emailInput = document.querySelector('#add-user-email');
  const errName = document.querySelector('#err-name');
  const errEmail = document.querySelector('#err-email');

  let firstInvalid = null;

  if (!name || name.length < 3) {
    if (errName) { errName.textContent = 'Họ và tên phải có ít nhất 3 ký tự.'; errName.classList.add('active'); }
    nameInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || nameInput;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailPattern.test(email)) {
    if (errEmail) { errEmail.textContent = 'Vui lòng nhập định dạng email hợp lệ (ví dụ: user@menumind.vn).'; errEmail.classList.add('active'); }
    emailInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || emailInput;
  }

  const allStaff = staffDirectory();
  const isDuplicate = allStaff.some(u => String(u.email || '').toLowerCase() === email);
  if (isDuplicate && !firstInvalid) {
    if (errEmail) { errEmail.textContent = 'Email này đã tồn tại trong hệ thống. Vui lòng chọn email khác!'; errEmail.classList.add('active'); }
    emailInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = emailInput;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const submitButton = document.querySelector('#btn-save-user');
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Đang tạo tài khoản...';
  }

  try {
    const newUser = {
      id: uid('u'),
      name,
      email,
      role,
      shift,
      status: 'active'
    };

    if (typeof createStaffProfileRemote === 'function') {
      await createStaffProfileRemote(newUser).catch(console.warn);
    }

    allStaff.unshift(newUser);
    setStore('staff', allStaff);
    if (appData) appData.staff = allStaff;

    closeDialogSafe(document.querySelector('#user-dialog'));
    f.reset();
    applyFilters();
    const remoteActive = typeof isRemoteEnabled === 'function' && isRemoteEnabled();
    toast(
      remoteActive
        ? `Đã tạo hồ sơ ${name} (${roleDisplayName(role)}). Vui lòng cấp mật khẩu đăng nhập trên hệ thống xác thực.`
        : `Đã thêm nhân viên ${name} (${roleDisplayName(role)}) — mật khẩu mặc định cục bộ: 123456`
    );
  } catch (error) {
    toast(`Không thể tạo tài khoản: ${error.message}`, 'error');
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Lưu tài khoản';
    }
  }
});

bootPage(adminUsersPage);
