/* Pose e movimento do corpo. estado = { fase:'pronto'|'arma'|'voa'|'fecha', k: segundos na fase, t: tempo total }. A direção do corpo inteiro (grupo.rotation.y) é decidida na cena.
   Tudo é calculado no espaço do CORPO (x = esquerda do homem, y = cima, z = frente). W = giro de cada osso, J = posição de cada junta.
   1) parâmetros (parado + trilha do arremesso)  2) quadril, coluna, cabeça  3) pernas e braços por cinemática inversa  4) dedos  5) corda entre as mãos */
import { THREE, V } from './motor.js';
import { cordaViva } from './corda.js';
const Q = () => new THREE.Quaternion(), EX = V(1, 0, 0), EY = V(0, 1, 0), EZ = V(0, 0, 1), { sin, cos, exp, max, min, abs, PI, floor } = Math;
const lim = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const acaso = (n) => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); }, frac = (x) => x - floor(x);
/* trilha do arremesso em segundos corridos: arma 0–0,62 | voa 0,62–2,92 | fecha 2,92–5,92. Mão: ângulo em volta do tronco (0 = frente, + = esquerda), raio, altura. */
const TEMPO = [0, .2, .38, .5, .6, .7, .84, 1.15, 1.7, 2.3, 2.92];
const TRILHA = {
  px:  [0, -.035, -.085, -.03, .04, .06, .065, .04, .0, -.01, -.02], py: [-.03, -.11, -.19, -.13, -.055, -.03, -.08, -.08, -.06, -.10, -.14], pz: [0, -.02, -.05, .01, .075, .105, .11, .07, .01, -.04, -.085],
  qy:  [0, -.25, -.62, -.25, .2, .4, .46, .3, .06, -.15, -.28], qx: [.03, .12, .2, .12, .03, .04, .13, .09, .04, .0, -.06],            // quadril: giro e inclinação
  ty:  [0, -.55, -1.38, -.9, .05, .6, .8, .5, .12, -.06, -.14], tx: [.06, .26, .44, .28, .04, .05, .32, .22, .1, -.04, -.19], tz: [0, -.04, -.1, -.02, .05, .07, .06, .03, 0, 0, 0],   // tronco
  cy:  [0, -.08, -.2, -.14, .0, .08, .08, .0, .0, 0, 0], cx: [.06, .06, .04, .0, -.1, -.14, -.02, .14, .2, .2, .2],       // cabeça: fica no alvo enquanto o tronco torce
  ra:  [-.3, -1.0, -2.25, -1.7, -.38, .12, .42, .15, -.1, -.1, -.08], rr: [.34, .40, .52, .58, .66, .70, .71, .54, .40, .37, .36], ry: [1.06, .90, .88, 1.05, 1.42, 1.56, 1.36, 1.14, 1.1, 1.08, 1.05],
  la:  [.25, -.45, -1.6, -1.2, -.02, .5, .72, .5, .2, .08, .06], lr: [.32, .34, .40, .5, .62, .69, .70, .52, .36, .3, .3], ly: [1.0, .93, .97, 1.1, 1.42, 1.54, 1.32, 1.1, 1.05, 1.06, 1.08],
  rd:  [1, 1, 1, 1, .8, .25, .45, .9, 1, 1, 1], ld: [1, 1, 1, 1, .7, .05, .12, .35, .6, 1, 1],                                // dedos: 1 = fechados na corda
  cd:  [0, .1, .32, .55, .6, .6, .5, .2, 0, 0, 0], ce: [0, 0, .05, 0, 0, 0, .0, .0, 0, 0, 0],                                // calcanhar direito / esquerdo fora do chão
  puxa: [0, 0, 0, 0, 0, 0, 0, 0, .15, .9, 1], rolo: [1, 1, 1, .9, .6, .2, 0, 0, 0, 0, 0], elo: [1, 1, 1, 1, .8, .15, 0, 0, .1, .9, 1], folego: [.2, .4, .7, 1, 1, 1, 1, .9, .7, .6, .6],
};
const NOMES = Object.keys(TRILHA), N = TEMPO.length;
// inclinações monótonas: chega e sai de cada extremo com calma, sem passar do ponto
const INC = Object.fromEntries(NOMES.map((n) => { const v = TRILHA[n], d = v.slice(1).map((x, i) => (x - v[i]) / (TEMPO[i + 1] - TEMPO[i])); return [n, v.map((_, i) => i === 0 || i === N - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))]; }));
function trilha(s, o) { s = lim(s, 0, TEMPO[N - 1]); let i = 0; while (i < N - 2 && s > TEMPO[i + 1]) i++; const h = TEMPO[i + 1] - TEMPO[i], x = (s - TEMPO[i]) / h, x2 = x * x, x3 = x2 * x, a = 2 * x3 - 3 * x2 + 1, b = (x3 - 2 * x2 + x) * h, c = 1 - a, d = (x3 - x2) * h; for (const n of NOMES) o[n] = a * TRILHA[n][i] + b * INC[n][i] + c * TRILHA[n][i + 1] + d * INC[n][i + 1]; }
// giro que leva o par de eixos (a0,b0) ao par (a1,b1); b é endireitado contra a
const mA = new THREE.Matrix4(), e1 = V(), e2 = V(), e3 = V(), qa = Q(), qb = Q(), qc = Q(), qd = Q();
const eixos = (q, a, b) => { e1.copy(a).normalize(); e3.crossVectors(e1, b).normalize(); e2.crossVectors(e3, e1); return q.setFromRotationMatrix(mA.makeBasis(e1, e2, e3)); };
// dobras medidas para as falanges encostarem numa corda de 17 mm (indicador → mínimo; base, meio, ponta)
const PUNHO = [[1.2, .84, 1.0], [1.2, 1.01, 1.2], [1.0, .95, 1.2], [.66, .84, 1.0]], SOLTO = [.12, .18, .1];
const PN = 52;   // pontos da corda das mãos
export class Pose {
  constructor(P) {
    this.P = P; const L = P.ossos; this.i = Object.fromEntries(L.map((o, i) => [o.n, i])); this.H = L.map((o) => V(...o.h)); this.pai = L.map((o) => o.p); this.b = L.map((o) => P.osso[o.n]); this.W = L.map(Q); this.J = this.H.map((h) => h.clone());
    const h = (n) => this.H[this.i[n]]; this.raiz = this.b[0].position.clone();
    this.lado = ['R', 'L'].map((l) => { const s = l === 'L' ? 1 : -1, I = (n) => this.i[n + '.' + l], H = (n) => h(n + '.' + l), sub = (a, b) => H(a).clone().sub(H(b));
      const u = sub('lowerarm01', 'upperarm01'), f = sub('wrist', 'lowerarm01'), L1 = u.length(), L2 = f.length(); u.normalize(); f.normalize(); const dob = V().crossVectors(u, f).normalize();
      const F = sub('finger3-1', 'wrist').normalize(), K = sub('finger5-1', 'finger2-1'); const palma = V().crossVectors(K, F).multiplyScalar(s).addScaledVector(F, 0).normalize(), flex = V().crossVectors(F, palma).normalize();
      const iu = eixos(Q(), u, dob).invert(), iff = eixos(Q(), f, dob).invert(), im = eixos(Q(), F, palma).invert(), palmaF = palma.clone().addScaledVector(f, -palma.dot(f)).normalize();
      const pega = F.clone().multiplyScalar(.088).addScaledVector(palma, .027);
      const dedos = [2, 3, 4, 5].map((d) => [1, 2, 3].map((j) => I(`finger${d}-${j}`))), polegar = [1, 2, 3].map((j) => I(`finger1-${j}`));
      const t3 = L[polegar[2]], dobP = H('finger1-2').clone().sub(H('finger1-1')).cross(V(...t3.t).sub(H('finger1-3'))).normalize(); const c = sub('lowerleg01', 'upperleg01'), p = sub('foot', 'lowerleg01'), C1 = c.length(), C2 = p.length(), ic = eixos(Q(), c, EZ).invert(), ip = eixos(Q(), p, EZ).invert();
      return { s, l, n: { cl: I('clavicle'), om: I('shoulder01'), b1: I('upperarm01'), b2: I('upperarm02'), a1: I('lowerarm01'), a2: I('lowerarm02'), m: I('wrist'), pv: I('pelvis'), c1: I('upperleg01'), c2: I('upperleg02'), p1: I('lowerleg01'), p2: I('lowerleg02'), pe: I('foot') }, u, f, L1, L2, dob, F, palma, palmaF, flex, iu, iff, im, pega, dedos, polegar, dobP, junta: dedos.map((d) => { const v = V(...L[d[2]].t).sub(this.H[d[0]]); return Math.atan2(v.dot(flex), v.dot(F)); }), C1, C2, ic, ip, torn: H('foot').clone(), fo: f.clone(), alvo: V(), palmaA: V(), grip: V(), dd: 1 }; });
    // mola dos quadros: compensação do barco e olhar
    this.pr = {}; this.tr = {}; this.inc = [0, 0, 0, 0]; this.olhar = [0, 0, 0, 0]; this.solto = 9; this.fol = .2; this.w = this.T = 0; this.primeira = true;
    this.pts = Array.from({ length: PN }, () => V()); this.fazCorda();
  }
  fazCorda() { const m = this.corda = cordaViva(PN, 3); m.name = 'corda das mãos'; this.P.base.add(m); }
  // põe o osso i com o giro w no espaço do corpo e acha onde a junta foi parar
  poe(i, w) { const p = this.pai[i], W = this.W[i].copy(w); if (p < 0) { this.b[i].quaternion.copy(W); return this.J[i]; } this.b[i].quaternion.copy(this.W[p]).conjugate().multiply(W); return this.J[i].copy(this.H[i]).sub(this.H[p]).applyQuaternion(this.W[p]).add(this.J[p]); }
  segue(i) { return this.poe(i, this.W[this.pai[i]]); }
  // dois ossos: de S até T, com a junta do meio puxada para `polo`. Devolve direções em d1, d2 e a normal da dobra
  dois(S, T, polo, L1, L2, r) { const d = r.d.copy(T).sub(S); let c = d.length(); d.divideScalar(c || 1); const L = L1 + L2; if (c > L * .93) c = L * (1 - .07 * exp(-(c / L - .93) / .07)); c = max(c, L * .3); const n = r.n.copy(polo).addScaledVector(d, -polo.dot(d)).normalize(), co = lim((L1 * L1 + c * c - L2 * L2) / (2 * L1 * c), -1, 1), se = Math.sqrt(1 - co * co); r.a.copy(d).multiplyScalar(co).addScaledVector(n, se); r.b.copy(d).multiplyScalar(c).addScaledVector(r.a, -L1).normalize(); r.h.crossVectors(n, d); return r; }
  parametros(dt, fase, k, t, o) {
    // parado: o peso passa devagar de uma perna para a outra
    const s = sin(t * .62 + .5 * sin(t * .23)), pe = s * 1.25 / (.25 + abs(s)) * .8, a = this.pr;
    a.px = pe * .038; a.py = -.032 + .006 * sin(t * .9); a.pz = .012 * sin(t * .47 + 1); a.qy = -.05 + pe * .05; a.qx = .03; a.ty = .04 - pe * .09; a.tx = .07; a.tz = 0; a.cy = 0; a.cx = .1;
    a.ra = -.30 + .03 * sin(t * .8); a.rr = .37; a.ry = 1.09 + .008 * sin(t * 1.1); a.la = .36 + .03 * sin(t * .7 + 2); a.lr = .345; a.ly = 1.0 + .008 * sin(t * .9 + 1); a.rd = a.ld = 1; a.cd = a.ce = 0; a.puxa = 0; a.rolo = a.elo = 1; a.folego = .15;
    // tempo corrido do arremesso; w = quanto o arremesso manda
    let T = -1; if (fase === 'arma') T = min(k, .62); else if (fase === 'voa') T = .62 + min(k, 2.3); else if (fase === 'fecha') T = 2.92 + min(k, 3);
    if (T >= 0) { this.T = T; this.solto = 0; this.w = max(this.w, suave(0, .24, T)); if (fase !== 'arma') this.w = 1; this.w0 = this.w; } else { this.solto += dt; this.w = (this.w0 || 0) * (1 - suave(0, 1.5, this.solto)); }
    const w = this.w; if (w > 0) trilha(this.T, this.tr); for (const n of NOMES) o[n] = w > 0 ? mix(a[n], this.tr[n], w) : a[n]; o.pe = pe * (1 - w); o.kf = max(0, this.T - 2.92) + (T < 0 ? this.solto : 0); this.fol += (o.folego - this.fol) * min(1, dt * (o.folego > this.fol ? 3 : .35)); return o;
  }
  anima(dt, { fase, k, t }) {
    const { P, W, J, i: I, H } = this, o = this.o || (this.o = {}), r = this.r || (this.r = { d: V(), n: V(), a: V(), b: V(), h: V(), up: V(), v: V(), x: V(), y: V(), qq: Q(), ped: Q(), tor: Q(), pel: Q(), cab: Q(), bal: Q(), F: V(), B: V() }); dt = min(dt, .05);
    if (this.primeira) { this.primeira = false; this.lado.forEach((l, i) => P.mao[i].position.copy(l.pega)); }
    this.parametros(dt, fase, k, t, o); const puxa = o.puxa;
    // balanço: onde está o "para cima" de verdade, visto de dentro do barco. O corpo segue com mola (chega um tiquinho atrasado e passa um pouco)
    const pai = P.grupo.parent; if (pai) { qa.copy(pai.quaternion).multiply(P.grupo.quaternion).multiply(P.base.quaternion).conjugate(); r.up.copy(EY).applyQuaternion(qa); } else r.up.copy(EY);
    const c = this.inc; for (let q = 0; q < 2; q++) { const h = dt / 2; c[2] += ((r.up.x - c[0]) * 46 - c[2] * 9) * h; c[3] += ((r.up.z - c[1]) * 46 - c[3] * 9) * h; c[0] += c[2] * h; c[1] += c[3] * h; } r.up.set(c[0], 1, c[1]).normalize(); r.bal.setFromUnitVectors(EY, r.up); const mexeu = min(1, Math.hypot(c[2], c[3]) * 6);
    // respiração
    this.ar = (this.ar || 0) + dt * (1.5 + 2.1 * this.fol); const ar = sin(this.ar) * (.7 + this.fol * .9);
    // puxar a corda mão sobre mão: a corda fica numa linha (F na frente, B na barriga) e as mãos andam por ela
    const kf = o.kf, fim = suave(2.25, 2.75, kf), rit = (kf - .05) / .8, anda = suave(-.3, .1, kf) * (1 - fim), onda = sin(rit * 2 * PI) * anda * puxa, esf = puxa * anda;
    // quadril
    const pel = r.pel.setFromAxisAngle(EY, o.qy + onda * .07).multiply(qa.setFromAxisAngle(EX, o.qx)).multiply(qb.setFromAxisAngle(EZ, o.pe * .065)); qa.identity().slerp(r.bal, .55); pel.premultiply(qa);
    J[0].set(H[0].x + o.px + r.up.x * .86, H[0].y + o.py - mexeu * .014 - abs(onda) * .008, H[0].z + o.pz + r.up.z * .86 - .03 * esf * cos(rit * 4 * PI)); this.b[0].position.copy(J[0]); this.poe(0, pel);
    // tronco em contraposto: ombros ao contrário do quadril
    const tor = r.tor.setFromAxisAngle(EY, o.ty + onda * .3).multiply(qa.setFromAxisAngle(EX, o.tx - ar * .008 - .07 * esf * cos(rit * 4 * PI) + .10 * fim * puxa)).multiply(qb.setFromAxisAngle(EZ, o.tz - o.pe * .05)); tor.premultiply(r.bal);
    [['spine05', .1], ['spine04', .28], ['spine03', .5], ['spine02', .78], ['spine01', 1]].forEach(([n, f]) => this.poe(I[n], qc.slerpQuaternions(pel, tor, f)));
    // cabeça viva: fixa um ponto, fica, troca; os olhos chegam antes
    const cel = floor(t / 2.7 + acaso(floor(t / 8.1)) * .6), livre = (1 - this.w), gy = (acaso(cel) - .5) * .95 * livre + o.cy, gx = (acaso(cel + 40) * .26 - .02) * livre + o.cx * (this.w), g = this.olhar; for (let q = 0; q < 2; q++) { const h = dt / 2, du = 30, am = 10.5; g[2] += ((gy - g[0]) * du - g[2] * am) * h; g[3] += ((gx - g[1]) * du - g[3] * am) * h; g[0] += g[2] * h; g[1] += g[3] * h; }
    const cab = r.cab.setFromAxisAngle(EY, g[0] * .85 + sin(t * .9) * .012).multiply(qa.setFromAxisAngle(EX, g[1] + sin(t * 1.3 + 1) * .01 - .03)).multiply(qb.setFromAxisAngle(EZ, -g[0] * .12 + o.pe * .025 + sin(t * .41) * .02)); qa.identity().slerp(r.bal, .9); cab.premultiply(qa);
    [['neck01', .22], ['neck02', .48], ['neck03', .76], ['head', 1]].forEach(([n, f]) => this.poe(I[n], qc.slerpQuaternions(tor, cab, f)));
    qc.setFromAxisAngle(EY, lim((gy - g[0]) * .7 + g[0] * .12, -.38, .38)).multiply(qa.setFromAxisAngle(EX, lim((gx - g[1]) * .7 + .02, -.2, .22))); P.osso['eye.L'].quaternion.copy(qc); P.osso['eye.R'].quaternion.copy(qc);
    // pernas: pés plantados; só o calcanhar sobe, girando sobre a ponta do pé
    for (const l of this.lado) { const n = l.n, s = l.s; this.segue(n.pv); const S = this.poe(n.c1, W[0]);
      const cal = s < 0 ? o.cd : o.ce, yaw = s > 0 ? .22 : -.42 + cal * .55, frente = s > 0 ? .15 : -.15; r.ped.setFromAxisAngle(EY, yaw).multiply(qa.setFromAxisAngle(EX, cal)); r.v.set(0, -.071, .12).applyQuaternion(r.ped); qb.setFromAxisAngle(EY, s > 0 ? .22 : -.42); r.x.set(0, -.071, .12).applyQuaternion(qb); const T = r.y.set(s * .165, .071, frente).add(r.x).sub(r.v);
      r.x.set(sin(yaw) + s * .10, 0, cos(yaw)).applyQuaternion(qa.identity().slerp(W[0], .25)); this.dois(S, T, r.x, l.C1, l.C2, r); r.x.copy(r.n); W[n.c1].copy(eixos(qa, r.a, r.x)).multiply(l.ic); this.poe(n.c1, qc.copy(W[n.c1])); this.segue(n.c2); this.poe(n.p1, qc.copy(eixos(qa, r.b, r.x)).multiply(l.ip)); this.segue(n.p2); this.poe(n.pe, r.ped); }
    // linha da corda na hora de puxar
    r.F.set(-.02, mix(.94, 1.12, fim), mix(.36, .38, fim)); r.B.set(.0, 1.06, .09); r.F.x += r.up.x * .8; r.F.z += r.up.z * .8; r.B.x += r.up.x * .8; r.B.z += r.up.z * .8;
    // braços
    const C = J[I.spine01];
    this.lado.forEach((l, q) => { const n = l.n, s = l.s, di = !q, ang = di ? o.ra : o.la, ra = di ? o.rr : o.lr, al = di ? o.ry : o.ly; let dd = di ? o.rd : o.ld;
      const A = l.alvo.set(C.x + sin(ang) * ra, al + o.py * .5 + ar * .004, mix(C.z, .0, .5) + cos(ang) * ra); let solta = 0;
      if (puxa > 0) { const f = frac(rit + (di ? 0 : .5)), ida = f < .58; let e, sobe = 0; if (ida) e = suave(-.06, .6, f); else { const z = (f - .58) / .42; e = 1 - suave(0, 1, z); sobe = sin(z * PI); } e = mix(di ? .2 : .62, di ? .2 + .8 * e : e, anda); e = mix(e, di ? .02 : .26, fim); sobe *= anda; r.v.lerpVectors(r.F, r.B, e); r.v.y += sobe * .10; r.v.x += s * sobe * .11; A.lerp(r.v, puxa); solta = sobe * puxa; }
      l.dd += (min(dd, 1 - solta * .6) - l.dd) * min(1, dt * 26);
      // clavícula acompanha o braço
      qd.copy(tor).conjugate(); r.v.copy(A).sub(C).applyQuaternion(qd); const sobe = lim((r.v.y + .30) * .55, -.06, .34) + ar * .012, leva = lim((r.v.z - .30) * .5, -.3, .2); qc.copy(tor).multiply(qa.setFromAxisAngle(EY, -s * leva)).multiply(qb.setFromAxisAngle(EZ, s * sobe)); this.poe(n.cl, qc); this.segue(n.om); const S = this.poe(n.b1, qc);
      // cotovelo para baixo, para trás e um pouco para fora; palma para dentro e para baixo
      const alto = suave(1.15, 1.5, A.y); r.x.set(s * (mix(.42, .55, alto) + .45 * puxa), -.75, mix(-.55, -.25, alto)).applyQuaternion(tor); const polo = e_polo.copy(r.x); l.palmaA.set(-s * mix(.62, .8, alto), mix(-.72, -.35, alto), mix(-.1, .25, alto)).applyQuaternion(tor);
      for (let v = 0; v < 3; v++) { // a mão depende do antebraço: três voltas bastam
        r.y.copy(l.palmaA).addScaledVector(l.fo, -l.palmaA.dot(l.fo)).normalize(); r.v.copy(l.fo).addScaledVector(r.y, -.28).normalize(); eixos(l.qm || (l.qm = Q()), r.v, r.y).multiply(l.im); r.v.copy(l.pega).applyQuaternion(l.qm); r.v.subVectors(A, r.v); this.dois(S, r.v, polo, l.L1, l.L2, r); l.fo.copy(r.b); }
      const cheio = e_q1.copy(eixos(qa, r.a, r.h)).multiply(l.iu), balanco = e_q2.setFromUnitVectors(l.u, qv.copy(r.a).applyQuaternion(qd)).premultiply(tor);   // giro completo do braço e giro sem torção
      this.poe(n.b1, qc.slerpQuaternions(balanco, cheio, .45)); this.poe(n.b2, cheio);
      const ante = e_q1.copy(eixos(qa, r.b, r.h)).multiply(l.iff); this.poe(n.a1, ante);
      // torção do antebraço com limite humano, espalhada até o punho
      r.x.copy(l.palmaF).applyQuaternion(ante); r.y.copy(l.palmaA).addScaledVector(r.b, -l.palmaA.dot(r.b)).normalize(); let tw = Math.atan2(r.v.crossVectors(r.x, r.y).dot(r.b), r.x.dot(r.y)); tw = 1.25 * Math.tanh(tw / 1.25); l.tw = tw; this.poe(n.a2, qc.setFromAxisAngle(r.b, tw * .55).multiply(ante));
      r.y.copy(r.x).applyQuaternion(qa.setFromAxisAngle(r.b, tw)); r.v.copy(r.b).addScaledVector(r.y, -.28).normalize(); this.poe(n.m, eixos(qa, r.v, r.y).multiply(l.im));
      l.grip.copy(l.pega).applyQuaternion(W[n.m]).add(J[n.m]); this.mao(l); });
    // de onde a corda sai: da mão direita; ao puxar, da ponta da linha
    this.lado.forEach((l, q) => { r.v.copy(l.grip).lerp(r.F, puxa); P.mao[q].position.copy(r.v).sub(J[l.n.m]).applyQuaternion(qa.copy(W[l.n.m]).conjugate()); });
    this.moveCorda(o, r);
  }
  // dedos: 0 = soltos e levemente curvos, 1 = punho fechado na corda com o polegar por fora
  mao(l) { const g = l.dd, s = l.s; l.dedos.forEach((d, i) => d.forEach((b, j) => { const q = this.b[b].quaternion.setFromAxisAngle(l.flex, mix(SOLTO[j] + i * .04, PUNHO[i][j], g)); if (!j) q.multiply(qa.setFromAxisAngle(l.palma, l.junta[i] * mix(.25, .85, g))); }));
    const [a, b, c] = l.polegar; e1.copy(l.F).multiplyScalar(s * .78).addScaledVector(l.palma, -s * .03).addScaledVector(l.flex, .07); const gi = e1.length(); this.b[a].quaternion.setFromAxisAngle(e1.divideScalar(gi), gi * g); this.b[b].quaternion.setFromAxisAngle(l.dobP, .26 * g); this.b[c].quaternion.setFromAxisAngle(l.dobP, mix(.05, .45, g)); }
  // corda entre as mãos + voltas penduradas na esquerda; ao puxar, sobra que desce da barriga e se junta no fundo
  moveCorda(o, r) {
    const p = this.pts, [D, E] = this.lado, a = D.grip, b = r.v.copy(D.grip).lerp(E.grip, o.elo), u = r.up, pu = o.puxa, ro = o.rolo, t = this.P.M ? this.P.M.t.value : 0; const la = r.x.set(.9, 0, .35).applyQuaternion(r.tor).addScaledVector(u, 0).normalize(), fr = r.y.crossVectors(la, u);
    for (let i = 0; i < PN; i++) { const q = p[i]; if (i < 12) { const k = i / 11; q.lerpVectors(a, b, k).addScaledVector(u, -4 * k * (1 - k) * .10 * o.elo * (1 - pu)); } else { const k = (i - 11) / (PN - 12), an = k * 3 * 2 * PI, v = floor(k * 2.999), h = (.17 - v * .022) * ro, bal = sin(t * 1.7) * .02 * (1 - cos(an)); q.copy(b).addScaledVector(u, -(1 - cos(an)) * h).addScaledVector(la, sin(an) * .075 * ro + bal * ro).addScaledVector(fr, (k - .5) * .05 * ro * (1 - cos(an))); }
      if (pu > 0) { if (i < 12) qv.lerpVectors(r.F, r.B, i / 11); else { const k = (i - 11) / (PN - 12); if (k < .45) { const z = k / .45; qv.set(mix(r.B.x, .10, z), mix(r.B.y, .03, z), mix(r.B.z, .40, sin(min(1, z * 2.2) * PI / 2)) + .02 * sin(z * 3 * PI)); } else { const z = (k - .45) / .55, an = z * 4 * PI; qv.set(.10 + .13 * sin(an), .03 + .012 * z, mix(.40, .36, z) + .07 * (1 - cos(an))); } } q.lerp(qv, pu); } }
    this.corda.userData.atualiza(p);
  }
}
const e_polo = V(), e_q1 = Q(), e_q2 = Q(), qv = V();
