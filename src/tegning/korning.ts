import { $ } from './felles.ts';

// Blyantkorning: en flis på GRAIN x GRAIN enheter som gjentas sømløst. Alfa varierer med papirets struktur og trykket på blyanten.
export const GRAIN = 192, lead = (() => {
  const n = 480, cv = [[70, 69, 74], [214, 211, 218]].map(() => Object.assign(document.createElement('canvas'), { width: n, height: n }));
  let s = 20011; const R = () => (s = s * 16807 % 2147483647) / 2147483647, net = (m: number) => { const v = Array.from({ length: m * m }, R), f = (t: number) => t * t * (3 - 2 * t); return (x: number, y: number) => { const X = x * m / n, Y = y * m / n, i = X | 0, j = Y | 0, a = f(X - i), b = f(Y - j), q = (p: number, r: number) => v[(r % m) * m + p % m]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const fine = net(240), mid = net(110), press = net(9), al = new Uint8ClampedArray(n * n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const t = Math.max(0, Math.min(1, (.5 * fine(x, y) + .3 * mid(x, y) + .2 * R() + .3 * (press(x, y) - .5) - .27) / .3)); al[i] = 255 * (.3 + .66 * t * t * (3 - 2 * t)); }
  cv.forEach((c, k) => { const g = c.getContext('2d')!, d = g.createImageData(n, n), [r, gg, b] = [[70, 69, 74], [214, 211, 218]][k]; al.forEach((v, i) => d.data.set([r, gg, b, v], i * 4)); g.putImageData(d, 0, 0); });
  const def = (id: string, c: HTMLCanvasElement) => `<pattern id="${id}" width="${GRAIN}" height="${GRAIN}" patternUnits="userSpaceOnUse"><image href="${c.toDataURL()}" width="${GRAIN}" height="${GRAIN}"/></pattern>`;
  return { tile: cv[0], n, light: def('blyL', cv[0]), dark: def('blyD', cv[1]) };
})();
$('svg').insertAdjacentHTML('afterbegin', `<defs>${lead.light}${lead.dark}</defs>`);
