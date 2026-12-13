import { ensureDatabaseReady } from './db';

const SENSITIVE_KEY_RE = /(pass|token|secret|hash|cookie|authorization)/i;

function redactObject(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => redactObject(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redactObject(v, depth + 1);
    }
    return out;
  }
  return value;
}

export interface LogActivityInput {
  userId?: number | null;
  actorName?: string;
  actorRole?: string;
  action: string;
  entityType?: string;
  entityId?: string | number;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    const pool = await ensureDatabaseReady();
    const safeMeta = input.metadata ? JSON.stringify(redactObject(input.metadata)) : null;
    await pool.execute(
      `INSERT INTO \`activity_logs\` (\`user_id\`, \`actor_name\`, \`actor_role\`, \`action\`, \`entity_type\`, \`entity_id\`, \`summary\`, \`metadata_json\`, \`ip_address\`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.userId ?? null,
        (input.actorName || 'Sistem').slice(0, 120),
        (input.actorRole || 'guest').slice(0, 32),
        input.action.slice(0, 64),
        (input.entityType || 'system').slice(0, 48),
        String(input.entityId ?? '').slice(0, 64),
        input.summary.slice(0, 255),
        safeMeta,
        (input.ipAddress || '127.0.0.1').slice(0, 64),
      ],
    );
  } catch (err) {
    console.error('[ERP·SMART audit error]', err);
  }
}
