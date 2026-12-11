import { Router } from 'express';
import {
  db,
  getCurrentMonthIST,
  getQuotaByCardType,
} from '../db.ts';
import {
  hashPassword,
  requireAuth,
  revokeSessionByJti,
  signToken,
  verifyPassword,
  verifyPlainSecretConstantTime,
  verifyToken,
} from '../auth.ts';
import { logAudit, maskRationCardNo } from '../utils/securityHelpers.ts';

export const authRouter = Router();

const PENDING_ADMIN_IDENTIFIER = '__pending_admin_setup__';

function getUserProfile(userId: number) {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.shop_id,
              s.shop_code, s.name AS shop_name,
              d.name AS district_name, t.name AS taluk_name, v.name AS village_name,
              b.id AS beneficiary_id, b.ration_card_no, b.card_type,
              COALESCE(lp.lang, 'en') AS preferred_lang
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       LEFT JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       LEFT JOIN villages v ON v.id = s.village_id
       LEFT JOIN beneficiaries b ON b.user_id = u.id
       LEFT JOIN language_preferences lp ON lp.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return undefined;
  return {
    ...row,
    ration_card_no: row.ration_card_no ? maskRationCardNo(String(row.ration_card_no)) : null,
  };
}

authRouter.get('/status', (_req, res) => {
  const adminRow = db
    .prepare("SELECT id, email, password_hash FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1")
    .get() as { id: number; email: string; password_hash: string | null } | undefined;

  const claimedAdminRow = db
    .prepare(
      `SELECT id
       FROM users
       WHERE role = 'admin'
         AND password_hash IS NOT NULL
         AND TRIM(password_hash) != ''
         AND LOWER(email) != ?
       ORDER BY id ASC
       LIMIT 1`
    )
    .get(PENDING_ADMIN_IDENTIFIER) as { id: number } | undefined;

  const envAdminPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const envInitTokenSet = Boolean(process.env.ADMIN_INIT_TOKEN && process.env.ADMIN_INIT_TOKEN.trim().length > 0);
  const adminExists = Boolean(adminRow) || envAdminPasscodeSet;
  const adminClaimed = envAdminPasscodeSet || Boolean(claimedAdminRow);
  const adminSetupAuthorized = !adminClaimed && !envAdminPasscodeSet;
  const adminRecoveryAuthorized = envInitTokenSet || envAdminPasscodeSet;

  const demoRows = db
    .prepare(
      `SELECT u.email, u.full_name, u.role,
              CASE WHEN u.password_hash IS NOT NULL THEN 1 ELSE 0 END AS is_activated,
              s.shop_code, s.name AS shop_name,
              b.ration_card_no, b.card_type
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       LEFT JOIN beneficiaries b ON b.user_id = u.id
       WHERE u.email LIKE '%@smartration.demo' AND u.role = 'customer'
       ORDER BY u.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const demoAccounts = demoRows.map((row) => ({
    ...row,
    ration_card_no: row.ration_card_no ? maskRationCardNo(String(row.ration_card_no)) : null,
  }));

  res.json({
    adminEmail: '',
    adminExists,
    adminClaimed,
    adminSetupAuthorized,
    adminRequiresInitToken: envInitTokenSet,
    adminRecoveryAuthorized,
    envAdminPasscodeSet,
    currentMonth: getCurrentMonthIST(),
    demoAccounts,
  });
});

authRouter.post('/bootstrap-admin', (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({ error: 'Administrator authentication is managed via server configuration.' });
    return;
  }

  const { setupToken, identifier, email, fullName, password } = req.body as {
    setupToken?: string;
    identifier?: string;
    email?: string;
    fullName?: string;
    password?: string;
  };

  // If ADMIN_INIT_TOKEN is configured in server secrets, enforce constant-time verification.
  // When unset and no admin credential hash is stored, allow one-time atomic setup that locks immediately once claimed.
  const configuredInitToken = process.env.ADMIN_INIT_TOKEN?.trim();
  if (configuredInitToken) {
    if (
      typeof setupToken !== 'string' ||
      !setupToken.trim() ||
      !verifyPlainSecretConstantTime(setupToken.trim(), configuredInitToken)
    ) {
      logAudit({
        actorRole: 'anonymous',
        actorName: (identifier || email || 'Unknown').trim() || 'Unknown',
        action: 'BLOCKED_UNAUTHORIZED_ADMIN_BOOTSTRAP',
        targetType: 'auth',
        details: 'Blocked unauthorized administrator initialization attempt with missing or invalid setup token.',
      });
      res.status(401).json({ error: 'Invalid or unauthorized administrator initialization token.' });
      return;
    }
  }

  const adminIdInput = (identifier || email || '').trim().toLowerCase();
  if (
    adminIdInput.length < 3 ||
    adminIdInput.length > 100 ||
    /\s/.test(adminIdInput) ||
    adminIdInput === PENDING_ADMIN_IDENTIFIER
  ) {
    res.status(400).json({ error: 'Valid Admin Username / Admin ID (3-100 characters, no spaces) is required.' });
    return;
  }

  if (typeof password !== 'string' || password.trim().length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  const requestedName = (fullName || '').trim();
  const hashed = hashPassword(password.trim());

  db.exec('BEGIN IMMEDIATE;');
  let provisionedAdminId: number;
  let resolvedAdminName = requestedName || 'State Supply Administrator';
  try {
    const alreadyClaimed = db
      .prepare(
        `SELECT id
         FROM users
         WHERE role = 'admin'
           AND password_hash IS NOT NULL
           AND TRIM(password_hash) != ''
           AND LOWER(email) != ?
         LIMIT 1`
      )
      .get(PENDING_ADMIN_IDENTIFIER) as { id: number } | undefined;

    if (alreadyClaimed) {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: 'Administrator credentials are already configured. Please sign in.' });
      return;
    }

    const existingWithIdentifier = db
      .prepare('SELECT id, role FROM users WHERE LOWER(email) = ?')
      .get(adminIdInput) as { id: number; role: string } | undefined;

    if (existingWithIdentifier && existingWithIdentifier.role !== 'admin') {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: 'This Admin Username / Admin ID is already assigned to another account.' });
      return;
    }

    const unclaimedAdmin = db
      .prepare(
        `SELECT id, full_name
         FROM users
         WHERE role = 'admin'
           AND (password_hash IS NULL OR TRIM(password_hash) = '' OR LOWER(email) = ?)
         ORDER BY id ASC
         LIMIT 1`
      )
      .get(PENDING_ADMIN_IDENTIFIER) as { id: number; full_name: string } | undefined;

    if (unclaimedAdmin) {
      resolvedAdminName = requestedName || unclaimedAdmin.full_name || 'State Supply Administrator';
      const upd = db
        .prepare(
          `UPDATE users
           SET email = ?, full_name = ?, password_hash = ?, status = 'active'
           WHERE id = ?
             AND role = 'admin'
             AND (password_hash IS NULL OR TRIM(password_hash) = '' OR LOWER(email) = ?)`
        )
        .run(adminIdInput, resolvedAdminName, hashed, unclaimedAdmin.id, PENDING_ADMIN_IDENTIFIER);

      if (upd.changes === 0) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Administrator credentials are already configured.' });
        return;
      }
      provisionedAdminId = unclaimedAdmin.id;
    } else {
      const ins = db
        .prepare("INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, '', 'admin', ?, NULL)")
        .run(adminIdInput, resolvedAdminName, hashed);
      provisionedAdminId = Number(ins.lastInsertRowid);
    }

    // Revoke any prior sessions for this admin account before issuing a fresh token
    db.prepare(
      `UPDATE auth_sessions
       SET revoked_at = datetime('now')
       WHERE user_id = ? AND role = 'admin' AND revoked_at IS NULL`
    ).run(provisionedAdminId);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Administrator setup failed.' });
    return;
  }

  logAudit({
    actorUserId: provisionedAdminId,
    actorRole: 'admin',
    actorName: resolvedAdminName,
    action: 'ADMIN_INITIALIZED',
    targetType: 'users',
    targetId: provisionedAdminId,
    details: 'Authorized administrator credentials configured via one-time secure setup; prior admin sessions revoked.',
  });

  const token = signToken(provisionedAdminId, 'admin');
  res.json({
    token,
    user: getUserProfile(provisionedAdminId),
  });
});

authRouter.post('/admin-recover', (req, res) => {
  const configuredInitToken = process.env.ADMIN_INIT_TOKEN?.trim();
  const configuredAdminPasscode = process.env.ADMIN_PASSCODE?.trim();
  const recoverySecrets = [configuredInitToken, configuredAdminPasscode].filter(
    (secret): secret is string => Boolean(secret && secret.length > 0)
  );

  if (recoverySecrets.length === 0) {
    logAudit({
      actorRole: 'anonymous',
      actorName: 'Unauthenticated Client',
      action: 'ADMIN_RECOVERY_LOCKED',
      targetType: 'auth',
      details: 'Rejected admin password recovery because neither ADMIN_INIT_TOKEN nor ADMIN_PASSCODE is configured.',
    });
    res.status(403).json({
      error:
        'Admin password recovery is locked. Configure ADMIN_INIT_TOKEN in your server secrets before updating the administrator password.',
    });
    return;
  }

  const { authorizationToken, identifier, email, newIdentifier, newPassword } = req.body as {
    authorizationToken?: string;
    identifier?: string;
    email?: string;
    newIdentifier?: string;
    newPassword?: string;
  };

  const submittedToken = typeof authorizationToken === 'string' ? authorizationToken.trim() : '';
  const isAuthorized =
    submittedToken.length > 0 &&
    recoverySecrets.some((secret) => verifyPlainSecretConstantTime(submittedToken, secret));

  const cleanId = (identifier || email || '').trim().toLowerCase();
  const cleanNewId = (newIdentifier || '').trim().toLowerCase();

  if (!isAuthorized) {
    logAudit({
      actorRole: 'anonymous',
      actorName: cleanId || 'Unknown',
      action: 'BLOCKED_ADMIN_RECOVERY',
      targetType: 'auth',
      details: 'Blocked unauthorized administrator password recovery attempt with invalid server token.',
    });
    res.status(401).json({ error: 'Invalid or unauthorized server authorization token.' });
    return;
  }

  if (!cleanId) {
    res.status(400).json({ error: 'Existing Admin ID / Username is required.' });
    return;
  }

  if (
    cleanNewId &&
    (cleanNewId.length < 3 || cleanNewId.length > 100 || /\s/.test(cleanNewId) || cleanNewId === PENDING_ADMIN_IDENTIFIER)
  ) {
    res.status(400).json({ error: 'New Admin Username / Admin ID must be 3-100 characters with no spaces.' });
    return;
  }

  if (typeof newPassword !== 'string' || newPassword.trim().length < 8) {
    res.status(400).json({ error: 'New administrator password must be at least 8 characters.' });
    return;
  }

  const adminUser = db
    .prepare("SELECT id, email, full_name FROM users WHERE role = 'admin' AND LOWER(email) = ? LIMIT 1")
    .get(cleanId) as { id: number; email: string; full_name: string } | undefined;

  if (!adminUser) {
    logAudit({
      actorRole: 'anonymous',
      actorName: cleanId,
      action: 'ADMIN_RECOVERY_TARGET_NOT_FOUND',
      targetType: 'users',
      details: 'Authorized admin recovery attempted for non-matching admin identifier.',
    });
    res.status(404).json({ error: 'No administrator account matched that username.' });
    return;
  }

  const targetIdentifier = cleanNewId || adminUser.email;
  if (cleanNewId && cleanNewId !== adminUser.email.toLowerCase()) {
    const conflict = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1')
      .get(cleanNewId, adminUser.id) as { id: number } | undefined;
    if (conflict) {
      res.status(409).json({ error: 'That new Admin Username / Admin ID is already used by another account.' });
      return;
    }
  }

  const hashed = hashPassword(newPassword.trim());

  db.exec('BEGIN IMMEDIATE;');
  try {
    const upd = db
      .prepare("UPDATE users SET email = ?, password_hash = ? WHERE id = ? AND role = 'admin'")
      .run(targetIdentifier, hashed, adminUser.id);

    if (upd.changes !== 1) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Administrator account could not be updated.' });
      return;
    }

    db.prepare(
      `UPDATE auth_sessions
       SET revoked_at = datetime('now')
       WHERE user_id = ? AND role = 'admin' AND revoked_at IS NULL`
    ).run(adminUser.id);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Administrator password recovery failed.' });
    return;
  }

  logAudit({
    actorUserId: adminUser.id,
    actorRole: 'admin',
    actorName: adminUser.full_name,
    action: 'ADMIN_PASSWORD_RECOVERED',
    targetType: 'users',
    targetId: adminUser.id,
    details: 'Administrator credentials updated via authorized server secret recovery; prior admin sessions revoked.',
  });

  res.json({
    recovered: true,
    message: 'Administrator credentials updated securely and prior sessions revoked. Sign in below with your new credentials.',
  });
});

authRouter.post('/activate-demo', (req, res) => {
  const { email, identifier, password } = req.body as {
    email?: string;
    identifier?: string;
    password?: string;
  };
  const rawId = (identifier || email || '').trim();
  if (!rawId || typeof password !== 'string') {
    res.status(400).json({ error: 'Name/email and password are required.' });
    return;
  }
  const cleanId = rawId.toLowerCase();
  if (password.trim().length < 6) {
    res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
    return;
  }

  const user = db
    .prepare(
      `SELECT u.id, u.full_name, u.role, u.password_hash
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       LEFT JOIN beneficiaries b ON b.user_id = u.id
       WHERE LOWER(u.email) = ?
          OR (u.role != 'admin' AND LOWER(u.full_name) = ?)
          OR (u.role = 'shop_owner' AND LOWER(s.shop_code) = ?)
          OR (u.role = 'customer' AND LOWER(b.ration_card_no) = ?)`
    )
    .get(cleanId, cleanId, cleanId, cleanId) as
    | { id: number; full_name: string; role: 'admin' | 'shop_owner' | 'customer'; password_hash: string | null }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (user.role === 'admin') {
    res.status(403).json({ error: 'Use admin setup endpoint for administrator account.' });
    return;
  }
  if (user.role === 'shop_owner') {
    res.status(403).json({
      error: 'Unauthenticated activation is disabled for Shop Owner accounts. Use the authorized Reset Credentials flow.',
    });
    return;
  }
  if (user.password_hash) {
    res.status(409).json({ error: 'This account is already activated. Please sign in with your password.' });
    return;
  }

  const hashed = hashPassword(password.trim());
  const result = db
    .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash IS NULL')
    .run(hashed, user.id);

  if (result.changes === 0) {
    res.status(409).json({ error: 'Account already activated. Please sign in.' });
    return;
  }

  logAudit({
    actorUserId: user.id,
    actorRole: user.role,
    actorName: user.full_name,
    action: 'DEMO_ACCOUNT_ACTIVATED',
    targetType: 'users',
    targetId: user.id,
    details: `Activated ${user.role} demo account.`,
  });

  const token = signToken(user.id, user.role);
  res.json({
    token,
    user: getUserProfile(user.id),
  });
});

function parseCustomerNumericId(raw: string): number | null {
  const match = raw.trim().match(/^(?:#|cust[-_\s]*)?0*(\d+)$/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 2147483647 ? parsed : null;
}

function normalizeRationCardCompare(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]+/g, '');
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

const forgotPasswordAttempts = new Map<string, { count: number; resetAt: number }>();
const FORGOT_WINDOW_MS = 15 * 60 * 1000;
const FORGOT_MAX_ATTEMPTS = 5;

function checkForgotRateLimit(key: string): boolean {
  const now = Date.now();
  if (forgotPasswordAttempts.size > 500) {
    for (const [k, entry] of forgotPasswordAttempts.entries()) {
      if (now > entry.resetAt) forgotPasswordAttempts.delete(k);
    }
  }
  const existing = forgotPasswordAttempts.get(key);
  if (!existing || now > existing.resetAt) {
    return true;
  }
  return existing.count < FORGOT_MAX_ATTEMPTS;
}

function recordForgotFailure(key: string): void {
  const now = Date.now();
  const existing = forgotPasswordAttempts.get(key);
  if (!existing || now > existing.resetAt) {
    forgotPasswordAttempts.set(key, { count: 1, resetAt: now + FORGOT_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

authRouter.post('/login', (req, res) => {
  const { email, identifier, password, role } = req.body as {
    email?: string;
    identifier?: string;
    password?: string;
    role?: 'admin' | 'shop_owner' | 'customer';
  };

  const rawId = (identifier || email || '').trim();
  if (!rawId || typeof password !== 'string' || !password) {
    res.status(400).json({
      error:
        role === 'admin'
          ? 'Administrator username and password are required.'
          : role === 'shop_owner'
            ? 'Shop Owner Username / Shop ID and Password are required.'
            : 'Customer ID / Ration Card Number and password are required.',
    });
    return;
  }

  const cleanId = rawId.toLowerCase();
  if (cleanId === PENDING_ADMIN_IDENTIFIER) {
    res.status(401).json({
      error:
        role === 'shop_owner'
          ? 'Invalid Shop Owner Username/Shop ID or Password'
          : 'Invalid administrator credentials.',
    });
    return;
  }

  const compactCardId = normalizeRationCardCompare(rawId);
  const allowCustomerLookup = !role || role === 'customer';
  const parsedCustomerId = allowCustomerLookup ? parseCustomerNumericId(rawId) : null;

  const user = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.password_hash,
              COALESCE(u.status, 'active') AS account_status,
              b.id AS beneficiary_id, b.status AS beneficiary_status
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       LEFT JOIN beneficiaries b ON b.user_id = u.id
       WHERE LOWER(u.email) = ?
          OR (? = 1 AND u.role = 'customer' AND LOWER(u.full_name) = ?)
          OR (u.role = 'shop_owner' AND LOWER(s.shop_code) = ?)
          OR (? = 1 AND u.role = 'customer' AND (
                LOWER(TRIM(b.ration_card_no)) = ?
             OR (? != '' AND UPPER(REPLACE(REPLACE(b.ration_card_no, '-', ''), ' ', '')) = ?)
             OR (? > 0 AND b.id = ?)
          ))
       ORDER BY
         CASE WHEN ? != '' AND u.role = ? THEN 0 ELSE 1 END,
         CASE WHEN ? > 0 AND b.id = ? THEN 0 ELSE 1 END,
         u.id ASC
       LIMIT 1`
    )
    .get(
      cleanId,
      allowCustomerLookup ? 1 : 0,
      cleanId,
      cleanId,
      allowCustomerLookup ? 1 : 0,
      cleanId,
      compactCardId.length >= 6 ? compactCardId : '',
      compactCardId,
      parsedCustomerId ?? -1,
      parsedCustomerId ?? -1,
      role || '',
      role || '',
      parsedCustomerId ?? -1,
      parsedCustomerId ?? -1
    ) as
    | {
        id: number;
        email: string;
        full_name: string;
        role: 'admin' | 'shop_owner' | 'customer';
        password_hash: string | null;
        account_status: string;
        beneficiary_id: number | null;
        beneficiary_status: string | null;
      }
    | undefined;

  if (!user) {
    logAudit({
      actorRole: role || 'anonymous',
      actorName: rawId,
      action: 'LOGIN_FAILED',
      targetType: 'auth',
      details: 'Unknown identifier login attempt.',
    });
    res.status(401).json({
      error:
        role === 'admin'
          ? 'Invalid administrator username or password.'
          : role === 'shop_owner'
            ? 'Invalid Shop Owner Username/Shop ID or Password'
            : 'Invalid Customer ID / Ration Card Number or password.',
    });
    return;
  }

  if (role && user.role !== role) {
    logAudit({
      actorUserId: user.id,
      actorRole: user.role,
      actorName: user.full_name,
      action: 'LOGIN_ROLE_MISMATCH',
      targetType: 'auth',
      details: `Attempted login under role "${role}".`,
    });
    res.status(403).json({ error: `This account is registered under the "${user.role.replace('_', ' ')}" role.` });
    return;
  }

  if (user.role === 'shop_owner' && user.account_status === 'inactive') {
    logAudit({
      actorUserId: user.id,
      actorRole: 'shop_owner',
      actorName: user.full_name,
      action: 'LOGIN_BLOCKED_INACTIVE_OWNER',
      targetType: 'users',
      targetId: user.id,
      details: 'Blocked sign-in attempt for deactivated shop owner account.',
    });
    res.status(403).json({
      error: 'Your Shop Owner account is currently deactivated. Please contact District Administration for reactivation.',
    });
    return;
  }

  if (user.role === 'customer' && user.beneficiary_status === 'suspended') {
    logAudit({
      actorUserId: user.id,
      actorRole: 'customer',
      actorName: user.full_name,
      action: 'LOGIN_BLOCKED_SUSPENDED',
      targetType: 'beneficiaries',
      targetId: user.beneficiary_id ?? user.id,
      details: 'Blocked sign-in attempt for suspended beneficiary account.',
    });
    res.status(403).json({
      error: 'Your customer ration card account is currently suspended. Please contact your Fair Price Shop or District Administration.',
    });
    return;
  }

  if (user.role === 'admin') {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!verifyPlainSecretConstantTime(password, envPasscode)) {
        logAudit({
          actorUserId: user.id,
          actorRole: 'admin',
          actorName: user.full_name,
          action: 'LOGIN_FAILED',
          targetType: 'auth',
          details: 'Invalid administrator passcode.',
        });
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
    } else if (!user.password_hash || user.email.toLowerCase() === PENDING_ADMIN_IDENTIFIER) {
      res.status(400).json({
        error: 'Administrator credentials are not configured yet. Complete the secure Admin setup screen first.',
      });
      return;
    } else if (!verifyPassword(password, user.password_hash)) {
      logAudit({
        actorUserId: user.id,
        actorRole: 'admin',
        actorName: user.full_name,
        action: 'LOGIN_FAILED',
        targetType: 'auth',
        details: 'Invalid administrator credentials.',
      });
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
  } else {
    if (!user.password_hash) {
      res.status(400).json({
        error:
          user.role === 'shop_owner'
            ? 'This Shop Owner account does not have an active password yet. Open the Reset Credentials tab to set your new credentials.'
            : 'This account has not completed password setup yet. Please register or contact your Fair Price Shop administrator.',
      });
      return;
    }
    if (!verifyPassword(password, user.password_hash)) {
      logAudit({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.full_name,
        action: 'LOGIN_FAILED',
        targetType: 'auth',
        details: 'Invalid password.',
      });
      res.status(401).json({
        error:
          user.role === 'shop_owner'
            ? 'Invalid Shop Owner Username/Shop ID or Password'
            : 'Invalid Customer ID / Ration Card Number or password.',
      });
      return;
    }
  }

  const token = signToken(user.id, user.role);
  logAudit({
    actorUserId: user.id,
    actorRole: user.role,
    actorName: user.full_name,
    action: 'LOGIN_SUCCESS',
    targetType: 'auth',
    targetId: user.id,
    details: `Authenticated session started for ${user.role}.`,
  });

  res.json({
    token,
    user: getUserProfile(user.id),
  });
});

