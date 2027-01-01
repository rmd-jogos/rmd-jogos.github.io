import { THREE, V, PI, lim, M, sor, t, cena } from './comum.js';
/* ---------- água no ar: gotas e filetes que entortam a imagem de trás, coroa do esguicho e névoa fina ----------
   Cada gota é um quadrado virado para a câmera, esticado pela velocidade; a lente é calculada no ponto.
   A imagem vista por dentro é o quadro anterior (M.B), então não precisa de transparência. */
export const NG = 900; const S = () => Math.random();
const tras = { value: null }, prof = { value: null }, tela = { value: new THREE.Vector2(1, 1) }, ip = { value: new THREE.Matrix4() };
const comum = { tras, tela, t, ...M.u }, LUZ = /* glsl */`
uniform sampler2D tras; uniform vec2 tela; uniform vec3 solDir,ceuAlto,ceuBaixo,solCor;
vec3 ceuG(vec3 d){ float m=max(dot(d,solDir),0.); vec3 c=mix(ceuBaixo,ceuAlto,1.-exp(-max(d.y,0.)*4.)); c=mix(c,ceuAlto*.30+ceuBaixo*.26,smoothstep(.05,-.35,d.y)); return c+solCor*(.25*pow(m,5.)+2.2*pow(m,60.)); }
vec3 agua(vec3 n,vec3 v,vec2 desvio,float grosso){ // n e v no mundo; v sai da câmera
 vec2 s=gl_FragCoord.xy/tela; vec3 a=min(texture2D(tras,clamp(s+desvio,.004,.996)).rgb,vec3(3.));
 float nv=clamp(dot(n,-v),0.,1.),F=.02+.98*pow(1.-nv,5.); vec3 r=reflect(v,n), q=refract(v,n,.75); vec3 c=a*mix(vec3(1.),vec3(.90,.97,.97),grosso);
 c*=mix(.70,1.06,smoothstep(.0,.62,nv)); c=mix(c,ceuG(r),min(F*1.1,.9));
 float b=pow(max(dot(r,solDir),0.),220.)*9.+pow(max(dot(q,solDir),0.),26.)*1.9; return c+min(solCor*b,vec3(3.)); }`;
const gB = new THREE.PlaneGeometry(2, 2), gG = new THREE.InstancedBufferGeometry(); gG.index = gB.index; gG.setAttribute('position', gB.attributes.position);
const aP = new THREE.InstancedBufferAttribute(new Float32Array(NG * 4), 4).setUsage(THREE.DynamicDrawUsage), aV = new THREE.InstancedBufferAttribute(new Float32Array(NG * 4), 4).setUsage(THREE.DynamicDrawUsage); gG.setAttribute('lugar', aP); gG.setAttribute('anda', aV); gG.instanceCount = 0;
export const gota = new THREE.Mesh(gG, new THREE.ShaderMaterial({ toneMapped: false, uniforms: comum, vertexShader: /* glsl */`
attribute vec4 lugar,anda; varying vec2 q; varying vec3 vR,vU,vF,vD; varying vec4 w; uniform vec2 tela;
void main(){ vec3 p=(viewMatrix*vec4(lugar.xyz,1.)).xyz, a=(viewMatrix*vec4(anda.xyz,0.)).xyz; float fio=step(10.,anda.w), sm=anda.w-fio*10.;
 float r=lugar.w, mi=-p.z*.62/(projectionMatrix[1][1]*tela.y)*2.; float rr=max(r,mi); float vel=length(a.xy); vec2 u=vel>.05?a.xy/vel:vec2(0.,1.); vec2 l=vec2(u.y,-u.x);
 float e=1.+min(.55,vel*.09)+sin(sm*40.+vel*3.)*.07; e=mix(e,3.2+min(6.,vel*1.5)*(.4+sm),fio); vec2 m=vec2(rr/sqrt(mix(e,1.+e*.12,fio)),rr*e);
 q=position.xy; w=vec4(m,sm,fio); vec3 pos=p+vec3(l*position.x*m.x+u*position.y*m.y,0.); vD=(vec4(normalize(pos),0.)*viewMatrix).xyz; vR=(vec4(l,0.,0.)*viewMatrix).xyz; vU=(vec4(u,0.,0.)*viewMatrix).xyz; vF=cross(vR,vU); if(dot(vF,vD)>0.) vF=-vF; gl_Position=projectionMatrix*vec4(pos,1.); }`,
  fragmentShader: /* glsl */`varying vec2 q; varying vec3 vR,vU,vF,vD; varying vec4 w; uniform mat4 projectionMatrix; ${LUZ}
void main(){ float x=q.x,y=q.y,l=1.;
 if(w.w>.5){ float k=y*.5+.5; l=(.30+.26*sin(k*(9.+w.z*9.)+w.z*50.)+.50*smoothstep(.55,.92,k))*sqrt(max(1.-y*y*y*y,0.)); l=max(l,.02); x/=l; }   // filete com contas, cabeça mais grossa
 else { l=mix(1.,.80+.20*smoothstep(-1.,.4,y),.8); x/=l; }
 float r2=w.w>.5?x*x:x*x+y*y; if(r2>1.) discard; float z=sqrt(1.-r2); vec3 n=normalize(vR*x+vU*(w.w>.5?y*.25:y)+vF*z);
 vec2 dv=(viewMatrix*vec4(n,0.)).xy; gl_FragColor=vec4(agua(n,normalize(vD),-dv*vec2(tela.y/tela.x,1.)*(.05+w.x*1.6)*(.35+.65*sqrt(r2)),.5),1.); }` })); gota.frustumCulled = false; gota.castShadow = false; cena.add(gota);
