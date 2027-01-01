import { THREE, V, mexe, PI, lim, mix, M, embaixo, al, t, malha, fisico, padrao } from './comum.js';
import { fundoY } from './cenario.js';
import { LADO, MEIO, LADOL, MEIOL, SOMBRA } from './peixe_malha.js';
/* ---------- os peixes: tilápia-da-galileia. Malha e texturas prontas (gera_peixe.py), nado no vértice ---------- */
export const nadoU = { value: 1 }, susto = { p: V(), f: 0 };
const carrega = async (u, cor) => { const x = await new THREE.TextureLoader().loadAsync(new URL(u, import.meta.url).href); if (cor) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
const [cor, mapa] = await Promise.all([carrega('./peixe_cor.webp', 1), carrega('./peixe_mapa.jpg')]);
function abre(o) { const b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer; return { p: new Int16Array(b(o.p)), n: new Int8Array(b(o.n)), u: new Uint16Array(b(o.u)), f: new Uint8Array(b(o.f)), i: new Uint16Array(b(o.i)) }; }
/* junta lado + lado espelhado + meio; `extra` entra no fim do índice (só para a sombra) */
function monta(lado, meio, extra) {
  const P = [], N = [], U = [], F = [], I = []; let fim = 0;
  const poe = (g, e) => { const b = P.length / 3; for (let k = 0; k < g.p.length; k += 3) { P.push(g.p[k] / 32767, g.p[k + 1] / 32767, g.p[k + 2] / 32767 * e); N.push(g.n[k] / 127, g.n[k + 1] / 127, g.n[k + 2] / 127 * e); } for (const v of g.u) U.push(v / 65535); for (let k = 0; k < g.f.length; k += 2) F.push(g.f[k] / 50, g.f[k + 1] / 255); for (let k = 0; k < g.i.length; k += 3) e > 0 ? I.push(g.i[k] + b, g.i[k + 1] + b, g.i[k + 2] + b) : I.push(g.i[k] + b, g.i[k + 2] + b, g.i[k + 1] + b); };
  const L = abre(lado); poe(L, 1); poe(L, -1); poe(abre(meio), 1); fim = I.length; if (extra) { const s = abre(extra); poe(s, 1); poe(s, -1); }
  const g = new THREE.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); at('position', P, 3); at('normal', N, 3); at('uv', U, 2); at('parte', F, 2); g.setIndex(I); g.fim = fim; g.total = I.length; return g;
}
/* parte.x: 0 corpo, 1 nadadeira, 2 olho, 3 nadadeira do peito; parte.y: 0 na base, 1 na ponta solta */
const nada = (inst) => `{ ptV=parte; float f=${inst ? 'float(gl_InstanceID)*1.73' : '0.'}, w=${inst ? '5.4+fract(float(gl_InstanceID)*.37)*2.6' : '15.'}, fl=t*w+f;
 float k=clamp(.5-position.x,0.,1.1), fase=k*5.4-fl+parte.y*step(.5,parte.x)*.7, am=(.010-.022*k+.125*k*k)*nado, dam=(-.022+.25*k)*nado; float dz=sin(fase)*am, in_=-(cos(fase)*5.4*am+sin(fase)*dam);
 transformed.z+=dz; vec3 nn=normalize(vec3(objectNormal.x-objectNormal.z*in_,objectNormal.y,objectNormal.z+objectNormal.x*in_));
 if(parte.x>.5&&parte.x<1.5) transformed.z+=sin(position.x*31.+position.y*9.+fl*1.3)*.007*parte.y*parte.y;
 if(parte.x>2.5){ float a=(.5+.5*sin(fl*.8+sign(position.z)*.9))*parte.y; transformed.z+=sign(position.z)*a*.030; transformed.y+=sin(fl*.8-parte.y*1.6)*.014*parte.y; }
 ${inst ? 'nn=mat3(instanceMatrix)*nn;' : ''} vNormal=normalize(normalMatrix*nn); }`;
