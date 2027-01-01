/* Olhos: um globo só por olho, com a córnea saliente. A íris fica ATRÁS da córnea: o raio da câmera é desviado (refração) até o plano dela.
   A sombra e a umidade das pálpebras são calculadas pela borda delas (expressao.js), que acompanha a piscada. */
import { THREE, mexe } from './motor.js';
import { CENTRO, BORDA, Rosto, daExpressao } from './expressao.js';
const RG = 15.2, SALTO = 1.3, TC = .47;   // mm: raio do globo, saliência da córnea, abertura da córnea (rad)
function globos(P) {
  const A = 22, B = 28, pos = [], lo = [], nor = [], uv = [], si = [], sw = [], idx = [], raio = (t) => RG + SALTO * Math.max(0, 1 - (t / TC) ** 2) ** 1.5;
  for (const s of [1, -1]) { const o0 = pos.length / 3, osso = P.ossos.findIndex((o) => o.n === (s > 0 ? 'eye.L' : 'eye.R')); for (let i = 0; i <= A; i++) { const k = i / A, t = 1.75 * (k < .5 ? k * .66 : .33 + (k - .5) * 1.34), r = raio(t), h = 1e-3, dr = (raio(t + h) - raio(Math.max(0, t - h))) / (2 * h); for (let j = 0; j <= B; j++) { const a = j / B * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), st = Math.sin(t), ct = Math.cos(t), x = r * st * c, y = r * st * d, z = r * ct; let nr = r * st - dr * ct, nz = r * ct + dr * st; const l = Math.hypot(nr, nz); nr /= l; nz /= l;
    lo.push(x, y, z); pos.push((x / 1e3 + CENTRO[0]) * s, y / 1e3 + CENTRO[1], z / 1e3 + CENTRO[2]); nor.push(nr * c * s, nr * d, nz); uv.push(s, 0); si.push(osso, 0, 0, 0); sw.push(1, 0, 0, 0); if (i < A && j < B) { const p = o0 + i * (B + 1) + j, q = p + B + 1; s > 0 ? idx.push(p, q, p + 1, p + 1, q, q + 1) : idx.push(p, p + 1, q, p + 1, q + 1, q); } } } }
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('lo', lo, 3); f('skinWeight', sw, 4); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setIndex(idx); return g;
}
const v4 = (c) => new THREE.Vector4(c[0], c[1], c[2], c[3]), U = (v) => ({ value: v });
export async function fazOlhos(P) {
  const tx = await P.carrega('olho.jpg'), u = P.uOlho = { iris: U(tx), fenda: U(new THREE.Vector2()), cU: U(v4(BORDA.cima)), cL: U(v4(BORDA.baixo)), cK: U(new THREE.Vector2(BORDA.cima[4], BORDA.baixo[4])) };
  const mat = mexe(new THREE.MeshStandardMaterial({ roughness: .2, metalness: 0 }), 'olho2', { uniforms: u,
    topoV: 'attribute vec3 lo; varying vec3 pO,hL,eX,eY,eZ;',
    corpoV: `pO=lo; { mat4 b=bindMatrixInverse*boneMatX*bindMatrix; mat3 mh=mat3(bindMatrixInverse*getBoneMatrix(11.)*bindMatrix); mat3 m=mat3(b); hL=transpose(mh)*(m*vec3(lo.x*uv.x,lo.yz)); hL.x*=uv.x; eX=normalize(normalMatrix*(m*vec3(uv.x,0.,0.))); eY=normalize(normalMatrix*(m*vec3(0.,1.,0.))); eZ=normalize(normalMatrix*(m*vec3(0.,0.,1.))); }`.replace('11.', P.ossos.findIndex((o) => o.n === 'head') + '.'),
    topoF: `varying vec3 pO,hL,eX,eY,eZ; uniform sampler2D iris; uniform vec2 fenda,cK; uniform vec4 cU,cL; float yU,yL,som,somE,tam,molha,crn;
      float pl(vec4 c,float k,float s){ return (((c.x*s+c.y)*s+c.z)*s+c.w)*s+k; }`,
    corF: `{ vec3 vv=normalize(vViewPosition), n0=normalize(vNormal), vE=vec3(dot(vv,eX),dot(vv,eY),dot(vv,eZ)), nE=normalize(vec3(dot(n0,eX),dot(n0,eY),dot(n0,eZ)));
      float rr=length(pO.xy); tam=length(fwidth(pO.xy)); if(pO.z<0.) rr=20.;
      // íris atrás da córnea
      vec3 rf=refract(-vE,nE,.749); vec2 pI=pO.xy+rf.xy*max(pO.z-13.3,0.)/max(-rf.z,.25); float ri=length(pI)/5.9; vec2 uI=pI/5.9*min(1.,.985/max(ri,.001));
      vec3 cI=texture2D(iris,vec2(.25+uI.x*.25,.5+uI.y*.5)).rgb*mix(1.,.30,smoothstep(.93,1.08,ri));
      // branco do olho: morno, rosado nos cantos
      vec2 uS=clamp(pO.xy/15.4,-.97,.97); vec3 cS=texture2D(iris,vec2(.75+uS.x*.25,.5+uS.y*.5)).rgb; cS=mix(cS,vec3(.50,.20,.155),smoothstep(-6.2,-9.,hL.x)*.85); cS=mix(cS,vec3(.50,.30,.24),smoothstep(9.,13.5,hL.x)*.5);
      float lb=.45+tam*.6; crn=1.-smoothstep(5.75-lb,5.75+lb,rr); diffuseColor.rgb=mix(cS*mix(vec3(.50,.44,.42),vec3(1.),smoothstep(5.2,7.6,rr)),cI,crn);
      // bordas das pálpebras neste instante
      float s=clamp((hL.x-${BORDA.meio})/${BORDA.larg},-1.,1.); float a=pl(cU,cK.x,s),b=pl(cL,cK.y,s),d=max(a-b,0.); yU=a-d*(.88*fenda.x+.16*fenda.y); yL=b+d*(.2*max(fenda.x,0.)+.2*fenda.y);
      float dU=yU-hL.y,dL=hL.y-yL; som=mix(.16,1.,smoothstep(-.6,3.6,dU))*mix(.45,1.,smoothstep(-.4,1.7,dL))*mix(.45,1.,smoothstep(-10.5,-4.5,hL.x))*mix(.45,1.,smoothstep(14.5,8.,hL.x)); float ab=smoothstep(1.02,.8,fenda.x); som*=mix(.12,1.,ab); somE=smoothstep(.2,2.6,dU)*ab;
      molha=smoothstep(.95+tam,.35,dL)*smoothstep(-.5,.1,dL)*ab; }`,
    rugF: 'roughnessFactor=mix(.27,.07,crn); roughnessFactor=mix(roughnessFactor,.16,molha); roughnessFactor=clamp(roughnessFactor+tam*.05,.05,.5);',
    normalF: `{ float q=(1.-crn); normal=normalize(normal+q*(eX*(sin(hL.y*2.1+hL.x*.9)+sin(hL.x*3.7))+eY*sin(hL.x*2.3-hL.y*1.3))*.018+molha*(eY*.75)); }`,
    luzF: `{ vec3 vv=normalize(vViewPosition),R=reflect(-vv,normal); float alto=dot(R,eY); float oc=somE*mix(1.,.10,smoothstep(.35,.85,alto))*mix(.55,1.,som);
      // reflexo do pedaço claro do céu: pequeno e firme; o resto do reflexo fica discreto para a pupila continuar escura
      vec3 rE=vec3(dot(R,eX)*uL.x,alto,dot(R,eZ)); float cl=smoothstep(.975,.992,dot(rE,normalize(vec3(-.42,.50,.76))))*crn*somE; oc*=mix(.55,.45,crn);
      // a luz atravessa a córnea e acende o lado oposto da íris
      vec3 dd=reflectedLight.directDiffuse; float ac=0.;
      #if NUM_DIR_LIGHTS > 0
        vec3 L=directionalLights[0].direction; vec2 lE=vec2(dot(L,eX),dot(L,eY)); ac=crn*max(0.,-dot(normalize(pO.xy+1e-4),lE))*smoothstep(1.,5.,length(pO.xy))*1.6;
      #endif
      outgoingLight=reflectedLight.indirectDiffuse*som*mix(vec3(1.),vec3(1.,.89,.78)*.86,1.-crn)*mix(1.,1.5,crn)+dd*(mix(.35,1.,som)+ac)+(reflectedLight.directSpecular*somE+reflectedLight.indirectSpecular*(oc+cl*9.)); }` });
  P.olhos = P.veste(globos(P), mat, 'olhos');
  // expressão: a pele já existe; cílios e sobrancelhas chegam depois, pelo nome
  const R = P.rosto = new Rosto(P), poe = (o, c) => { daExpressao(o, { cilio: c }); R.malhas.push(o); }; poe(P.pele, false);
  const veste = P.veste; P.veste = (g, m, n) => { const o = veste.call(P, g, m, n); if (/c[ií]lio/i.test(n)) poe(o, true); else if (/sobrancelha/i.test(n)) poe(o, false); else if (/^pelo/.test(n)) { const c0 = g.userData.cilio ?? 1e9; daExpressao(o, { cilio: (i) => i >= c0, fios: true }); R.malhas.push(o); } return o; };
  P.anim.push((dt, e) => R.anima(dt, e));
}
