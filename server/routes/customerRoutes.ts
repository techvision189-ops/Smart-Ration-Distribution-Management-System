import { Router } from 'express';
import {
  db,
  getCurrentMonthIST,
  getTodayDateIST,
} from '../db.ts';
import { requireAuth, requireRole } from '../auth.ts';
import { getGovConnectionStatusSync } from '../services/karnatakaGovService.ts';
import { maskRationCardNo } from '../utils/securityHelpers.ts';

export const customerRouter = Router();

customerRouter.use(requireAuth, requireRole('customer'));

customerRouter.get('/dashboard', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  if (!beneficiaryId) {
    res.status(404).json({ error: 'Beneficiary profile not found.' });
    return;
  }

  const currentMonth = getCurrentMonthIST();
  const todayDate = getTodayDateIST();

  const rawProfile = db
    .prepare(
      `SELECT b.*, u.full_name, u.email, u.phone,
              d.name AS district_name, d.code AS district_code,
              COALESCE(t.name, '-') AS taluk_name, COALESCE(t.code, '') AS taluk_code,
              v.name AS village_name, v.pincode,
              s.shop_code, s.name AS shop_name, s.address AS shop_address, s.max_daily_tokens
       FROM beneficiaries b
       JOIN users u ON u.id = b.user_id
       JOIN districts d ON d.id = b.district_id
       LEFT JOIN taluks t ON t.id = b.taluk_id
       JOIN villages v ON v.id = b.village_id
       JOIN shops s ON s.id = b.shop_id
       WHERE b.id = ?`
    )
    .get(beneficiaryId) as
    | {
        shop_id: number;
        ration_card_no: string;
        monthly_rice_kg: number;
        monthly_wheat_kg: number;
        monthly_jowar_kg: number;
        monthly_ragi_kg: number;
        monthly_sugar_kg: number;
        [key: string]: unknown;
      }
    | undefined;

  if (!rawProfile) {
    res.status(404).json({ error: 'Beneficiary record not found.' });
    return;
  }

  const profile = {
    ...rawProfile,
    ration_card_no: maskRationCardNo(rawProfile.ration_card_no),
  };

  const latestOfficialRecord =
    (db
      .prepare(
        `SELECT odr.*,
                asf.forwarded_at AS admin_forwarded_at,
                scf.forwarded_at AS shop_forwarded_at,
                scf.forwarded_by_name AS shop_forwarded_by,
                cfd.delivered_at AS customer_delivered_at
         FROM official_distribution_records odr
         LEFT JOIN admin_shop_forwards asf ON asf.official_record_id = odr.id
         LEFT JOIN shop_customer_forwards scf ON scf.admin_forward_id = asf.id AND scf.shop_id = odr.shop_id
         LEFT JOIN customer_forward_deliveries cfd ON cfd.official_record_id = odr.id AND cfd.beneficiary_id = ?
         WHERE odr.shop_id = ? AND odr.month_year = ?
         ORDER BY odr.version_number DESC
         LIMIT 1`
      )
      .get(beneficiaryId, profile.shop_id, currentMonth) as Record<string, unknown> | undefined) || null;

  const shopStock = (db
    .prepare(
      `SELECT month_year,
              (allocated_rice_kg + correction_rice_kg) AS allocated_rice_kg,
              (allocated_wheat_kg + correction_wheat_kg) AS allocated_wheat_kg,
              (allocated_jowar_kg + correction_jowar_kg) AS allocated_jowar_kg,
              (allocated_ragi_kg + correction_ragi_kg) AS allocated_ragi_kg,
              (allocated_sugar_kg + correction_sugar_kg) AS allocated_sugar_kg,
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
    .get(profile.shop_id, currentMonth) || {
    month_year: currentMonth,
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
    remaining_rice_kg: 0,
    remaining_wheat_kg: 0,
    remaining_jowar_kg: 0,
    remaining_ragi_kg: 0,
    remaining_sugar_kg: 0,
    updated_at: null,
  }) as {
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
    remaining_rice_kg: number;
    remaining_wheat_kg: number;
    remaining_jowar_kg: number;
    remaining_ragi_kg: number;
    remaining_sugar_kg: number;
    updated_at: string | null;
  };

  const currentDistribution = db
    .prepare('SELECT * FROM distributions WHERE beneficiary_id = ? AND month_year = ?')
    .get(beneficiaryId, currentMonth) as
    | {
        status: string;
        rice_kg: number;
        wheat_kg: number;
        jowar_kg: number;
        ragi_kg: number;
        sugar_kg: number;
        distributed_at: string;
        remarks: string;
      }
    | undefined;

  const recRice = currentDistribution?.status === 'Received' ? currentDistribution.rice_kg : 0;
  const recWheat = currentDistribution?.status === 'Received' ? currentDistribution.wheat_kg : 0;
  const recJowar = currentDistribution?.status === 'Received' ? currentDistribution.jowar_kg : 0;
  const recRagi = currentDistribution?.status === 'Received' ? currentDistribution.ragi_kg : 0;
  const recSugar = currentDistribution?.status === 'Received' ? currentDistribution.sugar_kg : 0;

  const totalQuota =
    profile.monthly_rice_kg +
    profile.monthly_wheat_kg +
    profile.monthly_jowar_kg +
    profile.monthly_ragi_kg +
    profile.monthly_sugar_kg;
  const totalReceived = recRice + recWheat + recJowar + recRagi + recSugar;

  let rationStatus: 'Available' | 'Partially Distributed' | 'Fully Distributed' = 'Available';
  if (totalQuota > 0 && totalReceived >= totalQuota) {
    rationStatus = 'Fully Distributed';
  } else if (totalReceived > 0) {
    rationStatus = 'Partially Distributed';
  } else {
    rationStatus = 'Available';
  }

  const entitlementSummary = [
    {
      commodity: 'Rice (Akki)',
      shopAllocated: shopStock.allocated_rice_kg,
      shopRemaining: shopStock.remaining_rice_kg,
      eligibleQuota: profile.monthly_rice_kg,
      received: recRice,
      remainingEligible: Math.max(0, profile.monthly_rice_kg - recRice),
    },
    {
      commodity: 'Wheat (Godhi)',
      shopAllocated: shopStock.allocated_wheat_kg,
      shopRemaining: shopStock.remaining_wheat_kg,
      eligibleQuota: profile.monthly_wheat_kg,
      received: recWheat,
      remainingEligible: Math.max(0, profile.monthly_wheat_kg - recWheat),
    },
    {
      commodity: 'Jowar (Jola)',
      shopAllocated: shopStock.allocated_jowar_kg,
      shopRemaining: shopStock.remaining_jowar_kg,
      eligibleQuota: profile.monthly_jowar_kg,
      received: recJowar,
      remainingEligible: Math.max(0, profile.monthly_jowar_kg - recJowar),
    },
    {
      commodity: 'Ragi (Finger Millet)',
      shopAllocated: shopStock.allocated_ragi_kg,
      shopRemaining: shopStock.remaining_ragi_kg,
      eligibleQuota: profile.monthly_ragi_kg,
      received: recRagi,
      remainingEligible: Math.max(0, profile.monthly_ragi_kg - recRagi),
    },
    {
      commodity: 'Sugar (Sakkare)',
      shopAllocated: shopStock.allocated_sugar_kg,
      shopRemaining: shopStock.remaining_sugar_kg,
      eligibleQuota: profile.monthly_sugar_kg,
      received: recSugar,
      remainingEligible: Math.max(0, profile.monthly_sugar_kg - recSugar),
    },
  ];

  const schedules = db
    .prepare('SELECT * FROM schedules WHERE shop_id = ? ORDER BY distribution_date ASC')
    .all(profile.shop_id);

  const timeSlots = db
    .prepare(
      `SELECT ts.*,
              sc.status AS schedule_status,
              sc.announcement AS schedule_announcement,
              (SELECT COUNT(*) FROM token_bookings tb
               WHERE tb.slot_id = ts.id AND tb.status != 'Cancelled') AS booked_count
       FROM distribution_time_slots ts
       JOIN schedules sc ON sc.id = ts.schedule_id
       WHERE ts.shop_id = ?
       ORDER BY ts.distribution_date ASC, ts.start_time ASC`
    )
    .all(profile.shop_id) as Array<{
    id: number;
    schedule_id: number;
    shop_id: number;
    month_year: string;
    distribution_date: string;
    start_time: string;
    end_time: string;
    slot_label: string;
    max_tokens: number;
    status: string;
    booked_count: number;
    [key: string]: unknown;
  }>;

  const queueStatusRow = (db
    .prepare('SELECT * FROM queue_status WHERE shop_id = ?')
    .get(profile.shop_id) as
    | {
        shop_id: number;
        current_serving_token: string;
        is_crowded: number;
        crowd_message: string;
        avg_service_mins: number;
        updated_at: string;
      }
    | undefined) || {
    shop_id: profile.shop_id,
    current_serving_token: '',
    is_crowded: 0,
    crowd_message: '',
    avg_service_mins: 6,
    updated_at: '',
  };

  const rawBookings = db
    .prepare(
      `SELECT tb.*,
              ts.distribution_date, ts.start_time, ts.end_time, ts.slot_label,
              s.shop_code, s.name AS shop_name, s.address AS shop_address
       FROM token_bookings tb
       JOIN distribution_time_slots ts ON ts.id = tb.slot_id
       JOIN shops s ON s.id = tb.shop_id
       WHERE tb.beneficiary_id = ?
       ORDER BY tb.booked_at DESC, tb.id DESC`
    )
    .all(beneficiaryId) as Array<{
    id: number;
    token_code: string;
    token_number: number;
    shop_id: number;
    slot_id: number;
    beneficiary_id: number;
    month_year: string;
    booking_date: string;
    status: 'Booked' | 'Waiting' | 'Your Turn' | 'Completed' | 'Cancelled';
    estimated_wait_mins: number;
    cancelled_reason: string;
    booked_at: string;
    distribution_date: string;
    start_time: string;
    end_time: string;
    slot_label: string;
    shop_code: string;
    shop_name: string;
    shop_address: string;
  }>;

  const myBookings = rawBookings.map((bk) => {
    let peopleAhead = 0;
    if (bk.status === 'Booked' || bk.status === 'Waiting') {
      const row = db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM token_bookings
           WHERE slot_id = ? AND status IN ('Booked', 'Waiting', 'Your Turn') AND token_number < ?`
        )
        .get(bk.slot_id, bk.token_number) as { cnt: number };
      peopleAhead = row.cnt;
    }
    const avgMins = queueStatusRow.avg_service_mins || 6;
    const estWait = bk.status === 'Booked' || bk.status === 'Waiting' ? peopleAhead * avgMins : 0;
    return {
      ...bk,
      people_ahead: peopleAhead,
      estimated_wait_mins: estWait,
    };
  });

  const activeBooking =
    myBookings.find(
      (b) => b.month_year === currentMonth && (b.status === 'Booked' || b.status === 'Waiting' || b.status === 'Your Turn')
    ) || null;

  const smartQueueStats = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status IN ('Booked', 'Waiting')) AS waiting_count,
        (SELECT COUNT(*) FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status = 'Completed') AS completed_count,
        (SELECT token_code FROM token_bookings WHERE shop_id = ? AND month_year = ? AND status = 'Your Turn' ORDER BY token_number ASC LIMIT 1) AS active_turn_token`
    )
    .get(profile.shop_id, currentMonth, profile.shop_id, currentMonth, profile.shop_id, currentMonth) as {
    waiting_count: number;
    completed_count: number;
    active_turn_token: string | null;
  };

  const advisories: Array<{ code: 'not_called' | 'approaching' | 'your_turn' | 'crowded'; message: string }> = [];
  if (activeBooking) {
    if (activeBooking.status === 'Your Turn') {
      advisories.push({
        code: 'your_turn',
        message: 'Your turn is active now. Please proceed to the distribution counter with your ration card.',
      });
    } else if (activeBooking.people_ahead <= 2) {
      advisories.push({
        code: 'approaching',
        message: 'Your turn is approaching.',
      });
    } else {
      advisories.push({
        code: 'not_called',
        message: 'Your token is not yet called. Please arrive at your scheduled time.',
      });
    }
  }
  if (queueStatusRow.is_crowded === 1) {
    advisories.push({
      code: 'crowded',
      message: 'The ration shop is currently crowded. Please follow your token timing.',
    });
  }

  const notifications = db
    .prepare(
      `SELECT n.*, odr.version_number, odr.gov_source_ref, odr.verification_status
       FROM notifications n
       LEFT JOIN official_distribution_records odr ON odr.id = n.official_record_id
       WHERE n.shop_id = ? AND n.recipient_role = 'customer' AND (n.beneficiary_id IS NULL OR n.beneficiary_id = ?)
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 35`
    )
    .all(profile.shop_id, beneficiaryId) as Array<{ is_read: number; [key: string]: unknown }>;

  const unreadNotificationsCount = notifications.filter((n) => n.is_read === 0).length;

  const myQueueToken = db
    .prepare(
      `SELECT * FROM queue_tokens
       WHERE beneficiary_id = ? AND queue_date = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(beneficiaryId, todayDate);

  const queueSummary = db
    .prepare(
      `SELECT
        (SELECT token_number FROM queue_tokens WHERE shop_id = ? AND queue_date = ? AND status = 'Serving' ORDER BY token_number ASC LIMIT 1) AS currently_serving,
        (SELECT COUNT(*) FROM queue_tokens WHERE shop_id = ? AND queue_date = ? AND status = 'Waiting') AS waiting_count,
        (SELECT COUNT(*) FROM queue_tokens WHERE shop_id = ? AND queue_date = ? AND status = 'Completed') AS completed_count`
    )
    .get(profile.shop_id, todayDate, profile.shop_id, todayDate, profile.shop_id, todayDate);

  const history = db
    .prepare(
      `SELECT dist.*, s.shop_code, s.name AS shop_name
       FROM distributions dist
       JOIN shops s ON s.id = dist.shop_id
       WHERE dist.beneficiary_id = ?
       ORDER BY dist.month_year DESC, dist.distributed_at DESC`
    )
    .all(beneficiaryId);

  const feedback = db
    .prepare(
      `SELECT f.*, s.shop_code, s.name AS shop_name
       FROM feedback f
       JOIN shops s ON s.id = f.shop_id
       WHERE f.beneficiary_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(beneficiaryId);

  const hasReceivedRation = history.some((row) => (row as { status: string }).status === 'Received');

  res.json({
    currentMonth,
    today: todayDate,
    govConnection: getGovConnectionStatusSync(),
    profile,
    latestOfficialRecord,
    shopStock,
    currentDistribution: currentDistribution || null,
    rationStatus,
    entitlementSummary,
    hasReceivedRation,
    schedules,
    timeSlots: timeSlots.map((sl) => ({
      ...sl,
      remaining_slots: Math.max(0, sl.max_tokens - sl.booked_count),
    })),
    myBookings,
    activeBooking,
    liveQueue: {
      currently_serving_token: smartQueueStats.active_turn_token || queueStatusRow.current_serving_token || null,
      waiting_count: smartQueueStats.waiting_count,
      completed_count: smartQueueStats.completed_count,
      is_crowded: queueStatusRow.is_crowded === 1,
      crowd_message: queueStatusRow.crowd_message,
      avg_service_mins: queueStatusRow.avg_service_mins || 6,
      advisories,
    },
    notifications,
    unreadNotificationsCount,
    myQueueToken: myQueueToken || null,
    queueSummary,
    history,
    feedback,
  });
});

customerRouter.get('/availability', (_req, res) => {
  const currentMonth = getCurrentMonthIST();
  const rows = db
    .prepare(
      `SELECT s.id AS shop_id, s.shop_code, s.name AS shop_name, s.address,
              d.id AS district_id, d.name AS district_name,
              COALESCE(t.name, '-') AS taluk_name,
              v.name AS village_name,
              COALESCE(st.allocated_rice_kg + st.correction_rice_kg, 0) AS allocated_rice_kg,
              COALESCE(st.allocated_wheat_kg + st.correction_wheat_kg, 0) AS allocated_wheat_kg,
              COALESCE(st.allocated_jowar_kg + st.correction_jowar_kg, 0) AS allocated_jowar_kg,
              COALESCE(st.allocated_ragi_kg + st.correction_ragi_kg, 0) AS allocated_ragi_kg,
              COALESCE(st.allocated_sugar_kg + st.correction_sugar_kg, 0) AS allocated_sugar_kg,
              COALESCE(st.allocated_rice_kg + st.correction_rice_kg - st.distributed_rice_kg, 0) AS remaining_rice_kg,
              COALESCE(st.allocated_wheat_kg + st.correction_wheat_kg - st.distributed_wheat_kg, 0) AS remaining_wheat_kg,
              COALESCE(st.allocated_jowar_kg + st.correction_jowar_kg - st.distributed_jowar_kg, 0) AS remaining_jowar_kg,
              COALESCE(st.allocated_ragi_kg + st.correction_ragi_kg - st.distributed_ragi_kg, 0) AS remaining_ragi_kg,
              COALESCE(st.allocated_sugar_kg + st.correction_sugar_kg - st.distributed_sugar_kg, 0) AS remaining_sugar_kg,
              st.updated_at,
              (SELECT odr.verification_status FROM official_distribution_records odr WHERE odr.shop_id = s.id AND odr.month_year = ? ORDER BY odr.version_number DESC LIMIT 1) AS verification_status,
              (SELECT distribution_date FROM schedules sc WHERE sc.shop_id = s.id AND sc.status IN ('Active', 'Scheduled') ORDER BY sc.distribution_date ASC LIMIT 1) AS next_date,
              (SELECT time_slot FROM schedules sc WHERE sc.shop_id = s.id AND sc.status IN ('Active', 'Scheduled') ORDER BY sc.distribution_date ASC LIMIT 1) AS next_slot
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       ORDER BY d.name ASC, s.shop_code ASC`
    )
    .all(currentMonth, currentMonth);

  res.json({
    month: currentMonth,
    govConnection: getGovConnectionStatusSync(),
    shops: rows,
  });
});

customerRouter.post('/queue/join', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  if (!beneficiaryId) {
    res.status(404).json({ error: 'Beneficiary record not found.' });
    return;
  }
  const todayDate = getTodayDateIST();

  db.exec('BEGIN IMMEDIATE;');
  try {
    const ben = db
      .prepare('SELECT id, shop_id, status FROM beneficiaries WHERE id = ?')
      .get(beneficiaryId) as { id: number; shop_id: number; status: string } | undefined;

    if (!ben || ben.status !== 'active') {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Active beneficiary card required to join queue.' });
      return;
    }

    const existing = db
      .prepare(
        `SELECT * FROM queue_tokens
         WHERE beneficiary_id = ? AND queue_date = ? AND status IN ('Waiting', 'Serving')`
      )
      .get(beneficiaryId, todayDate);

    if (existing) {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: 'You already have an active queue token for today.' });
      return;
    }

    const shop = db.prepare('SELECT max_daily_tokens FROM shops WHERE id = ?').get(ben.shop_id) as {
      max_daily_tokens: number;
    };
    const maxRow = db
      .prepare('SELECT COALESCE(MAX(token_number), 0) AS max_token FROM queue_tokens WHERE shop_id = ? AND queue_date = ?')
      .get(ben.shop_id, todayDate) as { max_token: number };

    const nextToken = maxRow.max_token + 1;
    if (nextToken > shop.max_daily_tokens) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Daily queue token capacity reached for this shop today.' });
      return;
    }

    const insertRes = db
      .prepare(
        `INSERT INTO queue_tokens (shop_id, beneficiary_id, token_number, queue_date, status)
         VALUES (?, ?, ?, ?, 'Waiting')`
      )
      .run(ben.shop_id, beneficiaryId, nextToken, todayDate);

    const created = db.prepare('SELECT * FROM queue_tokens WHERE id = ?').get(Number(insertRes.lastInsertRowid));
    db.exec('COMMIT;');
    res.status(201).json({ token: created });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not join queue.' });
  }
});

customerRouter.post('/tokens/book', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  if (!beneficiaryId) {
    res.status(404).json({ error: 'Beneficiary record not found.' });
    return;
  }

  const { slotId } = req.body as { slotId?: number };
  const sId = Number(slotId);
  if (!Number.isInteger(sId) || sId <= 0) {
    res.status(400).json({ error: 'Please select a valid distribution date and time slot.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const ben = db
      .prepare('SELECT id, shop_id, status FROM beneficiaries WHERE id = ?')
      .get(beneficiaryId) as { id: number; shop_id: number; status: string } | undefined;

    if (!ben || ben.status !== 'active') {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Active beneficiary card required to book a token.' });
      return;
    }

    const slot = db
      .prepare('SELECT * FROM distribution_time_slots WHERE id = ? AND shop_id = ?')
      .get(sId, ben.shop_id) as
      | {
          id: number;
          shop_id: number;
          month_year: string;
          distribution_date: string;
          slot_label: string;
          max_tokens: number;
          status: string;
        }
      | undefined;

    if (!slot) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Selected time slot does not belong to your assigned Fair Price Shop.' });
      return;
    }

    if (slot.status !== 'Open') {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: `This time slot is currently ${slot.status}. Please select another open slot.` });
      return;
    }

    const dupBooking = db
      .prepare(
        `SELECT id, token_code FROM token_bookings
         WHERE beneficiary_id = ? AND month_year = ? AND status != 'Cancelled'`
      )
      .get(beneficiaryId, slot.month_year) as { id: number; token_code: string } | undefined;

    if (dupBooking) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Duplicate booking blocked: You already hold active token ${dupBooking.token_code} for ${slot.month_year}. Cancel it first if you wish to reschedule.`,
      });
      return;
    }

    const activeInSlot = db
      .prepare("SELECT COUNT(*) AS cnt FROM token_bookings WHERE slot_id = ? AND status != 'Cancelled'")
      .get(slot.id) as { cnt: number };

    if (activeInSlot.cnt >= slot.max_tokens) {
      db.prepare("UPDATE distribution_time_slots SET status = 'Full' WHERE id = ?").run(slot.id);
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Selected time slot is full. Please choose another available slot.' });
      return;
    }

    const maxNumRow = db
      .prepare('SELECT COALESCE(MAX(token_number), 0) AS max_num FROM token_bookings WHERE slot_id = ?')
      .get(slot.id) as { max_num: number };
    const nextNum = maxNumRow.max_num + 1;
    const yymm = slot.month_year.replace('-', '').slice(2, 6);
    const tokenCode = `TKN-S${slot.shop_id}-${yymm}-${String(slot.id).padStart(2, '0')}${String(nextNum).padStart(3, '0')}`;

    const qStatus = db
      .prepare('SELECT avg_service_mins FROM queue_status WHERE shop_id = ?')
      .get(ben.shop_id) as { avg_service_mins: number } | undefined;
    const avgMins = qStatus?.avg_service_mins || 6;

    const peopleAheadRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM token_bookings WHERE slot_id = ? AND status IN ('Booked', 'Waiting', 'Your Turn')")
      .get(slot.id) as { cnt: number };
    const estWait = peopleAheadRow.cnt * avgMins;

    const insertRes = db
      .prepare(
        `INSERT INTO token_bookings (
           token_code, token_number, shop_id, slot_id, beneficiary_id,
           month_year, booking_date, status, estimated_wait_mins
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Booked', ?)`
      )
      .run(tokenCode, nextNum, ben.shop_id, slot.id, beneficiaryId, slot.month_year, slot.distribution_date, estWait);

    if (activeInSlot.cnt + 1 >= slot.max_tokens) {
      db.prepare("UPDATE distribution_time_slots SET status = 'Full' WHERE id = ?").run(slot.id);
    }

    db.prepare(
      `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
       VALUES (?, ?, 'customer', 'token', ?, ?)`
    ).run(
      ben.shop_id,
      beneficiaryId,
      `Token Confirmed: ${tokenCode}`,
      `Confirmed for ${slot.distribution_date} (${slot.slot_label}). Estimated wait: ~${estWait} mins. Please arrive at your scheduled time.`
    );

    const created = db.prepare('SELECT * FROM token_bookings WHERE id = ?').get(Number(insertRes.lastInsertRowid));
    db.exec('COMMIT;');
    res.status(201).json({ booking: created });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to book ration token.' });
  }
});

