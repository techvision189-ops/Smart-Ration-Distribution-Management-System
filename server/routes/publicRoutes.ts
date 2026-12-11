import { Router } from 'express';
import { db, getCurrentMonthIST, getCycleMonthsIST } from '../db.ts';
import { checkKarnatakaGovConnection, getGovConnectionStatusSync } from '../services/karnatakaGovService.ts';

export const publicRouter = Router();

publicRouter.get('/gov-status', async (req, res) => {
  const force = req.query.refresh === '1';
  const govConnection = await checkKarnatakaGovConnection(force);
  res.json({ govConnection });
});

publicRouter.get('/locations', (_req, res) => {
  const districts = db.prepare('SELECT id, name, code, region FROM districts ORDER BY name ASC').all();
  const taluks = db
    .prepare(
      `SELECT t.id, t.district_id, t.name, t.code, d.name AS district_name
       FROM taluks t
       JOIN districts d ON d.id = t.district_id
       ORDER BY d.name ASC, t.name ASC`
    )
    .all();
  const villages = db
    .prepare(
      `SELECT v.id, v.district_id, v.taluk_id, v.name, v.pincode,
              t.name AS taluk_name
       FROM villages v
       LEFT JOIN taluks t ON t.id = v.taluk_id
       ORDER BY v.name ASC`
    )
    .all();
  const shops = db
    .prepare(
      `SELECT s.id, s.shop_code, s.name, s.district_id, s.taluk_id, s.village_id, s.address,
              t.name AS taluk_name, v.name AS village_name, d.name AS district_name
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       ORDER BY s.shop_code ASC`
    )
    .all();

  res.json({ districts, taluks, villages, shops });
});

