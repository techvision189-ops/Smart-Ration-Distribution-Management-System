import { Router } from 'express';
import {
  db,
  getCurrentMonthIST,
  getCycleMonthsIST,
  getQuotaByCardType,
} from '../db.ts';
import {
  hashPassword,
  requireAuth,
  requireRole,
  verifyPassword,
  verifyPlainSecretConstantTime,
} from '../auth.ts';
import {
  checkKarnatakaGovConnection,
  getGovConnectionStatusSync,
  getLatestOfficialRecords,
  syncOfficialGovernmentData,
} from '../services/karnatakaGovService.ts';
import { isValidMonthString } from '../utils/dateIST.ts';
import { logAudit, maskRationCardNo } from '../utils/securityHelpers.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

function getAvailableMonths(): string[] {
  const { cycleMonths } = getCycleMonthsIST();
  const dbMonths = db
    .prepare(
      `SELECT month_year FROM shop_stock
       UNION
       SELECT month_year FROM official_distribution_records`
    )
    .all() as Array<{ month_year: string }>;
  const set = new Set<string>([...cycleMonths, ...dbMonths.map((m) => m.month_year)]);
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

function getAuthorityStatus() {
  const envSet = Boolean(process.env.GOV_AUTHORITY_PASSCODE && process.env.GOV_AUTHORITY_PASSCODE.trim().length > 0);
  const stored = db
    .prepare("SELECT value FROM system_settings WHERE key = 'gov_authority_passcode_hash'")
    .get() as { value: string } | undefined;
  return {
    authorityConfigured: envSet || Boolean(stored?.value),
    envManaged: envSet,
  };
}

adminRouter.get('/dashboard', (req, res) => {
  const currentMonth = getCurrentMonthIST();
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : currentMonth;

  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM districts) AS districts,
        (SELECT COUNT(*) FROM taluks) AS taluks,
        (SELECT COUNT(*) FROM villages) AS villages,
        (SELECT COUNT(*) FROM shops) AS shops,
        (SELECT COUNT(*) FROM beneficiaries WHERE status = 'active') AS beneficiaries,
        (SELECT COUNT(*) FROM beneficiaries) AS ration_cards,
        (SELECT COUNT(*) FROM feedback WHERE status != 'Resolved') AS open_feedback,
        (SELECT ROUND(COALESCE(AVG(rating), 0), 1) FROM feedback) AS avg_rating,
        (SELECT COUNT(*) FROM stock_correction_requests WHERE status = 'Pending Authority Review') AS pending_corrections,
        (SELECT COUNT(*) FROM notifications WHERE is_read = 0) AS pending_notifications,
        (SELECT MAX(retrieved_at) FROM official_distribution_records) AS latest_official_update,
        (SELECT COUNT(*) FROM official_distribution_records odr
         WHERE odr.month_year = ?
           AND odr.version_number = (
             SELECT MAX(v.version_number)
             FROM official_distribution_records v
             WHERE v.shop_id = odr.shop_id AND v.month_year = odr.month_year
           )
           AND NOT EXISTS (
             SELECT 1 FROM admin_shop_forwards asf WHERE asf.official_record_id = odr.id
           )) AS unforwarded_official_records`
    )
    .get(month);

  const stockTotals = db
    .prepare(
      `SELECT
        COALESCE(SUM(allocated_rice_kg + correction_rice_kg), 0) AS allocated_rice,
        COALESCE(SUM(allocated_wheat_kg + correction_wheat_kg), 0) AS allocated_wheat,
        COALESCE(SUM(allocated_jowar_kg + correction_jowar_kg), 0) AS allocated_jowar,
        COALESCE(SUM(allocated_ragi_kg + correction_ragi_kg), 0) AS allocated_ragi,
        COALESCE(SUM(allocated_sugar_kg + correction_sugar_kg), 0) AS allocated_sugar,
        COALESCE(SUM(distributed_rice_kg), 0) AS distributed_rice,
        COALESCE(SUM(distributed_wheat_kg), 0) AS distributed_wheat,
        COALESCE(SUM(distributed_jowar_kg), 0) AS distributed_jowar,
        COALESCE(SUM(distributed_ragi_kg), 0) AS distributed_ragi,
        COALESCE(SUM(distributed_sugar_kg), 0) AS distributed_sugar
       FROM shop_stock
       WHERE month_year = ?`
    )
    .get(month);

  const districtUtilization = db
    .prepare(
      `SELECT d.id, d.name, d.code,
              COUNT(DISTINCT s.id) AS shop_count,
              COUNT(DISTINCT b.id) AS beneficiary_count,
              COALESCE(SUM(
                st.allocated_rice_kg + st.correction_rice_kg +
                st.allocated_wheat_kg + st.correction_wheat_kg +
                st.allocated_jowar_kg + st.correction_jowar_kg +
                st.allocated_ragi_kg + st.correction_ragi_kg +
                st.allocated_sugar_kg + st.correction_sugar_kg
              ), 0) AS total_allocated_kg,
              COALESCE(SUM(
                st.distributed_rice_kg + st.distributed_wheat_kg + st.distributed_jowar_kg +
                st.distributed_ragi_kg + st.distributed_sugar_kg
              ), 0) AS total_distributed_kg
       FROM districts d
       LEFT JOIN shops s ON s.district_id = d.id
       LEFT JOIN beneficiaries b ON b.district_id = d.id AND b.status = 'active'
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       GROUP BY d.id
       ORDER BY d.name ASC`
    )
    .all(month);

  const recentDistRows = db
    .prepare(
      `SELECT dist.id, dist.month_year, dist.rice_kg, dist.wheat_kg, dist.jowar_kg, dist.ragi_kg, dist.sugar_kg,
              dist.status, dist.distributed_at,
              u.full_name AS beneficiary_name, b.ration_card_no,
              s.shop_code, s.name AS shop_name
       FROM distributions dist
       JOIN beneficiaries b ON b.id = dist.beneficiary_id
       JOIN users u ON u.id = b.user_id
       JOIN shops s ON s.id = dist.shop_id
       ORDER BY dist.distributed_at DESC
       LIMIT 10`
    )
    .all() as Array<Record<string, unknown>>;

  const recentDistributions = recentDistRows.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  res.json({
    month,
    currentMonth,
    availableMonths: getAvailableMonths(),
    govConnection: getGovConnectionStatusSync(),
    counts,
    stockTotals,
    districtUtilization,
    recentDistributions,
  });
});

adminRouter.post('/gov-sync/check', async (_req, res) => {
  const govConnection = await checkKarnatakaGovConnection(true);
  res.json({ govConnection });
});

adminRouter.post('/gov-sync/sync', async (req, res) => {
  const result = await syncOfficialGovernmentData(req.authUser!.id, req.authUser!.full_name);
  const syncLogs = db.prepare('SELECT * FROM gov_sync_logs ORDER BY id DESC LIMIT 15').all();
  res.status(result.ok ? 200 : 200).json({
    ...result,
    syncLogs,
  });
});

adminRouter.get('/gov-sync/logs', (_req, res) => {
  const syncLogs = db.prepare('SELECT * FROM gov_sync_logs ORDER BY id DESC LIMIT 30').all();
  res.json({ syncLogs });
});

// --- OFFICIAL DISTRIBUTION RECORDS & FORWARDING (READ-ONLY / IMMUTABLE) ---
adminRouter.get('/official-records', (req, res) => {
  const districtId = req.query.districtId ? Number(req.query.districtId) : undefined;
  const talukId = req.query.talukId ? Number(req.query.talukId) : undefined;
  const villageId = req.query.villageId ? Number(req.query.villageId) : undefined;
  const shopId = req.query.shopId ? Number(req.query.shopId) : undefined;
  const monthRaw = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const month = monthRaw && monthRaw !== 'All' ? monthRaw : undefined;

  const records = getLatestOfficialRecords({ districtId, talukId, villageId, shopId, month });
  const syncLogs = db.prepare('SELECT * FROM gov_sync_logs ORDER BY id DESC LIMIT 15').all();

  res.json({
    govConnection: getGovConnectionStatusSync(),
    availableMonths: getAvailableMonths(),
    records,
    syncLogs,
  });
});

adminRouter.get('/official-records/:shopId/versions', (req, res) => {
  const shopId = Number(req.params.shopId);
  if (!Number.isInteger(shopId)) {
    res.status(400).json({ error: 'Valid shop ID is required.' });
    return;
  }
  const month = typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : null;

  const sql = `SELECT odr.*, s.shop_code, s.name AS shop_name, d.name AS district_name, t.name AS taluk_name, v.name AS village_name,
                      asf.forwarded_at AS admin_forwarded_at, asf.forwarded_by_name AS admin_forwarded_by
               FROM official_distribution_records odr
               JOIN shops s ON s.id = odr.shop_id
               JOIN districts d ON d.id = odr.district_id
               JOIN taluks t ON t.id = odr.taluk_id
               JOIN villages v ON v.id = odr.village_id
               LEFT JOIN admin_shop_forwards asf ON asf.official_record_id = odr.id
               WHERE odr.shop_id = ? ${month ? 'AND odr.month_year = ?' : ''}
               ORDER BY odr.month_year DESC, odr.version_number DESC`;

  const versions = month ? db.prepare(sql).all(shopId, month) : db.prepare(sql).all(shopId);
  res.json({ versions });
});

adminRouter.all(['/official-records', '/official-records/:id'], (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_OFFICIAL_RECORD_MUTATION',
      targetType: 'official_distribution_records',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}: official government records are strictly read-only.`,
    });
    res.status(403).json({
      error:
        'Strict Immutability Enforcement: Official government ration records cannot be manually created, edited, or deleted. Only official Government API sync creates a new version.',
    });
    return;
  }
  next();
});

adminRouter.post('/official-forward', (req, res) => {
  const { officialRecordId } = req.body as { officialRecordId?: number };
  const recId = Number(officialRecordId);
  if (!Number.isInteger(recId) || recId <= 0) {
    res.status(400).json({ error: 'Valid official record ID is required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const rec = db
      .prepare(
        `SELECT odr.*, s.shop_code, s.name AS shop_name
         FROM official_distribution_records odr
         JOIN shops s ON s.id = odr.shop_id
         WHERE odr.id = ?`
      )
      .get(recId) as
      | {
          id: number;
          shop_id: number;
          month_year: string;
          version_number: number;
          gov_source_ref: string;
          distribution_date: string;
          start_time: string;
          end_time: string;
          shop_code: string;
          shop_name: string;
        }
      | undefined;

    if (!rec) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Official distribution record not found.' });
      return;
    }

    const dup = db
      .prepare('SELECT id FROM admin_shop_forwards WHERE official_record_id = ? AND shop_id = ?')
      .get(rec.id, rec.shop_id) as { id: number } | undefined;

    if (dup) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Duplicate forward blocked: Version v${rec.version_number} (${rec.gov_source_ref}) has already been forwarded to ${rec.shop_code}.`,
      });
      return;
    }

    const fwdRes = db
      .prepare(
        `INSERT INTO admin_shop_forwards
         (official_record_id, version_number, shop_id, month_year, gov_source_ref, forwarded_by_user_id, forwarded_by_name)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rec.id,
        rec.version_number,
        rec.shop_id,
        rec.month_year,
        rec.gov_source_ref,
        req.authUser!.id,
        req.authUser!.full_name
      );

    const shopOwner = db
      .prepare("SELECT id FROM users WHERE role = 'shop_owner' AND shop_id = ? ORDER BY id ASC LIMIT 1")
      .get(rec.shop_id) as { id: number } | undefined;

    db.prepare(
      `INSERT INTO notifications
       (shop_id, beneficiary_id, recipient_role, recipient_user_id, official_record_id, notif_type, title, message)
       VALUES (?, NULL, 'shop_owner', ?, ?, 'forward', ?, ?)`
    ).run(
      rec.shop_id,
      shopOwner?.id ?? null,
      rec.id,
      `Official Record Forwarded (${rec.shop_code} v${rec.version_number})`,
      `Admin forwarded ${rec.month_year} official allocation (${rec.gov_source_ref}) for ${rec.distribution_date} (${rec.start_time}–${rec.end_time}). Please forward unmodified details to shop customers.`
    );

    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: 'admin',
      actorName: req.authUser!.full_name,
      action: 'ADMIN_FORWARDED_TO_SHOP',
      targetType: 'admin_shop_forwards',
      targetId: Number(fwdRes.lastInsertRowid),
      details: `Forwarded official record #${rec.id} (${rec.shop_code} v${rec.version_number}, ${rec.gov_source_ref}) to shop ${rec.shop_id}.`,
    });

    res.status(201).json({
      forwardId: Number(fwdRes.lastInsertRowid),
      officialRecordId: rec.id,
      shopCode: rec.shop_code,
    });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to forward official record.' });
  }
});

