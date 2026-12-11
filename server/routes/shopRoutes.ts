import { Router } from 'express';
import {
  db,
  getCurrentMonthIST,
  getCycleMonthsIST,
  getTodayDateIST,
} from '../db.ts';
import { requireAuth, requireRole } from '../auth.ts';
import { getGovConnectionStatusSync } from '../services/karnatakaGovService.ts';
import { isValidMonthString } from '../utils/dateIST.ts';
import { logAudit, maskRationCardNo } from '../utils/securityHelpers.ts';

export const shopRouter = Router();

shopRouter.use(requireAuth, requireRole('shop_owner'));

function getShopAvailableMonths(shopId: number): string[] {
  const { cycleMonths } = getCycleMonthsIST();
  const dbMonths = db
    .prepare(
      `SELECT month_year FROM shop_stock WHERE shop_id = ?
       UNION
       SELECT month_year FROM official_distribution_records WHERE shop_id = ?`
    )
    .all(shopId, shopId) as Array<{ month_year: string }>;
  const set = new Set<string>([...cycleMonths, ...dbMonths.map((m) => m.month_year)]);
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

function getShopOfficialForwards(shopId: number) {
  return db
    .prepare(
      `SELECT asf.id AS admin_forward_id,
              asf.official_record_id,
              asf.version_number,
              asf.month_year,
              asf.gov_source_ref,
              asf.forwarded_at AS admin_forwarded_at,
              asf.forwarded_by_name AS admin_forwarded_by,
              odr.gov_source_name,
              odr.distribution_date,
              odr.start_time,
              odr.end_time,
              odr.rice_kg,
              odr.wheat_kg,
              odr.jowar_kg,
              odr.ragi_kg,
              odr.sugar_kg,
              odr.announcement,
              odr.verification_status,
              odr.retrieved_at,
              d.name AS district_name,
              t.name AS taluk_name,
              v.name AS village_name,
              s.shop_code,
              s.name AS shop_name,
              scf.id AS shop_forward_id,
              scf.forwarded_at AS shop_forwarded_at,
              scf.forwarded_by_name AS shop_forwarded_by,
              COALESCE(scf.recipient_count, 0) AS recipient_count,
              (SELECT COUNT(*) FROM customer_forward_deliveries cfd
               JOIN notifications n ON n.id = cfd.notification_id
               WHERE cfd.shop_forward_id = scf.id AND n.is_read = 1) AS read_count
       FROM admin_shop_forwards asf
       JOIN official_distribution_records odr ON odr.id = asf.official_record_id
       JOIN districts d ON d.id = odr.district_id
       JOIN taluks t ON t.id = odr.taluk_id
       JOIN villages v ON v.id = odr.village_id
       JOIN shops s ON s.id = odr.shop_id
       LEFT JOIN shop_customer_forwards scf ON scf.admin_forward_id = asf.id AND scf.shop_id = asf.shop_id
       WHERE asf.shop_id = ?
       ORDER BY asf.forwarded_at DESC, asf.id DESC`
    )
    .all(shopId);
}

function getCustomerDeliveryLogs(shopId: number) {
  const rows = db
    .prepare(
      `SELECT cfd.id, cfd.delivered_at, cfd.official_record_id,
              odr.month_year, odr.version_number, odr.gov_source_ref,
              u.full_name AS customer_name, b.ration_card_no, b.card_type,
              n.is_read, n.title AS notification_title
       FROM customer_forward_deliveries cfd
       JOIN shop_customer_forwards scf ON scf.id = cfd.shop_forward_id
       JOIN official_distribution_records odr ON odr.id = cfd.official_record_id
       JOIN beneficiaries b ON b.id = cfd.beneficiary_id
       JOIN users u ON u.id = b.user_id
       JOIN notifications n ON n.id = cfd.notification_id
       WHERE scf.shop_id = ?
       ORDER BY cfd.delivered_at DESC, cfd.id DESC
       LIMIT 100`
    )
    .all(shopId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));
}

