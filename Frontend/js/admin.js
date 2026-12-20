/**
 * Aether Profile & Administration Controller (Milestone 6)
 * - Drives:
 *   1) pages/profile.html
 *   2) pages/admin/dashboard.html
 *   3) pages/admin/users.html
 *   4) pages/admin/activity-logs.html
 */

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('aeProfilePage')) {
    initProfilePage();
  }
  if (document.getElementById('aeAdminDashboardPage')) {
    initAdminDashboardPage();
  }
  if (document.getElementById('aeAdminUsersPage')) {
    initAdminUsersPage();
  }
  if (document.getElementById('aeAdminLogsPage')) {
    initAdminLogsPage();
  }
});

async function initProfilePage() {
  const user = await AetherApp.initShell({
    activePage: 'profile',
    pageTitle: 'Account Profile',
    searchPlaceholder: 'Search workspace...'
  });

  const filesRes = await AetherApp.getMyFiles().catch(() => null);
  if (filesRes?.data?.quota) {
    AetherApp.updateSidebarQuota(filesRes.data.quota.usedBytes, filesRes.data.quota.totalBytes);
  }

  const nameInput = document.getElementById('aeProfileNameInput');
  const emailInput = document.getElementById('aeProfileEmailInput');
  const roleBadge = document.getElementById('aeProfileRoleBadge');
  const avatarBox = document.getElementById('aeProfileLargeAvatar');

  if (nameInput) nameInput.value = user.name || '';
  if (emailInput) emailInput.value = user.email || '';
  if (roleBadge) roleBadge.textContent = user.role === 'admin' ? 'Administrator' : 'Registered Member';
  if (avatarBox) avatarBox.textContent = user.initials || 'U';

  let mfaEnabled = Boolean(user.mfaEnabled);
  const mfaStatus = document.getElementById('aeMfaStatus');
  const mfaEnableButton = document.getElementById('aeMfaEnableButton');
  const mfaDisableButton = document.getElementById('aeMfaDisableButton');
  const mfaModalElement = document.getElementById('aeMfaSetupModal');
  const mfaModal = mfaModalElement ? bootstrap.Modal.getOrCreateInstance(mfaModalElement) : null;
  const renderMfaState = () => {
    if (mfaStatus) {
      mfaStatus.textContent = mfaEnabled ? 'Enabled' : 'Disabled';
      mfaStatus.className = `ae-pill ${mfaEnabled ? 'ae-pill-private' : 'ae-pill-mock'}`;
    }
    mfaEnableButton?.classList.toggle('d-none', mfaEnabled);
    mfaDisableButton?.classList.toggle('d-none', !mfaEnabled);
  };
  renderMfaState();

  mfaEnableButton?.addEventListener('click', async () => {
    mfaEnableButton.disabled = true;
    try {
      const setup = await AetherApp.setupMfa();
      document.getElementById('aeMfaQrCode').src = setup.data.qrCodeDataUrl;
      document.getElementById('aeMfaManualKey').textContent = setup.data.manualKey;
      document.getElementById('aeMfaEnableCode').value = '';
      mfaModal?.show();
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to start authenticator setup.', 'danger');
    } finally {
      mfaEnableButton.disabled = false;
    }
  });

  document.getElementById('aeMfaEnableForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const codeInput = document.getElementById('aeMfaEnableCode');
    const verifyButton = document.getElementById('aeMfaVerifyButton');
    verifyButton.disabled = true;
    try {
      await AetherApp.enableMfa({ code: codeInput.value.trim() });
      mfaEnabled = true;
      renderMfaState();
      mfaModal?.hide();
      AetherApp.showToast('Microsoft Authenticator is enabled for sign-in.', 'success');
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to verify the authenticator code.', 'danger');
    } finally {
      verifyButton.disabled = false;
    }
  });

  mfaDisableButton?.addEventListener('click', async () => {
    const confirmed = await AetherApp.confirmAction({
      title: 'Disable multi-factor authentication',
      message: 'Your account will no longer require an authenticator code when signing in.',
      confirmLabel: 'Disable MFA'
    });
    if (!confirmed) return;

    mfaDisableButton.disabled = true;
    try {
      await AetherApp.disableMfa();
      mfaEnabled = false;
      renderMfaState();
      AetherApp.showToast('Multi-factor authentication is disabled.', 'success');
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to disable multi-factor authentication.', 'danger');
    } finally {
      mfaDisableButton.disabled = false;
    }
  });

  const profileForm = document.getElementById('aeProfileDetailsForm');
  profileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('aeSaveProfileBtn');
    if (saveBtn) saveBtn.disabled = true;

    try {
      const res = await AetherApp.updateProfile({ name: nameInput.value });
      if (avatarBox) avatarBox.textContent = res.data.initials;
      const headerAvatar = document.getElementById('aeHeaderAvatar');
      if (headerAvatar) headerAvatar.textContent = res.data.initials;
      const sidebarAvatar = document.querySelector('#aeSidebar .ae-user-chip .ae-avatar');
      const sidebarName = document.querySelector('#aeSidebar .ae-user-name');
      if (sidebarAvatar) sidebarAvatar.textContent = res.data.initials;
      if (sidebarName) sidebarName.textContent = res.data.name;
      AetherApp.showToast('Profile display name updated.', 'success');
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to update profile.', 'danger');
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  const pwForm = document.getElementById('aeChangePasswordForm');
  pwForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const curEl = document.getElementById('aeCurrentPassword');
    const newEl = document.getElementById('aeNewPassword');
    const confirmEl = document.getElementById('aeConfirmNewPassword');
    const errBox = document.getElementById('aePasswordErrorAlert');

    errBox?.classList.add('d-none');

    if (newEl.value !== confirmEl.value) {
      if (errBox) {
        errBox.textContent = 'New password and confirmation do not match.';
        errBox.classList.remove('d-none');
      }
      return;
    }

    try {
      await AetherApp.changePassword({
        currentPassword: curEl.value,
        newPassword: newEl.value
      });
      curEl.value = '';
      newEl.value = '';
      confirmEl.value = '';
      AetherApp.showToast('Password updated successfully.', 'success');
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || 'Unable to change password.';
        errBox.classList.remove('d-none');
      }
    }
  });
}

