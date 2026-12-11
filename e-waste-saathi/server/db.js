import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptField, decryptField, hashPassword, verifyPassword } from './crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.SAATHI_DB_PATH || path.join(__dirname, 'saathi.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export { hashPassword, verifyPassword, encryptField, decryptField };

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      partner_org TEXT DEFAULT '',
      location TEXT DEFAULT 'Bengaluru, Jayanagar',
      eco_points INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS providers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route TEXT NOT NULL,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      locality TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT DEFAULT '',
      hours TEXT DEFAULT '9:30 AM – 6:30 PM',
      verified INTEGER DEFAULT 1,
      verification_badge TEXT DEFAULT 'Verified Partner',
      accepted_devices TEXT DEFAULT 'All electronics',
      rating REAL DEFAULT 4.6,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      device_qr_id TEXT DEFAULT '',
      device_type TEXT NOT NULL,
      brand_model TEXT DEFAULT '',
      condition TEXT NOT NULL,
      age_years INTEGER DEFAULT 2,
      estimated_value_min INTEGER DEFAULT 0,
      estimated_value_max INTEGER DEFAULT 0,
      recommended_route TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS handovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      device_id INTEGER,
      route TEXT NOT NULL,
      device_type TEXT NOT NULL,
      brand_model TEXT DEFAULT '',
      condition TEXT NOT NULL,
      method TEXT NOT NULL,
      provider_id INTEGER,
      provider_name TEXT DEFAULT '',
      handover_mode TEXT NOT NULL,
      scheduled_date TEXT DEFAULT '',
      locality TEXT DEFAULT '',
      privacy_checklist TEXT DEFAULT '[]',
      privacy_readiness_score INTEGER DEFAULT 0,
      privacy_record_id TEXT DEFAULT '',
      shredding_requested INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Registered',
      partner_received_at TEXT DEFAULT '',
      partner_received_note TEXT DEFAULT '',
      erasure_verified INTEGER DEFAULT 0,
      erasure_verified_by TEXT DEFAULT '',
      erasure_verified_at TEXT DEFAULT '',
      wipe_certificate_id TEXT DEFAULT '',
      donation_receipt_id TEXT DEFAULT '',
      points_awarded INTEGER DEFAULT 0,
      weight_kg REAL DEFAULT 0.5,
      co2_saved_kg REAL DEFAULT 1.8,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS privacy_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      device_os TEXT NOT NULL,
      device_type TEXT NOT NULL,
      readiness_score INTEGER NOT NULL,
      checklist_json TEXT NOT NULL,
      pro_assist_requested INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_privacy_settings (
      user_id INTEGER PRIMARY KEY,
      location_permission INTEGER DEFAULT 1,
      camera_permission INTEGER DEFAULT 1,
      notifications_permission INTEGER DEFAULT 1,
      partner_sharing_consent INTEGER DEFAULT 1,
      analytics_consent INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS partner_access_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      partner_name TEXT NOT NULL,
      tracking_id TEXT DEFAULT '',
      accessed_fields TEXT NOT NULL,
      purpose TEXT NOT NULL,
      accessed_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS partner_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_swaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      device_type TEXT NOT NULL,
      brand_model TEXT NOT NULL,
      condition TEXT NOT NULL,
      locality TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT DEFAULT 'Available',
      claimed_by_user_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vouchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      partner TEXT NOT NULL,
      points_cost INTEGER NOT NULL,
      description TEXT NOT NULL,
      code_prefix TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      voucher_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      partner TEXT NOT NULL,
      points_spent INTEGER NOT NULL,
      coupon_code TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for existing saathi.db files
  ensureColumn('users', 'role', "TEXT DEFAULT 'user'");
  ensureColumn('users', 'partner_org', "TEXT DEFAULT ''");
  ensureColumn('providers', 'verification_badge', "TEXT DEFAULT 'Verified Partner'");
  ensureColumn('devices', 'device_qr_id', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'privacy_readiness_score', 'INTEGER DEFAULT 0');
  ensureColumn('handovers', 'privacy_record_id', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'partner_received_at', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'partner_received_note', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'erasure_verified', 'INTEGER DEFAULT 0');
  ensureColumn('handovers', 'erasure_verified_by', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'erasure_verified_at', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'wipe_certificate_id', "TEXT DEFAULT ''");
  ensureColumn('handovers', 'donation_receipt_id', "TEXT DEFAULT ''");

  // Upgrade legacy status names to new 5-stage QR tracking pipeline
  db.exec(`UPDATE handovers SET status = 'Registered' WHERE status = 'Scheduled'`);
  db.exec(`UPDATE handovers SET status = 'Privacy Verification' WHERE status = 'Data Verified'`);

  // Backfill empty device_qr_id on existing rows
  const missingQrDevices = db
    .prepare("SELECT id FROM devices WHERE device_qr_id IS NULL OR device_qr_id = ''")
    .all();
  for (const d of missingQrDevices) {
    db.prepare('UPDATE devices SET device_qr_id = ? WHERE id = ?').run(
      `DEV-2026-${1040 + Number(d.id)}`,
      d.id
    );
  }

  // Backfill demo handover metadata if upgraded from older DB schema
  db.prepare(
    `UPDATE handovers
     SET privacy_readiness_score = 100,
         privacy_record_id = CASE WHEN privacy_record_id = '' THEN 'PRV-2026-4821' ELSE privacy_record_id END,
         partner_received_at = CASE WHEN partner_received_at = '' THEN '2026-12-08 14:20:00' ELSE partner_received_at END,
         partner_received_note = CASE WHEN partner_received_note = '' THEN 'Received at RVCE Smart Box #01 and logged by recycler.' ELSE partner_received_note END,
         erasure_verified = 1,
         erasure_verified_by = CASE WHEN erasure_verified_by = '' THEN 'E-Parisaraa Authorized E-Waste Recycler' ELSE erasure_verified_by END,
         erasure_verified_at = CASE WHEN erasure_verified_at = '' THEN '2026-12-08 16:05:00' ELSE erasure_verified_at END,
         wipe_certificate_id = CASE WHEN wipe_certificate_id = '' THEN 'CERT-WIPE-4821' ELSE wipe_certificate_id END
     WHERE tracking_id = 'EWS-2026-4821'`
  ).run();

  db.prepare(
    `UPDATE handovers
     SET privacy_readiness_score = 100,
         privacy_record_id = CASE WHEN privacy_record_id = '' THEN 'PRV-2026-7319' ELSE privacy_record_id END,
         partner_received_at = CASE WHEN partner_received_at = '' THEN '2026-12-10 11:30:00' ELSE partner_received_at END,
         partner_received_note = CASE WHEN partner_received_note = '' THEN 'Received at e-Vidyaloka refurbishment intake desk.' ELSE partner_received_note END,
         erasure_verified = 1,
         erasure_verified_by = CASE WHEN erasure_verified_by = '' THEN 'e-Vidyaloka Digital Classrooms' ELSE erasure_verified_by END,
         erasure_verified_at = CASE WHEN erasure_verified_at = '' THEN '2026-12-10 13:15:00' ELSE erasure_verified_at END,
         wipe_certificate_id = CASE WHEN wipe_certificate_id = '' THEN 'CERT-WIPE-7319' ELSE wipe_certificate_id END,
         donation_receipt_id = CASE WHEN donation_receipt_id = '' THEN 'DON-2026-7319' ELSE donation_receipt_id END
     WHERE tracking_id = 'EWS-2026-7319'`
  ).run();
}