shopRouter.get('/dashboard', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned to this owner account.' });
    return;
  }

  const currentMonth = getCurrentMonthIST();
  const todayDate = getTodayDateIST();
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : currentMonth;

  const shop = db
    .prepare(
      `SELECT s.*, d.name AS district_name, d.code AS district_code,
              COALESCE(t.name, '-') AS taluk_name,
              v.name AS village_name, v.pincode
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       WHERE s.id = ?`
    )
    .get(shopId);

  const stock = db
    .prepare(
      `SELECT COALESCE(month_year, ?) AS month_year,
              CASE WHEN id IS NOT NULL THEN 1 ELSE 0 END AS is_gov_submitted,
              COALESCE(allocated_rice_kg, 0) AS orig_allocated_rice_kg,
              COALESCE(allocated_wheat_kg, 0) AS orig_allocated_wheat_kg,
              COALESCE(allocated_jowar_kg, 0) AS orig_allocated_jowar_kg,
              COALESCE(allocated_ragi_kg, 0) AS orig_allocated_ragi_kg,
              COALESCE(allocated_sugar_kg, 0) AS orig_allocated_sugar_kg,
              COALESCE(allocated_rice_kg + correction_rice_kg, 0) AS allocated_rice_kg,
              COALESCE(allocated_wheat_kg + correction_wheat_kg, 0) AS allocated_wheat_kg,
              COALESCE(allocated_jowar_kg + correction_jowar_kg, 0) AS allocated_jowar_kg,
              COALESCE(allocated_ragi_kg + correction_ragi_kg, 0) AS allocated_ragi_kg,
              COALESCE(allocated_sugar_kg + correction_sugar_kg, 0) AS allocated_sugar_kg,
              COALESCE(distributed_rice_kg, 0) AS distributed_rice_kg,
              COALESCE(distributed_wheat_kg, 0) AS distributed_wheat_kg,
              COALESCE(distributed_jowar_kg, 0) AS distributed_jowar_kg,
              COALESCE(distributed_ragi_kg, 0) AS distributed_ragi_kg,
              COALESCE(distributed_sugar_kg, 0) AS distributed_sugar_kg,
              submitted_by_name,
              submitted_at,
              updated_at
       FROM shop_stock
       WHERE shop_id = ? AND month_year = ?`
    )
    .get(month, shopId, month) || {
    month_year: month,
    is_gov_submitted: 0,
    orig_allocated_rice_kg: 0,
    orig_allocated_wheat_kg: 0,
    orig_allocated_jowar_kg: 0,
    orig_allocated_ragi_kg: 0,
    orig_allocated_sugar_kg: 0,
    allocated_rice_kg: 0,
    allocated_wheat_kg: 0,
    allocated_jowar_kg: 0,
    allocated_ragi_kg: 0,
    allocated_sugar_kg: 0,
    distributed_rice_kg: 0,
    distributed_wheat_kg: 0,
    distributed_jowar_kg: 0,
    distributed_ragi_kg: 0,
    distributed_sugar_kg: 0,
    submitted_by_name: null,
    submitted_at: null,
    updated_at: null,
  };

  const shopEntry = db
    .prepare(
      `SELECT id, month_year,
              rice_kg AS orig_rice_kg, wheat_kg AS orig_wheat_kg, jowar_kg AS orig_jowar_kg,
              ragi_kg AS orig_ragi_kg, sugar_kg AS orig_sugar_kg,
              (rice_kg + correction_rice_kg) AS rice_kg,
              (wheat_kg + correction_wheat_kg) AS wheat_kg,
              (jowar_kg + correction_jowar_kg) AS jowar_kg,
              (ragi_kg + correction_ragi_kg) AS ragi_kg,
              (sugar_kg + correction_sugar_kg) AS sugar_kg,
              remarks, submitted_by_name, submitted_at
       FROM shop_stock_entries
       WHERE shop_id = ? AND month_year = ?`
    )
    .get(shopId, month) || null;

  const correctionRequests = db
    .prepare(
      `SELECT * FROM stock_correction_requests
       WHERE shop_id = ?
       ORDER BY requested_at DESC, id DESC
       LIMIT 30`
    )
    .all(shopId);

  const rawBeneficiaries = db
    .prepare(
      `SELECT b.id, b.ration_card_no, b.card_type, b.family_members,
              b.monthly_rice_kg, b.monthly_wheat_kg, b.monthly_jowar_kg, b.monthly_ragi_kg, b.monthly_sugar_kg, b.status,
              u.full_name, u.phone, u.email,
              dist.id AS distribution_id,
              dist.status AS distribution_status,
              dist.rice_kg AS issued_rice_kg,
              dist.wheat_kg AS issued_wheat_kg,
              dist.jowar_kg AS issued_jowar_kg,
              dist.ragi_kg AS issued_ragi_kg,
              dist.sugar_kg AS issued_sugar_kg,
              dist.remarks AS distribution_remarks,
              dist.distributed_at
       FROM beneficiaries b
       JOIN users u ON u.id = b.user_id
       LEFT JOIN distributions dist ON dist.beneficiary_id = b.id AND dist.month_year = ?
       WHERE b.shop_id = ?
       ORDER BY
         CASE WHEN dist.status IS NULL THEN 0 WHEN dist.status = 'Not Received' THEN 1 ELSE 2 END,
         u.full_name ASC`
    )
    .all(month, shopId) as Array<Record<string, unknown>>;

  const beneficiaries = rawBeneficiaries.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const rawQueue = db
    .prepare(
      `SELECT q.id, q.token_number, q.queue_date, q.status, q.created_at,
              b.id AS beneficiary_id, b.ration_card_no, b.card_type, u.full_name
       FROM queue_tokens q
       JOIN beneficiaries b ON b.id = q.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE q.shop_id = ? AND q.queue_date = ?
       ORDER BY q.token_number ASC`
    )
    .all(shopId, todayDate) as Array<Record<string, unknown>>;

  const queue = rawQueue.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const schedules = db
    .prepare('SELECT * FROM schedules WHERE shop_id = ? ORDER BY distribution_date DESC')
    .all(shopId);

  const timeSlots = db
    .prepare(
      `SELECT ts.*,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.slot_id = ts.id AND tb.status != 'Cancelled') AS booked_count,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.slot_id = ts.id AND tb.status = 'Completed') AS completed_count,
              (SELECT COUNT(*) FROM token_bookings tb WHERE tb.slot_id = ts.id AND tb.status = 'Cancelled') AS cancelled_count
       FROM distribution_time_slots ts
       WHERE ts.shop_id = ?
       ORDER BY ts.distribution_date DESC, ts.start_time ASC`
    )
    .all(shopId) as Array<{
    id: number;
    max_tokens: number;
    booked_count: number;
    [key: string]: unknown;
  }>;

  const rawTokenBookings = db
    .prepare(
      `SELECT tb.*, ts.distribution_date, ts.start_time, ts.end_time, ts.slot_label,
              b.ration_card_no, b.card_type, u.full_name, u.phone
       FROM token_bookings tb
       JOIN distribution_time_slots ts ON ts.id = tb.slot_id
       JOIN beneficiaries b ON b.id = tb.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE tb.shop_id = ?
       ORDER BY ts.distribution_date DESC, ts.start_time ASC, tb.token_number ASC`
    )
    .all(shopId) as Array<Record<string, unknown>>;

  const tokenBookings = rawTokenBookings.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const queueStatus = (db.prepare('SELECT * FROM queue_status WHERE shop_id = ?').get(shopId) as
    | {
        shop_id: number;
        current_serving_token: string;
        is_crowded: number;
        crowd_message: string;
        avg_service_mins: number;
        updated_at: string;
      }
    | undefined) || {
    shop_id: shopId,
    current_serving_token: '',
    is_crowded: 0,
    crowd_message: '',
    avg_service_mins: 6,
    updated_at: '',
  };

  const monthlyReport = buildShopMonthlyReport(shopId, month);

  const rawRecentDist = db
    .prepare(
      `SELECT dist.*, u.full_name AS beneficiary_name, b.ration_card_no, b.card_type
       FROM distributions dist
       JOIN beneficiaries b ON b.id = dist.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE dist.shop_id = ?
       ORDER BY dist.distributed_at DESC
       LIMIT 20`
    )
    .all(shopId) as Array<Record<string, unknown>>;

  const recentDistributions = rawRecentDist.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  const stockHistory = db
    .prepare('SELECT * FROM stock_history WHERE shop_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(shopId);

  const officialForwards = getShopOfficialForwards(shopId);
  const customerDeliveries = getCustomerDeliveryLogs(shopId);
  const shopNotifications = db
    .prepare(
      `SELECT * FROM notifications
       WHERE shop_id = ? AND recipient_role = 'shop_owner'
       ORDER BY created_at DESC, id DESC
       LIMIT 25`
    )
    .all(shopId);

  const rawFeedback = db
    .prepare(
      `SELECT f.id, f.feedback_type, f.rating, f.service_rating, f.queue_rating,
              f.category, f.subject, f.message, f.status, f.admin_response, f.created_at,
              u.full_name AS customer_name, b.ration_card_no, b.card_type
       FROM feedback f
       JOIN beneficiaries b ON b.id = f.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE f.shop_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(shopId) as Array<Record<string, unknown>>;

  const customerFeedback = rawFeedback.map((f) => ({
    ...f,
    ration_card_no: maskRationCardNo(String(f.ration_card_no || '')),
  }));

  const ratingStats = (db
    .prepare(
      `SELECT COUNT(*) AS total_reviews,
              COALESCE(ROUND(AVG(rating), 1), 5.0) AS avg_rating,
              COALESCE(ROUND(AVG(service_rating), 1), 5.0) AS avg_service_rating,
              COALESCE(ROUND(AVG(queue_rating), 1), 5.0) AS avg_queue_rating
       FROM feedback
       WHERE shop_id = ?`
    )
    .get(shopId) || {
      total_reviews: 0,
      avg_rating: 5.0,
      avg_service_rating: 5.0,
      avg_queue_rating: 5.0,
    }) as {
      total_reviews: number;
      avg_rating: number;
      avg_service_rating: number;
      avg_queue_rating: number;
    };

  res.json({
    month,
    currentMonth,
    today: todayDate,
    availableMonths: getShopAvailableMonths(shopId),
    govConnection: getGovConnectionStatusSync(),
    shop,
    stock,
    shopEntry,
    correctionRequests,
    beneficiaries,
    queue,
    schedules,
    timeSlots: timeSlots.map((sl) => ({
      ...sl,
      remaining_slots: Math.max(0, sl.max_tokens - sl.booked_count),
    })),
    tokenBookings,
    queueStatus,
    monthlyReport,
    recentDistributions,
    stockHistory,
    officialForwards,
    customerDeliveries,
    shopNotifications,
    customerFeedback,
    ratingStats,
  });
});

shopRouter.get('/feedback', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(404).json({ error: 'Assigned Fair Price Shop not found.' });
    return;
  }

  const rawFeedback = db
    .prepare(
      `SELECT f.id, f.feedback_type, f.rating, f.service_rating, f.queue_rating,
              f.category, f.subject, f.message, f.status, f.admin_response, f.created_at,
              u.full_name AS customer_name, b.ration_card_no, b.card_type
       FROM feedback f
       JOIN beneficiaries b ON b.id = f.beneficiary_id
       JOIN users u ON u.id = b.user_id
       WHERE f.shop_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(shopId) as Array<Record<string, unknown>>;

  const feedback = rawFeedback.map((f) => ({
    ...f,
    ration_card_no: maskRationCardNo(String(f.ration_card_no || '')),
  }));

  const stats = (db
    .prepare(
      `SELECT COUNT(*) AS total_reviews,
              COALESCE(ROUND(AVG(rating), 1), 5.0) AS avg_rating,
              COALESCE(ROUND(AVG(service_rating), 1), 5.0) AS avg_service_rating,
              COALESCE(ROUND(AVG(queue_rating), 1), 5.0) AS avg_queue_rating
       FROM feedback
       WHERE shop_id = ?`
    )
    .get(shopId) || {
      total_reviews: 0,
      avg_rating: 5.0,
      avg_service_rating: 5.0,
      avg_queue_rating: 5.0,
    }) as {
      total_reviews: number;
      avg_rating: number;
      avg_service_rating: number;
      avg_queue_rating: number;
    };

  res.json({ feedback, stats });
});