adminRouter.get('/official-forwards', (_req, res) => {
  const forwards = db
    .prepare(
      `SELECT asf.*,
              odr.distribution_date, odr.start_time, odr.end_time, odr.verification_status,
              odr.rice_kg, odr.wheat_kg, odr.jowar_kg, odr.ragi_kg, odr.sugar_kg, odr.announcement,
              s.shop_code, s.name AS shop_name,
              d.name AS district_name, t.name AS taluk_name, v.name AS village_name,
              scf.id AS shop_forward_id, scf.forwarded_at AS shop_forwarded_at,
              scf.forwarded_by_name AS shop_forwarded_by, COALESCE(scf.recipient_count, 0) AS recipient_count
       FROM admin_shop_forwards asf
       JOIN official_distribution_records odr ON odr.id = asf.official_record_id
       JOIN shops s ON s.id = asf.shop_id
       JOIN districts d ON d.id = odr.district_id
       JOIN taluks t ON t.id = odr.taluk_id
       JOIN villages v ON v.id = odr.village_id
       LEFT JOIN shop_customer_forwards scf ON scf.admin_forward_id = asf.id
       ORDER BY asf.forwarded_at DESC, asf.id DESC
       LIMIT 100`
    )
    .all();
  res.json({ forwards });
});

adminRouter.get('/audit-logs', (_req, res) => {
  const logs = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 150')
    .all();
  res.json({ logs });
});

// --- DISTRICTS ---
adminRouter.get('/districts', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.*,
              (SELECT COUNT(*) FROM taluks t WHERE t.district_id = d.id) AS taluk_count,
              (SELECT COUNT(*) FROM villages v WHERE v.district_id = d.id) AS village_count,
              (SELECT COUNT(*) FROM shops s WHERE s.district_id = d.id) AS shop_count
       FROM districts d
       ORDER BY d.name ASC`
    )
    .all();
  res.json({ districts: rows });
});

adminRouter.post('/districts', (req, res) => {
  const { name, code, region } = req.body as { name?: string; code?: string; region?: string };
  if (!name?.trim() || !code?.trim() || !region?.trim()) {
    res.status(400).json({ error: 'District name, code, and region are required.' });
    return;
  }
  try {
    const result = db
      .prepare('INSERT INTO districts (name, code, region) VALUES (?, ?, ?)')
      .run(name.trim(), code.trim().toUpperCase(), region.trim());
    const row = db.prepare('SELECT * FROM districts WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ district: row });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'District already exists.' });
  }
});

adminRouter.put('/districts/:id', (req, res) => {
  const id = Number(req.params.id);
  const { name, code, region } = req.body as { name?: string; code?: string; region?: string };
  if (!Number.isInteger(id) || !name?.trim() || !code?.trim() || !region?.trim()) {
    res.status(400).json({ error: 'Valid district ID, name, code, and region are required.' });
    return;
  }
  try {
    const result = db
      .prepare('UPDATE districts SET name = ?, code = ?, region = ? WHERE id = ?')
      .run(name.trim(), code.trim().toUpperCase(), region.trim(), id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'District not found.' });
      return;
    }
    res.json({ district: db.prepare('SELECT * FROM districts WHERE id = ?').get(id) });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

adminRouter.delete('/districts/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid district ID.' });
    return;
  }
  try {
    const result = db.prepare('DELETE FROM districts WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'District not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(409).json({ error: 'Cannot delete district with linked beneficiaries or shops.' });
  }
});

// --- TALUKS ---
adminRouter.get('/taluks', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT t.*, d.name AS district_name,
              (SELECT COUNT(*) FROM villages v WHERE v.taluk_id = t.id) AS village_count,
              (SELECT COUNT(*) FROM shops s WHERE s.taluk_id = t.id) AS shop_count
       FROM taluks t
       JOIN districts d ON d.id = t.district_id
       ORDER BY d.name ASC, t.name ASC`
    )
    .all();
  res.json({ taluks: rows });
});

adminRouter.post('/taluks', (req, res) => {
  const { districtId, name, code } = req.body as { districtId?: number; name?: string; code?: string };
  const dId = Number(districtId);
  if (!Number.isInteger(dId) || !name?.trim()) {
    res.status(400).json({ error: 'District and taluk name are required.' });
    return;
  }
  const cleanCode =
    code && code.trim() ? code.trim().toUpperCase() : `TLK-${dId}-${name.trim().slice(0, 3).toUpperCase()}`;
  try {
    const result = db
      .prepare('INSERT INTO taluks (district_id, name, code) VALUES (?, ?, ?)')
      .run(dId, name.trim(), cleanCode);
    res.status(201).json({ taluk: db.prepare('SELECT * FROM taluks WHERE id = ?').get(Number(result.lastInsertRowid)) });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Taluk already exists in this district.' });
  }
});

adminRouter.delete('/taluks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid taluk ID.' });
    return;
  }
  try {
    const result = db.prepare('DELETE FROM taluks WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Taluk not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(409).json({ error: 'Cannot delete taluk with linked villages, shops, or beneficiaries.' });
  }
});

// --- VILLAGES ---
adminRouter.get('/villages', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT v.*, d.name AS district_name, COALESCE(t.name, '-') AS taluk_name,
              (SELECT COUNT(*) FROM shops s WHERE s.village_id = v.id) AS shop_count
       FROM villages v
       JOIN districts d ON d.id = v.district_id
       LEFT JOIN taluks t ON t.id = v.taluk_id
       ORDER BY d.name ASC, v.name ASC`
    )
    .all();
  res.json({ villages: rows });
});

adminRouter.post('/villages', (req, res) => {
  const { districtId, talukId, name, pincode } = req.body as {
    districtId?: number;
    talukId?: number;
    name?: string;
    pincode?: string;
  };
  const dId = Number(districtId);
  let tId = talukId ? Number(talukId) : null;
  if (!Number.isInteger(dId) || !name?.trim() || !pincode?.trim()) {
    res.status(400).json({ error: 'District, village/ward name, and pincode are required.' });
    return;
  }

  if (tId && Number.isInteger(tId)) {
    const talukRow = db.prepare('SELECT id, district_id FROM taluks WHERE id = ?').get(tId) as
      | { id: number; district_id: number }
      | undefined;
    if (!talukRow || talukRow.district_id !== dId) {
      res.status(400).json({ error: 'Selected taluk does not belong to the selected district.' });
      return;
    }
  } else {
    const fallbackTaluk = db.prepare('SELECT id FROM taluks WHERE district_id = ? ORDER BY id ASC LIMIT 1').get(dId) as
      | { id: number }
      | undefined;
    tId = fallbackTaluk?.id ?? null;
  }

  try {
    const result = db
      .prepare('INSERT INTO villages (district_id, taluk_id, name, pincode) VALUES (?, ?, ?, ?)')
      .run(dId, tId, name.trim(), pincode.trim());
    res.status(201).json({ village: db.prepare('SELECT * FROM villages WHERE id = ?').get(Number(result.lastInsertRowid)) });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Village already exists in this district.' });
  }
});

adminRouter.delete('/villages/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid village ID.' });
    return;
  }
  try {
    const result = db.prepare('DELETE FROM villages WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Village not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(409).json({ error: 'Cannot delete village with active beneficiaries or shops.' });
  }
});

// --- RATION SHOPS ---
adminRouter.get('/shops', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.id, s.shop_code, s.name, s.district_id, s.taluk_id, s.village_id, s.address, s.max_daily_tokens,
              COALESCE(s.status, 'active') AS status, s.created_at,
              d.name AS district_name, COALESCE(t.name, '-') AS taluk_name, v.name AS village_name, v.pincode,
              u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
              (SELECT COUNT(*) FROM beneficiaries b WHERE b.shop_id = s.id AND b.status = 'active') AS beneficiary_count
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN users u ON u.shop_id = s.id AND u.role = 'shop_owner'
       ORDER BY s.shop_code ASC`
    )
    .all();
  res.json({ shops: rows });
});

const SHOP_OWNER_SELECT_SQL = `
  SELECT u.id, u.email, u.full_name, u.phone, u.shop_id,
         COALESCE(u.status, 'active') AS status,
         u.created_at,
         CASE WHEN u.password_hash IS NOT NULL THEN 1 ELSE 0 END AS is_activated,
         s.shop_code, s.name AS shop_name, s.address AS shop_address,
         COALESCE(s.status, 'active') AS shop_status, s.max_daily_tokens,
         d.id AS district_id, d.name AS district_name,
         t.id AS taluk_id, COALESCE(t.name, '-') AS taluk_name,
         v.name AS village_name, v.pincode,
         COALESCE((SELECT COUNT(*) FROM beneficiaries b WHERE b.shop_id = s.id AND b.status = 'active'), 0) AS beneficiary_count,
         COALESCE((SELECT COUNT(*) FROM distributions dist WHERE dist.shop_id = s.id), 0) AS distribution_count
  FROM users u
  LEFT JOIN shops s ON s.id = u.shop_id
  LEFT JOIN districts d ON d.id = s.district_id
  LEFT JOIN taluks t ON t.id = s.taluk_id
  LEFT JOIN villages v ON v.id = s.village_id
`;

adminRouter.get('/shop-owners', (_req, res) => {
  const rows = db
    .prepare(
      `${SHOP_OWNER_SELECT_SQL}
       WHERE u.role = 'shop_owner'
       ORDER BY u.id ASC`
    )
    .all();
  res.json({ owners: rows });
});

adminRouter.get('/shop-owners/:id/details', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid Shop Owner ID is required.' });
    return;
  }

  const ownerRow = db
    .prepare(
      `${SHOP_OWNER_SELECT_SQL}
       WHERE u.id = ? AND u.role = 'shop_owner'`
    )
    .get(id) as (Record<string, unknown> & { shop_id?: number | null }) | undefined;

  if (!ownerRow) {
    res.status(404).json({ error: 'Shop owner account not found.' });
    return;
  }

  const assignedShopId = ownerRow.shop_id ? Number(ownerRow.shop_id) : null;
  let shop: Record<string, unknown> | null = null;
  let stock: Record<string, unknown> | null = null;
  let distributions: Array<Record<string, unknown>> = [];
  let schedules: Array<Record<string, unknown>> = [];

  if (assignedShopId) {
    const shopRow = db
      .prepare(
        `SELECT s.id, s.shop_code, s.name, s.district_id, s.taluk_id, s.village_id, s.address, s.max_daily_tokens,
                COALESCE(s.status, 'active') AS status, s.created_at,
                d.name AS district_name, COALESCE(t.name, '-') AS taluk_name, v.name AS village_name, v.pincode,
                u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
                (SELECT COUNT(*) FROM beneficiaries b WHERE b.shop_id = s.id AND b.status = 'active') AS beneficiary_count
         FROM shops s
         JOIN districts d ON d.id = s.district_id
         LEFT JOIN taluks t ON t.id = s.taluk_id
         JOIN villages v ON v.id = s.village_id
         LEFT JOIN users u ON u.shop_id = s.id AND u.role = 'shop_owner'
         WHERE s.id = ?`
      )
      .get(assignedShopId) as Record<string, unknown> | undefined;
    shop = shopRow ?? null;

    const currentMonth = getCurrentMonthIST();
    const rawStock = db
      .prepare(
        `SELECT month_year,
                allocated_rice_kg + correction_rice_kg AS allocated_rice_kg,
                allocated_wheat_kg + correction_wheat_kg AS allocated_wheat_kg,
                allocated_jowar_kg + correction_jowar_kg AS allocated_jowar_kg,
                allocated_ragi_kg + correction_ragi_kg AS allocated_ragi_kg,
                allocated_sugar_kg + correction_sugar_kg AS allocated_sugar_kg,
                distributed_rice_kg, distributed_wheat_kg, distributed_jowar_kg, distributed_ragi_kg, distributed_sugar_kg,
                (allocated_rice_kg + correction_rice_kg - distributed_rice_kg) AS remaining_rice_kg,
                (allocated_wheat_kg + correction_wheat_kg - distributed_wheat_kg) AS remaining_wheat_kg,
                (allocated_jowar_kg + correction_jowar_kg - distributed_jowar_kg) AS remaining_jowar_kg,
                (allocated_ragi_kg + correction_ragi_kg - distributed_ragi_kg) AS remaining_ragi_kg,
                (allocated_sugar_kg + correction_sugar_kg - distributed_sugar_kg) AS remaining_sugar_kg,
                updated_at
         FROM shop_stock
         WHERE shop_id = ? AND month_year = ?`
      )
      .get(assignedShopId, currentMonth) as Record<string, unknown> | undefined;

    if (rawStock) {
      const totalAlloc =
        Number(rawStock.allocated_rice_kg || 0) +
        Number(rawStock.allocated_wheat_kg || 0) +
        Number(rawStock.allocated_jowar_kg || 0) +
        Number(rawStock.allocated_ragi_kg || 0) +
        Number(rawStock.allocated_sugar_kg || 0);
      const totalDist =
        Number(rawStock.distributed_rice_kg || 0) +
        Number(rawStock.distributed_wheat_kg || 0) +
        Number(rawStock.distributed_jowar_kg || 0) +
        Number(rawStock.distributed_ragi_kg || 0) +
        Number(rawStock.distributed_sugar_kg || 0);
      stock = {
        ...rawStock,
        total_allocated_kg: totalAlloc,
        total_distributed_kg: totalDist,
        total_remaining_kg: Math.max(0, totalAlloc - totalDist),
      };
    }

    const rawDistributions = db
      .prepare(
        `SELECT dist.id, dist.month_year, dist.beneficiary_id, dist.rice_kg, dist.wheat_kg, dist.jowar_kg, dist.ragi_kg, dist.sugar_kg,
                dist.status, dist.remarks, dist.distributed_at,
                b.ration_card_no, b.card_type, u.full_name AS beneficiary_name
         FROM distributions dist
         JOIN beneficiaries b ON b.id = dist.beneficiary_id
         JOIN users u ON u.id = b.user_id
         WHERE dist.shop_id = ?
         ORDER BY dist.distributed_at DESC, dist.id DESC
         LIMIT 50`
      )
      .all(assignedShopId) as Array<Record<string, unknown>>;

    distributions = rawDistributions.map((d) => ({
      ...d,
      ration_card_no: maskRationCardNo(String(d.ration_card_no || '')),
    }));

    schedules = db
      .prepare(
        `SELECT id, month_year, distribution_date, time_slot, start_time, end_time, announcement, status, notes
         FROM schedules
         WHERE shop_id = ?
         ORDER BY distribution_date DESC, id DESC
         LIMIT 10`
      )
      .all(assignedShopId) as Array<Record<string, unknown>>;
  }

  res.json({
    owner: ownerRow,
    shop,
    stock,
    distributions,
    schedules,
  });
});

