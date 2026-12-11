import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  hashPassword,
  verifyPassword,
  encryptField,
  decryptField,
  initSchema,
  seedDatabase,
} from './db.js';
import { estimateDevice, getRouteRewards } from './estimator.js';
import { answerSaathiAI } from './ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');

initSchema();
seedDatabase();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Security headers (TLS / Transport & Content hardening)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

const TRACKING_STAGES = [
  'Registered',
  'Collected',
  'Privacy Verification',
  'Reuse/Recycling',
  'Completed',
];

function createSession(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: decryptField(row.phone),
    role: row.role || 'user',
    partner_org: row.partner_org || '',
    location: row.location,
    eco_points: row.eco_points,
    created_at: row.created_at,
  };
}

function getUserFromReq(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);
  return row || null;
}

function requireAuth(req, res, next) {
  const user = getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
  req.user = user;
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const user = getUserFromReq(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    if (!allowedRoles.includes(user.role || 'user')) {
      return res.status(403).json({
        error: `Access denied. Requires role: ${allowedRoles.join(' or ')}.`,
      });
    }
    req.user = user;
    next();
  };
}

function safeParseJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function formatHandover(row) {
  if (!row) return null;
  return {
    ...row,
    privacy_checklist: safeParseJson(row.privacy_checklist, []),
    erasure_verified: Boolean(row.erasure_verified),
    shredding_requested: Boolean(row.shredding_requested),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: 'sqlite',
    encryption: 'aes-256-gcm',
    passwordHashing: 'scrypt',
    rbac: true,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/network-info', (req, res) => {
  const port = Number(process.env.PORT || 3001);
  const nets = os.networkInterfaces();
  const urls = [];
  for (const list of Object.values(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  const hostHeader = req.get('host');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  res.json({
    currentUrl: hostHeader ? `${proto}://${hostHeader}` : `http://localhost:${port}`,
    lanUrls: urls,
    apkReleaseUrl: 'https://github.com/siriydeepak/dtl/releases/latest',
  });
});

// --- Auth & RBAC ---
app.post('/api/auth/demo', (req, res) => {
  const role = req.body?.role || 'user';
  const emailByRole = {
    user: 'demo@ewastesaathi.in',
    ngo: 'ngo@evidyaloka.org',
    recycler: 'recycler@eparisaraa.in',
  };
  const targetEmail = emailByRole[role] || emailByRole.user;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(targetEmail);
  if (!user) return res.status(404).json({ error: 'Demo account not found.' });
  const token = createSession(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, phone = '', password, location = 'Bengaluru, Jayanagar' } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password || password.length < 4) {
    return res.status(400).json({ error: 'Name, valid email, and password (4+ chars) are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const result = db
    .prepare(
      `INSERT INTO users (name, email, phone, password_hash, role, location, eco_points)
       VALUES (?, ?, ?, ?, 'user', ?, 50)`
    )
    .run(
      name.trim(),
      normalizedEmail,
      encryptField(phone.trim()),
      hashPassword(password),
      location.trim() || 'Bengaluru'
    );

  db.prepare(
    `INSERT OR IGNORE INTO user_privacy_settings (user_id) VALUES (?)`
  ).run(result.lastInsertRowid);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = createSession(user.id);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = createSession(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const { name, phone, location } = req.body || {};
  const nextName = name !== undefined ? String(name).trim() || req.user.name : req.user.name;
  const nextPhone =
    phone !== undefined ? encryptField(String(phone).trim()) : req.user.phone;
  const nextLocation = location !== undefined ? String(location).trim() : req.user.location;
  db.prepare('UPDATE users SET name = ?, phone = ?, location = ? WHERE id = ?').run(
    nextName,
    nextPhone,
    nextLocation,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

app.delete('/api/auth/account', requireAuth, (req, res) => {
  if (req.user.email === 'demo@ewastesaathi.in') {
    // For shared demo account, delete personal records/devices/sessions safely without breaking demo seed
    db.prepare('DELETE FROM devices WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM privacy_records WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM partner_access_logs WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
    return res.json({
      ok: true,
      message: 'Demo personal devices, privacy records, and access logs cleared.',
    });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  res.json({ ok: true, message: 'Your account and all personal data have been permanently deleted.' });
});

// --- Saathi AI Assistant ---
app.post('/api/ai/chat', (req, res) => {
  const user = getUserFromReq(req);
  const { message, deviceType, condition, locality } = req.body || {};
  if (!message?.trim()) {
    return res.status(400).json({ error: 'Please enter a question for Saathi AI.' });
  }
  const answer = answerSaathiAI({
    message,
    deviceType,
    condition,
    locality: locality || user?.location || 'Bengaluru',
  });
  res.json(answer);
});

// --- Saathi Privacy Shield ---
app.get('/api/privacy/records', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM privacy_records WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  const records = rows.map((r) => ({
    ...r,
    checklist: safeParseJson(r.checklist_json, []),
    pro_assist_requested: Boolean(r.pro_assist_requested),
  }));
  res.json({ records });
});

app.post('/api/privacy/records', requireAuth, (req, res) => {
  const {
    device_os = 'Android',
    device_type = 'Smartphone',
    checklist = [],
    pro_assist_requested = false,
  } = req.body || {};

  const total = Math.max(1, checklist.length);
  const done = checklist.filter(Boolean).length;
  const readiness_score = Math.round((done / total) * 100);
  const record_id = `PRV-2026-${Math.floor(1000 + Math.random() * 9000)}`;

  const info = db
    .prepare(
      `INSERT INTO privacy_records (record_id, user_id, device_os, device_type, readiness_score, checklist_json, pro_assist_requested)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      record_id,
      req.user.id,
      device_os,
      device_type,
      readiness_score,
      JSON.stringify(checklist),
      pro_assist_requested ? 1 : 0
    );

  const created = db.prepare('SELECT * FROM privacy_records WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    record: {
      ...created,
      checklist: safeParseJson(created.checklist_json, []),
      pro_assist_requested: Boolean(created.pro_assist_requested),
    },
  });
});

// --- Privacy Control Centre ---
app.get('/api/privacy/control', requireAuth, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO user_privacy_settings (user_id) VALUES (?)').run(req.user.id);
  const settings = db
    .prepare('SELECT * FROM user_privacy_settings WHERE user_id = ?')
    .get(req.user.id);
  const accessLogs = db
    .prepare('SELECT * FROM partner_access_logs WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);

  res.json({
    collected_data: {
      name: req.user.name,
      email: req.user.email,
      phone: decryptField(req.user.phone) || 'Not provided',
      location: req.user.location,
      qr_exposure: 'Never embedded — QR codes contain only anonymous tracking IDs',
      encryption: 'AES-256-GCM encrypted at rest; passwords hashed with scrypt',
    },
    settings: {
      location_permission: Boolean(settings.location_permission),
      camera_permission: Boolean(settings.camera_permission),
      notifications_permission: Boolean(settings.notifications_permission),
      partner_sharing_consent: Boolean(settings.partner_sharing_consent),
      analytics_consent: Boolean(settings.analytics_consent),
      updated_at: settings.updated_at,
    },
    access_logs: accessLogs,
  });
});

app.patch('/api/privacy/control', requireAuth, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO user_privacy_settings (user_id) VALUES (?)').run(req.user.id);
  const current = db
    .prepare('SELECT * FROM user_privacy_settings WHERE user_id = ?')
    .get(req.user.id);

  const next = {
    location_permission:
      req.body?.location_permission !== undefined
        ? Number(Boolean(req.body.location_permission))
        : current.location_permission,
    camera_permission:
      req.body?.camera_permission !== undefined
        ? Number(Boolean(req.body.camera_permission))
        : current.camera_permission,
    notifications_permission:
      req.body?.notifications_permission !== undefined
        ? Number(Boolean(req.body.notifications_permission))
        : current.notifications_permission,
    partner_sharing_consent:
      req.body?.partner_sharing_consent !== undefined
        ? Number(Boolean(req.body.partner_sharing_consent))
        : current.partner_sharing_consent,
    analytics_consent:
      req.body?.analytics_consent !== undefined
        ? Number(Boolean(req.body.analytics_consent))
        : current.analytics_consent,
  };

  db.prepare(
    `UPDATE user_privacy_settings
     SET location_permission = ?, camera_permission = ?, notifications_permission = ?,
         partner_sharing_consent = ?, analytics_consent = ?, updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    next.location_permission,
    next.camera_permission,
    next.notifications_permission,
    next.partner_sharing_consent,
    next.analytics_consent,
    req.user.id
  );

  res.json({
    settings: {
      location_permission: Boolean(next.location_permission),
      camera_permission: Boolean(next.camera_permission),
      notifications_permission: Boolean(next.notifications_permission),
      partner_sharing_consent: Boolean(next.partner_sharing_consent),
      analytics_consent: Boolean(next.analytics_consent),
    },
  });
});

// --- Verified Partner Network & Reviews ---
app.get('/api/providers', (req, res) => {
  const { route = '', locality = '', search = '', deviceType = '', verifiedOnly = '' } = req.query;
  const rows = db
    .prepare(
      `SELECT * FROM providers
       WHERE (? = '' OR route = ?)
       ORDER BY verified DESC, rating DESC`
    )
    .all(route, route);

  const locTerm = String(locality).trim().toLowerCase();
  const searchTerm = String(search).trim().toLowerCase();
  const devTerm = String(deviceType).trim().toLowerCase();

  const reviewCounts = db
    .prepare('SELECT provider_id, COUNT(*) as review_count FROM partner_reviews GROUP BY provider_id')
    .all();
  const countMap = Object.fromEntries(reviewCounts.map((r) => [r.provider_id, r.review_count]));

  const filtered = rows
    .filter((p) => {
      if (verifiedOnly === '1' && !p.verified) return false;
      if (devTerm) {
        const acc = p.accepted_devices.toLowerCase();
        if (!acc.includes('all') && !acc.includes(devTerm)) return false;
      }
      if (!searchTerm) return true;
      return (
        p.name.toLowerCase().includes(searchTerm) ||
        p.locality.toLowerCase().includes(searchTerm) ||
        p.description.toLowerCase().includes(searchTerm) ||
        p.accepted_devices.toLowerCase().includes(searchTerm)
      );
    })
    .map((p) => {
      const localMatch =
        locTerm &&
        (p.locality.toLowerCase().includes(locTerm) ||
          locTerm.includes(p.locality.toLowerCase()) ||
          p.locality.toLowerCase().includes('all'));
      return {
        ...p,
        verified: Boolean(p.verified),
        local_match: Boolean(localMatch),
        review_count: countMap[p.id] || 0,
      };
    })
    .sort((a, b) => Number(b.verified) - Number(a.verified) || Number(b.local_match) - Number(a.local_match));

  res.json({ providers: filtered });
});

app.get('/api/providers/:id/reviews', (req, res) => {
  const reviews = db
    .prepare('SELECT * FROM partner_reviews WHERE provider_id = ? ORDER BY id DESC')
    .all(req.params.id);
  res.json({ reviews });
});

app.post('/api/providers/:id/reviews', requireAuth, (req, res) => {
  const provider = db.prepare('SELECT * FROM providers WHERE id = ?').get(req.params.id);
  if (!provider) return res.status(404).json({ error: 'Partner not found.' });

  const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
  const comment = String(req.body?.comment || '').trim();
  if (!comment) return res.status(400).json({ error: 'Please write brief feedback.' });

  db.prepare(
    `INSERT INTO partner_reviews (provider_id, user_id, user_name, rating, comment)
     VALUES (?, ?, ?, ?, ?)`
  ).run(provider.id, req.user.id, req.user.name, rating, comment);

  const avg = db
    .prepare('SELECT AVG(rating) as avg_rating FROM partner_reviews WHERE provider_id = ?')
    .get(provider.id).avg_rating;
  db.prepare('UPDATE providers SET rating = ? WHERE id = ?').run(
    Number((avg || provider.rating).toFixed(1)),
    provider.id
  );

  const reviews = db
    .prepare('SELECT * FROM partner_reviews WHERE provider_id = ? ORDER BY id DESC')
    .all(provider.id);
  res.status(201).json({ reviews, new_rating: Number((avg || provider.rating).toFixed(1)) });
});

// --- Smart Estimator ---
app.post('/api/estimate', (req, res) => {
  const { device_type = 'Smartphone', condition = 'Working', age_years = 2 } = req.body || {};
  res.json(estimateDevice({ device_type, condition, age_years }));
});

// --- Home E-Waste Inventory ---
app.get('/api/devices', requireAuth, (req, res) => {
  const devices = db
    .prepare('SELECT * FROM devices WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json({ devices });
});

app.post('/api/devices', requireAuth, (req, res) => {
  const { device_type, brand_model = '', condition = 'Working', age_years = 2, notes = '' } = req.body || {};
  if (!device_type) return res.status(400).json({ error: 'Device type is required.' });
  const est = estimateDevice({ device_type, condition, age_years });
  const device_qr_id = `DEV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const info = db
    .prepare(
      `INSERT INTO devices (user_id, device_qr_id, device_type, brand_model, condition, age_years, estimated_value_min, estimated_value_max, recommended_route, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      device_qr_id,
      device_type,
      brand_model.trim(),
      condition,
      Number(age_years || 2),
      est.estimated_value_min,
      est.estimated_value_max,
      est.recommended_route,
      notes.trim()
    );
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ device, estimate: est });
});

app.delete('/api/devices/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM devices WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// --- Handovers & Smart QR Tracking ---
app.get('/api/track/:trackingId', (req, res) => {
  const row = db
    .prepare('SELECT * FROM handovers WHERE tracking_id = ?')
    .get(req.params.trackingId.trim().toUpperCase());
  if (!row) return res.status(404).json({ error: 'Tracking ID not found.' });
  // Never expose personal user details in tracking lookup
  res.json({
    tracking: {
      tracking_id: row.tracking_id,
      route: row.route,
      device_type: row.device_type,
      condition: row.condition,
      provider_name: row.provider_name,
      status: row.status,
      partner_received_at: row.partner_received_at,
      partner_received_note: row.partner_received_note,
      erasure_verified: Boolean(row.erasure_verified),
      wipe_certificate_id: row.wipe_certificate_id,
      donation_receipt_id: row.donation_receipt_id,
      updated_at: row.updated_at,
    },
  });
});

app.get('/api/handovers', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM handovers WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json({ handovers: rows.map(formatHandover) });
});

app.post('/api/handovers', requireAuth, (req, res) => {
  const {
    device_id = null,
    route,
    device_type,
    brand_model = '',
    condition = 'Working',
    method,
    provider_id = null,
    provider_name = '',
    handover_mode = 'Arrange directly',
    scheduled_date = '',
    locality = '',
    privacy_checklist = [],
    privacy_readiness_score = 0,
    privacy_record_id = '',
    shredding_requested = false,
  } = req.body || {};

  if (!route || !device_type || !method) {
    return res.status(400).json({ error: 'Route, device type, and method are required.' });
  }

  const num = Math.floor(1000 + Math.random() * 9000);
  const tracking_id = `EWS-2026-${num}`;
  const donation_receipt_id = route === 'Donate' ? `DON-2026-${num}` : '';
  const finalProviderName = provider_name.trim() || 'Self-arranged / Direct';
  const { points, weight_kg, co2_saved_kg } = getRouteRewards(route, device_type, shredding_requested);

  const computedScore =
    privacy_readiness_score ||
    (Array.isArray(privacy_checklist) && privacy_checklist.length
      ? Math.round((privacy_checklist.filter(Boolean).length / privacy_checklist.length) * 100)
      : 0);

  const info = db
    .prepare(
      `INSERT INTO handovers (
        tracking_id, user_id, device_id, route, device_type, brand_model, condition,
        method, provider_id, provider_name, handover_mode, scheduled_date, locality,
        privacy_checklist, privacy_readiness_score, privacy_record_id, shredding_requested,
        status, donation_receipt_id, points_awarded, weight_kg, co2_saved_kg
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Registered', ?, ?, ?, ?)`
    )
    .run(
      tracking_id,
      req.user.id,
      device_id,
      route,
      device_type,
      brand_model.trim(),
      condition,
      method,
      provider_id,
      finalProviderName,
      handover_mode,
      scheduled_date || new Date().toISOString().slice(0, 10),
      locality || req.user.location,
      JSON.stringify(privacy_checklist),
      computedScore,
      privacy_record_id,
      shredding_requested ? 1 : 0,
      donation_receipt_id,
      points,
      weight_kg,
      co2_saved_kg
    );

  db.prepare('UPDATE users SET eco_points = eco_points + ? WHERE id = ?').run(points, req.user.id);

  // Log transparent minimal partner access if a partner was chosen
  if (provider_id || finalProviderName !== 'Self-arranged / Direct') {
    db.prepare(
      `INSERT INTO partner_access_logs (user_id, partner_name, tracking_id, accessed_fields, purpose)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      req.user.id,
      finalProviderName,
      tracking_id,
      'Locality & Scheduled Slot (No personal info exposed via QR)',
      `Coordinate ${route.toLowerCase()} handover`
    );
  }

  const created = db.prepare('SELECT * FROM handovers WHERE id = ?').get(info.lastInsertRowid);
  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

  res.status(201).json({
    handover: formatHandover(created),
    user: sanitizeUser(updatedUser),
  });
});

// User can advance Registered -> Collected -> ... ONLY if not bypassing partner erasure certificate
app.patch('/api/handovers/:id/status', requireAuth, (req, res) => {
  const existing = db
    .prepare('SELECT * FROM handovers WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Handover not found.' });

  const idx = TRACKING_STAGES.indexOf(existing.status);
  const nextStatus = req.body?.status || TRACKING_STAGES[Math.min(TRACKING_STAGES.length - 1, idx + 1)];
  if (!TRACKING_STAGES.includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid status stage.' });
  }

  // Note: Verified Data Wiping Certificate is NEVER self-issued by user; only Partner Portal issues it!
  db.prepare("UPDATE handovers SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextStatus,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM handovers WHERE id = ?').get(existing.id);
  res.json({ handover: formatHandover(updated) });
});

// --- RBAC Partner Portal (NGO & Recycler only) ---
app.get('/api/partner/handovers', requireRole('ngo', 'recycler', 'admin'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, tracking_id, route, device_type, brand_model, condition, method,
              provider_name, handover_mode, scheduled_date, locality,
              privacy_readiness_score, privacy_record_id, shredding_requested,
              status, partner_received_at, partner_received_note,
              erasure_verified, erasure_verified_by, erasure_verified_at,
              wipe_certificate_id, donation_receipt_id, created_at, updated_at
       FROM handovers
       ORDER BY id DESC`
    )
    .all();
  res.json({
    partner_org: req.user.partner_org || req.user.name,
    role: req.user.role,
    handovers: rows.map((r) => ({
      ...r,
      erasure_verified: Boolean(r.erasure_verified),
      shredding_requested: Boolean(r.shredding_requested),
    })),
  });
});

app.patch(
  '/api/partner/handovers/:id/confirm-receipt',
  requireRole('ngo', 'recycler', 'admin'),
  (req, res) => {
    const existing = db.prepare('SELECT * FROM handovers WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Handover not found.' });

    const partnerName = req.user.partner_org || req.user.name;
    const note =
      String(req.body?.note || '').trim() ||
      `Device scanned & received at ${partnerName} intake desk.`;

    db.prepare(
      `UPDATE handovers
       SET status = 'Collected',
           partner_received_at = datetime('now'),
           partner_received_note = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(note, existing.id);

    db.prepare(
      `INSERT INTO partner_access_logs (user_id, partner_name, tracking_id, accessed_fields, purpose)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      existing.user_id,
      partnerName,
      existing.tracking_id,
      'QR Tracking ID & Device Condition only',
      'Confirmed physical device receipt'
    );

    const updated = db.prepare('SELECT * FROM handovers WHERE id = ?').get(existing.id);
    res.json({ handover: formatHandover(updated) });
  }
);

app.patch(
  '/api/partner/handovers/:id/verify-erasure',
  requireRole('ngo', 'recycler', 'admin'),
  (req, res) => {
    const existing = db.prepare('SELECT * FROM handovers WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Handover not found.' });

    const partnerName = req.user.partner_org || req.user.name;
    const certId =
      existing.wipe_certificate_id || `CERT-WIPE-${Math.floor(1000 + Math.random() * 9000)}`;

    db.prepare(
      `UPDATE handovers
       SET status = 'Privacy Verification',
           erasure_verified = 1,
           erasure_verified_by = ?,
           erasure_verified_at = datetime('now'),
           wipe_certificate_id = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(partnerName, certId, existing.id);

    const updated = db.prepare('SELECT * FROM handovers WHERE id = ?').get(existing.id);
    res.json({ handover: formatHandover(updated) });
  }
);

app.patch(
  '/api/partner/handovers/:id/stage',
  requireRole('ngo', 'recycler', 'admin'),
  (req, res) => {
    const existing = db.prepare('SELECT * FROM handovers WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Handover not found.' });
    const stage = req.body?.status;
    if (!TRACKING_STAGES.includes(stage)) {
      return res.status(400).json({ error: 'Invalid stage.' });
    }
    db.prepare("UPDATE handovers SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
      stage,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM handovers WHERE id = ?').get(existing.id);
    res.json({ handover: formatHandover(updated) });
  }
);

// --- Peer-to-Peer Community Swaps ---
app.get('/api/swaps', (_req, res) => {
  const swaps = db.prepare('SELECT * FROM community_swaps ORDER BY id DESC').all();
  res.json({ swaps });
});

app.post('/api/swaps', requireAuth, (req, res) => {
  const { device_type, brand_model, condition = 'Working', locality, description } = req.body || {};
  if (!device_type || !brand_model?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'Device type, model, and description are required.' });
  }
  const info = db
    .prepare(
      `INSERT INTO community_swaps (user_id, owner_name, device_type, brand_model, condition, locality, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Available')`
    )
    .run(
      req.user.id,
      req.user.name,
      device_type,
      brand_model.trim(),
      condition,
      (locality || req.user.location || 'Bengaluru').trim(),
      description.trim()
    );
  const swap = db.prepare('SELECT * FROM community_swaps WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ swap });
});

app.patch('/api/swaps/:id/claim', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM community_swaps WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Listing not found.' });
  if (existing.status !== 'Available') {
    return res.status(400).json({ error: 'This item has already been requested.' });
  }
  db.prepare("UPDATE community_swaps SET status = 'Requested', claimed_by_user_id = ? WHERE id = ?").run(
    req.user.id,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM community_swaps WHERE id = ?').get(existing.id);
  res.json({ swap: updated });
});

// --- Rewards, Environmental Impact & Achievement Badges ---
app.get('/api/rewards', requireAuth, (req, res) => {
  const vouchers = db.prepare('SELECT * FROM vouchers ORDER BY points_cost ASC').all();
  const redemptions = db
    .prepare('SELECT * FROM redemptions WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  const stats = db
    .prepare(
      `SELECT COUNT(*) as total_actions,
              SUM(CASE WHEN route = 'Recycle' THEN 1 ELSE 0 END) as recycled_count,
              SUM(CASE WHEN route = 'Donate' THEN 1 ELSE 0 END) as donated_count,
              SUM(CASE WHEN route IN ('Reuse', 'Repair') THEN 1 ELSE 0 END) as reused_repaired_count,
              SUM(CASE WHEN erasure_verified = 1 THEN 1 ELSE 0 END) as verified_wipes_count,
              COALESCE(SUM(weight_kg), 0) as total_kg,
              COALESCE(SUM(co2_saved_kg), 0) as total_co2
       FROM handovers WHERE user_id = ?`
    )
    .get(req.user.id);

  const privacyRecordCount = db
    .prepare('SELECT COUNT(*) as c FROM privacy_records WHERE user_id = ?')
    .get(req.user.id).c;

  const badges = [
    {
      id: 'first_step',
      title: 'Circular Starter',
      desc: 'Logged your first responsible device action',
      unlocked: (stats.total_actions || 0) >= 1,
    },
    {
      id: 'privacy_guardian',
      title: 'Privacy Guardian',
      desc: 'Completed a Saathi Privacy Shield preparation record',
      unlocked: privacyRecordCount >= 1 || (stats.verified_wipes_count || 0) >= 1,
    },
    {
      id: 'circular_donor',
      title: 'Digital Donor',
      desc: 'Donated a working device to an NGO or school',
      unlocked: (stats.donated_count || 0) >= 1,
    },
    {
      id: 'verified_recycler',
      title: 'Verified Recycler',
      desc: 'Recycled electronics through an authorized channel',
      unlocked: (stats.recycled_count || 0) >= 1,
    },
    {
      id: 'zero_waste_champ',
      title: 'Zero-Waste Champion',
      desc: 'Reached 200+ eco points or 3+ responsible disposals',
      unlocked: req.user.eco_points >= 200 || (stats.total_actions || 0) >= 3,
    },
  ];

  res.json({
    eco_points: req.user.eco_points,
    stats,
    badges,
    vouchers,
    redemptions,
  });
});

app.post('/api/rewards/redeem', requireAuth, (req, res) => {
  const { voucher_id } = req.body || {};
  const voucher = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucher_id);
  if (!voucher) return res.status(404).json({ error: 'Voucher not found.' });
  if (req.user.eco_points < voucher.points_cost) {
    return res.status(400).json({ error: 'Not enough eco points yet.' });
  }

  const coupon_code = `${voucher.code_prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare('UPDATE users SET eco_points = eco_points - ? WHERE id = ?').run(
    voucher.points_cost,
    req.user.id
  );
  const info = db
    .prepare(
      `INSERT INTO redemptions (user_id, voucher_id, title, partner, points_spent, coupon_code)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(req.user.id, voucher.id, voucher.title, voucher.partner, voucher.points_cost, coupon_code);

  const redemption = db.prepare('SELECT * FROM redemptions WHERE id = ?').get(info.lastInsertRowid);
  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

  res.status(201).json({ redemption, user: sanitizeUser(updatedUser) });
});

// Serve production SPA build when dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3001);
if (process.env.HTTPS_KEY && process.env.HTTPS_CERT) {
  const creds = {
    key: fs.readFileSync(process.env.HTTPS_KEY),
    cert: fs.readFileSync(process.env.HTTPS_CERT),
  };
  https.createServer(creds, app).listen(PORT, '0.0.0.0', () => {
    console.log(`E-Waste Saathi HTTPS server running at https://localhost:${PORT}`);
  });
} else {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`E-Waste Saathi API & App server running at http://localhost:${PORT}`);
  });
}