function buildShopMonthlyReport(shopId: number, month: string) {
  const summary = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM beneficiaries WHERE shop_id = ? AND status = 'active') AS total_registered_customers,
        (SELECT COUNT(*) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS received_count,
        (SELECT COUNT(*) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Not Received') AS explicit_not_received_count,
        (SELECT COUNT(*) FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status = 'Completed') AS completed_tokens,
        (SELECT COUNT(*) FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status IN ('Booked', 'Waiting', 'Your Turn')) AS pending_tokens,
        (SELECT COUNT(*) FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status = 'Cancelled') AS cancelled_tokens,
        (SELECT COALESCE(SUM(rice_kg), 0) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS distributed_rice_kg,
        (SELECT COALESCE(SUM(wheat_kg), 0) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS distributed_wheat_kg,
        (SELECT COALESCE(SUM(jowar_kg), 0) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS distributed_jowar_kg,
        (SELECT COALESCE(SUM(ragi_kg), 0) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS distributed_ragi_kg,
        (SELECT COALESCE(SUM(sugar_kg), 0) FROM distributions WHERE shop_id = ? AND month_year = ? AND status = 'Received') AS distributed_sugar_kg`
    )
    .get(
      shopId,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month,
      shopId,
      month
    ) as {
    total_registered_customers: number;
    received_count: number;
    explicit_not_received_count: number;
    completed_tokens: number;
    pending_tokens: number;
    cancelled_tokens: number;
    distributed_rice_kg: number;
    distributed_wheat_kg: number;
    distributed_jowar_kg: number;
    distributed_ragi_kg: number;
    distributed_sugar_kg: number;
  };

  const notReceivedCount = Math.max(
    summary.explicit_not_received_count,
    summary.total_registered_customers - summary.received_count
  );

  const rawCustomerRows = db
    .prepare(
      `SELECT b.id, b.ration_card_no, b.card_type, u.full_name, u.phone,
              COALESCE(dist.status, 'Not Received') AS delivery_status,
              COALESCE(dist.rice_kg, 0) AS rice_kg,
              COALESCE(dist.wheat_kg, 0) AS wheat_kg,
              COALESCE(dist.jowar_kg, 0) AS jowar_kg,
              COALESCE(dist.ragi_kg, 0) AS ragi_kg,
              COALESCE(dist.sugar_kg, 0) AS sugar_kg,
              (SELECT tb.token_code FROM token_bookings tb WHERE tb.beneficiary_id = b.id AND tb.month_year = ? ORDER BY tb.id DESC LIMIT 1) AS token_code,
              (SELECT tb.status FROM token_bookings tb WHERE tb.beneficiary_id = b.id AND tb.month_year = ? ORDER BY tb.id DESC LIMIT 1) AS token_status
       FROM beneficiaries b
       JOIN users u ON u.id = b.user_id
       LEFT JOIN distributions dist ON dist.beneficiary_id = b.id AND dist.month_year = ?
       WHERE b.shop_id = ? AND b.status = 'active'
       ORDER BY delivery_status ASC, u.full_name ASC`
    )
    .all(month, month, month, shopId) as Array<Record<string, unknown>>;

  const customerRows = rawCustomerRows.map((row) => ({
    ...row,
    ration_card_no: maskRationCardNo(String(row.ration_card_no || '')),
  }));

  return {
    month,
    total_registered_customers: summary.total_registered_customers,
    received_count: summary.received_count,
    not_received_count: notReceivedCount,
    completed_tokens: summary.completed_tokens,
    pending_tokens: summary.pending_tokens,
    cancelled_tokens: summary.cancelled_tokens,
    distributed_rice_kg: summary.distributed_rice_kg,
    distributed_wheat_kg: summary.distributed_wheat_kg,
    distributed_jowar_kg: summary.distributed_jowar_kg,
    distributed_ragi_kg: summary.distributed_ragi_kg,
    distributed_sugar_kg: summary.distributed_sugar_kg,
    customerRows,
  };
}

// --- STRICT READ-ONLY / NO-EDIT / NO-DELETE BACKEND GUARDS ---
shopRouter.all(['/gov-stock', '/gov-stock/:id', '/official-records', '/official-records/:id'], (req, res) => {
  logAudit({
    actorUserId: req.authUser!.id,
    actorRole: 'shop_owner',
    actorName: req.authUser!.full_name,
    action: 'BLOCKED_SHOP_OFFICIAL_MUTATION',
    targetType: 'official_distribution_records',
    targetId: req.params.id || '',
    details: `Blocked ${req.method} ${req.originalUrl}: Shop Owners have strictly read-only access to official government allocations.`,
  });
  res.status(403).json({
    error:
      'Shop Owners have strictly read-only access to official government stock and cannot create, edit, or delete government allocations.',
  });
});

shopRouter.all(['/schedules', '/schedules/:id'], (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: 'shop_owner',
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_SHOP_SCHEDULE_MUTATION',
      targetType: 'schedules',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}: Shop Owners cannot create, edit, or delete distribution dates, timings, or official announcements.`,
    });
    res.status(403).json({
      error:
        'Strict Immutability Enforcement: Shop Owners cannot manually create, modify, or delete official distribution dates, start/closing timings, or announcements. Forward the official Admin-dispatched record instead.',
    });
    return;
  }
  next();
});

shopRouter.all(['/official-forwards/:id'], (req, res, next) => {
  if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: 'shop_owner',
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_SHOP_FORWARD_MUTATION',
      targetType: 'admin_shop_forwards',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}: Forwarded official records cannot be altered or deleted.`,
    });
    res.status(403).json({
      error: 'Forwarded official government records cannot be modified or deleted by Shop Owners.',
    });
    return;
  }
  next();
});

shopRouter.all(['/stock', '/stock/:id', '/stock-entry/:id'], (req, res, next) => {
  if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE' || req.method === 'POST') {
    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: 'shop_owner',
      actorName: req.authUser!.full_name,
      action: 'BLOCKED_SHOP_STOCK_MUTATION',
      targetType: 'shop_stock',
      targetId: req.params.id || '',
      details: `Blocked ${req.method} ${req.originalUrl}.`,
    });
    res.status(403).json({
      error:
        'Submitted stock records are permanently read-only and cannot be edited or deleted. Use Request Stock Correction instead.',
    });
    return;
  }
  next();
});

// --- OFFICIAL ADMIN -> SHOP -> CUSTOMER FORWARDING ---
shopRouter.get('/official-forwards', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }
  res.json({
    officialForwards: getShopOfficialForwards(shopId),
    customerDeliveries: getCustomerDeliveryLogs(shopId),
  });
});

shopRouter.post('/official-forward', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }

  const { adminForwardId } = req.body as { adminForwardId?: number };
  const fwdId = Number(adminForwardId);
  if (!Number.isInteger(fwdId) || fwdId <= 0) {
    res.status(400).json({ error: 'Valid admin forward ID is required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const adminFwd = db
      .prepare(
        `SELECT asf.*, odr.village_id, odr.distribution_date, odr.start_time, odr.end_time,
                odr.rice_kg, odr.wheat_kg, odr.jowar_kg, odr.ragi_kg, odr.sugar_kg,
                odr.announcement, odr.verification_status, odr.gov_source_name,
                s.shop_code, s.name AS shop_name
         FROM admin_shop_forwards asf
         JOIN official_distribution_records odr ON odr.id = asf.official_record_id
         JOIN shops s ON s.id = asf.shop_id
         WHERE asf.id = ? AND asf.shop_id = ?`
      )
      .get(fwdId, shopId) as
      | {
          id: number;
          official_record_id: number;
          version_number: number;
          shop_id: number;
          month_year: string;
          gov_source_ref: string;
          village_id: number;
          distribution_date: string;
          start_time: string;
          end_time: string;
          rice_kg: number;
          wheat_kg: number;
          jowar_kg: number;
          ragi_kg: number;
          sugar_kg: number;
          announcement: string;
          verification_status: string;
          gov_source_name: string;
          shop_code: string;
          shop_name: string;
        }
      | undefined;

    if (!adminFwd) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Official Admin dispatch not found for your assigned ration shop.' });
      return;
    }

    const dupForward = db
      .prepare('SELECT id FROM shop_customer_forwards WHERE admin_forward_id = ? AND shop_id = ?')
      .get(adminFwd.id, shopId) as { id: number } | undefined;

    if (dupForward) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Duplicate forward blocked: Version v${adminFwd.version_number} (${adminFwd.gov_source_ref}) was already forwarded to your customers.`,
      });
      return;
    }

    const eligibleBeneficiaries = db
      .prepare(
        `SELECT id FROM beneficiaries
         WHERE shop_id = ? AND village_id = ? AND status = 'active'
         ORDER BY id ASC`
      )
      .all(shopId, adminFwd.village_id) as Array<{ id: number }>;

    const shopFwdRes = db
      .prepare(
        `INSERT INTO shop_customer_forwards
         (admin_forward_id, official_record_id, version_number, shop_id, village_id, month_year, gov_source_ref,
          forwarded_by_user_id, forwarded_by_name, recipient_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        adminFwd.id,
        adminFwd.official_record_id,
        adminFwd.version_number,
        shopId,
        adminFwd.village_id,
        adminFwd.month_year,
        adminFwd.gov_source_ref,
        req.authUser!.id,
        req.authUser!.full_name,
        eligibleBeneficiaries.length
      );
    const shopForwardId = Number(shopFwdRes.lastInsertRowid);

    const insNotif = db.prepare(
      `INSERT INTO notifications
       (shop_id, beneficiary_id, recipient_role, official_record_id, notif_type, title, message)
       VALUES (?, ?, 'customer', ?, 'forward', ?, ?)`
    );
    const insDelivery = db.prepare(
      `INSERT INTO customer_forward_deliveries
       (shop_forward_id, official_record_id, beneficiary_id, notification_id)
       VALUES (?, ?, ?, ?)`
    );
    const checkExistingDelivery = db.prepare(
      'SELECT id FROM customer_forward_deliveries WHERE official_record_id = ? AND beneficiary_id = ?'
    );

    const statusTag = adminFwd.verification_status === 'Verified' ? 'Official Verified Feed' : 'Demonstration Baseline';
    const notifTitle = `Ration Distribution Notice (${adminFwd.month_year} • ${adminFwd.shop_code} v${adminFwd.version_number})`;
    const notifBody = `[${statusTag} | Ref: ${adminFwd.gov_source_ref}] Date: ${adminFwd.distribution_date}, Time: ${adminFwd.start_time}–${adminFwd.end_time}. Shop Allocation: Rice ${adminFwd.rice_kg} kg, Wheat ${adminFwd.wheat_kg} kg, Jowar ${adminFwd.jowar_kg} kg, Ragi ${adminFwd.ragi_kg} kg, Sugar ${adminFwd.sugar_kg} kg. ${adminFwd.announcement}`;

    let deliveredCount = 0;
    for (const ben of eligibleBeneficiaries) {
      const alreadyDelivered = checkExistingDelivery.get(adminFwd.official_record_id, ben.id);
      if (alreadyDelivered) continue;

      const notifRes = insNotif.run(shopId, ben.id, adminFwd.official_record_id, notifTitle, notifBody);
      insDelivery.run(shopForwardId, adminFwd.official_record_id, ben.id, Number(notifRes.lastInsertRowid));
      deliveredCount += 1;
    }

    db.prepare(
      `UPDATE notifications
       SET is_read = 1
       WHERE shop_id = ? AND recipient_role = 'shop_owner' AND official_record_id = ?`
    ).run(shopId, adminFwd.official_record_id);

    db.exec('COMMIT;');

    logAudit({
      actorUserId: req.authUser!.id,
      actorRole: 'shop_owner',
      actorName: req.authUser!.full_name,
      action: 'SHOP_FORWARDED_TO_CUSTOMERS',
      targetType: 'shop_customer_forwards',
      targetId: shopForwardId,
      details: `Forwarded official record #${adminFwd.official_record_id} (v${adminFwd.version_number}) unmodified to ${deliveredCount} active mapped customers in shop ${shopId}.`,
    });

    res.status(201).json({
      shopForwardId,
      recipientCount: deliveredCount,
    });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to forward official details to customers.' });
  }
});