adminRouter.post('/shop-owners', (req, res) => {
  const { fullName, email, phone, password, shopId } = req.body as {
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
    shopId?: number | null;
  };

  const cleanName = (fullName || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = (phone || '').trim();
  const cleanPass = typeof password === 'string' ? password.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 100) {
    res.status(400).json({ error: 'Shop owner full name is required (2 to 100 characters).' });
    return;
  }
  if (!cleanEmail || cleanEmail.length < 4 || /\s/.test(cleanEmail) || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'A valid Email Address / Login Username is required.' });
    return;
  }
  if (cleanPhone && !/^[0-9+\-\s()]{7,18}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter a valid mobile number (7 to 18 digits).' });
    return;
  }
  if (cleanPass.length < 6) {
    res.status(400).json({ error: 'Password or temporary passcode must be at least 6 characters.' });
    return;
  }

  const parsedShopId =
    shopId !== undefined && shopId !== null && String(shopId).trim() !== '' ? Number(shopId) : null;
  if (parsedShopId !== null && (!Number.isInteger(parsedShopId) || parsedShopId <= 0)) {
    res.status(400).json({ error: 'Selected Fair Price Shop ID is invalid.' });
    return;
  }

  const existingUser = db
    .prepare('SELECT id, role FROM users WHERE LOWER(email) = ?')
    .get(cleanEmail) as { id: number; role: string } | undefined;

  if (existingUser) {
    res.status(409).json({
      error: `Duplicate account blocked: An account with email "${cleanEmail}" already exists.`,
    });
    return;
  }

  if (parsedShopId !== null) {
    const shopRow = db
      .prepare('SELECT id, shop_code, name FROM shops WHERE id = ?')
      .get(parsedShopId) as { id: number; shop_code: string; name: string } | undefined;

    if (!shopRow) {
      res.status(404).json({ error: 'Selected Fair Price Shop was not found.' });
      return;
    }

    const existingShopOwner = db
      .prepare("SELECT id, full_name, email FROM users WHERE shop_id = ? AND role = 'shop_owner' LIMIT 1")
      .get(parsedShopId) as { id: number; full_name: string; email: string } | undefined;

    if (existingShopOwner) {
      res.status(409).json({
        error: `Duplicate assignment blocked: Shop ${shopRow.shop_code} is already assigned to ${existingShopOwner.full_name}. Select an unassigned shop or change assignment from the Shop Assignment modal.`,
      });
      return;
    }
  }

  const hashed = hashPassword(cleanPass);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertRes = db
      .prepare(
        `INSERT INTO users (email, full_name, phone, role, password_hash, shop_id, status)
         VALUES (?, ?, ?, 'shop_owner', ?, ?, 'active')`
      )
      .run(cleanEmail, cleanName, cleanPhone, hashed, parsedShopId);

    const newOwnerId = Number(insertRes.lastInsertRowid);
    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_CREATE_SHOP_OWNER',
      targetType: 'users',
      targetId: newOwnerId,
      details: `Registered new shop owner ${cleanName} (${cleanEmail})${parsedShopId ? ` assigned to shop ID ${parsedShopId}` : ' (unassigned)'}.`,
    });

    const createdOwner = db
      .prepare(`${SHOP_OWNER_SELECT_SQL} WHERE u.id = ?`)
      .get(newOwnerId);

    res.status(201).json({ owner: createdOwner });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(409).json({
      error: err instanceof Error ? err.message : 'Could not register shop owner account.',
    });
  }
});

adminRouter.put('/shop-owners/:id', (req, res) => {
  const id = Number(req.params.id);
  const { fullName, email, phone, newPassword } = req.body as {
    fullName?: string;
    email?: string;
    phone?: string;
    newPassword?: string;
  };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid Shop Owner ID is required.' });
    return;
  }

  const existing = db
    .prepare("SELECT id, email, full_name, phone FROM users WHERE id = ? AND role = 'shop_owner'")
    .get(id) as { id: number; email: string; full_name: string; phone: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Shop owner account not found.' });
    return;
  }

  const cleanName = (fullName || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = (phone || '').trim();
  const cleanNewPass = typeof newPassword === 'string' ? newPassword.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 100) {
    res.status(400).json({ error: 'Shop owner full name is required (2 to 100 characters).' });
    return;
  }
  if (!cleanEmail || cleanEmail.length < 4 || /\s/.test(cleanEmail) || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'A valid Email Address / Login Username is required.' });
    return;
  }
  if (cleanPhone && !/^[0-9+\-\s()]{7,18}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter a valid mobile number (7 to 18 digits).' });
    return;
  }
  if (cleanNewPass && cleanNewPass.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }

  const duplicateEmail = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
    .get(cleanEmail, id) as { id: number } | undefined;

  if (duplicateEmail) {
    res.status(409).json({
      error: `Duplicate email blocked: "${cleanEmail}" is already in use by another account.`,
    });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (cleanNewPass) {
      const hashed = hashPassword(cleanNewPass);
      db.prepare('UPDATE users SET full_name = ?, email = ?, phone = ?, password_hash = ? WHERE id = ?').run(
        cleanName,
        cleanEmail,
        cleanPhone,
        hashed,
        id
      );
    } else {
      db.prepare('UPDATE users SET full_name = ?, email = ?, phone = ? WHERE id = ?').run(
        cleanName,
        cleanEmail,
        cleanPhone,
        id
      );
    }
    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_UPDATE_SHOP_OWNER',
      targetType: 'users',
      targetId: id,
      details: `Updated profile information for shop owner ID ${id} (${cleanName})${cleanNewPass ? ' including password reset' : ''}.`,
    });

    const updatedOwner = db
      .prepare(`${SHOP_OWNER_SELECT_SQL} WHERE u.id = ?`)
      .get(id);

    res.json({ updated: true, owner: updatedOwner });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(409).json({
      error: err instanceof Error ? err.message : 'Failed to update shop owner details.',
    });
  }
});

adminRouter.put('/shop-owners/:id/shop', (req, res) => {
  const id = Number(req.params.id);
  const { shopId, allowReassign } = req.body as {
    shopId?: number | null;
    allowReassign?: boolean;
  };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid Shop Owner ID is required.' });
    return;
  }

  const owner = db
    .prepare("SELECT id, full_name, email, shop_id FROM users WHERE id = ? AND role = 'shop_owner'")
    .get(id) as { id: number; full_name: string; email: string; shop_id: number | null } | undefined;

  if (!owner) {
    res.status(404).json({ error: 'Shop owner account not found.' });
    return;
  }

  const parsedShopId = shopId === null || shopId === undefined || String(shopId).trim() === '' ? null : Number(shopId);
  if (parsedShopId !== null && (!Number.isInteger(parsedShopId) || parsedShopId <= 0)) {
    res.status(400).json({ error: 'Valid Fair Price Shop ID is required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (parsedShopId === null) {
      db.prepare("UPDATE users SET shop_id = NULL WHERE id = ? AND role = 'shop_owner'").run(id);
      db.exec('COMMIT;');

      logAudit({
        actorUserId: req.authUser?.id,
        actorRole: 'admin',
        actorName: req.authUser?.full_name || 'Administrator',
        action: 'ADMIN_ASSIGN_OWNER_SHOP',
        targetType: 'users',
        targetId: id,
        details: `Unassigned shop from shop owner ${owner.full_name} (ID ${id}).`,
      });

      const updatedOwner = db.prepare(`${SHOP_OWNER_SELECT_SQL} WHERE u.id = ?`).get(id);
      res.json({ updated: true, owner: updatedOwner });
      return;
    }

    const shopRow = db
      .prepare('SELECT id, shop_code, name FROM shops WHERE id = ?')
      .get(parsedShopId) as { id: number; shop_code: string; name: string } | undefined;

    if (!shopRow) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Selected Fair Price Shop not found.' });
      return;
    }

    const currentAssignee = db
      .prepare("SELECT id, full_name, email FROM users WHERE shop_id = ? AND role = 'shop_owner' AND id != ? LIMIT 1")
      .get(parsedShopId, id) as { id: number; full_name: string; email: string } | undefined;

    if (currentAssignee && !allowReassign) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Shop ${shopRow.shop_code} is already assigned to ${currentAssignee.full_name}. Confirm reassignment to transfer this shop.`,
        conflictOwner: currentAssignee,
      });
      return;
    }

    if (currentAssignee && allowReassign) {
      db.prepare("UPDATE users SET shop_id = NULL WHERE id = ? AND role = 'shop_owner'").run(currentAssignee.id);
    }

    db.prepare("UPDATE users SET shop_id = ? WHERE id = ? AND role = 'shop_owner'").run(parsedShopId, id);
    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_ASSIGN_OWNER_SHOP',
      targetType: 'users',
      targetId: id,
      details: `Assigned Fair Price Shop ${shopRow.shop_code} (${shopRow.name}) to shop owner ${owner.full_name} (ID ${id})${
        currentAssignee ? ` (reassigned from ${currentAssignee.full_name})` : ''
      }.`,
    });

    const updatedOwner = db.prepare(`${SHOP_OWNER_SELECT_SQL} WHERE u.id = ?`).get(id);
    res.json({ updated: true, owner: updatedOwner });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(409).json({
      error: err instanceof Error ? err.message : 'Failed to update shop assignment.',
    });
  }
});

adminRouter.patch('/shop-owners/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid Shop Owner ID is required.' });
    return;
  }
  if (status !== 'active' && status !== 'inactive') {
    res.status(400).json({ error: "Account status must be 'active' or 'inactive'." });
    return;
  }

  const existing = db
    .prepare("SELECT id, full_name, email, COALESCE(status, 'active') AS status FROM users WHERE id = ? AND role = 'shop_owner'")
    .get(id) as { id: number; full_name: string; email: string; status: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Shop owner account not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare("UPDATE users SET status = ? WHERE id = ? AND role = 'shop_owner'").run(status, id);
    if (status === 'inactive') {
      db.prepare("UPDATE auth_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL").run(id);
    }
    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_TOGGLE_OWNER_STATUS',
      targetType: 'users',
      targetId: id,
      details: `Changed shop owner ${existing.full_name} (${existing.email}) account status from "${existing.status}" to "${status}".`,
    });

    res.json({ updated: true, id, status });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to update shop owner account status.',
    });
  }
});

adminRouter.get('/shops/:id/details', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid shop ID is required.' });
    return;
  }

  const shopRow = db
    .prepare(
      `SELECT s.id, s.shop_code, s.name, s.district_id, s.taluk_id, s.village_id, s.address, s.max_daily_tokens,
              COALESCE(s.status, 'active') AS status, s.created_at,
              d.name AS district_name, COALESCE(t.name, '-') AS taluk_name, v.name AS village_name, v.pincode,
              u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
              (SELECT COUNT(*) FROM beneficiaries b WHERE b.shop_id = s.id AND b.status = 'active') AS beneficiary_count
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN users u ON u.shop_id = s.id AND u.role = 'shop_owner'
       WHERE s.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!shopRow) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  const currentMonth = getCurrentMonthIST();
  const rawStock = db
    .prepare(
      `SELECT month_year,
              allocated_rice_kg + correction_rice_kg AS allocated_rice_kg,
              allocated_wheat_kg + correction_wheat_kg AS allocated_wheat_kg,
              allocated_jowar_kg + correction_jowar_kg AS allocated_jowar_kg,
              allocated_ragi_kg + correction_ragi_kg AS allocated_ragi_kg,
              allocated_sugar_kg + correction_sugar_kg AS allocated_sugar_kg,
              distributed_rice_kg, distributed_wheat_kg, distributed_jowar_kg, distributed_ragi_kg, distributed_sugar_kg,
              (allocated_rice_kg + correction_rice_kg - distributed_rice_kg) AS remaining_rice_kg,
              (allocated_wheat_kg + correction_wheat_kg - distributed_wheat_kg) AS remaining_wheat_kg,
              (allocated_jowar_kg + correction_jowar_kg - distributed_jowar_kg) AS remaining_jowar_kg,
              (allocated_ragi_kg + correction_ragi_kg - distributed_ragi_kg) AS remaining_ragi_kg,
              (allocated_sugar_kg + correction_sugar_kg - distributed_sugar_kg) AS remaining_sugar_kg,
              updated_at
       FROM shop_stock
       WHERE shop_id = ? AND month_year = ?`
    )
    .get(id, currentMonth) as Record<string, unknown> | undefined;

  let stock: Record<string, unknown> | null = null;
  if (rawStock) {
    const totalAlloc =
      Number(rawStock.allocated_rice_kg || 0) +
      Number(rawStock.allocated_wheat_kg || 0) +
      Number(rawStock.allocated_jowar_kg || 0) +
      Number(rawStock.allocated_ragi_kg || 0) +
      Number(rawStock.allocated_sugar_kg || 0);
    const totalDist =
      Number(rawStock.distributed_rice_kg || 0) +
      Number(rawStock.distributed_wheat_kg || 0) +
      Number(rawStock.distributed_jowar_kg || 0) +
      Number(rawStock.distributed_ragi_kg || 0) +
      Number(rawStock.distributed_sugar_kg || 0);
    stock = {
      ...rawStock,
      total_allocated_kg: totalAlloc,
      total_distributed_kg: totalDist,
      total_remaining_kg: Math.max(0, totalAlloc - totalDist),
    };
  }

  const rawDistributions = db
    .prepare(
      `SELECT dist.id, dist.month_year, dist.beneficiary_id, dist.rice_kg, dist.wheat_kg, dist.jowar_kg, dist.ragi_kg, dist.sugar_kg,
              dist.status, dist.remarks, dist.distributed_at,
              b.ration_card_no, b.card_type, u.full_name AS beneficiary_name
       FROM distributions dist
       JOIN beneficiaries b ON b.id = dist.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE dist.shop_id = ?
       ORDER BY dist.distributed_at DESC, dist.id DESC
       LIMIT 50`
    )
    .all(id) as Array<Record<string, unknown>>;

  const distributions = rawDistributions.map((d) => ({
    ...d,
    ration_card_no: maskRationCardNo(String(d.ration_card_no || '')),
  }));

  const schedules = db
    .prepare(
      `SELECT id, month_year, distribution_date, time_slot, start_time, end_time, announcement, status, notes
       FROM schedules
       WHERE shop_id = ?
       ORDER BY distribution_date DESC, id DESC
       LIMIT 10`
    )
    .all(id);

  res.json({
    shop: shopRow,
    stock,
    distributions,
    schedules,
  });
});