authRouter.post('/customer-forgot-password', (req, res) => {
  const { identifier, rationCardNo, email, phone, newPassword } = req.body as {
    identifier?: string;
    rationCardNo?: string;
    email?: string;
    phone?: string;
    newPassword?: string;
  };

  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanCard = (rationCardNo || '').trim().toUpperCase();
  const compactCard = normalizeRationCardCompare(cleanCard);
  const cleanPhone = normalizePhoneDigits(phone || '');
  const cleanOptionalId = (identifier || '').trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid registered email address.' });
    return;
  }
  if (!cleanCard || compactCard.length < 6) {
    res.status(400).json({ error: 'Please enter your full registered Ration Card Number.' });
    return;
  }
  if (!/^\d{10}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter your registered 10-digit mobile number.' });
    return;
  }
  if (typeof newPassword !== 'string' || newPassword.trim().length < 6 || newPassword.trim().length > 128) {
    res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
    return;
  }

  const rateKey = `${req.ip || 'unknown'}:${cleanEmail}`;
  if (!checkForgotRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Too many failed recovery attempts. Please wait 15 minutes before trying again or visit your Fair Price Shop helpdesk.',
    });
    return;
  }

  const candidate = db
    .prepare(
      `SELECT u.id AS user_id, u.email, u.full_name, u.phone, u.password_hash,
              b.id AS beneficiary_id, b.ration_card_no, b.status AS beneficiary_status
       FROM users u
       JOIN beneficiaries b ON b.user_id = u.id
       WHERE u.role = 'customer' AND LOWER(u.email) = ?
       LIMIT 1`
    )
    .get(cleanEmail) as
    | {
        user_id: number;
        email: string;
        full_name: string;
        phone: string;
        password_hash: string | null;
        beneficiary_id: number;
        ration_card_no: string;
        beneficiary_status: string;
      }
    | undefined;

  let identifierMatches = true;
  if (cleanOptionalId) {
    const parsedId = parseCustomerNumericId(cleanOptionalId);
    const compactOptional = normalizeRationCardCompare(cleanOptionalId);
    identifierMatches = Boolean(
      candidate &&
        ((parsedId && parsedId === candidate.beneficiary_id) ||
          cleanOptionalId.toLowerCase() === candidate.email.toLowerCase() ||
          compactOptional === normalizeRationCardCompare(candidate.ration_card_no))
    );
  }

  const storedPhone = candidate ? normalizePhoneDigits(candidate.phone || '') : '';
  const storedCardCompact = candidate ? normalizeRationCardCompare(candidate.ration_card_no) : '';

  const allFactorsMatch = Boolean(
    candidate &&
      candidate.password_hash &&
      candidate.beneficiary_status === 'active' &&
      storedPhone.length === 10 &&
      verifyPlainSecretConstantTime(cleanPhone, storedPhone) &&
      storedCardCompact.length >= 6 &&
      verifyPlainSecretConstantTime(compactCard, storedCardCompact) &&
      identifierMatches
  );

  if (!allFactorsMatch || !candidate) {
    recordForgotFailure(rateKey);
    logAudit({
      actorRole: 'anonymous',
      actorName: cleanEmail,
      action: 'CUSTOMER_FORGOT_PASSWORD_REJECTED',
      targetType: 'auth',
      details: 'Customer password reset rejected due to non-matching verification details or ineligible account.',
    });
    res.status(401).json({
      error:
        'Identity verification failed. Please confirm your registered Email, full Ration Card Number, and 10-digit Mobile Number, or contact your Fair Price Shop helpdesk.',
    });
    return;
  }

  const hashed = hashPassword(newPassword.trim());

  db.exec('BEGIN IMMEDIATE;');
  try {
    const upd = db
      .prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'customer' AND password_hash IS NOT NULL")
      .run(hashed, candidate.user_id);

    if (upd.changes !== 1) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: 'Unable to update password for this customer account.' });
      return;
    }

    db.prepare(
      `UPDATE auth_sessions
       SET revoked_at = datetime('now')
       WHERE user_id = ? AND role = 'customer' AND revoked_at IS NULL`
    ).run(candidate.user_id);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Password recovery failed.' });
    return;
  }

  forgotPasswordAttempts.delete(rateKey);
  logAudit({
    actorUserId: candidate.user_id,
    actorRole: 'customer',
    actorName: candidate.full_name,
    action: 'CUSTOMER_PASSWORD_RESET',
    targetType: 'users',
    targetId: candidate.user_id,
    details: `Customer password reset after multi-factor identity verification; prior active sessions revoked.`,
  });

  const formattedCustomerId = `CUST-${String(candidate.beneficiary_id).padStart(4, '0')}`;
  res.json({
    reset: true,
    customerId: candidate.beneficiary_id,
    formattedCustomerId,
    message: `Password updated successfully for ${formattedCustomerId}. You may now sign in with your new password.`,
  });
});