shopRouter.patch('/notifications/read', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }
  db.prepare(
    "UPDATE notifications SET is_read = 1 WHERE shop_id = ? AND recipient_role = 'shop_owner'"
  ).run(shopId);
  res.json({ updated: true });
});

shopRouter.get('/stock', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }
  const stockHistory = db
    .prepare('SELECT * FROM shop_stock WHERE shop_id = ? ORDER BY month_year DESC')
    .all(shopId);
  const ledger = db
    .prepare('SELECT * FROM stock_history WHERE shop_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(shopId);
  res.json({ stockHistory, ledger });
});

// Shop Owner physical stock receipt entry (once per shop & month, permanently immutable)
shopRouter.post('/stock-entry', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned to this owner.' });
    return;
  }

  const { monthYear, riceKg, wheatKg, jowarKg, ragiKg, sugarKg, remarks } = req.body as {
    monthYear?: string;
    riceKg?: number;
    wheatKg?: number;
    jowarKg?: number;
    ragiKg?: number;
    sugarKg?: number;
    remarks?: string;
  };

  const month = isValidMonthString(monthYear) ? monthYear : getCurrentMonthIST();
  const rice = Number(riceKg);
  const wheat = Number(wheatKg);
  const jowar = Number(jowarKg);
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
    res.status(400).json({ error: 'All stock quantities must be valid non-negative numbers.' });
    return;
  }

  if (rice + wheat + jowar + ragi + sugar <= 0) {
    res.status(400).json({ error: 'At least one commodity quantity must be greater than zero.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT id FROM shop_stock_entries WHERE shop_id = ? AND month_year = ?')
      .get(shopId, month) as { id: number } | undefined;

    if (existing) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Duplicate entry blocked: Shop stock receipt for ${month} is already submitted and permanently read-only. Use Request Stock Correction instead.`,
      });
      return;
    }

    db.prepare(
      `INSERT INTO shop_stock_entries (
         shop_id, month_year, rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, remarks,
         submitted_by_user_id, submitted_by_name, submitted_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    ).run(
      shopId,
      month,
      rice,
      wheat,
      jowar,
      ragi,
      sugar,
      (remarks || '').trim(),
      req.authUser!.id,
      req.authUser!.full_name
    );

    db.prepare(
      `INSERT INTO stock_history (
         shop_id, month_year, action_type,
         rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
         rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg,
         actor_name, actor_role, notes
       )
       VALUES (?, ?, 'Shop Verified', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'shop_owner', ?)`
    ).run(
      shopId,
      month,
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
      `Shop Owner submitted immutable physical stock receipt for ${month}${(remarks || '').trim() ? ` · ${(remarks || '').trim()}` : ''}`
    );

    db.exec('COMMIT;');
    res.status(201).json({ created: true });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not save shop stock entry.' });
  }
});

