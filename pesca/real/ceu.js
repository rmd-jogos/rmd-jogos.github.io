/* Céu de cinema: degradê de três cores, nuvens com volume e borda acesa (pintadas uma vez por hora do dia), luz de preenchimento e bruma da serra. */
import { THREE, V, M, cena, RUIDOT } from './comum.js';
import { TEXR } from './motor.js';
const C3 = () => ({ value: new THREE.Color() });
export const EX = { ceuMeio: C3(), ceuFrio: C3(), nuvLuz: C3(), nuvSombra: C3(), solL: C3(), ambA: C3(), ambB: C3(), bruma: C3(), brumaK: { value: 1 }, acesa: { value: 1 } };
const CEU = /* glsl */`uniform vec3 solDir,ceuAlto,ceuBaixo,solCor,ceuMeio,ceuFrio;
vec3 ceuLimpo(vec3 d){ float h=max(d.y,0.),m=max(dot(d,solDir),0.); float lado=dot(normalize(d.xz+1e-5),normalize(solDir.xz))*.5+.5; vec3 hor=mix(ceuFrio,ceuBaixo,lado*lado*lado);
 vec3 c=mix(mix(hor,ceuMeio,smoothstep(.0,.32,h)),ceuAlto,smoothstep(.10,.75,h)); c+=solCor*(.16*exp(-h*6.)*pow(m,6.)+.30*pow(m,60.)+1.1*pow(m,900.)+.12*pow(m,12.)); return c; }`;
/* mapa das nuvens: mais pontos para a frente e perto do horizonte, onde a câmera olha */
const MAPA = 'const float KA=.8; const float TA=1.19195;';
M.nuvensRT.dispose(); M.nuvensRT = new THREE.WebGLRenderTarget(2560, 768, { depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: false });
const pn = M.pNuvens; Object.assign(pn.uniforms, EX, TEXR);
pn.fragmentShader = /* glsl */`varying vec2 u; uniform float cobre; uniform vec3 nuvLuz,nuvSombra; ${RUIDOT} ${CEU} ${MAPA}
float f0(vec2 p){ return textureLod(nzF,p/64.,0.).r; }
const float B0=1.0,B1=2.5;
float den(vec3 p){ float c=f0(p.xz*.33+vec2(5.3,11.))*.72+f0(p.xz*.11+31.)*.36; float q=c-(1.-cobre)*.95; if(q<0.) return 0.; float h=(p.y-B0)/(B1-B0); float topo=min(1.,q*7.); 
 float e=f0(vec2(p.x+p.y*1.9,p.z-p.y*1.4)*1.7+7.)*.62+f0(vec2(p.z+p.y*2.3,p.x+p.y*1.1)*4.6)*.2; return clamp((topo-h-(e-.24)*1.15)*3.2,0.,1.)*smoothstep(-.02,.07,h); }
void main(){ float a=tan((u.x*2.-1.)*TA)/KA,y=1.-sqrt(max(0.,1.-u.y)); float e=y*1.5708+.0005; vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)); vec3 L=vec3(0.); float T=1.;
 float mu=max(dot(d,solDir),0.); float dy=max(d.y,.03),s0=B0/dy,s1=min(B1/dy,s0+16.),st=(s1-s0)/48.,j=hs(gl_FragCoord.xy+.5); float abre=1.-.93*smoothstep(.975,.9975,mu); vec3 luz=nuvLuz*(.50+.55*pow(mu,3.)+1.5*pow(mu,22.));
 if(d.y>.03) for(int i=0;i<48;i++){ vec3 p=d*(s0+st*(float(i)+.3+j*.4)); float n=den(p)*abre; if(n>.01){ float o=den(p+solDir*.14)*.14+den(p+solDir*.36)*.25+den(p+solDir*.8)*.45; float s=exp(-o*5.)+.10*exp(-o*1.2); float q=exp(-n*st*4.5); float alt=clamp((p.y-B0)/1.1,0.,1.); L+=T*(1.-q)*(nuvSombra*(.55+.75*alt)+luz*s*(.55+.45*(1.-n))); T*=q; if(T<.015) break; } }
 float longe_=exp(-max(0.,s0-9.)*.085); vec3 fundo=ceuLimpo(d); L=mix(fundo*(1.-T),L,longe_);      // as distantes se misturam no ar
 // cirros: fios altos de gelo
 vec2 c=d.xz/max(d.y+.06,.05)*vec2(.55,1.5); c=vec2(c.x+c.y*.35,c.y-c.x*.12); float w=f0(c*.45+2.); float ci=smoothstep(.44,.80,f0(c*vec2(.8,2.2)+w*2.6+9.)*.7+w*.45)*smoothstep(.05,.2,d.y)*.34; L+=T*ci*(nuvLuz*(.42+.9*pow(mu,5.))+nuvSombra*.45); T*=1.-ci*.75*abre;
 float some=smoothstep(.03,.085,d.y); L*=some; T=1.-(1.-T)*some; gl_FragColor=vec4(sqrt(clamp(L/4.,0.,1.))+(j-.5)/255.,T); }`; pn.needsUpdate = true;
