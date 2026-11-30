import { describe, expect, it } from 'vitest';
import { championshipEnd, championshipMonth, championshipOverlap, nextChampionshipStart, draftBracket, romeStart } from './admin-studio';
import { championshipFixture } from '@/test/championship-fixture';
describe('championship calendar', () => {
  it('suggests a free future month across the year boundary and accepts adjacent championships', () => {
    const november = { ...championshipFixture().championship!, start_at: romeStart('2026-11-01T00:00')!, end_at: romeStart('2026-12-01T00:00')!, status: 'running' as const };
    expect(nextChampionshipStart([november], Date.parse('2026-11-30T22:00:00Z'))).toBe('2026-12-01T00:00');
    const december = { ...november, start_at: november.end_at, end_at: championshipEnd(november.end_at), status: 'scheduled' as const };
    expect(championshipOverlap(december.start_at, [november])).toBeUndefined();
    expect(championshipOverlap(romeStart('2026-11-30T23:59')!, [november])).toBe(november);
    expect(nextChampionshipStart([november, december], Date.parse('2026-11-30T22:00:00Z'))).toBe('2027-01-01T00:00');
    expect(nextChampionshipStart([{ ...december, status: 'cancelled' }], Date.parse('2026-11-30T22:00:00Z'))).toBe('2026-12-01T00:00');
  });
  it('uses Rome time in winter and summer, independently of the device timezone', () => {
    expect(romeStart('2026-01-01T12:00')).toBe('2026-01-01T11:00:00.000Z');
    expect(romeStart('2026-07-01T12:00')).toBe('2026-07-01T10:00:00.000Z');
    expect(romeStart('2026-03-29T02:30')).toBeNull();
    expect(romeStart('2026-02-30T12:00')).toBeNull();
    expect(romeStart('')).toBeNull();
  });
  it('ends after exactly 720 hours across a daylight-saving change and archives by the starting month', () => {
    const start = romeStart('2026-10-01T00:30')!;
    expect(championshipEnd(start)).toBe('2026-10-30T22:30:00.000Z');
    expect(Date.parse(championshipEnd(start)) - Date.parse(start)).toBe(30 * 24 * 3600000);
    expect(championshipMonth('2026-03-31T22:30:00Z')).toBe('aprile 2026');
  });
  it('preserves empty blocks rather than shifting seeds when preparing the bracket', () => {
    const slots = Array(16).fill(null);
    slots[7] = { id: 'entry', title: 'Work', artist: 'Artist', image: '/cover', identity: 'user' };
    const draft = draftBracket(slots, 'music');
    expect(draft.entries[0].seed).toBe(8);
    expect(draft.matches).toHaveLength(15);
    expect(draft.matches[3].entry_1_id).toBeNull();
    expect(draft.matches[3].entry_2_id).toBe('entry');
    expect(draft.matches[8].entry_1_id).toBeNull();
  });
});