adminRouter.post('/shops', (req, res) => {
  const {
    shopCode,
    name,
    districtId,
    talukId,
    villageId,
    address,
    maxDailyTokens,
    ownerUserId,
    ownerName,
    ownerEmail,
    ownerPhone,
    ownerPassword,
  } = req.body as {
    shopCode?: string;
    name?: string;
    districtId?: number;
    talukId?: number;
    villageId?: number;
    address?: string;
    maxDailyTokens?: number;
    ownerUserId?: number;
    ownerName?: string;
    ownerEmail?: string;
    ownerPhone?: string;
    ownerPassword?: string;
  };

  const cleanCode = (shopCode || '').trim().toUpperCase();
  const cleanName = (name || '').trim();
  const dId = Number(districtId);
  const vId = Number(villageId);
  const tokensCap = Math.max(10, Math.min(500, Number(maxDailyTokens) || 60));

  if (!cleanCode || cleanCode.length < 3 || cleanCode.length > 20) {
    res.status(400).json({ error: 'Shop ID / Code is required (3 to 20 characters, e.g. FPS-BLR-109).' });
    return;
  }
  if (!cleanName || cleanName.length < 3) {
    res.status(400).json({ error: 'Shop name is required (minimum 3 characters).' });
    return;
  }
  if (!Number.isInteger(dId) || !Number.isInteger(vId) || !address?.trim()) {
    res.status(400).json({ error: 'Valid district, village, and street address are required.' });
    return;
  }

  const existingCode = db.prepare('SELECT id FROM shops WHERE UPPER(shop_code) = ?').get(cleanCode);
  if (existingCode) {
    res.status(409).json({ error: `Duplicate Shop ID blocked: A ration shop with ID "${cleanCode}" already exists.` });
    return;
  }

  const villageRow = db.prepare('SELECT id, district_id, taluk_id FROM villages WHERE id = ?').get(vId) as
    | { id: number; district_id: number; taluk_id: number | null }
    | undefined;
  if (!villageRow || villageRow.district_id !== dId) {
    res.status(400).json({ error: 'Selected village does not belong to the selected district.' });
    return;
  }
  const resolvedTalukId = villageRow.taluk_id || (talukId ? Number(talukId) : null);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const shopRes = db
      .prepare(
        "INSERT INTO shops (shop_code, name, district_id, taluk_id, village_id, address, max_daily_tokens, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')"
      )
      .run(cleanCode, cleanName, dId, resolvedTalukId, vId, address.trim(), tokensCap);
    const shopId = Number(shopRes.lastInsertRowid);

    if (ownerUserId && Number.isInteger(Number(ownerUserId))) {
      db.prepare("UPDATE users SET shop_id = ? WHERE id = ? AND role = 'shop_owner'").run(shopId, Number(ownerUserId));
    } else if (ownerName?.trim() && ownerEmail?.trim()) {
      const cleanEmail = ownerEmail.trim().toLowerCase();
      const existingUser = db.prepare('SELECT id, role FROM users WHERE LOWER(email) = ?').get(cleanEmail) as
        | { id: number; role: string }
        | undefined;

      if (existingUser) {
        if (existingUser.role !== 'shop_owner') {
          db.exec('ROLLBACK;');
          res.status(409).json({ error: 'An account with this email already exists under a different role.' });
          return;
        }
        db.prepare('UPDATE users SET full_name = ?, phone = ?, shop_id = ? WHERE id = ?').run(
          ownerName.trim(),
          (ownerPhone || '').trim(),
          shopId,
          existingUser.id
        );
      } else {
        const hashed = ownerPassword && ownerPassword.trim().length >= 6 ? hashPassword(ownerPassword.trim()) : null;
        db.prepare(
          "INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, ?, 'shop_owner', ?, ?)"
        ).run(cleanEmail, ownerName.trim(), (ownerPhone || '').trim(), hashed, shopId);
      }
    }

    // Seed initial demonstration stock row for the current month so shop has an allotment record
    const currentMonth = getCurrentMonthIST();
    db.prepare(
      `INSERT OR IGNORE INTO shop_stock
       (shop_id, month_year, allocated_rice_kg, allocated_wheat_kg, allocated_jowar_kg, allocated_ragi_kg, allocated_sugar_kg,
        distributed_rice_kg, distributed_wheat_kg, distributed_jowar_kg, distributed_ragi_kg, distributed_sugar_kg,
        submitted_by_user_id, submitted_by_name, submitted_by_role, submitted_at)
       VALUES (?, ?, 600, 200, 150, 100, 30, 0, 0, 0, 0, 0, ?, ?, 'admin', datetime('now'))`
    ).run(shopId, currentMonth, req.authUser?.id ?? null, req.authUser?.full_name || 'Administrator');

    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_CREATE_SHOP',
      targetType: 'shops',
      targetId: shopId,
      details: `Created new Fair Price Shop ${cleanCode} (${cleanName}) in district ${dId}.`,
    });

    const created = db
      .prepare(
        `SELECT s.*, d.name AS district_name, COALESCE(t.name, '-') AS taluk_name, v.name AS village_name,
                u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
         FROM shops s
         JOIN districts d ON d.id = s.district_id
         LEFT JOIN taluks t ON t.id = s.taluk_id
         JOIN villages v ON v.id = s.village_id
         LEFT JOIN users u ON u.shop_id = s.id AND u.role = 'shop_owner'
         WHERE s.id = ?`
      )
      .get(shopId);

    res.status(201).json({ shop: created });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(409).json({ error: err instanceof Error ? err.message : 'Could not create ration shop.' });
  }
});

adminRouter.put('/shops/:id', (req, res) => {
  const id = Number(req.params.id);
  const { name, districtId, talukId, villageId, address, maxDailyTokens, status } = req.body as {
    name?: string;
    districtId?: number;
    talukId?: number;
    villageId?: number;
    address?: string;
    maxDailyTokens?: number;
    status?: string;
  };
  const dId = Number(districtId);
  const vId = Number(villageId);
  const tokensCap = Math.max(10, Math.min(500, Number(maxDailyTokens) || 60));
  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';

  if (!Number.isInteger(id) || !name?.trim() || !Number.isInteger(dId) || !Number.isInteger(vId) || !address?.trim()) {
    res.status(400).json({ error: 'Valid shop ID, name, district, village, and address are required.' });
    return;
  }

  const villageRow = db.prepare('SELECT id, district_id, taluk_id FROM villages WHERE id = ?').get(vId) as
    | { id: number; district_id: number; taluk_id: number | null }
    | undefined;
  if (!villageRow || villageRow.district_id !== dId) {
    res.status(400).json({ error: 'Selected village does not belong to the selected district.' });
    return;
  }
  const resolvedTalukId = villageRow.taluk_id || (talukId ? Number(talukId) : null);

  const result = db
    .prepare(
      'UPDATE shops SET name = ?, district_id = ?, taluk_id = ?, village_id = ?, address = ?, max_daily_tokens = ?, status = ? WHERE id = ?'
    )
    .run(name.trim(), dId, resolvedTalukId, vId, address.trim(), tokensCap, cleanStatus, id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  logAudit({
    actorUserId: req.authUser?.id,
    actorRole: 'admin',
    actorName: req.authUser?.full_name || 'Administrator',
    action: 'ADMIN_UPDATE_SHOP',
    targetType: 'shops',
    targetId: id,
    details: `Updated Fair Price Shop information for ID ${id}.`,
  });

  res.json({ updated: true });
});

adminRouter.patch('/shops/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid shop ID is required.' });
    return;
  }
  if (status !== 'active' && status !== 'inactive') {
    res.status(400).json({ error: "Shop status must be 'active' or 'inactive'." });
    return;
  }

  const existing = db.prepare('SELECT id, shop_code, name, status FROM shops WHERE id = ?').get(id) as
    | { id: number; shop_code: string; name: string; status: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  db.prepare('UPDATE shops SET status = ? WHERE id = ?').run(status, id);

  logAudit({
    actorUserId: req.authUser?.id,
    actorRole: 'admin',
    actorName: req.authUser?.full_name || 'Administrator',
    action: 'ADMIN_TOGGLE_SHOP_STATUS',
    targetType: 'shops',
    targetId: id,
    details: `Updated Fair Price Shop ${existing.shop_code} status from "${existing.status}" to "${status}".`,
  });

  res.json({ updated: true, id, status });
});

