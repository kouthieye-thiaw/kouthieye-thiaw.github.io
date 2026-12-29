/* Les calculs lourds du chargement, sans rien de l'affichage : le fil d'à côté les fait (decodeur.js), ou la page elle-même si le navigateur n'a pas de fil à donner. */

export const degonfler = async u8 => {
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return u8;                    // déjà décompressé par le serveur
  if (typeof DecompressionStream === 'function') return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return (await import('../../lib/addons/libs/fflate.module.js')).gunzipSync(u8);
};

/* une pièce du monde, dépliée : positions, normales (la cinquième voie de lumière rangée avec), couleurs, lumières, indices */
export function maille(u8, m, pal) {
  let p = m.o; const n = m.nv, pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), aC = new Uint8Array(n * 4), aL = new Uint8Array(n * 4);
  for (let k = 0; k < 3; k++) { let v = 0; const hi = p, lo = p + n, a = m.a[k], e = m.e[k] / 65535; for (let i = 0; i < n; i++) { v = (v + (u8[hi + i] << 8 | u8[lo + i])) & 65535; pos[i * 3 + k] = a + v * e; } p += 2 * n; }
  const ox = new Int16Array(n), oy = new Int16Array(n);
  for (const o of [ox, oy]) { let v = 0; const hi = p, lo = p + n; for (let i = 0; i < n; i++) { v = (v + (u8[hi + i] << 8 | u8[lo + i])) & 65535; o[i] = v - 512; } p += 2 * n; }
  for (let i = 0; i < n; i++) {
    let x = ox[i] / 511, y = oy[i] / 511; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (t >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); }
    const l = 32767 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l;
  }
  for (let i = 0; i < n; i++) { const c = u8[p + i] * 3, j = i * 4; aC[j] = pal[c]; aC[j + 1] = pal[c + 1]; aC[j + 2] = pal[c + 2]; aC[j + 3] = u8[p + n + i]; }
  p += 2 * n;
  for (let k = 0; k < 4; k++) { for (let i = 0; i < n; i++) aL[i * 4 + k] = u8[p + i]; p += n; }
  for (let i = 0; i < n; i++) nor[i * 4 + 3] = u8[p + i] * 128.4; p += n;          // cinquième voie : le soleil, rangée avec la normale
  const N = m.ni, idx = new Uint16Array(N); let hw = -1;
  for (let i = 0; i < N; i++) { const f = hw + 1 - (u8[p + i] << 8 | u8[p + N + i]); idx[i] = f; if (f > hw) hw = f; }
  const r = { pos, nor, aC, aL, idx };
  if (m.uv !== undefined) { const uv = r.uv = new Uint16Array(n * 2); let q = m.uv; for (let k = 0; k < 2; k++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + (u8[q + i] << 8 | u8[q + n + i])) & 65535; uv[i * 2 + k] = v; } q += 2 * n; } }
  return r;
}

/* relief.bin (monde-src/avance.py) : hauteur du sol et distance au premier obstacle, tous les 0,5 cm ; puis l'éclairement moyen du sol, tous les 2 cm, pour les objets qui bougent */
export function relief(u8) {
  const n = 600 * 280, H = new Float32Array(n), D = new Float32Array(n), C = new Float32Array(n), S = new Float32Array(5 * 10500);
  for (let i = 0; i < n; i++) { H[i] = (u8[i] * 256 + u8[n + i]) / 65535 * 12; D[i] = u8[2 * n + i] / 20; C[i] = u8[3 * n + i] / 20; }
  for (let i = 0; i < S.length; i++) S[i] = (u8[4 * n + i] / 255) ** 2;
  return { H, D, C, S };
}

/* grain fin, 512 × 512 : R traces et poussière, G/B pente du relief, A bruit doux ; tuile raccordable */
export function grain() {
  const n = 512, h = new Float32Array(n * n), doux = new Float32Array(n * n); let s = 7; const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = (dst, c, amp) => { const g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = al(); const k = c / n; for (let y = 0; y < n; y++) { const v = y * k, j = v | 0, b = v - j, w = b * b * (3 - 2 * b), j1 = (j + 1) % c; for (let x = 0; x < n; x++) { const u = x * k, i = u | 0, a = u - i, q = a * a * (3 - 2 * a), i1 = (i + 1) % c; dst[y * n + x] += amp * ((g[j * c + i] * (1 - q) + g[j * c + i1] * q) * (1 - w) + (g[j1 * c + i] * (1 - q) + g[j1 * c + i1] * q) * w - .5); } } };
  oct(h, 32, .5); oct(h, 64, .5); oct(h, 128, .55); oct(h, 256, .6); oct(doux, 4, 1); oct(doux, 8, .7); oct(doux, 16, .5); oct(doux, 32, .3);
  const tr = new Float32Array(n * n);
  for (let k = 0; k < 90; k++) { let x = al() * n, y = al() * n; const a = al() * 6.283, L = 20 + al() * 120, f = .25 + al() * .5, c = (al() - .5) * .02; let an = a; for (let i = 0; i < L; i++) { an += c; x += Math.cos(an); y += Math.sin(an); tr[((y | 0) & 511) * n + ((x | 0) & 511)] += f; } }
  for (let k = 0; k < 420; k++) { const x = al() * n | 0, y = al() * n | 0; tr[y * n + x] += 1; if (al() < .3) tr[y * n + ((x + 1) & 511)] += .8; }
  const px = new Uint8Array(n * n * 4), b = v => Math.max(0, Math.min(255, v * 255 | 0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + ((x + 1) & 511)] - h[y * n + ((x - 1) & 511)], dy = h[((y + 1) & 511) * n + x] - h[((y - 1) & 511) * n + x]; px[i * 4] = b(.5 + doux[i] * .42 + tr[i] * .3); px[i * 4 + 1] = b(.5 + dx * .7); px[i * 4 + 2] = b(.5 + dy * .7); px[i * 4 + 3] = b(.5 + h[i] * .5); }
  return px;
}