const matPeixe = (ch, inst) => mexe(inst ? padrao({ map: cor, roughness: .4, metalness: 0, side: THREE.DoubleSide }) : fisico({ map: cor, roughness: .4, metalness: 0, clearcoat: .8, clearcoatRoughness: .09, side: THREE.DoubleSide }), ch, {
  uniforms: { t, nado: nadoU, mapaP: { value: mapa }, solC: M.u.solCor, solD: M.u.solDir },
  topoV: 'attribute vec2 parte; varying vec2 ptV; uniform float t,nado;', corpoV: nada(inst),
  topoF: 'varying vec2 ptV; uniform sampler2D mapaP; uniform vec3 solC,solD; vec3 mp; float nadF,olF;',
  corF: 'mp=texture2D(mapaP,uL).rgb; nadF=(ptV.x>.5&&ptV.x<1.5)||ptV.x>2.5?1.:0.; olF=ptV.x>1.5&&ptV.x<2.5?1.:0.; if(nadF>.5&&mp.b<.5) discard;',
  rugF: 'roughnessFactor=olF>.5?.30:(nadF>.5?.42:mp.b);',
  // relevo pelo mapa + prata nos flancos + película de cor que muda com o ângulo
  normalF: `{ vec3 p0=dFdx(-vViewPosition),p1=dFdy(-vViewPosition); vec2 s0=dFdx(uL),s1=dFdy(uL); vec3 a=cross(p1,normal),b=cross(normal,p0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; vec2 m=(mp.xy*2.-1.)*(olF>.5?0.:${inst ? '.8' : '1.15'}); m*=step(.02,dot(mp.xy,vec2(1.)));
   if(dot(T,T)>0.&&dot(B,B)>0.) normal=normalize(normal+(normalize(T)*m.x+normalize(B)*m.y)*faceDirection*faceDirection); }
   { vec3 vd=normalize(vViewPosition); float nv=clamp(dot(normal,vd),0.,1.), lu=dot(diffuseColor.rgb,vec3(.3,.5,.2)); float prata=(1.-nadF)*(1.-olF)*smoothstep(.10,.50,lu);
   metalnessFactor=.42*prata; vec3 ir=.5+.5*cos(6.2832*(vec3(0.,.33,.62)+nv*1.35+uL.x*2.2)); diffuseColor.rgb*=mix(vec3(1.),.72+.56*ir,.34*prata); diffuseColor.rgb*=1.+.06*prata; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*diffuseColor.rgb*1.15,.75*(1.-nadF)*(1.-olF)); }`,
  // (verniz menor nas nadadeiras e na fenda da boca)
  // luz do sol que atravessa a nadadeira
  luzF: `outgoingLight=min(outgoingLight*(ptV.x>2.5?.72:1.),vec3(1.9)); if(nadF>.5){ vec3 ls=normalize((viewMatrix*vec4(solD,0.)).xyz); float at=max(dot(-normal,ls),0.)*.75+.25*max(dot(normalize(-vViewPosition),ls),0.); float g=dot(diffuseColor.rgb,vec3(.33)); vec3 fino=mix(vec3(g),diffuseColor.rgb,.8)*(.45+2.2*g); outgoingLight=outgoingLight*.85+fino*solC*at*(ptV.x>2.5?.38:${inst ? '.5' : '1.1'})*smoothstep(.0,.75,ptV.y); }
   ${inst ? '' : 'if(olF>.5){ vec3 r=reflect(normalize(-vViewPosition),normalize(vNormal)); vec3 h=(viewMatrix*vec4(normalize(solD+vec3(0.,.9,1.9)),0.)).xyz; outgoingLight+=vec3(1.1)*smoothstep(.93,.975,dot(r,h)); }'}` });
