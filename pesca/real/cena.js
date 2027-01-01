/* RMD Pesca Maravilhosa, visual realista. Fica dentro da página do jogo (../jogo.js), que cuida do menu, das salas, do tempo e dos pontos.
   Conversa pela janela: PESCA.comeca(), PESCA.hora(n), PESCA.cardume() e os avisos PESCA.ev(tipo, dados). */
import { THREE, Motor, V, loft, tubo, semente, ruido, fbm, mexe, alturaOnda, RUIDOT, RELEVO, junta, $, PI, lim, mix, suave, calmo, TESTE, M, longe, cena, cam, embaixo, sor, al, t, malha, fisico, padrao, veio, madeira, ventoP, pano } from './comum.js';
import './cenario.js';
import { barco } from './barco.js';
import { criaPescador } from './pescador.js';
import { px, lugar, susto, nadoU, heroi, cardume, moveCardume } from './peixes.js';
import { gota, esguicho, moveGotas, solta } from './gotas.js';
import { cordaViva } from './corda.js';
import { HORAS } from './luz.js';
import { botas, moveBotas } from './bota.js';
const ob = new THREE.Object3D(), vt = V();
const P = window.PESCA = { ev() {}, jogando: false, pronto: false, vel: 1, boca: 1.02 }, avisa = (t, d) => { try { P.ev(t, d); } catch (e) { console.error(e); } };
/* ---------- o pescador ---------- */
const gente = await criaPescador(M), homem = gente.grupo; homem.position.set(1.0, .02, 0); barco.add(homem);
/* peixe do salto */
/* peixe do salto */
 const salto = { k: -1 };
/* ---------- a rede: simulação de tecido e de corda ----------
   A rede nunca aparece nem some: vive recolhida nas mãos, é solta com a velocidade certa para abrir no ar, fecha em saco, sobe por cima da borda e volta para as mãos.
   Fileiras r = 0 (bico, onde vai a corda) até RA (chumbos). Lugares em vetores simples para não pesar no celular. */
const RA = 11, RN = 30, NT = (RA + 1) * RN, RMAX = 1.55, QH = 3 / RA, rp = new Float32Array(NT * 3), ra = new Float32Array(NT * 3), ro = new Float32Array(NT), caiu = new Uint8Array(RN), LIG = [], LD = [];
for (let r = 1; r <= RA; r++) for (let k = 0; k < RN; k++) { LIG.push(r * RN + k, (r - 1) * RN + k); LD.push(RMAX / RA); LIG.push(r * RN + k, r * RN + (k + 1) % RN); LD.push(2 * RMAX * r / RA * Math.sin(PI / RN)); }
for (let i = 0; i < NT; i++) ro[i] = Math.sin(i * 12.9898) * 43758.5453 % 1;   // desigualdade fixa de cada nó
const gR = new THREE.PlaneGeometry(1, 1, RN, RA), tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); for (let i = -1; i <= 2; i++) { x.moveTo(i * 64 - 32, -32); x.lineTo(i * 64 + 96, 96); x.moveTo(i * 64 + 32, -32); x.lineTo(i * 64 - 96, 96); } x.stroke(); const T = new THREE.CanvasTexture(c); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.repeat.set(44, 14); return T; })();
// malha desenhada por conta: o fio nunca fica mais fino que um ponto da tela, e a rede amontoada fica cheia em vez de sumir
const rede = malha(gR, mexe(padrao({ color: '#a8905f', side: THREE.DoubleSide, roughness: 1 }), 'redeViva', { topoF: RUIDOT, corF: `{ vec2 a=uL*vec2(44.,14.),p=vec2(a.x+a.y,a.x-a.y),w=fwidth(p),d=abs(fract(p)-.5); float m=max(w.x,w.y),q=max(d.x,d.y),lg=mix(.452,.34,clamp(m*1.6,0.,1.)),no=smoothstep(.72,.86,d.x+d.y),ch=smoothstep(1.3,2.2,m); float h=max(max(smoothstep(lg,lg+.03,q),no),ch);
  if(h<.5&&uL.y>.012) discard; float pr=fb(vec2(uL.x*900.,uL.y*26.)); diffuseColor.rgb*=mix(.62+.5*smoothstep(lg,.5,q),.34+1.15*pr,ch); }` })); rede.frustumCulled = false; rede.customDepthMaterial = new THREE.MeshDepthMaterial({ alphaMap: tex, alphaTest: .24, side: THREE.DoubleSide });
