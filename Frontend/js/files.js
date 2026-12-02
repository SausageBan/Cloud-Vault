/**
 * Aether My Files Controller (Milestone 3)
 * - Clean, consistent flow matching Dashboard & Shared Shell patterns
 * - Multi-file upload modal/queue with validation, progress, success/failure & retry
 * - Search by name, filter by type/sharing, and sort by name/date/size
 * - Safe DOM rendering (createElement + textContent) for all user-controlled values
 */

document.addEventListener('DOMContentLoaded', async () => {
  let allFiles = [];
  let quotaState = { usedBytes: 0, totalBytes: 10737418240 };
  let uploadQueue = []; // { id, file, status: 'pending'|'uploading'|'completed'|'failed', progress, error }
  let isUploading = false;
  let activeRenameFile = null;
  let pendingDeleteFile = null;

  const filters = {
    search: '',
    type: 'all',
    sharing: 'all',
    sortBy: 'date-desc'
  };

  const uploadModalEl = document.getElementById('aeFilesUploadModal');
  const uploadModal = uploadModalEl && window.bootstrap ? new bootstrap.Modal(uploadModalEl) : null;
  const renameModalEl = document.getElementById('aeRenameFileModal');
  const renameModal = renameModalEl && window.bootstrap ? new bootstrap.Modal(renameModalEl) : null;
  const detailsModalEl = document.getElementById('aeFileDetailsModal');
  const detailsModal = detailsModalEl && window.bootstrap ? new bootstrap.Modal(detailsModalEl) : null;
  const deleteModalEl = document.getElementById('aeConfirmDeleteModal');
  const deleteModal = deleteModalEl && window.bootstrap ? new bootstrap.Modal(deleteModalEl) : null;

  if (typeof AetherApp !== 'undefined') {
    await AetherApp.initShell({
      activePage: 'my-files',
      pageTitle: 'My Files',
      searchPlaceholder: 'Filter files by name...',
      onSearch: (val) => {
        filters.search = val.trim().toLowerCase();
        const localSearch = document.getElementById('aeFileSearchInput');
        if (localSearch && localSearch.value !== val) {
          localSearch.value = val;
        }
        renderFilesTable();
      }
    });
  }

  bindUploadModal();
  bindFilterBar();
  bindRenameModal();
  bindDeleteModal();
  await loadFiles();

  function validateFileCandidate(file) {
    const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
    if (!ext || !AetherApp.CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
      return `File type ".${ext || 'none'}" is not permitted.`;
    }
    if (file.size > AetherApp.CONFIG.MAX_UPLOAD_BYTES) {
      return `Exceeds ${AetherApp.formatBytes(AetherApp.CONFIG.MAX_UPLOAD_BYTES)} limit.`;
    }
    const queuedBytes = uploadQueue
      .filter((item) => item.status === 'pending' || item.status === 'uploading')
      .reduce((sum, item) => sum + item.file.size, 0);

    if (quotaState.usedBytes + queuedBytes + file.size > quotaState.totalBytes) {
      return 'Would exceed available storage quota.';
    }
    return null;
  }

  function enqueueFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    files.forEach((file) => {
      const error = validateFileCandidate(file);
      uploadQueue.unshift({
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        status: error ? 'failed' : 'pending',
        progress: 0,
        error: error || ''
      });
    });

    renderUploadQueue();
  }

  function bindUploadModal() {
    const openBtn = document.getElementById('aeOpenFilesUploadBtn');
    const emptyUploadBtn = document.getElementById('aeEmptyUploadBtn');
    const dropzone = document.getElementById('aeFilesDropzone');
    const fileInput = document.getElementById('aeFilesInput');
    const startBtn = document.getElementById('aeStartQueueUploadBtn');
    const clearBtn = document.getElementById('aeClearCompletedBtn');
    const alertBox = document.getElementById('aeUploadModalAlert');

    const showModal = () => {
      alertBox?.classList.add('d-none');
      renderUploadQueue();
      uploadModal?.show();
    };

    openBtn?.addEventListener('click', showModal);
    emptyUploadBtn?.addEventListener('click', showModal);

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
      if (e.dataTransfer?.files?.length) {
        enqueueFiles(e.dataTransfer.files);
      }
    });

    fileInput?.addEventListener('change', () => {
      if (fileInput.files?.length) {
        enqueueFiles(fileInput.files);
        fileInput.value = '';
      }
    });

    clearBtn?.addEventListener('click', () => {
      if (isUploading) return;
      uploadQueue = uploadQueue.filter((item) => item.status !== 'completed');
      renderUploadQueue();
    });

    startBtn?.addEventListener('click', async () => {
      if (isUploading) return;
      const pending = uploadQueue.filter((item) => item.status === 'pending');
      if (!pending.length) {
        if (alertBox) {
          alertBox.textContent = 'Select or drop valid files before starting upload.';
          alertBox.classList.remove('d-none');
        }
        return;
      }

      alertBox?.classList.add('d-none');
      isUploading = true;
      startBtn.disabled = true;
      if (clearBtn) clearBtn.disabled = true;

      for (const item of pending) {
        item.status = 'uploading';
        item.progress = 15;
        item.error = '';
        renderUploadQueue();

        try {
          await AetherApp.uploadFiles([item.file], (pct) => {
            item.progress = pct;
            renderUploadQueue();
          });
          item.status = 'completed';
          item.progress = 100;
        } catch (err) {
          item.status = 'failed';
          item.error = err.message || 'Upload failed.';
        }
        renderUploadQueue();
      }

      isUploading = false;
      startBtn.disabled = false;
      if (clearBtn) clearBtn.disabled = false;

      const succeeded = pending.filter((i) => i.status === 'completed').length;
      const failed = pending.filter((i) => i.status === 'failed').length;

      if (succeeded > 0) {
        AetherApp.showToast(
          `${succeeded} file(s) uploaded${AetherApp.CONFIG.USE_MOCK_DATA ? ' (Mock Preview)' : ''}.`,
          'success'
        );
        await loadFiles();
      }

      if (failed === 0 && succeeded > 0) {
        uploadModal?.hide();
      } else if (failed > 0 && alertBox) {
        alertBox.textContent = `${failed} file(s) failed. Retry failed items or remove them from the queue.`;
        alertBox.classList.remove('d-none');
      }
    });
  }

  function renderUploadQueue() {
    const emptyQueueMsg = document.getElementById('aeUploadQueueEmpty');
    const list = document.getElementById('aeUploadQueueList');
    const countPill = document.getElementById('aeUploadQueueCount');
    if (!list) return;

    list.innerHTML = '';
    if (countPill) countPill.textContent = `${uploadQueue.length} item(s)`;

    if (!uploadQueue.length) {
      emptyQueueMsg?.classList.remove('d-none');
      return;
    }
    emptyQueueMsg?.classList.add('d-none');

    uploadQueue.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'p-3 rounded mb-2';
      row.style.backgroundColor = 'var(--ae-bg-app)';
      row.style.border = '1px solid var(--ae-border)';

      const top = document.createElement('div');
      top.className = 'd-flex align-items-center justify-content-between gap-2 mb-2';

      const info = document.createElement('div');
      info.className = 'min-w-0';

      const nameEl = document.createElement('div');
      nameEl.className = 'small fw-medium text-white text-truncate';
      nameEl.textContent = entry.file.name;

      const sizeEl = document.createElement('div');
      sizeEl.className = 'text-muted';
      sizeEl.style.fontSize = '12px';
      sizeEl.textContent = AetherApp.formatBytes(entry.file.size);

      info.appendChild(nameEl);
      info.appendChild(sizeEl);

      const controls = document.createElement('div');
      controls.className = 'd-flex align-items-center gap-2 flex-shrink-0';

      const pill = document.createElement('span');
      pill.className = 'ae-pill';
      if (entry.status === 'completed') {
        pill.classList.add('ae-pill-shared');
        pill.textContent = 'Completed';
      } else if (entry.status === 'failed') {
        pill.style.backgroundColor = 'rgba(225, 91, 100, 0.14)';
        pill.style.color = 'var(--ae-danger)';
        pill.style.border = '1px solid rgba(225, 91, 100, 0.32)';
        pill.textContent = 'Failed';
      } else if (entry.status === 'uploading') {
        pill.classList.add('ae-pill-mock');
        pill.textContent = `${entry.progress}%`;
      } else {
        pill.classList.add('ae-pill-private');
        pill.textContent = 'Ready';
      }
      controls.appendChild(pill);

      if (entry.status === 'failed' && !isUploading) {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'btn-ae-secondary';
        retryBtn.style.height = '28px';
        retryBtn.style.padding = '0 10px';
        retryBtn.style.fontSize = '12px';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => {
          const checkErr = validateFileCandidate(entry.file);
          if (checkErr) {
            entry.error = checkErr;
            renderUploadQueue();
            return;
          }
          entry.status = 'pending';
          entry.progress = 0;
          entry.error = '';
          renderUploadQueue();
        });
        controls.appendChild(retryBtn);
      }

      if (entry.status !== 'uploading' && !isUploading) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn-ae-icon';
        removeBtn.title = 'Remove';
        removeBtn.setAttribute('aria-label', `Remove ${entry.file.name}`);
        removeBtn.innerHTML = '<i class="bi bi-x-lg"></i>';
        removeBtn.addEventListener('click', () => {
          uploadQueue = uploadQueue.filter((q) => q.id !== entry.id);
          renderUploadQueue();
        });
        controls.appendChild(removeBtn);
      }

      top.appendChild(info);
      top.appendChild(controls);
      row.appendChild(top);

      const progWrap = document.createElement('div');
      progWrap.className = 'ae-progress';
      progWrap.style.height = '6px';
      const progBar = document.createElement('div');
      progBar.className = 'ae-progress-bar';
      progBar.style.width = `${entry.progress}%`;
      if (entry.status === 'failed') progBar.classList.add('danger');
      progWrap.appendChild(progBar);
      row.appendChild(progWrap);

      if (entry.error) {
        const errEl = document.createElement('div');
        errEl.className = 'small mt-1';
        errEl.style.color = 'var(--ae-danger)';
        errEl.textContent = entry.error;
        row.appendChild(errEl);
      }

      list.appendChild(row);
    });
  }

  function bindFilterBar() {
    const searchInput = document.getElementById('aeFileSearchInput');
    const typeSelect = document.getElementById('aeFileTypeFilter');
    const sharingSelect = document.getElementById('aeFileSharingFilter');
    const sortSelect = document.getElementById('aeFileSortSelect');
    const resetBtn = document.getElementById('aeResetFiltersBtn');

    searchInput?.addEventListener('input', (e) => {
      filters.search = e.target.value.trim().toLowerCase();
      renderFilesTable();
    });

    typeSelect?.addEventListener('change', (e) => {
      filters.type = e.target.value;
      renderFilesTable();
    });

    sharingSelect?.addEventListener('change', (e) => {
      filters.sharing = e.target.value;
      renderFilesTable();
    });

    sortSelect?.addEventListener('change', (e) => {
      filters.sortBy = e.target.value;
      renderFilesTable();
    });

    resetBtn?.addEventListener('click', () => {
      filters.search = '';
      filters.type = 'all';
      filters.sharing = 'all';
      filters.sortBy = 'date-desc';
      if (searchInput) searchInput.value = '';
      const headerSearch = document.getElementById('aeGlobalSearchInput');
      if (headerSearch) headerSearch.value = '';
      if (typeSelect) typeSelect.value = 'all';
      if (sharingSelect) sharingSelect.value = 'all';
      if (sortSelect) sortSelect.value = 'date-desc';
      renderFilesTable();
    });
  }

  function getFilteredAndSortedFiles() {
    const docs = ['PDF', 'DOC', 'DOCX', 'TXT', 'CSV', 'XLSX', 'PPTX'];
    const imgs = ['PNG', 'JPG', 'JPEG'];

    const list = allFiles.filter((file) => {
      const matchesName = !filters.search || file.name.toLowerCase().includes(filters.search);
      const ext = (file.extension || '').toUpperCase();

      let matchesType = true;
      if (filters.type === 'documents') matchesType = docs.includes(ext);
      else if (filters.type === 'images') matchesType = imgs.includes(ext);
      else if (filters.type === 'archives') matchesType = ext === 'ZIP';

      const matchesSharing =
        filters.sharing === 'all' ||
        (file.sharingStatus || '').toLowerCase() === filters.sharing.toLowerCase();

      return matchesName && matchesType && matchesSharing;
    });

    list.sort((a, b) => {
      if (filters.sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (filters.sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (filters.sortBy === 'size-desc') return (b.sizeBytes || 0) - (a.sizeBytes || 0);
      if (filters.sortBy === 'size-asc') return (a.sizeBytes || 0) - (b.sizeBytes || 0);
      if (filters.sortBy === 'date-asc') return new Date(a.updatedAt) - new Date(b.updatedAt);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return list;
  }

  function bindRenameModal() {
    const form = document.getElementById('aeRenameFileForm');
    const input = document.getElementById('aeRenameFileInput');
    const errEl = document.getElementById('aeRenameError');
    const saveBtn = document.getElementById('aeSaveRenameBtn');

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeRenameFile) return;

      const nextName = (input?.value || '').trim();
      if (!nextName) {
        errEl.textContent = 'Enter a valid file name.';
        errEl.classList.remove('d-none');
        return;
      }

      errEl?.classList.add('d-none');
      if (saveBtn) saveBtn.disabled = true;

      try {
        await AetherApp.renameFile(activeRenameFile.id, nextName);
        renameModal?.hide();
        AetherApp.showToast(`Renamed file to "${nextName}".`, 'success');
        await loadFiles();
      } catch (err) {
        errEl.textContent = err.message || 'Unable to rename file.';
        errEl.classList.remove('d-none');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  }

  function bindDeleteModal() {
    const confirmBtn = document.getElementById('aeConfirmDeleteBtn');
    confirmBtn?.addEventListener('click', async () => {
      if (!pendingDeleteFile) return;
      const target = pendingDeleteFile;
      confirmBtn.disabled = true;
      try {
        await moveFileToTrash(target);
      } finally {
        confirmBtn.disabled = false;
      }
    });

    deleteModalEl?.addEventListener('hidden.bs.modal', () => {
      pendingDeleteFile = null;
    });
  }

  async function moveFileToTrash(file) {
    try {
      await AetherApp.deleteFile(file.id);
      deleteModal?.hide();
      pendingDeleteFile = null;
      AetherApp.showToast(`"${file.name}" moved to Trash.`, 'success');
      await loadFiles();
    } catch (err) {
      AetherApp.showToast(err.message, 'danger');
    }
  }

  function openRenameModal(file) {
    activeRenameFile = file;
    const input = document.getElementById('aeRenameFileInput');
    const errEl = document.getElementById('aeRenameError');
    if (input) input.value = file.name;
    errEl?.classList.add('d-none');
    renameModal?.show();
  }

  function openDetailsModal(file) {
    document.getElementById('aeDetailName').textContent = file.name;
    document.getElementById('aeDetailType').textContent = `${file.extension} (${file.mimeType || 'file'})`;
    document.getElementById('aeDetailSize').textContent = AetherApp.formatBytes(file.sizeBytes);
    document.getElementById('aeDetailOwner').textContent = file.owner || 'Account Owner';
    document.getElementById('aeDetailUpdated').textContent = AetherApp.formatRelativeDate(file.updatedAt);
    document.getElementById('aeDetailSharing').textContent =
      file.sharingStatus === 'Shared' ? `Shared (${file.sharedCount || 1} recipient(s))` : 'Private';
    detailsModal?.show();
  }

  function renderFilesTable() {
    const tbody = document.getElementById('aeMyFilesBody');
    const tableWrap = document.getElementById('aeMyFilesTableWrap');
    const emptyState = document.getElementById('aeMyFilesEmptyState');
    const countLabel = document.getElementById('aeFilteredCountLabel');
    if (!tbody) return;

    const items = getFilteredAndSortedFiles();
    if (countLabel) {
      countLabel.textContent = `Showing ${items.length} of ${allFiles.length} file(s)`;
    }

    tbody.innerHTML = '';
    if (!items.length) {
      tableWrap?.classList.add('d-none');
      emptyState?.classList.remove('d-none');
      return;
    }

    tableWrap?.classList.remove('d-none');
    emptyState?.classList.add('d-none');

    items.forEach((file) => {
      const tr = document.createElement('tr');

      // 1. Name + Icon
      const tdName = document.createElement('td');
      const cell = document.createElement('div');
      cell.className = 'ae-file-cell';

      const badge = document.createElement('span');
      badge.className = 'ae-file-badge';
      const icon = document.createElement('i');
      icon.className = `bi ${AetherApp.getFileIconClass(file.extension)}`;
      badge.appendChild(icon);

      const nameText = document.createElement('span');
      nameText.className = 'ae-file-name';
      nameText.textContent = file.name;

      cell.appendChild(badge);
      cell.appendChild(nameText);
      tdName.appendChild(cell);

      // 2. Type
      const tdType = document.createElement('td');
      tdType.className = 'text-muted small';
      tdType.textContent = file.extension;

      // 3. Modified
      const tdDate = document.createElement('td');
      tdDate.className = 'text-muted small text-nowrap';
      tdDate.textContent = AetherApp.formatRelativeDate(file.updatedAt);

      // 4. Size
      const tdSize = document.createElement('td');
      tdSize.className = 'text-muted small text-nowrap';
      tdSize.textContent = AetherApp.formatBytes(file.sizeBytes);

      // 5. Sharing Status Pill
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

      // 6. Row Actions
      const tdActions = document.createElement('td');
      tdActions.className = 'text-end text-nowrap';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn-ae-icon me-1';
      dlBtn.title = 'Download file';
      dlBtn.setAttribute('aria-label', `Download ${file.name}`);
      dlBtn.innerHTML = '<i class="bi bi-download"></i>';
      dlBtn.addEventListener('click', async () => {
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

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'btn-ae-icon me-1';
      renameBtn.title = 'Rename file';
      renameBtn.setAttribute('aria-label', `Rename ${file.name}`);
      renameBtn.innerHTML = '<i class="bi bi-pencil"></i>';
      renameBtn.addEventListener('click', () => openRenameModal(file));

      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.className = 'btn-ae-icon me-1';
      shareBtn.title = 'Share file';
      shareBtn.setAttribute('aria-label', `Share ${file.name}`);
      shareBtn.innerHTML = '<i class="bi bi-share"></i>';
      shareBtn.addEventListener('click', () => {
        if (typeof AetherSharing !== 'undefined') {
          AetherSharing.openManageShareModal(file, () => loadFiles());
        } else {
          AetherApp.showToast('Sharing module is not loaded.', 'warning');
        }
      });

      const infoBtn = document.createElement('button');
      infoBtn.type = 'button';
      infoBtn.className = 'btn-ae-icon me-1';
      infoBtn.title = 'File metadata';
      infoBtn.setAttribute('aria-label', `View details for ${file.name}`);
      infoBtn.innerHTML = '<i class="bi bi-info-circle"></i>';
      infoBtn.addEventListener('click', () => openDetailsModal(file));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-ae-icon danger';
      delBtn.title = 'Move to Trash';
      delBtn.setAttribute('aria-label', `Delete ${file.name}`);
      delBtn.innerHTML = '<i class="bi bi-trash3"></i>';
      delBtn.addEventListener('click', () => {
        pendingDeleteFile = file;
        const nameEl = document.getElementById('aeConfirmDeleteFileName');
        if (nameEl) nameEl.textContent = file.name;
        if (deleteModal) {
          deleteModal.show();
        } else {
          void moveFileToTrash(file);
        }
      });

      tdActions.appendChild(dlBtn);
      tdActions.appendChild(renameBtn);
      tdActions.appendChild(shareBtn);
      tdActions.appendChild(infoBtn);
      tdActions.appendChild(delBtn);

      tr.appendChild(tdName);
      tr.appendChild(tdType);
      tr.appendChild(tdDate);
      tr.appendChild(tdSize);
      tr.appendChild(tdShare);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });
  }

  async function loadFiles() {
    const errBanner = document.getElementById('aeFilesErrorAlert');
    const tbody = document.getElementById('aeMyFilesBody');
    errBanner?.classList.add('d-none');

    try {
      const res = await AetherApp.getMyFiles();
      allFiles = res.data.files || [];
      quotaState = res.data.quota || quotaState;

      const mockPill = document.getElementById('aeFilesMockBadge');
      mockPill?.classList.toggle('d-none', !res.isMock);

      AetherApp.updateSidebarQuota(quotaState.usedBytes, quotaState.totalBytes);
      renderFilesTable();
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Unable to load files.</td></tr>';
      }
      if (errBanner) {
        errBanner.textContent = err.message || 'Failed to load files.';
        errBanner.classList.remove('d-none');
      }
    }
  }
});