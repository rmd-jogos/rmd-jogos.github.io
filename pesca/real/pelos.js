/* Barba, bigode, cabelo, sobrancelhas e cílios: um desenho só para todos os fios e outro para a camada base (pelo rente à pele). */
import { THREE, mexe, RUIDOT } from './motor.js';
import { PELOS } from './barba.js';
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const pos = (p) => Float32Array.from(dec(p.pos, Int16Array), (v, i) => v * 1e-5 + (i % 3 === 1 ? 1.6 : 0));
function geo(a) { const g = new THREE.BufferGeometry(), poe = (n, d, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(d, k, norm)); poe('position', a.pos, 3); poe('normal', a.nor, 3, true); poe('uv', a.uv, 2); poe('tinta', a.tin, 3, true); if (a.fio) poe('fio', a.fio, 3, true); poe('skinIndex', a.si, 4); poe('skinWeight', a.sw, 4, true); g.setIndex(new THREE.BufferAttribute(a.idx, 1)); return g; }
function geoBase(p) { const q = dec(p.uv, Uint16Array), t = dec(p.tin, Uint8Array), tin = new Uint8Array(t.length * 3); t.forEach((v, i) => { tin[i * 3] = v; }); return geo({ pos: pos(p), nor: dec(p.nor, Int8Array), uv: Float32Array.from(q, (v) => v / 1000 - 20), tin, si: dec(p.si, Uint8Array), sw: dec(p.sw, Uint8Array), idx: dec(p.idx, Uint16Array) }); }
/* sobrancelha: fios mais finos e mais claros, ralos na ponta de dentro (j cresce do nariz para a têmpora) */
function afinaSobrancelha(p, tin, m) {
  for (let j = 0; j < m; j++) { const k = j / m, s = (j * .618034) % 1, r = (j * .754878) % 1, fica = s < .45 + .4 * Math.min(1, k / .3), l = fica ? .62 : 0, c = .7 + .4 * r; tin[j * 3] = Math.min(255, tin[j * 3] * (1.25 + .5 * r));
    for (let q = 0; q < 3; q++) { const A = j * 3 + q, B = A + m * 3, C = B + m * 3, D = C + m * 3, r0 = (p[A] + p[B]) / 2, r1 = r0 + ((p[C] + p[D]) / 2 - r0) * (fica ? c : 0), w0 = (p[B] - p[A]) / 2 * l, w1 = (p[D] - p[C]) / 2 * l; p[A] = r0 - w0; p[B] = r0 + w0; p[C] = r1 - w1; p[D] = r1 + w1; } }
}
/* monta as tiras: cada uma tem raiz, comprimento, azulejo do desenho, claridade e quantos fios grisalhos */
function geoFios({ tiras, cilios: c }) {
  const nc = dec(c.pos, Int16Array).length / 3, n = tiras.reduce((s, g) => s + g.m * (g.seg + 1) * 2, nc), ni = tiras.reduce((s, g) => s + g.m * g.seg * 6, 0), ci = dec(c.idx, Uint16Array);
  const a = { pos: new Float32Array(n * 3), nor: new Int8Array(n * 3), uv: new Float32Array(n * 2), tin: new Uint8Array(n * 3), fio: new Int8Array(n * 3), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), idx: new Uint16Array(ni + ci.length) }; let v = 0, i = 0;
  for (const g of tiras) {
    const { m, seg } = g, p = pos(g), col = dec(g.col, Uint8Array), tin = dec(g.tin, Uint8Array).slice(), si = dec(g.si, Uint8Array), sw = dec(g.sw, Uint8Array); if (seg === 1) afinaSobrancelha(p, tin, m); a.pos.set(p, v * 3); a.nor.set(dec(g.nor, Int8Array), v * 3);
    for (let s = 0; s <= seg; s++) for (let l = 0; l < 2; l++) for (let j = 0; j < m; j++) {
      const o = v + (s * 2 + l) * m + j, k = s / seg, c0 = col[j] & 7, lado = (col[j] >> 3) ^ l; a.uv[o * 2] = c0 / 8 + (lado ? .123 : .002); a.uv[o * 2 + 1] = (g.lin ? .002 : .502) + .496 * k;
      a.tin[o * 3] = tin[j * 3] * (g.raiz + (1 - g.raiz) * Math.min(1, k * 1.5)); a.tin[o * 3 + 1] = tin[j * 3 + 1]; a.tin[o * 3 + 2] = tin[j * 3 + 2] * k * k;
      for (let q = 0; q < 4; q++) { a.si[o * 4 + q] = si[j * 4 + q]; a.sw[o * 4 + q] = sw[j * 4 + q]; }
      const b = (Math.min(s + 1, seg) * 2 + l) * m + j, e = (Math.max(s - 1, 0) * 2 + l) * m + j, d = [0, 1, 2].map((q) => p[b * 3 + q] - p[e * 3 + q]), h = Math.hypot(...d) || 1; for (let q = 0; q < 3; q++) a.fio[o * 3 + q] = d[q] / h * 127;
      if (s < seg && !l) { const A = v + s * 2 * m + j, B = A + m, C = A + 2 * m, D = A + 3 * m; a.idx.set([A, B, C, B, D, C], i); i += 6; }
    } v += m * (seg + 1) * 2;
  }
  const cil0 = v; a.pos.set(pos(c), v * 3); a.nor.set(dec(c.nor, Int8Array), v * 3); dec(c.uv, Uint16Array).forEach((x, q) => { a.uv[v * 2 + q] = x / 65535; }); a.si.set(dec(c.si, Uint8Array), v * 4); a.sw.set(dec(c.sw, Uint8Array), v * 4); for (let j = v; j < n; j++) { a.tin[j * 3] = 70; a.fio[j * 3 + 1] = 64; a.fio[j * 3 + 2] = 109; } ci.forEach((x) => { a.idx[i++] = x + v; });
  const r = geo(a); r.userData.cilio = cil0; return r;
}
export async function fazPelos(P) {
  const { M } = P, tx = await P.carrega('mechas.png', false); if (tx) tx.anisotropy = 8;
  /* camada base: pele escurecida pelo pelo curto, com a borda falhada */
  const base = mexe(new THREE.MeshStandardMaterial({ color: '#2c1d14', roughness: 1, envMapIntensity: .6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'pelobase', {
    topoV: 'attribute vec3 tinta; varying vec3 vT;', corpoV: 'vT=tinta*2.008; transformed+=normal*.0004;', topoF: `varying vec3 vT; ${RUIDOT}`,
    corF: `{ vec2 p=uL*vec2(50.,16.); float l=1.-smoothstep(.35,1.1,max(fwidth(p.x),fwidth(p.y))); float n=mix(.5,ru(p*vec2(3.2,1.3)+ru(p*.4)*3.),l), g=fb(uL*5.); float k=clamp(vT.x+(g-.47)*.5*(1.-vT.x)*step(.03,vT.x),0.,1.); diffuseColor.a=smoothstep(.0,1.,k*(.62+.75*n))*.93; }` });
  /* fios: brilho ao longo do fio (Kajiya-Kay) e luz que atravessa na contraluz */
  const fios = mexe(new THREE.MeshStandardMaterial({ map: tx, color: '#ffffff', roughness: 1, alphaTest: .5, side: THREE.DoubleSide, envMapIntensity: .9 }), 'pelofio', {
    uniforms: { t: M.t, escuro: { value: new THREE.Color('#2a1b11') }, claro: { value: new THREE.Color('#7d583b') }, prata: { value: new THREE.Color('#9c8e7d') } },
    topoV: 'uniform float t; attribute vec3 tinta,fio; varying vec3 vT,vF;',
    corpoV: `vT=tinta*2.008; transformed.xz+=vT.z*.0022*vec2(sin(t*1.9+position.y*30.+position.x*40.),sin(t*1.4+position.x*50.)); { vec3 f=fio;
#ifdef USE_SKINNING
 f=(skinMatrix*vec4(f,0.)).xyz;
#endif
 vF=normalMatrix*f; }`,
    topoF: 'uniform vec3 escuro,claro,prata; varying vec3 vT,vF; float cz,lod;',
    corF: `{ vec4 m=texture2D(map,uL); vec2 d=fwidth(uL)*1024.; lod=max(0.,log2(max(d.x,d.y))); cz=smoothstep(0.,.08,vT.y*.55-m.g)*step(.02,m.g)*(1.-.45*min(1.,lod*.5)); vec3 c=mix(escuro,claro,m.r*m.r*1.5); c=mix(c,prata*(.55+.7*m.r),cz); diffuseColor.rgb=c*vT.x; diffuseColor.a=min(1.,m.a*(1.+lod*.16)); }`,
    normalF: 'normal=normalize(vNormal);',
    luzF: `{ vec3 T=normalize(vF+normal*(texture2D(map,uL).r-.5)*.35), E=normalize(vViewPosition); vec3 L=directLight.direction, H=normalize(L+E); float a=dot(T,H), s=sqrt(max(0.,1.-a*a)), b=dot(normalize(T-normal*.12),H), s2=sqrt(max(0.,1.-b*b)), nl=clamp(dot(normal,L)*.7+.3,0.,1.);
 float cr=pow(max(0.,dot(-L,E)),4.)*pow(1.-abs(dot(normal,E)),1.5); outgoingLight+=directLight.color*vT.x*(nl*(pow(s,90.)*vec3(.046,.042,.038)+pow(s2,22.)*diffuseColor.rgb*.45)/(1.+lod*.5)+cr*mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.4)*.8); }` });
  P.peloBase = P.veste(geoBase(PELOS.base), base, 'pelobase'); P.peloBase.castShadow = false; P.peloBase.renderOrder = 1;
  P.pelos = P.veste(geoFios(PELOS), fios, 'pelos');
  // com suavização de borda (MSAA) ligada, os fios usam cobertura: ficam mais finos e macios
  P.anim.push(() => { const c = (M.amostras ?? 4) > 0; if (fios.alphaToCoverage !== c) { fios.alphaToCoverage = c; fios.needsUpdate = true; } });
}