/* partículas em listas lisas: posição, velocidade, raio, semente (+10 = filete) */
const P = new Float32Array(NG * 3), W = new Float32Array(NG * 3), Rr = new Float32Array(NG), Sm = new Float32Array(NG), viva = new Uint8Array(NG); let pg = 0, aquece = 6;
function nasce(x, y, z, a, b, c, r, fio) { const i = pg; pg = (pg + 1) % NG; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; W[i * 3] = a; W[i * 3 + 1] = b; W[i * 3 + 2] = c; Rr[i] = r; Sm[i] = S() * .99 + (fio ? 10 : 0); viva[i] = 1; }
export function solta(x, y, z, vx, vy, vz, r) { nasce(x, y, z, vx, vy, vz, r * .8, S() < .3); if (S() < .6) nasce(x + S() * .03, y - .02, z, vx * .9, vy * .9, vz * .9, r * .35); }
/* ---------- coroa: folha de água que sobe, abre em dentes e se rasga ---------- */
const NC = 4, NV = 7, LA = 72, AL = 9, gL = new THREE.PlaneGeometry(1, 1, LA, AL), gK = new THREE.InstancedBufferGeometry(); gK.index = gL.index; gK.setAttribute('position', gL.attributes.position); gK.setAttribute('uv', gL.attributes.uv);
const aC = new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4), aD = new THREE.InstancedBufferAttribute(new Float32Array(NC * 2), 2); gK.setAttribute('onde', aC); gK.setAttribute('vida', aD); gK.instanceCount = 0;
const coroas = [], nuvens = [];
const coroa = new THREE.Mesh(gK, new THREE.ShaderMaterial({ toneMapped: false, side: THREE.DoubleSide, uniforms: comum, vertexShader: /* glsl */`
attribute vec4 onde; attribute vec2 vida; varying vec3 wp,rad; varying vec2 u; varying vec3 dd;
vec3 folha(float a,float k){ float s=vida.y*37.,T=vida.x,f=onde.w; float j=.5+.26*sin(a*5.+s)+.17*sin(a*9.-s*1.7)+.12*sin(a*17.+s*2.3); float ponta=.45+.9*j;
 float sobe=max(0.,(2.5*T-4.9*T*T/max(f,.3))*f)*ponta*.62; float r=(.13+.50*(1.-exp(-T*4.2)))*sqrt(f); float y=sobe*k-.05*(1.-k); r+=(.13*k*k+.05*k)*sqrt(f)*(.5+j)*(1.+T*2.2)+.018*sin(a*13.+s+k*5.)*k; a+=.05*sin(a*7.+s)*k; return vec3(cos(a)*r,y,sin(a)*r); }
void main(){ u=vec2(uv.x,uv.y); float a=uv.x*6.28318; vec3 p=folha(a,uv.y); wp=p; dd=vec3(vida.x,vida.y,onde.w); vec3 pk=folha(a,min(uv.y+.08,1.08)), pa=folha(a+.05,uv.y); rad=normalize(cross(pk-p,pa-p)+vec3(0.,1e-5,0.)); vec4 m=vec4(p+onde.xyz,1.); wp=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }`,
  fragmentShader: /* glsl */`varying vec3 wp,rad; varying vec2 u; varying vec3 dd; uniform sampler2D nzF; ${LUZ}
void main(){ float T=dd.x/sqrt(max(dd.z,.3)); vec2 p=vec2(u.x*9.,u.y*1.5-T*.9)+dd.y*40.; float n=texture2D(nzF,p*vec2(1.,1.)/16.).r, n2=texture2D(nzF,p*vec2(3.,1.2)/16.+.37).r;
 float corte=n*.74+n2*.26-.47+(1.02-u.y*1.05)*.42-T*(.50+.75*T); if(corte<0.) discard;
 vec3 v=normalize(wp-cameraPosition), g=normalize(rad); if(dot(g,v)>0.) g=-g;
 vec2 e=vec2(.22,0.)/16., pb=p*vec2(2.,.8)/16.+.37; vec2 gr=vec2(texture2D(nzF,pb+e).r-texture2D(nzF,pb-e).r,texture2D(nzF,pb+e.yx).r-texture2D(nzF,pb-e.yx).r); float bd=smoothstep(.07,.0,corte);
 vec3 ta=normalize(cross(vec3(0.,1.,0.),g)); vec3 N=normalize(g+ta*gr.x*2.6+vec3(0.,1.,0.)*(gr.y*1.6+bd*.7));
 vec2 dv=(viewMatrix*vec4(N,0.)).xy; vec3 c=agua(N,v,-dv*.055,.35); float beira=smoothstep(.035,.0,corte); c+=(ceuBaixo*.20+solCor*.22*max(dot(v,solDir),0.))*beira; gl_FragColor=vec4(c,1.); }` })); coroa.material.uniforms = { ...comum, nzF: M.mAgua.uniforms.nzF }; coroa.frustumCulled = false; coroa.visible = false; coroa.castShadow = false; cena.add(coroa);