// List existing Shop Owner accounts and their associated Shop IDs (never returns passwords, hashes, usernames, or phone numbers)
authRouter.get('/shop-owner-accounts', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id AS owner_id,
              u.full_name,
              COALESCE(u.status, 'active') AS status,
              CASE WHEN u.password_hash IS NOT NULL AND TRIM(u.password_hash) != '' THEN 1 ELSE 0 END AS has_password,
              u.shop_id,
              s.shop_code,
              s.name AS shop_name,
              d.name AS district_name,
              t.name AS taluk_name,
              v.name AS village_name
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       LEFT JOIN districts d ON d.id = s.district_id
       LEFT JOIN taluks t ON t.id = s.taluk_id
       LEFT JOIN villages v ON v.id = s.village_id
       WHERE u.role = 'shop_owner'
       ORDER BY u.id ASC`
    )
    .all() as Array<{
    owner_id: number;
    full_name: string;
    status: 'active' | 'inactive';
    has_password: number;
    shop_id: number | null;
    shop_code: string | null;
    shop_name: string | null;
    district_name: string | null;
    taluk_name: string | null;
    village_name: string | null;
  }>;

  const claimedAdmin = db
    .prepare(
      `SELECT id
       FROM users
       WHERE role = 'admin'
         AND password_hash IS NOT NULL
         AND TRIM(password_hash) != ''
         AND LOWER(email) != ?
       LIMIT 1`
    )
    .get(PENDING_ADMIN_IDENTIFIER) as { id: number } | undefined;

  const envAdminPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const envInitTokenSet = Boolean(process.env.ADMIN_INIT_TOKEN?.trim());
  const serverTokenConfigured = envInitTokenSet || envAdminPasscodeSet;

  res.json({
    accounts: rows.map((r) => ({
      ...r,
      has_password: Boolean(r.has_password),
    })),
    adminClaimed: envAdminPasscodeSet || Boolean(claimedAdmin),
    serverTokenConfigured,
  });
});

// Authorized atomic Shop Owner credential replacement (preserves owner DB ID, shop assignment, stock & distribution history)
authRouter.post('/shop-owner-reset-credentials', (req, res) => {
  const {
    ownerId,
    newUsername,
    newShopCode,
    newPassword,
    verificationMethod,
    adminIdentifier,
    adminPassword,
    currentPassword,
    registeredPhone,
    serverToken,
  } = req.body as {
    ownerId?: number | string;
    newUsername?: string;
    newShopCode?: string;
    newPassword?: string;
    verificationMethod?: 'admin_session' | 'admin_credentials' | 'current_password' | 'registered_phone' | 'server_token';
    adminIdentifier?: string;
    adminPassword?: string;
    currentPassword?: string;
    registeredPhone?: string;
    serverToken?: string;
  };

  const parsedOwnerId = Number(ownerId);
  if (!Number.isInteger(parsedOwnerId) || parsedOwnerId <= 0) {
    res.status(400).json({ error: 'Please select a valid existing Shop Owner account.' });
    return;
  }

  const cleanNewUsername = (newUsername || '').trim().toLowerCase();
  if (
    cleanNewUsername.length < 3 ||
    cleanNewUsername.length > 100 ||
    /\s/.test(cleanNewUsername) ||
    cleanNewUsername === PENDING_ADMIN_IDENTIFIER
  ) {
    res.status(400).json({ error: 'New Shop Owner Username must be 3-100 characters with no spaces.' });
    return;
  }

  const cleanNewShopCode = typeof newShopCode === 'string' && newShopCode.trim() ? newShopCode.trim().toUpperCase() : '';
  if (cleanNewShopCode && !/^[A-Z0-9._-]{3,40}$/.test(cleanNewShopCode)) {
    res.status(400).json({
      error: 'New Shop ID must be 3-40 characters using only letters, numbers, hyphens, underscores, or periods.',
    });
    return;
  }

  if (typeof newPassword !== 'string' || newPassword.trim().length < 8 || newPassword.trim().length > 128) {
    res.status(400).json({ error: 'New Shop Owner password must be between 8 and 128 characters.' });
    return;
  }

  const rateKey = `shop_owner_reset:${req.ip || 'unknown'}:${parsedOwnerId}`;
  if (!checkForgotRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Too many failed authorization attempts. Please wait 15 minutes before trying again.',
    });
    return;
  }

  const ownerRow = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.password_hash, u.shop_id, COALESCE(u.status, 'active') AS status,
              s.shop_code, s.name AS shop_name
       FROM users u
       LEFT JOIN shops s ON s.id = u.shop_id
       WHERE u.id = ? AND u.role = 'shop_owner'
       LIMIT 1`
    )
    .get(parsedOwnerId) as
    | {
        id: number;
        email: string;
        full_name: string;
        phone: string;
        role: string;
        password_hash: string | null;
        shop_id: number | null;
        status: string;
        shop_code: string | null;
        shop_name: string | null;
      }
    | undefined;

  if (!ownerRow) {
    res.status(404).json({ error: 'Selected Shop Owner account was not found.' });
    return;
  }

  if (cleanNewShopCode && !ownerRow.shop_id) {
    res.status(400).json({ error: 'This Shop Owner is not assigned to a Fair Price Shop, so Shop ID cannot be changed here.' });
    return;
  }

  // Strict server-side authorization check (NO unauthenticated public password-reset bypass)
  let authorizedBy = '';
  let actorUserId: number | null = ownerRow.id;
  let actorRole = 'shop_owner';
  let actorName = ownerRow.full_name;

  // 1. Check active Admin Bearer session header first (verify signature + active unrevoked session)
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const bearerPayload = verifyToken(authHeader.slice(7).trim());
    if (bearerPayload && bearerPayload.role === 'admin') {
      const activeSession = db
        .prepare(
          `SELECT id, user_id, role, expires_at, revoked_at
           FROM auth_sessions
           WHERE jti = ? LIMIT 1`
        )
        .get(bearerPayload.jti) as
        | { id: number; user_id: number; role: string; expires_at: string; revoked_at: string | null }
        | undefined;

      const sessionValid =
        activeSession &&
        activeSession.revoked_at === null &&
        activeSession.user_id === bearerPayload.uid &&
        activeSession.role === 'admin' &&
        Number.isFinite(new Date(activeSession.expires_at).getTime()) &&
        Date.now() <= new Date(activeSession.expires_at).getTime();

      if (sessionValid) {
        const adminSession = db
          .prepare("SELECT id, full_name FROM users WHERE id = ? AND role = 'admin' LIMIT 1")
          .get(bearerPayload.uid) as { id: number; full_name: string } | undefined;
        if (adminSession) {
          authorizedBy = 'active_admin_session';
          actorUserId = adminSession.id;
          actorRole = 'admin';
          actorName = adminSession.full_name;
        }
      }
    }
  }

  // 2. Otherwise strictly verify submitted authorization factor
  if (!authorizedBy) {
    const method = verificationMethod || 'admin_credentials';

    if (method === 'admin_credentials') {
      const cleanAdminId = (adminIdentifier || '').trim().toLowerCase();
      const rawAdminPass = typeof adminPassword === 'string' ? adminPassword : '';
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();

      if (cleanAdminId && rawAdminPass && cleanAdminId !== PENDING_ADMIN_IDENTIFIER) {
        const adminRow = db
          .prepare("SELECT id, full_name, password_hash FROM users WHERE role = 'admin' AND LOWER(email) = ? LIMIT 1")
          .get(cleanAdminId) as { id: number; full_name: string; password_hash: string | null } | undefined;

        if (adminRow) {
          const validAdminPass = envPasscode
            ? verifyPlainSecretConstantTime(rawAdminPass, envPasscode)
            : Boolean(adminRow.password_hash && verifyPassword(rawAdminPass, adminRow.password_hash));

          if (validAdminPass) {
            authorizedBy = 'admin_credentials';
            actorUserId = adminRow.id;
            actorRole = 'admin';
            actorName = adminRow.full_name;
          }
        }
      }
    } else if (method === 'current_password') {
      const rawCurrentPass = typeof currentPassword === 'string' ? currentPassword : '';
      if (rawCurrentPass && ownerRow.password_hash && verifyPassword(rawCurrentPass, ownerRow.password_hash)) {
        authorizedBy = 'current_password';
      }
    } else if (method === 'server_token') {
      const submittedToken = typeof serverToken === 'string' ? serverToken.trim() : '';
      const configuredSecrets = [process.env.ADMIN_INIT_TOKEN?.trim(), process.env.ADMIN_PASSCODE?.trim()].filter(
        (s): s is string => Boolean(s && s.length > 0)
      );
      if (
        submittedToken.length > 0 &&
        configuredSecrets.some((secret) => verifyPlainSecretConstantTime(submittedToken, secret))
      ) {
        authorizedBy = 'server_token';
        actorRole = 'admin';
        actorName = 'Server Authorized Recovery';
      }
    } else if (method === 'registered_phone') {
      const submittedPhone = normalizePhoneDigits(registeredPhone || '');
      const storedPhone = normalizePhoneDigits(ownerRow.phone || '');
      if (
        submittedPhone.length === 10 &&
        storedPhone.length === 10 &&
        verifyPlainSecretConstantTime(submittedPhone, storedPhone)
      ) {
        authorizedBy = 'registered_phone';
      }
    }
  }

  if (!authorizedBy) {
    recordForgotFailure(rateKey);
    logAudit({
      actorRole: 'anonymous',
      actorName: ownerRow.full_name,
      action: 'SHOP_OWNER_CREDENTIAL_RESET_REJECTED',
      targetType: 'users',
      targetId: ownerRow.id,
      details: `Rejected credential replacement attempt for Shop Owner ID ${ownerRow.id} due to failed authorization verification.`,
    });
    res.status(401).json({
      error:
        'Authorization required. Verify with an active Admin session, Admin credentials, the selected Shop Owner’s registered 10-digit mobile number, or current password.',
    });
    return;
  }

  const hashedPassword = hashPassword(newPassword.trim());

  db.exec('BEGIN IMMEDIATE;');
  try {
    // Ensure new username does not conflict with any other user (Admin, Customer, or other Shop Owner)
    const usernameConflict = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1')
      .get(cleanNewUsername, ownerRow.id) as { id: number } | undefined;

    if (usernameConflict) {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: 'That Shop Owner Username is already assigned to another account. Choose a different username.' });
      return;
    }

    // Ensure new Shop ID does not conflict with any other Fair Price Shop
    if (cleanNewShopCode && ownerRow.shop_id) {
      const shopCodeConflict = db
        .prepare('SELECT id FROM shops WHERE UPPER(shop_code) = ? AND id != ? LIMIT 1')
        .get(cleanNewShopCode, ownerRow.shop_id) as { id: number } | undefined;

      if (shopCodeConflict) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'That Shop ID is already assigned to another Fair Price Shop. Choose a different Shop ID.' });
        return;
      }
    }

    // Replace active credentials on existing Shop Owner row (preserving id, shop_id, full_name, phone, status & all FKs)
    const userUpd = db
      .prepare("UPDATE users SET email = ?, password_hash = ? WHERE id = ? AND role = 'shop_owner'")
      .run(cleanNewUsername, hashedPassword, ownerRow.id);

    if (userUpd.changes !== 1) {
      db.exec('ROLLBACK;');
      res.status(500).json({ error: 'Unable to update Shop Owner credentials.' });
      return;
    }

    // Optionally replace Shop ID on linked Fair Price Shop row (preserving shops.id & all stock/distribution history)
    if (cleanNewShopCode && ownerRow.shop_id && cleanNewShopCode !== (ownerRow.shop_code || '').toUpperCase()) {
      db.prepare('UPDATE shops SET shop_code = ? WHERE id = ?').run(cleanNewShopCode, ownerRow.shop_id);
    }

    // Revoke all previous Shop Owner sessions so old credentials/tokens stop working immediately
    db.prepare(
      `UPDATE auth_sessions
       SET revoked_at = datetime('now')
       WHERE user_id = ? AND role = 'shop_owner' AND revoked_at IS NULL`
    ).run(ownerRow.id);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Shop Owner credential replacement failed.' });
    return;
  }

  forgotPasswordAttempts.delete(rateKey);
  const finalShopCode = cleanNewShopCode || ownerRow.shop_code || null;

  logAudit({
    actorUserId,
    actorRole,
    actorName,
    action: 'SHOP_OWNER_CREDENTIALS_REPLACED',
    targetType: 'users',
    targetId: ownerRow.id,
    details: `Replaced credentials for Shop Owner ID ${ownerRow.id} (${ownerRow.full_name}) via ${authorizedBy}; old credentials deactivated and prior sessions revoked.`,
  });

  res.json({
    updated: true,
    ownerId: ownerRow.id,
    fullName: ownerRow.full_name,
    username: cleanNewUsername,
    shopCode: finalShopCode,
    message: `New credentials saved for ${ownerRow.full_name} (ID #${ownerRow.id}). Old credentials and prior sessions have been revoked. Sign in below with your new credentials.`,
  });
});