adminRouter.put('/shops/:id/owner', (req, res) => {
  const id = Number(req.params.id);
  const { ownerUserId, ownerName, ownerEmail, ownerPhone, ownerPassword } = req.body as {
    ownerUserId?: number | null;
    ownerName?: string;
    ownerEmail?: string;
    ownerPhone?: string;
    ownerPassword?: string;
  };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid shop ID is required.' });
    return;
  }

  const shop = db.prepare('SELECT id, shop_code, name FROM shops WHERE id = ?').get(id) as
    | { id: number; shop_code: string; name: string }
    | undefined;

  if (!shop) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (ownerUserId !== undefined) {
      if (ownerUserId === null) {
        db.prepare("UPDATE users SET shop_id = NULL WHERE shop_id = ? AND role = 'shop_owner'").run(id);
      } else {
        const ownerUser = db
          .prepare("SELECT id, full_name, email FROM users WHERE id = ? AND role = 'shop_owner'")
          .get(Number(ownerUserId)) as { id: number; full_name: string; email: string } | undefined;

        if (!ownerUser) {
          db.exec('ROLLBACK;');
          res.status(404).json({ error: 'Selected shop owner account not found.' });
          return;
        }

        db.prepare("UPDATE users SET shop_id = NULL WHERE shop_id = ? AND role = 'shop_owner'").run(id);
        db.prepare("UPDATE users SET shop_id = ? WHERE id = ? AND role = 'shop_owner'").run(id, ownerUser.id);
      }
    } else if (ownerName?.trim() && ownerEmail?.trim()) {
      const cleanEmail = ownerEmail.trim().toLowerCase();
      const existing = db.prepare('SELECT id, role, shop_id FROM users WHERE LOWER(email) = ?').get(cleanEmail) as
        | { id: number; role: string; shop_id: number | null }
        | undefined;

      if (existing) {
        if (existing.role !== 'shop_owner') {
          db.exec('ROLLBACK;');
          res.status(409).json({ error: 'An account with this email already exists under a different role.' });
          return;
        }
        db.prepare("UPDATE users SET shop_id = NULL WHERE shop_id = ? AND role = 'shop_owner'").run(id);
        db.prepare('UPDATE users SET full_name = ?, phone = ?, shop_id = ? WHERE id = ?').run(
          ownerName.trim(),
          (ownerPhone || '').trim(),
          id,
          existing.id
        );
        if (ownerPassword && ownerPassword.trim().length >= 6) {
          const hashed = hashPassword(ownerPassword.trim());
          db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashed, existing.id);
        }
      } else {
        db.prepare("UPDATE users SET shop_id = NULL WHERE shop_id = ? AND role = 'shop_owner'").run(id);
        const hashed = ownerPassword && ownerPassword.trim().length >= 6 ? hashPassword(ownerPassword.trim()) : null;
        db.prepare(
          "INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, ?, 'shop_owner', ?, ?)"
        ).run(cleanEmail, ownerName.trim(), (ownerPhone || '').trim(), hashed, id);
      }
    } else {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Please choose an existing owner or enter owner name and email.' });
      return;
    }

    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser?.id,
      actorRole: 'admin',
      actorName: req.authUser?.full_name || 'Administrator',
      action: 'ADMIN_ASSIGN_SHOP_OWNER',
      targetType: 'shops',
      targetId: id,
      details: `Updated owner assignment for Fair Price Shop ${shop.shop_code}.`,
    });

    const updatedShop = db
      .prepare(
        `SELECT s.*, u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
         FROM shops s
         LEFT JOIN users u ON u.shop_id = s.id AND u.role = 'shop_owner'
         WHERE s.id = ?`
      )
      .get(id);

    res.json({ updated: true, shop: updatedShop });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not update shop owner assignment.' });
  }
});

adminRouter.delete('/shops/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid shop ID.' });
    return;
  }
  try {
    const result = db.prepare('DELETE FROM shops WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(409).json({ error: 'Cannot delete shop with assigned beneficiaries or submitted stock.' });
  }
});

// --- BENEFICIARIES (CARD QUOTA DERIVED FROM OFFICIAL CARD CATEGORY ONLY) ---
adminRouter.get('/beneficiaries', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT b.*, COALESCE(b.taluk_id, s.taluk_id) AS resolved_taluk_id,
              u.full_name, u.email, u.phone, u.created_at AS user_registered_at,
              d.name AS district_name, COALESCE(t.name, '-') AS taluk_name,
              v.name AS village_name, s.shop_code, s.name AS shop_name
       FROM beneficiaries b
       JOIN users u ON u.id = b.user_id
       JOIN districts d ON d.id = b.district_id
       JOIN villages v ON v.id = b.village_id
       JOIN shops s ON s.id = b.shop_id
       LEFT JOIN taluks t ON t.id = COALESCE(b.taluk_id, s.taluk_id)
       ORDER BY b.id DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const masked = rows.map((row) => ({
    ...row,
    taluk_id: row.resolved_taluk_id ?? row.taluk_id ?? null,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));
  res.json({ beneficiaries: masked });
});

adminRouter.get('/beneficiaries/:id/details', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid Customer ID is required.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT b.id, b.user_id, b.ration_card_no, b.card_type, b.family_members,
              b.district_id, COALESCE(b.taluk_id, s.taluk_id) AS taluk_id, b.village_id, b.shop_id,
              b.monthly_rice_kg, b.monthly_wheat_kg, b.monthly_jowar_kg, b.monthly_ragi_kg, b.monthly_sugar_kg,
              b.status, b.created_at,
              u.full_name, u.email, u.phone, u.created_at AS user_registered_at,
              d.name AS district_name, COALESCE(t.name, '-') AS taluk_name,
              v.name AS village_name, v.pincode,
              s.shop_code, s.name AS shop_name, s.address AS shop_address
       FROM beneficiaries b
       JOIN users u ON u.id = b.user_id
       JOIN districts d ON d.id = b.district_id
       JOIN villages v ON v.id = b.village_id
       JOIN shops s ON s.id = b.shop_id
       LEFT JOIN taluks t ON t.id = COALESCE(b.taluk_id, s.taluk_id)
       WHERE b.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Customer record not found.' });
    return;
  }

  const distributions = db
    .prepare(
      `SELECT dist.id, dist.month_year, dist.rice_kg, dist.wheat_kg, dist.jowar_kg, dist.ragi_kg, dist.sugar_kg,
              dist.status, dist.remarks, dist.distributed_at,
              s.shop_code, s.name AS shop_name
       FROM distributions dist
       JOIN shops s ON s.id = dist.shop_id
       WHERE dist.beneficiary_id = ?
       ORDER BY dist.month_year DESC, dist.distributed_at DESC`
    )
    .all(id);

  const tokens = db
    .prepare(
      `SELECT tb.id, tb.token_code, tb.token_number, tb.month_year, tb.booking_date, tb.status,
              tb.estimated_wait_mins, tb.cancelled_reason, tb.booked_at,
              ts.distribution_date, ts.slot_label, ts.start_time, ts.end_time,
              s.shop_code, s.name AS shop_name
       FROM token_bookings tb
       JOIN distribution_time_slots ts ON ts.id = tb.slot_id
       JOIN shops s ON s.id = tb.shop_id
       WHERE tb.beneficiary_id = ?
       ORDER BY ts.distribution_date DESC, tb.booked_at DESC`
    )
    .all(id);

  res.json({
    customer: {
      ...row,
      ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
    },
    distributions,
    tokens,
  });
});

adminRouter.post('/beneficiaries', (req, res) => {
  const {
    fullName,
    email,
    phone,
    password,
    rationCardNo,
    cardType,
    familyMembers,
    districtId,
    villageId,
    shopId,
  } = req.body as {
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
    rationCardNo?: string;
    cardType?: string;
    familyMembers?: number;
    districtId?: number;
    villageId?: number;
    shopId?: number;
  };

  if (!fullName?.trim() || !email?.trim() || !rationCardNo?.trim()) {
    res.status(400).json({ error: 'Full name, email, and ration card number are required.' });
    return;
  }

  const dId = Number(districtId);
  const vId = Number(villageId);
  const sId = Number(shopId);
  if (!Number.isInteger(dId) || !Number.isInteger(vId) || !Number.isInteger(sId)) {
    res.status(400).json({ error: 'Valid district, village, and shop must be selected.' });
    return;
  }

  const shopRow = db
    .prepare('SELECT id, district_id, taluk_id, village_id FROM shops WHERE id = ?')
    .get(sId) as { id: number; district_id: number; taluk_id: number | null; village_id: number } | undefined;

  if (!shopRow || shopRow.district_id !== dId || shopRow.village_id !== vId) {
    res.status(400).json({ error: 'Selected ration shop does not match the selected district and village.' });
    return;
  }

  const cleanType = cardType === 'AAY' || cardType === 'BPL' || cardType === 'APL' ? cardType : 'BPL';
  const officialQuota = getQuotaByCardType(cleanType);
  const members = Math.max(1, Math.min(15, Number(familyMembers) || 4));
  const hashed = password && password.trim().length >= 6 ? hashPassword(password.trim()) : null;

  db.exec('BEGIN IMMEDIATE;');
  try {
    const uRes = db
      .prepare('INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(email.trim().toLowerCase(), fullName.trim(), (phone || '').trim(), 'customer', hashed, sId);
    const userId = Number(uRes.lastInsertRowid);

    const bRes = db
      .prepare(
        `INSERT INTO beneficiaries (user_id, ration_card_no, card_type, family_members, district_id, taluk_id, village_id, shop_id,
                                    monthly_rice_kg, monthly_wheat_kg, monthly_jowar_kg, monthly_ragi_kg, monthly_sugar_kg, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(
        userId,
        rationCardNo.trim().toUpperCase(),
        cleanType,
        members,
        dId,
        shopRow.taluk_id,
        vId,
        sId,
        officialQuota.rice,
        officialQuota.wheat,
        officialQuota.jowar,
        officialQuota.ragi,
        officialQuota.sugar
      );

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'ADMIN_REGISTER_CUSTOMER',
      targetType: 'beneficiaries',
      targetId: String(bRes.lastInsertRowid),
      details: `Registered customer ${fullName.trim()} (${cleanType}) mapped to shop ID ${sId}.`,
    });

    db.exec('COMMIT;');
    res.status(201).json({ id: Number(bRes.lastInsertRowid) });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(409).json({ error: err instanceof Error ? err.message : 'Beneficiary email or ration card already exists.' });
  }
});

adminRouter.put('/beneficiaries/:id', (req, res) => {
  const id = Number(req.params.id);
  const { fullName, phone, cardType, familyMembers, shopId, status } = req.body as {
    fullName?: string;
    phone?: string;
    cardType?: string;
    familyMembers?: number;
    shopId?: number;
    status?: string;
  };

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid customer ID.' });
    return;
  }

  if (fullName !== undefined && fullName.trim().length < 2) {
    res.status(400).json({ error: 'Customer name must be at least 2 characters.' });
    return;
  }

  const cleanType = cardType === 'AAY' || cardType === 'BPL' || cardType === 'APL' ? cardType : 'BPL';
  const cleanStatus = status === 'suspended' ? 'suspended' : 'active';
  const sId = Number(shopId);
  const officialQuota = getQuotaByCardType(cleanType);
  const parsedMembers = Number(familyMembers);
  if (!Number.isFinite(parsedMembers) || parsedMembers < 1 || parsedMembers > 15) {
    res.status(400).json({ error: 'Family member count must be between 1 and 15.' });
    return;
  }
  const members = Math.round(parsedMembers);

  const shopRow = db.prepare('SELECT id, district_id, taluk_id, village_id FROM shops WHERE id = ?').get(sId) as
    | { id: number; district_id: number; taluk_id: number | null; village_id: number }
    | undefined;
  if (!shopRow) {
    res.status(400).json({ error: 'Selected shop not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT b.user_id, u.full_name, u.phone FROM beneficiaries b JOIN users u ON u.id = b.user_id WHERE b.id = ?')
      .get(id) as { user_id: number; full_name: string; phone: string } | undefined;
    if (!existing) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    db.prepare(
      `UPDATE beneficiaries
       SET card_type = ?, family_members = ?, district_id = ?, taluk_id = ?, village_id = ?, shop_id = ?,
           monthly_rice_kg = ?, monthly_wheat_kg = ?, monthly_jowar_kg = ?, monthly_ragi_kg = ?, monthly_sugar_kg = ?, status = ?
       WHERE id = ?`
    ).run(
      cleanType,
      members,
      shopRow.district_id,
      shopRow.taluk_id,
      shopRow.village_id,
      sId,
      officialQuota.rice,
      officialQuota.wheat,
      officialQuota.jowar,
      officialQuota.ragi,
      officialQuota.sugar,
      cleanStatus,
      id
    );

    const nextFullName = fullName !== undefined ? fullName.trim() : existing.full_name;
    const nextPhone = phone !== undefined ? phone.trim() : existing.phone;
    db.prepare('UPDATE users SET full_name = ?, phone = ?, shop_id = ? WHERE id = ?').run(
      nextFullName,
      nextPhone,
      sId,
      existing.user_id
    );

    if (cleanStatus === 'suspended') {
      db.prepare("UPDATE auth_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL").run(
        existing.user_id
      );
    }

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'ADMIN_UPDATE_CUSTOMER',
      targetType: 'beneficiaries',
      targetId: String(id),
      details: `Updated customer #${id} (${nextFullName}): card=${cleanType}, members=${members}, shopId=${sId}, status=${cleanStatus}.`,
    });

    db.exec('COMMIT;');
    res.json({ updated: true });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

adminRouter.patch('/beneficiaries/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!Number.isInteger(id) || id <= 0 || (status !== 'active' && status !== 'suspended')) {
    res.status(400).json({ error: 'Valid customer ID and status ("active" or "suspended") are required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT b.id, b.user_id, b.status, u.full_name FROM beneficiaries b JOIN users u ON u.id = b.user_id WHERE b.id = ?')
      .get(id) as { id: number; user_id: number; status: string; full_name: string } | undefined;

    if (!existing) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    db.prepare('UPDATE beneficiaries SET status = ? WHERE id = ?').run(status, id);
    if (status === 'suspended') {
      db.prepare("UPDATE auth_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL").run(
        existing.user_id
      );
    }

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'ADMIN_TOGGLE_CUSTOMER_STATUS',
      targetType: 'beneficiaries',
      targetId: String(id),
      details: `Changed account status for customer #${id} (${existing.full_name}) from ${existing.status} to ${status}.`,
    });

    db.exec('COMMIT;');
    res.json({ updated: true, status });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update customer status.' });
  }
});