const pesos = new THREE.InstancedMesh(new THREE.SphereGeometry(.0155, 8, 6), padrao({ color: '#4a4640', metalness: .6, roughness: .5 }), RN); pesos.frustumCulled = false; cena.add(pesos);
const CN = 26, fio = Array.from({ length: CN }, () => ({ p: V(), a: V() })), fioM = cordaViva(CN, 3); cena.add(fioM); fioM.name = 'corda da rede'; const fioP = fio.map((n) => n.p); fioM.visible = false;
const lance = { f: 'pronto', k: 0, alvo: V(2, 0, 2), fo: 1, ab: 0, lf: .5, solta: false, sac: .16, novo: true, bico: V() }; 
const maoP = (i, v) => gente.mao[i].getWorldPosition(v), m0 = V(), m1 = V(), h0 = V(), h1 = V(), a0 = V(), a1 = V(), poca = V(), des = V(), G = V(), eu = V(), fr = V(), la = V(), va = V(), vb = V();
function puxa(a, b, d) { vt.copy(b.p).sub(a.p); const l = vt.length() || 1e-5; if (l < d) return; const e = (l - d) / l * .5; a.p.addScaledVector(vt, e); b.p.addScaledVector(vt, -e); }
// o casco visto de cima (igual ao do barco.js): meia largura e altura da borda em cada x do barco
const meiaL = (x) => { const s = Math.abs(x) / 2.75; return s >= 1 ? 0 : Math.pow(1 - Math.pow(s, 2.5), .62) * .86 + .05; }, bordaY = (x) => .485 + Math.pow(Math.min(1, Math.abs(x) / 2.75), 2.6) * .62;
// a rede aberta tem de cair inteira na água: afasta o alvo do casco e da vela
function acerta(x, z, v) { barco.worldToLocal(v.set(x, 0, z)); v.x = lim(v.x, -2.4, 5); const px_ = Math.min(v.x, 2.2), dx = v.x - px_, d = Math.hypot(dx, v.z), f = 2.52; if (d < f) { if (d < .01) v.z = f; else { v.x = px_ + dx * f / d; v.z *= f / d; } } const m = Math.hypot(v.x, v.z); if (m > 5.4) v.multiplyScalar(5.4 / m); v.y = 0; barco.localToWorld(v); v.y = 0; return v; }
function lanca(x, z) { if (lance.f !== 'pronto' || lance.fo < .95) return; acerta(x, z, lance.alvo); avisa('lancou'); lance.f = 'arma'; lance.k = 0; lance.solta = false; caiu.fill(0); }
// lugar de cada nó na rede recolhida: a fileira QH presa nas mãos, o resto pendurado em pregas
function dobra(i, v) {
  const r = (i / RN) | 0, k = i - r * RN, q = r / RA, a = k / RN * 2 * PI, L = lance, u = mix(1 - .16 * (1 - Math.cos(a)), .5 + .5 * Math.cos(a), L.ab); v.lerpVectors(m0, m1, u); const s = Math.sin(a), pr = (k & 1 ? 1 : -1);
  if (q < QH) { v.lerp(m1, 1 - q / QH); v.y -= .17 * Math.sin(PI * q / QH); return v.addScaledVector(fr, .02 * s); }
  const d = (q - QH) / (1 - QH), z = .030 + .055 * Math.sqrt(d); v.y -= .02 + d * (.66 + .07 * Math.sin(3 * a + 1) + .05 * ro[i]) + (1 - 4 * (u - .5) * (u - .5)) * .10 * L.ab;
  return v.addScaledVector(fr, s * z + pr * .020 * d + .03 * d).addScaledVector(la, Math.cos(a) * (.035 + .05 * d) * (1 - .5 * L.ab) + ro[i] * .022 * d);
}
// solta: cada nó sai com a velocidade que o leva ao seu lugar na rede aberta; a beirada de longe abre antes, o bico fica para trás
function soltaRede(h) {
  const L = lance, T1 = .76, g = 9.8, d = va.copy(L.alvo).sub(poca).setY(0), vx = d.x / T1 * 1.03, vz = d.z / T1 * 1.03, vy = (-poca.y + .5 * g * T1 * T1) / T1; fr.copy(d).normalize(); la.set(fr.z, 0, -fr.x); const f1 = Math.random() * 6.28, f2 = Math.random() * 6.28, gi = .25 + Math.random() * .2;
  for (let i = 0; i < NT; i++) { const r = (i / RN) | 0, k = i - r * RN, q = r / RA, a = k / RN * 2 * PI + gi * q, c = Math.cos(a), s = Math.sin(a), to = .46 - .06 * s * q + .02 * ro[i], R = RMAX * q * (1.0 + .05 * Math.sin(3 * a + f1) + .04 * ro[i]) * (s < 0 ? 1 + .22 * s : 1), j = i * 3, at = (1 - q) * .32;
    const x = poca.x + vx * (to - at * .18) + (la.x * c + fr.x * s) * R, z = poca.z + vz * (to - at * .18) + (la.z * c + fr.z * s) * R, y = poca.y + vy * to - .5 * g * to * to + .30 * (1 - q * q) + q * (.15 * s + .09 * Math.sin(2 * a + f2));
    ra[j] = rp[j] - (x - rp[j]) / to * h; ra[j + 1] = rp[j + 1] - ((y - rp[j + 1]) / to + .5 * g * to) * h; ra[j + 2] = rp[j + 2] - (z - rp[j + 2]) / to * h; }
  L.solta = true; L.lf = m0.distanceTo(m1) + .15; fio.forEach((n, i) => { n.p.lerpVectors(m0, m1, i / (CN - 1)); n.a.copy(n.p); }); fioM.visible = true;
}
function passoRede(h, hA) { // um passo da simulação
  const L = lance, fecha = L.f === 'fecha', kf = fecha ? L.k : 0, preso = L.solta ? 0 : L.fo, fch = fecha ? suave(0, 1.25, kf) : 0, rz = h / hA, cb = Math.cos(barco.rotation.y), sb = Math.sin(barco.rotation.y), by = barco.position.y, voa = L.f === 'voa' && L.solta;
  const gr = h * h * 9.8, sgA = Math.sign(sb * L.alvo.x + cb * L.alvo.z) || 1;
  for (let i = 0; i < NT; i++) { const r = (i / RN) | 0, j = i * 3, ag = rp[j + 1] < .01; const dm = (ag ? .90 : preso > 0 ? mix(.995, .93, preso) : .9985) * rz;
    const x = rp[j], y = rp[j + 1], z = rp[j + 2]; rp[j] += (x - ra[j]) * dm; rp[j + 1] += (y - ra[j + 1]) * dm - gr * (ag ? (fecha ? .1 : r === RA ? .28 : .08) : mix(1, .22, preso)); rp[j + 2] += (z - ra[j + 2]) * dm; ra[j] = x; ra[j + 1] = y; ra[j + 2] = z;
    if (ag && !fecha && !preso) rp[j + 1] = Math.max(rp[j + 1], -r / RA - .03); }
  if (fecha) { // o saco: cada fileira aperta em volta do próprio meio, sem puxão
    for (let r = 1; r <= RA; r++) { const q = r / RA; let cx = 0, cz = 0; for (let k = 0; k < RN; k++) { const j = (r * RN + k) * 3; cx += rp[j]; cz += rp[j + 2]; } cx /= RN; cz /= RN; const Rm = mix(RMAX * q, .025 + L.sac * Math.sin(PI * Math.pow(q, 1.25) * .90), fch);
      for (let k = 0; k < RN; k++) { const i = r * RN + k, j = i * 3, dx = rp[j] - cx, dz = rp[j + 2] - cz, d = Math.hypot(dx, dz), m = Rm * (1 + .22 * ro[i]); if (d > m) { const e = (d - m) / d * .16; rp[j] -= dx * e; rp[j + 2] -= dz * e; } } } }
  if (preso > 0) for (let i = 0; i < NT; i++) { const r = (i / RN) | 0, j = i * 3, q = r / RA; dobra(i, va); let f = (r === 3 || r === 0 ? 1 : r < 3 ? .5 : mix(.34, .085, (q - QH) / (1 - QH)));
    if (preso < 1) { f = Math.min(f, .35) * preso * preso; const lx = cb * rp[j] - sb * rp[j + 2], lz = sb * rp[j] + cb * rp[j + 2], w = meiaL(lx), ly = rp[j + 1] - by; if (w > .1 && Math.abs(lz) > w - .12 && ly < bordaY(lx) + .03) { const nx = mix(lx, 1, .25), nz = Math.sign(lz) * (w + .05); va.set(cb * nx + sb * nz, bordaY(lx) + by + .25, -sb * nx + cb * nz); f = .16 * preso; } }
    rp[j] += (va.x - rp[j]) * f; rp[j + 1] += (va.y - rp[j + 1]) * f; rp[j + 2] += (va.z - rp[j + 2]) * f; }
  for (let v = 0; v < 6; v++) {
    const n = LD.length; for (let l0 = 0; l0 < n; l0++) { const l = v & 1 ? n - 1 - l0 : l0, a = LIG[l * 2] * 3, b = LIG[l * 2 + 1] * 3, x = rp[b] - rp[a], y = rp[b + 1] - rp[a + 1], z = rp[b + 2] - rp[a + 2], q = x * x + y * y + z * z, d = LD[l]; if (q <= d * d) continue; const c = Math.sqrt(q), e = (c - d) / c * .5; rp[a] += x * e; rp[a + 1] += y * e; rp[a + 2] += z * e; rp[b] -= x * e; rp[b + 1] -= y * e; rp[b + 2] -= z * e; }
    let x = 0, y = 0, z = 0; if (fecha) { x = L.bico.x; y = L.bico.y; z = L.bico.z; } else if (preso) { x = m1.x; y = m1.y; z = m1.z; } else { for (let k = 0; k < RN * 3; k += 3) { x += rp[k]; y += rp[k + 1]; z += rp[k + 2]; } x /= RN; y /= RN; z /= RN; } for (let k = 0; k < RN * 3; k += 3) { rp[k] = x; rp[k + 1] = y; rp[k + 2] = z; }
  }
  // casco, estrado, vela e o homem: nada atravessa
  for (let i = RN; i < NT; i++) { const j = i * 3, X = rp[j], Z = rp[j + 2]; let lx = cb * X - sb * Z, lz = sb * X + cb * Z, ly = rp[j + 1] - by, m = 0; const w = meiaL(lx), az = Math.abs(lz), sg = lz < 0 ? -1 : 1;
    if (w > .06 && az < w + .03) { const tp = bordaY(lx); if (ly < tp + .02) { if (az < w - .13) { if (ly < .035) { ly = .035; m = 1; } } else if (ly > tp - .14) { ly = tp + .02; m = 1; } else { lz = sg * (az > w - .06 ? w + .03 : w - .13); m = 1; } } }
    if (voa && lx < .65 && ly > 1.2 && lz * sgA < .66) { lz = sgA * .66; m = 1; }
    if (ly > 0 && ly < 1.62) { const dx = lx - 1, d = Math.hypot(dx, lz), R = .215; if (d < R) { lx = 1 + dx * R / (d || 1); lz *= R / (d || 1); m = 1; } }
    if (m) { rp[j] = cb * lx + sb * lz; rp[j + 2] = -sb * lx + cb * lz; rp[j + 1] = ly + by; ra[j] = mix(ra[j], rp[j], .35); ra[j + 1] = mix(ra[j + 1], rp[j + 1], .35); ra[j + 2] = mix(ra[j + 2], rp[j + 2], .35); } }
  if (fioM.visible) { // a corda: sai da mão na medida em que a rede puxa, com folga pequena e amortecida
    const fx = rp[0], fy = rp[1], fz = rp[2], di = Math.hypot(fx - m0.x, fy - m0.y, fz - m0.z); L.lf += ((fecha ? di * 1.012 : di * 1.05 + .10) - L.lf) * Math.min(1, h * 9); L.lf = Math.max(L.lf, di * 1.004); const c = L.lf / (CN - 1);
    for (const n of fio) { const ag = n.p.y < .005, dm = (ag ? .86 : .972) * rz; va.copy(n.p); n.p.x += (n.p.x - n.a.x) * dm; n.p.z += (n.p.z - n.a.z) * dm; n.p.y += (n.p.y - n.a.y) * dm - gr * (ag ? .02 : .75); n.a.copy(va); }
    for (let v = 0; v < 10; v++) { fio[0].p.copy(m0); fio[CN - 1].p.set(fx, fy, fz); if (v & 1) for (let i = CN - 2; i >= 0; i--) puxa(fio[i], fio[i + 1], c); else for (let i = 0; i < CN - 1; i++) puxa(fio[i], fio[i + 1], c); }
    for (const n of fio) { const lx = cb * n.p.x - sb * n.p.z, lz = sb * n.p.x + cb * n.p.z, w = meiaL(lx); if (w > .06 && Math.abs(lz) > w - .13 && Math.abs(lz) < w + .03) { const tp = bordaY(lx) + by + .012; if (n.p.y < tp && n.p.y > tp - .3) n.p.y = tp; } }
    fio[0].p.copy(m0); fio[CN - 1].p.set(fx, fy, fz); }
}
function moveRede(dt) {
  const L = lance; L.k += dt; a0.copy(h0); a1.copy(h1); maoP(0, h0); maoP(1, h1); if (L.novo) { a0.copy(h0); a1.copy(h1); } homem.getWorldPosition(eu);
  L.ab += lim((L.f === 'arma' || L.f === 'voa' ? 1 : 0) - L.ab, -dt * 2, dt * 3.2);
  if (L.f === 'arma' && L.k > .62) { L.f = 'voa'; L.k = 0; }
  if (L.f === 'voa' && L.k > 2.3) { L.f = 'fecha'; L.k = 0; L.de = V(rp[0], rp[1], rp[2]); L.pegos = [...px, ...botas].filter((a) => !a.preso && Math.hypot(a.p.x - L.alvo.x, a.p.z - L.alvo.z) < (P.jogando ? P.boca : 1.5)); L.pegos.forEach((a) => { a.preso = 1; a.de = a.p.clone(); a.ps = Math.random(); }); L.sac = .17 + .032 * Math.sqrt(L.pegos.length); susto.p.copy(L.alvo); susto.f = .8; avisa('pegou', { peixes: L.pegos.filter((a) => a.t !== 'bota').length, ouro: L.pegos.filter((a) => a.t === 'ouro').length, bota: L.pegos.filter((a) => a.t === 'bota').length }); }
  if (L.f === 'fecha') { // caminho do bico: pela água até a borda perto do homem, por cima dela, até as mãos
    barco.worldToLocal(G.copy(L.alvo)); const sg = Math.sign(G.z) || 1, x = lim(mix(1, G.x, .2), .5, 1.6); G.set(x, .62, sg * (meiaL(x) + .24)); barco.localToWorld(G); L.fo = suave(1.75, 2.9, L.k); }
  else if (!L.solta) L.fo = Math.min(1, L.fo + dt * 1.5);
  const n = Math.max(1, Math.ceil(dt * 90 - .01)), h = dt / n; for (let s = 1; s <= n; s++) {
    m0.lerpVectors(a0, h0, s / n); m1.lerpVectors(a1, h1, s / n); poca.copy(m0).add(m1).multiplyScalar(.5); fr.copy(poca).sub(eu).setY(0); if (fr.lengthSq() > .004) fr.normalize(); else fr.set(1, 0, 0); la.set(fr.z, 0, -fr.x);
    if (L.novo) { L.novo = false; for (let i = 0; i < NT; i++) { dobra(i, va); rp.set([va.x, va.y, va.z], i * 3); } ra.set(rp); }
    if (L.f === 'voa' && !L.solta && L.k > .07) soltaRede(L.h || h);
    if (L.f === 'fecha') { const k = L.k - dt + h * s, u1 = suave(.3, 1.75, k), u2 = suave(1.55, 2.35, k); des.lerpVectors(L.de, G, u1); des.y = mix(L.de.y, G.y, u1 * u1); des.lerp(m1, u2); des.y += Math.sin(PI * u2) * .16; L.bico.copy(des); if (k > 1.75) L.solta = false; }
    passoRede(h, L.h || h); L.h = h; }
  if (L.f === 'voa' && L.solta) for (let k = 0; k < RN; k++) { const j = (RA * RN + k) * 3; if (!caiu[k] && rp[j + 1] < .01) { caiu[k] = 1; M.pingo(rp[j], rp[j + 2], .24, -.13); if (k % 2) esguicho(rp[j], rp[j + 2], .28, 8); if (!L.assusta) { L.assusta = 1; avisa('caiu'); susto.p.copy(L.alvo); susto.f = .12; } } }
  if (L.f === 'fecha') { L.assusta = 0; if (Math.hypot(rp[0] - m0.x, rp[1] - m0.y, rp[2] - m0.z) < .3) fioM.visible = false; }
  // os peixes vão no fundo do saco e acabam no estrado, aos pés do homem
  if (L.pegos) { const c = va.set(0, 0, 0), r = RA - 3; for (let k = 0; k < RN; k++) { const j = (r * RN + k) * 3; c.x += rp[j]; c.y += rp[j + 1]; c.z += rp[j + 2]; } c.multiplyScalar(1 / RN); const e = suave(.2, 1.1, L.k), dentro = suave(2.35, 2.75, L.k), by = barco.position.y;
    L.pegos.forEach((a, i) => { const g = i * 2.4, R = L.sac * .55 * Math.sqrt((i + .5) / L.pegos.length); vb.set(c.x + Math.sin(g) * R, c.y - .02 + (a.ps - .5) * .26, c.z + Math.cos(g) * R); if (dentro > 0) { a.cx ??= 1.32 + Math.sin(g) * .24; const ch = barco.localToWorld(vt.set(a.cx, .10 + (i % 3) * .05, Math.cos(g) * .24)); vb.lerp(ch, dentro); }
      const lx = barco.worldToLocal(vt.copy(vb)), w = meiaL(lx.x), az = Math.abs(lx.z); if (w > .1 && az < w + .12) { const tp = bordaY(lx.x) + .12 + by; if (az > w - .25) vb.y = Math.max(vb.y, tp); else if (dentro < 1) vb.y = Math.max(vb.y, mix(tp, .1 + by, dentro)); }
      a.p.lerpVectors(a.de, vb, e); const mx = 1 - suave(2.6, 3, L.k) * .7; a.v.set(Math.sin(L.k * 11 + i) * .6 + Math.sin(g), Math.sin(L.k * 13 + i * 2) * .6 * mx, Math.cos(g)); }); if (L.f === 'fecha' && L.k > 1 && L.k < 1.9 && Math.random() < dt * 9) esguicho(c.x, c.z, .22, 6); }
  if (L.f === 'fecha' && L.k > 3) { const pg = L.pegos; L.pegos = null; pg.forEach((a) => { a.noBarco = barco.worldToLocal(a.p.clone()); a.resta = 2.6; a.cx = undefined; a.e0 = a.e; chao.push(a); }); L.f = 'pronto'; fioM.visible = false; }
  for (let i = chao.length - 1; i >= 0; i--) { const a = chao[i]; a.resta -= dt; a.p.copy(barco.localToWorld(vt.copy(a.noBarco))); a.v.y = Math.sin(a.resta * 17 + i) * .25 * Math.max(0, a.resta - 1); a.e = a.e0 * suave(0, .5, a.resta); if (a.resta <= 0) { a.e = a.e0; a.preso = 0; a.p.set((Math.random() < .5 ? -1 : 1) * 9, -.8, -4 + Math.random() * 6); chao.splice(i, 1); } }
  { const p = gR.attributes.position.array; for (let r = 0, o = 0; r <= RA; r++) for (let k = 0; k <= RN; k++) { const j = (r * RN + k % RN) * 3; p[o++] = rp[j]; p[o++] = rp[j + 1]; p[o++] = rp[j + 2]; } gR.attributes.position.needsUpdate = true; gR.computeVertexNormals(); const nn = gR.attributes.normal; for (let r = 0; r <= RA; r++) { const a = r * (RN + 1), b = a + RN; va.fromBufferAttribute(nn, a).add(vb.fromBufferAttribute(nn, b)).normalize(); nn.setXYZ(a, va.x, va.y, va.z); nn.setXYZ(b, va.x, va.y, va.z); }
    ob.rotation.set(0, 0, 0); ob.scale.set(1, 1.5, 1); for (let k = 0; k < RN; k++) { ob.position.fromArray(rp, (RA * RN + k) * 3); ob.updateMatrix(); pesos.setMatrixAt(k, ob.matrix); } ob.scale.setScalar(1); pesos.instanceMatrix.needsUpdate = true; }
  if (fioM.visible) fioM.userData.atualiza(fioP);
}
const chao = [];   // peixes já no barco
const pose = { y: -.9 };
function moveHomem(dt) { // a cena decide para onde o corpo vira; pose.js cuida do resto
  const T = t.value, L = lance; let yaw = -.95 + Math.sin(T * .3) * .1; if (L.f !== 'pronto') { const q = homem.getWorldPosition(V()); yaw = Math.atan2(-(L.alvo.z - q.z), L.alvo.x - q.x) - barco.rotation.y; }
  const d = Math.atan2(Math.sin(yaw - pose.y), Math.cos(yaw - pose.y)); pose.y += d * Math.min(1, dt * 5); homem.rotation.y = pose.y; gente.anima(dt, { fase: L.f, k: L.k, t: T });
}
/* ---------- salto com foco e câmera lenta ---------- */
/* de pé (retrato) a câmera chega mais perto: o pescador é o assunto. Deitado cabe o barco inteiro. h: quanto o olhar sobe acima do alvo. */
const GERAL = { pe: { a: .34, e: .09, d: 4.1, x: .72, y: 1.0, z: 0, h: .28 }, deitado: { a: .24, e: .15, d: 6.6, x: .42, y: 1.2, z: 0, h: .28 } }, emPe = () => { const r = $('#quadro').getBoundingClientRect(); return r.width < r.height * .9 ? 'pe' : 'deitado'; };
const JOGO = { pe: { a: .10, e: .46, d: 8.6, x: .55, y: .35, z: 1.5, h: .28 }, deitado: { a: .10, e: .40, d: 8.4, x: .6, y: .2, z: 1.3, h: .28 } };
let jeito = emPe(), perto = false; const camB = { ...GERAL[jeito] }, camA = { ...camB }, rosto = V();
 const vista = () => Object.assign(camB, (P.jogando ? JOGO : GERAL)[emPe()]);
 let lento = 1, focoT = 0;
