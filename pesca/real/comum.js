/* O que todos os arquivos da cena usam: motor, ajudantes e materiais básicos. */
import { THREE, Motor, V, loft, tubo, semente, ruido, fbm, mexe, alturaOnda, RUIDOT, RELEVO, junta } from './motor.js';
const $ = (s) => document.querySelector(s), PI = Math.PI, lim = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, TESTE = location.hash.startsWith('#teste');
let M; try { M = new Motor($('#mundo')); } catch (e) { $('#erro').hidden = false; throw e; }
const longe = M.longe = new THREE.Group(); M.cena.add(longe); longe.visible = false;
const { cena, cam, embaixo } = M, sor = semente(7), al = (a, b) => a + sor() * (b - a), t = M.t;
const malha = (g, m, x = 0, y = 0, z = 0, pai = cena) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pai.add(o); return o; };
const fisico = (o) => new THREE.MeshPhysicalMaterial(o), padrao = (o) => new THREE.MeshStandardMaterial(o);

/* ---------- materiais físicos ---------- */
const veio = `${RUIDOT}${RELEVO}`;
const madeira = (cor, cor2, tabuas = 7, ch = 'mad') => mexe(padrao({ color: cor, roughness: .8 }), ch + tabuas, { uniforms: { c2: { value: new THREE.Color(cor2) }, nt: { value: tabuas } }, topoF: `uniform vec3 c2; uniform float nt; float hM; ${veio}`,
  corF: `{ vec2 p=vec2(uL.x*nt,uL.y*5.); float tb=floor(p.x), fx=fract(p.x); float v=fb(vec2(p.x*7.+tb*9.,uL.y*3.+tb)); float f=fb(vec2(p.x*34.,uL.y*9.+tb*3.)); float fre=smoothstep(.0,.06,fx)*smoothstep(1.,.94,fx); diffuseColor.rgb=mix(diffuseColor.rgb,c2,v*.9)*(.62+.6*f)*mix(.30,1.,fre)*(.82+.3*hs(vec2(tb,3.))); hM=fre*.016+f*.006; }`,
  rugF: 'roughnessFactor=clamp(roughnessFactor+.25-hM*14.,.35,1.);', normalF: 'normal=relevo(normal,-vViewPosition,hM,1.);' });
const ventoP = { t, vento: M.vento };
const pano = (cor, o = {}) => mexe(padrao({ color: cor, roughness: .95, side: THREE.DoubleSide, ...o.m }), 'pano' + (o.ch || ''), { uniforms: { ...ventoP, amp: { value: o.amp || 0 }, lista: { value: new THREE.Color(o.lista || cor) }, nl: { value: o.nl || 0 }, rel: { value: o.rel ?? .012 } }, topoV: 'uniform float t,vento,amp;', corpoV: o.v || '',
  topoF: `uniform vec3 lista; uniform float nl,rel; ${veio}`, corF: `{ vec2 p=uL*vec2(210.,150.); float tr=sin(p.x*3.14)*sin(p.y*3.14)*(1.-smoothstep(.2,.7,fwidth(p.x)+fwidth(p.y))); if(nl>0.) diffuseColor.rgb=mix(diffuseColor.rgb,lista,smoothstep(.55,.62,abs(fract(uL.x*nl)*2.-1.))*.85); diffuseColor.rgb*=.84+.1*tr+.22*fb(uL*9.); }`,
  normalF: 'normal=relevo(normal,-vViewPosition,fb(uL*vec2(26.,9.))*rel,1.);', luzF: o.luz ? 'outgoingLight+=diffuseColor.rgb*trans;' : '' });
export { THREE, Motor, V, loft, tubo, semente, ruido, fbm, mexe, alturaOnda, RUIDOT, RELEVO, junta, $, PI, lim, mix, suave, calmo, TESTE, M, longe, cena, cam, embaixo, sor, al, t, malha, fisico, padrao, veio, madeira, ventoP, pano };
