import { describe, it, expect } from 'vitest';
import { scoreHidden } from '../src/data/spoiler';
import type { Match } from '../src/types';

const t = { id: 'x', name: 'x', shortName: 'x', sport: 'rugby' as const, isNational: false };
const m = (status: Match['status']): Match => ({ id: 'm1', sport: 'rugby', competitionId: 'top14', start: '', status, home: t, away: t });

describe('scoreHidden', () => {
  it('hides live and final scores only when the mode is on and the card is not revealed', () => {
    expect(scoreHidden(m('final'), true, new Set())).toBe(true);
    expect(scoreHidden(m('live'), true, new Set())).toBe(true);
    expect(scoreHidden(m('final'), true, new Set(['m1']))).toBe(false);
    expect(scoreHidden(m('final'), false, new Set())).toBe(false);
    expect(scoreHidden(m('scheduled'), true, new Set())).toBe(false);
  });
});
