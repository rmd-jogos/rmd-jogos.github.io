/* O pescador: corpo humano com esqueleto. Cada parte tem o seu arquivo: pele, olhos, pelos (barba/cabelo/sobrancelha), roupa, lenco, pose. */
import { THREE, V } from './motor.js';
import { HOMEM } from './homem.js';
import { materialPele } from './pele.js';
import { fazOlhos } from './olhos.js';
import { fazPelos } from './pelos.js';
import { fazRoupa } from './roupa.js';
import { fazLenco } from './lenco.js';
import { Pose } from './pose.js';
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const carrega = (nome, cor = true) => new Promise((ok) => { new THREE.TextureLoader().load(nome, (t) => { if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)); });
export function geometria(p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dec(p.pos, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(p.nor, Int16Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(dec(p.uv, Float32Array), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(p.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(p.sw, Uint8Array), 4, true)); { const a = g.attributes.skinWeight.array; for (let i = 0; i < a.length; i += 4) a[i] += 255 - a[i] - a[i + 1] - a[i + 2] - a[i + 3]; } g.setIndex(new THREE.BufferAttribute(dec(p.idx, p.big ? Uint32Array : Uint16Array), 1)); return g; }
/* Devolve { grupo, osso: {nome: Bone}, esqueleto, mao: [dir, esq], cabeca, veste(geometria, material, nome), anima(dt, estado) }
   O corpo olha para +x dentro de `grupo`; os ossos e as geometrias usam o espaço do MakeHuman: olha para +z, y para cima, metros, pés em y=0. */
export async function criaPescador(M) {
  const grupo = new THREE.Group(), base = new THREE.Group(); base.rotation.y = Math.PI / 2; grupo.add(base); const osso = {}, lista = HOMEM.ossos.map((o) => { const b = new THREE.Bone(); b.name = o.n; osso[o.n] = b; return b; });
  HOMEM.ossos.forEach((o, i) => { const p = o.p >= 0 ? HOMEM.ossos[o.p].h : [0, 0, 0]; lista[i].position.set(o.h[0] - p[0], o.h[1] - p[1], o.h[2] - p[2]); (o.p >= 0 ? lista[o.p] : base).add(lista[i]); }); base.updateMatrixWorld(true);
  const inv = HOMEM.ossos.map((o) => new THREE.Matrix4().makeTranslation(-o.h[0], -o.h[1], -o.h[2])), esqueleto = new THREE.Skeleton(lista, inv);   // em repouso, os ossos não giram: eixos alinhados ao corpo
  const P = { M, grupo, base, osso, esqueleto, ossos: HOMEM.ossos, cabeca: osso.head, pecas: Object.fromEntries(HOMEM.pecas.map((p) => [p.nome, p])), anim: [], geometria, carrega,
    veste(g, mat, nome) { const m = new THREE.SkinnedMesh(g, mat); m.name = nome; m.bind(esqueleto, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; base.add(m); return m; } };
  P.pele = P.veste(geometria(P.pecas.pele), await materialPele(P), 'pele'); await fazOlhos(P); await fazPelos(P); await fazRoupa(P); await fazLenco(P); P.pose = new Pose(P);
  // as mãos que seguram a corda: [direita, esquerda]
  P.mao = ['R', 'L'].map((l) => { const o = new THREE.Object3D(), w = HOMEM.ossos.find((b) => b.n === 'wrist.' + l), f = HOMEM.ossos.find((b) => b.n === 'finger3-1.' + l); o.position.set(...[0, 1, 2].map((i) => (f.h[i] - w.h[i]) * .9)); osso['wrist.' + l].add(o); return o; });
  P.anima = (dt, e) => { P.pose.anima(dt, e); P.anim.forEach((f) => f(dt, e)); }; return P;
}
