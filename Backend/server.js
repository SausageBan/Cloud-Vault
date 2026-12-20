const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const { google } = require("googleapis");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const { Readable, pipeline } = require("stream");

const app = express();
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

const defaultOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000",
];
const envOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));

app.use(express.json({ limit: "16kb" }));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const MAX_FILE_SIZE_MB = Number(process.env.MAX_FILE_SIZE_MB || 25);
if (!Number.isInteger(MAX_FILE_SIZE_MB) || MAX_FILE_SIZE_MB < 1 || MAX_FILE_SIZE_MB > 100) {
  throw new Error("MAX_FILE_SIZE_MB must be an integer between 1 and 100");
}
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ALLOWED_FILE_EXTENSIONS = new Set([
  ".pdf", ".docx", ".xlsx", ".pptx", ".png", ".jpg", ".jpeg", ".zip", ".txt", ".csv"
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_FILE_EXTENSIONS.has(extension)) {
      const error = new Error("This file type is not allowed");
      error.code = "INVALID_FILE_TYPE";
      return callback(error);
    }
    callback(null, true);
  },
});

const oauth2Client = new google.auth.OAuth2(
  process.env.GDRIVE_CLIENT_ID,
  process.env.GDRIVE_CLIENT_SECRET,
  "https://developers.google.com/oauthplayground"
);
oauth2Client.setCredentials({
  refresh_token: process.env.GDRIVE_REFRESH_TOKEN,
});

const drive = google.drive({ version: "v3", auth: oauth2Client });
const authRateLimit = createRateLimiter(10, 10 * 60 * 1000);

function createRateLimiter(maxRequests, windowMs) {
  const clients = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    let bucket = clients.get(key);

    if (!bucket || bucket.resetAt <= now) {
      if (clients.size >= 10000) {
        for (const [client, entry] of clients) {
          if (entry.resetAt <= now) clients.delete(client);
        }
        if (clients.size >= 10000) {
          clients.delete(clients.keys().next().value);
        }
      }
      bucket = { count: 0, resetAt: now + windowMs };
      clients.set(key, bucket);
    }

    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Too many authentication attempts. Try again later." });
    }
    next();
  };
}

function sendServerError(res, context, err) {
  console.error(`${context}:`, err);
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error" });
  }
}

function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}