customerRouter.post('/tokens/:id/cancel', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  const bookingId = Number(req.params.id);
  const { reason } = (req.body || {}) as { reason?: string };

  if (!beneficiaryId || !Number.isInteger(bookingId)) {
    res.status(400).json({ error: 'Valid booking ID is required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db
      .prepare('SELECT * FROM token_bookings WHERE id = ? AND beneficiary_id = ?')
      .get(bookingId, beneficiaryId) as
      | { id: number; shop_id: number; slot_id: number; token_code: string; status: string }
      | undefined;

    if (!booking) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Token booking not found.' });
      return;
    }

    if (booking.status !== 'Booked' && booking.status !== 'Waiting') {
      db.exec('ROLLBACK;');
      res.status(400).json({
        error: `Cannot cancel token ${booking.token_code} because its status is already "${booking.status}".`,
      });
      return;
    }

    db.prepare("UPDATE token_bookings SET status = 'Cancelled', cancelled_reason = ? WHERE id = ?").run(
      (reason || 'Cancelled by beneficiary before slot').trim(),
      booking.id
    );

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

    db.prepare(
      `INSERT INTO notifications (shop_id, beneficiary_id, recipient_role, notif_type, title, message)
       VALUES (?, ?, 'customer', 'token', ?, ?)`
    ).run(
      booking.shop_id,
      beneficiaryId,
      `Token Cancelled: ${booking.token_code}`,
      `Your token ${booking.token_code} was cancelled. You may book another available slot for this month.`
    );

    db.exec('COMMIT;');
    res.json({ cancelled: true });
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not cancel booking.' });
  }
});

