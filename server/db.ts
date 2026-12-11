import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  getCurrentMonthIST,
  getCycleMonthsIST,
  getNextMonthIST,
  getPreviousMonthIST,
  getTodayDateIST,
} from './utils/dateIST.ts';

const DATA_DIR = path.resolve('data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'ration.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export {
  getCurrentMonthIST,
  getCycleMonthsIST,
  getNextMonthIST,
  getPreviousMonthIST,
  getTodayDateIST,
};

const TALUK_SEED_BY_DISTRICT_CODE: Record<string, Array<{ name: string; code: string }>> = {
  'KA-BLR': [
    { name: 'Yelahanka', code: 'TLK-BLR-YLK' },
    { name: 'Bengaluru South', code: 'TLK-BLR-STH' },
  ],
  'KA-MYS': [
    { name: 'Nanjangud', code: 'TLK-MYS-NJG' },
    { name: 'Hunsur', code: 'TLK-MYS-HNS' },
  ],
  'KA-DWD': [
    { name: 'Hubballi Urban', code: 'TLK-DWD-HBL' },
    { name: 'Kalghatgi', code: 'TLK-DWD-KLG' },
  ],
  'KA-DK': [
    { name: 'Bantwal', code: 'TLK-DK-BNT' },
    { name: 'Puttur', code: 'TLK-DK-PTR' },
  ],
  'KA-BGM': [
    { name: 'Gokak', code: 'TLK-BGM-GKK' },
    { name: 'Athani', code: 'TLK-BGM-ATH' },
  ],
  'KA-KLB': [
    { name: 'Aland', code: 'TLK-KLB-ALD' },
    { name: 'Sedam', code: 'TLK-KLB-SDM' },
  ],
};

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS districts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      region TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS taluks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(district_id, name)
    );

    CREATE TABLE IF NOT EXISTS villages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
      taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT,
      name TEXT NOT NULL,
      pincode TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(district_id, name)
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
      taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT,
      village_id INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
      address TEXT NOT NULL,
      max_daily_tokens INTEGER NOT NULL DEFAULT 60,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK(role IN ('admin', 'shop_owner', 'customer')),
      password_hash TEXT,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS beneficiaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      ration_card_no TEXT NOT NULL UNIQUE,
      card_type TEXT NOT NULL CHECK(card_type IN ('AAY', 'BPL', 'APL')),
      family_members INTEGER NOT NULL DEFAULT 4,
      district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE RESTRICT,
      taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT,
      village_id INTEGER NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE RESTRICT,
      monthly_rice_kg REAL NOT NULL DEFAULT 15,
      monthly_wheat_kg REAL NOT NULL DEFAULT 5,
      monthly_jowar_kg REAL NOT NULL DEFAULT 5,
      monthly_ragi_kg REAL NOT NULL DEFAULT 5,
      monthly_sugar_kg REAL NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shop_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      allocated_rice_kg REAL NOT NULL DEFAULT 0,
      allocated_wheat_kg REAL NOT NULL DEFAULT 0,
      allocated_jowar_kg REAL NOT NULL DEFAULT 0,
      allocated_ragi_kg REAL NOT NULL DEFAULT 0,
      allocated_sugar_kg REAL NOT NULL DEFAULT 0,
      correction_rice_kg REAL NOT NULL DEFAULT 0,
      correction_wheat_kg REAL NOT NULL DEFAULT 0,
      correction_jowar_kg REAL NOT NULL DEFAULT 0,
      correction_ragi_kg REAL NOT NULL DEFAULT 0,
      correction_sugar_kg REAL NOT NULL DEFAULT 0,
      distributed_rice_kg REAL NOT NULL DEFAULT 0,
      distributed_wheat_kg REAL NOT NULL DEFAULT 0,
      distributed_jowar_kg REAL NOT NULL DEFAULT 0,
      distributed_ragi_kg REAL NOT NULL DEFAULT 0,
      distributed_sugar_kg REAL NOT NULL DEFAULT 0,
      submitted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      submitted_by_name TEXT NOT NULL DEFAULT 'State Supply Administrator',
      submitted_by_role TEXT NOT NULL DEFAULT 'admin',
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(shop_id, month_year)
    );

    CREATE TABLE IF NOT EXISTS shop_stock_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      rice_kg REAL NOT NULL DEFAULT 0,
      wheat_kg REAL NOT NULL DEFAULT 0,
      jowar_kg REAL NOT NULL DEFAULT 0,
      ragi_kg REAL NOT NULL DEFAULT 0,
      sugar_kg REAL NOT NULL DEFAULT 0,
      correction_rice_kg REAL NOT NULL DEFAULT 0,
      correction_wheat_kg REAL NOT NULL DEFAULT 0,
      correction_jowar_kg REAL NOT NULL DEFAULT 0,
      correction_ragi_kg REAL NOT NULL DEFAULT 0,
      correction_sugar_kg REAL NOT NULL DEFAULT 0,
      remarks TEXT NOT NULL DEFAULT '',
      submitted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      submitted_by_name TEXT NOT NULL,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(shop_id, month_year)
    );

    CREATE TABLE IF NOT EXISTS stock_correction_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL CHECK(target_type IN ('gov_allocation', 'shop_stock_entry')),
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      orig_rice_kg REAL NOT NULL DEFAULT 0,
      orig_wheat_kg REAL NOT NULL DEFAULT 0,
      orig_jowar_kg REAL NOT NULL DEFAULT 0,
      orig_ragi_kg REAL NOT NULL DEFAULT 0,
      orig_sugar_kg REAL NOT NULL DEFAULT 0,
      req_rice_kg REAL NOT NULL DEFAULT 0,
      req_wheat_kg REAL NOT NULL DEFAULT 0,
      req_jowar_kg REAL NOT NULL DEFAULT 0,
      req_ragi_kg REAL NOT NULL DEFAULT 0,
      req_sugar_kg REAL NOT NULL DEFAULT 0,
      reason TEXT NOT NULL,
      requested_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_by_name TEXT NOT NULL,
      requested_by_role TEXT NOT NULL,
      requested_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'Pending Authority Review' CHECK(status IN ('Pending Authority Review', 'Approved', 'Rejected')),
      reviewed_by_authority TEXT NOT NULL DEFAULT '',
      review_notes TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      distribution_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '09:00',
      end_time TEXT NOT NULL DEFAULT '13:00',
      announcement TEXT NOT NULL DEFAULT '',
      published_by_role TEXT NOT NULL DEFAULT 'admin',
      published_by_name TEXT NOT NULL DEFAULT 'State Supply Administrator',
      status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN ('Scheduled', 'Active', 'Completed')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS distribution_time_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      distribution_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      slot_label TEXT NOT NULL,
      max_tokens INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Full', 'Closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(shop_id, distribution_date, start_time, end_time)
    );

    CREATE TABLE IF NOT EXISTS token_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_code TEXT NOT NULL UNIQUE,
      token_number INTEGER NOT NULL,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      slot_id INTEGER NOT NULL REFERENCES distribution_time_slots(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      booking_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Booked' CHECK(status IN ('Booked', 'Waiting', 'Your Turn', 'Completed', 'Cancelled')),
      estimated_wait_mins INTEGER NOT NULL DEFAULT 0,
      cancelled_reason TEXT NOT NULL DEFAULT '',
      booked_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(slot_id, token_number)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_token_active_ben_month
      ON token_bookings(beneficiary_id, month_year)
      WHERE status != 'Cancelled';

    CREATE TABLE IF NOT EXISTS queue_status (
      shop_id INTEGER PRIMARY KEY REFERENCES shops(id) ON DELETE CASCADE,
      current_serving_token TEXT NOT NULL DEFAULT '',
      is_crowded INTEGER NOT NULL DEFAULT 0,
      crowd_message TEXT NOT NULL DEFAULT '',
      avg_service_mins INTEGER NOT NULL DEFAULT 6,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS official_distribution_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month_year TEXT NOT NULL,
      district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
      taluk_id INTEGER NOT NULL REFERENCES taluks(id) ON DELETE CASCADE,
      village_id INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      gov_source_ref TEXT NOT NULL,
      gov_source_name TEXT NOT NULL,
      version_number INTEGER NOT NULL DEFAULT 1,
      distribution_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      rice_kg REAL NOT NULL DEFAULT 0,
      wheat_kg REAL NOT NULL DEFAULT 0,
      jowar_kg REAL NOT NULL DEFAULT 0,
      ragi_kg REAL NOT NULL DEFAULT 0,
      sugar_kg REAL NOT NULL DEFAULT 0,
      announcement TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'Demonstration' CHECK(verification_status IN ('Verified', 'Demonstration')),
      retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(shop_id, month_year, version_number)
    );

    CREATE TABLE IF NOT EXISTS gov_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      triggered_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL DEFAULT 'System',
      source_name TEXT NOT NULL,
      endpoint_url TEXT NOT NULL DEFAULT '',
      gov_reference_id TEXT NOT NULL DEFAULT '',
      sync_status TEXT NOT NULL CHECK(sync_status IN ('Connected', 'Unavailable', 'Unauthorized', 'ValidationFailed')),
      records_processed INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      synced_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER REFERENCES shops(id) ON DELETE CASCADE,
      beneficiary_id INTEGER REFERENCES beneficiaries(id) ON DELETE CASCADE,
      recipient_role TEXT NOT NULL DEFAULT 'customer' CHECK(recipient_role IN ('admin', 'shop_owner', 'customer')),
      recipient_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      official_record_id INTEGER REFERENCES official_distribution_records(id) ON DELETE SET NULL,
      notif_type TEXT NOT NULL CHECK(notif_type IN ('schedule', 'queue', 'crowd', 'token', 'official_update', 'forward')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_shop_forwards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      official_record_id INTEGER NOT NULL REFERENCES official_distribution_records(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      gov_source_ref TEXT NOT NULL,
      forwarded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      forwarded_by_name TEXT NOT NULL,
      forwarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(official_record_id, shop_id)
    );

    CREATE TABLE IF NOT EXISTS shop_customer_forwards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_forward_id INTEGER NOT NULL REFERENCES admin_shop_forwards(id) ON DELETE RESTRICT,
      official_record_id INTEGER NOT NULL REFERENCES official_distribution_records(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      village_id INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      gov_source_ref TEXT NOT NULL,
      forwarded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      forwarded_by_name TEXT NOT NULL,
      recipient_count INTEGER NOT NULL DEFAULT 0,
      forwarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(admin_forward_id, shop_id)
    );

    CREATE TABLE IF NOT EXISTS customer_forward_deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_forward_id INTEGER NOT NULL REFERENCES shop_customer_forwards(id) ON DELETE CASCADE,
      official_record_id INTEGER NOT NULL REFERENCES official_distribution_records(id) ON DELETE RESTRICT,
      beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
      notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
      delivered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(official_record_id, beneficiary_id)
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jti TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('admin', 'shop_owner', 'customer')),
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT NOT NULL DEFAULT 'system',
      actor_name TEXT NOT NULL DEFAULT 'System',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS queue_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
      token_number INTEGER NOT NULL,
      queue_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Waiting' CHECK(status IN ('Waiting', 'Serving', 'Completed', 'Skipped')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(shop_id, queue_date, token_number)
    );

    CREATE TABLE IF NOT EXISTS distributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      rice_kg REAL NOT NULL DEFAULT 0,
      wheat_kg REAL NOT NULL DEFAULT 0,
      jowar_kg REAL NOT NULL DEFAULT 0,
      ragi_kg REAL NOT NULL DEFAULT 0,
      sugar_kg REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('Received', 'Not Received')),
      remarks TEXT NOT NULL DEFAULT '',
      distributed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      distributed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(beneficiary_id, month_year)
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      beneficiary_id INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      feedback_type TEXT NOT NULL DEFAULT 'Feedback' CHECK(feedback_type IN ('Feedback', 'Complaint')),
      rating INTEGER NOT NULL DEFAULT 5 CHECK(rating BETWEEN 1 AND 5),
      service_rating INTEGER NOT NULL DEFAULT 5 CHECK(service_rating BETWEEN 1 AND 5),
      queue_rating INTEGER NOT NULL DEFAULT 5 CHECK(queue_rating BETWEEN 1 AND 5),
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'In Review', 'Resolved')),
      admin_response TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS language_preferences (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      lang TEXT NOT NULL DEFAULT 'en' CHECK(lang IN ('en', 'kn', 'hi')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stock_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      month_year TEXT NOT NULL,
      action_type TEXT NOT NULL CHECK(action_type IN ('Allocated', 'Adjusted', 'Issued', 'Shop Verified', 'Correction Approved')),
      rice_delta_kg REAL NOT NULL DEFAULT 0,
      wheat_delta_kg REAL NOT NULL DEFAULT 0,
      jowar_delta_kg REAL NOT NULL DEFAULT 0,
      ragi_delta_kg REAL NOT NULL DEFAULT 0,
      sugar_delta_kg REAL NOT NULL DEFAULT 0,
      rice_balance_kg REAL NOT NULL DEFAULT 0,
      wheat_balance_kg REAL NOT NULL DEFAULT 0,
      jowar_balance_kg REAL NOT NULL DEFAULT 0,
      ragi_balance_kg REAL NOT NULL DEFAULT 0,
      sugar_balance_kg REAL NOT NULL DEFAULT 0,
      actor_name TEXT NOT NULL DEFAULT '',
      actor_role TEXT NOT NULL DEFAULT 'admin',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  runSafeMigrations();

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM districts').get() as { cnt: number };
  if (countRow.cnt === 0) {
    seedSampleData();
  } else {
    ensureTaluksAndHierarchyBackfill();
    ensureSeededShopEntriesAndHistory();
  }

  ensureOfficialDistributionRecordsAndSampleForward();
  createImmutabilityTriggers();
}

function runSafeMigrations(): void {
  const schedCols = db.prepare("PRAGMA table_info('schedules')").all() as Array<{ name: string }>;
  if (!schedCols.some((c) => c.name === 'start_time')) {
    db.exec(`
      ALTER TABLE schedules ADD COLUMN start_time TEXT NOT NULL DEFAULT '09:00';
      ALTER TABLE schedules ADD COLUMN end_time TEXT NOT NULL DEFAULT '13:00';
      ALTER TABLE schedules ADD COLUMN announcement TEXT NOT NULL DEFAULT '';
      ALTER TABLE schedules ADD COLUMN published_by_role TEXT NOT NULL DEFAULT 'admin';
      ALTER TABLE schedules ADD COLUMN published_by_name TEXT NOT NULL DEFAULT 'State Supply Administrator';
    `);
  }

  const fbCols = db.prepare("PRAGMA table_info('feedback')").all() as Array<{ name: string }>;
  if (!fbCols.some((c) => c.name === 'rating')) {
    db.exec('ALTER TABLE feedback ADD COLUMN rating INTEGER NOT NULL DEFAULT 5;');
  }
  if (!fbCols.some((c) => c.name === 'feedback_type')) {
    db.exec("ALTER TABLE feedback ADD COLUMN feedback_type TEXT NOT NULL DEFAULT 'Feedback';");
  }
  if (!fbCols.some((c) => c.name === 'service_rating')) {
    db.exec('ALTER TABLE feedback ADD COLUMN service_rating INTEGER NOT NULL DEFAULT 5;');
  }
  if (!fbCols.some((c) => c.name === 'queue_rating')) {
    db.exec('ALTER TABLE feedback ADD COLUMN queue_rating INTEGER NOT NULL DEFAULT 5;');
  }

  const villageCols = db.prepare("PRAGMA table_info('villages')").all() as Array<{ name: string }>;
  if (!villageCols.some((c) => c.name === 'taluk_id')) {
    db.exec('ALTER TABLE villages ADD COLUMN taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT;');
  }

  const shopCols = db.prepare("PRAGMA table_info('shops')").all() as Array<{ name: string }>;
  if (!shopCols.some((c) => c.name === 'taluk_id')) {
    db.exec('ALTER TABLE shops ADD COLUMN taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT;');
  }
  if (!shopCols.some((c) => c.name === 'status')) {
    db.exec("ALTER TABLE shops ADD COLUMN status TEXT NOT NULL DEFAULT 'active';");
  }

  const userCols = db.prepare("PRAGMA table_info('users')").all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'status')) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active';");
  }

  const benCols = db.prepare("PRAGMA table_info('beneficiaries')").all() as Array<{ name: string }>;
  if (!benCols.some((c) => c.name === 'monthly_ragi_kg')) {
    db.exec('ALTER TABLE beneficiaries ADD COLUMN monthly_ragi_kg REAL NOT NULL DEFAULT 5;');
    db.exec("UPDATE beneficiaries SET monthly_ragi_kg = CASE card_type WHEN 'AAY' THEN 10 WHEN 'BPL' THEN 5 ELSE 0 END;");
  }
  if (!benCols.some((c) => c.name === 'monthly_sugar_kg')) {
    db.exec('ALTER TABLE beneficiaries ADD COLUMN monthly_sugar_kg REAL NOT NULL DEFAULT 1;');
    db.exec("UPDATE beneficiaries SET monthly_sugar_kg = CASE card_type WHEN 'AAY' THEN 2 ELSE 1 END;");
  }
  if (!benCols.some((c) => c.name === 'taluk_id')) {
    db.exec('ALTER TABLE beneficiaries ADD COLUMN taluk_id INTEGER REFERENCES taluks(id) ON DELETE RESTRICT;');
  }

  const stockCols = db.prepare("PRAGMA table_info('shop_stock')").all() as Array<{ name: string }>;
  if (!stockCols.some((c) => c.name === 'allocated_ragi_kg')) {
    db.exec(`
      ALTER TABLE shop_stock ADD COLUMN allocated_ragi_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN allocated_sugar_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN correction_rice_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN correction_wheat_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN correction_jowar_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN correction_ragi_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN correction_sugar_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN distributed_ragi_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN distributed_sugar_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE shop_stock ADD COLUMN submitted_by_user_id INTEGER;
      ALTER TABLE shop_stock ADD COLUMN submitted_by_name TEXT NOT NULL DEFAULT 'State Supply Administrator';
      ALTER TABLE shop_stock ADD COLUMN submitted_by_role TEXT NOT NULL DEFAULT 'admin';
      ALTER TABLE shop_stock ADD COLUMN submitted_at TEXT NOT NULL DEFAULT (datetime('now'));
      UPDATE shop_stock
      SET allocated_ragi_kg = ROUND(allocated_jowar_kg * 0.75, 0),
          allocated_sugar_kg = ROUND(allocated_wheat_kg * 0.15, 0),
          distributed_ragi_kg = ROUND(distributed_jowar_kg * 0.8, 0),
          distributed_sugar_kg = ROUND(distributed_wheat_kg * 0.15, 0);
    `);
  }

  const distCols = db.prepare("PRAGMA table_info('distributions')").all() as Array<{ name: string }>;
  if (!distCols.some((c) => c.name === 'ragi_kg')) {
    db.exec(`
      ALTER TABLE distributions ADD COLUMN ragi_kg REAL NOT NULL DEFAULT 0;
      ALTER TABLE distributions ADD COLUMN sugar_kg REAL NOT NULL DEFAULT 0;
      UPDATE distributions
      SET ragi_kg = CASE WHEN status = 'Received' THEN 5 ELSE 0 END,
          sugar_kg = CASE WHEN status = 'Received' THEN 1 ELSE 0 END;
    `);
  }

  const notifSchemaRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notifications'")
    .get() as { sql: string } | undefined;

  if (notifSchemaRow && (!notifSchemaRow.sql.includes('official_update') || !notifSchemaRow.sql.includes('recipient_role'))) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      db.exec(`
        CREATE TABLE notifications_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          shop_id INTEGER REFERENCES shops(id) ON DELETE CASCADE,
          beneficiary_id INTEGER REFERENCES beneficiaries(id) ON DELETE CASCADE,
          recipient_role TEXT NOT NULL DEFAULT 'customer' CHECK(recipient_role IN ('admin', 'shop_owner', 'customer')),
          recipient_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          official_record_id INTEGER REFERENCES official_distribution_records(id) ON DELETE SET NULL,
          notif_type TEXT NOT NULL CHECK(notif_type IN ('schedule', 'queue', 'crowd', 'token', 'official_update', 'forward')),
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO notifications_new (id, shop_id, beneficiary_id, recipient_role, notif_type, title, message, is_read, created_at)
        SELECT id, shop_id, beneficiary_id, 'customer', notif_type, title, message, is_read, created_at
        FROM notifications;
        DROP TABLE notifications;
        ALTER TABLE notifications_new RENAME TO notifications;
      `);
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const histSchemaRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'stock_history'")
    .get() as { sql: string } | undefined;

  if (histSchemaRow && !histSchemaRow.sql.includes('Correction Approved')) {
    db.exec(`
      DROP TRIGGER IF EXISTS trg_stock_history_no_update;
      DROP TRIGGER IF EXISTS trg_stock_history_no_delete;
      CREATE TABLE stock_history_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        month_year TEXT NOT NULL,
        action_type TEXT NOT NULL CHECK(action_type IN ('Allocated', 'Adjusted', 'Issued', 'Shop Verified', 'Correction Approved')),
        rice_delta_kg REAL NOT NULL DEFAULT 0,
        wheat_delta_kg REAL NOT NULL DEFAULT 0,
        jowar_delta_kg REAL NOT NULL DEFAULT 0,
        ragi_delta_kg REAL NOT NULL DEFAULT 0,
        sugar_delta_kg REAL NOT NULL DEFAULT 0,
        rice_balance_kg REAL NOT NULL DEFAULT 0,
        wheat_balance_kg REAL NOT NULL DEFAULT 0,
        jowar_balance_kg REAL NOT NULL DEFAULT 0,
        ragi_balance_kg REAL NOT NULL DEFAULT 0,
        sugar_balance_kg REAL NOT NULL DEFAULT 0,
        actor_name TEXT NOT NULL DEFAULT '',
        actor_role TEXT NOT NULL DEFAULT 'admin',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO stock_history_new (id, shop_id, month_year, action_type, rice_delta_kg, wheat_delta_kg, jowar_delta_kg, rice_balance_kg, wheat_balance_kg, jowar_balance_kg, actor_name, notes, created_at)
      SELECT id, shop_id, month_year, action_type, rice_delta_kg, wheat_delta_kg, jowar_delta_kg, rice_balance_kg, wheat_balance_kg, jowar_balance_kg, actor_name, notes, created_at
      FROM stock_history;
      DROP TABLE stock_history;
      ALTER TABLE stock_history_new RENAME TO stock_history;
    `);
  } else {
    const histCols = db.prepare("PRAGMA table_info('stock_history')").all() as Array<{ name: string }>;
    if (!histCols.some((c) => c.name === 'ragi_delta_kg')) {
      db.exec(`
        ALTER TABLE stock_history ADD COLUMN ragi_delta_kg REAL NOT NULL DEFAULT 0;
        ALTER TABLE stock_history ADD COLUMN sugar_delta_kg REAL NOT NULL DEFAULT 0;
        ALTER TABLE stock_history ADD COLUMN ragi_balance_kg REAL NOT NULL DEFAULT 0;
        ALTER TABLE stock_history ADD COLUMN sugar_balance_kg REAL NOT NULL DEFAULT 0;
        ALTER TABLE stock_history ADD COLUMN actor_role TEXT NOT NULL DEFAULT 'admin';
      `);
    }
  }

  try {
    db.exec("UPDATE distribution_time_slots SET max_tokens = 50 WHERE max_tokens < 50 AND status != 'Closed';");
    db.exec("UPDATE distribution_time_slots SET status = 'Open' WHERE status = 'Full';");
  } catch {
    // Ignore if table not yet initialized
  }
}

