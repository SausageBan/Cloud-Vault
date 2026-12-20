/**
 * Aether Core App, Plug-and-Play API Client & Shared Shell
 * --------------------------------------------------------------------------
 * - Set `CONFIG.USE_MOCK_DATA = false` and update `CONFIG.BASE_URL` when
 *   connecting to the Node.js + Express + PostgreSQL + S3 backend.
 * - Frontend never stores AWS credentials, DB secrets, or authoritative roles.
 * - Automatically resolves relative paths from `Frontend/`, `Frontend/pages/`,
 *   and `Frontend/pages/admin/`.
 */

const AetherApp = (() => {
  const CONFIG = {
    USE_MOCK_DATA: false,
    BASE_URL: 'http://localhost:5000/api/v1',
    MOCK_DELAY_MS: 350,
    MAX_UPLOAD_BYTES: 100 * 1024 * 1024, // 100 MB frontend UX check (backend enforces)
    ALLOWED_EXTENSIONS: ['pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'jpeg', 'zip', 'txt', 'csv']
  };
  const TOKEN_KEY = 'aether_token';

  // Isolated mock data for frontend preview
  const mockStore = {
    currentUser: {
      id: 'usr_019283',
      name: 'Harish Daniel',
      email: 'harish.daniel@aether.cloud',
      role: 'admin', // Toggle 'user' vs 'admin' to preview admin nav (backend enforces RBAC)
      initials: 'HD'
    },
    quota: {
      usedBytes: 3758096384,   // 3.50 GB
      totalBytes: 10737418240  // 10.00 GB
    },
    files: [
      {
        id: 'fil_101',
        name: 'Aether_System_Architecture.pdf',
        mimeType: 'application/pdf',
        extension: 'PDF',
        sizeBytes: 2516582,
        updatedAt: '2026-12-02T08:45:00Z',
        sharingStatus: 'Shared',
        sharedCount: 2,
        owner: 'Harish Daniel'
      },
      {
        id: 'fil_102',
        name: 'Database_Schema_ERD_v2.png',
        mimeType: 'image/png',
        extension: 'PNG',
        sizeBytes: 1482900,
        updatedAt: '2026-12-01T17:20:00Z',
        sharingStatus: 'Private',
        sharedCount: 0,
        owner: 'Harish Daniel'
      },
      {
        id: 'fil_103',
        name: 'S3_Presigned_URL_Security_Notes.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extension: 'DOCX',
        sizeBytes: 645120,
        updatedAt: '2026-11-30T14:10:00Z',
        sharingStatus: 'Shared',
        sharedCount: 1,
        owner: 'Harish Daniel'
      },
      {
        id: 'fil_104',
        name: 'Q4_Storage_Benchmark_Metrics.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extension: 'XLSX',
        sizeBytes: 912384,
        updatedAt: '2026-11-28T11:05:00Z',
        sharingStatus: 'Private',
        sharedCount: 0,
        owner: 'Harish Daniel'
      },
      {
        id: 'fil_105',
        name: 'Frontend_Wireframe_Assets.zip',
        mimeType: 'application/zip',
        extension: 'ZIP',
        sizeBytes: 18454937,
        updatedAt: '2026-11-26T09:30:00Z',
        sharingStatus: 'Private',
        sharedCount: 0,
        owner: 'Harish Daniel'
      }
    ],
    trashFiles: [
      {
        id: 'trsh_301',
        name: 'Legacy_Auth_Flow_Draft.pdf',
        mimeType: 'application/pdf',
        extension: 'PDF',
        sizeBytes: 1835008,
        deletedAt: '2026-11-29T10:15:00Z',
        originalOwner: 'Harish Daniel'
      },
      {
        id: 'trsh_302',
        name: 'Old_VM_Snapshot_Notes.txt',
        mimeType: 'text/plain',
        extension: 'TXT',
        sizeBytes: 102400,
        deletedAt: '2026-11-25T16:40:00Z',
        originalOwner: 'Harish Daniel'
      }
    ],
    fileAccessMap: {
      fil_101: [
        {
          grantId: 'shr_501',
          email: 'teammate@aether.cloud',
          name: 'Aiman Hakim',
          role: 'Viewer',
          sharedAt: '2026-12-02T08:45:00Z'
        },
        {
          grantId: 'shr_502',
          email: 'security.lead@aether.cloud',
          name: 'Nadia Tan',
          role: 'Editor',
          sharedAt: '2026-12-01T16:15:00Z'
        }
      ],
      fil_103: [
        {
          grantId: 'shr_503',
          email: 'teammate@aether.cloud',
          name: 'Aiman Hakim',
          role: 'Editor',
          sharedAt: '2026-11-30T14:10:00Z'
        }
      ]
    },
    sharedWithMe: [
      {
        id: 'shf_201',
        name: 'CloudVault_UI_Spec_v3.pdf',
        mimeType: 'application/pdf',
        extension: 'PDF',
        sizeBytes: 3145728,
        owner: 'Farah Lim',
        ownerEmail: 'farah.lim@aether.cloud',
        role: 'Editor',
        sharedAt: '2026-12-01T10:30:00Z'
      },
      {
        id: 'shf_202',
        name: 'Network_Lab_Topology_GNS3.png',
        mimeType: 'image/png',
        extension: 'PNG',
        sizeBytes: 1153433,
        owner: 'Danial Razak',
        ownerEmail: 'danial.razak@aether.cloud',
        role: 'Viewer',
        sharedAt: '2026-11-29T19:05:00Z'
      },
      {
        id: 'shf_203',
        name: 'Incident_Response_Checklist.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extension: 'DOCX',
        sizeBytes: 491520,
        owner: 'Nadia Tan',
        ownerEmail: 'security.lead@aether.cloud',
        role: 'Viewer',
        sharedAt: '2026-11-27T13:20:00Z'
      }
    ],
    recentActivity: [
      {
        id: 'act_1',
        action: 'Shared file',
        target: 'Aether_System_Architecture.pdf',
        detail: 'Granted Viewer access to teammate@aether.cloud',
        timestamp: '2026-12-02T08:46:00Z'
      },
      {
        id: 'act_2',
        action: 'Uploaded file',
        target: 'Database_Schema_ERD_v2.png',
        detail: 'Stored in private S3 bucket',
        timestamp: '2026-12-01T17:20:00Z'
      },
      {
        id: 'act_3',
        action: 'Downloaded file',
        target: 'S3_Presigned_URL_Security_Notes.docx',
        detail: 'Short-lived presigned URL issued',
        timestamp: '2026-11-30T15:02:00Z'
      }
    ],
    adminUsers: [
      {
        id: 'usr_019283',
        name: 'Harish Daniel',
        email: 'harish.daniel@aether.cloud',
        role: 'admin',
        status: 'Active',
        usedBytes: 3758096384,
        totalBytes: 10737418240,
        lastActive: '2026-12-02T15:30:00Z'
      },
      {
        id: 'usr_019284',
        name: 'Aiman Hakim',
        email: 'teammate@aether.cloud',
        role: 'user',
        status: 'Active',
        usedBytes: 2147483648,
        totalBytes: 10737418240,
        lastActive: '2026-12-02T11:20:00Z'
      },
      {
        id: 'usr_019285',
        name: 'Nadia Tan',
        email: 'security.lead@aether.cloud',
        role: 'user',
        status: 'Active',
        usedBytes: 5368709120,
        totalBytes: 16106127360,
        lastActive: '2026-12-01T18:45:00Z'
      },
      {
        id: 'usr_019286',
        name: 'Farah Lim',
        email: 'farah.lim@aether.cloud',
        role: 'user',
        status: 'Suspended',
        usedBytes: 858993459,
        totalBytes: 10737418240,
        lastActive: '2026-11-24T09:10:00Z'
      }
    ],
    systemLogs: [
      {
        id: 'log_901',
        timestamp: '2026-12-02T15:10:00Z',
        actor: 'harish.daniel@aether.cloud',
        category: 'Sharing',
        action: 'Granted Viewer access on Aether_System_Architecture.pdf to teammate@aether.cloud',
        ipAddress: '10.24.18.42',
        severity: 'Info'
      },
      {
        id: 'log_902',
        timestamp: '2026-12-02T12:05:00Z',
        actor: 'security.lead@aether.cloud',
        category: 'Upload',
        action: 'Uploaded Incident_Response_Checklist.docx (480 KB)',
        ipAddress: '10.24.19.11',
        severity: 'Info'
      },
      {
        id: 'log_903',
        timestamp: '2026-12-01T21:40:00Z',
        actor: 'farah.lim@aether.cloud',
        category: 'Auth',
        action: 'Failed login attempt (3 consecutive retries)',
        ipAddress: '172.16.40.88',
        severity: 'Warning'
      },
      {
        id: 'log_904',
        timestamp: '2026-11-30T16:15:00Z',
        actor: 'harish.daniel@aether.cloud',
        category: 'Admin',
        action: 'Updated storage quota for security.lead@aether.cloud to 15.0 GB',
        ipAddress: '10.24.18.42',
        severity: 'Admin'
      }
    ]
  };

  const MOCK_FILE_STATE_KEY = 'aether.mockFileState.v1';

  function restoreMockState() {
    if (!CONFIG.USE_MOCK_DATA) return;

    try {
      const savedState = window.localStorage.getItem(MOCK_FILE_STATE_KEY);
      if (!savedState) return;

      const state = JSON.parse(savedState);
      if (!Array.isArray(state.files) || !Array.isArray(state.trashFiles)) {
        throw new Error('Saved mock file state has an invalid format.');
      }

      mockStore.files = state.files;
      mockStore.trashFiles = state.trashFiles;
      if (Array.isArray(state.adminUsers)) mockStore.adminUsers = state.adminUsers;
      if (Array.isArray(state.systemLogs)) mockStore.systemLogs = state.systemLogs;
      if (Array.isArray(state.sharedWithMe)) mockStore.sharedWithMe = state.sharedWithMe;
      if (state.fileAccessMap && typeof state.fileAccessMap === 'object') {
        mockStore.fileAccessMap = state.fileAccessMap;
      }
      if (state.profile && typeof state.profile.name === 'string') {
        mockStore.currentUser.name = state.profile.name;
        mockStore.currentUser.initials = computeInitials(state.profile.name);
      }
      if (state.quota && typeof state.quota.usedBytes === 'number' && typeof state.quota.totalBytes === 'number') {
        mockStore.quota = state.quota;
      }
    } catch (err) {
      console.error('Unable to restore saved mock state.', err);
    }
  }

  function persistMockState() {
    if (!CONFIG.USE_MOCK_DATA) return;

    try {
      window.localStorage.setItem(MOCK_FILE_STATE_KEY, JSON.stringify({
        files: mockStore.files,
        trashFiles: mockStore.trashFiles,
        quota: mockStore.quota,
        adminUsers: mockStore.adminUsers,
        systemLogs: mockStore.systemLogs,
        sharedWithMe: mockStore.sharedWithMe,
        fileAccessMap: mockStore.fileAccessMap,
        profile: {
          name: mockStore.currentUser.name,
          initials: mockStore.currentUser.initials
        }
      }));
    } catch (err) {
      console.error('Unable to save mock state; changes may not survive page navigation.', err);
    }
  }

  restoreMockState();

  function getFrontendRootPrefix() {
    const path = window.location.pathname.replace(/\\/g, '/').toLowerCase();
    if (path.includes('/pages/admin/')) return '../../';
    if (path.includes('/pages/')) return '../';
    return './';
  }

  function buildNavItems(prefix) {
    return [
      { key: 'dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill', href: `${prefix}dashboard.html`, section: 'main' },
      { key: 'my-files', label: 'My Files', icon: 'bi-folder2-open', href: `${prefix}pages/my-files.html`, section: 'main' },
      { key: 'shared', label: 'Shared With Me', icon: 'bi-people', href: `${prefix}pages/shared-files.html`, section: 'main' },
      { key: 'trash', label: 'Trash', icon: 'bi-trash3', href: `${prefix}pages/trash.html`, section: 'main' },
      { key: 'storage', label: 'Storage Overview', icon: 'bi-hdd-network', href: `${prefix}pages/storage.html`, section: 'storage' },
      { key: 'admin-dashboard', label: 'Admin Dashboard', icon: 'bi-shield-lock', href: `${prefix}pages/admin/dashboard.html`, section: 'admin' },
      { key: 'admin-users', label: 'User Management', icon: 'bi-person-gear', href: `${prefix}pages/admin/users.html`, section: 'admin' },
      { key: 'admin-logs', label: 'System Activity Logs', icon: 'bi-journal-text', href: `${prefix}pages/admin/activity-logs.html`, section: 'admin' }
    ];
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function computeInitials(name) {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function syncFileSharingState(fileId) {
    const file = mockStore.files.find((f) => f.id === fileId);
    if (!file) return;
    const grants = mockStore.fileAccessMap[fileId] || [];
    file.sharedCount = grants.length;
    file.sharingStatus = grants.length > 0 ? 'Shared' : 'Private';
  }

  async function request(endpoint, options = {}) {
    const url = `${CONFIG.BASE_URL}${endpoint}`;
    const defaultHeaders = {};
    if (!(options.body instanceof FormData)) {
      defaultHeaders['Content-Type'] = 'application/json';
    }
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (token) {
      defaultHeaders.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      credentials: 'include',
      ...options,
      headers: {
        ...defaultHeaders,
        ...(options.headers || {})
      }
    });

    if (response.status === 401) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('aether:session-expired'));
      throw new Error('Your session has expired. Please sign in again.');
    }

    if (response.status === 403) {
      throw new Error('Access denied. You do not have permission for this resource.');
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
    }
    return payload;
  }

  // --- Auth & Account Methods ---

  async function login({ email, password, rememberMe = false }) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      if (password === 'invalid') {
        throw new Error('Invalid email or password.');
      }
      mockStore.currentUser = {
        ...mockStore.currentUser,
        email,
        initials: computeInitials(mockStore.currentUser.name)
      };
      return {
        isMock: true,
        rememberMe,
        data: { user: { ...mockStore.currentUser } }
      };
    }

    window.localStorage.removeItem(TOKEN_KEY);
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, rememberMe })
    });
    if (data.token) window.localStorage.setItem(TOKEN_KEY, data.token);
    return { isMock: false, data };
  }

  async function verifyLoginOtp({ mfaToken, code }) {
    const data = await request('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ mfaToken, code })
    });
    if (data.token) window.localStorage.setItem(TOKEN_KEY, data.token);
    return { isMock: false, data };
  }

  async function register({ fullName, email, password }) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          name: fullName,
          email,
          role: 'user'
        }
      };
    }

    const data = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password })
    });
    if (data.token) window.localStorage.setItem(TOKEN_KEY, data.token);
    return { isMock: false, data };
  }

  async function logout() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(120);
      return { isMock: true };
    }
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      window.localStorage.removeItem(TOKEN_KEY);
    }
    return { isMock: false };
  }

  async function getCurrentUser() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(120);
      return { isMock: true, data: { ...mockStore.currentUser } };
    }
    const data = await request('/auth/me');
    const user = data.user || data;
    return {
      isMock: false,
      data: {
        ...user,
        name: user.name || user.fullName || (user.email ? user.email.split('@')[0] : 'Aether User'),
        role: user.role || 'user',
        initials: computeInitials(user.name || user.fullName || user.email)
      }
    };
  }

  // --- Dashboard & File Methods ---

  function normalizeBackendFile(row) {
    const name = row.file_name || row.name || 'Untitled file';
    const extension = name.includes('.') ? name.split('.').pop().toUpperCase() : 'FILE';
    return {
      id: String(row.id),
      name,
      mimeType: row.mime_type || row.mimeType || 'application/octet-stream',
      extension,
      sizeBytes: Number(row.file_size || row.sizeBytes || 0),
      updatedAt: row.updated_at || row.updatedAt || row.created_at || new Date().toISOString(),
      deletedAt: row.deleted_at || row.deletedAt || null,
      originalOwner: row.original_owner || row.owner || '',
      sharingStatus: Number(row.shared_count || row.sharedCount || 0) > 0 ? 'Shared' : 'Private',
      sharedCount: Number(row.shared_count || row.sharedCount || 0),
      owner: ''
    };
  }

  async function getDashboardData() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      const totalFiles = mockStore.files.length;
      const sharedFiles = mockStore.files.filter((f) => f.sharingStatus === 'Shared').length;
      return {
        isMock: true,
        data: {
          metrics: {
            totalFiles,
            sharedFiles,
            usedBytes: mockStore.quota.usedBytes,
            totalBytes: mockStore.quota.totalBytes
          },
          recentFiles: [...mockStore.files],
          recentActivity: [...mockStore.recentActivity]
        }
      };
    }
    const data = await request('/files');
    const recentFiles = (data.files || []).map(normalizeBackendFile);
    const usedBytes = recentFiles.reduce((sum, file) => sum + file.sizeBytes, 0);
    const totalBytes = 10 * 1024 * 1024 * 1024;
    return {
      isMock: false,
      data: {
        metrics: {
          totalFiles: recentFiles.length,
          sharedFiles: recentFiles.filter((file) => file.sharedCount > 0).length,
          usedBytes,
          totalBytes
        },
        recentFiles,
        recentActivity: recentFiles.slice(0, 5).map((file, index) => ({
          id: `act_${file.id}_${index}`,
          action: 'Stored file',
          target: file.name,
          detail: 'Available in PostgreSQL and Google Drive',
          timestamp: file.updatedAt
        }))
      }
    };
  }

  async function getMyFiles() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          files: [...mockStore.files],
          quota: { ...mockStore.quota }
        }
      };
    }
    const data = await request('/files');
    return {
      isMock: false,
      data: {
        files: (data.files || []).map(normalizeBackendFile),
        quota: {
          usedBytes: (data.files || []).reduce(
            (sum, file) => sum + Number(file.file_size || file.sizeBytes || 0),
            0
          ),
          totalBytes: 10 * 1024 * 1024 * 1024
        }
      }
    };
  }

  async function uploadFiles(fileList, onProgress) {
    const filesArray = Array.from(fileList || []);
    if (!filesArray.length) {
      throw new Error('Please select at least one file to upload.');
    }

    for (const file of filesArray) {
      const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
      if (!ext || !CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
        throw new Error(`File type ".${ext || 'none'}" is not permitted.`);
      }
      if (file.size > CONFIG.MAX_UPLOAD_BYTES) {
        throw new Error(`"${file.name}" exceeds the 100 MB upload limit.`);
      }
      if (CONFIG.USE_MOCK_DATA && mockStore.quota.usedBytes + file.size > mockStore.quota.totalBytes) {
        throw new Error('Storage quota exceeded. Free up space before uploading.');
      }
    }

    if (CONFIG.USE_MOCK_DATA) {
      for (let pct = 20; pct <= 100; pct += 20) {
        await sleep(140);
        if (typeof onProgress === 'function') onProgress(pct);
      }

      const uploaded = filesArray.map((file, idx) => {
        const ext = file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'FILE';
        mockStore.quota.usedBytes += file.size;
        const record = {
          id: `fil_${Date.now()}_${idx}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          extension: ext,
          sizeBytes: file.size,
          updatedAt: new Date().toISOString(),
          sharingStatus: 'Private',
          sharedCount: 0,
          owner: mockStore.currentUser.name
        };
        mockStore.files.unshift(record);
        mockStore.recentActivity.unshift({
          id: `act_${Date.now()}_${idx}`,
          action: 'Uploaded file (Mock)',
          target: file.name,
          detail: 'Simulated S3 upload',
          timestamp: new Date().toISOString()
        });
        return record;
      });

      persistMockState();
      return { isMock: true, data: uploaded };
    }

    const uploaded = [];
    for (let index = 0; index < filesArray.length; index += 1) {
      const file = filesArray[index];
      const formData = new FormData();
      formData.append('file', file);
      if (typeof onProgress === 'function') {
        onProgress(Math.round(((index + 0.5) / filesArray.length) * 100));
      }
      const data = await request('/files/upload', {
        method: 'POST',
        body: formData
      });
      if (data.file) uploaded.push(normalizeBackendFile(data.file));
    }
    if (typeof onProgress === 'function') onProgress(100);
    return { isMock: false, data: uploaded };
  }

  async function renameFile(fileId, newName) {
    const trimmed = (newName || '').trim();
    if (!trimmed) {
      throw new Error('File name cannot be empty.');
    }

    if (CONFIG.USE_MOCK_DATA) {
      await sleep(200);
      const target = mockStore.files.find((f) => f.id === fileId);
      if (!target) throw new Error('File not found.');
      const oldName = target.name;
      target.name = trimmed;
      if (trimmed.includes('.')) {
        target.extension = trimmed.split('.').pop().toUpperCase();
      }
      target.updatedAt = new Date().toISOString();
      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Renamed file (Mock)',
        target: trimmed,
        detail: `Renamed from "${oldName}"`,
        timestamp: new Date().toISOString()
      });
      persistMockState();
      return { isMock: true, data: { ...target } };
    }

    const data = await request(`/files/${encodeURIComponent(fileId)}/rename`, {
      method: 'PATCH',
      body: JSON.stringify({ name: trimmed })
    });
    return { isMock: false, data };
  }

  async function deleteFile(fileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(220);
      const idx = mockStore.files.findIndex((f) => f.id === fileId);
      if (idx === -1) throw new Error('File not found.');
      const [removed] = mockStore.files.splice(idx, 1);
      delete mockStore.fileAccessMap[fileId];

      mockStore.trashFiles.unshift({
        id: `trsh_${Date.now()}`,
        name: removed.name,
        mimeType: removed.mimeType,
        extension: removed.extension,
        sizeBytes: removed.sizeBytes,
        deletedAt: new Date().toISOString(),
        originalOwner: removed.owner || mockStore.currentUser.name
      });

      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Moved to Trash (Mock)',
        target: removed.name,
        detail: 'Soft-deleted file metadata',
        timestamp: new Date().toISOString()
      });
      persistMockState();
      return { isMock: true, deletedId: fileId };
    }

    return request(`/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
  }

  async function getDownloadUrl(fileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(180);
      const file =
        mockStore.files.find((f) => f.id === fileId) ||
        mockStore.sharedWithMe.find((f) => f.id === fileId);
      if (!file) throw new Error('File not found.');
      return {
        isMock: true,
        fileName: file.name,
        message: `Mock download triggered for "${file.name}". Backend will issue a short-lived S3 presigned URL.`
      };
    }

    const url = `${CONFIG.BASE_URL}/files/${encodeURIComponent(fileId)}/download`;
    const token = window.localStorage.getItem(TOKEN_KEY);
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (response.status === 401) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('aether:session-expired'));
      throw new Error('Your session has expired. Please sign in again.');
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || payload.message || 'Download failed.');
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
    const fileName = filenameMatch ? filenameMatch[1] : `file-${fileId}`;
    return {
      isMock: false,
      fileName,
      downloadUrl: URL.createObjectURL(blob)
    };
  }

  function saveDownload(downloadUrl, fileName) {
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    link.remove();

    if (downloadUrl.startsWith('blob:')) {
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    }
  }

  // --- Sharing Methods ---

  async function getSharedFiles() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          files: mockStore.sharedWithMe.map((item) => ({ ...item })),
          quota: { ...mockStore.quota }
        }
      };
    }

    const data = await request('/files/shared-with-me');
    return {
      isMock: false,
      data: {
        ...data,
        files: (data.files || []).map((row) => ({
          ...normalizeBackendFile(row),
          owner: row.owner || row.ownerEmail || 'Owner',
          ownerEmail: row.ownerEmail || '',
          role: row.role || 'Viewer',
          sharedAt: row.sharedAt || row.updatedAt,
          grantId: String(row.shareId || '')
        }))
      }
    };
  }

  async function getFileAccessList(fileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(160);
      const list = mockStore.fileAccessMap[fileId] || [];
      return {
        isMock: true,
        data: list.map((entry) => ({ ...entry }))
      };
    }

    const data = await request(`/files/${encodeURIComponent(fileId)}/shares`);
    return { isMock: false, data: data.shares || data || [] };
  }

  async function shareFileWithUser(fileId, { email }) {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const normalizedRole = 'Viewer';

    if (CONFIG.USE_MOCK_DATA) {
      await sleep(220);
      const file = mockStore.files.find((f) => f.id === fileId);
      if (!file) throw new Error('File not found.');

      if (!mockStore.fileAccessMap[fileId]) {
        mockStore.fileAccessMap[fileId] = [];
      }

      const existing = mockStore.fileAccessMap[fileId].find(
        (g) => g.email.toLowerCase() === normalizedEmail
      );

      if (existing) {
        existing.role = normalizedRole;
        existing.sharedAt = new Date().toISOString();
      } else {
        mockStore.fileAccessMap[fileId].unshift({
          grantId: `shr_${Date.now()}`,
          email: normalizedEmail,
          name: normalizedEmail.split('@')[0],
          role: normalizedRole,
          sharedAt: new Date().toISOString()
        });
      }

      syncFileSharingState(fileId);
      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Shared file (Mock)',
        target: file.name,
        detail: `Granted ${normalizedRole} access to ${normalizedEmail}`,
        timestamp: new Date().toISOString()
      });

      persistMockState();
      return {
        isMock: true,
        data: mockStore.fileAccessMap[fileId].map((g) => ({ ...g }))
      };
    }

    const data = await request(`/files/${encodeURIComponent(fileId)}/shares`, {
      method: 'POST',
      body: JSON.stringify({ email: normalizedEmail, role: normalizedRole })
    });
    return { isMock: false, data: data.shares || [] };
  }

  async function revokeShareAccess(fileId, grantId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(180);
      const list = mockStore.fileAccessMap[fileId] || [];
      const idx = list.findIndex((g) => g.grantId === grantId);
      if (idx === -1) throw new Error('Access entry not found.');
      const [removed] = list.splice(idx, 1);
      syncFileSharingState(fileId);

      const file = mockStore.files.find((f) => f.id === fileId);
      if (file) {
        mockStore.recentActivity.unshift({
          id: `act_${Date.now()}`,
          action: 'Revoked access (Mock)',
          target: file.name,
          detail: `Removed ${removed.email}`,
          timestamp: new Date().toISOString()
        });
      }

      persistMockState();
      return { isMock: true, data: list.map((g) => ({ ...g })) };
    }

    const data = await request(
      `/files/${encodeURIComponent(fileId)}/shares/${encodeURIComponent(grantId)}`,
      { method: 'DELETE' }
    );
    return { isMock: false, data: data.shares || [] };
  }

  async function removeSharedWithMeItem(sharedFileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(180);
      const idx = mockStore.sharedWithMe.findIndex((f) => f.id === sharedFileId);
      if (idx === -1) throw new Error('Shared item not found.');
      const [removed] = mockStore.sharedWithMe.splice(idx, 1);
      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Left shared file (Mock)',
        target: removed.name,
        detail: `Removed shared access from ${removed.owner}`,
        timestamp: new Date().toISOString()
      });
      persistMockState();
      return { isMock: true, removedId: sharedFileId };
    }

    const data = await request(`/files/shared-with-me/${encodeURIComponent(sharedFileId)}`, {
      method: 'DELETE'
    });
    return { isMock: false, data };
  }

  // --- Trash & Storage Overview Methods ---

  async function getTrashFiles() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          files: mockStore.trashFiles.map((item) => ({ ...item })),
          quota: { ...mockStore.quota }
        }
      };
    }

    const data = await request('/files/trash');
    return {
      isMock: false,
      data: {
        ...data,
        files: (data.files || []).map(normalizeBackendFile),
        quota: data.quota || {
          usedBytes: 0,
          totalBytes: 10 * 1024 * 1024 * 1024
        }
      }
    };
  }

  async function restoreTrashFile(trashFileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(200);
      const idx = mockStore.trashFiles.findIndex((f) => f.id === trashFileId);
      if (idx === -1) throw new Error('Trash item not found.');
      const [restored] = mockStore.trashFiles.splice(idx, 1);

      mockStore.files.unshift({
        id: `fil_${Date.now()}`,
        name: restored.name,
        mimeType: restored.mimeType,
        extension: restored.extension,
        sizeBytes: restored.sizeBytes,
        updatedAt: new Date().toISOString(),
        sharingStatus: 'Private',
        sharedCount: 0,
        owner: restored.originalOwner || mockStore.currentUser.name
      });

      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Restored from Trash (Mock)',
        target: restored.name,
        detail: 'Moved back to My Files',
        timestamp: new Date().toISOString()
      });

      persistMockState();
      return { isMock: true, restoredName: restored.name };
    }

    const data = await request(`/files/trash/${encodeURIComponent(trashFileId)}/restore`, {
      method: 'POST'
    });
    return { isMock: false, data };
  }

  async function permanentlyDeleteTrashFile(trashFileId) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(220);
      const idx = mockStore.trashFiles.findIndex((f) => f.id === trashFileId);
      if (idx === -1) throw new Error('Trash item not found.');
      const [removed] = mockStore.trashFiles.splice(idx, 1);
      mockStore.quota.usedBytes = Math.max(0, mockStore.quota.usedBytes - removed.sizeBytes);

      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Permanently deleted (Mock)',
        target: removed.name,
        detail: `Freed ${formatBytes(removed.sizeBytes)}`,
        timestamp: new Date().toISOString()
      });

      persistMockState();
      return { isMock: true, deletedId: trashFileId };
    }

    const data = await request(`/files/trash/${encodeURIComponent(trashFileId)}`, {
      method: 'DELETE'
    });
    return { isMock: false, data };
  }

  async function emptyTrash() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(250);
      const freedBytes = mockStore.trashFiles.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
      const count = mockStore.trashFiles.length;
      mockStore.trashFiles = [];
      mockStore.quota.usedBytes = Math.max(0, mockStore.quota.usedBytes - freedBytes);

      mockStore.recentActivity.unshift({
        id: `act_${Date.now()}`,
        action: 'Emptied Trash (Mock)',
        target: `${count} file(s)`,
        detail: `Freed ${formatBytes(freedBytes)}`,
        timestamp: new Date().toISOString()
      });

      persistMockState();
      return { isMock: true, deletedCount: count, freedBytes };
    }

    const data = await request('/files/trash', { method: 'DELETE' });
    return { isMock: false, data };
  }

  async function getStorageOverview() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      const categoryTotals = {
        Documents: 0,
        Images: 0,
        Archives: 0,
        Other: 0
      };

      mockStore.files.forEach((f) => {
        const ext = (f.extension || '').toUpperCase();
        const sz = f.sizeBytes || 0;
        if (['PDF', 'DOC', 'DOCX', 'XLSX', 'PPTX', 'TXT', 'CSV'].includes(ext)) {
          categoryTotals.Documents += sz;
        } else if (['PNG', 'JPG', 'JPEG'].includes(ext)) {
          categoryTotals.Images += sz;
        } else if (ext === 'ZIP') {
          categoryTotals.Archives += sz;
        } else {
          categoryTotals.Other += sz;
        }
      });

      const trashBytes = mockStore.trashFiles.reduce((sum, f) => sum + (f.sizeBytes || 0), 0);
      const largestFiles = [...mockStore.files]
        .sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0))
        .slice(0, 5);

      return {
        isMock: true,
        data: {
          quota: { ...mockStore.quota },
          trashBytes,
          activeFileCount: mockStore.files.length,
          trashFileCount: mockStore.trashFiles.length,
          breakdown: Object.entries(categoryTotals).map(([category, bytes]) => ({
            category,
            bytes
          })),
          largestFiles
        }
      };
    }

    const data = await request('/storage/overview');
    return { isMock: false, data };
  }

  // --- Formatting & UI Helpers ---

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const val = bytes / Math.pow(1024, i);
    return `${val >= 10 || i === 0 ? val.toFixed(1) : val.toFixed(2)} ${units[i]}`;
  }

  function formatRelativeDate(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function getFileIconClass(ext) {
    const map = {
      PDF: 'bi-file-earmark-pdf',
      DOC: 'bi-file-earmark-word',
      DOCX: 'bi-file-earmark-word',
      XLS: 'bi-file-earmark-excel',
      XLSX: 'bi-file-earmark-excel',
      CSV: 'bi-file-earmark-spreadsheet',
      PPTX: 'bi-file-earmark-slides',
      PNG: 'bi-file-earmark-image',
      JPG: 'bi-file-earmark-image',
      JPEG: 'bi-file-earmark-image',
      ZIP: 'bi-file-earmark-zip',
      TXT: 'bi-file-earmark-text'
    };
    return map[(ext || '').toUpperCase()] || 'bi-file-earmark';
  }

  function showToast(message, variant = 'info') {
    let container = document.getElementById('aeToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'aeToastContainer';
      container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      container.style.zIndex = '1090';
      document.body.appendChild(container);
    }

    const colorMap = {
      success: 'border-success text-white',
      danger: 'border-danger text-white',
      warning: 'border-warning text-white',
      info: 'border-primary text-white'
    };

    const toastEl = document.createElement('div');
    toastEl.className = `toast ae-toast align-items-center show ${colorMap[variant] || colorMap.info}`;
    toastEl.style.borderWidth = '1px';
    toastEl.setAttribute('role', 'status');

    const flex = document.createElement('div');
    flex.className = 'd-flex align-items-center justify-content-between px-3 py-2 gap-3';

    const body = document.createElement('div');
    body.className = 'small';
    body.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-close btn-close-white';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.addEventListener('click', () => toastEl.remove());

    flex.appendChild(body);
    flex.appendChild(closeBtn);
    toastEl.appendChild(flex);
    container.appendChild(toastEl);

    setTimeout(() => {
      if (toastEl.parentNode) toastEl.remove();
    }, 4500);
  }

  let activeConfirmPromise = null;

  function confirmAction({
    title = 'Confirm action',
    message = '',
    targetText = '',
    confirmLabel = 'Confirm'
  } = {}) {
    if (activeConfirmPromise) return activeConfirmPromise;
    if (!window.bootstrap || typeof window.bootstrap.Modal !== 'function') {
      showToast('Confirmation dialog is unavailable. Please reload and try again.', 'danger');
      return Promise.resolve(false);
    }

    let modalEl = document.getElementById('aeActionConfirmModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'aeActionConfirmModal';
      modalEl.className = 'modal fade';
      modalEl.tabIndex = -1;
      modalEl.setAttribute('aria-labelledby', 'aeActionConfirmModalLabel');
      modalEl.setAttribute('aria-hidden', 'true');
      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content ae-modal">
            <div class="modal-header">
              <h2 class="modal-title fs-5" id="aeActionConfirmModalLabel"></h2>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-2" id="aeActionConfirmMessage"></p>
              <div class="ae-confirm-target p-3 rounded small fw-medium" id="aeActionConfirmTarget"></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-ae-secondary" data-bs-dismiss="modal">Cancel</button>
              <button type="button" class="btn-ae-primary btn-ae-danger" id="aeActionConfirmButton"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modalEl);
    }

    modalEl.querySelector('#aeActionConfirmModalLabel').textContent = title;
    modalEl.querySelector('#aeActionConfirmMessage').textContent = message;
    const targetEl = modalEl.querySelector('#aeActionConfirmTarget');
    targetEl.textContent = targetText;
    targetEl.classList.toggle('d-none', !targetText);
    const confirmButton = modalEl.querySelector('#aeActionConfirmButton');
    confirmButton.textContent = confirmLabel;
    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);

    activeConfirmPromise = new Promise((resolve) => {
      let confirmed = false;
      const handleConfirm = () => {
        confirmed = true;
        confirmButton.disabled = true;
        modal.hide();
      };
      const handleHidden = () => {
        confirmButton.disabled = false;
        confirmButton.removeEventListener('click', handleConfirm);
        activeConfirmPromise = null;
        resolve(confirmed);
      };

      confirmButton.addEventListener('click', handleConfirm);
      modalEl.addEventListener('hidden.bs.modal', handleHidden, { once: true });
      modal.show();
    });

    return activeConfirmPromise;
  }

  async function initShell({
    activePage = 'dashboard',
    pageTitle = 'Dashboard',
    searchPlaceholder = 'Search files...',
    onSearch = null
  } = {}) {
    const prefix = getFrontendRootPrefix();
    if (!CONFIG.USE_MOCK_DATA && !window.localStorage.getItem(TOKEN_KEY)) {
      window.location.replace(`${prefix}login.html`);
      return { name: 'Guest User', role: 'user', initials: 'GU' };
    }
    const navItems = buildNavItems(prefix);

    let user = { name: 'Guest User', role: 'user', initials: 'GU' };
    try {
      const res = await getCurrentUser();
      user = res.data;
    } catch (err) {
      showToast(err.message, 'danger');
      if (!CONFIG.USE_MOCK_DATA) {
        window.localStorage.removeItem(TOKEN_KEY);
        window.location.replace(`${prefix}login.html`);
        return user;
      }
    }

    const isAdmin = user.role === 'admin';
    const sidebarMount = document.getElementById('aeSidebarMount');
    const headerMount = document.getElementById('aeHeaderMount');

    if (sidebarMount) {
      sidebarMount.innerHTML = '';

      const backdrop = document.createElement('div');
      backdrop.className = 'ae-sidebar-backdrop';
      backdrop.id = 'aeSidebarBackdrop';

      const aside = document.createElement('aside');
      aside.className = 'ae-sidebar';
      aside.id = 'aeSidebar';
      aside.setAttribute('aria-label', 'Primary Sidebar Navigation');

      const brandBar = document.createElement('div');
      brandBar.className = 'ae-sidebar-brand';
      brandBar.innerHTML = `
        <a href="${prefix}dashboard.html" class="ae-brand-link">
          <span class="ae-brand-icon"><i class="bi bi-cloud-check-fill"></i></span>
          <span>Aether</span>
        </a>
        <button type="button" class="btn-ae-icon d-lg-none" id="aeCloseSidebarBtn" aria-label="Close navigation">
          <i class="bi bi-x-lg"></i>
        </button>
      `;

      const scrollArea = document.createElement('div');
      scrollArea.className = 'ae-sidebar-scroll';

      const buildNavGroup = (sectionName, headingText) => {
        const items = navItems.filter((i) => i.section === sectionName);
        if (!items.length) return;
        if (headingText) {
          const label = document.createElement('div');
          label.className = 'ae-nav-section-label';
          label.textContent = headingText;
          scrollArea.appendChild(label);
        }
        const ul = document.createElement('ul');
        ul.className = 'ae-nav-list';
        items.forEach((item) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = item.href;
          a.className = `ae-nav-link ${item.key === activePage ? 'active' : ''}`;
          if (item.key === activePage) a.setAttribute('aria-current', 'page');

          const icon = document.createElement('i');
          icon.className = `bi ${item.icon}`;

          const span = document.createElement('span');
          span.textContent = item.label;

          a.appendChild(icon);
          a.appendChild(span);
          li.appendChild(a);
          ul.appendChild(li);
        });
        scrollArea.appendChild(ul);
      };

      buildNavGroup('main', 'Workspace');
      buildNavGroup('storage', 'Storage');

      const miniQuota = document.createElement('div');
      miniQuota.className = 'ae-sidebar-quota';
      miniQuota.innerHTML = `
        <div class="ae-sidebar-quota-header">
          <span class="text-muted">Cloud Quota</span>
          <span id="aeSidebarQuotaPct" class="fw-semibold" style="color: var(--ae-accent-cyan);">--%</span>
        </div>
        <div class="ae-progress mb-1">
          <div id="aeSidebarQuotaBar" class="ae-progress-bar" style="width: 0%;"></div>
        </div>
        <div id="aeSidebarQuotaText" class="text-muted" style="font-size: 11.5px;">Loading usage...</div>
      `;
      scrollArea.appendChild(miniQuota);

      if (isAdmin) {
        buildNavGroup('admin', 'Administration');
      }

      const footer = document.createElement('div');
      footer.className = 'ae-sidebar-footer';

      const userChip = document.createElement('div');
      userChip.className = 'ae-user-chip';

      const avatar = document.createElement('div');
      avatar.className = 'ae-avatar';
      avatar.textContent = user.initials || 'U';

      const meta = document.createElement('div');
      meta.className = 'ae-user-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'ae-user-name';
      nameEl.textContent = user.name;

      const roleEl = document.createElement('div');
      roleEl.className = 'ae-user-role';
      roleEl.textContent = isAdmin ? 'Administrator' : 'Registered Member';

      meta.appendChild(nameEl);
      meta.appendChild(roleEl);
      userChip.appendChild(avatar);
      userChip.appendChild(meta);

      const footerActions = document.createElement('div');
      footerActions.className = 'd-flex gap-2';
      footerActions.innerHTML = `
        <a href="${prefix}pages/profile.html" class="btn-ae-secondary flex-fill ${activePage === 'profile' ? 'ae-nav-link active' : ''}" ${activePage === 'profile' ? 'aria-current="page"' : ''} style="height: 34px; font-size: 13px;">
          <i class="bi bi-gear"></i><span>Profile</span>
        </a>
        <button type="button" id="aeLogoutBtn" class="btn-ae-secondary" style="height: 34px; font-size: 13px;" title="Sign out" aria-label="Sign out">
          <i class="bi bi-box-arrow-right"></i>
        </button>
      `;

      footer.appendChild(userChip);
      footer.appendChild(footerActions);

      aside.appendChild(brandBar);
      aside.appendChild(scrollArea);
      aside.appendChild(footer);

      sidebarMount.appendChild(backdrop);
      sidebarMount.appendChild(aside);

      const closeDrawer = () => {
        aside.classList.remove('open');
        backdrop.classList.remove('show');
      };
      backdrop.addEventListener('click', closeDrawer);
      aside.querySelector('#aeCloseSidebarBtn')?.addEventListener('click', closeDrawer);

      aside.querySelector('#aeLogoutBtn')?.addEventListener('click', async () => {
        try {
          await logout();
        } catch (_) {
          // Proceed to login screen even if session was already cleared
        }
        window.location.href = `${prefix}login.html`;
      });
    }

    if (headerMount) {
      headerMount.innerHTML = `
        <header class="ae-header">
          <div class="ae-header-left">
            <button type="button" class="btn-ae-icon d-lg-none" id="aeOpenSidebarBtn" aria-label="Open navigation">
              <i class="bi bi-list fs-5"></i>
            </button>
            <nav class="ae-breadcrumb" aria-label="Breadcrumb">
              <span>Aether</span>
              <i class="bi bi-chevron-right" style="font-size: 11px;"></i>
              <span class="text-white fw-medium" id="aeHeaderPageTitle"></span>
            </nav>
          </div>
          <div class="ae-header-right">
            <div class="ae-header-search">
              <i class="bi bi-search"></i>
              <input type="search" id="aeGlobalSearchInput" class="ae-input" aria-label="Search files">
            </div>
            <button type="button" class="btn-ae-icon position-relative" id="aeNotificationsBtn" aria-label="Notifications" title="Notifications">
              <i class="bi bi-bell"></i>
              <span class="position-absolute top-0 start-100 translate-middle p-1 rounded-circle" style="background-color: var(--ae-accent-cyan);"></span>
            </button>
            <a href="${prefix}pages/profile.html" class="ae-avatar text-decoration-none" id="aeHeaderAvatar" title="Account Profile"></a>
          </div>
        </header>
      `;

      headerMount.querySelector('#aeHeaderPageTitle').textContent = pageTitle;
      headerMount.querySelector('#aeHeaderAvatar').textContent = user.initials || 'U';

      const searchInput = headerMount.querySelector('#aeGlobalSearchInput');
      if (searchInput) {
        searchInput.placeholder = searchPlaceholder;
        if (typeof onSearch === 'function') {
          searchInput.addEventListener('input', (e) => onSearch(e.target.value));
        }
      }

      headerMount.querySelector('#aeOpenSidebarBtn')?.addEventListener('click', () => {
        document.getElementById('aeSidebar')?.classList.add('open');
        document.getElementById('aeSidebarBackdrop')?.classList.add('show');
      });

      headerMount.querySelector('#aeNotificationsBtn')?.addEventListener('click', () => {
        showToast('No unread system alerts. Share & access notifications connect in Phase 2.', 'info');
      });
    }

    window.addEventListener('aether:session-expired', () => {
      showToast('Session expired. Redirecting to login...', 'warning');
      setTimeout(() => {
        window.location.href = `${prefix}login.html`;
      }, 1200);
    });

    return user;
  }

  function updateSidebarQuota(usedBytes, totalBytes) {
    const pct = totalBytes > 0 ? Math.min(100, Math.round((usedBytes / totalBytes) * 100)) : 0;
    const pctEl = document.getElementById('aeSidebarQuotaPct');
    const barEl = document.getElementById('aeSidebarQuotaBar');
    const txtEl = document.getElementById('aeSidebarQuotaText');

    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle('warning', pct >= 80 && pct < 95);
      barEl.classList.toggle('danger', pct >= 95);
    }
    if (txtEl) {
      txtEl.textContent = `${formatBytes(usedBytes)} of ${formatBytes(totalBytes)} used`;
    }
  }

  // --- Profile & Admin Methods ---

  async function updateProfile({ name }) {
    const trimmed = (name || '').trim();
    if (!trimmed) throw new Error('Display name cannot be empty.');

    if (CONFIG.USE_MOCK_DATA) {
      await sleep(220);
      mockStore.currentUser.name = trimmed;
      mockStore.currentUser.initials = computeInitials(trimmed);
      const adminEntry = mockStore.adminUsers.find((u) => u.id === mockStore.currentUser.id);
      if (adminEntry) adminEntry.name = trimmed;
      persistMockState();
      return { isMock: true, data: { ...mockStore.currentUser } };
    }

    const data = await request('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name: trimmed })
    });
    return {
      isMock: false,
      data: { ...data, initials: computeInitials(data.name || trimmed) }
    };
  }

  async function changePassword({ currentPassword, newPassword }) {
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters.');
    }

    if (CONFIG.USE_MOCK_DATA) {
      await sleep(250);
      if (currentPassword === 'wrong') {
        throw new Error('Current password is incorrect.');
      }
      return { isMock: true };
    }

    const data = await request('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
    return { isMock: false, data };
  }

  async function setupMfa() {
    const data = await request('/account/mfa/setup', { method: 'POST' });
    return { isMock: false, data };
  }

  async function enableMfa({ code }) {
    const data = await request('/account/mfa/enable', {
      method: 'POST',
      body: JSON.stringify({ code })
    });
    return { isMock: false, data };
  }

  async function disableMfa() {
    const data = await request('/account/mfa/disable', { method: 'POST' });
    return { isMock: false, data };
  }

  async function getAdminDashboardData() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      const totalUsers = mockStore.adminUsers.length;
      const activeUsers = mockStore.adminUsers.filter((u) => u.status === 'Active').length;
      const totalAllocatedBytes = mockStore.adminUsers.reduce((s, u) => s + (u.totalBytes || 0), 0);
      const totalUsedBytes = mockStore.adminUsers.reduce((s, u) => s + (u.usedBytes || 0), 0);

      return {
        isMock: true,
        data: {
          quota: { ...mockStore.quota },
          metrics: {
            totalUsers,
            activeUsers,
            totalUsedBytes,
            totalAllocatedBytes,
            totalFilesManaged: mockStore.files.length + 14
          },
          recentLogs: mockStore.systemLogs.slice(0, 5)
        }
      };
    }

    const data = await request('/admin/dashboard');
    return { isMock: false, data };
  }

  async function getAdminUsers() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          users: mockStore.adminUsers.map((u) => ({ ...u })),
          quota: { ...mockStore.quota }
        }
      };
    }

    const data = await request('/admin/users');
    return { isMock: false, data };
  }

  async function updateAdminUser(userId, updates = {}) {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(200);
      const user = mockStore.adminUsers.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');

      if (updates.role) user.role = updates.role === 'admin' ? 'admin' : 'user';
      if (updates.status) user.status = updates.status === 'Suspended' ? 'Suspended' : 'Active';
      if (Number.isFinite(updates.totalBytes) && updates.totalBytes > 0) {
        user.totalBytes = updates.totalBytes;
        if (user.id === mockStore.currentUser.id) {
          mockStore.quota.totalBytes = updates.totalBytes;
        }
      }

      mockStore.systemLogs.unshift({
        id: `log_${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: mockStore.currentUser.email,
        category: 'Admin',
        action: `Updated account settings for ${user.email}`,
        ipAddress: '10.24.18.42',
        severity: 'Admin'
      });

      persistMockState();
      return { isMock: true, data: { ...user } };
    }

    const data = await request(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    return { isMock: false, data };
  }

  async function getSystemActivityLogs() {
    if (CONFIG.USE_MOCK_DATA) {
      await sleep(CONFIG.MOCK_DELAY_MS);
      return {
        isMock: true,
        data: {
          logs: mockStore.systemLogs.map((l) => ({ ...l })),
          quota: { ...mockStore.quota }
        }
      };
    }

    const data = await request('/admin/logs');
    return { isMock: false, data };
  }

  return {
    CONFIG,
    login,
    verifyLoginOtp,
    register,
    logout,
    getCurrentUser,
    getDashboardData,
    getMyFiles,
    uploadFiles,
    renameFile,
    deleteFile,
    getDownloadUrl,
    saveDownload,
    getSharedFiles,
    getFileAccessList,
    shareFileWithUser,
    revokeShareAccess,
    removeSharedWithMeItem,
    getTrashFiles,
    restoreTrashFile,
    permanentlyDeleteTrashFile,
    emptyTrash,
    getStorageOverview,
    updateProfile,
    changePassword,
    setupMfa,
    enableMfa,
    disableMfa,
    getAdminDashboardData,
    getAdminUsers,
    updateAdminUser,
    getSystemActivityLogs,
    initShell,
    updateSidebarQuota,
    formatBytes,
    formatRelativeDate,
    getFileIconClass,
    showToast,
    confirmAction
  };
})();