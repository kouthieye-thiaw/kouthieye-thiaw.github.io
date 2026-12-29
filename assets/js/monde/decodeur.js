/* Le fil d'à côté : il décompresse et déplie le monde pendant que la page reste libre de s'animer. */
import { degonfler, maille, relief, grain } from './calcul.js';

onmessage = async ({ data: { bin, taille, rel, pal, pieces } }) => {
  try {
    const u8 = await degonfler(bin); if (u8.length !== taille) throw new Error('monde.bin incomplet');
    const M = pieces.map(m => maille(u8, m, pal)), R = relief(await degonfler(rel)), G = grain();
    postMessage({ M, R, G }, [...M.flatMap(m => Object.values(m)), ...Object.values(R), G].map(a => a.buffer));
  } catch (x) { postMessage({ panne: String(x && x.message || x) }); }
};
