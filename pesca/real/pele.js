/* A pele: cor, relevo, brilho e oclusão prontos em textura (feitos por pele_gera1.py e pele_gera2.py a partir de dados CC0) + luz que entra na pele, barata. */
import { THREE, mexe } from './motor.js';
export async function materialPele(P) {
  const [cor, rel, mas, por] = await Promise.all([P.carrega('pele.jpg'), P.carrega('pele_relevo.jpg', false), P.carrega('pele_mascara.jpg', false), P.carrega('pele_poros.jpg', false)]);
  por.wrapS = por.wrapT = THREE.RepeatWrapping; const u = P.M.u;
  const m = mexe(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5 }), 'pele', {
    uniforms: { mCor: { value: cor }, mRel: { value: rel }, mMas: { value: mas }, mPor: { value: por }, solDir: u.solDir, solCor: u.solCor, ceuAlto: u.ceuAlto, ceuBaixo: u.ceuBaixo },
    topoV: 'varying vec2 uP;',
    // cada pedaço do corpo tem o seu lugar na textura nova (o rosto ocupa metade dela)
    corpoV: `{ vec2 a; vec3 b; if(abs(position.x)<.3&&uv.x>.63&&position.y>1.4){ if(uv.y>.142){ a=vec2(.641,.818); b=vec3(980.,20.,3000.); } else { a=vec2(.758,.136); b=vec3(120.,1270.,900.); } }
 else if(uv.y>.7){ a=vec2(.009,.974); b=vec3(4.,4.,1290.); } else if(uv.y>.5){ a=vec2(.012,.633); b=vec3(4.,1270.,500.); } else if(position.y>.7){ if(uv.x<.56){ a=vec2(.361,.197); b=vec3(4.,332.,2450.); } else { a=vec2(.570,.197); b=vec3(486.,332.,2450.); } } else { a=vec2(.023,.299); b=vec3(4.,800.,1550.); }
 vec2 q=vec2(uv.x-a.x,a.y-uv.y)*b.z+b.xy; uP=vec2(q.x,2048.-q.y)/2048.; }`,
    topoF: 'varying vec2 uP; uniform sampler2D mCor,mRel,mMas,mPor; uniform vec3 solDir,solCor,ceuAlto,ceuBaixo; vec3 masP,relP,nLisa; float perto;',
    corF: 'diffuseColor.rgb=texture2D(mCor,uP).rgb; masP=texture2D(mMas,uP).rgb; relP=texture2D(mRel,uP).rgb; perto=1.-smoothstep(1.2,3.2,vViewPosition.z);',
    rugF: 'roughnessFactor=relP.b;',
    normalF: `nLisa=normal; { vec2 k=(relP.rg-.5)*1.25; if(perto>0.) k+=(texture2D(mPor,uP*22.).rg-.5)*.34*perto*(1.-masP.b*.5);
 vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uP),s1=dFdy(uP); vec3 a=cross(q1,normal),b=cross(normal,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); d=d>0.?inversesqrt(d):0.; normal=normalize(normal+(T*k.x+B*k.y)*d*faceDirection); }`,
    luzF: `{ vec3 L=normalize((viewMatrix*vec4(solDir,0.)).xyz),Vv=normalize(vViewPosition); vec3 alb=diffuseColor.rgb;
 float tras=pow(max(dot(-Vv,normalize(L-nLisa*.35)),0.),2.)*.75+max(-dot(nLisa,L),0.)*.25; outgoingLight+=solCor*vec3(.95,.27,.13)*masP.g*tras*.11;      // orelha e asa do nariz acesas contra o sol
 vec3 cima=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float ch=dot(nLisa,Vv)*.5+.5; vec3 am=mix(ceuBaixo,ceuAlto,.35); am=mix(vec3(dot(am,vec3(.3,.5,.2))),am,.35);
 outgoingLight+=alb*am*(.10+.30*ch*ch*(.75+.25*dot(nLisa,cima)))*mix(vec3(masP.r),vec3(1.),vec3(.22,.08,.05)); }` });
  const antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes(s, r); s.fragmentShader = s.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
#undef RE_Direct
#define RE_Direct RE_Pele
void RE_Pele(const in IncidentLight l,const in vec3 gP,const in vec3 N,const in vec3 Vd,const in vec3 gC,const in PhysicalMaterial mt,inout ReflectedLight o){
 float a=dot(N,l.direction),b=dot(nLisa,l.direction); vec3 nl=vec3(mix(b,a,.45),mix(b,a,.75),mix(b,a,.9)); vec3 w=vec3(.34,.10,.05)*(1.-.5*masP.b); vec3 d=clamp((nl+w)/(1.+w),0.,1.); d*=mix(d,vec3(1.),.45)*smoothstep(.1,.85,masP.r);   // o vermelho entra mais fundo: a sombra nasce rosada
 o.directDiffuse+=d*l.color*BRDF_Lambert(mt.diffuseColor);
 float s=clamp(a,0.,1.); PhysicalMaterial m2=mt; m2.roughness=mt.roughness*.62; o.directSpecular+=s*l.color*masP.r*smoothstep(.1,.85,masP.r)*(BRDF_GGX(l.direction,Vd,N,mt)*.8+BRDF_GGX(l.direction,Vd,N,m2)*.2); }`)
    .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('getIBLIrradiance( geometryNormal )', 'getIBLIrradiance( normalize(mix(nLisa,geometryNormal,.5)) )'))
    .replace('#include <aomap_fragment>', `{ float ao=masP.r; vec3 c=diffuseColor.rgb; reflectedLight.indirectDiffuse*=pow(vec3(ao),vec3(.75,1.,1.1)); reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),ao,material.roughness)*ao; }`); };
  return m;
}
