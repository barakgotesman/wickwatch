import { describe, expect, it } from 'vitest';
import { simulate } from '../../scripts/balance';

describe('balance (greedy player)', () => {
  const rows = simulate(30, 5400);
  it('clears the first ten waves without stalling', () => {
    expect(rows.length).toBeGreaterThanOrEqual(10);
  });
  it('early waves are quick (hook: a goal within a minute)', () => {
    expect(rows[0]?.seconds).toBeLessThan(40);
  });
  it('prints a report when BALANCE_REPORT=1', () => {
    if (process.env.BALANCE_REPORT) console.table(rows);
    expect(rows).toBeDefined();
  });
});