async function initAdminDashboardPage() {
  await AetherApp.initShell({
    activePage: 'admin-dashboard',
    pageTitle: 'Admin Dashboard',
    searchPlaceholder: 'Search admin logs...'
  });

  try {
    const res = await AetherApp.getAdminDashboardData();
    const { metrics, recentLogs, quota } = res.data;

    document.getElementById('aeAdminMockBadge')?.classList.toggle('d-none', !res.isMock);
    if (quota) AetherApp.updateSidebarQuota(quota.usedBytes, quota.totalBytes);

    document.getElementById('aeAdminTotalUsers').textContent = metrics.totalUsers;
    document.getElementById('aeAdminActiveUsers').textContent = metrics.activeUsers;
    document.getElementById('aeAdminTotalStorage').textContent = AetherApp.formatBytes(metrics.totalUsedBytes);
    document.getElementById('aeAdminManagedFiles').textContent = metrics.totalFilesManaged;

    const tbody = document.getElementById('aeAdminRecentLogsBody');
    if (tbody) {
      tbody.innerHTML = '';
      (recentLogs || []).forEach((log) => {
        const tr = document.createElement('tr');

        const tdTime = document.createElement('td');
        tdTime.className = 'text-muted small text-nowrap';
        tdTime.textContent = AetherApp.formatRelativeDate(log.timestamp);

        const tdActor = document.createElement('td');
        tdActor.className = 'small text-white';
        tdActor.textContent = log.actor;

        const tdCat = document.createElement('td');
        const pill = document.createElement('span');
        pill.className = `ae-pill ${log.severity === 'Warning' ? 'ae-pill-mock' : 'ae-pill-private'}`;
        pill.textContent = log.category;
        tdCat.appendChild(pill);

        const tdAction = document.createElement('td');
        tdAction.className = 'small text-muted';
        tdAction.textContent = log.action;

        tr.appendChild(tdTime);
        tr.appendChild(tdActor);
        tr.appendChild(tdCat);
        tr.appendChild(tdAction);
        tbody.appendChild(tr);
      });
    }
  } catch (err) {
    const errEl = document.getElementById('aeAdminDashboardError');
    if (errEl) {
      errEl.textContent = err.message || 'Failed to load admin overview.';
      errEl.classList.remove('d-none');
    }
  }
}

