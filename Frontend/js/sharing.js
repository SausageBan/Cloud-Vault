/**
 * Aether Sharing Controller (Milestone 4)
 * - Drives both:
 *   1) Manage Share Access Modal (grant access by email + role, update role, revoke access)
 *   2) Shared With Me page (`pages/shared-files.html`)
 * - Uses safe DOM creation (`createElement` + `textContent`) for user-controlled values.
 */

const AetherSharing = (() => {
  let activeFile = null;
  let activeGrants = [];
  let onModalCloseCallback = null;
  let modalInstance = null;

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function ensureShareModalMounted() {
    if (document.getElementById('aeManageShareModal')) {
      const el = document.getElementById('aeManageShareModal');
      if (!modalInstance && window.bootstrap) {
        modalInstance = new bootstrap.Modal(el);
      }
      return el;
    }

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="modal fade" id="aeManageShareModal" tabindex="-1" aria-labelledby="aeManageShareModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
          <div class="modal-content ae-modal">
            <div class="modal-header">
              <div>
                <h2 class="modal-title fs-5" id="aeManageShareModalLabel">Manage File Access</h2>
                <div class="small text-muted mt-1" id="aeShareTargetFileName"></div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <div id="aeShareModalAlert" class="alert alert-danger small d-none" role="alert"></div>

              <form id="aeAddShareForm" class="row g-2 align-items-end mb-4" novalidate>
                <div class="col-12 col-sm-7">
                  <label for="aeShareRecipientEmail" class="form-label small text-muted mb-1">Recipient email</label>
                  <input
                    type="email"
                    id="aeShareRecipientEmail"
                    class="ae-input"
                    placeholder="colleague@domain.com"
                    required
                  >
                </div>
                <div class="col-12 col-sm-3">
                  <label for="aeShareRecipientRole" class="form-label small text-muted mb-1">Permission</label>
                  <select id="aeShareRecipientRole" class="ae-input">
                    <option value="Viewer">Viewer</option>
                    <option value="Editor">Editor</option>
                  </select>
                </div>
                <div class="col-12 col-sm-2">
                  <button type="submit" id="aeAddShareSubmitBtn" class="btn-ae-primary w-100">
                    Share
                  </button>
                </div>
              </form>

              <div class="d-flex align-items-center justify-content-between mb-2">
                <h3 class="h6 text-white mb-0">People with access</h3>
                <span id="aeShareAccessCount" class="ae-pill ae-pill-private">0 user(s)</span>
              </div>

              <div id="aeShareAccessEmpty" class="small text-muted py-3 d-none">
                This file is currently private. Add an email address above to share access.
              </div>
              <div id="aeShareAccessList"></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-ae-secondary" data-bs-dismiss="modal">Done</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrapper.firstElementChild);
    const modalEl = document.getElementById('aeManageShareModal');
    if (window.bootstrap) {
      modalInstance = new bootstrap.Modal(modalEl);
    }

    modalEl.addEventListener('hidden.bs.modal', () => {
      if (typeof onModalCloseCallback === 'function') {
        onModalCloseCallback();
      }
    });

    const form = document.getElementById('aeAddShareForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeFile) return;

      const emailInput = document.getElementById('aeShareRecipientEmail');
      const roleSelect = document.getElementById('aeShareRecipientRole');
      const alertBox = document.getElementById('aeShareModalAlert');
      const submitBtn = document.getElementById('aeAddShareSubmitBtn');

      const email = (emailInput?.value || '').trim().toLowerCase();
      const role = roleSelect?.value || 'Viewer';

      if (!email) {
        if (alertBox) {
          alertBox.textContent = 'Recipient email is required.';
          alertBox.classList.remove('d-none');
        }
        return;
      }

      if (!isValidEmail(email)) {
        if (alertBox) {
          alertBox.textContent = 'Enter a valid recipient email address.';
          alertBox.classList.remove('d-none');
        }
        return;
      }

      alertBox?.classList.add('d-none');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await AetherApp.shareFileWithUser(activeFile.id, { email, role });
        activeGrants = res.data || [];
        if (emailInput) emailInput.value = '';
        renderAccessList();
        AetherApp.showToast(`Shared "${activeFile.name}" with ${email} (${role}).`, 'success');
      } catch (err) {
        if (alertBox) {
          alertBox.textContent = err.message || 'Unable to share file.';
          alertBox.classList.remove('d-none');
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    return modalEl;
  }

  function renderAccessList() {
    const listEl = document.getElementById('aeShareAccessList');
    const emptyEl = document.getElementById('aeShareAccessEmpty');
    const countEl = document.getElementById('aeShareAccessCount');
    if (!listEl) return;

    listEl.innerHTML = '';
    if (countEl) countEl.textContent = `${activeGrants.length} user(s)`;

    if (!activeGrants.length) {
      emptyEl?.classList.remove('d-none');
      return;
    }
    emptyEl?.classList.add('d-none');

    activeGrants.forEach((grant) => {
      const row = document.createElement('div');
      row.className = 'd-flex flex-wrap align-items-center justify-content-between gap-2 p-3 rounded mb-2';
      row.style.backgroundColor = 'var(--ae-bg-app)';
      row.style.border = '1px solid var(--ae-border)';

      const left = document.createElement('div');
      left.className = 'min-w-0';

      const emailEl = document.createElement('div');
      emailEl.className = 'small fw-medium text-white text-truncate';
      emailEl.textContent = grant.email;

      const metaEl = document.createElement('div');
      metaEl.className = 'text-muted';
      metaEl.style.fontSize = '12px';
      metaEl.textContent = `Shared ${AetherApp.formatRelativeDate(grant.sharedAt)}`;

      left.appendChild(emailEl);
      left.appendChild(metaEl);

      const right = document.createElement('div');
      right.className = 'd-flex align-items-center gap-2';

      const roleSelect = document.createElement('select');
      roleSelect.className = 'ae-input';
      roleSelect.style.height = '32px';
      roleSelect.style.padding = '0 10px';
      roleSelect.style.fontSize = '12.5px';
      roleSelect.style.width = 'auto';
      roleSelect.setAttribute('aria-label', `Role for ${grant.email}`);

      ['Viewer', 'Editor'].forEach((r) => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        if (grant.role === r) opt.selected = true;
        roleSelect.appendChild(opt);
      });

      roleSelect.addEventListener('change', async () => {
        const nextRole = roleSelect.value;
        roleSelect.disabled = true;
        try {
          const res = await AetherApp.updateShareRole(activeFile.id, grant.grantId, nextRole);
          activeGrants = res.data || activeGrants;
          AetherApp.showToast(`Updated ${grant.email} to ${nextRole}.`, 'success');
        } catch (err) {
          AetherApp.showToast(err.message || 'Failed to update permission.', 'danger');
          roleSelect.value = grant.role;
        } finally {
          roleSelect.disabled = false;
        }
      });

      const revokeBtn = document.createElement('button');
      revokeBtn.type = 'button';
      revokeBtn.className = 'btn-ae-icon danger';
      revokeBtn.title = 'Revoke access';
      revokeBtn.setAttribute('aria-label', `Revoke access for ${grant.email}`);
      revokeBtn.innerHTML = '<i class="bi bi-person-x"></i>';
      revokeBtn.addEventListener('click', async () => {
        revokeBtn.disabled = true;
        try {
          const res = await AetherApp.revokeShareAccess(activeFile.id, grant.grantId);
          activeGrants = res.data || [];
          renderAccessList();
          AetherApp.showToast(`Revoked access for ${grant.email}.`, 'success');
        } catch (err) {
          AetherApp.showToast(err.message || 'Failed to revoke access.', 'danger');
          revokeBtn.disabled = false;
        }
      });

      right.appendChild(roleSelect);
      right.appendChild(revokeBtn);

      row.appendChild(left);
      row.appendChild(right);
      listEl.appendChild(row);
    });
  }

  async function openManageShareModal(file, onClosed = null) {
    if (!file) return;
    activeFile = file;
    onModalCloseCallback = onClosed;
    ensureShareModalMounted();

    const targetNameEl = document.getElementById('aeShareTargetFileName');
    const alertBox = document.getElementById('aeShareModalAlert');
    const emailInput = document.getElementById('aeShareRecipientEmail');
    const listEl = document.getElementById('aeShareAccessList');

    if (targetNameEl) targetNameEl.textContent = file.name;
    alertBox?.classList.add('d-none');
    if (emailInput) emailInput.value = '';
    if (listEl) listEl.innerHTML = '<div class="small text-muted py-2">Loading access list...</div>';

    modalInstance?.show();

    try {
      const res = await AetherApp.getFileAccessList(file.id);
      activeGrants = res.data || [];
      renderAccessList();
    } catch (err) {
      if (listEl) listEl.innerHTML = '';
      if (alertBox) {
        alertBox.textContent = err.message || 'Could not load current access list.';
        alertBox.classList.remove('d-none');
      }
    }
  }

  async function initSharedWithMePage() {
    let sharedItems = [];
    let quotaState = { usedBytes: 0, totalBytes: 10737418240 };

    const filters = {
      search: '',
      role: 'all',
      sortBy: 'date-desc'
    };

    const detailsModalEl = document.getElementById('aeSharedDetailsModal');
    const detailsModal = detailsModalEl && window.bootstrap ? new bootstrap.Modal(detailsModalEl) : null;

    await AetherApp.initShell({
      activePage: 'shared',
      pageTitle: 'Shared With Me',
      searchPlaceholder: 'Search shared files or owners...',
      onSearch: (val) => {
        filters.search = val.trim().toLowerCase();
        const localInput = document.getElementById('aeSharedSearchInput');
        if (localInput && localInput.value !== val) {
          localInput.value = val;
        }
        renderSharedTable();
      }
    });

    bindSharedFilters();
    await loadSharedWithMe();

    function bindSharedFilters() {
      const searchInput = document.getElementById('aeSharedSearchInput');
      const roleSelect = document.getElementById('aeSharedRoleFilter');
      const sortSelect = document.getElementById('aeSharedSortSelect');
      const resetBtn = document.getElementById('aeResetSharedFiltersBtn');

      searchInput?.addEventListener('input', (e) => {
        filters.search = e.target.value.trim().toLowerCase();
        renderSharedTable();
      });

      roleSelect?.addEventListener('change', (e) => {
        filters.role = e.target.value;
        renderSharedTable();
      });

      sortSelect?.addEventListener('change', (e) => {
        filters.sortBy = e.target.value;
        renderSharedTable();
      });

      resetBtn?.addEventListener('click', () => {
        filters.search = '';
        filters.role = 'all';
        filters.sortBy = 'date-desc';
        if (searchInput) searchInput.value = '';
        const headerSearch = document.getElementById('aeGlobalSearchInput');
        if (headerSearch) headerSearch.value = '';
        if (roleSelect) roleSelect.value = 'all';
        if (sortSelect) sortSelect.value = 'date-desc';
        renderSharedTable();
      });
    }

    function getFilteredSharedFiles() {
      const rows = sharedItems.filter((item) => {
        const matchesText =
          !filters.search ||
          item.name.toLowerCase().includes(filters.search) ||
          (item.owner || '').toLowerCase().includes(filters.search);

        const matchesRole =
          filters.role === 'all' ||
          (item.role || '').toLowerCase() === filters.role.toLowerCase();

        return matchesText && matchesRole;
      });

      rows.sort((a, b) => {
        if (filters.sortBy === 'name-asc') return a.name.localeCompare(b.name);
        if (filters.sortBy === 'name-desc') return b.name.localeCompare(a.name);
        if (filters.sortBy === 'owner-asc') return (a.owner || '').localeCompare(b.owner || '');
        if (filters.sortBy === 'date-asc') return new Date(a.sharedAt) - new Date(b.sharedAt);
        return new Date(b.sharedAt) - new Date(a.sharedAt);
      });

      return rows;
    }

    function openSharedDetails(item) {
      document.getElementById('aeSharedDetailName').textContent = item.name;
      document.getElementById('aeSharedDetailOwner').textContent = `${item.owner} (${item.ownerEmail || 'member'})`;
      document.getElementById('aeSharedDetailRole').textContent = item.role;
      document.getElementById('aeSharedDetailSize').textContent = AetherApp.formatBytes(item.sizeBytes);
      document.getElementById('aeSharedDetailDate').textContent = AetherApp.formatRelativeDate(item.sharedAt);
      detailsModal?.show();
    }

    function renderSharedTable() {
      const tbody = document.getElementById('aeSharedFilesBody');
      const tableWrap = document.getElementById('aeSharedTableWrap');
      const emptyEl = document.getElementById('aeSharedEmptyState');
      const countLabel = document.getElementById('aeSharedCountLabel');
      if (!tbody) return;

      const rows = getFilteredSharedFiles();
      if (countLabel) {
        countLabel.textContent = `Showing ${rows.length} of ${sharedItems.length} shared file(s)`;
      }

      tbody.innerHTML = '';
      if (!rows.length) {
        tableWrap?.classList.add('d-none');
        emptyEl?.classList.remove('d-none');
        return;
      }

      tableWrap?.classList.remove('d-none');
      emptyEl?.classList.add('d-none');

      rows.forEach((item) => {
        const tr = document.createElement('tr');

        const tdName = document.createElement('td');
        const cell = document.createElement('div');
        cell.className = 'ae-file-cell';

        const badge = document.createElement('span');
        badge.className = 'ae-file-badge';
        const icon = document.createElement('i');
        icon.className = `bi ${AetherApp.getFileIconClass(item.extension)}`;
        badge.appendChild(icon);

        const nameEl = document.createElement('span');
        nameEl.className = 'ae-file-name';
        nameEl.textContent = item.name;

        cell.appendChild(badge);
        cell.appendChild(nameEl);
        tdName.appendChild(cell);

        const tdOwner = document.createElement('td');
        tdOwner.className = 'text-muted small text-nowrap';
        tdOwner.textContent = item.owner || 'Owner';

        const tdRole = document.createElement('td');
        const pill = document.createElement('span');
        const isEditor = item.role === 'Editor';
        pill.className = `ae-pill ${isEditor ? 'ae-pill-shared' : 'ae-pill-private'}`;
        pill.textContent = item.role || 'Viewer';
        tdRole.appendChild(pill);

        const tdDate = document.createElement('td');
        tdDate.className = 'text-muted small text-nowrap';
        tdDate.textContent = AetherApp.formatRelativeDate(item.sharedAt);

        const tdSize = document.createElement('td');
        tdSize.className = 'text-muted small text-nowrap';
        tdSize.textContent = AetherApp.formatBytes(item.sizeBytes);

        const tdActions = document.createElement('td');
        tdActions.className = 'text-end text-nowrap';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'btn-ae-icon me-1';
        dlBtn.title = 'Download shared file';
        dlBtn.setAttribute('aria-label', `Download ${item.name}`);
        dlBtn.innerHTML = '<i class="bi bi-download"></i>';
        dlBtn.addEventListener('click', async () => {
          try {
            const res = await AetherApp.getDownloadUrl(item.id);
            if (res.isMock) {
              AetherApp.showToast(res.message, 'info');
            } else if (res.downloadUrl) {
              window.location.assign(res.downloadUrl);
            }
          } catch (err) {
            AetherApp.showToast(err.message, 'danger');
          }
        });

        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'btn-ae-icon me-1';
        infoBtn.title = 'Sharing details';
        infoBtn.setAttribute('aria-label', `Details for ${item.name}`);
        infoBtn.innerHTML = '<i class="bi bi-info-circle"></i>';
        infoBtn.addEventListener('click', () => openSharedDetails(item));

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn-ae-icon danger';
        removeBtn.title = 'Remove from Shared With Me';
        removeBtn.setAttribute('aria-label', `Remove ${item.name} from shared list`);
        removeBtn.innerHTML = '<i class="bi bi-box-arrow-left"></i>';
        removeBtn.addEventListener('click', async () => {
          const confirmed = await AetherApp.confirmAction({
            title: 'Remove Shared File',
            message: "Remove this item from your Shared With Me view? The owner's file will not be deleted.",
            targetText: item.name,
            confirmLabel: 'Remove from List'
          });
          if (!confirmed) return;
          removeBtn.disabled = true;
          try {
            await AetherApp.removeSharedWithMeItem(item.id);
            AetherApp.showToast(`Removed "${item.name}" from Shared With Me.`, 'success');
            await loadSharedWithMe();
          } catch (err) {
            AetherApp.showToast(err.message || 'Unable to remove shared item.', 'danger');
            removeBtn.disabled = false;
          }
        });

        tdActions.appendChild(dlBtn);
        tdActions.appendChild(infoBtn);
        tdActions.appendChild(removeBtn);

        tr.appendChild(tdName);
        tr.appendChild(tdOwner);
        tr.appendChild(tdRole);
        tr.appendChild(tdDate);
        tr.appendChild(tdSize);
        tr.appendChild(tdActions);
        tbody.appendChild(tr);
      });
    }

    async function loadSharedWithMe() {
      const errBanner = document.getElementById('aeSharedErrorAlert');
      const tbody = document.getElementById('aeSharedFilesBody');
      errBanner?.classList.add('d-none');

      try {
        const res = await AetherApp.getSharedFiles();
        sharedItems = res.data.files || [];
        quotaState = res.data.quota || quotaState;

        const mockBadge = document.getElementById('aeSharedMockBadge');
        mockBadge?.classList.toggle('d-none', !res.isMock);

        AetherApp.updateSidebarQuota(quotaState.usedBytes, quotaState.totalBytes);
        renderSharedTable();
      } catch (err) {
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Unable to load shared files.</td></tr>';
        }
        if (errBanner) {
          errBanner.textContent = err.message || 'Failed to load shared files.';
          errBanner.classList.remove('d-none');
        }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('aeSharedWithMePage')) {
      initSharedWithMePage();
    }
  });

  return {
    openManageShareModal,
    initSharedWithMePage
  };
})();