function ensureTaluksAndHierarchyBackfill(): void {
  const districts = db.prepare('SELECT id, name, code FROM districts ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    code: string;
  }>;

  const insertTaluk = db.prepare('INSERT OR IGNORE INTO taluks (district_id, name, code) VALUES (?, ?, ?)');
  for (const d of districts) {
    const seeds = TALUK_SEED_BY_DISTRICT_CODE[d.code];
    if (seeds && seeds.length > 0) {
      for (const t of seeds) {
        insertTaluk.run(d.id, t.name, t.code);
      }
    } else {
      const existing = db.prepare('SELECT COUNT(*) AS cnt FROM taluks WHERE district_id = ?').get(d.id) as { cnt: number };
      if (existing.cnt === 0) {
        insertTaluk.run(d.id, `${d.name} Taluk`, `TLK-${d.code.replace(/[^A-Z0-9]/gi, '').slice(0, 6)}-01`);
      }
    }
  }

  const villagesWithoutTaluk = db
    .prepare('SELECT id, district_id, name FROM villages WHERE taluk_id IS NULL ORDER BY id ASC')
    .all() as Array<{ id: number; district_id: number; name: string }>;

  if (villagesWithoutTaluk.length > 0) {
    const allTaluks = db.prepare('SELECT id, district_id, name FROM taluks ORDER BY id ASC').all() as Array<{
      id: number;
      district_id: number;
      name: string;
    }>;
    const updVillage = db.prepare('UPDATE villages SET taluk_id = ? WHERE id = ?');

    for (const v of villagesWithoutTaluk) {
      const districtTaluks = allTaluks.filter((t) => t.district_id === v.district_id);
      if (districtTaluks.length === 0) continue;

      const lowerV = v.name.toLowerCase();
      let matched = districtTaluks.find((t) => {
        const firstWord = t.name.toLowerCase().split(' ')[0];
        return lowerV.includes(firstWord) || firstWord.includes(lowerV.split(' ')[0]);
      });

      if (!matched && districtTaluks.length > 1) {
        const siblings = db
          .prepare('SELECT id FROM villages WHERE district_id = ? ORDER BY id ASC')
          .all(v.district_id) as Array<{ id: number }>;
        const idx = siblings.findIndex((s) => s.id === v.id);
        matched = districtTaluks[idx % districtTaluks.length];
      }

      updVillage.run((matched || districtTaluks[0]).id, v.id);
    }
  }

  db.exec(`
    UPDATE shops
    SET taluk_id = (SELECT v.taluk_id FROM villages v WHERE v.id = shops.village_id)
    WHERE taluk_id IS NULL;

    UPDATE beneficiaries
    SET taluk_id = COALESCE(
      (SELECT s.taluk_id FROM shops s WHERE s.id = beneficiaries.shop_id),
      (SELECT v.taluk_id FROM villages v WHERE v.id = beneficiaries.village_id)
    )
    WHERE taluk_id IS NULL;
  `);
}