function saltar() { if (salto.k >= 0) return; salto.k = 0; salto.p = V(2.7 - Math.random() * .6, 0, 2.3); salto.a = Math.PI * .96; heroi.visible = true; esguicho(salto.p.x, salto.p.z, 1, 170); }
function moveSalto(dt) {
  const S = salto, ant = heroi.position.clone().project(cam); if (S.k >= 0) { S.k += dt; const T = .98, k = S.k / T, vy = 9.8 * T / 2, y = -.12 + vy * S.k - 4.9 * S.k * S.k, v = vy - 9.8 * S.k; heroi.position.set(S.p.x + Math.cos(S.a) * 2.3 * k, y, S.p.z - Math.sin(S.a) * .5 * k); heroi.rotation.set(Math.sin(S.k * 9) * .25 + k * .5, S.a, Math.atan2(v, 3.2), 'YXZ'); nadoU.value = 1.15; if (Math.random() < dt * 60 && k > .03 && k < .85) { const h = heroi.position; solta(h.x + Math.random() * .2 - .1, h.y - .1, h.z + Math.random() * .1, Math.random() * .6 - .3, v * .5, Math.random() * .6 - .3, .006 + Math.random() * .013); } if (k >= 1.0) { esguicho(heroi.position.x, heroi.position.z, 1.15, 210); S.k = -1; heroi.visible = false; S.fim = 1.1; } }
  if (S.fim > 0) { S.fim -= dt; } const on = S.k >= 0 || S.fim > .5; focoT = mix(focoT, on ? 1 : 0, Math.min(1, dtR * 6)); lento = on && !calmo ? mix(lento, .20, Math.min(1, dtR * 14)) : mix(lento, 1, Math.min(1, dtR * 3));
  M.foco.alvo.copy(heroi.visible || on ? heroi.position : vt.set(.6, 1, 0)); M.foco.forca = focoT; M.foco.raio = .17; const d = heroi.position.clone().project(cam); M.foco.borrao.set(0, 0); if (heroi.visible && S.k > .02 && !calmo) { const q = .09 / Math.max(dt, .002) * (1 / 60) * .9; M.foco.borrao.set(lim((d.x - ant.x) * .5 * q * 1.1, -.045, .045), lim((d.y - ant.y) * .5 * q * 1.1, -.045, .045)); }
}
let agora = 'amanhecer'; function hora(n) { if (!HORAS[n]) n = 'amanhecer'; M.hora(HORAS[n]); agora = n; }