function parsePositiveInt(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function sanitizeFilename(name) {
  return path.basename(String(name || "download")).replace(/["\r\n]/g, "_");
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function requireAuth(req, res, next) {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") || "");
  if (!match) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const userId = parsePositiveInt(payload.sub);
    if (!userId || typeof payload.email !== "string") {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    req.user = { id: userId, email: payload.email };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

app.get("/api/v1/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS now");
    res.status(200).json({ status: "ok", dbTime: result.rows[0].now });
  } catch (err) {
    sendServerError(res, "Health check error", err);
  }
});

// Register new user with bcryptjs hashed password
app.post("/api/v1/auth/register", authRateLimit, async (req, res) => {
  const { email, password, fullName } = req.body;
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || typeof password !== "string" || (fullName !== undefined && typeof fullName !== "string")) {
    return res.status(400).json({ error: "A valid email and password are required" });
  }
  const displayName = typeof fullName === "string" ? fullName.trim() : normalizedEmail.split("@")[0];
  if (!displayName || displayName.length > 100) {
    return res.status(400).json({ error: "Name must be between 1 and 100 characters" });
  }
  if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "Password must be at least 6 characters and no more than 72 bytes" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, display_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, display_name AS name, created_at`,
      [normalizedEmail, passwordHash, displayName]
    );
    const user = result.rows[0];
    const token = signToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Email already registered" });
    }
    sendServerError(res, "Registration error", err);
  }
});

// Login user and return JWT
app.post("/api/v1/auth/login", authRateLimit, async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || typeof password !== "string" || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "A valid email and password are required" });
  }

  try {
    const result = await pool.query(
      `SELECT id, email, password_hash, created_at, display_name, mfa_enabled, totp_secret
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const userRow = result.rows[0];
    const isMatch = await bcrypt.compare(password, userRow.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (userRow.mfa_enabled && userRow.totp_secret) {
      const mfaToken = jwt.sign(
        { sub: userRow.id, purpose: "mfa_login" },
        process.env.JWT_SECRET,
        { expiresIn: "5m" }
      );
      return res.status(200).json({
        mfaRequired: true,
        mfaSetupRequired: false,
        mfaToken,
      });
    }

    const user = {
      id: userRow.id,
      email: userRow.email,
      name: userRow.display_name || userRow.email.split("@")[0],
      created_at: userRow.created_at,
      mfaEnabled: false,
    };
    const token = signToken(user);
    res.status(200).json({ mfaRequired: false, user, token });
  } catch (err) {
    sendServerError(res, "Login error", err);
  }
});

app.post("/api/v1/auth/verify-otp", authRateLimit, async (req, res) => {
  const { mfaToken, code } = req.body || {};
  if (typeof mfaToken !== "string" || typeof code !== "string" || !/^\d{6}$/.test(code.trim())) {
    return res.status(400).json({ error: "A valid 6-digit code and MFA token are required" });
  }

  let payload;
  try {
    payload = jwt.verify(mfaToken, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired MFA login token" });
  }
  const userId = parsePositiveInt(payload.sub);
  if (!userId || payload.purpose !== "mfa_login") {
    return res.status(401).json({ error: "Invalid or expired MFA login token" });
  }

  try {
    const result = await pool.query(
      `SELECT id, email, created_at, totp_secret, mfa_enabled
       FROM users WHERE id = $1`,
      [userId]
    );
    const userRow = result.rows[0];
    if (!userRow || !userRow.mfa_enabled || !userRow.totp_secret) {
      return res.status(401).json({ error: "MFA is not enabled for this account" });
    }
    if (!speakeasy.totp.verify({
      secret: userRow.totp_secret,
      encoding: "base32",
      token: code.trim(),
      window: 1,
    })) {
      return res.status(400).json({ error: "Invalid 6-digit code" });
    }

    const user = {
      id: userRow.id,
      email: userRow.email,
      created_at: userRow.created_at,
      mfaEnabled: true,
    };
    return res.status(200).json({ user, token: signToken(user) });
  } catch (err) {
    sendServerError(res, "MFA login verification error", err);
  }
});

// Get current authenticated user
app.get("/api/v1/auth/me", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email,
              COALESCE(NULLIF(display_name, ''), split_part(email, '@', 1)) AS name,
              created_at, mfa_enabled AS "mfaEnabled"
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    res.status(200).json({ user: result.rows[0] });
  } catch (err) {
    sendServerError(res, "Current user lookup error", err);
  }
});

app.patch("/api/v1/auth/profile", requireAuth, async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 100) {
    return res.status(400).json({ error: "Name must be between 1 and 100 characters" });
  }

  try {
    const result = await pool.query(
      `UPDATE users SET display_name = $1
       WHERE id = $2
       RETURNING id, email, display_name AS name, mfa_enabled AS "mfaEnabled"`,
      [name, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.status(200).json(result.rows[0]);
  } catch (err) {
    sendServerError(res, "Profile update error", err);
  }
});

app.post("/api/v1/auth/password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(currentPassword, "utf8") > 72 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    return res.status(400).json({ error: "Current password and a new password of at least 8 characters are required" });
  }

  try {
    const result = await pool.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    if (!(await bcrypt.compare(currentPassword, result.rows[0].password_hash))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      "UPDATE users SET password_hash = $1 WHERE id = $2",
      [passwordHash, req.user.id]
    );
    return res.status(200).json({ message: "Password updated successfully" });
  } catch (err) {
    sendServerError(res, "Password update error", err);
  }
});

app.post("/api/v1/account/mfa/setup", requireAuth, async (req, res) => {
  try {
    const currentUser = await pool.query(
      "SELECT mfa_enabled FROM users WHERE id = $1",
      [req.user.id]
    );
    if (currentUser.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    if (currentUser.rows[0].mfa_enabled) {
      return res.status(409).json({ error: "MFA is already enabled" });
    }

    const secret = speakeasy.generateSecret({
      length: 20,
      name: req.user.email,
      issuer: "Aether Cloud",
    });
    const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);
    const update = await pool.query(
      `UPDATE users SET pending_totp_secret = $1
       WHERE id = $2 AND mfa_enabled = FALSE`,
      [secret.base32, req.user.id]
    );
    if (update.rowCount === 0) {
      return res.status(409).json({ error: "MFA settings changed; reload and try again" });
    }
    return res.status(200).json({ qrCodeDataUrl, manualKey: secret.base32 });
  } catch (err) {
    sendServerError(res, "MFA setup error", err);
  }
});