customerRouter.patch('/notifications/read', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  if (!beneficiaryId) {
    res.status(404).json({ error: 'Beneficiary not found.' });
    return;
  }
  const ben = db.prepare('SELECT shop_id FROM beneficiaries WHERE id = ?').get(beneficiaryId) as
    | { shop_id: number }
    | undefined;
  if (!ben) {
    res.status(404).json({ error: 'Beneficiary not found.' });
    return;
  }

  const notificationId = req.body?.notificationId ? Number(req.body.notificationId) : null;
  if (notificationId && Number.isInteger(notificationId)) {
    db.prepare(
      `UPDATE notifications SET is_read = 1
       WHERE id = ? AND shop_id = ? AND recipient_role = 'customer' AND (beneficiary_id IS NULL OR beneficiary_id = ?)`
    ).run(notificationId, ben.shop_id, beneficiaryId);
  } else {
    db.prepare(
      `UPDATE notifications SET is_read = 1
       WHERE shop_id = ? AND recipient_role = 'customer' AND (beneficiary_id IS NULL OR beneficiary_id = ?)`
    ).run(ben.shop_id, beneficiaryId);
  }
  res.json({ updated: true });
});

customerRouter.post('/feedback', (req, res) => {
  const beneficiaryId = req.authUser!.beneficiary_id;
  if (!beneficiaryId) {
    res.status(404).json({ error: 'Beneficiary record not found.' });
    return;
  }

  const { feedbackType, rating, serviceRating, queueRating, category, subject, message } = req.body as {
    feedbackType?: string;
    rating?: number;
    serviceRating?: number;
    queueRating?: number;
    category?: string;
    subject?: string;
    message?: string;
  };

  if (!category?.trim() || !subject?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Category, subject, and message are required.' });
    return;
  }

  const cleanRating = Math.round(Number(rating));
  const cleanService = Math.round(Number(serviceRating ?? rating));
  const cleanQueue = Math.round(Number(queueRating ?? rating));
  if (
    !Number.isInteger(cleanRating) ||
    cleanRating < 1 ||
    cleanRating > 5 ||
    !Number.isInteger(cleanService) ||
    cleanService < 1 ||
    cleanService > 5 ||
    !Number.isInteger(cleanQueue) ||
    cleanQueue < 1 ||
    cleanQueue > 5
  ) {
    res.status(400).json({ error: 'Please select valid ratings between 1 and 5 stars.' });
    return;
  }

  const cleanType = feedbackType === 'Complaint' ? 'Complaint' : 'Feedback';

  if (cleanType === 'Feedback') {
    const completedTx = db
      .prepare("SELECT id FROM distributions WHERE beneficiary_id = ? AND status = 'Received' LIMIT 1")
      .get(beneficiaryId) as { id: number } | undefined;

    if (!completedTx) {
      res.status(403).json({
        error:
          'Distribution feedback and ratings unlock after you have completed at least one Received ration distribution transaction. You can still submit a Complaint if you encountered an issue.',
      });
      return;
    }
  }

  const ben = db.prepare('SELECT shop_id FROM beneficiaries WHERE id = ?').get(beneficiaryId) as
    | { shop_id: number }
    | undefined;
  if (!ben) {
    res.status(404).json({ error: 'Beneficiary not found.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO feedback (
         beneficiary_id, shop_id, feedback_type, rating, service_rating, queue_rating, category, subject, message, status
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`
    )
    .run(
      beneficiaryId,
      ben.shop_id,
      cleanType,
      cleanRating,
      cleanService,
      cleanQueue,
      category.trim(),
      subject.trim(),
      message.trim()
    );

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});
