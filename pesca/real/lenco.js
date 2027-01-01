/* Lenço de cabeça: pano de linho cru preso por um cordão. A forma vem de uma simulação de pano (lencodados.js);
   aqui a parte solta balança: 36 pontos com mola e vento, presos entre a cabeça e os ombros, viram ossos da malha. */
import { THREE, V, mexe } from './motor.js';
import { LENCO as L } from './lencodados.js';
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const geo = (d) => {
  const g = new THREE.BufferGeometry(), q = dec(d.pos, Uint16Array), p = new Float32Array(q.length), n3 = dec(d.nor, Int8Array);
  for (let i = 0; i < q.length; i++) p[i] = q[i] / 65535 * L.esc + L.min[i % 3];
  const n4 = new Int8Array(q.length / 3 * 4); for (let i = 0; i < q.length; i++) n4[(i / 3 | 0) * 4 + i % 3] = n3[i];   // 4 bytes por vértice: o celular prefere
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n4, 4, true)); g.setIndex(new THREE.BufferAttribute(dec(d.idx, Uint16Array), 1)); return g;
};
/* O cabelo que passaria do pano é achatado para baixo dele. */
function guardaCabelo(P) {
  const { c, r } = L.cab, lim = (e, a) => r[Math.max(0, Math.min(19, e)) * 48 + (a + 48) % 48];
  P.base.traverse((m) => {
    if (!m.isMesh || !/cabelo/i.test(m.name)) return; const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - c[0], y = p.getY(i) - c[1], z = p.getZ(i) - c[2], d = Math.hypot(x, y, z) || 1, a = (Math.atan2(x, z) + Math.PI) / Math.PI * 24, e = (Math.asin(y / d) + .5) / 2.07 * 19;
      const a0 = Math.floor(a), e0 = Math.round(e); if (e < -.3) continue; const u = lim(e0, a0), v = lim(e0, a0 + 1); if (!u || !v) continue;
      const R = u + (v - u) * (a - a0); if (d > R) p.setXYZ(i, c[0] + x * R / d, c[1] + y * R / d, c[2] + z * R / d);
    } p.needsUpdate = true;
  });
}
export async function fazLenco(P) {
  const { M, base, osso } = P, [cor, trama, corda] = await Promise.all([P.carrega('lencocor.jpg'), P.carrega('lencotrama.jpg', false), P.carrega('lencocorda.png', false)]);
  for (const t of [trama, corda]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } trama.repeat.set(20, 14.6); guardaCabelo(P);

  /* ---------- pano ---------- */
  const g = geo(L); g.setAttribute('uv', new THREE.BufferAttribute(dec(L.uv, Uint16Array), 2, true)); g.setAttribute('ao2', new THREE.BufferAttribute(dec(L.ao, Uint8Array), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(L.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(L.sw, Uint8Array), 4, true));
  const linho = mexe(new THREE.MeshStandardMaterial({ map: cor, normalMap: trama, normalScale: new THREE.Vector2(1, 1), roughness: .95, side: THREE.DoubleSide }), 'lenco', {
    uniforms: { solDir: M.u.solDir, solCor: M.u.solCor }, topoV: 'attribute vec2 ao2; varying vec2 vAo;', corpoV: 'vAo=ao2;', topoF: 'varying vec2 vAo; uniform vec3 solDir,solCor; float aoL,atL;',
    // sombra pronta das dobras, um pouco quente como luz que atravessa o linho; e o vão escuro entre os fios
    corF: 'aoL=gl_FrontFacing?vAo.x:vAo.y; atL=gl_FrontFacing?vAo.y:vAo.x; { float cav=texture2D(normalMap,vNormalMapUv).b; diffuseColor.rgb*=mix(vec3(.30,.245,.20),vec3(1.),smoothstep(0.,.85,aoL))*mix(.62,1.10,smoothstep(.88,1.,cav)); }',
    // contraluz: o sol passa pelo pano solto
    luzF: '{ vec3 sl=normalize((viewMatrix*vec4(solDir,0.)).xyz); outgoingLight+=diffuseColor.rgb*vec3(1.,.82,.58)*solCor*max(0.,-dot(normal,sl))*(.05+.9*atL)*.55; }' });
  const pano = new THREE.SkinnedMesh(g, linho); pano.name = 'lenco'; pano.frustumCulled = false; pano.castShadow = pano.receiveShadow = true;

  /* ---------- pontos soltos ---------- */
  const nomes = ['neck02', 'spine01', 'clavicle.L', 'clavicle.R', 'upperarm01.L', 'upperarm01.R'], h = Object.fromEntries(P.ossos.map((o) => [o.n, V(...o.h)]));
  // a simulação foi feita com os braços baixos: a referência dos braços é essa pose
  const ref = nomes.map((n) => { const m = new THREE.Matrix4(); if (n.startsWith('upperarm')) m.makeRotationZ(n.endsWith('L') ? -.72 : .72); m.setPosition(h[n]); return m.invert(); });
  const refCab = new THREE.Matrix4().makeTranslation(-h.head.x, -h.head.y, -h.head.z), rig = [.15, .62, 1, 1], mola = [260, 130, 75, 50], folga = [.012, .03, .05, .07];
  const pts = L.pontos.map((o) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrix.makeTranslation(...o.p); base.add(b); return { b, r: V(...o.p), n: V(...o.n), w: o.w, l: o.l, f: (o.p[0] * 9 + o.p[1] * 5), x: V(), v: V(), a: V(), alvo: V(), nn: V(), q: new THREE.Quaternion() }; });
  const esq = new THREE.Skeleton([osso.head, ...pts.map((p) => p.b)], [refCab, ...pts.map((p) => new THREE.Matrix4().makeTranslation(-p.r.x, -p.r.y, -p.r.z))]); pano.bind(esq, new THREE.Matrix4()); base.add(pano);

  /* ---------- cordão ---------- */
  const gc = geo(L.cord); gc.setAttribute('uv', new THREE.BufferAttribute(dec(L.cord.uv, Float32Array), 2)); gc.setAttribute('skinIndex', new THREE.BufferAttribute(dec(L.cord.si, Uint8Array), 4)); gc.setAttribute('skinWeight', new THREE.BufferAttribute(dec(L.cord.sw, Uint8Array), 4, true));
  const la = mexe(new THREE.MeshStandardMaterial({ color: '#5a3c28', normalMap: corda, normalScale: new THREE.Vector2(1, 1), roughness: .9 }), 'lencocorda', { corF: '{ float c=texture2D(normalMap,vNormalMapUv).b; diffuseColor.rgb*=mix(.28,1.25,smoothstep(.45,1.,c)); }',
    luzF: '{ float e=abs(sin(uL.y*6.2832)); outgoingLight*=mix(.22,1.,smoothstep(.1,.8,e)); }' });   // vão entre as duas voltas: escuro
  const cordao = new THREE.SkinnedMesh(gc, la); cordao.name = 'cordao'; cordao.frustumCulled = false; cordao.castShadow = false; cordao.receiveShadow = true; cordao.bind(esq, new THREE.Matrix4()); base.add(cordao); P.lenco = pano; P.cordao = cordao;

  /* ---------- movimento (36 pontos, conta leve) ---------- */
  const rel = nomes.map(() => new THREE.Matrix4()), relC = new THREE.Matrix4(), inv = new THREE.Matrix4(), t1 = V(), t2 = V(), s1 = V(1, 1, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qb = new THREE.Quaternion(), qn = nomes.map(() => new THREE.Quaternion()), ar = V(), um = V(1, 1, 1); let novo = true;
  P.anim.push((dt) => {
    dt = Math.min(dt, .033); if (dt <= 0) return;
    osso.head.updateWorldMatrix(true, false); relC.multiplyMatrices(osso.head.matrixWorld, refCab); q1.setFromRotationMatrix(relC);
    nomes.forEach((n, i) => { osso[n].updateWorldMatrix(true, false); rel[i].multiplyMatrices(osso[n].matrixWorld, ref[i]); qn[i].setFromRotationMatrix(rel[i]); });
    inv.copy(base.matrixWorld).invert(); qb.setFromRotationMatrix(inv); const T = M.t.value, ve = M.vento.value;
    for (const p of pts) {
      // alvo: entre onde a cabeça leva e onde o ombro segura
      t2.set(0, 0, 0); let m = 1, somaQ = 0; for (let i = 0; i < 6; i++) { const w = p.w[i]; if (w < .01) continue; t1.copy(p.r).applyMatrix4(rel[i]); t2.addScaledVector(t1, w); somaQ += w; if (somaQ === w) q2.copy(qn[i]); else q2.slerp(qn[i], w / somaQ); }
      t2.divideScalar(somaQ); const k = rig[p.l]; p.alvo.copy(p.r).applyMatrix4(relC).lerp(t2, k); p.q.copy(q1).slerp(q2, k); p.nn.copy(p.n).applyQuaternion(p.q);
      if (novo || p.x.distanceToSquared(p.alvo) > .25) { p.x.copy(p.alvo); p.v.set(0, 0, 0); p.a.copy(p.alvo); }
      // mola + freio (em relação ao alvo) + rajadas que correm pelo pano
      const km = mola[p.l], f = ve * (p.l + .6) * .9, raj = .55 + .45 * Math.sin(T * .9 + Math.sin(T * .37) * 2); ar.set(.75 + .5 * Math.sin(T * 2.3 + p.f), .25 * Math.sin(T * 4.1 - p.r.y * 14 + p.f), .55 + .6 * Math.sin(T * 3.1 - p.r.y * 11 + p.f * 1.7)).multiplyScalar(f * raj);
      const c = 1.0 * Math.sqrt(km); p.v.addScaledVector(t1.copy(p.alvo).sub(p.x), km * dt).add(ar.multiplyScalar(dt)); t1.copy(p.alvo).sub(p.a).divideScalar(dt); p.v.lerp(t1, 1 - Math.exp(-c * dt)); p.a.copy(p.alvo); p.x.addScaledVector(p.v, dt);
      // limite do balanço, e nunca para dentro do corpo
      t1.copy(p.x).sub(p.alvo); const d = t1.length(), F = folga[p.l]; if (d > F) t1.multiplyScalar(F / d); const e = t1.dot(p.nn); if (e < -.002) { t1.addScaledVector(p.nn, -.002 - e); const vn = p.v.dot(p.nn); if (vn < 0) p.v.addScaledVector(p.nn, -vn); } p.x.copy(p.alvo).add(t1);
      // volta para o espaço do corpo: assim o pano não treme com o barco
      p.b.matrix.compose(t1.copy(p.x).applyMatrix4(inv), q2.copy(qb).multiply(p.q), um); p.b.matrixWorldNeedsUpdate = true;
    } novo = false;
  });
}