app.post("/api/v1/account/mfa/enable", requireAuth, async (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code.replace(/\s+/g, "") : "";
  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: "A valid 6-digit code is required" });
  }

  try {
    const result = await pool.query(
      "SELECT pending_totp_secret, mfa_enabled FROM users WHERE id = $1",
      [req.user.id]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    if (user.mfa_enabled) {
      return res.status(409).json({ error: "MFA is already enabled" });
    }
    if (!user.pending_totp_secret) {
      return res.status(400).json({ error: "Start MFA setup before confirming a code" });
    }
    if (!speakeasy.totp.verify({
      secret: user.pending_totp_secret,
      encoding: "base32",
      token: code,
      window: 1,
    })) {
      return res.status(400).json({ error: "Invalid 6-digit code" });
    }

    const update = await pool.query(
      `UPDATE users
       SET totp_secret = pending_totp_secret,
           pending_totp_secret = NULL,
           mfa_enabled = TRUE
       WHERE id = $1 AND mfa_enabled = FALSE AND pending_totp_secret = $2`,
      [req.user.id, user.pending_totp_secret]
    );
    if (update.rowCount === 0) {
      return res.status(409).json({ error: "MFA settings changed; start setup again" });
    }
    return res.status(200).json({ mfaEnabled: true });
  } catch (err) {
    sendServerError(res, "MFA enable error", err);
  }
});

app.post("/api/v1/account/mfa/disable", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE users
       SET totp_secret = NULL, pending_totp_secret = NULL, mfa_enabled = FALSE
       WHERE id = $1`,
      [req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.status(200).json({ mfaEnabled: false });
  } catch (err) {
    sendServerError(res, "MFA disable error", err);
  }
});

// Do not expose the full user directory to authenticated clients.
app.get("/api/v1/users", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, email, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    res.status(200).json({ users: result.rows });
  } catch (err) {
    sendServerError(res, "User lookup error", err);
  }
});

// Get all files metadata for authenticated user
app.get("/api/v1/files", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT f.id, f.file_name, f.file_size, f.mime_type, f.created_at, f.deleted_at,
              COUNT(s.id)::INTEGER AS shared_count
       FROM files f
       LEFT JOIN file_shares s ON s.file_id = f.id
       WHERE f.user_id = $1 AND f.deleted_at IS NULL
       GROUP BY f.id
       ORDER BY f.id DESC`,
      [req.user.id]
    );
    res.status(200).json({ files: result.rows });
  } catch (err) {
    sendServerError(res, "File list error", err);
  }
});

