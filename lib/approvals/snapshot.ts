import { createHash } from 'node:crypto';

export type GateNumber = 1 | 2 | 3;

export interface GateSnapshotInput {
  gate: GateNumber;
  payload: unknown;
  previousHash?: string | null;
}

export interface GateSnapshotEntry {
  gate: GateNumber;
  payload: unknown;
  snapshot_hash: string;
}

function normalize(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((item) => normalize(item));
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const normalized: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry === undefined) continue;
      normalized[key] = normalize(entry);
    }
    return normalized;
  }
  return value;
}

/** JSON kanonik: key objek urut rekursif, array mempertahankan urutan. */
export function canonicalize(value: unknown): string {
  return JSON.stringify(normalize(value));
}


/** Normalisasi nilai JSON/JSONB yang bisa datang sebagai string (driver tertentu) atau objek. */
export function parseJsonValue<T = unknown>(value: unknown): T {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }
  return value as T;
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function computeGateSnapshotHash(input: GateSnapshotInput): string {
  const body = {
    gate: input.gate,
    payload: normalize(input.payload),
    previous_hash: input.previousHash ?? null,
  };
  return sha256Hex(canonicalize(body));
}

export function verifySnapshotChain(entries: GateSnapshotEntry[]): boolean {
  let previousHash: string | null = null;
  for (const entry of entries) {
    const expected = computeGateSnapshotHash({
      gate: entry.gate,
      payload: entry.payload,
      previousHash,
    });
    if (expected !== entry.snapshot_hash) return false;
    previousHash = entry.snapshot_hash;
  }
  return true;
}