async function initAdminUsersPage() {
  let users = [];
  let selectedUser = null;
  const filters = { search: '', status: 'all' };

  const editModalEl = document.getElementById('aeEditUserModal');
  const editModal = editModalEl && window.bootstrap ? new bootstrap.Modal(editModalEl) : null;

  await AetherApp.initShell({
    activePage: 'admin-users',
    pageTitle: 'User Management',
    searchPlaceholder: 'Search users by name or email...',
    onSearch: (val) => {
      filters.search = val.trim().toLowerCase();
      const localInput = document.getElementById('aeAdminUserSearch');
      if (localInput && localInput.value !== val) localInput.value = val;
      renderUsersTable();
    }
  });

  document.getElementById('aeAdminUserSearch')?.addEventListener('input', (e) => {
    filters.search = e.target.value.trim().toLowerCase();
    renderUsersTable();
  });

  document.getElementById('aeAdminUserStatusFilter')?.addEventListener('change', (e) => {
    filters.status = e.target.value;
    renderUsersTable();
  });

  document.getElementById('aeEditUserForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedUser) return;

    const role = document.getElementById('aeEditUserRole').value;
    const status = document.getElementById('aeEditUserStatus').value;
    const quotaGb = parseFloat(document.getElementById('aeEditUserQuotaGb').value);
    const saveBtn = document.getElementById('aeSaveUserEditBtn');

    if (!Number.isFinite(quotaGb) || quotaGb <= 0) {
      AetherApp.showToast('Enter a valid storage quota in GB.', 'warning');
      return;
    }

    if (saveBtn) saveBtn.disabled = true;
    try {
      await AetherApp.updateAdminUser(selectedUser.id, {
        role,
        status,
        totalBytes: Math.round(quotaGb * 1024 * 1024 * 1024)
      });
      editModal?.hide();
      AetherApp.showToast(`Updated account for ${selectedUser.email}.`, 'success');
      await loadUsers();
    } catch (err) {
      AetherApp.showToast(err.message || 'Failed to update user.', 'danger');
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  function openEditUserModal(user) {
    selectedUser = user;
    document.getElementById('aeEditUserTarget').textContent = `${user.name} (${user.email})`;
    document.getElementById('aeEditUserRole').value = user.role;
    document.getElementById('aeEditUserStatus').value = user.status;
    document.getElementById('aeEditUserQuotaGb').value = (user.totalBytes / (1024 * 1024 * 1024)).toFixed(1);
    editModal?.show();
  }

  function renderUsersTable() {
    const tbody = document.getElementById('aeAdminUsersBody');
    if (!tbody) return;

    const rows = users.filter((u) => {
      const matchText =
        !filters.search ||
        u.name.toLowerCase().includes(filters.search) ||
        u.email.toLowerCase().includes(filters.search);
      const matchStatus =
        filters.status === 'all' || u.status.toLowerCase() === filters.status.toLowerCase();
      return matchText && matchStatus;
    });

    tbody.innerHTML = '';
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No matching user accounts.</td></tr>';
      return;
    }

    rows.forEach((user) => {
      const tr = document.createElement('tr');

      const tdUser = document.createElement('td');
      const nameDiv = document.createElement('div');
      nameDiv.className = 'small fw-medium text-white';
      nameDiv.textContent = user.name;
      const emailDiv = document.createElement('div');
      emailDiv.className = 'text-muted';
      emailDiv.style.fontSize = '12px';
      emailDiv.textContent = user.email;
      tdUser.appendChild(nameDiv);
      tdUser.appendChild(emailDiv);

      const tdRole = document.createElement('td');
      const rolePill = document.createElement('span');
      rolePill.className = `ae-pill ${user.role === 'admin' ? 'ae-pill-mock' : 'ae-pill-private'}`;
      rolePill.textContent = user.role === 'admin' ? 'Admin' : 'User';
      tdRole.appendChild(rolePill);

      const tdStatus = document.createElement('td');
      const statusPill = document.createElement('span');
      statusPill.className = `ae-pill ${user.status === 'Active' ? 'ae-pill-shared' : 'ae-pill-private'}`;
      if (user.status !== 'Active') {
        statusPill.style.color = 'var(--ae-danger)';
        statusPill.style.borderColor = 'rgba(225, 91, 100, 0.35)';
      }
      statusPill.textContent = user.status;
      tdStatus.appendChild(statusPill);

      const tdQuota = document.createElement('td');
      tdQuota.className = 'small text-muted text-nowrap';
      tdQuota.textContent = `${AetherApp.formatBytes(user.usedBytes)} / ${AetherApp.formatBytes(user.totalBytes)}`;

      const tdLast = document.createElement('td');
      tdLast.className = 'small text-muted text-nowrap';
      tdLast.textContent = AetherApp.formatRelativeDate(user.lastActive);

      const tdActions = document.createElement('td');
      tdActions.className = 'text-end text-nowrap';
      const manageBtn = document.createElement('button');
      manageBtn.type = 'button';
      manageBtn.className = 'btn-ae-secondary';
      manageBtn.style.height = '30px';
      manageBtn.style.padding = '0 10px';
      manageBtn.style.fontSize = '12.5px';
      manageBtn.innerHTML = '<i class="bi bi-sliders"></i><span>Manage</span>';
      manageBtn.addEventListener('click', () => openEditUserModal(user));
      tdActions.appendChild(manageBtn);

      tr.appendChild(tdUser);
      tr.appendChild(tdRole);
      tr.appendChild(tdStatus);
      tr.appendChild(tdQuota);
      tr.appendChild(tdLast);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  async function loadUsers() {
    try {
      const res = await AetherApp.getAdminUsers();
      users = res.data.users || [];
      document.getElementById('aeAdminUsersMockBadge')?.classList.toggle('d-none', !res.isMock);
      if (res.data.quota) {
        AetherApp.updateSidebarQuota(res.data.quota.usedBytes, res.data.quota.totalBytes);
      }
      renderUsersTable();
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to load users.', 'danger');
    }
  }

  await loadUsers();
}

async function initAdminLogsPage() {
  let logs = [];
  const filters = { search: '', category: 'all' };

  await AetherApp.initShell({
    activePage: 'admin-logs',
    pageTitle: 'System Activity Logs',
    searchPlaceholder: 'Search audit logs...',
    onSearch: (val) => {
      filters.search = val.trim().toLowerCase();
      const localInput = document.getElementById('aeLogsSearchInput');
      if (localInput && localInput.value !== val) localInput.value = val;
      renderLogsTable();
    }
  });

  document.getElementById('aeLogsSearchInput')?.addEventListener('input', (e) => {
    filters.search = e.target.value.trim().toLowerCase();
    renderLogsTable();
  });

  document.getElementById('aeLogsCategoryFilter')?.addEventListener('change', (e) => {
    filters.category = e.target.value;
    renderLogsTable();
  });

  function renderLogsTable() {
    const tbody = document.getElementById('aeAdminLogsBody');
    if (!tbody) return;

    const rows = logs.filter((l) => {
      const matchText =
        !filters.search ||
        l.actor.toLowerCase().includes(filters.search) ||
        l.action.toLowerCase().includes(filters.search);
      const matchCat =
        filters.category === 'all' || l.category.toLowerCase() === filters.category.toLowerCase();
      return matchText && matchCat;
    });

    tbody.innerHTML = '';
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">No matching audit log entries.</td></tr>';
      return;
    }

    rows.forEach((log) => {
      const tr = document.createElement('tr');

      const tdTime = document.createElement('td');
      tdTime.className = 'small text-muted text-nowrap';
      tdTime.textContent = AetherApp.formatRelativeDate(log.timestamp);

      const tdActor = document.createElement('td');
      tdActor.className = 'small text-white';
      tdActor.textContent = log.actor;

      const tdCat = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = `ae-pill ${log.severity === 'Warning' ? 'ae-pill-mock' : 'ae-pill-private'}`;
      pill.textContent = log.category;
      tdCat.appendChild(pill);

      const tdAction = document.createElement('td');
      tdAction.className = 'small text-muted';
      tdAction.textContent = log.action;

      const tdIp = document.createElement('td');
      tdIp.className = 'small text-muted text-nowrap';
      tdIp.textContent = log.ipAddress || '—';

      tr.appendChild(tdTime);
      tr.appendChild(tdActor);
      tr.appendChild(tdCat);
      tr.appendChild(tdAction);
      tr.appendChild(tdIp);
      tbody.appendChild(tr);
    });
  }

  try {
    const res = await AetherApp.getSystemActivityLogs();
    logs = res.data.logs || [];
    document.getElementById('aeLogsMockBadge')?.classList.toggle('d-none', !res.isMock);
    if (res.data.quota) {
      AetherApp.updateSidebarQuota(res.data.quota.usedBytes, res.data.quota.totalBytes);
    }
    renderLogsTable();
  } catch (err) {
    AetherApp.showToast(err.message || 'Unable to load system logs.', 'danger');
  }
}