function createImmutabilityTriggers(): void {
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_official_records_no_update
    BEFORE UPDATE ON official_distribution_records
    BEGIN
      SELECT RAISE(ABORT, 'Official government distribution records are permanently immutable. Sync a new version from the official feed.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_official_records_no_delete
    BEFORE DELETE ON official_distribution_records
    BEGIN
      SELECT RAISE(ABORT, 'Official government distribution records cannot be deleted.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'Security audit logs are permanently immutable.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'Security audit logs cannot be deleted.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_shop_stock_no_delete
    BEFORE DELETE ON shop_stock
    BEGIN
      SELECT RAISE(ABORT, 'Submitted government stock records cannot be deleted.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_shop_stock_immutable_original
    BEFORE UPDATE ON shop_stock
    WHEN NEW.shop_id != OLD.shop_id
      OR NEW.month_year != OLD.month_year
      OR NEW.allocated_rice_kg != OLD.allocated_rice_kg
      OR NEW.allocated_wheat_kg != OLD.allocated_wheat_kg
      OR NEW.allocated_jowar_kg != OLD.allocated_jowar_kg
      OR NEW.allocated_ragi_kg != OLD.allocated_ragi_kg
      OR NEW.allocated_sugar_kg != OLD.allocated_sugar_kg
      OR IFNULL(NEW.submitted_by_user_id, -1) != IFNULL(OLD.submitted_by_user_id, -1)
      OR NEW.submitted_by_name != OLD.submitted_by_name
      OR NEW.submitted_at != OLD.submitted_at
    BEGIN
      SELECT RAISE(ABORT, 'Original submitted government stock quantities are permanently read-only.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_shop_stock_entries_no_delete
    BEFORE DELETE ON shop_stock_entries
    BEGIN
      SELECT RAISE(ABORT, 'Submitted shop stock records cannot be deleted.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_shop_stock_entries_immutable_original
    BEFORE UPDATE ON shop_stock_entries
    WHEN NEW.shop_id != OLD.shop_id
      OR NEW.month_year != OLD.month_year
      OR NEW.rice_kg != OLD.rice_kg
      OR NEW.wheat_kg != OLD.wheat_kg
      OR NEW.jowar_kg != OLD.jowar_kg
      OR NEW.ragi_kg != OLD.ragi_kg
      OR NEW.sugar_kg != OLD.sugar_kg
      OR IFNULL(NEW.submitted_by_user_id, -1) != IFNULL(OLD.submitted_by_user_id, -1)
      OR NEW.submitted_by_name != OLD.submitted_by_name
      OR NEW.submitted_at != OLD.submitted_at
    BEGIN
      SELECT RAISE(ABORT, 'Original submitted shop stock entries are permanently read-only.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_stock_history_no_update
    BEFORE UPDATE ON stock_history
    BEGIN
      SELECT RAISE(ABORT, 'Stock history audit log is permanently immutable.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_stock_history_no_delete
    BEFORE DELETE ON stock_history
    BEGIN
      SELECT RAISE(ABORT, 'Stock history audit log cannot be deleted.');
    END;
  `);
}

function ensureOfficialDistributionRecordsAndSampleForward(): void {
  const currentMonth = getCurrentMonthIST();

  // Ensure shops have demonstration stock + schedule rows if the calendar rolled into a new IST month
  const curMonthStockCnt = db
    .prepare('SELECT COUNT(*) AS cnt FROM shop_stock WHERE month_year = ?')
    .get(currentMonth) as { cnt: number };

  if (curMonthStockCnt.cnt === 0) {
    const latestMonthRow = db
      .prepare('SELECT month_year FROM shop_stock ORDER BY month_year DESC LIMIT 1')
      .get() as { month_year: string } | undefined;

    if (latestMonthRow) {
      const prevRows = db
        .prepare('SELECT * FROM shop_stock WHERE month_year = ? ORDER BY shop_id ASC')
        .all(latestMonthRow.month_year) as Array<{
        shop_id: number;
        allocated_rice_kg: number;
        allocated_wheat_kg: number;
        allocated_jowar_kg: number;
        allocated_ragi_kg: number;
        allocated_sugar_kg: number;
        submitted_by_user_id: number | null;
        submitted_by_name: string;
      }>;

      const insStock = db.prepare(
        `INSERT OR IGNORE INTO shop_stock
         (shop_id, month_year, allocated_rice_kg, allocated_wheat_kg, allocated_jowar_kg, allocated_ragi_kg, allocated_sugar_kg,
          distributed_rice_kg, distributed_wheat_kg, distributed_jowar_kg, distributed_ragi_kg, distributed_sugar_kg,
          submitted_by_user_id, submitted_by_name, submitted_by_role, submitted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, ?, ?, 'admin', datetime('now'))`
      );
      const insSched = db.prepare(
        `INSERT INTO schedules (shop_id, month_year, distribution_date, time_slot, start_time, end_time, announcement, published_by_role, published_by_name, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', 'Demonstration Cycle Baseline', 'Scheduled', ?)`
      );
      const insSlot = db.prepare(
        `INSERT OR IGNORE INTO distribution_time_slots (schedule_id, shop_id, month_year, distribution_date, start_time, end_time, slot_label, max_tokens, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 50, 'Open')`
      );

      for (const r of prevRows) {
        insStock.run(
          r.shop_id,
          currentMonth,
          r.allocated_rice_kg,
          r.allocated_wheat_kg,
          r.allocated_jowar_kg,
          r.allocated_ragi_kg,
          r.allocated_sugar_kg,
          r.submitted_by_user_id,
          r.submitted_by_name || 'Demonstration Baseline'
        );
        const distDate = `${currentMonth}-10`;
        const scRes = insSched.run(
          r.shop_id,
          currentMonth,
          distDate,
          '09:00 AM - 01:00 PM',
          '09:00',
          '13:00',
          `Demonstration baseline distribution cycle for ${currentMonth}. Official Karnataka Gov API sync required for verified state data.`,
          `Demonstration schedule for ${currentMonth}`
        );
        const scId = Number(scRes.lastInsertRowid);
        insSlot.run(scId, r.shop_id, currentMonth, distDate, '09:00', '11:00', '09:00 AM - 11:00 AM');
        insSlot.run(scId, r.shop_id, currentMonth, distDate, '11:00', '13:00', '11:00 AM - 01:00 PM');
      }
    }
  }

  // Backfill version 1 official_distribution_records (labelled Demonstration) for every shop_stock lacking one
  const missingOfficial = db
    .prepare(
      `SELECT st.shop_id, st.month_year,
              st.allocated_rice_kg + st.correction_rice_kg AS rice_kg,
              st.allocated_wheat_kg + st.correction_wheat_kg AS wheat_kg,
              st.allocated_jowar_kg + st.correction_jowar_kg AS jowar_kg,
              st.allocated_ragi_kg + st.correction_ragi_kg AS ragi_kg,
              st.allocated_sugar_kg + st.correction_sugar_kg AS sugar_kg,
              st.submitted_at,
              s.shop_code, s.district_id, s.taluk_id, s.village_id,
              (SELECT sc.distribution_date FROM schedules sc WHERE sc.shop_id = st.shop_id AND sc.month_year = st.month_year ORDER BY sc.id ASC LIMIT 1) AS distribution_date,
              (SELECT sc.start_time FROM schedules sc WHERE sc.shop_id = st.shop_id AND sc.month_year = st.month_year ORDER BY sc.id ASC LIMIT 1) AS start_time,
              (SELECT sc.end_time FROM schedules sc WHERE sc.shop_id = st.shop_id AND sc.month_year = st.month_year ORDER BY sc.id ASC LIMIT 1) AS end_time,
              (SELECT COALESCE(NULLIF(sc.announcement, ''), sc.notes) FROM schedules sc WHERE sc.shop_id = st.shop_id AND sc.month_year = st.month_year ORDER BY sc.id ASC LIMIT 1) AS announcement
       FROM shop_stock st
       JOIN shops s ON s.id = st.shop_id
       WHERE NOT EXISTS (
         SELECT 1 FROM official_distribution_records odr
         WHERE odr.shop_id = st.shop_id AND odr.month_year = st.month_year
       )
       ORDER BY st.month_year DESC, st.shop_id ASC`
    )
    .all() as Array<{
    shop_id: number;
    month_year: string;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    submitted_at: string;
    shop_code: string;
    district_id: number;
    taluk_id: number;
    village_id: number;
    distribution_date: string | null;
    start_time: string | null;
    end_time: string | null;
    announcement: string | null;
  }>;

  const insOfficial = db.prepare(
    `INSERT OR IGNORE INTO official_distribution_records
     (month_year, district_id, taluk_id, village_id, shop_id, gov_source_ref, gov_source_name,
      version_number, distribution_date, start_time, end_time,
      rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, announcement, verification_status, retrieved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Demonstration', ?)`
  );

  for (const row of missingOfficial) {
    insOfficial.run(
      row.month_year,
      row.district_id,
      row.taluk_id,
      row.village_id,
      row.shop_id,
      `DEMO-BASELINE-${row.shop_code}-${row.month_year}`,
      'Separately Labelled Demonstration Baseline (Official Gov API Unavailable)',
      row.distribution_date || `${row.month_year}-10`,
      row.start_time || '09:00',
      row.end_time || '13:00',
      row.rice_kg,
      row.wheat_kg,
      row.jowar_kg,
      row.ragi_kg,
      row.sugar_kg,
      row.announcement ||
        `Demonstration distribution window for ${row.shop_code} (${row.month_year}). Awaiting verified Karnataka Food & Civil Supplies feed.`,
      row.submitted_at || new Date().toISOString()
    );
  }

  // Seed one initial Admin -> Shop forward for Shop 1 (current IST month) if none exist yet, so Shop Owner dashboard has an active official dispatch out-of-the-box
  const fwdCount = db.prepare('SELECT COUNT(*) AS cnt FROM admin_shop_forwards').get() as { cnt: number };
  if (fwdCount.cnt === 0) {
    const firstRecord = db
      .prepare(
        `SELECT odr.*, s.shop_code, s.name AS shop_name
         FROM official_distribution_records odr
         JOIN shops s ON s.id = odr.shop_id
         WHERE odr.month_year = ?
         ORDER BY odr.shop_id ASC, odr.version_number DESC
         LIMIT 1`
      )
      .get(currentMonth) as
      | {
          id: number;
          version_number: number;
          shop_id: number;
          month_year: string;
          gov_source_ref: string;
          distribution_date: string;
          start_time: string;
          end_time: string;
          shop_code: string;
          shop_name: string;
        }
      | undefined;

    const adminUser = db
      .prepare("SELECT id, full_name FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1")
      .get() as { id: number; full_name: string } | undefined;

    if (firstRecord && adminUser) {
      db.prepare(
        `INSERT OR IGNORE INTO admin_shop_forwards
         (official_record_id, version_number, shop_id, month_year, gov_source_ref, forwarded_by_user_id, forwarded_by_name)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        firstRecord.id,
        firstRecord.version_number,
        firstRecord.shop_id,
        firstRecord.month_year,
        firstRecord.gov_source_ref,
        adminUser.id,
        adminUser.full_name
      );

      const shopOwner = db
        .prepare("SELECT id FROM users WHERE role = 'shop_owner' AND shop_id = ? ORDER BY id ASC LIMIT 1")
        .get(firstRecord.shop_id) as { id: number } | undefined;

      db.prepare(
        `INSERT INTO notifications
         (shop_id, beneficiary_id, recipient_role, recipient_user_id, official_record_id, notif_type, title, message)
         VALUES (?, NULL, 'shop_owner', ?, ?, 'forward', ?, ?)`
      ).run(
        firstRecord.shop_id,
        shopOwner?.id ?? null,
        firstRecord.id,
        `Official Allocation Dispatch (${firstRecord.shop_code} v${firstRecord.version_number})`,
        `Admin forwarded ${firstRecord.month_year} record (${firstRecord.gov_source_ref}) for ${firstRecord.distribution_date} (${firstRecord.start_time}–${firstRecord.end_time}). Review and forward to shop beneficiaries.`
      );
    }
  }
}

function ensureSeededShopEntriesAndHistory(): void {
  const currentMonth = getCurrentMonthIST();
  const entryCount = db.prepare('SELECT COUNT(*) AS cnt FROM shop_stock_entries').get() as { cnt: number };
  if (entryCount.cnt === 0) {
    const stocks = db
      .prepare(
        `SELECT st.shop_id, st.month_year, st.allocated_rice_kg, st.allocated_wheat_kg, st.allocated_jowar_kg,
                st.allocated_ragi_kg, st.allocated_sugar_kg,
                u.id AS owner_id, u.full_name AS owner_name, s.shop_code
         FROM shop_stock st
         JOIN shops s ON s.id = st.shop_id
         LEFT JOIN users u ON u.shop_id = st.shop_id AND u.role = 'shop_owner'
         WHERE st.month_year = ?
         ORDER BY st.shop_id ASC
         LIMIT 5`
      )
      .all(currentMonth) as Array<{
      shop_id: number;
      month_year: string;
      allocated_rice_kg: number;
      allocated_wheat_kg: number;
      allocated_jowar_kg: number;
      allocated_ragi_kg: number;
      allocated_sugar_kg: number;
      owner_id: number | null;
      owner_name: string | null;
      shop_code: string;
    }>;

    const insEntry = db.prepare(
      `INSERT OR IGNORE INTO shop_stock_entries
       (shop_id, month_year, rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, remarks, submitted_by_user_id, submitted_by_name, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    );

    for (const s of stocks) {
      insEntry.run(
        s.shop_id,
        s.month_year,
        s.allocated_rice_kg,
        s.allocated_wheat_kg,
        s.allocated_jowar_kg,
        s.allocated_ragi_kg,
        s.allocated_sugar_kg,
        `Physical depot verification matches ${s.shop_code} dispatch manifest.`,
        s.owner_id,
        s.owner_name || 'Shop Owner'
      );
    }
  }

  const corrCount = db.prepare('SELECT COUNT(*) AS cnt FROM stock_correction_requests').get() as { cnt: number };
  if (corrCount.cnt === 0) {
    const firstShop = db
      .prepare(
        `SELECT st.*, u.id AS admin_id, u.full_name AS admin_name
         FROM shop_stock st
         JOIN users u ON u.role = 'admin'
         WHERE st.month_year = ?
         ORDER BY st.shop_id ASC LIMIT 1`
      )
      .get(currentMonth) as
      | {
          shop_id: number;
          month_year: string;
          allocated_rice_kg: number;
          allocated_wheat_kg: number;
          allocated_jowar_kg: number;
          allocated_ragi_kg: number;
          allocated_sugar_kg: number;
          admin_id: number;
          admin_name: string;
        }
      | undefined;

    if (firstShop) {
      db.prepare(
        `INSERT INTO stock_correction_requests
         (target_type, shop_id, month_year, orig_rice_kg, orig_wheat_kg, orig_jowar_kg, orig_ragi_kg, orig_sugar_kg,
          req_rice_kg, req_wheat_kg, req_jowar_kg, req_ragi_kg, req_sugar_kg, reason, requested_by_user_id, requested_by_name, requested_by_role, status)
         VALUES ('gov_allocation', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', 'Pending Authority Review')`
      ).run(
        firstShop.shop_id,
        firstShop.month_year,
        firstShop.allocated_rice_kg,
        firstShop.allocated_wheat_kg,
        firstShop.allocated_jowar_kg,
        firstShop.allocated_ragi_kg,
        firstShop.allocated_sugar_kg,
        firstShop.allocated_rice_kg + 40,
        firstShop.allocated_wheat_kg,
        firstShop.allocated_jowar_kg + 20,
        firstShop.allocated_ragi_kg,
        firstShop.allocated_sugar_kg,
        'Supplementary allotment requested for newly enrolled AAY households in Yelahanka Ward.',
        firstShop.admin_id,
        firstShop.admin_name
      );
    }
  }

  const histCount = db.prepare('SELECT COUNT(*) AS cnt FROM stock_history').get() as { cnt: number };
  if (histCount.cnt === 0) {
    seedStockHistoryFromExisting();
  }

  ensureSeededSmartQueueData();
}

function ensureSeededSmartQueueData(): void {
  const currentMonth = getCurrentMonthIST();
  const slotCount = db.prepare('SELECT COUNT(*) AS cnt FROM distribution_time_slots').get() as { cnt: number };
  if (slotCount.cnt === 0) {
    const schedules = db
      .prepare('SELECT id, shop_id, month_year, distribution_date, time_slot FROM schedules ORDER BY id ASC')
      .all() as Array<{
      id: number;
      shop_id: number;
      month_year: string;
      distribution_date: string;
      time_slot: string;
    }>;

    const insSlot = db.prepare(
      `INSERT OR IGNORE INTO distribution_time_slots (schedule_id, shop_id, month_year, distribution_date, start_time, end_time, slot_label, max_tokens, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open')`
    );

    for (const sc of schedules) {
      insSlot.run(sc.id, sc.shop_id, sc.month_year, sc.distribution_date, '09:00', '11:00', '09:00 AM - 11:00 AM', 50);
      insSlot.run(sc.id, sc.shop_id, sc.month_year, sc.distribution_date, '11:00', '13:00', '11:00 AM - 01:00 PM', 50);
    }
  }

  const queueStatusCount = db.prepare('SELECT COUNT(*) AS cnt FROM queue_status').get() as { cnt: number };
  if (queueStatusCount.cnt === 0) {
    const shops = db.prepare('SELECT id FROM shops').all() as Array<{ id: number }>;
    const insQs = db.prepare(
      `INSERT OR IGNORE INTO queue_status (shop_id, current_serving_token, is_crowded, crowd_message, avg_service_mins)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const s of shops) {
      const crowded = s.id === 1 ? 1 : 0;
      const msg =
        s.id === 1
          ? 'Morning BPL counter is busy. Token holders for 11:00 AM - 01:00 PM are requested to arrive at their assigned slot.'
          : 'Counter operating smoothly within scheduled time windows.';
      insQs.run(s.id, s.id === 1 ? 'TKN-BLR-002' : '', crowded, msg, 6);
    }
  }

  const bookingCount = db.prepare('SELECT COUNT(*) AS cnt FROM token_bookings').get() as { cnt: number };
  if (bookingCount.cnt === 0) {
    const slots = db
      .prepare('SELECT id, shop_id, month_year, distribution_date FROM distribution_time_slots ORDER BY id ASC')
      .all() as Array<{ id: number; shop_id: number; month_year: string; distribution_date: string }>;
    const bens = db
      .prepare("SELECT id, shop_id FROM beneficiaries WHERE status = 'active' ORDER BY id ASC")
      .all() as Array<{ id: number; shop_id: number }>;

    const insBook = db.prepare(
      `INSERT OR IGNORE INTO token_bookings (token_code, token_number, shop_id, slot_id, beneficiary_id, month_year, booking_date, status, estimated_wait_mins)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const shopCounter = new Map<number, number>();
    for (const b of bens) {
      if (b.id === 1) continue;
      const slot = slots.find((sl) => sl.shop_id === b.shop_id);
      if (!slot) continue;
      const num = (shopCounter.get(slot.id) || 0) + 1;
      shopCounter.set(slot.id, num);
      const code = `TKN-S${b.shop_id}-${String(num).padStart(3, '0')}`;
      const status = b.id === 2 || b.id === 4 ? 'Completed' : b.id === 3 ? 'Your Turn' : 'Waiting';
      const waitMins = status === 'Completed' || status === 'Your Turn' ? 0 : (num - 1) * 6;
      insBook.run(code, num, b.shop_id, slot.id, b.id, slot.month_year, slot.distribution_date, status, waitMins);
    }
  }

  const notifCount = db.prepare('SELECT COUNT(*) AS cnt FROM notifications').get() as { cnt: number };
  if (notifCount.cnt === 0) {
    const shops = db.prepare('SELECT id, shop_code, name FROM shops').all() as Array<{
      id: number;
      shop_code: string;
      name: string;
    }>;
    const insNotif = db.prepare(
      `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
       VALUES (?, NULL, 'customer', ?, ?, ?)`
    );
    for (const s of shops) {
      insNotif.run(
        s.id,
        'schedule',
        `Monthly Ration Schedule (${s.shop_code})`,
        `Demonstration distribution slots for ${currentMonth} are listed at ${s.name}. Please book your online token before visiting.`
      );
      if (s.id === 1) {
        insNotif.run(
          s.id,
          'crowd',
          'Queue Crowd Advisory',
          'The ration shop counter is currently busy. Please follow your token timing and arrive 10 minutes before your slot.'
        );
      }
    }
  }
}

function seedStockHistoryFromExisting(): void {
  const rows = db
    .prepare(
      `SELECT st.shop_id, st.month_year, st.allocated_rice_kg, st.allocated_wheat_kg, st.allocated_jowar_kg,
              st.allocated_ragi_kg, st.allocated_sugar_kg,
              st.distributed_rice_kg, st.distributed_wheat_kg, st.distributed_jowar_kg,
              st.distributed_ragi_kg, st.distributed_sugar_kg,
              st.submitted_by_name
       FROM shop_stock st`
    )
    .all() as Array<{
    shop_id: number;
    month_year: string;
    allocated_rice_kg: number;
    allocated_wheat_kg: number;
    allocated_jowar_kg: number;
    allocated_ragi_kg: number;
    allocated_sugar_kg: number;
    distributed_rice_kg: number;
    distributed_wheat_kg: number;
    distributed_jowar_kg: number;
    distributed_ragi_kg: number;
    distributed_sugar_kg: number;
    submitted_by_name: string;
  }>;

  const insertHist = db.prepare(
    `INSERT INTO stock_history (shop_id, month_year, action_type, rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
                                rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg, actor_name, actor_role, notes)
     VALUES (?, ?, 'Allocated', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?)`
  );
  for (const r of rows) {
    insertHist.run(
      r.shop_id,
      r.month_year,
      r.allocated_rice_kg,
      r.allocated_wheat_kg,
      r.allocated_jowar_kg,
      r.allocated_ragi_kg,
      r.allocated_sugar_kg,
      r.allocated_rice_kg - r.distributed_rice_kg,
      r.allocated_wheat_kg - r.distributed_wheat_kg,
      r.allocated_jowar_kg - r.distributed_jowar_kg,
      r.allocated_ragi_kg - r.distributed_ragi_kg,
      r.allocated_sugar_kg - r.distributed_sugar_kg,
      r.submitted_by_name || 'State Supply Administrator',
      `Immutable initial monthly allocation baseline for ${r.month_year}`
    );
  }
}

function seedSampleData(): void {
  const currentMonth = getCurrentMonthIST();
  const previousMonth = getPreviousMonthIST();
  const todayDate = getTodayDateIST();

  db.exec('BEGIN TRANSACTION;');
  try {
    const insertDistrict = db.prepare('INSERT INTO districts (name, code, region) VALUES (?, ?, ?)');
    const d1 = Number(insertDistrict.run('Bengaluru Urban', 'KA-BLR', 'Bengaluru Division').lastInsertRowid);
    const d2 = Number(insertDistrict.run('Mysuru', 'KA-MYS', 'Mysuru Division').lastInsertRowid);
    const d3 = Number(insertDistrict.run('Dharwad', 'KA-DWD', 'Belagavi Division').lastInsertRowid);
    const d4 = Number(insertDistrict.run('Dakshina Kannada', 'KA-DK', 'Mysuru Division').lastInsertRowid);
    const d5 = Number(insertDistrict.run('Belagavi', 'KA-BGM', 'Belagavi Division').lastInsertRowid);
    const d6 = Number(insertDistrict.run('Kalaburagi', 'KA-KLB', 'Kalaburagi Division').lastInsertRowid);

    const insertTaluk = db.prepare('INSERT INTO taluks (district_id, name, code) VALUES (?, ?, ?)');
    const t1 = Number(insertTaluk.run(d1, 'Yelahanka', 'TLK-BLR-YLK').lastInsertRowid);
    const t2 = Number(insertTaluk.run(d1, 'Bengaluru South', 'TLK-BLR-STH').lastInsertRowid);
    const t3 = Number(insertTaluk.run(d2, 'Nanjangud', 'TLK-MYS-NJG').lastInsertRowid);
    const t4 = Number(insertTaluk.run(d2, 'Hunsur', 'TLK-MYS-HNS').lastInsertRowid);
    const t5 = Number(insertTaluk.run(d3, 'Hubballi Urban', 'TLK-DWD-HBL').lastInsertRowid);
    const t6 = Number(insertTaluk.run(d3, 'Kalghatgi', 'TLK-DWD-KLG').lastInsertRowid);
    const t7 = Number(insertTaluk.run(d4, 'Bantwal', 'TLK-DK-BNT').lastInsertRowid);
    const t8 = Number(insertTaluk.run(d4, 'Puttur', 'TLK-DK-PTR').lastInsertRowid);
    const t9 = Number(insertTaluk.run(d5, 'Gokak', 'TLK-BGM-GKK').lastInsertRowid);
    const t10 = Number(insertTaluk.run(d5, 'Athani', 'TLK-BGM-ATH').lastInsertRowid);
    const t11 = Number(insertTaluk.run(d6, 'Aland', 'TLK-KLB-ALD').lastInsertRowid);
    const t12 = Number(insertTaluk.run(d6, 'Sedam', 'TLK-KLB-SDM').lastInsertRowid);

    const insertVillage = db.prepare('INSERT INTO villages (district_id, taluk_id, name, pincode) VALUES (?, ?, ?, ?)');
    const v1 = Number(insertVillage.run(d1, t1, 'Yelahanka Ward', '560064').lastInsertRowid);
    insertVillage.run(d1, t2, 'Kengeri Hobli', '560060');
    const v3 = Number(insertVillage.run(d2, t3, 'Nanjangud Town', '571301').lastInsertRowid);
    insertVillage.run(d2, t4, 'Hunsur Rural', '571105');
    const v5 = Number(insertVillage.run(d3, t5, 'Hubballi East', '580020').lastInsertRowid);
    insertVillage.run(d3, t6, 'Kalghatgi', '581204');
    const v7 = Number(insertVillage.run(d4, t7, 'Bantwal', '574211').lastInsertRowid);
    insertVillage.run(d4, t8, 'Puttur', '574201');
    const v9 = Number(insertVillage.run(d5, t9, 'Gokak', '591307').lastInsertRowid);
    insertVillage.run(d5, t10, 'Athani', '591304');
    const v11 = Number(insertVillage.run(d6, t11, 'Aland', '585302').lastInsertRowid);
    insertVillage.run(d6, t12, 'Sedam', '585222');

    const insertShop = db.prepare(
      'INSERT INTO shops (shop_code, name, district_id, taluk_id, village_id, address, max_daily_tokens) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const s1 = Number(insertShop.run('FPS-BLR-101', 'Yelahanka Fair Price Depot 01', d1, t1, v1, '14th Cross, Old Town, Yelahanka', 80).lastInsertRowid);
    const s2 = Number(insertShop.run('FPS-MYS-204', 'Nanjangud Civic Ration Kendra', d2, t3, v3, 'Temple Road, Nanjangud', 65).lastInsertRowid);
    const s3 = Number(insertShop.run('FPS-DWD-302', 'Hubballi East Grain Center', d3, t5, v5, 'Station Road, Hubballi', 75).lastInsertRowid);
    const s4 = Number(insertShop.run('FPS-DK-401', 'Bantwal Fair Price Shop', d4, t7, v7, 'B.C. Road Market Complex, Bantwal', 60).lastInsertRowid);
    const s5 = Number(insertShop.run('FPS-BGM-502', 'Gokak Cooperative Ration Depot', d5, t9, v9, 'Subhash Circle, Gokak', 70).lastInsertRowid);
    const s6 = Number(insertShop.run('FPS-KLB-601', 'Aland Public Grain Point', d6, t11, v11, 'Main Bazaar Lane, Aland', 65).lastInsertRowid);

    const insertUser = db.prepare(
      'INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const a1 = Number(insertUser.run('admin@smartration.demo', 'State Supply Administrator', '080-22250100', 'admin', null, null).lastInsertRowid);

    const o1 = Number(insertUser.run('owner.blr@smartration.demo', 'Mahesh Shetty', '9845011201', 'shop_owner', null, s1).lastInsertRowid);
    const o2 = Number(insertUser.run('owner.mys@smartration.demo', 'Lakshmi Narayana', '9845011202', 'shop_owner', null, s2).lastInsertRowid);
    insertUser.run('owner.dwd@smartration.demo', 'Basavaraj Patil', '9845011203', 'shop_owner', null, s3);
    insertUser.run('owner.dk@smartration.demo', 'Prakash Hegde', '9845011204', 'shop_owner', null, s4);
    insertUser.run('owner.bgm@smartration.demo', 'Shivanand Kulkarni', '9845011205', 'shop_owner', null, s5);
    insertUser.run('owner.klb@smartration.demo', 'Mallikarjun Biradar', '9845011206', 'shop_owner', null, s6);

    const c1 = Number(insertUser.run('asha.blr@smartration.demo', 'Asha Krishnamurthy', '9900112201', 'customer', null, s1).lastInsertRowid);
    const c2 = Number(insertUser.run('ravi.blr@smartration.demo', 'Ravi Shankar', '9900112202', 'customer', null, s1).lastInsertRowid);
    const c3 = Number(insertUser.run('meena.blr@smartration.demo', 'Meena Kumari', '9900112203', 'customer', null, s1).lastInsertRowid);
    const c4 = Number(insertUser.run('suresh.mys@smartration.demo', 'Suresh Gowda', '9900112204', 'customer', null, s2).lastInsertRowid);
    const c5 = Number(insertUser.run('geetha.mys@smartration.demo', 'Geetha Devi', '9900112205', 'customer', null, s2).lastInsertRowid);
    const c6 = Number(insertUser.run('kavitha.dwd@smartration.demo', 'Kavitha Deshpande', '9900112206', 'customer', null, s3).lastInsertRowid);
    const c7 = Number(insertUser.run('anand.dk@smartration.demo', 'Anand Poojary', '9900112207', 'customer', null, s4).lastInsertRowid);
    const c8 = Number(insertUser.run('roopa.bgm@smartration.demo', 'Roopa Nadkarni', '9900112208', 'customer', null, s5).lastInsertRowid);
    const c9 = Number(insertUser.run('sharan.klb@smartration.demo', 'Sharanappa Gouda', '9900112209', 'customer', null, s6).lastInsertRowid);

    const insertBeneficiary = db.prepare(
      `INSERT INTO beneficiaries (user_id, ration_card_no, card_type, family_members, district_id, taluk_id, village_id, shop_id,
                                  monthly_rice_kg, monthly_wheat_kg, monthly_jowar_kg, monthly_ragi_kg, monthly_sugar_kg, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const b1 = Number(insertBeneficiary.run(c1, 'KA-BLR-BPL-4401', 'BPL', 4, d1, t1, v1, s1, 15, 5, 5, 5, 1, 'active').lastInsertRowid);
    const b2 = Number(insertBeneficiary.run(c2, 'KA-BLR-AAY-4402', 'AAY', 5, d1, t1, v1, s1, 20, 10, 5, 10, 2, 'active').lastInsertRowid);
    const b3 = Number(insertBeneficiary.run(c3, 'KA-BLR-APL-4403', 'APL', 3, d1, t1, v1, s1, 10, 5, 0, 0, 1, 'active').lastInsertRowid);
    const b4 = Number(insertBeneficiary.run(c4, 'KA-MYS-BPL-5501', 'BPL', 4, d2, t3, v3, s2, 15, 5, 5, 5, 1, 'active').lastInsertRowid);
    const b5 = Number(insertBeneficiary.run(c5, 'KA-MYS-AAY-5502', 'AAY', 6, d2, t3, v3, s2, 20, 10, 5, 10, 2, 'active').lastInsertRowid);
    const b6 = Number(insertBeneficiary.run(c6, 'KA-DWD-BPL-6601', 'BPL', 4, d3, t5, v5, s3, 15, 5, 8, 5, 1, 'active').lastInsertRowid);
    const b7 = Number(insertBeneficiary.run(c7, 'KA-DK-BPL-7701', 'BPL', 4, d4, t7, v7, s4, 18, 4, 2, 5, 1, 'active').lastInsertRowid);
    const b8 = Number(insertBeneficiary.run(c8, 'KA-BGM-AAY-8801', 'AAY', 5, d5, t9, v9, s5, 20, 10, 8, 8, 2, 'active').lastInsertRowid);
    const b9 = Number(insertBeneficiary.run(c9, 'KA-KLB-BPL-9901', 'BPL', 4, d6, t11, v11, s6, 12, 5, 10, 5, 1, 'active').lastInsertRowid);

    const insertStock = db.prepare(
      `INSERT INTO shop_stock (shop_id, month_year, allocated_rice_kg, allocated_wheat_kg, allocated_jowar_kg, allocated_ragi_kg, allocated_sugar_kg,
                               distributed_rice_kg, distributed_wheat_kg, distributed_jowar_kg, distributed_ragi_kg, distributed_sugar_kg,
                               submitted_by_user_id, submitted_by_name, submitted_by_role, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?)`
    );
    const curStart = `${currentMonth}-01 09:00:00`;
    const prevStart = `${previousMonth}-01 09:00:00`;

    insertStock.run(s1, currentMonth, 850, 320, 240, 180, 50, 20, 10, 5, 10, 2, a1, 'State Supply Administrator', curStart);
    insertStock.run(s2, currentMonth, 700, 260, 210, 160, 40, 15, 5, 5, 5, 1, a1, 'State Supply Administrator', curStart);
    insertStock.run(s3, currentMonth, 780, 290, 340, 200, 45, 0, 0, 0, 0, 0, a1, 'State Supply Administrator', curStart);
    insertStock.run(s4, currentMonth, 640, 220, 150, 120, 35, 0, 0, 0, 0, 0, a1, 'State Supply Administrator', curStart);
    insertStock.run(s5, currentMonth, 720, 280, 310, 190, 42, 0, 0, 0, 0, 0, a1, 'State Supply Administrator', curStart);
    insertStock.run(s6, currentMonth, 690, 250, 380, 210, 40, 0, 0, 0, 0, 0, a1, 'State Supply Administrator', curStart);

    insertStock.run(s1, previousMonth, 820, 300, 220, 160, 45, 785, 285, 205, 150, 42, a1, 'State Supply Administrator', prevStart);
    insertStock.run(s2, previousMonth, 680, 250, 200, 150, 38, 640, 235, 190, 140, 35, a1, 'State Supply Administrator', prevStart);
    insertStock.run(s3, previousMonth, 760, 280, 320, 190, 42, 720, 265, 300, 180, 40, a1, 'State Supply Administrator', prevStart);
    insertStock.run(s4, previousMonth, 620, 210, 140, 110, 32, 590, 200, 130, 100, 30, a1, 'State Supply Administrator', prevStart);
    insertStock.run(s5, previousMonth, 700, 260, 300, 180, 40, 665, 248, 285, 170, 38, a1, 'State Supply Administrator', prevStart);
    insertStock.run(s6, previousMonth, 670, 240, 360, 190, 38, 635, 228, 345, 175, 36, a1, 'State Supply Administrator', prevStart);

    const insertSchedule = db.prepare(
      `INSERT INTO schedules (shop_id, month_year, distribution_date, time_slot, start_time, end_time, announcement, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertSchedule.run(s1, currentMonth, todayDate, '09:00 AM - 01:00 PM', '09:00', '13:00', 'Priority token window for AAY and BPL cardholders.', 'Active', 'Priority token window for AAY and BPL cardholders');
    insertSchedule.run(s1, currentMonth, `${currentMonth}-12`, '02:00 PM - 06:00 PM', '14:00', '18:00', 'Afternoon slot for APL and remaining BPL beneficiaries.', 'Scheduled', 'Afternoon slot for APL and remaining BPL beneficiaries');
    insertSchedule.run(s2, currentMonth, todayDate, '09:30 AM - 01:30 PM', '09:30', '13:30', 'Morning distribution batch for Nanjangud Town.', 'Active', 'Morning distribution batch for Nanjangud Town');
    insertSchedule.run(s3, currentMonth, `${currentMonth}-10`, '09:00 AM - 02:00 PM', '09:00', '14:00', 'Hubballi East monthly grain allotment.', 'Scheduled', 'Hubballi East monthly grain allotment');
    insertSchedule.run(s4, currentMonth, `${currentMonth}-11`, '09:00 AM - 01:00 PM', '09:00', '13:00', 'Bantwal ward verification and ration disbursal.', 'Scheduled', 'Bantwal ward verification and ration disbursal');
    insertSchedule.run(s5, currentMonth, `${currentMonth}-10`, '10:00 AM - 03:00 PM', '10:00', '15:00', 'Gokak cooperative cycle.', 'Scheduled', 'Gokak cooperative cycle');
    insertSchedule.run(s6, currentMonth, `${currentMonth}-12`, '09:00 AM - 01:30 PM', '09:00', '13:30', 'Aland jowar & rice cycle.', 'Scheduled', 'Aland jowar & rice cycle');

    const insertDist = db.prepare(
      `INSERT INTO distributions (shop_id, beneficiary_id, month_year, rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, status, remarks, distributed_by, distributed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertDist.run(s1, b2, currentMonth, 20, 10, 5, 10, 2, 'Received', 'Verified at digital scale', o1, `${todayDate}T09:18:00`);
    insertDist.run(s2, b4, currentMonth, 15, 5, 5, 5, 1, 'Received', 'Collected on schedule', o2, `${todayDate}T09:42:00`);

    insertDist.run(s1, b1, previousMonth, 15, 5, 5, 5, 1, 'Received', 'Full monthly quota issued', o1, `${previousMonth}-11T10:15:00`);
    insertDist.run(s1, b2, previousMonth, 20, 10, 5, 10, 2, 'Received', 'Full monthly quota issued', o1, `${previousMonth}-11T10:40:00`);
    insertDist.run(s1, b3, previousMonth, 0, 0, 0, 0, 0, 'Not Received', 'Beneficiary did not visit during slot', o1, `${previousMonth}-28T17:00:00`);
    insertDist.run(s2, b4, previousMonth, 15, 5, 5, 5, 1, 'Received', 'Full quota collected', o2, `${previousMonth}-12T11:10:00`);
    insertDist.run(s2, b5, previousMonth, 20, 10, 5, 10, 2, 'Received', 'Full quota collected', o2, `${previousMonth}-12T11:35:00`);
    insertDist.run(s3, b6, previousMonth, 15, 5, 8, 5, 1, 'Received', 'Collected at Hubballi East', null, `${previousMonth}-13T10:05:00`);
    insertDist.run(s4, b7, previousMonth, 18, 4, 2, 5, 1, 'Received', 'Collected at Bantwal depot', null, `${previousMonth}-14T11:20:00`);
    insertDist.run(s5, b8, previousMonth, 20, 10, 8, 8, 2, 'Received', 'Collected at Gokak depot', null, `${previousMonth}-15T12:00:00`);
    insertDist.run(s6, b9, previousMonth, 12, 5, 10, 5, 1, 'Received', 'Collected at Aland depot', null, `${previousMonth}-15T14:15:00`);

    const insertQueue = db.prepare(
      `INSERT INTO queue_tokens (shop_id, beneficiary_id, token_number, queue_date, status)
       VALUES (?, ?, ?, ?, ?)`
    );
    insertQueue.run(s1, b2, 1, todayDate, 'Completed');
    insertQueue.run(s1, b1, 2, todayDate, 'Serving');
    insertQueue.run(s1, b3, 3, todayDate, 'Waiting');
    insertQueue.run(s2, b4, 1, todayDate, 'Completed');
    insertQueue.run(s2, b5, 2, todayDate, 'Waiting');

    const insertFeedback = db.prepare(
      `INSERT INTO feedback (beneficiary_id, shop_id, feedback_type, rating, category, subject, message, status, admin_response)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertFeedback.run(
      b1,
      s1,
      'Feedback',
      5,
      'Queue Management',
      'Morning queue token display is very helpful',
      'Digital token order reduced waiting time outside Yelahanka depot during the morning rush.',
      'Resolved',
      'Thank you for the feedback. Separate priority counter remains active from 9:00 AM.'
    );
    insertFeedback.run(
      b6,
      s3,
      'Complaint',
      4,
      'Stock Availability',
      'Requesting timely Jowar stock replenishment',
      'Many families in Hubballi East prefer Jowar. Please ensure full monthly stock arrives before the 10th.',
      'In Review',
      `District supply officer notified; 340 kg jowar allocation confirmed for ${currentMonth} cycle.`
    );
    insertFeedback.run(
      b9,
      s6,
      'Complaint',
      3,
      'Shop Timing',
      'Afternoon hours extension request',
      'Could the Aland depot stay open until 2:30 PM on distribution days for agricultural workers?',
      'Open',
      ''
    );

    seedStockHistoryFromExisting();
    ensureSeededShopEntriesAndHistory();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function getQuotaByCardType(cardType: string): {
  rice: number;
  wheat: number;
  jowar: number;
  ragi: number;
  sugar: number;
} {
  switch (cardType) {
    case 'AAY':
      return { rice: 20, wheat: 10, jowar: 5, ragi: 10, sugar: 2 };
    case 'BPL':
      return { rice: 15, wheat: 5, jowar: 5, ragi: 5, sugar: 1 };
    case 'APL':
    default:
      return { rice: 10, wheat: 5, jowar: 0, ragi: 0, sugar: 1 };
  }
}