authRouter.post('/logout', requireAuth, (req, res) => {
  if (req.authSessionJti) {
    revokeSessionByJti(req.authSessionJti);
  }
  logAudit({
    actorUserId: req.authUser!.id,
    actorRole: req.authUser!.role,
    actorName: req.authUser!.full_name,
    action: 'LOGOUT',
    targetType: 'auth_sessions',
    targetId: req.authSessionJti || '',
    details: 'User logged out and session token revoked.',
  });
  res.json({ loggedOut: true });
});

authRouter.post('/register', (req, res) => {
  const {
    fullName,
    email,
    phone,
    password,
    rationCardNo,
    cardType,
    familyMembers,
    districtId,
    talukId,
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
    talukId?: number;
    villageId?: number;
    shopId?: number;
  };

  const cleanName = (fullName || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = normalizePhoneDigits(phone || '');
  const cleanCardNo = (rationCardNo || '').trim().toUpperCase().replace(/\s+/g, '');
  const compactCardNo = normalizeRationCardCompare(cleanCardNo);
  const cleanPassword = typeof password === 'string' ? password.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 100 || !/^[\p{L}][\p{L}\s.'-]{1,99}$/u.test(cleanName)) {
    res.status(400).json({ error: 'Please enter a valid full name (at least 2 letters).' });
    return;
  }

  if (!cleanEmail || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  if (!/^\d{10}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    return;
  }

  if (!cleanCardNo || !/^[A-Z0-9-]{6,24}$/.test(cleanCardNo) || compactCardNo.length < 6) {
    res.status(400).json({ error: 'Ration Card Number is required (6 to 24 letters, digits, or hyphens).' });
    return;
  }

  if (cleanPassword.length < 6 || cleanPassword.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  if (cardType !== 'AAY' && cardType !== 'BPL' && cardType !== 'APL') {
    res.status(400).json({ error: 'Please select a valid Ration Card Category (AAY, BPL, or APL).' });
    return;
  }

  const parsedMembers = Number(familyMembers);
  if (!Number.isInteger(parsedMembers) || parsedMembers < 1 || parsedMembers > 15) {
    res.status(400).json({ error: 'Family members count must be a whole number between 1 and 15.' });
    return;
  }

  const dId = Number(districtId);
  const tIdParam = talukId ? Number(talukId) : null;
  const vId = Number(villageId);
  const sId = Number(shopId);

  if (!Number.isInteger(dId) || !Number.isInteger(vId) || !Number.isInteger(sId)) {
    res.status(400).json({ error: 'Please select a valid district, village, and Fair Price Shop.' });
    return;
  }

  const villageRow = db
    .prepare('SELECT id, district_id, taluk_id FROM villages WHERE id = ?')
    .get(vId) as { id: number; district_id: number; taluk_id: number | null } | undefined;

  if (!villageRow || villageRow.district_id !== dId) {
    res.status(400).json({ error: 'Selected village does not belong to the selected district.' });
    return;
  }
  if (tIdParam && villageRow.taluk_id && villageRow.taluk_id !== tIdParam) {
    res.status(400).json({ error: 'Selected village does not belong to the selected taluk.' });
    return;
  }

  const shopRow = db
    .prepare('SELECT id, district_id, taluk_id, village_id FROM shops WHERE id = ?')
    .get(sId) as { id: number; district_id: number; taluk_id: number | null; village_id: number } | undefined;

  if (!shopRow || shopRow.district_id !== dId || shopRow.village_id !== vId) {
    res.status(400).json({ error: 'Selected Fair Price Shop does not match the selected district and village.' });
    return;
  }

  const resolvedTalukId = shopRow.taluk_id || villageRow.taluk_id || tIdParam;
  const quota = getQuotaByCardType(cardType);
  const hashed = hashPassword(cleanPassword);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
    if (existingEmail) {
      db.exec('ROLLBACK;');
      res.status(409).json({ error: 'Duplicate customer account blocked: An account with this email is already registered.' });
      return;
    }

    const existingPhone = db
      .prepare("SELECT id FROM users WHERE role = 'customer' AND phone = ?")
      .get(cleanPhone);
    if (existingPhone) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: 'Duplicate customer account blocked: This 10-digit mobile number is already registered.',
      });
      return;
    }

    const existingCard = db
      .prepare(
        `SELECT id FROM beneficiaries
         WHERE UPPER(ration_card_no) = ?
            OR UPPER(REPLACE(REPLACE(ration_card_no, '-', ''), ' ', '')) = ?`
      )
      .get(cleanCardNo, compactCardNo);
    if (existingCard) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: 'Duplicate ration card blocked: This Ration Card Number is already registered.',
      });
      return;
    }

    const userRes = db
      .prepare('INSERT INTO users (email, full_name, phone, role, password_hash, shop_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(cleanEmail, cleanName, cleanPhone, 'customer', hashed, sId);
    const userId = Number(userRes.lastInsertRowid);

    const benRes = db.prepare(
      `INSERT INTO beneficiaries (user_id, ration_card_no, card_type, family_members, district_id, taluk_id, village_id, shop_id,
                                  monthly_rice_kg, monthly_wheat_kg, monthly_jowar_kg, monthly_ragi_kg, monthly_sugar_kg, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    ).run(
      userId,
      cleanCardNo,
      cardType,
      parsedMembers,
      dId,
      resolvedTalukId,
      vId,
      sId,
      quota.rice,
      quota.wheat,
      quota.jowar,
      quota.ragi,
      quota.sugar
    );
    const beneficiaryId = Number(benRes.lastInsertRowid);

    db.exec('COMMIT;');

    logAudit({
      actorUserId: userId,
      actorRole: 'customer',
      actorName: cleanName,
      action: 'BENEFICIARY_REGISTERED',
      targetType: 'beneficiaries',
      targetId: beneficiaryId,
      details: `Self-registered customer CUST-${String(beneficiaryId).padStart(4, '0')} (${cardType}, ${maskRationCardNo(cleanCardNo)}) assigned to shop ${sId}.`,
    });

    const token = signToken(userId, 'customer');
    res.status(201).json({
      token,
      user: getUserProfile(userId),
      customerId: beneficiaryId,
      formattedCustomerId: `CUST-${String(beneficiaryId).padStart(4, '0')}`,
    });
  } catch (err) {
    db.exec('ROLLBACK;');
    const msg = err instanceof Error ? err.message : 'Registration failed';
    if (msg.toLowerCase().includes('unique')) {
      res.status(409).json({ error: 'A customer account or ration card with these details already exists.' });
      return;
    }
    res.status(500).json({ error: msg });
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: getUserProfile(req.authUser!.id) });
});

authRouter.patch('/language', requireAuth, (req, res) => {
  const { lang } = req.body as { lang?: string };
  if (lang !== 'en' && lang !== 'kn' && lang !== 'hi') {
    res.status(400).json({ error: 'Supported languages are en, kn, and hi.' });
    return;
  }
  db.prepare(
    `INSERT INTO language_preferences (user_id, lang, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET lang = excluded.lang, updated_at = datetime('now')`
  ).run(req.authUser!.id, lang);

  res.json({ lang });
});
