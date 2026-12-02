/**
 * Aether Dashboard Controller (Milestone 1)
 * - Uses AetherApp for data fetching, mock state, and shared shell
 * - Renders user-provided filenames via textContent (XSS-safe)
 */

document.addEventListener('DOMContentLoaded', async () => {
  let cachedFiles = [];
  let searchQuery = '';

  const user = await AetherApp.initShell({
    activePage: 'dashboard',
    pageTitle: 'Dashboard',
    onSearch: (query) => {
      searchQuery = query.trim().toLowerCase();
      renderRecentFilesTable(cachedFiles);
    }
  });

  const welcomeTitle = document.getElementById('aeWelcomeHeading');
  if (welcomeTitle && user?.name) {
    welcomeTitle.textContent = `Welcome back, ${user.name}`;
  }

  // Quick Upload Modal elements
  const uploadModalEl = document.getElementById('aeQuickUploadModal');
  const uploadModal = uploadModalEl ? new bootstrap.Modal(uploadModalEl) : null;
  const fileInput = document.getElementById('aeQuickFileInput');
  const dropzone = document.getElementById('aeQuickDropzone');
  const uploadForm = document.getElementById('aeQuickUploadForm');
  const selectedList = document.getElementById('aeSelectedFilesList');
  const uploadProgressWrap = document.getElementById('aeUploadProgressWrap');
  const uploadProgressBar = document.getElementById('aeUploadProgressBar');
  const uploadErrorAlert = document.getElementById('aeUploadErrorAlert');
  const submitUploadBtn = document.getElementById('aeSubmitUploadBtn');

  document.getElementById('aeOpenUploadModalBtn')?.addEventListener('click', () => {
    resetUploadModal();
    uploadModal?.show();
  });

  function resetUploadModal() {
    if (uploadForm) uploadForm.reset();
    if (selectedList) selectedList.innerHTML = '';
    if (uploadProgressWrap) uploadProgressWrap.classList.add('d-none');
    if (uploadProgressBar) uploadProgressBar.style.width = '0%';
    if (uploadErrorAlert) {
      uploadErrorAlert.classList.add('d-none');
      uploadErrorAlert.textContent = '';
    }
    if (submitUploadBtn) submitUploadBtn.disabled = false;
  }

  function renderSelectedFilesPreview(files) {
    if (!selectedList) return;
    selectedList.innerHTML = '';
    Array.from(files).forEach((file) => {
      const row = document.createElement('div');
      row.className = 'd-flex align-items-center justify-content-between py-2 px-3 rounded mb-2';
      row.style.backgroundColor = 'var(--ae-bg-app)';
      row.style.border = '1px solid var(--ae-border)';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'small text-truncate me-2';
      nameSpan.textContent = file.name;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'small text-muted flex-shrink-0';
      sizeSpan.textContent = AetherApp.formatBytes(file.size);

      row.appendChild(nameSpan);
      row.appendChild(sizeSpan);
      selectedList.appendChild(row);
    });
  }

  dropzone?.addEventListener('click', () => fileInput?.click());
  dropzone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput?.click();
    }
  });

  dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer?.files?.length && fileInput) {
      fileInput.files = e.dataTransfer.files;
      renderSelectedFilesPreview(fileInput.files);
    }
  });

  fileInput?.addEventListener('change', () => {
    if (fileInput.files?.length) {
      renderSelectedFilesPreview(fileInput.files);
    }
  });

  uploadForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!fileInput?.files?.length) {
      uploadErrorAlert.textContent = 'Select at least one file before uploading.';
      uploadErrorAlert.classList.remove('d-none');
      return;
    }

    uploadErrorAlert.classList.add('d-none');
    uploadProgressWrap.classList.remove('d-none');
    submitUploadBtn.disabled = true;

    try {
      const result = await AetherApp.uploadFiles(fileInput.files, (pct) => {
        uploadProgressBar.style.width = `${pct}%`;
      });
      uploadModal?.hide();
      AetherApp.showToast(
        `${result.data.length} file(s) uploaded${result.isMock ? ' (Mock Preview)' : ''}.`,
        'success'
      );
      await loadDashboard();
    } catch (err) {
      uploadErrorAlert.textContent = err.message;
      uploadErrorAlert.classList.remove('d-none');
      submitUploadBtn.disabled = false;
    }
  });

  function renderRecentFilesTable(files) {
    const tbody = document.getElementById('aeRecentFilesBody');
    const emptyState = document.getElementById('aeRecentEmptyState');
    const tableWrap = document.getElementById('aeRecentTableWrap');
    if (!tbody) return;

    tbody.innerHTML = '';
    const filtered = files.filter((f) => f.name.toLowerCase().includes(searchQuery));

    if (!filtered.length) {
      tableWrap?.classList.add('d-none');
      emptyState?.classList.remove('d-none');
      return;
    }

    tableWrap?.classList.remove('d-none');
    emptyState?.classList.add('d-none');

    filtered.forEach((file) => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      const fileCell = document.createElement('div');
      fileCell.className = 'ae-file-cell';

      const badge = document.createElement('span');
      badge.className = 'ae-file-badge';
      const icon = document.createElement('i');
      icon.className = `bi ${AetherApp.getFileIconClass(file.extension)}`;
      badge.appendChild(icon);

      const nameEl = document.createElement('span');
      nameEl.className = 'ae-file-name';
      nameEl.textContent = file.name;

      fileCell.appendChild(badge);
      fileCell.appendChild(nameEl);
      tdName.appendChild(fileCell);

      const tdType = document.createElement('td');
      tdType.className = 'text-muted small';
      tdType.textContent = file.extension;

      const tdDate = document.createElement('td');
      tdDate.className = 'text-muted small text-nowrap';
      tdDate.textContent = AetherApp.formatRelativeDate(file.updatedAt);

      const tdSize = document.createElement('td');
      tdSize.className = 'text-muted small text-nowrap';
      tdSize.textContent = AetherApp.formatBytes(file.sizeBytes);

      const tdShare = document.createElement('td');
      const pill = document.createElement('span');
      const isShared = file.sharingStatus === 'Shared';
      pill.className = `ae-pill ${isShared ? 'ae-pill-shared' : 'ae-pill-private'}`;
      const pillIcon = document.createElement('i');
      pillIcon.className = `bi ${isShared ? 'bi-people-fill' : 'bi-lock-fill'}`;
      const pillText = document.createElement('span');
      pillText.textContent = isShared ? `Shared (${file.sharedCount || 1})` : 'Private';
      pill.appendChild(pillIcon);
      pill.appendChild(pillText);
      tdShare.appendChild(pill);

      const tdActions = document.createElement('td');
      tdActions.className = 'text-end text-nowrap';

      const downloadBtn = document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.className = 'btn-ae-icon me-1';
      downloadBtn.title = 'Download file';
      downloadBtn.setAttribute('aria-label', `Download ${file.name}`);
      downloadBtn.innerHTML = '<i class="bi bi-download"></i>';
      downloadBtn.addEventListener('click', async () => {
        try {
          const res = await AetherApp.getDownloadUrl(file.id);
          if (res.isMock) {
            AetherApp.showToast(res.message, 'info');
          } else if (res.downloadUrl) {
            window.location.assign(res.downloadUrl);
          }
        } catch (err) {
          AetherApp.showToast(err.message, 'danger');
        }
      });

      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.className = 'btn-ae-icon me-1';
      shareBtn.title = 'Share file';
      shareBtn.setAttribute('aria-label', `Share ${file.name}`);
      shareBtn.innerHTML = '<i class="bi bi-share"></i>';
      shareBtn.addEventListener('click', () => {
        AetherApp.showToast(`Share modal for "${file.name}" will be wired in Milestone 4.`, 'info');
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-ae-icon danger';
      deleteBtn.title = 'Move to Trash';
      deleteBtn.setAttribute('aria-label', `Delete ${file.name}`);
      deleteBtn.innerHTML = '<i class="bi bi-trash3"></i>';
      deleteBtn.addEventListener('click', async () => {
        const confirmed = await AetherApp.confirmAction({
          title: 'Move File to Trash',
          message: 'Move this file to Trash? You can restore it later.',
          targetText: file.name,
          confirmLabel: 'Move to Trash'
        });
        if (!confirmed) return;
        deleteBtn.disabled = true;
        try {
          await AetherApp.deleteFile(file.id);
          AetherApp.showToast(`"${file.name}" moved to Trash.`, 'success');
          await loadDashboard();
        } catch (err) {
          AetherApp.showToast(err.message || 'Unable to move file to Trash.', 'danger');
          deleteBtn.disabled = false;
        }
      });

      tdActions.appendChild(downloadBtn);
      tdActions.appendChild(shareBtn);
      tdActions.appendChild(deleteBtn);

      tr.appendChild(tdName);
      tr.appendChild(tdType);
      tr.appendChild(tdDate);
      tr.appendChild(tdSize);
      tr.appendChild(tdShare);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  function renderActivityFeed(items) {
    const list = document.getElementById('aeActivityFeedList');
    if (!list) return;
    list.innerHTML = '';

    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'text-muted small mb-0';
      empty.textContent = 'No recent account activity recorded.';
      list.appendChild(empty);
      return;
    }

    items.slice(0, 5).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'd-flex align-items-start gap-3 pb-3 mb-3';
      row.style.borderBottom = '1px solid rgba(43, 58, 82, 0.55)';

      const dot = document.createElement('span');
      dot.className = 'mt-1 rounded-circle flex-shrink-0';
      dot.style.width = '8px';
      dot.style.height = '8px';
      dot.style.backgroundColor = 'var(--ae-accent-cyan)';

      const content = document.createElement('div');
      content.className = 'min-w-0 flex-fill';

      const title = document.createElement('div');
      title.className = 'small fw-medium text-white';
      title.textContent = `${item.action}: ${item.target}`;

      const sub = document.createElement('div');
      sub.className = 'text-muted';
      sub.style.fontSize = '12px';
      sub.textContent = `${item.detail} • ${AetherApp.formatRelativeDate(item.timestamp)}`;

      content.appendChild(title);
      content.appendChild(sub);
      row.appendChild(dot);
      row.appendChild(content);
      list.appendChild(row);
    });

    if (list.lastChild) {
      list.lastChild.style.borderBottom = 'none';
      list.lastChild.style.marginBottom = '0';
      list.lastChild.style.paddingBottom = '0';
    }
  }

  async function loadDashboard() {
    const errorBanner = document.getElementById('aeDashboardError');
    errorBanner?.classList.add('d-none');

    try {
      const response = await AetherApp.getDashboardData();
      const { metrics, recentFiles, recentActivity } = response.data;

      const mockPill = document.getElementById('aeMockDataBadge');
      if (mockPill) {
        mockPill.classList.toggle('d-none', !response.isMock);
      }

      const availableBytes = Math.max(0, metrics.totalBytes - metrics.usedBytes);
      const pct = metrics.totalBytes > 0
        ? Math.min(100, Math.round((metrics.usedBytes / metrics.totalBytes) * 100))
        : 0;

      document.getElementById('aeMetricTotalFiles').textContent = metrics.totalFiles;
      document.getElementById('aeMetricSharedFiles').textContent = metrics.sharedFiles;
      document.getElementById('aeMetricUsedStorage').textContent = AetherApp.formatBytes(metrics.usedBytes);
      document.getElementById('aeMetricAvailableStorage').textContent = AetherApp.formatBytes(availableBytes);

      document.getElementById('aeStorageSummaryText').textContent =
        `${AetherApp.formatBytes(metrics.usedBytes)} / ${AetherApp.formatBytes(metrics.totalBytes)} (${pct}%)`;

      const mainBar = document.getElementById('aeMainStorageBar');
      if (mainBar) {
        mainBar.style.width = `${pct}%`;
        mainBar.classList.toggle('warning', pct >= 80 && pct < 95);
        mainBar.classList.toggle('danger', pct >= 95);
      }

      const quotaWarning = document.getElementById('aeQuotaWarningText');
      if (quotaWarning) {
        if (pct >= 80) {
          quotaWarning.classList.remove('d-none');
          quotaWarning.textContent = 'Storage usage is above 80%. Consider removing unused files.';
        } else {
          quotaWarning.classList.add('d-none');
        }
      }

      AetherApp.updateSidebarQuota(metrics.usedBytes, metrics.totalBytes);

      cachedFiles = recentFiles;
      renderRecentFilesTable(cachedFiles);
      renderActivityFeed(recentActivity);
    } catch (err) {
      if (errorBanner) {
        errorBanner.textContent = err.message;
        errorBanner.classList.remove('d-none');
      }
    }
  }

  await loadDashboard();
});