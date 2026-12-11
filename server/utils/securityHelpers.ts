import { db } from '../db.ts';

export function maskRationCardNo(cardNo: string | null | undefined): string {
  if (!cardNo || typeof cardNo !== 'string') return '****';
  const clean = cardNo.trim();
  if (clean.length <= 4) return '****';
  const last4 = clean.slice(-4);
  const parts = clean.split('-');
  if (parts.length >= 2 && parts[0].length <= 4) {
    return `${parts[0]}-****-${last4}`;
  }
  return `****-${last4}`;
}

export interface AuditEntryInput {
  actorUserId?: number | null;
  actorRole?: string;
  actorName?: string;
  action: string;
  targetType?: string;
  targetId?: string | number | null;
  details?: string;
}

export function logAudit(entry: AuditEntryInput): void {
  try {
    db.prepare(
      `INSERT INTO audit_logs (actor_user_id, actor_role, actor_name, action, target_type, target_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.actorUserId ?? null,
      entry.actorRole || 'system',
      entry.actorName || 'System',
      entry.action,
      entry.targetType || '',
      entry.targetId !== undefined && entry.targetId !== null ? String(entry.targetId) : '',
      entry.details || ''
    );
  } catch {
    // Non-fatal if audit logging fails before table init
  }
}
