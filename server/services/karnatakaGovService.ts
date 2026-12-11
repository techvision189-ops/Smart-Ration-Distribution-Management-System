import net from 'node:net';
import { db } from '../db.ts';
import { isValidDateString, isValidMonthString, isValidTimeString } from '../utils/dateIST.ts';
import { logAudit } from '../utils/securityHelpers.ts';

export interface GovConnectionStatus {
  connected: boolean;
  statusMessage: string;
  dataLabel: string;
  disclaimer: string;
  sourceName: string;
  sourcePortalUrl: string;
  lastUpdatedAt: string;
  detailMessage: string;
}

const OFFICIAL_PORTAL_URL = 'https://ahara.karnataka.gov.in';
const OFFICIAL_SOURCE_NAME =
  'Karnataka Food, Civil Supplies & Consumer Affairs Department (Ahara PDS Authority)';

const ALLOWED_GOV_HOSTS = new Set([
  'ahara.karnataka.gov.in',
  'ahara.kar.nic.in',
  'api.data.gov.in',
  'nfsa.gov.in',
]);

function isSafeOfficialUrl(rawUrl: string): { safe: boolean; reason?: string; url?: URL } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'Invalid official government API URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { safe: false, reason: 'Official government API connection requires HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    net.isIP(host) !== 0
  ) {
    return { safe: false, reason: 'Private or loopback network hosts are not permitted.' };
  }

  const isAllowlisted =
    ALLOWED_GOV_HOSTS.has(host) || host.endsWith('.karnataka.gov.in') || host.endsWith('.gov.in');
  if (!isAllowlisted) {
    return {
      safe: false,
      reason: 'Endpoint host is not an authorized Karnataka / Government of India domain.',
    };
  }

  return { safe: true, url: parsed };
}