app.get("/api/v1/storage/overview", requireAuth, async (req, res) => {
  try {
    const [summaryResult, breakdownResult, largestFilesResult] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM(file_size) FILTER (WHERE deleted_at IS NULL), 0) AS used_bytes,
           COALESCE(SUM(file_size) FILTER (WHERE deleted_at IS NOT NULL), 0) AS trash_bytes,
           COUNT(*) FILTER (WHERE deleted_at IS NULL) AS active_file_count,
           COUNT(*) FILTER (WHERE deleted_at IS NOT NULL) AS trash_file_count
         FROM files
         WHERE user_id = $1`,
        [req.user.id]
      ),
      pool.query(
        `SELECT
           CASE
             WHEN LOWER(file_name) ~ '\\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv)$' THEN 'Documents'
             WHEN LOWER(file_name) ~ '\\.(png|jpg|jpeg)$' THEN 'Images'
             WHEN LOWER(file_name) ~ '\\.zip$' THEN 'Archives'
             ELSE 'Other'
           END AS category,
           COALESCE(SUM(file_size), 0) AS bytes
         FROM files
         WHERE user_id = $1 AND deleted_at IS NULL
         GROUP BY category`,
        [req.user.id]
      ),
      pool.query(
        `SELECT id, file_name AS name, mime_type AS "mimeType",
                file_size AS "sizeBytes", created_at AS "updatedAt"
         FROM files
         WHERE user_id = $1 AND deleted_at IS NULL
         ORDER BY file_size DESC, id DESC
         LIMIT 5`,
        [req.user.id]
      ),
    ]);

    const summary = summaryResult.rows[0];
    const categoryBytes = new Map(
      breakdownResult.rows.map((row) => [row.category, Number(row.bytes)])
    );
    const largestFiles = largestFilesResult.rows.map((file) => ({
      ...file,
      id: String(file.id),
      sizeBytes: Number(file.sizeBytes),
      extension: path.extname(file.name).slice(1).toUpperCase() || "FILE",
    }));

    res.status(200).json({
      quota: {
        usedBytes: Number(summary.used_bytes),
        totalBytes: 10 * 1024 * 1024 * 1024,
      },
      trashBytes: Number(summary.trash_bytes),
      activeFileCount: Number(summary.active_file_count),
      trashFileCount: Number(summary.trash_file_count),
      breakdown: ["Documents", "Images", "Archives", "Other"].map((category) => ({
        category,
        bytes: categoryBytes.get(category) || 0,
      })),
      largestFiles,
    });
  } catch (err) {
    sendServerError(res, "Storage overview error", err);
  }
});

app.get("/api/v1/files/shared-with-me", requireAuth, async (req, res) => {
  try {
    const [filesResult, quotaResult] = await Promise.all([
      pool.query(
        `SELECT f.id, f.file_name AS name, f.mime_type AS "mimeType",
                f.file_size AS "sizeBytes", f.created_at AS "updatedAt",
                owner.email AS "ownerEmail",
                split_part(owner.email, '@', 1) AS owner,
                s.id AS "shareId", s.permission AS role, s.created_at AS "sharedAt"
         FROM file_shares s
         JOIN files f ON f.id = s.file_id
         JOIN users owner ON owner.id = f.user_id
         WHERE s.shared_with_user_id = $1 AND f.deleted_at IS NULL
         ORDER BY s.created_at DESC, f.id DESC`,
        [req.user.id]
      ),
      pool.query(
        "SELECT COALESCE(SUM(file_size), 0) AS used_bytes FROM files WHERE user_id = $1 AND deleted_at IS NULL",
        [req.user.id]
      ),
    ]);

    res.status(200).json({
      files: filesResult.rows,
      quota: {
        usedBytes: Number(quotaResult.rows[0].used_bytes),
        totalBytes: 10 * 1024 * 1024 * 1024,
      },
    });
  } catch (err) {
    sendServerError(res, "Shared file list error", err);
  }
});

app.delete("/api/v1/files/shared-with-me/:id", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }

  try {
    const result = await pool.query(
      `DELETE FROM file_shares
       WHERE file_id = $1 AND shared_with_user_id = $2
       RETURNING id`,
      [fileId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Shared file not found" });
    }
    res.status(200).json({ removed: true });
  } catch (err) {
    sendServerError(res, "Remove shared file error", err);
  }
});

// List soft-deleted files before the parameterized /files/:id route.
app.get("/api/v1/files/trash", requireAuth, async (req, res) => {
  try {
    const [filesResult, quotaResult] = await Promise.all([
      pool.query(
        "SELECT * FROM files WHERE user_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC",
        [req.user.id]
      ),
      pool.query(
        "SELECT COALESCE(SUM(file_size), 0) AS used_bytes FROM files WHERE user_id = $1 AND deleted_at IS NULL",
        [req.user.id]
      ),
    ]);

    res.status(200).json({
      files: filesResult.rows,
      quota: {
        usedBytes: Number(quotaResult.rows[0].used_bytes),
        totalBytes: 10 * 1024 * 1024 * 1024,
      },
    });
  } catch (err) {
    sendServerError(res, "Trash list error", err);
  }
});

app.post("/api/v1/files/trash/:id/restore", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }

  try {
    const result = await pool.query(
      `UPDATE files
       SET deleted_at = NULL
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL
       RETURNING *`,
      [fileId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Trash file not found" });
    }
    res.status(200).json({ file: result.rows[0] });
  } catch (err) {
    sendServerError(res, "Trash restore error", err);
  }
});

app.delete("/api/v1/files/trash", requireAuth, async (req, res) => {
  try {
    const trashed = await pool.query(
      "SELECT id, object_key FROM files WHERE user_id = $1 AND deleted_at IS NOT NULL",
      [req.user.id]
    );

    for (const file of trashed.rows) {
      if (!file.object_key) continue;
      try {
        await drive.files.delete({ fileId: file.object_key });
      } catch (driveErr) {
        if (driveErr.code !== 404 && driveErr.response?.status !== 404) {
          throw driveErr;
        }
      }
    }

    if (trashed.rows.length > 0) {
      await pool.query(
        "DELETE FROM files WHERE user_id = $1 AND deleted_at IS NOT NULL",
        [req.user.id]
      );
    }
    res.status(200).json({ deletedCount: trashed.rows.length });
  } catch (err) {
    sendServerError(res, "Empty trash error", err);
  }
});

// Get single file metadata by id (must belong to authenticated user)
app.get("/api/v1/files/:id", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }
  try {
    const result = await pool.query(
      "SELECT * FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL",
      [fileId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }
    res.status(200).json({ file: result.rows[0] });
  } catch (err) {
    sendServerError(res, "File lookup error", err);
  }
});

async function getFileShareRows(fileId) {
  const result = await pool.query(
    `SELECT s.id AS "grantId", recipient.email,
            split_part(recipient.email, '@', 1) AS name,
            s.permission AS role, s.created_at AS "sharedAt"
     FROM file_shares s
     JOIN users recipient ON recipient.id = s.shared_with_user_id
     WHERE s.file_id = $1
     ORDER BY s.created_at DESC, s.id DESC`,
    [fileId]
  );
  return result.rows;
}

app.get("/api/v1/files/:id/shares", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }

  try {
    const owner = await pool.query(
      "SELECT id FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL",
      [fileId, req.user.id]
    );
    if (owner.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }
    res.status(200).json({ shares: await getFileShareRows(fileId) });
  } catch (err) {
    sendServerError(res, "File share list error", err);
  }
});

app.post("/api/v1/files/:id/shares", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  const email = normalizeEmail(req.body.email);
  const role = req.body.role || "Viewer";
  if (!fileId || !email || role !== "Viewer") {
    return res.status(400).json({ error: "A valid file id, recipient email, and permission are required" });
  }

  try {
    const owner = await pool.query(
      "SELECT id FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL",
      [fileId, req.user.id]
    );
    if (owner.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const recipient = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );
    if (recipient.rows.length === 0) {
      return res.status(404).json({ error: "No account exists for that email" });
    }
    if (recipient.rows[0].id === req.user.id) {
      return res.status(400).json({ error: "You cannot share a file with yourself" });
    }

    await pool.query(
      `INSERT INTO file_shares (file_id, shared_with_user_id, permission)
       VALUES ($1, $2, $3)
       ON CONFLICT (file_id, shared_with_user_id)
       DO UPDATE SET permission = EXCLUDED.permission, created_at = NOW()`,
      [fileId, recipient.rows[0].id, role]
    );
    res.status(200).json({ shares: await getFileShareRows(fileId) });
  } catch (err) {
    sendServerError(res, "Create file share error", err);
  }
});

app.delete("/api/v1/files/:id/shares/:shareId", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  const shareId = parsePositiveInt(req.params.shareId);
  if (!fileId || !shareId) {
    return res.status(400).json({ error: "Invalid file or share id" });
  }

  try {
    const deleted = await pool.query(
      `DELETE FROM file_shares s
       USING files f
       WHERE s.id = $1 AND s.file_id = $2 AND f.id = s.file_id
         AND f.user_id = $3 AND f.deleted_at IS NULL
       RETURNING s.id`,
      [shareId, fileId, req.user.id]
    );
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: "File share not found" });
    }
    res.status(200).json({ shares: await getFileShareRows(fileId) });
  } catch (err) {
    sendServerError(res, "Revoke file share error", err);
  }
});

// Upload file binary to Google Drive and store metadata in PostgreSQL
app.post("/api/v1/files/upload", requireAuth, upload.single("file"), async (req, res) => {
  let driveFileId;
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded (use form field name 'file')" });
    }

    const safeName = sanitizeFilename(req.file.originalname);
    const requestBody = {
      name: safeName,
      ...(process.env.GDRIVE_FOLDER_ID ? { parents: [process.env.GDRIVE_FOLDER_ID] } : {}),
    };

    const media = {
      mimeType: req.file.mimetype || "application/octet-stream",
      body: Readable.from(req.file.buffer),
    };

    const driveRes = await drive.files.create({
      requestBody,
      media,
      fields: "id, name, mimeType, size",
    });

    driveFileId = driveRes.data.id;

    const result = await pool.query(
      `INSERT INTO files (user_id, file_name, object_key, file_size, mime_type)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        req.user.id,
        safeName,
        driveFileId,
        req.file.size || 0,
        req.file.mimetype || "application/octet-stream",
      ]
    );

    res.status(201).json({ file: result.rows[0], drive: driveRes.data });
  } catch (err) {
    if (driveFileId) {
      try {
        await drive.files.delete({ fileId: driveFileId });
      } catch (cleanupErr) {
        console.error("Failed to clean up incomplete Drive upload:", cleanupErr);
      }
    }
    sendServerError(res, "Upload error", err);
  }
});