shopRouter.post('/stock-corrections', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }

  const { targetType, monthYear, reqRiceKg, reqWheatKg, reqJowarKg, reqRagiKg, reqSugarKg, reason } = req.body as {
    targetType?: string;
    monthYear?: string;
    reqRiceKg?: number;
    reqWheatKg?: number;
    reqJowarKg?: number;
    reqRagiKg?: number;
    reqSugarKg?: number;
    reason?: string;
  };

  const cleanType = targetType === 'gov_allocation' ? 'gov_allocation' : 'shop_stock_entry';
  const month = isValidMonthString(monthYear) ? monthYear : getCurrentMonthIST();
  const rice = Number(reqRiceKg);
  const wheat = Number(reqWheatKg);
  const jowar = Number(reqJowarKg);
  const ragi = Number(reqRagiKg ?? 0);
  const sugar = Number(reqSugarKg ?? 0);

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
    sugar < 0 ||
    !reason?.trim() ||
    reason.trim().length < 5
  ) {
    res.status(400).json({ error: 'Valid non-negative quantities and correction reason (min 5 chars) are required.' });
    return;
  }

  let origRice = 0;
  let origWheat = 0;
  let origJowar = 0;
  let origRagi = 0;
  let origSugar = 0;

  if (cleanType === 'gov_allocation') {
    const row = db.prepare('SELECT * FROM shop_stock WHERE shop_id = ? AND month_year = ?').get(shopId, month) as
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
        }
      | undefined;
    if (!row) {
      res.status(404).json({ error: `No government stock record exists for ${month}.` });
      return;
    }
    origRice = row.allocated_rice_kg + row.correction_rice_kg;
    origWheat = row.allocated_wheat_kg + row.correction_wheat_kg;
    origJowar = row.allocated_jowar_kg + row.correction_jowar_kg;
    origRagi = row.allocated_ragi_kg + row.correction_ragi_kg;
    origSugar = row.allocated_sugar_kg + row.correction_sugar_kg;
  } else {
    const row = db
      .prepare('SELECT * FROM shop_stock_entries WHERE shop_id = ? AND month_year = ?')
      .get(shopId, month) as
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
    if (!row) {
      res.status(404).json({ error: `No submitted shop stock entry exists for ${month}.` });
      return;
    }
    origRice = row.rice_kg + row.correction_rice_kg;
    origWheat = row.wheat_kg + row.correction_wheat_kg;
    origJowar = row.jowar_kg + row.correction_jowar_kg;
    origRagi = row.ragi_kg + row.correction_ragi_kg;
    origSugar = row.sugar_kg + row.correction_sugar_kg;
  }

  const result = db
    .prepare(
      `INSERT INTO stock_correction_requests (
         target_type, shop_id, month_year,
         orig_rice_kg, orig_wheat_kg, orig_jowar_kg, orig_ragi_kg, orig_sugar_kg,
         req_rice_kg, req_wheat_kg, req_jowar_kg, req_ragi_kg, req_sugar_kg,
         reason, requested_by_user_id, requested_by_name, requested_by_role, status
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'shop_owner', 'Pending Authority Review')`
    )
    .run(
      cleanType,
      shopId,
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

shopRouter.post('/distribute', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned to this owner.' });
    return;
  }

  const { beneficiaryId, monthYear, status, riceKg, wheatKg, jowarKg, ragiKg, sugarKg, remarks } = req.body as {
    beneficiaryId?: number;
    monthYear?: string;
    status?: string;
    riceKg?: number;
    wheatKg?: number;
    jowarKg?: number;
    ragiKg?: number;
    sugarKg?: number;
    remarks?: string;
  };

  const bId = Number(beneficiaryId);
  const month = isValidMonthString(monthYear) ? monthYear : getCurrentMonthIST();
  const todayDate = getTodayDateIST();
  if (!Number.isInteger(bId) || (status !== 'Received' && status !== 'Not Received')) {
    res.status(400).json({ error: 'Valid beneficiary and status ("Received" or "Not Received") are required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const beneficiary = db
      .prepare(
        `SELECT b.*, u.full_name AS beneficiary_name
         FROM beneficiaries b
         JOIN users u ON u.id = b.user_id
         WHERE b.id = ? AND b.shop_id = ?`
      )
      .get(bId, shopId) as
      | {
          id: number;
          status: string;
          beneficiary_name: string;
          ration_card_no: string;
          monthly_rice_kg: number;
          monthly_wheat_kg: number;
          monthly_jowar_kg: number;
          monthly_ragi_kg: number;
          monthly_sugar_kg: number;
        }
      | undefined;

    if (!beneficiary) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Beneficiary is not assigned to your ration shop.' });
      return;
    }

    if (beneficiary.status !== 'active') {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Cannot distribute ration to a suspended beneficiary card.' });
      return;
    }

    const existingDist = db
      .prepare('SELECT id, status, rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg FROM distributions WHERE beneficiary_id = ? AND month_year = ?')
      .get(bId, month) as
      | { id: number; status: string; rice_kg: number; wheat_kg: number; jowar_kg: number; ragi_kg: number; sugar_kg: number }
      | undefined;

    const prevRice = existingDist?.status === 'Received' ? existingDist.rice_kg : 0;
    const prevWheat = existingDist?.status === 'Received' ? existingDist.wheat_kg : 0;
    const prevJowar = existingDist?.status === 'Received' ? existingDist.jowar_kg : 0;
    const prevRagi = existingDist?.status === 'Received' ? existingDist.ragi_kg : 0;
    const prevSugar = existingDist?.status === 'Received' ? existingDist.sugar_kg : 0;

    const targetRice =
      status === 'Received' ? (riceKg !== undefined ? Number(riceKg) : beneficiary.monthly_rice_kg) : 0;
    const targetWheat =
      status === 'Received' ? (wheatKg !== undefined ? Number(wheatKg) : beneficiary.monthly_wheat_kg) : 0;
    const targetJowar =
      status === 'Received' ? (jowarKg !== undefined ? Number(jowarKg) : beneficiary.monthly_jowar_kg) : 0;
    const targetRagi =
      status === 'Received' ? (ragiKg !== undefined ? Number(ragiKg) : beneficiary.monthly_ragi_kg) : 0;
    const targetSugar =
      status === 'Received' ? (sugarKg !== undefined ? Number(sugarKg) : beneficiary.monthly_sugar_kg) : 0;

    if (
      !Number.isFinite(targetRice) ||
      !Number.isFinite(targetWheat) ||
      !Number.isFinite(targetJowar) ||
      !Number.isFinite(targetRagi) ||
      !Number.isFinite(targetSugar) ||
      targetRice < 0 ||
      targetWheat < 0 ||
      targetJowar < 0 ||
      targetRagi < 0 ||
      targetSugar < 0
    ) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Quantities must be valid non-negative numbers.' });
      return;
    }

    if (
      targetRice > beneficiary.monthly_rice_kg ||
      targetWheat > beneficiary.monthly_wheat_kg ||
      targetJowar > beneficiary.monthly_jowar_kg ||
      targetRagi > beneficiary.monthly_ragi_kg ||
      targetSugar > beneficiary.monthly_sugar_kg
    ) {
      db.exec('ROLLBACK;');
      res.status(400).json({
        error: `Requested quantities exceed beneficiary monthly quota (Max Rice: ${beneficiary.monthly_rice_kg} kg, Wheat: ${beneficiary.monthly_wheat_kg} kg, Jowar: ${beneficiary.monthly_jowar_kg} kg, Ragi: ${beneficiary.monthly_ragi_kg} kg, Sugar: ${beneficiary.monthly_sugar_kg} kg).`,
      });
      return;
    }

    const deltaRice = targetRice - prevRice;
    const deltaWheat = targetWheat - prevWheat;
    const deltaJowar = targetJowar - prevJowar;
    const deltaRagi = targetRagi - prevRagi;
    const deltaSugar = targetSugar - prevSugar;

    const stockRow = db
      .prepare('SELECT * FROM shop_stock WHERE shop_id = ? AND month_year = ?')
      .get(shopId, month) as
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

    if (!stockRow) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: `No government stock allocation has been submitted for ${month} yet.` });
      return;
    }

    const availRice = stockRow.allocated_rice_kg + stockRow.correction_rice_kg - stockRow.distributed_rice_kg;
    const availWheat = stockRow.allocated_wheat_kg + stockRow.correction_wheat_kg - stockRow.distributed_wheat_kg;
    const availJowar = stockRow.allocated_jowar_kg + stockRow.correction_jowar_kg - stockRow.distributed_jowar_kg;
    const availRagi = stockRow.allocated_ragi_kg + stockRow.correction_ragi_kg - stockRow.distributed_ragi_kg;
    const availSugar = stockRow.allocated_sugar_kg + stockRow.correction_sugar_kg - stockRow.distributed_sugar_kg;

    if (
      deltaRice > availRice ||
      deltaWheat > availWheat ||
      deltaJowar > availJowar ||
      deltaRagi > availRagi ||
      deltaSugar > availSugar
    ) {
      db.exec('ROLLBACK;');
      const shortages: string[] = [];
      if (deltaRice > availRice) shortages.push(`Rice (available ${availRice} kg, extra needed ${deltaRice} kg)`);
      if (deltaWheat > availWheat) shortages.push(`Wheat (available ${availWheat} kg, extra needed ${deltaWheat} kg)`);
      if (deltaJowar > availJowar) shortages.push(`Jowar (available ${availJowar} kg, extra needed ${deltaJowar} kg)`);
      if (deltaRagi > availRagi) shortages.push(`Ragi (available ${availRagi} kg, extra needed ${deltaRagi} kg)`);
      if (deltaSugar > availSugar) shortages.push(`Sugar (available ${availSugar} kg, extra needed ${deltaSugar} kg)`);
      res.status(400).json({
        error: `Distribution blocked — insufficient shop stock for ${shortages.join(', ')}.`,
      });
      return;
    }

    if (deltaRice !== 0 || deltaWheat !== 0 || deltaJowar !== 0 || deltaRagi !== 0 || deltaSugar !== 0) {
      db.prepare(
        `UPDATE shop_stock
         SET distributed_rice_kg = distributed_rice_kg + ?,
             distributed_wheat_kg = distributed_wheat_kg + ?,
             distributed_jowar_kg = distributed_jowar_kg + ?,
             distributed_ragi_kg = distributed_ragi_kg + ?,
             distributed_sugar_kg = distributed_sugar_kg + ?,
             updated_at = datetime('now')
         WHERE shop_id = ? AND month_year = ?`
      ).run(deltaRice, deltaWheat, deltaJowar, deltaRagi, deltaSugar, shopId, month);

      db.prepare(
        `INSERT INTO stock_history (
           shop_id, month_year, action_type,
           rice_delta_kg, wheat_delta_kg, jowar_delta_kg, ragi_delta_kg, sugar_delta_kg,
           rice_balance_kg, wheat_balance_kg, jowar_balance_kg, ragi_balance_kg, sugar_balance_kg,
           actor_name, actor_role, notes
         )
         VALUES (?, ?, 'Issued', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'shop_owner', ?)`
      ).run(
        shopId,
        month,
        -deltaRice,
        -deltaWheat,
        -deltaJowar,
        -deltaRagi,
        -deltaSugar,
        availRice - deltaRice,
        availWheat - deltaWheat,
        availJowar - deltaJowar,
        availRagi - deltaRagi,
        availSugar - deltaSugar,
        req.authUser!.full_name,
        `${status} for ${maskRationCardNo(beneficiary.ration_card_no)} (${beneficiary.beneficiary_name})`
      );
    }

    const defaultRemarks = status === 'Not Received' ? 'Marked not received' : '';
    if (existingDist) {
      db.prepare(
        `UPDATE distributions
         SET rice_kg = ?, wheat_kg = ?, jowar_kg = ?, ragi_kg = ?, sugar_kg = ?, status = ?, remarks = ?, distributed_by = ?, distributed_at = datetime('now')
         WHERE id = ?`
      ).run(
        targetRice,
        targetWheat,
        targetJowar,
        targetRagi,
        targetSugar,
        status,
        (remarks || defaultRemarks).trim(),
        req.authUser!.id,
        existingDist.id
      );
    } else {
      db.prepare(
        `INSERT INTO distributions (shop_id, beneficiary_id, month_year, rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, status, remarks, distributed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        shopId,
        bId,
        month,
        targetRice,
        targetWheat,
        targetJowar,
        targetRagi,
        targetSugar,
        status,
        (remarks || defaultRemarks).trim(),
        req.authUser!.id
      );
    }

    if (status === 'Received') {
      db.prepare(
        `UPDATE queue_tokens SET status = 'Completed'
         WHERE shop_id = ? AND beneficiary_id = ? AND queue_date = ? AND status IN ('Waiting', 'Serving')`
      ).run(shopId, bId, todayDate);

      db.prepare(
        `UPDATE token_bookings SET status = 'Completed', estimated_wait_mins = 0
         WHERE shop_id = ? AND beneficiary_id = ? AND month_year = ? AND status IN ('Booked', 'Waiting', 'Your Turn')`
      ).run(shopId, bId, month);
    }

    db.exec('COMMIT;');
    res.json({ success: true });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Distribution failed.' });
  }
});

shopRouter.patch('/queue/:tokenId', (req, res) => {
  const shopId = req.authUser!.shop_id;
  const tokenId = Number(req.params.tokenId);
  const { status } = req.body as { status?: string };

  if (
    !shopId ||
    !Number.isInteger(tokenId) ||
    (status !== 'Waiting' && status !== 'Serving' && status !== 'Completed' && status !== 'Skipped')
  ) {
    res.status(400).json({ error: 'Valid token ID and queue status are required.' });
    return;
  }

  const result = db
    .prepare('UPDATE queue_tokens SET status = ? WHERE id = ? AND shop_id = ?')
    .run(status, tokenId, shopId);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Queue token not found for your shop.' });
    return;
  }
  res.json({ updated: true });
});

shopRouter.patch('/slots/:slotId', (req, res) => {
  const shopId = req.authUser!.shop_id;
  const slotId = Number(req.params.slotId);
  const { maxTokens, status } = req.body as { maxTokens?: number; status?: string };

  if (!shopId || !Number.isInteger(slotId)) {
    res.status(400).json({ error: 'Valid slot ID required.' });
    return;
  }

  const slot = db
    .prepare('SELECT * FROM distribution_time_slots WHERE id = ? AND shop_id = ?')
    .get(slotId, shopId) as { id: number; max_tokens: number; status: string } | undefined;

  if (!slot) {
    res.status(404).json({ error: 'Time slot not found for your shop.' });
    return;
  }

  const activeCountRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM token_bookings WHERE slot_id = ? AND status != 'Cancelled'")
    .get(slotId) as { cnt: number };

  let nextMax = slot.max_tokens;
  if (maxTokens !== undefined) {
    const parsedMax = Math.round(Number(maxTokens));
    if (!Number.isInteger(parsedMax) || parsedMax < activeCountRow.cnt || parsedMax > 300) {
      res.status(400).json({
        error: `Max tokens per slot must be between ${Math.max(1, activeCountRow.cnt)} (already booked) and 300.`,
      });
      return;
    }
    nextMax = parsedMax;
  }

  let nextStatus = slot.status;
  if (status === 'Open' || status === 'Full' || status === 'Closed') {
    nextStatus = status;
  } else if (activeCountRow.cnt >= nextMax) {
    nextStatus = 'Full';
  } else if (slot.status === 'Full' && activeCountRow.cnt < nextMax) {
    nextStatus = 'Open';
  }

  db.prepare('UPDATE distribution_time_slots SET max_tokens = ?, status = ? WHERE id = ?').run(
    nextMax,
    nextStatus,
    slotId
  );

  res.json({ updated: true });
});

shopRouter.patch('/tokens/:bookingId', (req, res) => {
  const shopId = req.authUser!.shop_id;
  const bookingId = Number(req.params.bookingId);
  const { status } = req.body as { status?: string };

  const validStatuses = ['Booked', 'Waiting', 'Your Turn', 'Completed', 'Cancelled'];
  if (!shopId || !Number.isInteger(bookingId) || !status || !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Valid booking ID and token status are required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db
      .prepare('SELECT * FROM token_bookings WHERE id = ? AND shop_id = ?')
      .get(bookingId, shopId) as
      | {
          id: number;
          token_code: string;
          token_number: number;
          slot_id: number;
          beneficiary_id: number;
          status: string;
        }
      | undefined;

    if (!booking) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Token booking not found for your shop.' });
      return;
    }

    db.prepare(
      `UPDATE token_bookings
       SET status = ?,
           estimated_wait_mins = CASE WHEN ? IN ('Completed', 'Your Turn', 'Cancelled') THEN 0 ELSE estimated_wait_mins END
       WHERE id = ?`
    ).run(status, status, bookingId);

    if (status === 'Your Turn') {
      db.prepare(
        `INSERT INTO queue_status (shop_id, current_serving_token, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(shop_id) DO UPDATE SET current_serving_token = excluded.current_serving_token, updated_at = datetime('now')`
      ).run(shopId, booking.token_code);

      db.prepare(
        `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
         VALUES (?, ?, 'customer', 'queue', ?, ?)`
      ).run(
        shopId,
        booking.beneficiary_id,
        `Your Turn Now: ${booking.token_code}`,
        'Your turn is active now. Please come to the counter with your ration card.'
      );

      const nextWaiters = db
        .prepare(
          `SELECT id, beneficiary_id, token_code FROM token_bookings
           WHERE slot_id = ? AND status IN ('Booked', 'Waiting') AND token_number > ?
           ORDER BY token_number ASC LIMIT 2`
        )
        .all(booking.slot_id, booking.token_number) as Array<{
        id: number;
        beneficiary_id: number;
        token_code: string;
      }>;

      for (const nw of nextWaiters) {
        db.prepare(
          `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
           VALUES (?, ?, 'customer', 'queue', ?, ?)`
        ).run(
          shopId,
          nw.beneficiary_id,
          `Approaching Turn (${nw.token_code})`,
          'Your turn is approaching. Please get ready near the ration shop.'
        );
      }
    } else if (status === 'Cancelled') {
      const slot = db
        .prepare('SELECT id, max_tokens, status FROM distribution_time_slots WHERE id = ?')
        .get(booking.slot_id) as { id: number; max_tokens: number; status: string } | undefined;
      if (slot && slot.status === 'Full') {
        const cntRow = db
          .prepare("SELECT COUNT(*) AS cnt FROM token_bookings WHERE slot_id = ? AND status != 'Cancelled'")
          .get(slot.id) as { cnt: number };
        if (cntRow.cnt < slot.max_tokens) {
          db.prepare("UPDATE distribution_time_slots SET status = 'Open' WHERE id = ?").run(slot.id);
        }
      }
    }

    db.exec('COMMIT;');
    res.json({ updated: true });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update token booking.' });
  }
});

shopRouter.post('/queue-announcement', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }

  const { isCrowded, crowdMessage, avgServiceMins, broadcast } = req.body as {
    isCrowded?: boolean;
    crowdMessage?: string;
    avgServiceMins?: number;
    broadcast?: boolean;
  };

  const crowdedFlag = isCrowded ? 1 : 0;
  const cleanMsg =
    (crowdMessage || '').trim() ||
    (crowdedFlag
      ? 'The ration shop is currently crowded. Please follow your token timing.'
      : 'Counter operating smoothly within scheduled time windows.');
  const avgMins = Math.max(2, Math.min(30, Math.round(Number(avgServiceMins) || 6)));

  db.prepare(
    `INSERT INTO queue_status (shop_id, is_crowded, crowd_message, avg_service_mins, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(shop_id) DO UPDATE SET
       is_crowded = excluded.is_crowded,
       crowd_message = excluded.crowd_message,
       avg_service_mins = excluded.avg_service_mins,
       updated_at = datetime('now')`
  ).run(shopId, crowdedFlag, cleanMsg, avgMins);

  if (broadcast !== false) {
    db.prepare(
      `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
       VALUES (?, NULL, 'customer', ?, ?, ?)`
    ).run(
      shopId,
      crowdedFlag ? 'crowd' : 'queue',
      crowdedFlag ? 'Shop Crowd Advisory' : 'Queue Timing Update',
      cleanMsg
    );
  }

  res.json({ updated: true });
});

shopRouter.get('/reports', (req, res) => {
  const shopId = req.authUser!.shop_id;
  if (!shopId) {
    res.status(400).json({ error: 'No ration shop assigned.' });
    return;
  }
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month) ? req.query.month : getCurrentMonthIST();
  res.json({ report: buildShopMonthlyReport(shopId, month) });
});