export function seedDatabase() {
  const providerCount = db.prepare('SELECT COUNT(*) as c FROM providers').get().c;
  if (providerCount === 0) {
    const insertProvider = db.prepare(`
      INSERT INTO providers (route, category, name, locality, city, address, phone, hours, verified, verification_badge, accepted_devices, rating, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const providers = [
      // Repair (verified + 1 unverified listing)
      ['Repair', 'repair_shop', 'Namma Gadget Care & Diagnostics', 'Jayanagar', 'Bengaluru', '4th Block, 11th Main Rd, Jayanagar', '+91 80 4123 7890', '10:00 AM – 8:00 PM', 1, 'Verified Repair Partner', 'Smartphone, Laptop, Tablet', 4.8, 'Component-level motherboard, battery, and screen repair with warranty.'],
      ['Repair', 'repair_shop', 'Mysore Road Tech Clinic', 'RVCE / Kengeri', 'Bengaluru', 'Near RV College Metro Station, Mysore Rd', '+91 80 2860 3312', '9:30 AM – 7:30 PM', 1, 'Verified Campus Partner', 'Laptop, Desktop / monitor, Charger / cables', 4.6, 'Student-friendly laptop diagnostics, hinge fixes, and SSD upgrades.'],
      ['Repair', 'pickup_service', 'FixIt Doorstep Technicians', 'Koramangala', 'Bengaluru', '80 Feet Rd, Koramangala 4th Block', '+91 80 4901 1122', '9:00 AM – 9:00 PM', 1, 'Verified Pickup Partner', 'Smartphone, Tablet, Television', 4.7, 'Doorstep inspection & insured pickup-and-return repair service.'],
      ['Repair', 'repair_shop', 'QuickFix Corner Mobile Booth', 'BTM Layout', 'Bengaluru', '16th Main, BTM 2nd Stage', '+91 98 4501 0099', '10:30 AM – 9:00 PM', 0, 'Unverified Community Listing', 'Smartphone, Charger / cables', 4.0, 'Local independent repair kiosk. Please verify parts and privacy before handover.'],

      // Donate
      ['Donate', 'ngo', 'e-Vidyaloka Digital Classrooms', 'Indiranagar', 'Bengaluru', '12th Main Rd, HAL 2nd Stage, Indiranagar', '+91 80 4092 8801', '10:00 AM – 6:00 PM', 1, 'NGO Darpan Verified', 'Laptop, Tablet, Desktop / monitor', 4.9, 'Refurbishes working laptops and tablets for rural government school students.'],
      ['Donate', 'ngo', 'Goonj Electronics & School Drive', 'Jayanagar', 'Bengaluru', '9th Block East End Main Rd, Jayanagar', '+91 80 2654 9910', '10:00 AM – 5:30 PM', 1, 'NGO Darpan Verified', 'Smartphone, Laptop, Charger / cables', 4.8, 'Matches donated working electronics with verified NGOs and community centres.'],
      ['Donate', 'ngo', 'RV Campus Maker & Learning Lab', 'RVCE / Kengeri', 'Bengaluru', 'RV College Campus, Mysore Road', '+91 80 6818 8100', '9:00 AM – 5:00 PM', 1, 'Verified Campus Lab', 'Desktop / monitor, Battery, Other electronics', 4.7, 'Recovers usable components from old devices for student engineering labs.'],

      // Recycle (verified + 1 unverified listing)
      ['Recycle', 'recycler', 'E-Parisaraa Authorized E-Waste Recycler', 'Peenya / Dobbaspet', 'Bengaluru', 'KIADB Industrial Area, Dobbaspet, Bengaluru', '+91 80 2372 2211', '9:00 AM – 6:00 PM', 1, 'CPCB & KSPCB Authorized', 'All electronics', 4.9, 'CPCB & KSPCB authorized recycler with certified data destruction & zero-landfill processing.'],
      ['Recycle', 'recycler', 'Saahas Zero Waste Collection Hub', 'Koramangala', 'Bengaluru', '2nd Block, Koramangala, Bengaluru', '+91 80 4168 9889', '9:30 AM – 6:00 PM', 1, 'KSPCB Authorized PRO', 'Smartphone, Laptop, Charger / cables, Battery', 4.8, 'Verified e-waste collection and transparent material recovery reporting.'],
      ['Recycle', 'van_pickup', 'Saathi Mobile E-Waste Collection Van', 'All Localities', 'Bengaluru', 'Scheduled Weekend Locality Route (Jayanagar · RVCE · Koramangala)', '+91 1800 202 3927', 'Sat & Sun · 8:00 AM – 1:00 PM', 1, 'Saathi Verified Fleet', 'All electronics', 4.9, 'Assisted doorstep pickup van with on-site QR tagging and optional storage shredding witness.'],
      ['Recycle', 'smart_bin', 'RVCE Smart E-Waste Collection Box #01', 'RVCE / Kengeri', 'Bengaluru', 'Main Block Quadrangle, RVCE Campus, Mysore Rd', '+91 80 6818 8100', 'Open 24×7', 1, 'Verified Smart Bin', 'Smartphone, Charger / cables, Battery', 4.8, 'QR-enabled campus smart drop-off box for phones, chargers, batteries, and small electronics.'],
      ['Recycle', 'smart_bin', 'Jayanagar 4th Block Reverse Vending Bin', 'Jayanagar', 'Bengaluru', 'BDA Complex Entrance, Jayanagar 4th Block', '+91 1800 202 3927', '7:00 AM – 10:00 PM', 1, 'Verified Smart Bin', 'Smartphone, Charger / cables, Battery', 4.7, 'Instant QR acknowledgement & bonus eco points for small household e-waste items.'],
      ['Recycle', 'recycler', 'Metro Scrap & Metal Aggregator', 'Yeshwanthpur', 'Bengaluru', 'APMC Yard Side Lane, Yeshwanthpur', '+91 99 0011 2233', '9:00 AM – 7:00 PM', 0, 'Unverified Scrap Dealer', 'Desktop / monitor, Television, Other electronics', 3.6, 'General scrap aggregator without displayed CPCB authorization. Use verified partners for data-bearing devices.'],
    ];

    for (const p of providers) {
      insertProvider.run(...p);
    }
  } else {
    // Ensure unverified listings exist even on migrated DBs
    const unverifiedCount = db.prepare('SELECT COUNT(*) as c FROM providers WHERE verified = 0').get().c;
    if (unverifiedCount === 0) {
      db.prepare(`
        INSERT INTO providers (route, category, name, locality, city, address, phone, hours, verified, verification_badge, accepted_devices, rating, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run('Repair', 'repair_shop', 'QuickFix Corner Mobile Booth', 'BTM Layout', 'Bengaluru', '16th Main, BTM 2nd Stage', '+91 98 4501 0099', '10:30 AM – 9:00 PM', 0, 'Unverified Community Listing', 'Smartphone, Charger / cables', 4.0, 'Local independent repair kiosk. Please verify parts and privacy before handover.');
      db.prepare(`
        INSERT INTO providers (route, category, name, locality, city, address, phone, hours, verified, verification_badge, accepted_devices, rating, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run('Recycle', 'recycler', 'Metro Scrap & Metal Aggregator', 'Yeshwanthpur', 'Bengaluru', 'APMC Yard Side Lane, Yeshwanthpur', '+91 99 0011 2233', '9:00 AM – 7:00 PM', 0, 'Unverified Scrap Dealer', 'Desktop / monitor, Television, Other electronics', 3.6, 'General scrap aggregator without displayed CPCB authorization. Use verified partners for data-bearing devices.');
    }
  }

  const voucherCount = db.prepare('SELECT COUNT(*) as c FROM vouchers').get().c;
  if (voucherCount === 0) {
    const insertVoucher = db.prepare(`
      INSERT INTO vouchers (title, partner, points_cost, description, code_prefix)
      VALUES (?, ?, ?, ?, ?)
    `);
    const vouchers = [
      ['₹100 Off Screen or Battery Repair', 'Namma Gadget Care', 100, 'Valid on diagnostic or battery replacement services.', 'SAATHI-REP'],
      ['Free Data-Wiping Certificate', 'E-Parisaraa Certified', 150, 'Includes witnessed physical shredding or NIST wipe certificate.', 'SAATHI-WIPE'],
      ['₹200 Eco Bookstore / Campus Cafe Voucher', 'Green Campus Partners', 200, 'Redeemable at participating eco-partner stores.', 'SAATHI-ECO'],
      ['Plant 2 Native Saplings in Bengaluru', 'SayTrees Initiative', 250, 'Sponsor urban tree planting in your locality.', 'SAATHI-TREE'],
    ];
    for (const v of vouchers) {
      insertVoucher.run(...v);
    }
  }

  // Seed default demo user + NGO partner + Recycler partner
  let demoUser = db.prepare('SELECT * FROM users WHERE email = ?').get('demo@ewastesaathi.in');
  if (!demoUser) {
    const demoPass = hashPassword('saathi123');
    const res = db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, partner_org, location, eco_points)
      VALUES (?, ?, ?, ?, 'user', '', ?, ?)
    `).run(
      'Aarav Sharma',
      'demo@ewastesaathi.in',
      encryptField('+91 98765 43210'),
      demoPass,
      'Bengaluru, Jayanagar',
      180
    );
    demoUser = db.prepare('SELECT * FROM users WHERE id = ?').get(res.lastInsertRowid);

    db.prepare(`
      INSERT INTO devices (user_id, device_qr_id, device_type, brand_model, condition, age_years, estimated_value_min, estimated_value_max, recommended_route, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(demoUser.id, 'DEV-2026-1042', 'Smartphone', 'Redmi Note 10', 'Partially working', 3, 1800, 3200, 'Repair', 'Cracked screen, battery works fine');

    db.prepare(`
      INSERT INTO devices (user_id, device_qr_id, device_type, brand_model, condition, age_years, estimated_value_min, estimated_value_max, recommended_route, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(demoUser.id, 'DEV-2026-2091', 'Laptop', 'Dell Inspiron 14', 'Working', 5, 6500, 9500, 'Donate', 'Great for student coding & online classes');

    db.prepare(`
      INSERT INTO handovers (
        tracking_id, user_id, route, device_type, brand_model, condition, method,
        provider_name, handover_mode, scheduled_date, locality, privacy_checklist,
        privacy_readiness_score, privacy_record_id, shredding_requested, status,
        partner_received_at, partner_received_note, erasure_verified, erasure_verified_by,
        erasure_verified_at, wipe_certificate_id, points_awarded, weight_kg, co2_saved_kg
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'EWS-2026-4821',
      demoUser.id,
      'Recycle',
      'Charger / cables',
      'Assorted USB-C & Micro-USB adapters (x4)',
      'Not working',
      'Smart Collection Box',
      'RVCE Smart E-Waste Collection Box #01',
      'Drop-off',
      '2026-12-08',
      'RVCE / Kengeri',
      JSON.stringify([true, true, true, true]),
      100,
      'PRV-2026-4821',
      0,
      'Completed',
      '2026-12-08 14:20:00',
      'Received at RVCE Smart Box #01 and logged by recycler.',
      1,
      'E-Parisaraa Authorized E-Waste Recycler',
      '2026-12-08 16:05:00',
      'CERT-WIPE-4821',
      80,
      0.4,
      1.6
    );

    db.prepare(`
      INSERT INTO handovers (
        tracking_id, user_id, route, device_type, brand_model, condition, method,
        provider_name, handover_mode, scheduled_date, locality, privacy_checklist,
        privacy_readiness_score, privacy_record_id, shredding_requested, status,
        partner_received_at, partner_received_note, erasure_verified, erasure_verified_by,
        erasure_verified_at, wipe_certificate_id, donation_receipt_id, points_awarded, weight_kg, co2_saved_kg
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'EWS-2026-7319',
      demoUser.id,
      'Donate',
      'Laptop',
      'HP Pavilion x360 (2019)',
      'Working',
      'NGO Donation',
      'e-Vidyaloka Digital Classrooms',
      'Pickup',
      '2026-12-12',
      'Bengaluru, Jayanagar',
      JSON.stringify([true, true, true, true]),
      100,
      'PRV-2026-7319',
      0,
      'Privacy Verification',
      '2026-12-10 11:30:00',
      'Received at e-Vidyaloka refurbishment intake desk.',
      1,
      'e-Vidyaloka Digital Classrooms',
      '2026-12-10 13:15:00',
      'CERT-WIPE-7319',
      'DON-2026-7319',
      100,
      1.9,
      8.5
    );

    db.prepare(`
      INSERT INTO community_swaps (user_id, owner_name, device_type, brand_model, condition, locality, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(demoUser.id, 'Sameeksha G B', 'Desktop / monitor', 'LG 22-inch IPS Monitor', 'Working', 'Jayanagar', 'Extra study monitor available for peer swap or student borrow.', 'Available');

    db.prepare(`
      INSERT INTO community_swaps (user_id, owner_name, device_type, brand_model, condition, locality, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(demoUser.id, 'Sanjana H V', 'Tablet', 'Samsung Galaxy Tab A7', 'Working', 'RVCE / Kengeri', 'Clean PDF reader tablet; looking to swap for a Raspberry Pi kit or donate.', 'Available');
  }

  // Ensure RBAC partner demo accounts exist
  const ngoAccount = db.prepare('SELECT id FROM users WHERE email = ?').get('ngo@evidyaloka.org');
  if (!ngoAccount) {
    db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, partner_org, location, eco_points)
      VALUES (?, ?, ?, ?, 'ngo', ?, ?, 0)
    `).run(
      'e-Vidyaloka Intake Officer',
      'ngo@evidyaloka.org',
      encryptField('+91 80 4092 8801'),
      hashPassword('partner123'),
      'e-Vidyaloka Digital Classrooms',
      'Indiranagar, Bengaluru'
    );
  }

  const recyclerAccount = db.prepare('SELECT id FROM users WHERE email = ?').get('recycler@eparisaraa.in');
  if (!recyclerAccount) {
    db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, partner_org, location, eco_points)
      VALUES (?, ?, ?, ?, 'recycler', ?, ?, 0)
    `).run(
      'E-Parisaraa Compliance Officer',
      'recycler@eparisaraa.in',
      encryptField('+91 80 2372 2211'),
      hashPassword('partner123'),
      'E-Parisaraa Authorized E-Waste Recycler',
      'Peenya / Dobbaspet, Bengaluru'
    );
  }

  // Seed user privacy settings, partner access logs, privacy record, and reviews if empty
  db.prepare(`
    INSERT OR IGNORE INTO user_privacy_settings (user_id, location_permission, camera_permission, notifications_permission, partner_sharing_consent, analytics_consent)
    VALUES (?, 1, 1, 1, 1, 1)
  `).run(demoUser.id);

  const logCount = db.prepare('SELECT COUNT(*) as c FROM partner_access_logs').get().c;
  if (logCount === 0) {
    db.prepare(`
      INSERT INTO partner_access_logs (user_id, partner_name, tracking_id, accessed_fields, purpose)
      VALUES (?, ?, ?, ?, ?)
    `).run(demoUser.id, 'e-Vidyaloka Digital Classrooms', 'EWS-2026-7319', 'Locality & Pickup Slot (No personal phone/email exposed via QR)', 'Verify NGO laptop donation pickup');

    db.prepare(`
      INSERT INTO partner_access_logs (user_id, partner_name, tracking_id, accessed_fields, purpose)
      VALUES (?, ?, ?, ?, ?)
    `).run(demoUser.id, 'E-Parisaraa Authorized E-Waste Recycler', 'EWS-2026-4821', 'Device Category & Tracking ID only', 'Confirm smart box drop-off & erasure verification');
  }

  const prvCount = db.prepare('SELECT COUNT(*) as c FROM privacy_records').get().c;
  if (prvCount === 0) {
    db.prepare(`
      INSERT INTO privacy_records (record_id, user_id, device_os, device_type, readiness_score, checklist_json, pro_assist_requested)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('PRV-2026-7319', demoUser.id, 'Laptop', 'Laptop', 100, JSON.stringify([true, true, true, true, true]), 0);
  }

  const revCount = db.prepare('SELECT COUNT(*) as c FROM partner_reviews').get().c;
  if (revCount === 0) {
    const p1 = db.prepare('SELECT id FROM providers WHERE name LIKE ?').get('%E-Parisaraa%');
    const p2 = db.prepare('SELECT id FROM providers WHERE name LIKE ?').get('%e-Vidyaloka%');
    if (p1) {
      db.prepare(`
        INSERT INTO partner_reviews (provider_id, user_id, user_name, rating, comment)
        VALUES (?, ?, ?, ?, ?)
      `).run(p1.id, demoUser.id, 'Aarav Sharma', 5, 'Transparent weighing and quick verified data erasure certificate.');
    }
    if (p2) {
      db.prepare(`
        INSERT INTO partner_reviews (provider_id, user_id, user_name, rating, comment)
        VALUES (?, ?, ?, ?, ?)
      `).run(p2.id, demoUser.id, 'Sameeksha G B', 5, 'Smooth pickup and got an official donation confirmation receipt for my old laptop.');
    }
  }
}
