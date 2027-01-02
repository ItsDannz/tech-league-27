import { describe, expect, it } from 'vitest';
import {
  calculateSellThroughRate,
  evaluateSellThrough,
} from '@/lib/sellthrough/rules';

describe('aturan sell-through', () => {
  it('menghitung rate bps dan menangani teralokasi 0', () => {
    expect(calculateSellThroughRate(70, 100)).toBe(7000);
    expect(calculateSellThroughRate(10, 0)).toBe(0);
  });

  it('memberi rekomendasi sesuai ambang 70% dan 40%', () => {
    expect(evaluateSellThrough(70, 100).rekomendasi).toBe('restok');
    expect(evaluateSellThrough(40, 100).rekomendasi).toBe('pantau');
    expect(evaluateSellThrough(69, 100).rekomendasi).toBe('pantau');
    expect(evaluateSellThrough(39, 100).rekomendasi).toBe('promosi');
    expect(evaluateSellThrough(0, 0).rekomendasi).toBe('promosi');
  });

  it('menyertakan persistence rate dan alasan', () => {
    const result = evaluateSellThrough(3, 4);
    expect(result.rate_bps).toBe(7500);
    expect(result.rate_persen).toBe(75);
    expect(result.alasan).toContain('restok');
  });
});