function readStoredStatus(): GovConnectionStatus | null {
  try {
    const row = db
      .prepare("SELECT value, updated_at FROM system_settings WHERE key = 'gov_api_status'")
      .get() as { value: string; updated_at: string } | undefined;
    if (!row) return null;
    const parsed = JSON.parse(row.value) as GovConnectionStatus;
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredStatus(status: GovConnectionStatus): void {
  try {
    db.prepare(
      `INSERT INTO system_settings (key, value, updated_at)
       VALUES ('gov_api_status', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(JSON.stringify(status));
  } catch {
    // Non-fatal if settings table is unavailable during early startup
  }
}

export async function checkKarnatakaGovConnection(forceRefresh = false): Promise<GovConnectionStatus> {
  const cached = readStoredStatus();
  if (!forceRefresh && cached) {
    const ageMs = Date.now() - new Date(cached.lastUpdatedAt).getTime();
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 5 * 60 * 1000) {
      return cached;
    }
  }

  const nowIso = new Date().toISOString();
  const configuredUrl = process.env.KARNATAKA_AHARA_API_URL?.trim() || '';
  const configuredKey = process.env.KARNATAKA_AHARA_API_KEY?.trim() || '';

  if (!configuredUrl) {
    const unavailable: GovConnectionStatus = {
      connected: false,
      statusMessage: 'Government Data Connection Not Available',
      dataLabel: 'Separately Labelled Demonstration Data',
      disclaimer:
        'Official Karnataka Food & Civil Supplies API access is not configured in this environment. All stock, shop, and entitlement records shown below are separately labelled demonstration data — not official Government of Karnataka data.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage:
        'Authorized KARNATAKA_AHARA_API_URL / KARNATAKA_AHARA_API_KEY credentials are not present.',
    };
    saveStoredStatus(unavailable);
    return unavailable;
  }

  const safety = isSafeOfficialUrl(configuredUrl);
  if (!safety.safe || !safety.url) {
    const blocked: GovConnectionStatus = {
      connected: false,
      statusMessage: 'Government Data Connection Not Available',
      dataLabel: 'Separately Labelled Demonstration Data',
      disclaimer:
        'Configured government endpoint failed domain verification. Displaying separately labelled demonstration data only.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage: safety.reason || 'Endpoint verification failed.',
    };
    saveStoredStatus(blocked);
    return blocked;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (configuredKey) {
      headers['Authorization'] = `Bearer ${configuredKey}`;
    }
    const resp = await fetch(safety.url.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const failedStatus: GovConnectionStatus = {
        connected: false,
        statusMessage: 'Government Data Connection Not Available',
        dataLabel: 'Separately Labelled Demonstration Data',
        disclaimer:
          'Official Karnataka Food & Civil Supplies API returned an unauthorized or unavailable status. Displaying separately labelled demonstration data only.',
        sourceName: OFFICIAL_SOURCE_NAME,
        sourcePortalUrl: OFFICIAL_PORTAL_URL,
        lastUpdatedAt: nowIso,
        detailMessage: `Official endpoint responded with HTTP ${resp.status}.`,
      };
      saveStoredStatus(failedStatus);
      return failedStatus;
    }

    const connectedStatus: GovConnectionStatus = {
      connected: true,
      statusMessage: 'Connected to Official Karnataka Food & Civil Supplies Feed',
      dataLabel: 'Authorized Government Data Feed',
      disclaimer:
        'Official feed connection verified; official distribution snapshots are stored as immutable versioned records.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage: 'Official HTTPS endpoint verified.',
    };
    saveStoredStatus(connectedStatus);
    return connectedStatus;
  } catch {
    const offlineStatus: GovConnectionStatus = {
      connected: false,
      statusMessage: 'Government Data Connection Not Available',
      dataLabel: 'Separately Labelled Demonstration Data',
      disclaimer:
        'Official Karnataka Food & Civil Supplies API access is currently unreachable. Displaying separately labelled demonstration data only — never fake government records.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage: 'Official government endpoint could not be reached from this runtime.',
    };
    saveStoredStatus(offlineStatus);
    return offlineStatus;
  }
}

export function getGovConnectionStatusSync(): GovConnectionStatus {
  const stored = readStoredStatus();
  if (stored) return stored;
  return {
    connected: false,
    statusMessage: 'Government Data Connection Not Available',
    dataLabel: 'Separately Labelled Demonstration Data',
    disclaimer:
      'Official Karnataka Food & Civil Supplies API access is not configured in this environment. All records shown are separately labelled demonstration data — not official Government of Karnataka records.',
    sourceName: OFFICIAL_SOURCE_NAME,
    sourcePortalUrl: OFFICIAL_PORTAL_URL,
    lastUpdatedAt: new Date().toISOString(),
    detailMessage: 'Authorized KARNATAKA_AHARA_API_URL credentials are not configured.',
  };
}

interface OfficialFeedRecordInput {
  shop_code?: unknown;
  month_year?: unknown;
  distribution_date?: unknown;
  start_time?: unknown;
  end_time?: unknown;
  rice_kg?: unknown;
  wheat_kg?: unknown;
  jowar_kg?: unknown;
  ragi_kg?: unknown;
  sugar_kg?: unknown;
  announcement?: unknown;
}

export interface GovSyncResult {
  ok: boolean;
  syncStatus: 'Connected' | 'Unavailable' | 'Unauthorized' | 'ValidationFailed';
  message: string;
  recordsProcessed: number;
  govReferenceId: string;
  govConnection: GovConnectionStatus;
}

function recordSyncLog(params: {
  triggeredByUserId: number | null;
  actorName: string;
  endpointUrl: string;
  govReferenceId: string;
  syncStatus: 'Connected' | 'Unavailable' | 'Unauthorized' | 'ValidationFailed';
  recordsProcessed: number;
  errorMessage: string;
}): number {
  const res = db
    .prepare(
      `INSERT INTO gov_sync_logs
       (triggered_by_user_id, actor_name, source_name, endpoint_url, gov_reference_id, sync_status, records_processed, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.triggeredByUserId,
      params.actorName,
      OFFICIAL_SOURCE_NAME,
      params.endpointUrl,
      params.govReferenceId,
      params.syncStatus,
      params.recordsProcessed,
      params.errorMessage
    );
  return Number(res.lastInsertRowid);
}

export async function syncOfficialGovernmentData(
  triggeredByUserId: number | null,
  actorName: string
): Promise<GovSyncResult> {
  const configuredUrl = process.env.KARNATAKA_AHARA_API_URL?.trim() || '';
  const configuredKey = process.env.KARNATAKA_AHARA_API_KEY?.trim() || '';
  const nowIso = new Date().toISOString();

  if (!configuredUrl) {
    const detail =
      'KARNATAKA_AHARA_API_URL / KARNATAKA_AHARA_API_KEY credentials are not configured. Official government data cannot be synced or fabricated.';
    const govConnection: GovConnectionStatus = {
      connected: false,
      statusMessage: 'Government Data Connection Not Available',
      dataLabel: 'Separately Labelled Demonstration Data',
      disclaimer:
        'Official Karnataka Food & Civil Supplies API access is not configured in this environment. Displaying separately labelled demonstration data only.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage: detail,
    };
    saveStoredStatus(govConnection);
    recordSyncLog({
      triggeredByUserId,
      actorName,
      endpointUrl: '',
      govReferenceId: '',
      syncStatus: 'Unavailable',
      recordsProcessed: 0,
      errorMessage: detail,
    });
    logAudit({
      actorUserId: triggeredByUserId,
      actorRole: 'admin',
      actorName,
      action: 'GOV_SYNC_UNAVAILABLE',
      targetType: 'gov_sync_logs',
      details: detail,
    });
    return {
      ok: false,
      syncStatus: 'Unavailable',
      message: `Government Data Connection Not Available: ${detail}`,
      recordsProcessed: 0,
      govReferenceId: '',
      govConnection,
    };
  }

  const safety = isSafeOfficialUrl(configuredUrl);
  if (!safety.safe || !safety.url) {
    const detail = safety.reason || 'Configured government endpoint failed domain security checks.';
    const govConnection = await checkKarnatakaGovConnection(true);
    recordSyncLog({
      triggeredByUserId,
      actorName,
      endpointUrl: configuredUrl,
      govReferenceId: '',
      syncStatus: 'ValidationFailed',
      recordsProcessed: 0,
      errorMessage: detail,
    });
    logAudit({
      actorUserId: triggeredByUserId,
      actorRole: 'admin',
      actorName,
      action: 'GOV_SYNC_BLOCKED',
      targetType: 'gov_sync_logs',
      details: detail,
    });
    return {
      ok: false,
      syncStatus: 'ValidationFailed',
      message: detail,
      recordsProcessed: 0,
      govReferenceId: '',
      govConnection,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (configuredKey) {
      headers['Authorization'] = `Bearer ${configuredKey}`;
    }

    const resp = await fetch(safety.url.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.status === 401 || resp.status === 403) {
      const detail = `Official government API rejected authorization (HTTP ${resp.status}).`;
      const govConnection = await checkKarnatakaGovConnection(true);
      recordSyncLog({
        triggeredByUserId,
        actorName,
        endpointUrl: safety.url.origin + safety.url.pathname,
        govReferenceId: '',
        syncStatus: 'Unauthorized',
        recordsProcessed: 0,
        errorMessage: detail,
      });
      logAudit({
        actorUserId: triggeredByUserId,
        actorRole: 'admin',
        actorName,
        action: 'GOV_SYNC_UNAUTHORIZED',
        targetType: 'gov_sync_logs',
        details: detail,
      });
      return {
        ok: false,
        syncStatus: 'Unauthorized',
        message: detail,
        recordsProcessed: 0,
        govReferenceId: '',
        govConnection,
      };
    }

    if (!resp.ok) {
      const detail = `Official government API returned HTTP ${resp.status}.`;
      const govConnection = await checkKarnatakaGovConnection(true);
      recordSyncLog({
        triggeredByUserId,
        actorName,
        endpointUrl: safety.url.origin + safety.url.pathname,
        govReferenceId: '',
        syncStatus: 'Unavailable',
        recordsProcessed: 0,
        errorMessage: detail,
      });
      return {
        ok: false,
        syncStatus: 'Unavailable',
        message: `Government Data Connection Not Available: ${detail}`,
        recordsProcessed: 0,
        govReferenceId: '',
        govConnection,
      };
    }

    const body = (await resp.json()) as {
      gov_reference_id?: string;
      month_year?: string;
      records?: OfficialFeedRecordInput[];
    };

    const govRef =
      typeof body?.gov_reference_id === 'string' && body.gov_reference_id.trim().length > 0
        ? body.gov_reference_id.trim()
        : `KA-AHARA-SYNC-${Date.now()}`;

    if (!Array.isArray(body?.records) || body.records.length === 0) {
      const detail = 'Official API response did not contain any valid distribution records.';
      const govConnection = await checkKarnatakaGovConnection(true);
      recordSyncLog({
        triggeredByUserId,
        actorName,
        endpointUrl: safety.url.origin + safety.url.pathname,
        govReferenceId: govRef,
        syncStatus: 'ValidationFailed',
        recordsProcessed: 0,
        errorMessage: detail,
      });
      return {
        ok: false,
        syncStatus: 'ValidationFailed',
        message: detail,
        recordsProcessed: 0,
        govReferenceId: govRef,
        govConnection,
      };
    }

    const validatedRows: Array<{
      shop_id: number;
      district_id: number;
      taluk_id: number;
      village_id: number;
      shop_code: string;
      month_year: string;
      distribution_date: string;
      start_time: string;
      end_time: string;
      rice_kg: number;
      wheat_kg: number;
      jowar_kg: number;
      ragi_kg: number;
      sugar_kg: number;
      announcement: string;
    }> = [];

    for (const item of body.records) {
      const shopCode = typeof item.shop_code === 'string' ? item.shop_code.trim() : '';
      const mYear = typeof item.month_year === 'string' ? item.month_year.trim() : body.month_year || '';
      const distDate = typeof item.distribution_date === 'string' ? item.distribution_date.trim() : '';
      const startTime = typeof item.start_time === 'string' ? item.start_time.trim() : '';
      const endTime = typeof item.end_time === 'string' ? item.end_time.trim() : '';

      const rice = Number(item.rice_kg);
      const wheat = Number(item.wheat_kg);
      const jowar = Number(item.jowar_kg);
      const ragi = Number(item.ragi_kg);
      const sugar = Number(item.sugar_kg);

      if (
        !shopCode ||
        !isValidMonthString(mYear) ||
        !isValidDateString(distDate) ||
        !isValidTimeString(startTime) ||
        !isValidTimeString(endTime) ||
        startTime >= endTime ||
        [rice, wheat, jowar, ragi, sugar].some((n) => !Number.isFinite(n) || n < 0)
      ) {
        const detail = `Validation failed for feed item (shop_code="${shopCode}", month="${mYear}").`;
        const govConnection = await checkKarnatakaGovConnection(true);
        recordSyncLog({
          triggeredByUserId,
          actorName,
          endpointUrl: safety.url.origin + safety.url.pathname,
          govReferenceId: govRef,
          syncStatus: 'ValidationFailed',
          recordsProcessed: 0,
          errorMessage: detail,
        });
        return {
          ok: false,
          syncStatus: 'ValidationFailed',
          message: detail,
          recordsProcessed: 0,
          govReferenceId: govRef,
          govConnection,
        };
      }

      const shop = db
        .prepare('SELECT id, shop_code, district_id, taluk_id, village_id FROM shops WHERE shop_code = ?')
        .get(shopCode) as
        | { id: number; shop_code: string; district_id: number; taluk_id: number; village_id: number }
        | undefined;
      if (!shop) continue;

      validatedRows.push({
        shop_id: shop.id,
        district_id: shop.district_id,
        taluk_id: shop.taluk_id,
        village_id: shop.village_id,
        shop_code: shop.shop_code,
        month_year: mYear,
        distribution_date: distDate,
        start_time: startTime,
        end_time: endTime,
        rice_kg: rice,
        wheat_kg: wheat,
        jowar_kg: jowar,
        ragi_kg: ragi,
        sugar_kg: sugar,
        announcement:
          typeof item.announcement === 'string' && item.announcement.trim()
            ? item.announcement.trim()
            : `Official Government allocation synced under ${govRef}.`,
      });
    }

    if (validatedRows.length === 0) {
      const detail = 'No matching registered Fair Price Shops found in official feed payload.';
      const govConnection = await checkKarnatakaGovConnection(true);
      recordSyncLog({
        triggeredByUserId,
        actorName,
        endpointUrl: safety.url.origin + safety.url.pathname,
        govReferenceId: govRef,
        syncStatus: 'ValidationFailed',
        recordsProcessed: 0,
        errorMessage: detail,
      });
      return {
        ok: false,
        syncStatus: 'ValidationFailed',
        message: detail,
        recordsProcessed: 0,
        govReferenceId: govRef,
        govConnection,
      };
    }

    db.exec('BEGIN IMMEDIATE;');
    try {
      const insRecord = db.prepare(
        `INSERT INTO official_distribution_records
         (month_year, district_id, taluk_id, village_id, shop_id, gov_source_ref, gov_source_name,
          version_number, distribution_date, start_time, end_time,
          rice_kg, wheat_kg, jowar_kg, ragi_kg, sugar_kg, announcement, verification_status, retrieved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Verified', ?)`
      );

      for (const row of validatedRows) {
        const verRow = db
          .prepare(
            'SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM official_distribution_records WHERE shop_id = ? AND month_year = ?'
          )
          .get(row.shop_id, row.month_year) as { max_ver: number };
        const nextVer = verRow.max_ver + 1;

        const inserted = insRecord.run(
          row.month_year,
          row.district_id,
          row.taluk_id,
          row.village_id,
          row.shop_id,
          govRef,
          OFFICIAL_SOURCE_NAME,
          nextVer,
          row.distribution_date,
          row.start_time,
          row.end_time,
          row.rice_kg,
          row.wheat_kg,
          row.jowar_kg,
          row.ragi_kg,
          row.sugar_kg,
          row.announcement,
          nowIso
        );
        const officialRecordId = Number(inserted.lastInsertRowid);

        db.prepare(
          `INSERT INTO notifications
           (shop_id, beneficiary_id, recipient_role, official_record_id, notif_type, title, message)
           VALUES (?, NULL, 'admin', ?, 'official_update', ?, ?)`
        ).run(
          row.shop_id,
          officialRecordId,
          `Official Record Synced (${row.shop_code} v${nextVer})`,
          `Verified government snapshot (${govRef}) retrieved for ${row.month_year}. Ready to forward to shop owner.`
        );
      }

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const govConnection: GovConnectionStatus = {
      connected: true,
      statusMessage: 'Connected to Official Karnataka Food & Civil Supplies Feed',
      dataLabel: 'Authorized Government Data Feed',
      disclaimer:
        'Official feed connection verified; immutable versioned snapshots recorded.',
      sourceName: OFFICIAL_SOURCE_NAME,
      sourcePortalUrl: OFFICIAL_PORTAL_URL,
      lastUpdatedAt: nowIso,
      detailMessage: `Synced ${validatedRows.length} verified records (${govRef}).`,
    };
    saveStoredStatus(govConnection);

    recordSyncLog({
      triggeredByUserId,
      actorName,
      endpointUrl: safety.url.origin + safety.url.pathname,
      govReferenceId: govRef,
      syncStatus: 'Connected',
      recordsProcessed: validatedRows.length,
      errorMessage: '',
    });

    logAudit({
      actorUserId: triggeredByUserId,
      actorRole: 'admin',
      actorName,
      action: 'GOV_SYNC_SUCCESS',
      targetType: 'official_distribution_records',
      targetId: govRef,
      details: `Created ${validatedRows.length} immutable verified version records.`,
    });

    return {
      ok: true,
      syncStatus: 'Connected',
      message: `Synced ${validatedRows.length} verified official records (${govRef}).`,
      recordsProcessed: validatedRows.length,
      govReferenceId: govRef,
      govConnection,
    };
  } catch (err) {
    const detail =
      err instanceof Error ? err.message : 'Official government endpoint could not be reached.';
    const govConnection = await checkKarnatakaGovConnection(true);
    recordSyncLog({
      triggeredByUserId,
      actorName,
      endpointUrl: safety.url.origin + safety.url.pathname,
      govReferenceId: '',
      syncStatus: 'Unavailable',
      recordsProcessed: 0,
      errorMessage: detail,
    });
    logAudit({
      actorUserId: triggeredByUserId,
      actorRole: 'admin',
      actorName,
      action: 'GOV_SYNC_ERROR',
      targetType: 'gov_sync_logs',
      details: detail,
    });
    return {
      ok: false,
      syncStatus: 'Unavailable',
      message: `Government Data Connection Not Available: ${detail}`,
      recordsProcessed: 0,
      govReferenceId: '',
      govConnection,
    };
  }
}

export function getLatestOfficialRecords(filters: {
  districtId?: number;
  talukId?: number;
  villageId?: number;
  shopId?: number;
  month?: string;
}) {
  const whereParts: string[] = [];
  const params: Array<string | number> = [];

  if (filters.month && isValidMonthString(filters.month)) {
    whereParts.push('odr.month_year = ?');
    params.push(filters.month);
  }
  if (filters.districtId && Number.isInteger(filters.districtId)) {
    whereParts.push('odr.district_id = ?');
    params.push(filters.districtId);
  }
  if (filters.talukId && Number.isInteger(filters.talukId)) {
    whereParts.push('odr.taluk_id = ?');
    params.push(filters.talukId);
  }
  if (filters.villageId && Number.isInteger(filters.villageId)) {
    whereParts.push('odr.village_id = ?');
    params.push(filters.villageId);
  }
  if (filters.shopId && Number.isInteger(filters.shopId)) {
    whereParts.push('odr.shop_id = ?');
    params.push(filters.shopId);
  }

  const whereClause = whereParts.length > 0 ? `AND ${whereParts.join(' AND ')}` : '';

  return db
    .prepare(
      `SELECT odr.*,
              d.name AS district_name, d.code AS district_code,
              t.name AS taluk_name, t.code AS taluk_code,
              v.name AS village_name, v.pincode,
              s.shop_code, s.name AS shop_name,
              asf.id AS admin_forward_id,
              asf.forwarded_at AS admin_forwarded_at,
              asf.forwarded_by_name AS admin_forwarded_by,
              scf.id AS shop_forward_id,
              scf.forwarded_at AS shop_forwarded_at,
              scf.forwarded_by_name AS shop_forwarded_by,
              COALESCE(scf.recipient_count, 0) AS shop_recipient_count
       FROM official_distribution_records odr
       JOIN districts d ON d.id = odr.district_id
       JOIN taluks t ON t.id = odr.taluk_id
       JOIN villages v ON v.id = odr.village_id
       JOIN shops s ON s.id = odr.shop_id
       LEFT JOIN admin_shop_forwards asf ON asf.official_record_id = odr.id
       LEFT JOIN shop_customer_forwards scf ON scf.admin_forward_id = asf.id
       WHERE odr.version_number = (
         SELECT MAX(odr2.version_number)
         FROM official_distribution_records odr2
         WHERE odr2.shop_id = odr.shop_id AND odr2.month_year = odr.month_year
       )
       ${whereClause}
       ORDER BY odr.month_year DESC, d.name ASC, s.shop_code ASC`
    )
    .all(...params);
}