publicRouter.get('/overview', async (_req, res) => {
  const currentMonth = getCurrentMonthIST();
  const { cycleMonths, todayDate } = getCycleMonthsIST();
  const govConnection = await checkKarnatakaGovConnection(false).catch(() => getGovConnectionStatusSync());

  const summary = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM districts) AS districts,
        (SELECT COUNT(*) FROM taluks) AS taluks,
        (SELECT COUNT(*) FROM villages) AS villages,
        (SELECT COUNT(*) FROM shops) AS shops,
        (SELECT COUNT(*) FROM beneficiaries WHERE status = 'active') AS beneficiaries,
        (SELECT COALESCE(SUM(
          allocated_rice_kg + correction_rice_kg +
          allocated_wheat_kg + correction_wheat_kg +
          allocated_jowar_kg + correction_jowar_kg +
          allocated_ragi_kg + correction_ragi_kg +
          allocated_sugar_kg + correction_sugar_kg
        ), 0) FROM shop_stock WHERE month_year = ?) AS total_allocated_kg,
        (SELECT COALESCE(SUM(
          distributed_rice_kg + distributed_wheat_kg + distributed_jowar_kg +
          distributed_ragi_kg + distributed_sugar_kg
        ), 0) FROM shop_stock WHERE month_year = ?) AS total_distributed_kg,
        (SELECT MAX(retrieved_at) FROM official_distribution_records WHERE month_year = ?) AS last_stock_update`
    )
    .get(currentMonth, currentMonth, currentMonth);

  const districtStocks = db
    .prepare(
      `SELECT d.id, d.name, d.code, d.region,
              COUNT(DISTINCT s.id) AS shop_count,
              COALESCE(SUM(st.allocated_rice_kg + st.correction_rice_kg), 0) AS allocated_rice_kg,
              COALESCE(SUM(st.allocated_wheat_kg + st.correction_wheat_kg), 0) AS allocated_wheat_kg,
              COALESCE(SUM(st.allocated_jowar_kg + st.correction_jowar_kg), 0) AS allocated_jowar_kg,
              COALESCE(SUM(st.allocated_ragi_kg + st.correction_ragi_kg), 0) AS allocated_ragi_kg,
              COALESCE(SUM(st.allocated_sugar_kg + st.correction_sugar_kg), 0) AS allocated_sugar_kg,
              COALESCE(SUM(st.distributed_rice_kg), 0) AS distributed_rice_kg,
              COALESCE(SUM(st.distributed_wheat_kg), 0) AS distributed_wheat_kg,
              COALESCE(SUM(st.distributed_jowar_kg), 0) AS distributed_jowar_kg,
              COALESCE(SUM(st.distributed_ragi_kg), 0) AS distributed_ragi_kg,
              COALESCE(SUM(st.distributed_sugar_kg), 0) AS distributed_sugar_kg,
              COALESCE(SUM(st.allocated_rice_kg + st.correction_rice_kg - st.distributed_rice_kg), 0) AS remaining_rice_kg,
              COALESCE(SUM(st.allocated_wheat_kg + st.correction_wheat_kg - st.distributed_wheat_kg), 0) AS remaining_wheat_kg,
              COALESCE(SUM(st.allocated_jowar_kg + st.correction_jowar_kg - st.distributed_jowar_kg), 0) AS remaining_jowar_kg,
              COALESCE(SUM(st.allocated_ragi_kg + st.correction_ragi_kg - st.distributed_ragi_kg), 0) AS remaining_ragi_kg,
              COALESCE(SUM(st.allocated_sugar_kg + st.correction_sugar_kg - st.distributed_sugar_kg), 0) AS remaining_sugar_kg
       FROM districts d
       LEFT JOIN shops s ON s.district_id = d.id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       GROUP BY d.id
       ORDER BY d.name ASC`
    )
    .all(currentMonth);

  const villageStocks = db
    .prepare(
      `SELECT v.id, v.name, v.pincode, d.id AS district_id, d.name AS district_name,
              t.id AS taluk_id, COALESCE(t.name, '-') AS taluk_name,
              COUNT(DISTINCT s.id) AS shop_count,
              COALESCE(SUM(st.allocated_rice_kg + st.correction_rice_kg), 0) AS allocated_rice_kg,
              COALESCE(SUM(st.allocated_wheat_kg + st.correction_wheat_kg), 0) AS allocated_wheat_kg,
              COALESCE(SUM(st.allocated_jowar_kg + st.correction_jowar_kg), 0) AS allocated_jowar_kg,
              COALESCE(SUM(st.allocated_ragi_kg + st.correction_ragi_kg), 0) AS allocated_ragi_kg,
              COALESCE(SUM(st.allocated_sugar_kg + st.correction_sugar_kg), 0) AS allocated_sugar_kg,
              COALESCE(SUM(st.distributed_rice_kg), 0) AS distributed_rice_kg,
              COALESCE(SUM(st.distributed_wheat_kg), 0) AS distributed_wheat_kg,
              COALESCE(SUM(st.distributed_jowar_kg), 0) AS distributed_jowar_kg,
              COALESCE(SUM(st.distributed_ragi_kg), 0) AS distributed_ragi_kg,
              COALESCE(SUM(st.distributed_sugar_kg), 0) AS distributed_sugar_kg,
              COALESCE(SUM(st.allocated_rice_kg + st.correction_rice_kg - st.distributed_rice_kg), 0) AS remaining_rice_kg,
              COALESCE(SUM(st.allocated_wheat_kg + st.correction_wheat_kg - st.distributed_wheat_kg), 0) AS remaining_wheat_kg,
              COALESCE(SUM(st.allocated_jowar_kg + st.correction_jowar_kg - st.distributed_jowar_kg), 0) AS remaining_jowar_kg,
              COALESCE(SUM(st.allocated_ragi_kg + st.correction_ragi_kg - st.distributed_ragi_kg), 0) AS remaining_ragi_kg,
              COALESCE(SUM(st.allocated_sugar_kg + st.correction_sugar_kg - st.distributed_sugar_kg), 0) AS remaining_sugar_kg
       FROM villages v
       JOIN districts d ON d.id = v.district_id
       LEFT JOIN taluks t ON t.id = v.taluk_id
       LEFT JOIN shops s ON s.village_id = v.id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       GROUP BY v.id
       ORDER BY d.name ASC, v.name ASC`
    )
    .all(currentMonth);

  const shopStocks = db
    .prepare(
      `SELECT s.id, s.shop_code, s.name AS shop_name, d.name AS district_name,
              COALESCE(t.name, '-') AS taluk_name, v.name AS village_name,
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
              COALESCE(st.allocated_rice_kg + st.correction_rice_kg - st.distributed_rice_kg, 0) AS remaining_rice_kg,
              COALESCE(st.allocated_wheat_kg + st.correction_wheat_kg - st.distributed_wheat_kg, 0) AS remaining_wheat_kg,
              COALESCE(st.allocated_jowar_kg + st.correction_jowar_kg - st.distributed_jowar_kg, 0) AS remaining_jowar_kg,
              COALESCE(st.allocated_ragi_kg + st.correction_ragi_kg - st.distributed_ragi_kg, 0) AS remaining_ragi_kg,
              COALESCE(st.allocated_sugar_kg + st.correction_sugar_kg - st.distributed_sugar_kg, 0) AS remaining_sugar_kg,
              (SELECT odr.verification_status FROM official_distribution_records odr WHERE odr.shop_id = s.id AND odr.month_year = ? ORDER BY odr.version_number DESC LIMIT 1) AS verification_status
       FROM shops s
       JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       JOIN villages v ON v.id = s.village_id
       LEFT JOIN shop_stock st ON st.shop_id = s.id AND st.month_year = ?
       ORDER BY d.name ASC, s.shop_code ASC`
    )
    .all(currentMonth, currentMonth);

  res.json({
    currentMonth,
    todayDate,
    availableMonths: cycleMonths,
    govConnection,
    summary,
    districtStocks,
    villageStocks,
    shopStocks,
  });
});
