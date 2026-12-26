import { afterEach, describe, expect, it, vi } from 'vitest';
import { nearby, norway, search, toLat, toLon, toX, toY } from '../stedsnavn.ts';

const svar = (f: (url: string) => unknown) => { const kall: string[] = []; vi.stubGlobal('fetch', async (u: string) => { kall.push(u); const v = f(u); return { ok: typeof v !== 'number', status: typeof v === 'number' ? v : 200, json: async () => v }; }); return kall; };
afterEach(() => vi.unstubAllGlobals());

describe('kartregningen', () => {
  it('går frem og tilbake mellom grader og kartet', () => { for (const [lat, lon] of [[60.4, 5.3], [-33, 151], [0, 0]]) { expect(toLat(toY(lat))).toBeCloseTo(lat, 9); expect(toLon(toX(lon))).toBeCloseTo(lon, 9); } });
  it('kjenner Norge', () => { expect([norway(60, 10), norway(55.7, 12.5), norway(41, -87)]).toEqual([true, false, false]); });
});
describe('stedsnavn', () => {
  it('gir gårder først, med kommune og uten gjentakelser', async () => {
    const navn = (s: string, t: string, d: number) => ({ stedsnavn: [{ skrivemåte: s }], navneobjekttype: t, meterFraPunkt: d });
    svar(u => u.includes('kommuneinfo') ? { kommunenavnNorsk: 'Prøvevik' } : { navn: [navn('Tjernet', 'Tjern', 5), navn('Nes', 'Bruk', 90), navn('Vik', 'Gard', 40), navn('Vik', 'Eiendom', 1)] });
    expect(await nearby(60, 10)).toEqual(['Vik, Prøvevik', 'Nes, Prøvevik', 'Tjernet, Prøvevik']);
  });
  it('spør ikke Kartverket utenfor Norge', async () => { const kall = svar(() => ({})); expect(await nearby(41, -87)).toEqual([]); expect(kall).toEqual([]); });
  it('søker i OpenStreetMap bare når Kartverket ikke har svar', async () => {
    const kall = svar(u => u.includes('geonorge') ? { navn: [] } : [{ display_name: 'Prøveby, Fylket, Landet', lat: '41.5', lon: '-87' }]);
    expect(await search('Prøveby')).toEqual([{ name: 'Prøveby, Landet', sub: 'Fylket, Landet', lat: 41.5, lon: -87 }]); expect(kall).toHaveLength(2);
    const to = svar(() => ({ navn: [{ skrivemåte: 'Vik', navneobjekttype: 'Gard', representasjonspunkt: { nord: 60, øst: 10 }, kommuner: [{ kommunenavn: 'Prøvevik' }] }] }));
    expect(await search('Vik')).toMatchObject([{ name: 'Vik, Prøvevik', lat: 60, lon: 10 }]); expect(to).toHaveLength(1);
  });
  it('sier fra når nettet svikter', async () => { svar(() => 500); await expect(search('Vik')).rejects.toBe(500); });
});
