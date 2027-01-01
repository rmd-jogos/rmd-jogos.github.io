/* Corda viva: tubo curvo e liso com a mesma trança das cordas do barco (corda_n.jpg). Serve à corda das mãos e à que vai até a rede. */
import { THREE, V, mexe, RUIDOT } from './motor.js';
let mat = null;
function material() {
  if (mat) return mat; const tx = new THREE.TextureLoader().load('corda_n.jpg'); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
  return mat = mexe(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), 'cordaViva', { uniforms: { coN: { value: tx } },
    topoF: `uniform sampler2D coN; vec3 tN; ${RUIDOT}
vec3 poeR(vec3 N,vec2 uv,vec2 n,vec3 P){ vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),k=d==0.?0.:inversesqrt(d); return normalize(T*(n.x*k)+B*(n.y*k)+N*sqrt(max(1.-dot(n,n),.05))); }`,
    corF: 'tN=texture2D(coN,uL).xyz; diffuseColor.rgb=vec3(.32,.235,.138)*(.22+.95*tN.z)*(.7+.6*fb(uL*vec2(9.,5.)));', normalF: 'normal=poeR(normal,uL,(tN.xy*2.-1.)*.9,-vViewPosition);' });
}
/* n pontos de controle viram (n-1)*sub+1 anéis por curva de Catmull-Rom; a última coluna repete a primeira para a trança não emendar torta */
export function cordaViva(n, sub = 3, r = .0085, lados = 8) {
  const A = (n - 1) * sub + 1, C = lados + 1, po = new Float32Array(A * C * 3), no = new Float32Array(A * C * 3), uv = new Float32Array(A * C * 2), ix = [], co = [], se = []; for (let j = 0; j < C; j++) { co.push(Math.cos(j / lados * 2 * Math.PI)); se.push(Math.sin(j / lados * 2 * Math.PI)); }
  for (let i = 0; i < A - 1; i++) for (let j = 0; j < lados; j++) { const a = i * C + j; ix.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); }
  const g = new THREE.BufferGeometry(), at = (v, k) => { const b = new THREE.BufferAttribute(v, k); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('position', at(po, 3)); g.setAttribute('normal', at(no, 3)); g.setAttribute('uv', at(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, material()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; const c = Array.from({ length: A }, () => V()), t = V(), a = V(), b = V();
  // pts: lista de Vector3
  m.userData.atualiza = (pts) => {
    for (let i = 0; i < n - 1; i++) { const p0 = pts[i ? i - 1 : 0], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2 < n ? i + 2 : n - 1]; for (let s = 0; s < sub; s++) { const k = s / sub, k2 = k * k, k3 = k2 * k, w0 = (-k3 + 2 * k2 - k) / 2, w1 = (3 * k3 - 5 * k2 + 2) / 2, w2 = (-3 * k3 + 4 * k2 + k) / 2, w3 = (k3 - k2) / 2; c[i * sub + s].set(0, 0, 0).addScaledVector(p0, w0).addScaledVector(p1, w1).addScaledVector(p2, w2).addScaledVector(p3, w3); } } c[A - 1].copy(pts[n - 1]);
    let v = 0; a.set(.31, .2, .93); for (let i = 0; i < A; i++) {
      const p = c[i]; if (i) v += p.distanceTo(c[i - 1]); t.subVectors(c[Math.min(A - 1, i + 1)], c[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-10) t.set(0, 1, 0); t.normalize();
      a.addScaledVector(t, -a.dot(t)); if (a.lengthSq() < 1e-4) a.set(t.y, -t.x, t.z * .3 + .1).addScaledVector(t, -(t.z * (t.z * .3 + .1))); a.normalize(); b.crossVectors(t, a);   // o giro acompanha a curva: a trança não torce
      for (let j = 0; j < C; j++) { const q = (i * C + j) * 3, x = a.x * co[j] + b.x * se[j], y = a.y * co[j] + b.y * se[j], z = a.z * co[j] + b.z * se[j]; no[q] = x; no[q + 1] = y; no[q + 2] = z; po[q] = p.x + x * r; po[q + 1] = p.y + y * r; po[q + 2] = p.z + z * r; const h = (i * C + j) * 2; uv[h] = j / lados; uv[h + 1] = v / (r * 8); }
    } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
  }; return m;
}