// Stream file download from Google Drive using object_key
app.get("/api/v1/files/:id/download", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }
  try {
    const result = await pool.query(
      `SELECT f.*
       FROM files f
       WHERE f.id = $1 AND f.deleted_at IS NULL
         AND (
           f.user_id = $2
           OR EXISTS (
             SELECT 1 FROM file_shares s
             WHERE s.file_id = f.id AND s.shared_with_user_id = $2
           )
         )`,
      [fileId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const fileRow = result.rows[0];
    if (!fileRow.object_key) {
      return res.status(400).json({ error: "Missing storage object_key for file" });
    }

    const driveStream = await drive.files.get(
      { fileId: fileRow.object_key, alt: "media" },
      { responseType: "stream" }
    );

    const safeName = sanitizeFilename(fileRow.file_name);
    const contentType = /^[\w.+-]+\/[\w.+-]+$/.test(fileRow.mime_type || "")
      ? fileRow.mime_type
      : "application/octet-stream";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    pipeline(driveStream.data, res, (err) => {
      if (err) sendServerError(res, "Download stream error", err);
    });
  } catch (err) {
    sendServerError(res, "Download error", err);
  }
});

// Move a file to Trash while keeping its Drive object available for restore.
app.delete("/api/v1/files/:id", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }
  try {
    const existing = await pool.query(
      "SELECT * FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL",
      [fileId, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const trashedResult = await pool.query(
      "UPDATE files SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING *",
      [fileId, req.user.id]
    );
    if (trashedResult.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }
    res.status(200).json({ file: trashedResult.rows[0] });
  } catch (err) {
    sendServerError(res, "Move to trash error", err);
  }
});

