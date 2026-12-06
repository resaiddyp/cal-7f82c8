import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseXmltvDate, extractProgrammes, isSportLive, channelMap } from '../scripts/xmltv.ts';

const xml = readFileSync(new URL('./fixtures/xmltv-sample.xml', import.meta.url), 'utf-8');

describe('xmltv', () => {
  it('parseXmltvDate converts to UTC', () => {
    expect(parseXmltvDate('20261206210500 +0100')).toBe('2026-12-06T20:05:00.000Z');
    expect(parseXmltvDate('20260615210000 +0200')).toBe('2026-06-15T19:00:00.000Z');
    expect(parseXmltvDate('garbage')).toBeUndefined();
  });
  it('isSportLive keeps live sport, drops magazines', () => {
    expect(isSportLive('Toulon / Bordeaux-Bègles Top 14 - 11e journée')).toBe(true);
    expect(isSportLive('Basket-ball : NBA Miami Heat / Washington Wizards')).toBe(true);
    expect(isSportLive('Avant-match Top 14 11e journée : Pau - Stade Français')).toBe(false);
    expect(isSportLive('Débrief Top 14')).toBe(false);
    expect(isSportLive('NBA Extra')).toBe(false);
    expect(isSportLive('Basket-ball : Betclic Elite French League')).toBe(false); // pas d'affiche
    expect(isSportLive('Rugby : Pro D2')).toBe(false);
  });
  it('extractProgrammes keeps whitelisted French channels only, with clean names', () => {
    const ps = extractProgrammes(xml, channelMap(xml));
    const toulon = ps.filter((p) => p.text.includes('Toulon / Bordeaux'));
    expect(toulon.map((p) => p.channel)).toEqual(['Canal+']); // pas Canal+ Suisse
    expect(toulon[0].start).toBe('2026-12-06T20:05:00.000Z');
    expect(ps.some((p) => p.channel === "La Chaîne L'Équipe" && p.text.includes('Pau-Orthez / Paris Basketball'))).toBe(true);
    expect(ps.some((p) => p.channel === 'beIN SPORTS 1' && p.text.includes('Miami Heat / Washington Wizards'))).toBe(true);
    expect(ps.some((p) => p.channel === 'Canal+ Live 2' && p.text.includes('Montpellier / La Rochelle'))).toBe(true);
    expect(ps.every((p) => isSportLive(p.text))).toBe(true);
  });
  it('extractProgrammes ignores an incomplete trailing block', () => {
    const cut = xml.slice(0, xml.lastIndexOf('</programme>') - 5);
    expect(() => extractProgrammes(cut, channelMap(xml))).not.toThrow();
  });
});