/* ---------- névoa fina: desenhada depois da água, some ao encostar nas coisas ---------- */
const gN = new THREE.InstancedBufferGeometry(); gN.index = gB.index; gN.setAttribute('position', gB.attributes.position); const aN = new THREE.InstancedBufferAttribute(new Float32Array(NV * 4), 4), aM = new THREE.InstancedBufferAttribute(new Float32Array(NV * 2), 2); gN.setAttribute('onde', aN); gN.setAttribute('vida', aM); gN.instanceCount = 0;
const nevoa = new THREE.Mesh(gN, new THREE.ShaderMaterial({ toneMapped: false, transparent: true, depthWrite: false, depthTest: true, uniforms: { ...comum, prof, ip, nzF: M.mAgua.uniforms.nzF }, vertexShader: /* glsl */`
attribute vec4 onde; attribute vec2 vida; varying vec2 q; varying vec3 vd; varying vec2 vi; void main(){ q=position.xy; vi=vida; vec4 p=viewMatrix*vec4(onde.xyz,1.); p.xy+=position.xy*onde.w; vd=p.xyz; gl_Position=projectionMatrix*p; }`,
  fragmentShader: /* glsl */`varying vec2 q; varying vec3 vd; varying vec2 vi; uniform sampler2D prof,nzF; uniform mat4 ip; uniform vec2 tela; uniform vec3 solDir,ceuAlto,ceuBaixo,solCor;
void main(){ float r=dot(q,q); if(r>1.) discard; vec2 s=gl_FragCoord.xy/tela; vec4 f=ip*vec4(s*2.-1.,texture2D(prof,s).x*2.-1.,1.); float d=clamp((vd.z-f.z/f.w)*5.,0.,1.);
 float n=texture2D(nzF,(q*vec2(1.1,.7)+vi.y*50.-vec2(0.,(1.-vi.x)*.25))/16.).r; float a=(1.-r)*(1.-r)*smoothstep(.18,.80,n)*d*vi.x; vec3 L=normalize((viewMatrix*vec4(solDir,0.)).xyz); float m=max(dot(normalize(vd),L),0.);
 vec3 cn=ceuBaixo*.6+ceuAlto*.35+.14; cn=mix(cn,vec3(dot(cn,vec3(.3,.59,.11))*1.25),.6); gl_FragColor=vec4(cn+solCor*(.12+.75*pow(m,4.)),min(a*.52,.42)); }` })); nevoa.frustumCulled = false; nevoa.renderOrder = 5; nevoa.visible = false; M.cenaAgua.add(nevoa);