// --- GOVERNMENT MONTHLY STOCK (STRICTLY READ-ONLY FOR ADMIN; POPULATED BY OFFICIAL SYNC ONLY) ---
adminRouter.get('/stock', (req, res) => {
  const currentMonth = getCurrentMonthIST();
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : currentMonth;
  const rows = db
    .prepare(
      `SELECT s.id AS shop_id, s.shop_code, s.name AS shop_name,
              s.district_id, s.taluk_id, s.village_id,
              d.name AS district_name,
              COALESCE(t.name, '-') AS taluk_name, v.name AS village_name,
              COALESCE(st.month_year, ?) AS month_year,
              CASE WHEN st.id IS NOT NULL THEN 1 ELSE 0 END AS is_submitted,
              COALESCE(st.allocated_rice_kg, 0) AS orig_allocated_rice_kg,
              COALESCE(st.allocated_wheat_kg, 0) AS orig_allocated_wheat_kg,
              COALESCE(st.allocated_jowar_kg, 0) AS orig_allocated_jowar_kg,
              COALESCE(st.allocated_ragi_kg, 0) AS orig_allocated_ragi_kg,
              COALESCE(st.allocated_sugar_kg, 0) AS orig_allocated_sugar_kg,
              COALESCE(st.allocated_rice_kg + st.correction_rice_kg, 0) AS allocated_rice_kg,
              COALESCE(st.allocated_wheat_kg + st.correction_wheat_kg, 0) AS allocated_wheat_kg,
              COALESCE(st.allocated_jowar_kg + st.correction_jowar_kg, 0) AS allocated_jowar_kg,
              COALESCE(st.allocated_ragi_kg + st.correction_ragi_kg, 0) AS allocated_ragi_kg,
              COALESCE(st.allocated_sugar_kg + st.correction_sugar_kg, 0) AS allocated_sugar_kg,
              COALESCE(st.distributed_rice_kg, 0) AS distributed_rice_kg,
              COALESCE(st.distributed_wheat_kg, 0) AS distributed_wheat_kg,
              COALESCE(st.distributed_jowar_kg, 0) AS distributed_jowar_kg,
              COALESCE(st.distributed_ragi_kg, 0) AS distributed_ragi_kg,
              COALESCE(st.distributed_sugar_kg, 0) AS distributed_sugar_kg,
              st.submitted_by_name,
              st.submitted_at,
              st.updated_at,
              CASE WHEN sse.id IS NOT NULL THEN 1 ELSE 0 END AS shop_entry_submitted,
              COALESCE(sse.rice_kg + sse.correction_rice_kg, 0) AS shop_verified_rice_kg,
              COALESCE(sse.wheat_kg + sse.correction_wheat_kg, 0) AS shop_verified_wheat_kg,
              COALESCE(sse.jowar_kg + sse.correction_jowar_kg, 0) AS shop_verified_jowar_kg,
              COALESCE(sse.ragi_kg + sse.correction_ragi_kg, 0) AS shop_verified_ragi_kg,
              COALESCE(sse.sugar_kg + sse.correction_sugar_kg, 0) AS shop_verified_sugar_kg,
              sse.submitted_by_name AS shop_entry_by_name,
              sse.submitted_at AS shop_entry_at
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       LEFT JOIN shop_stock_entries sse ON sse.shop_id = s.id AND sse.month_year = ?
       ORDER BY d.name ASC, s.shop_code ASC`
    )
    .all(month, month, month);
  res.json({ month, availableMonths: getAvailableMonths(), stock: rows });
});

adminRouter.all(['/stock', '/stock/:id'], (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_ADMIN_STOCK_MUTATION',
      targetType: 'shop_stock',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}: Admin cannot manually create, modify, or delete official ration stock quantities.`,
    });
    res.status(403).json({
      error:
        'Strict Immutability Enforcement: Official government ration stock cannot be manually created, edited, or deleted. Use Official Government API Sync to pull updated official versions.',
    });
    return;
  }
  next();
});

adminRouter.post('/stock-allocations', (req, res) => {
  const {
    shopId,
    monthYear,
    riceKg,
    wheatKg,
    jowarKg,
    ragiKg,
    sugarKg,
    notes,
  } = req.body as {
    shopId?: number;
    monthYear?: string;
    riceKg?: number;
    wheatKg?: number;
    jowarKg?: number;
    ragiKg?: number;
    sugarKg?: number;
    notes?: string;
  };

  const sId = Number(shopId);
  if (!Number.isInteger(sId) || sId <= 0) {
    res.status(400).json({ error: 'Please select a valid Fair Price Shop.' });
    return;
  }
  if (!isValidMonthString(monthYear)) {
    res.status(400).json({ error: 'Valid month and year (YYYY-MM) are required.' });
    return;
  }

  const rice = Number(riceKg ?? 0);
  const wheat = Number(wheatKg ?? 0);
  const jowar = Number(jowarKg ?? 0);
  const ragi = Number(ragiKg ?? 0);
  const sugar = Number(sugarKg ?? 0);

  if (
    !Number.isFinite(rice) ||
    !Number.isFinite(wheat) ||
    !Number.isFinite(jowar) ||
    !Number.isFinite(ragi) ||
    !Number.isFinite(sugar) ||
    rice < 0 ||
    wheat < 0 ||
    jowar < 0 ||
    ragi < 0 ||
    sugar < 0
  ) {
    res.status(400).json({ error: 'Quantities cannot be negative and must be valid numbers.' });
    return;
  }

  if (rice + wheat + jowar + ragi + sugar <= 0) {
    res.status(400).json({ error: 'Total monthly allocation must be greater than 0 kg.' });
    return;
  }

  if (rice > 1000000 || wheat > 1000000 || jowar > 1000000 || ragi > 1000000 || sugar > 1000000) {
    res.status(400).json({ error: 'Allocation quantity exceeds single-shop limit (1,000,000 kg).' });
    return;
  }

  const shop = db.prepare('SELECT id, shop_code, name FROM shops WHERE id = ?').get(sId) as
    | { id: number; shop_code: string; name: string }
    | undefined;
  if (!shop) {
    res.status(404).json({ error: 'Selected Fair Price Shop was not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT id FROM shop_stock WHERE shop_id = ? AND month_year = ?')
      .get(sId, monthYear) as { id: number } | undefined;

    if (existing) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error:
          'An allocation record already exists for this shop and month. Use Update Allocation to submit an authorized revision.',
      });
      return;
    }

    const insRes = db
      .prepare(
        `INSERT INTO shop_stock (
           shop_id, month_year,
           allocated_rice_kg, allocated_wheat_kg, allocated_jowar_kg, allocated_ragi_kg, allocated_sugar_kg,
           submitted_by_user_id, submitted_by_name, submitted_by_role, submitted_at, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', datetime('now'), datetime('now'))`
      )
      .run(sId, monthYear, rice, wheat, jowar, ragi, sugar, req.authUser!.id, req.authUser!.full_name);

    const noteText =
      (notes || '').trim() || `Initial monthly allocation created for ${shop.shop_code} (${monthYear}).`;

    db.prepare(
      `INSERT INTO stock_history (
         shop_id, month_year, action_type,
         rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
         rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg,
         actor_name, actor_role, notes
       )
       VALUES (?, ?, 'Allocated', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?)`
    ).run(
      sId,
      monthYear,
      rice,
      wheat,
      jowar,
      ragi,
      sugar,
      rice,
      wheat,
      jowar,
      ragi,
      sugar,
      req.authUser!.full_name,
      noteText
    );

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'ADMIN_ADD_MONTHLY_ALLOCATION',
      targetType: 'shop_stock',
      targetId: String(insRes.lastInsertRowid),
      details: `Added initial ${monthYear} allocation for ${shop.shop_code}: R=${rice}kg W=${wheat}kg J=${jowar}kg Rg=${ragi}kg S=${sugar}kg.`,
    });

    db.exec('COMMIT;');
    res.status(201).json({
      id: Number(insRes.lastInsertRowid),
      shopId: sId,
      shopCode: shop.shop_code,
      monthYear,
    });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create monthly allocation.' });
  }
});

adminRouter.get('/stock-history', (req, res) => {
  const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : '';
  const sql = `SELECT sh.*, s.shop_code, s.name AS shop_name, s.district_id, s.taluk_id, d.name AS district_name
               FROM stock_history sh
               JOIN shops s ON s.id = sh.shop_id
               JOIN districts d ON d.id = s.district_id
               ${month ? 'WHERE sh.month_year = ?' : ''}
               ORDER BY sh.created_at DESC, sh.id DESC
               LIMIT 150`;
  const rows = month ? db.prepare(sql).all(month) : db.prepare(sql).all();
  res.json({ history: rows });
});

adminRouter.all(['/stock-history', '/stock-history/:id'], (req, res, next) => {
  if (req.method !== 'GET') {
    res.status(403).json({ error: 'Stock audit history is permanently immutable.' });
    return;
  }
  next();
});

// --- STOCK CORRECTION REQUESTS & GOVERNMENT AUTHORITY REVIEW ---
adminRouter.get('/stock-corrections', (req, res) => {
  const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : '';
  const sql = `SELECT scr.*, s.shop_code, s.name AS shop_name, d.name AS district_name
               FROM stock_correction_requests scr
               JOIN shops s ON s.id = scr.shop_id
               JOIN districts d ON d.id = s.district_id
               ${month ? 'WHERE scr.month_year = ?' : ''}
               ORDER BY scr.requested_at DESC, scr.id DESC`;
  const rows = month ? db.prepare(sql).all(month) : db.prepare(sql).all();
  res.json({
    corrections: rows,
    authorityStatus: getAuthorityStatus(),
  });
});