app.delete("/api/v1/files/trash/:id", requireAuth, async (req, res) => {
  const fileId = parsePositiveInt(req.params.id);
  if (!fileId) {
    return res.status(400).json({ error: "Invalid file id" });
  }

  try {
    const existing = await pool.query(
      "SELECT * FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL",
      [fileId, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Trash file not found" });
    }

    const file = existing.rows[0];
    if (file.object_key) {
      try {
        await drive.files.delete({ fileId: file.object_key });
      } catch (driveErr) {
        if (Number(driveErr.code) !== 404 && Number(driveErr.response?.status) !== 404) {
          throw driveErr;
        }
      }
    }

    const deleted = await pool.query(
      "DELETE FROM files WHERE id = $1 AND user_id = $2 AND deleted_at IS NOT NULL RETURNING *",
      [fileId, req.user.id]
    );
    res.status(200).json({ deleted: deleted.rows[0] });
  } catch (err) {
    sendServerError(res, "Permanent delete error", err);
  }
});

// Handle Multer upload errors cleanly
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: `File exceeds the ${MAX_FILE_SIZE_MB} MB upload limit` });
    }
    return res.status(400).json({ error: "Invalid upload request" });
  }
  if (err.code === "INVALID_FILE_TYPE") {
    return res.status(415).json({ error: "This file type is not allowed" });
  }
  if (err && err.message && err.message.includes("not allowed by CORS")) {
    return res.status(403).json({ error: "Origin is not allowed" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body" });
  }
  sendServerError(res, "Unhandled request error", err);
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    const requiredEnv = [
      "DATABASE_URL",
      "JWT_SECRET",
      "GDRIVE_CLIENT_ID",
      "GDRIVE_CLIENT_SECRET",
      "GDRIVE_REFRESH_TOKEN",
    ];
    const missingEnv = requiredEnv.filter((key) => !process.env[key]);
    if (missingEnv.length > 0) {
      throw new Error(`Missing required environment variables: ${missingEnv.join(", ")}`);
    }

    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS display_name TEXT,
      ADD COLUMN IF NOT EXISTS totp_secret TEXT,
      ADD COLUMN IF NOT EXISTS pending_totp_secret TEXT,
      ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE
    `);
    await pool.query("ALTER TABLE files ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS file_shares (
        id SERIAL PRIMARY KEY,
        file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        shared_with_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        permission VARCHAR(20) NOT NULL DEFAULT 'Viewer'
          CHECK (permission = 'Viewer'),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (file_id, shared_with_user_id)
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_file_shares_shared_with_user_id
      ON file_shares(shared_with_user_id)
    `);
    app.listen(PORT, () => {
      console.log(`Aether backend running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to prepare the files table:", err);
    await pool.end();
    process.exitCode = 1;
  }
}

startServer();