/* ---------- câmera, toque e qualidade ---------- */
const tela = $('#mundo'); let toque = null; const raio = new THREE.Raycaster(), plano = new THREE.Plane(V(0, 1, 0), 0);
tela.addEventListener('pointerdown', (e) => { if (toque) { toque.m = 99; return; } toque = { id: e.pointerId, x: e.clientX, y: e.clientY, a: camB.a, e: camB.e, m: 0 }; tela.setPointerCapture(e.pointerId); });
tela.addEventListener('pointermove', (e) => { if (!toque || e.pointerId !== toque.id) return; const dx = e.clientX - toque.x, dy = e.clientY - toque.y; toque.m = Math.max(toque.m, Math.hypot(dx, dy)); if (toque.m > 12 && P.jogando) { camB.a = lim(toque.a - dx * .003, -.55, .55); camB.e = lim(toque.e + dy * .002, .25, .68); } });
tela.addEventListener('pointerup', (e) => { if (!toque || e.pointerId !== toque.id) return; if (toque.m <= 12 && P.jogando && P.pode) { const r = tela.getBoundingClientRect(), q = V(); raio.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); if (raio.ray.intersectPlane(plano, q) && q.z > -9) lanca(q.x, q.z); } toque = null; }); tela.addEventListener('pointercancel', (e) => { if (toque && e.pointerId === toque.id) toque = null; });
// qualidade: degraus finos. O jogo mede a própria velocidade e escolhe o maior que fica liso.
const QUAL = [{ n: 'muito leve', d: 1.15, tela: 1.5, p: 1 }, { n: 'leve', d: 1.25, tela: 1.75, p: 1 }, { n: 'média', d: 1.4, tela: 2, p: 0 }, { n: 'boa', d: 1.6, tela: 2, p: 0 }, { n: 'alta', d: 1.8, tela: 2, p: 0 }, { n: 'máxima', d: 2, tela: 2, p: 0, tudo: 1 }];   // d: resolução da cena (nunca menos de 1,15); tela: da reconstrução
// escada: [qualidade, ritmo]. Nítido a 30 por segundo vem antes de borrado a 60.
const ESCADA = [[0, 30], [1, 30], [2, 30], [3, 30], [2, 60], [3, 60], [4, 60], [5, 60]], CHAVE = 'rmd-degrau2';
let qual = 2, degrau = 4, teto = 7, pausaTeto = 120; if (!TESTE) try { const g = localStorage.getItem(CHAVE); if (g !== null) degrau = lim(+g, 0, 7) | 0; qual = ESCADA[degrau][0]; } catch { }
function medida() { const j = emPe(); lugar.largo = j !== 'pe'; if (j !== jeito) { jeito = j; vista(); } const r = $('#quadro').getBoundingClientRect(), q = QUAL[qual], g = r.width * r.height > 9e5 ? Math.max(.7, Math.sqrt(9e5 / (r.width * r.height))) : 1, dp = devicePixelRatio || 1; M.poupa = q.p; M.tudo = q.tudo; M.amostras = 0; M.tamanho(Math.round(r.width), Math.round(r.height), Math.min(dp, q.d) * g, Math.min(dp, q.tela)); if (pronto) M.desenha(0); }   // redesenha na hora: trocar de tamanho não pisca
let pronto = false; function muda(q) { qual = q; medida(); }
function sobe(k) { degrau = k; const q = ESCADA[k][0]; if (q !== qual) muda(q); aquece = 4; soma = qn = tarde = 0; try { localStorage.setItem(CHAVE, k); } catch { } }
new ResizeObserver(medida).observe($('#quadro'));
function camera(dt) {
  if (perto) { gente.osso.head.getWorldPosition(rosto); camB.x = rosto.x; camB.y = rosto.y + .03; camB.z = rosto.z; }
  const k = Math.min(1, dt * 4); const S = salto.k >= 0 || salto.fim > .5; const V_ = lance.f !== 'pronto' && !P.jogando; for (const i in camA) { let al = S ? { a: .1, e: .10, d: 3.9, x: 1.75, y: .85, z: 1.9, h: 0 }[i] : camB[i]; if (!S && V_) { if (i === 'd') al = Math.max(al, 6.9); else if (i === 'e') al = Math.max(al, .2); else if (i === 'x') al = mix(al, lance.alvo.x, .45); } camA[i] = mix(camA[i], al, S ? Math.min(1, dt * 7) : k); } /* no lance a câmera recua para caber a rede */ const larg = M.w / M.h, ab = larg < .9 ? 1.18 : 1, a = camA.a + (calmo || toque ? 0 : Math.sin(t.value * .11) * .05), d = camA.d * ab;
  cam.position.set(camA.x + Math.sin(a) * Math.cos(camA.e) * d, Math.max(.32, camA.y + Math.sin(camA.e) * d), camA.z + Math.cos(a) * Math.cos(camA.e) * d); cam.fov = larg < .9 ? 46 : 38; cam.updateProjectionMatrix(); cam.lookAt(camA.x, camA.y + camA.h, camA.z);
}
let ult = 0, dtR = .016, soma = 0, qn = 0, prox = 9, vivo = true;
function passo(dt) {
  dtR = dt; const d = dt * lento, T = t.value; const h = (x, z) => alturaOnda(x, z, T, M.vento.value); const y = h(0, 0), fx = h(1.8, 0) - h(-1.8, 0), fz = h(0, .7) - h(0, -.7); barco.position.y = mix(barco.position.y, y + .03, .2); barco.rotation.set(fz * .55 + Math.sin(T * .7) * .018, .28 + Math.sin(T * .09) * .07, fx * .24 + Math.sin(T * .55) * .012, 'YXZ'); if (Math.random() < d * 5) { const s = Math.random() < .5 ? -1 : 1, a = Math.random() * 4 - 2; const p = barco.localToWorld(V(a, 0, s * .8)); M.pingo(p.x, p.z, .34, .032); } barco.updateMatrixWorld(true);
  M.mAgua.uniforms.casco.value.copy(barco.matrixWorld).invert(); M.mAgua.uniforms.cascoT.value.set(2.1, 0, .60);
  const dl = lance.f !== 'pronto' ? d * P.vel : d; moveHomem(dl); barco.updateMatrixWorld(true); moveRede(Math.max(dl, .001)); moveCardume(d); moveBotas(d); mostra(d); moveSalto(d); moveGotas(d); camera(dt); M.desenha(d);
}
let lerdo = 0, folga = 0, aquece = 6, tarde = 0, vs = 16.7, antes = 0, liso = 0, prova = false; const ritmos = [];
/* Ritmo: a tela pode ser de 60, 90 ou 120 por segundo (ou 30 no modo de economia). Cada quadro dura um número inteiro de batidas da tela. */
const alvoMs = () => { const m = ESCADA[degrau][1] === 30 ? 29 : 13; return Math.max(1, Math.ceil(m / vs)) * vs; };
function laco(a) {
  requestAnimationFrame(laco); const bat = a - antes; antes = a; if (bat > 3 && bat < 40) { ritmos.push(bat); if (ritmos.length > 90) { const o = ritmos.splice(0).sort((x, y) => x - y)[9]; vs = Math.min(vs * 1.02, lim(o, 6.5, 34)); } }
  const alvo = alvoMs(), real = a - ult; if (!vivo || !M.px) { ult = a; return; } if (real < alvo - vs * .5) return; ult = a; passo(Math.min(.05, real / 1000)); if (aquece-- > 0) return;
  soma += real; qn++; if (real > alvo + vs * .6) tarde++; if (qn < 30 && soma < 1000) return; const ms = soma / qn, ruim = tarde / qn; P.qps = Math.round(1000 / ms); if (degrau === 0 && ms > 62 && P.jogando) { if (++lerdo === 3) avisa('lento'); } else lerdo = 0; soma = qn = tarde = 0; if (fixa) return;
  // atrasou em muitos quadros: desce um degrau (dois se estiver longe). Liso por um bom tempo: tenta subir um; se cair, só volta a tentar bem depois.
  if (ruim > .25) { folga = liso = 0; if (degrau > 0) { teto = degrau - 1; const d = Math.max(0, degrau - (ms > alvo * 1.7 && !prova ? 2 : 1)); prova = false; sobe(d); } }
  else if (ruim < .04) { if (degrau < teto) { if (++folga > 6) { folga = 0; prova = true; sobe(degrau + 1); } else if (folga > 3) prova = false; } else if (teto < 7 && ++liso > pausaTeto) { liso = 0; pausaTeto = Math.min(3000, pausaTeto * 4); teto++; } } else folga = 0;
}
let fixa = TESTE; let perdido = false, espera = 0; const acorda = () => { vivo = !document.hidden && !perdido && !P.parado; ult = performance.now(); soma = qn = tarde = 0; aquece = 4; }; document.addEventListener('visibilitychange', acorda); addEventListener('pageshow', acorda);
/* o celular pode tomar a placa de vídeo de volta: avisa, refaz a cena sozinho e, se não der, oferece abrir de novo */
const aviso = (texto, botao) => { $('#erroT').textContent = texto; $('#reabre').hidden = !botao; $('#erro').hidden = false; };
tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; acorda(); aviso('O aparelho pausou a imagem. Voltando…'); clearTimeout(espera); espera = setTimeout(() => { if (perdido) aviso('A imagem não voltou sozinha. Toque para abrir de novo.', true); }, 6000); });
tela.addEventListener('webglcontextrestored', () => { clearTimeout(espera); try { hora(agora); medida(); perdido = false; acorda(); $('#erro').hidden = true; } catch { aviso('A imagem não voltou sozinha. Toque para abrir de novo.', true); } });
/* ---------- conversa com a página do jogo ---------- */
// fora da partida a cena vive sozinha: de vez em quando um lance ou um salto
let espera2 = 5; function mostra(dt) { if (P.jogando || TESTE) return; espera2 -= dt; if (espera2 < 0) { espera2 = 11; if (Math.random() < .35 && !calmo) saltar(); else melhor(); } }
function melhor() { const pe = (a) => { const x = a.p.x + a.v.x * .9, z = a.p.z + a.v.z * .9; acerta(x, z, vt); return Math.hypot(vt.x - x, vt.z - z); }, c = px.filter((a) => !a.preso && a.p.z > -3.5 && pe(a) < .9).sort((a, b) => b.p.z - a.p.z)[3]; if (c) lanca(c.p.x + c.v.x * .9, c.p.z + c.v.z * .9); }
Object.assign(P, { hora, melhor, saltar, lanca,
  comeca(j) { P.jogando = !!j; P.vel = j ? 1.45 : 1; lugar.jogo = P.jogando; lugar.junto = 0; vista(); },
  cardume() { lugar.junto = 1; }, livre: () => lance.f === 'pronto' && lance.fo >= .95,
  para(q) { if (!!P.parado === !!q) return; P.parado = !!q; acorda(); } });
