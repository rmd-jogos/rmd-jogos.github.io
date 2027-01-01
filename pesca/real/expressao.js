/* Expressão do rosto: abre a fenda dos olhos, dá serenidade à boca e às sobrancelhas, e cria os alvos 'piscar' e 'franzir'.
   Tudo é calculado pela POSIÇÃO do ponto (mm em volta do centro do olho), então serve para qualquer malha: pele, cílios, sobrancelha, com mais ou menos triângulos. */
import { THREE } from './motor.js';
export const CENTRO = [.02932, 1.62942, .12778];   // olho esquerdo; o direito é o espelho
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), sua = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// borda das pálpebras: altura (mm) em função de x (mm, + para fora), já com o olho aberto do jeito sereno
const poli = (c, s) => (((c[0] * s + c[1]) * s + c[2]) * s + c[3]) * s + c[4], MEIO = 2.25, LARG = 11.75, ABRE = 1.45, DESCE = .3;
const U0 = [-.86, .666, -2.697, -.092, .668], L0 = [1.251, .327, 1.52, -.072, -6.363];
export const BORDA = { meio: MEIO, larg: LARG, cima: [U0[0], U0[1], U0[2] - ABRE, U0[3], U0[4] + ABRE], baixo: [L0[0], L0[1], L0[2] + DESCE, L0[3], L0[4] - DESCE], fecha: .12 };
const GR = Math.PI / 180;
/* move um ponto local [x,y,z] conforme as pálpebras: sobe = quanto a de cima anda (mm), desce = quanto a de baixo anda (mm) */
function palpebra(p, bU, bL, cima, baixo, cilio) {
  const s = (p[0] - MEIO) / LARG, j = sua(1.12, .93, Math.abs(s)); if (j <= 0 || p[2] < 2) return;
  const q = lim(s, -1, 1), yU = poli(bU, q), yL = poli(bL, q), zM = Math.sqrt(Math.max(20, 289 - .85 * p[0] * p[0])), em = p[1] > (yU + yL) / 2, y0 = em ? yU : yL, mv = (em ? cima : baixo)(q, yU - yL) * j; if (!mv) return;
  const el = Math.atan2(p[1], p[2]), e0 = Math.atan2(y0, zM), da = Math.atan2(y0 + mv, zM) - e0, fora = (em ? el - e0 : e0 - el) / GR, w = cilio ? 1 : 1 - sua(em ? 4 : 1, em ? 19 : 30, fora); if (w <= 0) return;
  let ro = Math.hypot(p[1], p[2]); if (!cilio && em && ro > 15.6) ro += (Math.min(ro, 17.5 + .06 * Math.max(0, fora)) - ro) * w * lim(-mv / 6, 0, 1);   // a pele fechada assenta no globo
  p[1] = Math.sin(el + da * w) * ro; p[2] = Math.cos(el + da * w) * ro;
}
const janela = (q) => Math.max(0, 1 - q * q);
const sereno = (p, c) => palpebra(p, U0, L0, (q) => ABRE * janela(q), (q) => -DESCE * janela(q), c);
const piscar = (p, c) => palpebra(p, BORDA.cima, BORDA.baixo, (q, d) => -d * (1 - BORDA.fecha), (q, d) => d * .2, c);
const franzir = (p, c) => { palpebra(p, BORDA.cima, BORDA.baixo, (q, d) => -d * .16, (q, d) => d * .2, c); if (c) return; const b = Math.exp(-(((p[0] - 3) / 17) ** 2 + ((p[1] - 11) / 7) ** 2)); p[1] -= 1.1 * b; const m = Math.exp(-(((p[0] - 5) / 14) ** 2 + ((p[1] + 20) / 9) ** 2)); p[1] += 1.3 * m; p[2] += .7 * m; };
// sobrancelha mais alta (sobretudo na ponta de dentro) e cantos da boca levemente para cima: tira a cara brava
function calma(p) { const b = Math.exp(-(((p[0] - 2) / 24) ** 2 + ((p[1] - 10) / 8.5) ** 2)) * sua(4, 12, p[2] + 10); p[1] += b * (2.6 - .045 * p[0]); p[0] += b * .5 * sua(4, -14, p[0]); const d = Math.hypot((p[0] + 4.5) / 11, (p[1] + 74.5) / 10, (p[2] - 14) / 16); if (d < 2.4) { const m = Math.exp(-d * d); p[1] += 3 * m; p[0] += 1 * m; p[2] -= .2 * m; } }
function aplica(pos, f) { const o = new Float32Array(pos.length), p = [0, 0, 0]; o.set(pos); for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] < 1.52 || pos[i + 1] > 1.70 || pos[i + 2] < .07) continue; const s = pos[i] < 0 ? -1 : 1; p[0] = (pos[i] * s - CENTRO[0]) * 1e3; p[1] = (pos[i + 1] - CENTRO[1]) * 1e3; p[2] = (pos[i + 2] - CENTRO[2]) * 1e3; f(p, i / 3); o[i] = (p[0] / 1e3 + CENTRO[0]) * s; o[i + 1] = p[1] / 1e3 + CENTRO[1]; o[i + 2] = p[2] / 1e3 + CENTRO[2]; } return o; }
/* normais suaves juntando os pontos repetidos nas emendas da textura */
function normais(pos, idx, dono) { const n = new Float32Array(pos.length); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [idx[i], idx[i + 1], idx[i + 2]]) { const d = dono[k] * 3; n[d] += x; n[d + 1] += y; n[d + 2] += z; } } for (let i = 0; i < dono.length; i++) { const d = dono[i] * 3; if (dono[i] !== i) { n[i * 3] = n[d]; n[i * 3 + 1] = n[d + 1]; n[i * 3 + 2] = n[d + 2]; continue; } const l = Math.hypot(n[d], n[d + 1], n[d + 2]) || 1; n[d] /= l; n[d + 1] /= l; n[d + 2] /= l; } return n; }
/* deixa a malha serena e com os alvos [piscar, franzir]; vale para qualquer material */
export function daExpressao(o, { cilio = false, alvos = true, fios = false } = {}) {
  const ec = typeof cilio === 'function' ? cilio : () => cilio;
  const g = o.geometry, at = g.attributes.position, p0 = Float32Array.from(at.array), no = g.attributes.normal, idx = g.index.array, n = at.count, mapa = new Map(), dono = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(p0[i * 3] * 2e5)},${Math.round(p0[i * 3 + 1] * 2e5)},${Math.round(p0[i * 3 + 2] * 2e5)}`; if (!mapa.has(k)) mapa.set(k, i); dono[i] = mapa.get(k); }
  const p1 = aplica(p0, (p, i) => { sereno(p, ec(i)); calma(p); }), nA = cilio || fios ? null : normais(p0, idx, dono), nB = cilio || fios ? null : normais(p1, idx, dono), v = [0, 0, 0];
  g.setAttribute('position', new THREE.BufferAttribute(p1, 3));
  const n1 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v[0] = no.getX(i); v[1] = no.getY(i); v[2] = no.getZ(i); if (nA) for (let j = 0; j < 3; j++) v[j] += nB[i * 3 + j] - nA[i * 3 + j]; const l = Math.hypot(...v) || 1; n1[i * 3] = v[0] / l; n1[i * 3 + 1] = v[1] / l; n1[i * 3 + 2] = v[2] / l; } g.setAttribute('normal', new THREE.BufferAttribute(n1, 3));
  if (!alvos) return; const mp = [], mn = [];
  for (const f of [piscar, franzir]) { const q = aplica(p1, (p, i) => f(p, ec(i))), nn = nB && normais(q, idx, dono), d = new Float32Array(n * 3), e = new Float32Array(n * 3); for (let i = 0; i < d.length; i++) { d[i] = q[i] - p1[i]; if (nn) e[i] = nn[i] - nB[i]; } mp.push(new THREE.BufferAttribute(d, 3)); mn.push(new THREE.BufferAttribute(e, 3)); }
  g.morphAttributes.position = mp; if (!fios) g.morphAttributes.normal = mn; g.morphTargetsRelative = true; o.updateMorphTargets(); o.material.needsUpdate = true;
}
/* vida do olhar: piscadas, saltos do olhar, acompanhar a rede, franzir contra o sol */
export class Rosto {
  constructor(P) { this.P = P; this.malhas = []; this.b = 0; this.fr = .1; this.prox = 1.4; this.tp = 9; this.dir = [0, -6]; this.alvo = [0, -6]; this.calma = [0, -6]; this.troca = .6; this.mic = [0, 0]; this.tm = 0; this.cab = null; this.fase = ''; this.fixo = {}; this.v = new THREE.Vector3(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.pis = 0; }
  pisca() { if (this.tp > .3) this.tp = 0; }
  anima(dt, { fase, k }) {
    const P = this.P, D = this.dir, A = this.alvo, al = Math.random; dt = Math.min(dt, .05);
    if (fase !== this.fase) { if (fase === 'arma' || fase === 'fecha') { this.pisca(); this.prox = Math.max(this.prox, 2); } this.fase = fase; }
    // para onde olha [giro, altura] em graus, em relação à cabeça
    if (fase === 'pronto') { if ((this.troca -= dt) < 0) { const longe = al() < .6; this.calma[0] = (al() - .5) * (longe ? 16 : 26); this.calma[1] = longe ? -5 + (al() - .5) * 5 : -12 - al() * 6; this.troca = .7 + al() * 2.6; if (Math.hypot(this.calma[0] - D[0], this.calma[1] - D[1]) > 15 && al() < .6) this.pisca(); } A[0] = this.calma[0]; A[1] = this.calma[1]; }
    else if (fase === 'arma') { A[0] = 0; A[1] = -5; } else if (fase === 'voa') { A[0] = 0; A[1] = k < .35 ? -5 + 26 * k : Math.max(-16, 4.1 - (k - .35) * 32); } else { A[0] = Math.sin(k * 1.7) * 4; A[1] = -14; }
    if ((this.tm -= dt) < 0) { this.mic[0] = (al() - .5) * .9; this.mic[1] = (al() - .5) * .6; this.tm = .25 + al() * .7; }
    const r = 1 - Math.exp(-dt * (fase === 'voa' ? 18 : 34)); for (const i of [0, 1]) D[i] += (A[i] + this.mic[i] - D[i]) * r;
    // a cabeça balança e o olhar fica no lugar
    this.e.setFromQuaternion(P.osso.head.quaternion); const hy = this.e.y / GR, hx = this.e.x / GR; if (!this.cab) this.cab = [hy, hx]; const c = this.cab, m = 1 - Math.exp(-dt * 1.2); c[0] += (hy - c[0]) * m; c[1] += (hx - c[1]) * m;
    const F = this.fixo, gy = lim(F.giro ?? D[0] - lim(hy - c[0], -12, 12), -24, 24), ga = lim(F.altura ?? D[1] + lim(hx - c[1], -8, 8), -22, 12);
    for (const [l, s] of [['L', 1], ['R', -1]]) P.osso['eye.' + l].quaternion.setFromEuler(this.e.set(-ga * GR, (gy - s * .8) * GR, 0));
    // sol na cara: aperta os olhos
    this.v.set(0, .12, 1).transformDirection(P.osso.head.matrixWorld); const sol = sua(.15, .85, this.v.dot(P.M.u.solDir.value)); this.fr += (.10 + .62 * sol + (fase === 'voa' ? .08 : 0) - this.fr) * (1 - Math.exp(-dt * 3)); const fr = F.franze ?? this.fr;
    // piscada: desce rápido, sobe devagar
    if ((this.prox -= dt) < 0) { this.pisca(); this.prox = al() < .14 ? .32 : 2.2 + al() * 3.6; } this.tp += dt; const t = this.tp, b = t < .075 ? sua(0, .075, t) : t < .115 ? 1 : 1 - sua(.115, .30, t);
    const segue = lim((-6 - ga) * .026, -.16, .42), pis = F.pisca ?? Math.max(b * (1 - .16 * fr), segue * (1 - .4 * fr)); this.pis = pis;
    for (const o of this.malhas) { const i = o.morphTargetInfluences; if (i) { i[0] = pis; i[1] = fr * (1 - Math.max(0, pis)); } }
    P.uOlho.fenda.value.set(pis, fr * (1 - Math.max(0, pis)));
  }
}