const mc = M.mCeu; Object.assign(mc.uniforms, EX); mc.uniforms.nuv.value = M.nuvensRT.texture;
mc.fragmentShader = /* glsl */`varying vec3 w; uniform sampler2D nuv; uniform float t,tem; uniform vec3 bruma; ${CEU} ${MAPA}
void main(){ vec3 d=normalize(w); vec3 c=ceuLimpo(d); float m=max(dot(d,solDir),0.); c+=solCor*smoothstep(.99982,.99992,m)*26.;
 if(d.y>0.&&tem>.5){ float a=atan(d.x,-d.z)+sin(t*.006)*.07; float y=asin(d.y)/1.5708; vec4 n=textureLod(nuv,vec2(atan(a*KA)/TA*.5+.5,1.-(1.-y)*(1.-y)),0.); c=c*n.a+n.rgb*n.rgb*4.; } c=mix(bruma,c,smoothstep(.02,.055,d.y)); gl_FragColor=vec4(c,1.); }`; mc.needsUpdate = true;
/* recorte do panorama sem risco escuro na crista: cor cheia até fora da borda, e a borda guarda só a cobertura */
M.pGuarda = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, p: { value: null }, ip: { value: new THREE.Matrix4() } }, vertexShader: pn.vertexShader, fragmentShader: `varying vec2 u; uniform sampler2D a,p; uniform mat4 ip;
void main(){ vec4 c=texture2D(a,u); float cob=c.a; if(cob<.99){ vec2 e=1./vec2(textureSize(a,0)); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=texture2D(a,u+e*vec2(i,j))*.25; } vec3 k=c.a>.001?c.rgb/c.a:vec3(0.); vec4 q=ip*vec4(u*2.-1.,texture2D(p,u).x*2.-1.,1.); float d=length(q.xyz/q.w); gl_FragColor=vec4(sqrt(clamp(k/4.,0.,1.)),cob<.99?cob*.4:mix(.4,1.,clamp(log2(d/32.)/4.,0.,1.))); }` });
/* raios de luz: fica o feixe, sai o véu branco que lavava o pescador contra o sol */
{ const b = M.pBrilho; b.fragmentShader = b.fragmentShader.replace('s*solT.z)', 'max(s-.11,0.)*.6*solT.z)'); b.needsUpdate = true; }
/* preenchimento: a luz rebatida que deixa o rosto legível contra o sol (sem sombra, quase de graça) */
export const enche = new THREE.DirectionalLight(0xffffff, 0); enche.position.set(5, 4.5, 9); cena.add(enche);
const antes = M.hora.bind(M);
M.hora = (o) => { const p = (u, v) => u.value.setRGB(v[0], v[1], v[2]); p(EX.ceuMeio, o.meio); p(EX.ceuFrio, o.frio); p(EX.nuvLuz, o.nuvLuz); p(EX.nuvSombra, o.nuvSombra); p(EX.solL, o.solL); p(EX.ambA, o.ambA); p(EX.ambB, o.ambB); p(EX.bruma, o.bruma); EX.brumaK.value = o.bruma[3]; EX.acesa.value = o.acesa; enche.color.setRGB(o.enche[0], o.enche[1], o.enche[2]); enche.intensity = o.enche[3]; enche.position.set(...(o.encheDe || [5, 4.5, 9])); antes(o);
  if (!M.mPano.acerto) { const m = M.mPano; m.acerto = 1; m.blendSrc = THREE.SrcAlphaFactor; m.fragmentShader = m.fragmentShader.replace('smoothstep(0.,.32,r.y)', 'smoothstep(.085,.32,r.y)')
    // reflexo: a câmera espelhada fica mesmo debaixo d'água; anda pelo raio até achar a distância guardada, e cada coisa reflete colada na própria base
    .replace('if(o.y<0.) o.y=-o.y;', '').replace('float s=(pz-o.z)/r.z;', 'float s=o.y<0.?acha(o,r):(pz-o.z)/r.z;').replace('void main(){', `float acha(vec3 o,vec3 r){ float z=45.; for(int i=0;i<7;i++){ float s=(z+o.z)/-r.z; vec3 d=o+r*s-C; float a=atan(d.x,-d.z),f=clamp(floor(a/1.0471976+.5),-1.,1.),b=a-f*1.0471976; vec2 q=vec2(tan(b)/K.x*.5+.5,(d.y/(length(d.xz)*cos(b))-K.y)/(K.z-K.y)); if(q.y<.995){ float w=textureLod(at,vec2((clamp(q.x,.002,.998)+f+1.)/3.,max(q.y,.002)),0.).a; if(w>.2){ float di=32.*exp2(clamp((w-.4)/.6,0.,1.)*4.),L=length(d); if(di<L*1.02) return s*min(1.,di/L); } } z*=i<3?1.13:1.7; } return 600./-r.z; }
void main(){`); m.needsUpdate = true; } };   // a vila não entorta quando a câmera anda