adminRouter.post('/stock-corrections', (req, res) => {
  const {
    shopId,
    monthYear,
    reqRiceKg,
    reqWheatKg,
    reqJowarKg,
    reqRagiKg,
    reqSugarKg,
    reason,
  } = req.body as {
    shopId?: number;
    monthYear?: string;
    reqRiceKg?: number;
    reqWheatKg?: number;
    reqJowarKg?: number;
    reqRagiKg?: number;
    reqSugarKg?: number;
    reason?: string;
  };

  const sId = Number(shopId);
  const month = isValidMonthString(monthYear) ? monthYear : getCurrentMonthIST();
  const rice = Number(reqRiceKg);
  const wheat = Number(reqWheatKg);
  const jowar = Number(reqJowarKg);
  const ragi = Number(reqRagiKg ?? 0);
  const sugar = Number(reqSugarKg ?? 0);

  if (
    !Number.isInteger(sId) ||
    !Number.isFinite(rice) ||
    !Number.isFinite(wheat) ||
    !Number.isFinite(jowar) ||
    !Number.isFinite(ragi) ||
    !Number.isFinite(sugar) ||
    rice < 0 ||
    wheat < 0 ||
    jowar < 0 ||
    ragi < 0 ||
    sugar < 0 ||
    !reason?.trim() ||
    reason.trim().length < 5
  ) {
    res.status(400).json({ error: 'Valid shop, non-negative quantities, and correction reason (min 5 chars) are required.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM shop_stock WHERE shop_id = ? AND month_year = ?').get(sId, month) as
    | {
        allocated_rice_kg: number;
        allocated_wheat_kg: number;
        allocated_jowar_kg: number;
        allocated_ragi_kg: number;
        allocated_sugar_kg: number;
        correction_rice_kg: number;
        correction_wheat_kg: number;
        correction_jowar_kg: number;
        correction_ragi_kg: number;
        correction_sugar_kg: number;
        distributed_rice_kg: number;
        distributed_wheat_kg: number;
        distributed_jowar_kg: number;
        distributed_ragi_kg: number;
        distributed_sugar_kg: number;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'No government stock record exists for this shop and month.' });
    return;
  }

  if (
    rice < existing.distributed_rice_kg ||
    wheat < existing.distributed_wheat_kg ||
    jowar < existing.distributed_jowar_kg ||
    ragi < existing.distributed_ragi_kg ||
    sugar < existing.distributed_sugar_kg
  ) {
    res.status(400).json({
      error: 'Requested correction cannot reduce stock below quantities already distributed to beneficiaries.',
    });
    return;
  }

  const origRice = existing.allocated_rice_kg + existing.correction_rice_kg;
  const origWheat = existing.allocated_wheat_kg + existing.correction_wheat_kg;
  const origJowar = existing.allocated_jowar_kg + existing.correction_jowar_kg;
  const origRagi = existing.allocated_ragi_kg + existing.correction_ragi_kg;
  const origSugar = existing.allocated_sugar_kg + existing.correction_sugar_kg;

  const result = db
    .prepare(
      `INSERT INTO stock_correction_requests (
         target_type, shop_id, month_year,
         orig_rice_kg, orig_wheat_kg, orig_jowar_kg, orig_ragi_kg, orig_sugar_kg,
         req_rice_kg, req_wheat_kg, req_jowar_kg, req_ragi_kg, req_sugar_kg,
         reason, requested_by_user_id, requested_by_name, requested_by_role, status
       )
       VALUES ('gov_allocation', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', 'Pending Authority Review')`
    )
    .run(
      sId,
      month,
      origRice,
      origWheat,
      origJowar,
      origRagi,
      origSugar,
      rice,
      wheat,
      jowar,
      ragi,
      sugar,
      reason.trim(),
      req.authUser!.id,
      req.authUser!.full_name
    );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

adminRouter.post('/authority/bootstrap', (req, res) => {
  const envPasscode = process.env.GOV_AUTHORITY_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({ error: 'Government Authority passcode is configured via server environment.' });
    return;
  }

  const existing = db
    .prepare("SELECT value FROM system_settings WHERE key = 'gov_authority_passcode_hash'")
    .get() as { value: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'Government Authority passcode has already been claimed.' });
    return;
  }

  const { authorityPasscode } = req.body as { authorityPasscode?: string };
  if (typeof authorityPasscode !== 'string' || authorityPasscode.trim().length < 6) {
    res.status(400).json({ error: 'Authority passcode must be at least 6 characters.' });
    return;
  }

  const hashed = hashPassword(authorityPasscode.trim());
  db.prepare(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES ('gov_authority_passcode_hash', ?, datetime('now'))`
  ).run(hashed);

  res.status(201).json({ configured: true });
});

adminRouter.post('/stock-corrections/:id/review', (req, res) => {
  const id = Number(req.params.id);
  const { decision, authorityOfficerName, authorityPasscode, reviewNotes } = req.body as {
    decision?: string;
    authorityOfficerName?: string;
    authorityPasscode?: string;
    reviewNotes?: string;
  };

  if (!Number.isInteger(id) || (decision !== 'Approved' && decision !== 'Rejected')) {
    res.status(400).json({ error: 'Valid correction request ID and decision ("Approved" or "Rejected") are required.' });
    return;
  }
  if (!authorityOfficerName?.trim() || authorityOfficerName.trim().length < 2) {
    res.status(400).json({ error: 'Authorized Government Authority officer name is required.' });
    return;
  }
  if (typeof authorityPasscode !== 'string' || !authorityPasscode) {
    res.status(401).json({ error: 'Government Authority passcode is required to review stock corrections.' });
    return;
  }

  const envPasscode = process.env.GOV_AUTHORITY_PASSCODE?.trim();
  if (envPasscode) {
    if (!verifyPlainSecretConstantTime(authorityPasscode, envPasscode)) {
      res.status(401).json({ error: 'Invalid Government Authority passcode.' });
      return;
    }
  } else {
    const stored = db
      .prepare("SELECT value FROM system_settings WHERE key = 'gov_authority_passcode_hash'")
      .get() as { value: string } | undefined;
    if (!stored) {
      res.status(400).json({ error: 'Government Authority passcode not yet configured. Claim it in the Authority Panel first.' });
      return;
    }
    if (!verifyPassword(authorityPasscode, stored.value)) {
      res.status(401).json({ error: 'Invalid Government Authority passcode.' });
      return;
    }
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const corr = db.prepare('SELECT * FROM stock_correction_requests WHERE id = ?').get(id) as
      | {
          id: number;
          target_type: 'gov_allocation' | 'shop_stock_entry';
          shop_id: number;
          month_year: string;
          req_rice_kg: number;
          req_wheat_kg: number;
          req_jowar_kg: number;
          req_ragi_kg: number;
          req_sugar_kg: number;
          status: string;
        }
      | undefined;

    if (!corr) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Stock correction request not found.' });
      return;
    }
    if (corr.status !== 'Pending Authority Review') {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: `This correction request was already ${corr.status}.` });
      return;
    }

    if (decision === 'Approved') {
      if (corr.target_type === 'gov_allocation') {
        const st = db
          .prepare('SELECT * FROM shop_stock WHERE shop_id = ? AND month_year = ?')
          .get(corr.shop_id, corr.month_year) as
          | {
              allocated_rice_kg: number;
              allocated_wheat_kg: number;
              allocated_jowar_kg: number;
              allocated_ragi_kg: number;
              allocated_sugar_kg: number;
              correction_rice_kg: number;
              correction_wheat_kg: number;
              correction_jowar_kg: number;
              correction_ragi_kg: number;
              correction_sugar_kg: number;
              distributed_rice_kg: number;
              distributed_wheat_kg: number;
              distributed_jowar_kg: number;
              distributed_ragi_kg: number;
              distributed_sugar_kg: number;
            }
          | undefined;

        if (!st) {
          db.exec('ROLLBACK;');
          res.status(404).json({ error: 'Target government stock record not found.' });
          return;
        }
        if (
          corr.req_rice_kg < st.distributed_rice_kg ||
          corr.req_wheat_kg < st.distributed_wheat_kg ||
          corr.req_jowar_kg < st.distributed_jowar_kg ||
          corr.req_ragi_kg < st.distributed_ragi_kg ||
          corr.req_sugar_kg < st.distributed_sugar_kg
        ) {
          db.exec('ROLLBACK;');
          res.status(400).json({ error: 'Cannot approve correction below already distributed quantities.' });
          return;
        }

        const prevEffRice = st.allocated_rice_kg + st.correction_rice_kg;
        const prevEffWheat = st.allocated_wheat_kg + st.correction_wheat_kg;
        const prevEffJowar = st.allocated_jowar_kg + st.correction_jowar_kg;
        const prevEffRagi = st.allocated_ragi_kg + st.correction_ragi_kg;
        const prevEffSugar = st.allocated_sugar_kg + st.correction_sugar_kg;

        db.prepare(
          `UPDATE shop_stock
           SET correction_rice_kg = ?, correction_wheat_kg = ?, correction_jowar_kg = ?,
               correction_ragi_kg = ?, correction_sugar_kg = ?, updated_at = datetime('now')
           WHERE shop_id = ? AND month_year = ?`
        ).run(
          corr.req_rice_kg - st.allocated_rice_kg,
          corr.req_wheat_kg - st.allocated_wheat_kg,
          corr.req_jowar_kg - st.allocated_jowar_kg,
          corr.req_ragi_kg - st.allocated_ragi_kg,
          corr.req_sugar_kg - st.allocated_sugar_kg,
          corr.shop_id,
          corr.month_year
        );

        db.prepare(
          `INSERT INTO stock_history (
             shop_id, month_year, action_type,
             rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
             rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg,
             actor_name, actor_role, notes
           )
           VALUES (?, ?, 'Correction Approved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gov_authority', ?)`
        ).run(
          corr.shop_id,
          corr.month_year,
          corr.req_rice_kg - prevEffRice,
          corr.req_wheat_kg - prevEffWheat,
          corr.req_jowar_kg - prevEffJowar,
          corr.req_ragi_kg - prevEffRagi,
          corr.req_sugar_kg - prevEffSugar,
          corr.req_rice_kg - st.distributed_rice_kg,
          corr.req_wheat_kg - st.distributed_wheat_kg,
          corr.req_jowar_kg - st.distributed_jowar_kg,
          corr.req_ragi_kg - st.distributed_ragi_kg,
          corr.req_sugar_kg - st.distributed_sugar_kg,
          authorityOfficerName.trim(),
          `Gov Authority approved Correction #${corr.id}: ${(reviewNotes || '').trim() || 'Verified amendment'}`
        );
      } else {
        const sse = db
          .prepare('SELECT * FROM shop_stock_entries WHERE shop_id = ? AND month_year = ?')
          .get(corr.shop_id, corr.month_year) as
          | {
              rice_kg: number;
              wheat_kg: number;
              jowar_kg: number;
              ragi_kg: number;
              sugar_kg: number;
              correction_rice_kg: number;
              correction_wheat_kg: number;
              correction_jowar_kg: number;
              correction_ragi_kg: number;
              correction_sugar_kg: number;
            }
          | undefined;

        if (!sse) {
          db.exec('ROLLBACK;');
          res.status(404).json({ error: 'Target shop stock entry not found.' });
          return;
        }

        const prevEffRice = sse.rice_kg + sse.correction_rice_kg;
        const prevEffWheat = sse.wheat_kg + sse.correction_wheat_kg;
        const prevEffJowar = sse.jowar_kg + sse.correction_jowar_kg;
        const prevEffRagi = sse.ragi_kg + sse.correction_ragi_kg;
        const prevEffSugar = sse.sugar_kg + sse.correction_sugar_kg;

        db.prepare(
          `UPDATE shop_stock_entries
           SET correction_rice_kg = ?, correction_wheat_kg = ?, correction_jowar_kg = ?,
               correction_ragi_kg = ?, correction_sugar_kg = ?
           WHERE shop_id = ? AND month_year = ?`
        ).run(
          corr.req_rice_kg - sse.rice_kg,
          corr.req_wheat_kg - sse.wheat_kg,
          corr.req_jowar_kg - sse.jowar_kg,
          corr.req_ragi_kg - sse.ragi_kg,
          corr.req_sugar_kg - sse.sugar_kg,
          corr.shop_id,
          corr.month_year
        );

        db.prepare(
          `INSERT INTO stock_history (
             shop_id, month_year, action_type,
             rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
             rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg,
             actor_name, actor_role, notes
           )
           VALUES (?, ?, 'Correction Approved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gov_authority', ?)`
        ).run(
          corr.shop_id,
          corr.month_year,
          corr.req_rice_kg - prevEffRice,
          corr.req_wheat_kg - prevEffWheat,
          corr.req_jowar_kg - prevEffJowar,
          corr.req_ragi_kg - prevEffRagi,
          corr.req_sugar_kg - prevEffSugar,
          corr.req_rice_kg,
          corr.req_wheat_kg,
          corr.req_jowar_kg,
          corr.req_ragi_kg,
          corr.req_sugar_kg,
          authorityOfficerName.trim(),
          `Gov Authority approved Shop Stock Correction #${corr.id}: ${(reviewNotes || '').trim() || 'Verified amendment'}`
        );
      }
    }

    db.prepare(
      `UPDATE stock_correction_requests
       SET status = ?, reviewed_by_authority = ?, review_notes = ?, reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(decision, authorityOfficerName.trim(), (reviewNotes || '').trim(), id);

    db.exec('COMMIT;');
    res.json({ reviewed: true, decision });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Review failed.' });
  }
});

// --- DISTRIBUTION SCHEDULES (STRICTLY READ-ONLY; BLOCK MANUAL CREATE/EDIT/DELETE) ---
adminRouter.get('/schedules', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT sc.*, s.shop_code, s.name AS shop_name, d.name AS district_name,
              COALESCE(t.name, '-') AS taluk_name, v.name AS village_name
       FROM schedules sc
       JOIN shops s ON s.id = sc.shop_id
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       ORDER BY sc.distribution_date DESC, s.shop_code ASC`
    )
    .all();
  res.json({ schedules: rows });
});

