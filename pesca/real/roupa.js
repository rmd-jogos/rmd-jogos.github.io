/* Roupa: túnica de linho cru com caimento simulado (duas formas: braços baixos e erguidos), cinto de pano com nó.
   Dados em tunica.js; texturas: tunica_relevo.jpg (dobras e costuras), tunica_dados.jpg (sombra, sujeira, listras), trama.jpg (fios). */
import { THREE, V, mexe, TEXR, RUIDOT } from './motor.js';
import { TUNICA } from './tunica.js';
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function geo(p) {
  const g = new THREE.BufferGeometry(), at = (n, v, k, norma = false) => g.setAttribute(n, new THREE.BufferAttribute(v, k, norma)), metro = (s) => Float32Array.from(dec(s, Int16Array), (v) => v * TUNICA.esc / 32767);
  // normais em 4 bytes (alinhado para a placa de vídeo)
  const nor = (s) => { const a = dec(s, Int8Array), o = new Int8Array(a.length / 3 * 4); for (let i = 0; i < a.length / 3; i++) o.set(a.subarray(i * 3, i * 3 + 3), i * 4); return o; };
  const inter = (s) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor(s), 4), 3, 0, true);
  at('position', metro(p.pos), 3); g.setAttribute('normal', inter(p.nor)); if (p.pos2) { at('pos2', metro(p.pos2), 3); g.setAttribute('nor2', inter(p.nor2)); }
  at('uv', dec(p.uv, Uint16Array), 2, true); at('skinIndex', dec(p.si, Uint8Array), 4); at('skinWeight', dec(p.sw, Uint8Array), 4, true); at('ven', Float32Array.from(dec(p.ven, Uint8Array), (v) => v / 255), 1); if (p.ao2) at('ao2', Float32Array.from(dec(p.ao2, Uint8Array), (v) => v / 255), 1); g.setIndex(new THREE.BufferAttribute(dec(p.idx, Uint16Array), 1)); return g;
}
/* Esconde a pele que fica sob o pano e encolhe um pouco a que fica perto das bordas: nada fura a roupa. */
function escondePele(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index, s = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }; if (!ix) return;
  const some = new Uint8Array(p.count); for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), y = p.getY(i), gola = Math.hypot(x / .112, (y - 1.5) / .17); some[i] = y > .395 && y < (x > .112 ? 1.495 : 1.475) && x < .30 && gola > 1 ? 1 : 0;
    const k = y < 1.49 && y > .6 && x < .42 ? Math.min(s(.70, .95, Math.hypot(x / .112, (y - 1.5) / .15)), s(.42, .37, x)) * .011 : y <= .6 ? s(.31, .39, y) * .016 : 0; if (k) p.setXYZ(i, p.getX(i) - n.getX(i) * k, y - n.getY(i) * k, p.getZ(i) - n.getZ(i) * k); }
  const o = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(some[a] && some[b] && some[c])) o.push(a, b, c); } g.setIndex(o); p.needsUpdate = true;
}
export async function fazRoupa(P) {
  const [relevo, dados, trama] = await Promise.all([P.carrega('tunica_relevo.jpg', false), P.carrega('tunica_dados.jpg', false), P.carrega('trama.jpg', false)]); trama.wrapS = trama.wrapT = THREE.RepeatWrapping;
  const M = P.M, u = { t: M.t, vento: M.vento, braco: { value: new THREE.Vector2() }, giro: { value: 0 }, trama: { value: trama }, dados: { value: dados }, sd: M.u.solDir, sc: M.u.solCor, listra: { value: new THREE.Color('#54301f') }, barro: { value: new THREE.Color('#5b4630') } };
  // mistura as duas formas do caimento conforme cada braço sobe; vento e inércia crescem até a barra
  const topo = 'attribute vec3 pos2,nor2; attribute float ven; uniform float t,vento,giro; uniform vec2 braco;\nfloat kBr(){ return mix(braco.y,braco.x,smoothstep(-.09,.09,position.x)); }\n';
  const topoC = 'attribute float ven; uniform float t,vento,giro;\n';
  const vento = (amp) => `{ float fa=atan(position.x,position.z)*3., f1=sin(t*1.7+fa+position.y*3.), f2=sin(t*3.1-fa*1.7+position.y*6.+1.3), f3=sin(t*.63+1.); float q=ven*vento*${amp}; transformed+=objectNormal*q*(.008+f1*.011+f2*.005); transformed.xz+=vec2(.007,.004)*q*(f3+f1*.4); float g=giro*ven, cg=cos(g), sg=sin(g); transformed.xz=mat2(cg,-sg,sg,cg)*transformed.xz; transformed.y+=abs(giro)*ven*.03; }\n`;
  const forma = (mat, duas, amp) => { const antes = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { antes?.(s, r); Object.assign(s.uniforms, { t: u.t, vento: u.vento, giro: u.giro, braco: u.braco }); let v = s.vertexShader; if (mat.isMeshDepthMaterial) v = v.replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', 'vec3 objectNormal=vec3(normal);\n#include <begin_vertex>');
    if (duas) v = v.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=normalize(mix(normal,nor2,kBr()));').replace('vec3 objectNormal=vec3(normal);', 'vec3 objectNormal=normalize(mix(normal,nor2,kBr()));').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed=mix(position,pos2,kBr());\n' + vento(amp)); else v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vento(amp));
    s.vertexShader = (duas ? topo : topoC) + v; }; return mat; };
  const sombra = (duas, amp) => { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); forma(m, duas, amp); m.customProgramCacheKey = () => 'sombraRoupa' + duas; return m; };
  const comum = `uniform sampler2D trama; uniform vec3 sd,sc,listra,barro; varying float vV; ${RUIDOT}`;
  // ---- túnica
  const mt = mexe(new THREE.MeshStandardMaterial({ color: '#c6a87c', roughness: .93, side: THREE.DoubleSide, normalMap: relevo, normalScale: new THREE.Vector2(1.35, 1.35) }), 'tunica', { uniforms: u, topoV: 'attribute float ao2; varying float vV; varying vec2 vA;\n', corpoV: 'vV=ven; vA=vec2(kBr(),ao2);\n', topoF: comum + '\nuniform sampler2D dados; varying vec2 vA; vec3 dR,fR; float umR;',
    corF: `dR=texture2D(dados,uL).rgb; dR.r=mix(dR.r,vA.y,vA.x); vec2 mR=uL*vec2(2.46,1.23); fR=texture2D(trama,mR/.075).rgb; float fl=texture2D(trama,mR/vec2(.10,1.9)).b+texture2D(trama,mR/vec2(1.9,.10)).b-1.10; umR=dR.g;
 diffuseColor.rgb*=(1.+.75*(fR.b-.651))*(1.+.62*(fl-.202))*(.86+.30*fb(mR*7.)); diffuseColor.rgb=mix(diffuseColor.rgb,listra*(.75+.6*fR.b),dR.b*.80); diffuseColor.rgb=mix(diffuseColor.rgb,barro*diffuseColor.rgb*3.2,umR*.75); diffuseColor.rgb*=mix(.30,1.06,smoothstep(.08,.97,dR.r)); if(!gl_FrontFacing) diffuseColor.rgb*=.62;`,
    rugF: 'roughnessFactor=mix(.95,.58,smoothstep(.55,.95,umR))-.05*(fR.b-.5);', normalF: 'normal=normalize(normal+(tbn[0]*(fR.r*2.-1.)+tbn[1]*(fR.g*2.-1.))*1.05);',
    luzF: `{ outgoingLight-=reflectedLight.indirectDiffuse*(1.-dR.r)*.8; vec3 Lv=normalize((viewMatrix*vec4(sd,0.)).xyz), Vv=normalize(vViewPosition); float nv=clamp(dot(normal,Vv),0.,1.); float fz=pow(1.-nv,3.); outgoingLight+=diffuseColor.rgb*reflectedLight.indirectDiffuse*fz*.5/max(diffuseColor.rgb,vec3(.05))*.6; outgoingLight+=diffuseColor.rgb*vec3(1.,.80,.55)*sc*(max(-dot(normal,Lv),0.)*.09*vV*dR.r+fz*pow(max(dot(-Vv,Lv),0.),4.)*.35); }` });
  forma(mt, true, '1.'); P.tunica = P.veste(geo(TUNICA.tunica), mt, 'tunica'); P.tunica.customDepthMaterial = sombra(true, '1.');
  // ---- cinto de lã tingida
  const mc = mexe(new THREE.MeshStandardMaterial({ color: '#5a3526', roughness: .9, side: THREE.DoubleSide }), 'cinto', { uniforms: u, topoV: 'varying float vV;\n', corpoV: 'vV=ven;\n', topoF: comum + `\nvec3 fC; vec3 poeR(vec3 N,vec2 uv,vec2 n,vec3 P,float lado){ vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),k=d==0.?0.:inversesqrt(d)*lado; return normalize(T*(n.x*k)+B*(n.y*k)+N*sqrt(max(1.-dot(n,n),.05))); }`,
    corF: 'if(pL.y<.93){ float fd=(pL.x<.037?.252:.314)-uL.x, c=uL.y/.0058, a=fwidth(c); if(fd<.032&&abs(fract(c)-.5)>mix(.34,.5,clamp(a*1.6,0.,1.))) discard; if(fd<.012*hs(vec2(floor(c),3.))) discard; } fC=texture2D(trama,uL/vec2(.085,.085)).rgb; float li=abs(uL.y-.021); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.245,.145),smoothstep(.0095,.0105,li)*smoothstep(.0140,.0130,li)*.85); diffuseColor.rgb*=max(.25,1.+1.5*(fC.b-.651))*(.72+.56*fb(uL*vec2(60.,190.)))*(1.-.35*smoothstep(.017,.023,li));',
    normalF: 'normal=poeR(normal,uL,(fC.rg*2.-1.)*.9,-vViewPosition,faceDirection);' });
  forma(mc, false, '.9'); P.cinto = P.veste(geo(TUNICA.cinto), mc, 'cinto'); P.cinto.customDepthMaterial = sombra(false, '.9');
  escondePele(P.pele.geometry);
  // ---- quanto cada braço subiu e quanto a saia atrasa no giro do corpo
  const q = new THREE.Quaternion(), d = V(), br = [['L', 'x'], ['R', 'y']].map(([l, e]) => { const o = (n) => P.ossos.find((b) => b.n === n).h, a = o('upperarm01.' + l), b = o('lowerarm01.' + l); return { e, dir: V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), c: ['clavicle.', 'shoulder01.', 'upperarm01.', 'upperarm02.'].map((n) => P.osso[n + l]) }; });
  let yA = P.grupo.rotation.y, vel = 0, ang = 0;
  P.anim.push((dt) => {
    for (const b of br) { q.identity(); for (const o of b.c) q.multiply(o.quaternion); d.copy(b.dir).applyQuaternion(q); const k = Math.max(0, Math.min(1, (d.y + .90) / .95)); u.braco.value[b.e] = k * k * (3 - 2 * k); }
    const y = P.grupo.rotation.y; let w = y - yA; yA = y; w = Math.atan2(Math.sin(w), Math.cos(w)); const h = Math.min(dt, .04); if (h > 0) { vel += (-ang * 60 - vel * 7) * h; ang = Math.max(-.16, Math.min(.16, ang + vel * h - w * .4)); u.giro.value = ang; }
  });
}
