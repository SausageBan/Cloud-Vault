/**
 * Aether Trash & Storage Overview Controller (Milestone 5)
 * - Drives `pages/trash.html` (restore, permanent delete, empty trash, search, sort)
 *   and `pages/storage.html` (quota breakdown by file type, largest files, cleanup links)
 * - Uses safe DOM creation (`createElement` + `textContent`) for user-controlled values.
 */

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('aeTrashPage')) {
    initTrashPage();
  }

  if (document.getElementById('aeStorageOverviewPage')) {
    initStorageOverviewPage();
  }
});

async function initTrashPage() {
  let trashItems = [];
  let quotaState = { usedBytes: 0, totalBytes: 10737418240 };
  let pendingPermDeleteAction = null;
  const permDeleteModalEl = document.getElementById('aeConfirmPermDeleteModal');
  const permDeleteModal = permDeleteModalEl && window.bootstrap
    ? new bootstrap.Modal(permDeleteModalEl)
    : null;
  const confirmPermDeleteBtn = document.getElementById('aeConfirmPermDeleteBtn');

  confirmPermDeleteBtn?.addEventListener('click', async () => {
    if (typeof pendingPermDeleteAction !== 'function') return;
    const action = pendingPermDeleteAction;
    confirmPermDeleteBtn.disabled = true;
    try {
      await action();
      pendingPermDeleteAction = null;
      permDeleteModal?.hide();
    } catch (err) {
      AetherApp.showToast(err.message || 'Unable to permanently delete item.', 'danger');
    } finally {
      confirmPermDeleteBtn.disabled = false;
    }
  });

  permDeleteModalEl?.addEventListener('hidden.bs.modal', () => {
    pendingPermDeleteAction = null;
  });

  function openPermDeleteModal({ title, message, targetText, onConfirm }) {
    if (!permDeleteModal) {
      AetherApp.showToast('Confirmation dialog is unavailable. Please reload and try again.', 'danger');
      return;
    }
    pendingPermDeleteAction = onConfirm;
    document.getElementById('aeConfirmPermDeleteModalLabel').textContent = title;
    document.getElementById('aePermDeleteMessage').textContent = message;
    document.getElementById('aePermDeleteTarget').textContent = targetText;
    permDeleteModal.show();
  }

  const filters = {
    search: '',
    sortBy: 'date-desc'
  };

  await AetherApp.initShell({
    activePage: 'trash',
    pageTitle: 'Trash',
    searchPlaceholder: 'Search deleted files...',
    onSearch: (val) => {
      filters.search = val.trim().toLowerCase();
      const localInput = document.getElementById('aeTrashSearchInput');
      if (localInput && localInput.value !== val) {
        localInput.value = val;
      }
      renderTrashTable();
    }
  });

  bindTrashControls();
  await loadTrash();

  function bindTrashControls() {
    const searchInput = document.getElementById('aeTrashSearchInput');
    const sortSelect = document.getElementById('aeTrashSortSelect');
    const resetBtn = document.getElementById('aeResetTrashFiltersBtn');
    const emptyTrashBtn = document.getElementById('aeEmptyTrashBtn');

    searchInput?.addEventListener('input', (e) => {
      filters.search = e.target.value.trim().toLowerCase();
      renderTrashTable();
    });

    sortSelect?.addEventListener('change', (e) => {
      filters.sortBy = e.target.value;
      renderTrashTable();
    });

    resetBtn?.addEventListener('click', () => {
      filters.search = '';
      filters.sortBy = 'date-desc';
      if (searchInput) searchInput.value = '';
      const headerSearch = document.getElementById('aeGlobalSearchInput');
      if (headerSearch) headerSearch.value = '';
      if (sortSelect) sortSelect.value = 'date-desc';
      renderTrashTable();
    });

    emptyTrashBtn?.addEventListener('click', () => {
      if (!trashItems.length) {
        AetherApp.showToast('Trash is already empty.', 'info');
        return;
      }

      openPermDeleteModal({
        title: 'Empty Trash',
        message: `Permanently delete all ${trashItems.length} item(s) in Trash? This cannot be undone.`,
        targetText: `${trashItems.length} file(s) queued for permanent removal`,
        onConfirm: async () => {
          emptyTrashBtn.disabled = true;
          try {
            await AetherApp.emptyTrash();
            AetherApp.showToast('Trash emptied and storage quota updated.', 'success');
            await loadTrash();
          } catch (err) {
            emptyTrashBtn.disabled = trashItems.length === 0;
            throw err;
          }
        }
      });
    });
  }

  function getFilteredTrashItems() {
    const list = trashItems.filter((item) => {
      return !filters.search || item.name.toLowerCase().includes(filters.search);
    });

    list.sort((a, b) => {
      if (filters.sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (filters.sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (filters.sortBy === 'size-desc') return (b.sizeBytes || 0) - (a.sizeBytes || 0);
      if (filters.sortBy === 'size-asc') return (a.sizeBytes || 0) - (b.sizeBytes || 0);
      if (filters.sortBy === 'date-asc') return new Date(a.deletedAt) - new Date(b.deletedAt);
      return new Date(b.deletedAt) - new Date(a.deletedAt);
    });

    return list;
  }

  function renderTrashTable() {
    const tbody = document.getElementById('aeTrashBody');
    const tableWrap = document.getElementById('aeTrashTableWrap');
    const emptyState = document.getElementById('aeTrashEmptyState');
    const countLabel = document.getElementById('aeTrashCountLabel');
    const emptyTrashBtn = document.getElementById('aeEmptyTrashBtn');
    if (!tbody) return;

    const rows = getFilteredTrashItems();
    if (countLabel) {
      countLabel.textContent = `Showing ${rows.length} of ${trashItems.length} trashed file(s)`;
    }
    if (emptyTrashBtn) {
      emptyTrashBtn.disabled = trashItems.length === 0;
    }

    tbody.innerHTML = '';
    if (!rows.length) {
      tableWrap?.classList.add('d-none');
      emptyState?.classList.remove('d-none');
      return;
    }

    tableWrap?.classList.remove('d-none');
    emptyState?.classList.add('d-none');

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

      const tdType = document.createElement('td');
      tdType.className = 'text-muted small';
      tdType.textContent = item.extension;

      const tdDeleted = document.createElement('td');
      tdDeleted.className = 'text-muted small text-nowrap';
      tdDeleted.textContent = AetherApp.formatRelativeDate(item.deletedAt);

      const tdSize = document.createElement('td');
      tdSize.className = 'text-muted small text-nowrap';
      tdSize.textContent = AetherApp.formatBytes(item.sizeBytes);

      const tdActions = document.createElement('td');
      tdActions.className = 'text-end text-nowrap';

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn-ae-secondary me-1';
      restoreBtn.style.height = '30px';
      restoreBtn.style.padding = '0 10px';
      restoreBtn.style.fontSize = '12.5px';
      restoreBtn.innerHTML = '<i class="bi bi-arrow-counterclockwise"></i><span>Restore</span>';
      restoreBtn.addEventListener('click', async () => {
        restoreBtn.disabled = true;
        try {
          await AetherApp.restoreTrashFile(item.id);
          AetherApp.showToast(`Restored "${item.name}" to My Files.`, 'success');
          await loadTrash();
        } catch (err) {
          AetherApp.showToast(err.message || 'Unable to restore file.', 'danger');
          restoreBtn.disabled = false;
        }
      });

      const deletePermBtn = document.createElement('button');
      deletePermBtn.type = 'button';
      deletePermBtn.className = 'btn-ae-icon danger';
      deletePermBtn.title = 'Delete permanently';
      deletePermBtn.setAttribute('aria-label', `Permanently delete ${item.name}`);
      deletePermBtn.innerHTML = '<i class="bi bi-trash3-fill"></i>';
      deletePermBtn.addEventListener('click', () => {
        openPermDeleteModal({
          title: 'Delete Permanently',
          message: 'This file will be permanently removed and cannot be restored.',
          targetText: item.name,
          onConfirm: async () => {
            deletePermBtn.disabled = true;
            try {
              await AetherApp.permanentlyDeleteTrashFile(item.id);
              AetherApp.showToast(`Permanently deleted "${item.name}".`, 'success');
              await loadTrash();
            } catch (err) {
              deletePermBtn.disabled = false;
              throw err;
            }
          }
        });
      });

      tdActions.appendChild(restoreBtn);
      tdActions.appendChild(deletePermBtn);

      tr.appendChild(tdName);
      tr.appendChild(tdType);
      tr.appendChild(tdDeleted);
      tr.appendChild(tdSize);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  async function loadTrash() {
    const errBanner = document.getElementById('aeTrashErrorAlert');
    const tbody = document.getElementById('aeTrashBody');
    errBanner?.classList.add('d-none');

    try {
      const res = await AetherApp.getTrashFiles();
      trashItems = res.data.files || [];
      quotaState = res.data.quota || quotaState;

      const mockBadge = document.getElementById('aeTrashMockBadge');
      mockBadge?.classList.toggle('d-none', !res.isMock);

      AetherApp.updateSidebarQuota(quotaState.usedBytes, quotaState.totalBytes);
      renderTrashTable();
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Unable to load trash items.</td></tr>';
      }
      if (errBanner) {
        errBanner.textContent = err.message || 'Failed to load Trash.';
        errBanner.classList.remove('d-none');
      }
    }
  }
}

async function initStorageOverviewPage() {
  await AetherApp.initShell({
    activePage: 'storage',
    pageTitle: 'Storage Overview',
    searchPlaceholder: 'Search large files...',
    onSearch: (val) => {
      filterLargestFilesTable(val.trim().toLowerCase());
    }
  });

  const localFilter = document.getElementById('aeStorageFileFilter');
  localFilter?.addEventListener('input', (e) => {
    filterLargestFilesTable(e.target.value.trim().toLowerCase());
  });

  await loadStorageOverview();
}

let largestFilesCache = [];

function filterLargestFilesTable(query) {
  const filtered = !query
    ? largestFilesCache
    : largestFilesCache.filter((f) => f.name.toLowerCase().includes(query));
  renderLargestFilesRows(filtered);
}

function renderLargestFilesRows(rows) {
  const tbody = document.getElementById('aeLargestFilesBody');
  const emptyEl = document.getElementById('aeLargestFilesEmpty');
  if (!tbody) return;

  tbody.innerHTML = '';
  if (!rows.length) {
    emptyEl?.classList.remove('d-none');
    return;
  }
  emptyEl?.classList.add('d-none');

  rows.forEach((file) => {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    const cell = document.createElement('div');
    cell.className = 'ae-file-cell';

    const badge = document.createElement('span');
    badge.className = 'ae-file-badge';
    const icon = document.createElement('i');
    icon.className = `bi ${AetherApp.getFileIconClass(file.extension)}`;
    badge.appendChild(icon);

    const nameEl = document.createElement('span');
    nameEl.className = 'ae-file-name';
    nameEl.textContent = file.name;

    cell.appendChild(badge);
    cell.appendChild(nameEl);
    tdName.appendChild(cell);

    const tdType = document.createElement('td');
    tdType.className = 'text-muted small';
    tdType.textContent = file.extension;

    const tdSize = document.createElement('td');
    tdSize.className = 'text-muted small text-nowrap';
    tdSize.textContent = AetherApp.formatBytes(file.sizeBytes);

    const tdUpdated = document.createElement('td');
    tdUpdated.className = 'text-muted small text-nowrap';
    tdUpdated.textContent = AetherApp.formatRelativeDate(file.updatedAt);

    tr.appendChild(tdName);
    tr.appendChild(tdType);
    tr.appendChild(tdSize);
    tr.appendChild(tdUpdated);
    tbody.appendChild(tr);
  });
}

async function loadStorageOverview() {
  const errBanner = document.getElementById('aeStorageErrorAlert');
  errBanner?.classList.add('d-none');

  try {
    const res = await AetherApp.getStorageOverview();
    const data = res.data || {};
    const quota = data.quota || { usedBytes: 0, totalBytes: 10737418240 };

    const mockBadge = document.getElementById('aeStorageMockBadge');
    mockBadge?.classList.toggle('d-none', !res.isMock);

    const usedBytes = quota.usedBytes || 0;
    const totalBytes = quota.totalBytes || 10737418240;
    const availableBytes = Math.max(0, totalBytes - usedBytes);
    const pct = totalBytes > 0 ? Math.min(100, Math.round((usedBytes / totalBytes) * 100)) : 0;

    AetherApp.updateSidebarQuota(usedBytes, totalBytes);

    document.getElementById('aeStorageUsedText').textContent = AetherApp.formatBytes(usedBytes);
    document.getElementById('aeStorageAvailText').textContent = AetherApp.formatBytes(availableBytes);
    document.getElementById('aeStorageTotalText').textContent = AetherApp.formatBytes(totalBytes);
    document.getElementById('aeStorageTrashText').textContent = AetherApp.formatBytes(data.trashBytes || 0);
    document.getElementById('aeStorageSummaryRatio').textContent =
      `${AetherApp.formatBytes(usedBytes)} / ${AetherApp.formatBytes(totalBytes)} (${pct}%)`;

    const barEl = document.getElementById('aeStorageQuotaBar');
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle('warning', pct >= 80 && pct < 95);
      barEl.classList.toggle('danger', pct >= 95);
    }

    const breakdownContainer = document.getElementById('aeStorageBreakdownList');
    if (breakdownContainer) {
      breakdownContainer.innerHTML = '';
      const categories = data.breakdown || [];

      categories.forEach((entry) => {
        const itemPct = usedBytes > 0 ? Math.min(100, Math.round((entry.bytes / usedBytes) * 100)) : 0;

        const box = document.createElement('div');
        box.className = 'mb-3';

        const topRow = document.createElement('div');
        topRow.className = 'd-flex justify-content-between align-items-center small mb-1';

        const catLabel = document.createElement('span');
        catLabel.className = 'text-white fw-medium';
        catLabel.textContent = entry.category;

        const valLabel = document.createElement('span');
        valLabel.className = 'text-muted';
        valLabel.textContent = `${AetherApp.formatBytes(entry.bytes)} (${itemPct}%)`;

        topRow.appendChild(catLabel);
        topRow.appendChild(valLabel);

        const progWrap = document.createElement('div');
        progWrap.className = 'ae-progress';
        progWrap.style.height = '8px';

        const progBar = document.createElement('div');
        progBar.className = 'ae-progress-bar';
        progBar.style.width = `${itemPct}%`;

        progWrap.appendChild(progBar);
        box.appendChild(topRow);
        box.appendChild(progWrap);
        breakdownContainer.appendChild(box);
      });
    }

    largestFilesCache = data.largestFiles || [];
    renderLargestFilesRows(largestFilesCache);
  } catch (err) {
    if (errBanner) {
      errBanner.textContent = err.message || 'Failed to load storage overview.';
      errBanner.classList.remove('d-none');
    }
  }
}