adminRouter.all(['/schedules', '/schedules/:id'], (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.role,
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_ADMIN_SCHEDULE_MUTATION',
      targetType: 'schedules',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}: official distribution dates and timings cannot be manually created, edited, or deleted.`,
    });
    res.status(403).json({
      error:
        'Strict Immutability Enforcement: Official distribution dates, start/closing timings, and announcements cannot be manually created, edited, or deleted by Admins. Sync new official versions from the Government API.',
    });
    return;
  }
  next();
});

// --- SMART TOKENS & QUEUE MONITOR ---
adminRouter.get('/tokens', (req, res) => {
  const currentMonth = getCurrentMonthIST();
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : currentMonth;
  const districtId = req.query.districtId ? Number(req.query.districtId) : null;
  const shopId = req.query.shopId ? Number(req.query.shopId) : null;
  const statusFilter = typeof req.query.status === 'string' && req.query.status !== 'All' ? req.query.status : null;

  const whereClauses: string[] = ['tb.month_year = ?'];
  const params: Array<string | number> = [month];

  if (districtId && Number.isInteger(districtId)) {
    whereClauses.push('s.district_id = ?');
    params.push(districtId);
  }
  if (shopId && Number.isInteger(shopId)) {
    whereClauses.push('tb.shop_id = ?');
    params.push(shopId);
  }
  if (statusFilter) {
    whereClauses.push('tb.status = ?');
    params.push(statusFilter);
  }

  const whereSql = whereClauses.join(' AND ');

  const rawBookings = db
    .prepare(
      `SELECT tb.*, ts.distribution_date, ts.start_time, ts.end_time, ts.slot_label, ts.max_tokens,
              b.ration_card_no, b.card_type, u.full_name AS beneficiary_name, u.phone,
              s.shop_code, s.name AS shop_name, d.name AS district_name,
              COALESCE(t.name, '-') AS taluk_name, v.name AS village_name
       FROM token_bookings tb
       JOIN distribution_time_slots ts ON ts.id = tb.slot_id
       JOIN beneficiaries b ON b.id = tb.beneficiary_id
       JOIN users u ON u.id = b.user_id
       JOIN shops s ON s.id = tb.shop_id
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       WHERE ${whereSql}
       ORDER BY ts.distribution_date DESC, ts.start_time ASC, tb.token_number ASC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const bookings = rawBookings.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const slotStats = db
    .prepare(
      `SELECT ts.id AS slot_id, ts.distribution_date, ts.slot_label, ts.max_tokens, ts.status AS slot_status,
              s.shop_code, s.name AS shop_name, d.name AS district_name,
              COUNT(tb.id) AS total_bookings,
              SUM(CASE WHEN tb.status IN ('Booked', 'Waiting', 'Your Turn') THEN 1 ELSE 0 END) AS active_count,
              SUM(CASE WHEN tb.status = 'Completed' THEN 1 ELSE 0 END) AS completed_count,
              SUM(CASE WHEN tb.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_count
       FROM distribution_time_slots ts
       JOIN shops s ON s.id = ts.shop_id
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN token_bookings tb ON tb.slot_id = ts.id
       WHERE ts.month_year = ?
       GROUP BY ts.id
       ORDER BY ts.distribution_date DESC, s.shop_code ASC, ts.start_time ASC`
    )
    .all(month);

  const shopQueueConditions = db
    .prepare(
      `SELECT s.id AS shop_id, s.shop_code, s.name AS shop_name, d.name AS district_name,
              COALESCE(qs.current_serving_token, '') AS current_serving_token,
              COALESCE(qs.is_crowded, 0) AS is_crowded,
              COALESCE(qs.crowd_message, '') AS crowd_message,
              COALESCE(qs.avg_service_mins, 6) AS avg_service_mins,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status IN ('Booked', 'Waiting')) AS waiting_count,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status = 'Completed') AS completed_count,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status = 'Cancelled') AS cancelled_count
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN queue_status qs ON qs.shop_id = s.id
       ORDER BY d.name ASC, s.shop_code ASC`
    )
    .all(month, month, month);

  res.json({
    month,
    availableMonths: getAvailableMonths(),
    bookings,
    slotStats,
    shopQueueConditions,
  });
});

// --- REPORTS (RECEIVED / NOT RECEIVED / TOKENS / QUANTITIES) ---
adminRouter.get('/reports', (req, res) => {
  const currentMonth = getCurrentMonthIST();
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : currentMonth;
  const districtId = req.query.districtId ? Number(req.query.districtId) : null;
  const talukId = req.query.talukId ? Number(req.query.talukId) : null;
  const villageId = req.query.villageId ? Number(req.query.villageId) : null;
  const shopId = req.query.shopId ? Number(req.query.shopId) : null;

  const shopFilters: string[] = [];
  const filterParams: number[] = [];
  if (districtId && Number.isInteger(districtId)) {
    shopFilters.push('s.district_id = ?');
    filterParams.push(districtId);
  }
  if (talukId && Number.isInteger(talukId)) {
    shopFilters.push('s.taluk_id = ?');
    filterParams.push(talukId);
  }
  if (villageId && Number.isInteger(villageId)) {
    shopFilters.push('s.village_id = ?');
    filterParams.push(villageId);
  }
  if (shopId && Number.isInteger(shopId)) {
    shopFilters.push('s.id = ?');
    filterParams.push(shopId);
  }
  const whereClause = shopFilters.length > 0 ? `WHERE ${shopFilters.join(' AND ')}` : '';

  const shopReport = db
    .prepare(
      `SELECT s.id AS shop_id, s.shop_code, s.name AS shop_name, d.id AS district_id, d.name AS district_name,
              s.taluk_id, COALESCE(t.name, '-') AS taluk_name,
              v.id AS village_id, v.name AS village_name,
              COALESCE(st.allocated_rice_kg + st.correction_rice_kg, 0) AS allocated_rice_kg,
              COALESCE(st.distributed_rice_kg, 0) AS distributed_rice_kg,
              COALESCE(st.allocated_wheat_kg + st.correction_wheat_kg, 0) AS allocated_wheat_kg,
              COALESCE(st.distributed_wheat_kg, 0) AS distributed_wheat_kg,
              COALESCE(st.allocated_jowar_kg + st.correction_jowar_kg, 0) AS allocated_jowar_kg,
              COALESCE(st.distributed_jowar_kg, 0) AS distributed_jowar_kg,
              COALESCE(st.allocated_ragi_kg + st.correction_ragi_kg, 0) AS allocated_ragi_kg,
              COALESCE(st.distributed_ragi_kg, 0) AS distributed_ragi_kg,
              COALESCE(st.allocated_sugar_kg + st.correction_sugar_kg, 0) AS allocated_sugar_kg,
              COALESCE(st.distributed_sugar_kg, 0) AS distributed_sugar_kg,
              (SELECT COUNT(*) FROM beneficiaries b WHERE b.shop_id = s.id AND b.status = 'active') AS total_beneficiaries,
              (SELECT COUNT(*) FROM distributions dist WHERE dist.shop_id = s.id AND dist.month_year = ? AND dist.status = 'Received') AS received_count,
              (SELECT COUNT(*) FROM distributions dist WHERE dist.shop_id = s.id AND dist.month_year = ? AND dist.status = 'Not Received') AS explicit_not_received_count,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status = 'Completed') AS completed_tokens,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status IN ('Booked', 'Waiting', 'Your Turn')) AS pending_tokens,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.shop_id = s.id AND tb.month_year = ? AND tb.status = 'Cancelled') AS cancelled_tokens
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       ${whereClause}
       ORDER BY d.name ASC, s.shop_code ASC`
    )
    .all(month, month, month, month, month, month, ...filterParams) as Array<{
    shop_id: number;
    shop_code: string;
    shop_name: string;
    district_id: number;
    district_name: string;
    taluk_name: string;
    village_id: number;
    village_name: string;
    allocated_rice_kg: number;
    distributed_rice_kg: number;
    allocated_wheat_kg: number;
    distributed_wheat_kg: number;
    allocated_jowar_kg: number;
    distributed_jowar_kg: number;
    allocated_ragi_kg: number;
    distributed_ragi_kg: number;
    allocated_sugar_kg: number;
    distributed_sugar_kg: number;
    total_beneficiaries: number;
    received_count: number;
    explicit_not_received_count: number;
    completed_tokens: number;
    pending_tokens: number;
    cancelled_tokens: number;
  }>;

  const enrichedShops = shopReport.map((r) => ({
    ...r,
    not_received_count: Math.max(r.explicit_not_received_count, r.total_beneficiaries - r.received_count),
  }));

  const summary = enrichedShops.reduce(
    (acc, r) => {
      acc.total_registered_customers += r.total_beneficiaries;
      acc.received_count += r.received_count;
      acc.not_received_count += r.not_received_count;
      acc.completed_tokens += r.completed_tokens;
      acc.pending_tokens += r.pending_tokens;
      acc.cancelled_tokens += r.cancelled_tokens;
      acc.distributed_rice_kg += r.distributed_rice_kg;
      acc.distributed_wheat_kg += r.distributed_wheat_kg;
      acc.distributed_jowar_kg += r.distributed_jowar_kg;
      acc.distributed_ragi_kg += r.distributed_ragi_kg;
      acc.distributed_sugar_kg += r.distributed_sugar_kg;
      return acc;
    },
    {
      total_registered_customers: 0,
      received_count: 0,
      not_received_count: 0,
      completed_tokens: 0,
      pending_tokens: 0,
      cancelled_tokens: 0,
      distributed_rice_kg: 0,
      distributed_wheat_kg: 0,
      distributed_jowar_kg: 0,
      distributed_ragi_kg: 0,
      distributed_sugar_kg: 0,
    }
  );

  const districtMap = new Map<
    number,
    {
      district_id: number;
      district_name: string;
      total_beneficiaries: number;
      received_count: number;
      not_received_count: number;
      completed_tokens: number;
      pending_tokens: number;
      cancelled_tokens: number;
      total_distributed_kg: number;
    }
  >();

  for (const r of enrichedShops) {
    const existing = districtMap.get(r.district_id) || {
      district_id: r.district_id,
      district_name: r.district_name,
      total_beneficiaries: 0,
      received_count: 0,
      not_received_count: 0,
      completed_tokens: 0,
      pending_tokens: 0,
      cancelled_tokens: 0,
      total_distributed_kg: 0,
    };
    existing.total_beneficiaries += r.total_beneficiaries;
    existing.received_count += r.received_count;
    existing.not_received_count += r.not_received_count;
    existing.completed_tokens += r.completed_tokens;
    existing.pending_tokens += r.pending_tokens;
    existing.cancelled_tokens += r.cancelled_tokens;
    existing.total_distributed_kg +=
      r.distributed_rice_kg + r.distributed_wheat_kg + r.distributed_jowar_kg + r.distributed_ragi_kg + r.distributed_sugar_kg;
    districtMap.set(r.district_id, existing);
  }

  res.json({
    month,
    availableMonths: getAvailableMonths(),
    summary,
    districtReport: Array.from(districtMap.values()),
    shopReport: enrichedShops,
  });
});

// --- FEEDBACK & COMPLAINTS ---
adminRouter.get('/feedback', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT f.*, u.full_name AS beneficiary_name, b.ration_card_no, s.shop_code, s.name AS shop_name, d.name AS district_name
       FROM feedback f
       JOIN beneficiaries b ON b.id = f.beneficiary_id
       JOIN users u ON u.id = b.user_id
       JOIN shops s ON s.id = f.shop_id
       JOIN districts d ON d.id = s.district_id
       ORDER BY f.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const maskedFeedback = rows.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const shopAverages = db
    .prepare(
      `SELECT s.id AS shop_id, s.shop_code, s.name AS shop_name, d.name AS district_name,
              COUNT(f.id) AS total_reviews,
              ROUND(COALESCE(AVG(f.rating), 0), 1) AS avg_overall,
              ROUND(COALESCE(AVG(f.service_rating), 0), 1) AS avg_service,
              ROUND(COALESCE(AVG(f.queue_rating), 0), 1) AS avg_queue
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN feedback f ON f.shop_id = s.id
       GROUP BY s.id
       ORDER BY total_reviews DESC, avg_overall DESC, s.shop_code ASC`
    )
    .all();

  res.json({ feedback: maskedFeedback, shopAverages });
});

adminRouter.patch('/feedback/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, adminResponse } = req.body as { status?: string; adminResponse?: string };
  if (!Number.isInteger(id) || (status !== 'Open' && status !== 'In Review' && status !== 'Resolved')) {
    res.status(400).json({ error: 'Valid feedback ID and status are required.' });
    return;
  }
  const result = db
    .prepare("UPDATE feedback SET status = ?, admin_response = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, (adminResponse || '').trim(), id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Feedback entry not found.' });
    return;
  }
  res.json({ updated: true });
});
