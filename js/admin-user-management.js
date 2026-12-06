/**
 * ============================================================================
 * MENUMIND - MODULE QUẢN LÝ TÀI KHOẢN NHÂN SỰ & PHÂN QUYỀN THỜI GIAN THỰC (S15)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

const USER_FILTER_KEY = 'menumind:userFilters';
let userFiltersRestored = false;

function loadUserFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(USER_FILTER_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        query: String(raw.query || ''),
        role: String(raw.role || 'all'),
        status: String(raw.status || 'all')
      };
    }
  } catch {}
  return { query: '', role: 'all', status: 'all' };
}

function saveUserFilters() {
  try {
    sessionStorage.setItem(USER_FILTER_KEY, JSON.stringify({
      query: (document.querySelector('#user-search')?.value || '').trim(),
      role: document.querySelector('#user-role-filter')?.value || 'all',
      status: document.querySelector('#user-status-filter')?.value || 'all'
    }));
  } catch {}
}

function staffDirectory() {
  const remoteStaff = getStore('staff', appData.staff || []);
  const currentStaff = getAuthSession()?.staff;
  const directory = Array.isArray(remoteStaff) ? [...remoteStaff] : [];
  if (currentStaff?.email && !directory.some(item => String(item.email).toLowerCase() === String(currentStaff.email).toLowerCase())) {
    directory.unshift({ ...currentStaff, shift: currentStaff.shift || 'Cả ngày', currentSession: true });
  }
  return directory;
}

function countActiveAdmins(list) {
  return (list || []).filter(u => u && u.role === 'admin' && (u.status || 'active') === 'active').length;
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
          <div class="row-action-group">
            <button type="button" class="link-button" data-edit-user="${escapeHtml(user.id)}">Sửa</button>
            <button 
              type="button"
              class="link-button ${user.status === 'active' ? 'danger-text' : ''}" 
              data-toggle-user="${escapeHtml(user.id)}" 
              ${isCurrent ? 'disabled title="Không thể vô hiệu hóa tài khoản đang đăng nhập"' : ''}>
              ${isCurrent ? 'Đang đăng nhập' : user.status === 'active' ? 'Vô hiệu hóa' : 'Kích hoạt'}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function applyFilters(restoreFocusSelector = '') {
  if (!userFiltersRestored) {
    userFiltersRestored = true;
    const saved = loadUserFilters();
    const s = document.querySelector('#user-search');
    const r = document.querySelector('#user-role-filter');
    const st = document.querySelector('#user-status-filter');
    if (s) s.value = saved.query;
    if (r) r.value = saved.role;
    if (st) st.value = saved.status;
  }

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

  if (restoreFocusSelector) {
    document.querySelector(restoreFocusSelector)?.focus?.();
  }
}

function adminUsersPage() {
  applyFilters();
}

function openUserModal(user = null, triggerEl = null) {
  const dialog = document.querySelector('#user-dialog');
  const form = document.querySelector('#add-user-form');
  const titleEl = document.querySelector('#dialog-title');
  const editIdEl = document.querySelector('#edit-user-id');
  const nameInput = document.querySelector('#add-user-name');
  const emailInput = document.querySelector('#add-user-email');
  const roleSelect = document.querySelector('#add-user-role');
  const shiftSelect = document.querySelector('#add-user-shift');
  const saveBtn = document.querySelector('#btn-save-user');
  if (!dialog || !form) return;

  form.reset();
  form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  document.querySelectorAll('#user-dialog .field-error').forEach(el => {
    el.textContent = '';
    el.classList.remove('active');
  });

  if (user) {
    if (titleEl) titleEl.textContent = `Chỉnh sửa hồ sơ: ${user.name}`;
    if (editIdEl) editIdEl.value = user.id;
    if (nameInput) nameInput.value = user.name || '';
    if (emailInput) { emailInput.value = user.email || ''; emailInput.readOnly = true; }
    if (roleSelect) roleSelect.value = user.role || 'service';
    if (shiftSelect) shiftSelect.value = user.shift || 'Linh hoạt';
    if (saveBtn) saveBtn.textContent = 'Lưu thay đổi';
  } else {
    if (titleEl) titleEl.textContent = 'Thêm nhân viên mới';
    if (editIdEl) editIdEl.value = '';
    if (emailInput) { emailInput.value = ''; emailInput.readOnly = false; }
    if (saveBtn) saveBtn.textContent = 'Lưu tài khoản';
  }
  openDialogSafe(dialog, triggerEl ? { returnFocusTo: triggerEl } : {});
  nameInput?.focus?.();
}

const debouncedUserSearch = typeof debounce === 'function'
  ? debounce(() => {
      saveUserFilters();
      applyFilters();
    }, 220)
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
    saveUserFilters();
    applyFilters();
  }
});

function setStaffStatusLocal(userId, nextStatus, restoreFocus = false) {
  const allStaff = staffDirectory();
  const user = allStaff.find(u => u.id === userId);
  if (!user) return null;
  user.status = nextStatus;
  setStore('staff', allStaff);
  if (appData) appData.staff = allStaff;
  if (typeof setStaffStatusRemote === 'function') {
    setStaffStatusRemote(user.id, user.status).catch(console.warn);
  }
  applyFilters(restoreFocus ? `[data-toggle-user="${userId}"]` : '');
  return user;
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-open-add-user') {
    openUserModal(null, b);
    return;
  }

  if (b.id === 'btn-export-users-csv') {
    const allStaff = staffDirectory();
    if (typeof downloadCsvFile === 'function') {
      downloadCsvFile(
        `menumind-nhan-su-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Mã NV', 'Họ và tên', 'Email', 'Vai trò', 'Ca làm việc', 'Trạng thái'],
        allStaff.map(u => [u.id, u.name, u.email, roleDisplayName(u.role), u.shift || 'Linh hoạt', statusLabel(u.status || 'active')])
      );
      toast(`Đã xuất danh sách ${allStaff.length} nhân sự ra CSV`);
    }
    return;
  }

  if (b.dataset.editUser) {
    const allStaff = staffDirectory();
    const user = allStaff.find(u => u.id === b.dataset.editUser);
    if (user) openUserModal(user, b);
    return;
  }

  if (b.id === 'btn-reset-filters') {
    const searchInput = document.querySelector('#user-search');
    const roleSelect = document.querySelector('#user-role-filter');
    const statusSelect = document.querySelector('#user-status-filter');
    if (searchInput) searchInput.value = '';
    if (roleSelect) roleSelect.value = 'all';
    if (statusSelect) statusSelect.value = 'all';
    saveUserFilters();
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
    if (willDisable && user.role === 'admin' && countActiveAdmins(allStaff) <= 1) {
      toast('Không thể vô hiệu hóa Quản trị viên hoạt động duy nhất của hệ thống', 'error');
      return;
    }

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

    const prevStatus = user.status || 'active';
    const nextStatus = willDisable ? 'inactive' : 'active';
    setStaffStatusLocal(user.id, nextStatus, true);
    toast(`Đã ${nextStatus === 'active' ? 'kích hoạt' : 'vô hiệu hóa'} tài khoản ${user.name}`, {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        setStaffStatusLocal(user.id, prevStatus, true);
        toast(`Đã hoàn tác trạng thái tài khoản ${user.name}`);
      }
    });
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'add-user-form') return;
  e.preventDefault();

  const fd = new FormData(f);
  const editId = String(fd.get('editId') || '').trim();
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
  if (!editId && (!email || !emailPattern.test(email))) {
    if (errEmail) { errEmail.textContent = 'Vui lòng nhập định dạng email hợp lệ (ví dụ: user@menumind.vn).'; errEmail.classList.add('active'); }
    emailInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || emailInput;
  }

  const allStaff = staffDirectory();
  const existingUser = editId ? allStaff.find(u => u.id === editId) : null;

  if (existingUser && existingUser.role === 'admin' && role !== 'admin' && (existingUser.status || 'active') === 'active' && countActiveAdmins(allStaff) <= 1) {
    toast('Không thể hạ quyền Quản trị viên đang hoạt động duy nhất của hệ thống', 'error');
    return;
  }

  const isDuplicate = !editId && allStaff.some(u => String(u.email || '').toLowerCase() === email);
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
    submitButton.textContent = editId ? 'Đang lưu...' : 'Đang tạo tài khoản...';
  }

  try {
    if (existingUser) {
      existingUser.name = name;
      existingUser.role = role;
      existingUser.shift = shift;
      setStore('staff', allStaff);
      if (appData) appData.staff = allStaff;

      // Đồng bộ phiên đang đăng nhập nếu quản trị viên tự đổi tên hoặc ca làm
      const sess = getAuthSession();
      if (sess?.staff && String(sess.staff.email).toLowerCase() === String(existingUser.email).toLowerCase()) {
        sess.staff = { ...sess.staff, name, role, shift };
        sessionStorage.setItem('menumind:session', JSON.stringify(sess));
        if (typeof updateRolePill === 'function') updateRolePill();
      }

      closeDialogSafe(document.querySelector('#user-dialog'));
      f.reset();
      applyFilters();
      toast(`Đã cập nhật hồ sơ nhân sự ${name} (${roleDisplayName(role)})`);
    } else {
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
    }
  } catch (error) {
    toast(`Không thể lưu tài khoản: ${error.message}`, 'error');
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Lưu tài khoản';
    }
  }
});

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (typeof isTypingTarget === 'function' && isTypingTarget(e.target)) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    openUserModal(null);
  }
});

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: '/', desc: 'Tìm nhanh nhân sự theo tên hoặc email' },
    { keys: 'N', desc: 'Mở hộp thoại thêm nhân viên mới' }
  ]);
}

bootPage(adminUsersPage);

