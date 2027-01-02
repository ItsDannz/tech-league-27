import { describe, expect, it } from 'vitest';
import {
  canonicalize,
  computeGateSnapshotHash,
  verifySnapshotChain,
} from '@/lib/approvals/snapshot';

describe('snapshot hash berantai', () => {
  it('canonicalize stabil terhadap urutan key dan mengabaikan undefined', () => {
    const a = canonicalize({ b: 1, a: { y: 2, x: [3, { q: 4, p: 5 }] }, c: undefined });
    const b = canonicalize({ a: { x: [3, { p: 5, q: 4 }], y: 2 }, b: 1 });
    expect(a).toBe(b);
  });

  it('menghasilkan hash deterministik untuk payload sama', () => {
    const h1 = computeGateSnapshotHash({ gate: 1, payload: { z: 1, a: { b: 2 } } });
    const h2 = computeGateSnapshotHash({ gate: 1, payload: { a: { b: 2 }, z: 1 } });
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('merantai Gerbang 2 ke hash Gerbang 1 dan Gerbang 3 ke hash Gerbang 2', () => {
    const payload1 = { harga: [1, 2, 3] };
    const payload2 = { klaim: 'ok' };
    const payload3 = { reseller_terms: [{ reseller_id: 'r1', skema: 'komisi', komisi_bps: 1250 }] };
    const h1 = computeGateSnapshotHash({ gate: 1, payload: payload1 });
    const h2 = computeGateSnapshotHash({ gate: 2, payload: payload2, previousHash: h1 });
    const h3 = computeGateSnapshotHash({ gate: 3, payload: payload3, previousHash: h2 });
    expect(new Set([h1, h2, h3]).size).toBe(3);
    expect(
      verifySnapshotChain([
        { gate: 1, payload: payload1, snapshot_hash: h1 },
        { gate: 2, payload: payload2, snapshot_hash: h2 },
        { gate: 3, payload: payload3, snapshot_hash: h3 },
      ]),
    ).toBe(true);
    expect(
      verifySnapshotChain([
        { gate: 1, payload: payload1, snapshot_hash: h1 },
        { gate: 2, payload: { klaim: 'diubah' }, snapshot_hash: h2 },
      ]),
    ).toBe(false);
  });
});