M.semReflexo = [gota, pesos]; gente.grupo.traverse((o) => { if (o.isMesh && /olho|cilio|sobranc|fio|barba|bigode|cabelo|pelo|cord/i.test(o.name)) { M.semReflexo.push(o); if (!/barba|cabelo|fios/i.test(o.name)) o.castShadow = false; } });
hora('amanhecer'); medida();
if (TESTE) { window.T = { M, gente, passo, olha(a, e, d, x, y, z = 0) { Object.assign(camB, { a, e, d, x, y, z }); Object.assign(camA, camB); }, pula(n, dt = .033) { const f = M.desenha; M.desenha = (d) => { M.t.value += d; cam.updateMatrixWorld(); }; for (let i = 0; i < n - 3; i++) passo(dt); M.desenha = f; for (let i = 0; i < 3; i++) passo(dt); M.R.getContext().finish(); }, saltar, lanca, hora, camB, camA, qual(q){qual=q;medida();}, salto, lance, px, rp, ra, fio, fioM, barco, NT, RN, RA, moveRede, meiaL, bordaY, get lento() { return lento; }, GERAL, botas };   P.pronto = true; } else (async () => { // prepara tudo atrás do aviso, para não engasgar na primeira jogada nem no primeiro salto
  const vis = [fioM, heroi, gota]; vis.forEach((o) => { o.visible = true; }); M.foco.forca = 1; try { await M.R.compileAsync(cena, cam); } catch { } cena.updateMatrixWorld(true); M.desenha(.016); await new Promise((r) => setTimeout(r, 60)); vis.forEach((o) => { o.visible = false; }); M.foco.forca = 0; for (let i = 0; i < 3; i++) { passo(.016); await new Promise((r) => requestAnimationFrame(r)); } { const b = []; let x = 0; for (let i = 0; i < 14; i++) await new Promise((r) => requestAnimationFrame((a) => { if (i > 1) b.push(a - x); x = a; r(); })); b.sort((p, q) => p - q); vs = lim(b[5], 6.5, 34); }   // batida da tela, medida parada
  pronto = true; P.pronto = true; avisa('pronto'); ult = antes = performance.now(); requestAnimationFrame(laco); })();