/* ---------- esguicho: jatos em leque (gotas do mesmo jato viajam em fila), respingo fino, coroa e névoa ---------- */
export function esguicho(x, z, f = 1, n = 120) {
  const rf = Math.sqrt(f), jatos = Math.max(3, Math.round(n / 9)); let falta = n;
  for (let j = 0; j < jatos && falta > 0; j++) { const a = (j + S() * .9) / jatos * 2 * PI, vr = (.45 + S() * 1.0) * rf, vy = (1.5 + S() * S() * 2.9) * rf, r0 = (.006 + .013 * S() * S()) * rf, q = Math.min(falta, 4 + S() * 9 | 0), ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < q; i++) { const k = 1 - i / q * .62 + S() * .05, d = .15 * rf, b = (S() - .5) * .12; nasce(x + ca * d, .02, z + sa * d, (ca - sa * b) * vr * k, vy * k, (sa + ca * b) * vr * k, r0 * (i ? .35 + S() * .75 : 1.25), i > 0 && S() < .42); } falta -= q; }
  for (let i = 0, q = n * .55 | 0; i < q; i++) { const a = S() * 2 * PI, v = (.3 + S() * 1.7) * rf; nasce(x + Math.cos(a) * .1, .03, z + Math.sin(a) * .1, Math.cos(a) * v, (1 + S() * 3.4) * rf, Math.sin(a) * v, (.0016 + .0028 * S()) * rf); }   // respingo fino
  if (f > .5) { if (coroas.length >= NC) coroas.shift(); coroas.push({ x, z, f, T: 0, s: S() }); }
  if (f > .5) for (let i = 0; i < 3; i++) { if (nuvens.length >= NV) nuvens.shift(); nuvens.push({ x: x + (S() - .5) * .4 * f, y: .12 * f, z: z + (S() - .5) * .3 * f, r: .28 * rf, vy: (.9 + S() * .7) * rf, f, T: 0, s: S() }); }
  M.pingo(x, z, .55 * f, -.34);
}
export function moveGotas(dt) {
  tras.value = M.B?.texture || null; prof.value = M.A?.depthTexture || null; if (M.px) tela.value.copy(M.px); ip.value = M.cam.projectionMatrixInverse;
  const a = aP.array, b = aV.array; let n = 0;
  for (let i = 0; i < NG; i++) { if (!viva[i]) continue; const k = i * 3, r = Rr[i], ar = Math.max(0, 1 - dt * .0045 / Math.max(r, .0015)); W[k] *= ar; W[k + 2] *= ar; W[k + 1] = W[k + 1] * ar - 9.8 * dt; P[k] += W[k] * dt; P[k + 1] += W[k + 1] * dt; P[k + 2] += W[k + 2] * dt;
    if (P[k + 1] < -.01) { viva[i] = 0; if (r > .011) M.pingo(P[k], P[k + 2], .13, -.07); continue; }
    const o = n * 4; a[o] = P[k]; a[o + 1] = P[k + 1]; a[o + 2] = P[k + 2]; a[o + 3] = r; b[o] = W[k]; b[o + 1] = W[k + 1]; b[o + 2] = W[k + 2]; b[o + 3] = Sm[i]; n++; }
  gG.instanceCount = n; gota.visible = n > 0; if (n) for (const q of [aP, aV]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
  for (let i = coroas.length; i--;) { const c = coroas[i]; c.T += dt; if (c.T > .95) coroas.splice(i, 1); } coroas.forEach((c, i) => { aC.setXYZW(i, c.x, .0, c.z, c.f); aD.setXY(i, c.T, c.s); }); gK.instanceCount = coroas.length; coroa.visible = coroas.length > 0; aC.needsUpdate = aD.needsUpdate = coroa.visible;
  for (let i = nuvens.length; i--;) { const c = nuvens[i]; c.T += dt; c.vy *= Math.max(0, 1 - dt * 3.4); c.y += (c.vy - .10) * dt; c.x += dt * .12; c.r += dt * .42 * c.f; if (c.T > 1.5) nuvens.splice(i, 1); } nuvens.forEach((c, i) => { aN.setXYZW(i, c.x, c.y, c.z, c.r); aM.setXY(i, Math.min(1, c.T * 9) * Math.pow(Math.max(0, 1 - c.T / 1.5), 1.6) * .8, c.s); }); gN.instanceCount = nuvens.length; nevoa.visible = nuvens.length > 0; aN.needsUpdate = aM.needsUpdate = nevoa.visible;
  if (aquece > 0) { aquece--; [gota, coroa, nevoa].forEach((o) => { if (!o.visible) { o.visible = true; o.geometry.instanceCount = 1; } }); }   // primeiros quadros: prepara os desenhos atrás do aviso, com uma cópia vazia, para o 1º salto não engasgar
}