/* verniz de água: sai da fenda da boca e diminui nas nadadeiras */
const verniz = (m) => { const a = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { a(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat*=nadF>.5?.35:(olF>.5?1.:1.-smoothstep(.55,.85,mp.b));'); }; return m; };
/* cardume: cada peixe olha os vizinhos */
/* na partida o cardume fica na frente do barco; junto=1 quando chega o cardume do fim */
export const lugar = { jogo: false, junto: 0, largo: false };
export const N = 46, px = []; const gC = monta(LADOL, MEIOL, SOMBRA);
export const cardume = new THREE.InstancedMesh(gC, M.causticas(matPeixe('peixeI4', true)), N); const ob = new THREE.Object3D(); cardume.frustumCulled = false; cardume.castShadow = true; gC.setDrawRange(0, gC.fim);
cardume.onBeforeShadow = () => gC.setDrawRange(gC.fim, gC.total - gC.fim); cardume.onAfterShadow = () => gC.setDrawRange(0, gC.fim); embaixo.add(cardume);   // sombra com malha bem simples
for (let i = 0; i < N; i++) { px.push({ p: V(al(-6, 6), al(-1, -.45), al(-7, 4)), v: V(al(-1, 1), 0, al(-1, 1)), e: al(.5, .95), preso: 0 }); if (i % 23 === 5) { px[i].t = 'ouro'; px[i].e = 1.15; cardume.setColorAt(i, new THREE.Color(3.4, 1.75, .28)); continue; } const k = al(.78, 1.08); cardume.setColorAt(i, new THREE.Color(k * al(.95, 1.06), k, k * al(.88, 1.02))); }
const alvoC = V(), vt = V(), f = V(), ce = V(), di = V();
export function moveCardume(dt) {
  const T = t.value; if (lugar.jogo) alvoC.set(.9 + Math.sin(T * .23) * mix(lugar.largo ? 3 : 1.5, 1, lugar.junto), -.55, 3.3 + Math.cos(T * .31) * .9); else alvoC.set(Math.sin(T * .17) * 4.2, -.62, -1.5 + Math.cos(T * .23) * 3.8);
  for (let i = 0; i < N; i++) { const a = px[i]; if (a.preso) continue; f.set(0, 0, 0); ce.set(0, 0, 0); di.set(0, 0, 0); let n = 0;
    for (let j = 0; j < N; j++) { const b = px[j]; if (i === j || b.preso) continue; const d = a.p.distanceTo(b.p); if (d < 2.2) { n++; ce.add(b.p); di.add(b.v); if (d < (lugar.jogo && !lugar.junto ? .95 : .65)) f.addScaledVector(vt.copy(a.p).sub(b.p), (lugar.jogo && !lugar.junto ? .5 : .228) / (d * d + .05)); } }
    if (n) { f.addScaledVector(ce.divideScalar(n).sub(a.p), .55); f.addScaledVector(di.divideScalar(n).sub(a.v), .8); } f.addScaledVector(vt.copy(alvoC).sub(a.p), lugar.jogo ? .34 + lugar.junto * .4 : .16);
    const r = Math.hypot(a.p.x, a.p.z * 1.9); if (r < 2.9) f.addScaledVector(vt.set(a.p.x, 0, a.p.z * 1.9).normalize(), 2.2);
    if (susto.f > 0) { vt.copy(a.p).sub(susto.p); const d = vt.length(); if (d < 4) f.addScaledVector(vt.normalize(), susto.f * 9 / (d + .4)); }
    f.y = (-.62 - a.p.y + Math.sin(T * .6 + i) * .25) * 1.4; a.v.addScaledVector(f, dt); const s = a.v.length(), mx = .95 + susto.f * 2.4; if (s > mx) a.v.multiplyScalar(mx / s); if (s < .4) a.v.multiplyScalar(.4 / (s + .01)); a.v.y *= .96; a.p.addScaledVector(a.v, dt); a.p.y = Math.max(a.p.y, fundoY(a.p.x, a.p.z) + .2); a.cru = Math.max(a.cru ?? -9, a.p.y + .30 * a.e); a.p.y = Math.min(a.p.y, -.30 * a.e - .10); }
  for (let i = 0; i < N; i++) { const a = px[i], gi = Math.atan2(-a.v.z, a.v.x); let dg = gi - (a.g ?? gi); dg = Math.atan2(Math.sin(dg), Math.cos(dg)); a.inc = (a.inc || 0) + (lim(dg / Math.max(dt, .004) * .16, -.5, .5) - (a.inc || 0)) * Math.min(1, dt * 5); a.g = gi;   // inclina o corpo nas curvas
    ob.position.copy(a.p); ob.scale.setScalar(a.preso === 2 ? .0001 : a.e); ob.rotation.set(-a.inc, gi, lim(a.v.y, -.5, .5), 'YXZ'); ob.updateMatrix(); cardume.setMatrixAt(i, ob.matrix); }
  cardume.instanceMatrix.needsUpdate = true; susto.f = Math.max(0, susto.f - dt * .7);
}
/* peixe do salto */
export const heroi = malha(monta(LADO, MEIO), verniz(matPeixe('peixeH4', false))); heroi.scale.setScalar(.95); heroi.visible = false;
