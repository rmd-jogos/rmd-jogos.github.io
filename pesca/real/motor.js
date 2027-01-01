/* RMD Jogos: motor de realismo. Céu, água, luz e acabamento de cinema que qualquer jogo 3D da plataforma pode usar. */
import * as THREE from '../../jogos/motor/three.module.min.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const meia = THREE.HalfFloatType, COR11 = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }, COR16 = { type: meia }, COR10 = { type: THREE.UnsignedInt2101010RevType, depthBuffer: false };

/* Sombra lisa: 9 leituras fixas em forma de tenda (5x5). A do three gira as amostras por ponto e deixa pontinhos na pele e na roupa. */
{ const k = 'shadowmap_pars_fragment', s = THREE.ShaderChunk[k], i = s.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;'), f = s.indexOf('* 0.2;', i); if (i > 0 && f > 0) THREE.ShaderChunk[k] = s.slice(0, i) + `
  vec2 sP = shadowCoord.xy * shadowMapSize, sB = floor( sP + .5 ), sF = sP + .5 - sB; sB = ( sB - .5 ) * texelSize;
  vec3 wu = vec3( 4. - 3. * sF.x, 7., 1. + 3. * sF.x ), wv = vec3( 4. - 3. * sF.y, 7., 1. + 3. * sF.y );
  vec3 du = vec3( ( 3. - 2. * sF.x ) / wu.x - 2., ( 3. + sF.x ) / 7., sF.x / wu.z + 2. ) * texelSize.x, dv = vec3( ( 3. - 2. * sF.y ) / wv.x - 2., ( 3. + sF.y ) / 7., sF.y / wv.z + 2. ) * texelSize.y;
  #define SO( i, j ) wu[ i ] * wv[ j ] * texture( shadowMap, vec3( sB + vec2( du[ i ], dv[ j ] ), shadowCoord.z ) )
  shadow = ( SO( 0, 0 ) + SO( 1, 0 ) + SO( 2, 0 ) + SO( 0, 1 ) + SO( 1, 1 ) + SO( 2, 1 ) + SO( 0, 2 ) + SO( 1, 2 ) + SO( 2, 2 ) ) / 144.;
  #undef SO
  vec2 sE = smoothstep( vec2( .5 ), vec2( .46 ), abs( shadowCoord.xy - .5 ) ); shadow = mix( 1., shadow, sE.x * sE.y );` + s.slice(f + 6); }

export const RUIDO = /* glsl */`
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float hs3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float ru3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hs3(i),hs3(i+vec3(1,0,0)),f.x),mix(hs3(i+vec3(0,1,0)),hs3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs3(i+vec3(0,0,1)),hs3(i+vec3(1,0,1)),f.x),mix(hs3(i+vec3(0,1,1)),hs3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ru(p); p=p*2.03+17.1; a*=.5; } return s; }
float fb3(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ru3(p); p=p*2.02+9.7; a*=.5; } return s; }`;

/* O mesmo ruído, guardado pronto em duas texturas: uma leitura no lugar de dezenas de contas por ponto. */
const meiaF = THREE.DataUtils.toHalfFloat;
function texRuido() {
  const N = 256, r = new Float32Array(N * N); let q = 12345; for (let i = 0; i < r.length; i++) { q = Math.imul(q ^ q >>> 15, 2246822519) + 0x9E3779B9 | 0; r[i] = ((q ^ q >>> 13) >>> 0) / 4294967296; }
  const S = 1024, d = new Uint16Array(S * S), a1 = new Uint16Array(N * N); for (let i = 0; i < r.length; i++) a1[i] = meiaF(r[i]);
  // soma de 4 oitavas que se repete a cada 64 unidades
  const acc = new Float32Array(S * S); let amp = .5, per = 64; for (let o = 0; o < 4; o++) { const xs = [], k = per / S; for (let x = 0; x < S; x++) { const u = x * k, i = Math.floor(u); let f = u - i; f = f * f * (3 - 2 * f); xs.push([i, (i + 1) % per, f]); } for (let y = 0; y < S; y++) { const [j0, j1, g] = xs[y], a = (j0 + o * 61) % N * N, b = (j1 + o * 61) % N * N; for (let x = 0; x < S; x++) { const [i0, i1, f] = xs[x], m = o * 37, A = r[a + (i0 + m) % N], B = r[a + (i1 + m) % N], C = r[b + (i0 + m) % N], D = r[b + (i1 + m) % N], p = A + (B - A) * f; acc[y * S + x] += amp * (p + (C + (D - C) * f - p) * g); } } per *= 2; amp *= .5; } for (let i = 0; i < acc.length; i++) d[i] = meiaF(acc[i]);
  const T = (v, n, m) => { const t = new THREE.DataTexture(v, n, n, THREE.RedFormat, meia); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = m ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = m; t.needsUpdate = true; return t; }; return { nzR: { value: T(a1, N, false) }, nzF: { value: T(d, S, true) } };
}
export const TEXR = texRuido();
/* Duas texturas que se repetem sem emenda, feitas uma vez ao abrir:
   miuda = inclinação das ondinhas (com mipmap, não cintila ao longe); caust = luz de verdade atravessando uma superfície ondulada. */
function texAgua() {
  let q = 99; const al = () => { q = Math.imul(q ^ q >>> 15, 2246822519) + 0x9E3779B9 | 0; return ((q ^ q >>> 13) >>> 0) / 4294967296; }, pi2 = Math.PI * 2;
  const ondas = (n, k0, k1, ex) => Array.from({ length: n }, (_, i) => { const k = k0 * Math.pow(k1 / k0, (i + al()) / n), a = al() * pi2, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); return { x, y, f: al() * pi2, a: Math.pow(Math.hypot(x, y) || 1, -ex) }; });
  const campo = (N, L) => { const gx = new Float32Array(N * N), gy = new Float32Array(N * N), S = new Float32Array(N); for (let i = 0; i < N; i++) S[i] = Math.cos(i / N * pi2); let e = 0; L.forEach((o) => { const d = Math.round(o.f / pi2 * N); for (let y = 0; y < N; y++) { let j = (o.y * y + d) % N; if (j < 0) j += N; for (let x = 0; x < N; x++) { const c = S[j] * o.a, p = y * N + x; gx[p] += c * o.x; gy[p] += c * o.y; j += o.x; if (j >= N) j -= N; else if (j < 0) j += N; } } }); for (let i = 0; i < gx.length; i++) e += gx[i] * gx[i] + gy[i] * gy[i]; e = 1 / Math.sqrt(e / gx.length); for (let i = 0; i < gx.length; i++) { gx[i] *= e; gy[i] *= e; } return [gx, gy]; };
  const pronta = (v, n, fm, tp) => { const t = new THREE.DataTexture(v, n, n, fm, tp); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const N = 128, [a, b] = campo(N, ondas(44, 2, 26, 1.75)), d = new Uint16Array(N * N * 2); for (let i = 0; i < a.length; i++) { d[i * 2] = meiaF(a[i]); d[i * 2 + 1] = meiaF(b[i]); }
  const C = 256, [cx, cy] = campo(C, ondas(16, 2, 7, 2.1)), luz = new Float32Array(C * C), D = C * .034; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const p = y * C + x, X = x + cx[p] * D + C * 4, Y = y + cy[p] * D + C * 4, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, i0 = i % C, i1 = (i + 1) % C, j0 = j % C * C, j1 = (j + 1) % C * C; luz[j0 + i0] += (1 - f) * (1 - g); luz[j0 + i1] += f * (1 - g); luz[j1 + i0] += (1 - f) * g; luz[j1 + i1] += f * g; }
  const u8 = new Uint8Array(C * C), W = C - 1; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += luz[(y + j & W) * C + (x + i & W)] * (2 - Math.abs(i)) * (2 - Math.abs(j)); u8[y * C + x] = Math.min(255, s / 16 * 51); }   // 1 = luz normal, vai até 5
  return { miuda: { value: pronta(d, N, THREE.RGFormat, meia) }, caust: { value: pronta(u8, C, THREE.RedFormat, THREE.UnsignedByteType) } };
}
export const TEXA = texAgua();
export const RUIDOT = /* glsl */`
uniform sampler2D nzR,nzF;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float ru(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(nzR,(i+f+.5)/256.,0.).r; }
float fb(vec2 p){ return texture2D(nzF,p/64.).r; }`;

/* Espalhamento atmosférico aproximado: azul pelo ar limpo, dourado em volta do sol e perto do horizonte. */
const CEU = /* glsl */`
uniform vec3 solDir, ceuAlto, ceuBaixo, solCor;
vec3 ceuBase(vec3 d){ float h=max(d.y,0.), m=max(dot(d,solDir),0.); vec3 c=mix(ceuBaixo,ceuAlto,1.-exp(-h*4.2)); float baixo=exp(-h*7.); c+=solCor*(.10*pow(m,5.)+.28*baixo*pow(m,3.)+.35*pow(m,48.)); return c; }`;

const quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cenaQ = new THREE.Scene(); quadro.frustumCulled = false; cenaQ.add(quadro);
const PV = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const passe = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: PV, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

/* Ondas: soma de muitas ondas senoidais (a mesma ideia do espectro FFT, em versão leve para celular). */
export const ONDAS = (() => { let k = .42, a = .06, ang = .6, l = ''; const n = (v) => { const r = v.toFixed(6); return r; }; // constantes já calculadas: sem seno, cosseno e raiz repetidos por ponto
  for (let i = 0; i < 14; i++) { l += ` if(n<=${i}) return h; f=dot(vec2(${n(Math.cos(ang))},${n(Math.sin(ang))}),p)*${n(k)}-t*${n(Math.sqrt(9.8 * k) * .62)}+${n(i * 2.4 % (Math.PI * 2))}; e=exp(sin(f)-1.); q=vento*${n(a)}/(1.+longe*${n(k * .018)}); h+=q*(e-.42); dx=vec2(${n(Math.cos(ang))},${n(Math.sin(ang))})*(${n(k)}*q*e*cos(f)); g+=dx; p-=dx*.35;\n`; k *= 1.36; a *= .735; ang += 2.399; }
  return `uniform float t, vento;\nfloat ondas(vec2 p,int n,float longe,out vec2 g){ float h=0.,f,e,q; vec2 dx; g=vec2(0.);\n${l} return h; }`; })();
export function alturaOnda(x, z, t, vento) { let k = .42, a = .06 * vento, h = 0, ang = .6; for (let i = 0; i < 5; i++) { const c = Math.cos(ang), s = Math.sin(ang), f = (c * x + s * z) * k - Math.sqrt(9.8 * k) * t * .62 + i * 2.4, e = Math.exp(Math.sin(f) - 1); h += a * (e - .42); const d = k * a * e * Math.cos(f) * .35; x -= c * d; z -= s * d; k *= 1.36; a *= .735; ang += 2.399; } return h; }

export class Motor {
  constructor(tela) {
    const R = this.R = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; this.cor = this.#testaCor();
    this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, .1, 900); this.embaixo = new THREE.Group(); this.cena.add(this.embaixo);   // embaixo: tudo que fica sob a água
    this.t = { value: 0 }; this.vento = { value: 1 }; this.escala = 1; this.ms = 16;
    this.fx = { espelho: 1, refracao: 1, causticas: 1, nuvens: 1, neblina: 1, raios: 1, foco: 1, cinema: 1, aneis: 1, sombras: 1, tempo: 1 };
    this.u = { solDir: { value: V(-.4, .2, -1).normalize() }, ceuAlto: { value: new THREE.Color() }, ceuBaixo: { value: new THREE.Color() }, solCor: { value: new THREE.Color() } };
    this.sol = new THREE.DirectionalLight(0xffffff, 3); this.sol.castShadow = true; this.sol.shadow.mapSize.set(1024, 1024); Object.assign(this.sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 70 }); this.sol.shadow.bias = -.0005; this.sol.shadow.normalBias = .022; this.caixaSombra = new THREE.Box3(V(-3.5, -.5, -1.9), V(3.5, 4.8, 1.9)); this.cena.add(this.sol, this.sol.target);
    this.#ceu(); this.#agua(); this.#fim(); this.pm = new THREE.PMREMGenerator(R);
    this.camE = new THREE.PerspectiveCamera(); this.camE.matrixAutoUpdate = false; this.camE.matrixWorldAutoUpdate = false; this.corte = [new THREE.Plane(V(0, 1, 0), .04)];
    this.foco = { alvo: V(), forca: 0, borrao: new THREE.Vector2(), raio: .2 };
  }
  /* Nem todo celular desenha em R11F_G11F_B10F: testa de verdade e, se não der, usa HalfFloat. */
  #testaCor() { const gl = this.R.getContext(); try { gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, 4, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); while (gl.getError()); this.R.resetState(); return ok ? COR11 : COR16; } catch { return COR16; } }
  /* Câmera de sombra justa no barco: os mesmos 1024 pontos numa área bem menor, sombra fina no rosto. */
  #sombra() { const c = this.sol.shadow.camera, b = this.caixaSombra, m = new THREE.Matrix4().lookAt(this.sol.position, V(), V(0, 1, 0)).setPosition(this.sol.position).invert(), r = new THREE.Box3(), v = V(); for (let i = 0; i < 8; i++) r.expandByPoint(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m)); c.left = r.min.x; c.right = r.max.x; c.bottom = r.min.y; c.top = r.max.y; c.near = Math.max(.5, -r.max.z - 1); c.far = -r.min.z + 26; c.updateProjectionMatrix(); this.sol.shadow.needsUpdate = true; this.novo = 1; }
  #ceu() {
    this.nuvensRT = new THREE.WebGLRenderTarget(1024, 512, { type: meia, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    this.pNuvens = passe({ ...this.u, cobre: { value: .5 } }, `varying vec2 u; uniform float cobre; ${RUIDO} ${CEU}
float den(vec3 p){ vec3 q=p*vec3(.55,1.1,.55); float b=fb3(q+vec3(3.,0.,8.)); float f=fb3(q*3.1); float h=clamp((p.y-2.)/1.5,0.,1.); return clamp((b-.24*f-(1.-cobre)*.62)*4.2,0.,1.)*smoothstep(0.,.25,h)*smoothstep(1.,.45,h); }
void main(){ float a=(u.x-.5)*6.28318, y=u.y*.999+.001; float e=y*1.5708; vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)); vec3 L=vec3(0.); float T=1.; float dy=max(d.y,.035); float s0=2./dy,s1=3.5/dy,st=(s1-s0)/22.; float j=hs(gl_FragCoord.xy);
 float mu=max(dot(d,solDir),0.); vec3 amb=mix(ceuBaixo,ceuAlto,.45)*.85+.08; vec3 luz=solCor*(.62+1.5*pow(mu,10.));
 for(int i=0;i<22;i++){ vec3 p=d*(s0+st*(float(i)+j)); float n=den(p); if(n>.01){ float o=den(p+solDir*.35)+den(p+solDir*.8); float s=exp(-o*1.5); float q=exp(-n*st*1.3); L+=T*(1.-q)*(amb*(.55+.45*clamp((p.y-2.)/1.5,0.,1.))+luz*s); T*=q; if(T<.02) break; } }
 float some=smoothstep(.02,.16,d.y); gl_FragColor=vec4(L*some,1.-(1.-T)*some); }`);
    this.mCeu = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { ...this.u, t: this.t, nuv: { value: this.nuvensRT.texture }, tem: { value: 1 } },
      vertexShader: 'varying vec3 w; void main(){ w=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 w; uniform sampler2D nuv; uniform float t,tem; ${CEU}
void main(){ vec3 d=normalize(w); vec3 c=ceuBase(d); float m=max(dot(d,solDir),0.); c+=solCor*smoothstep(.99945,.9998,m)*26.; if(d.y>0.&&tem>.5){ float a=atan(d.x,-d.z)/6.28318+.5+t*.00045; vec4 n=textureLod(nuv,vec2(a,asin(d.y)/1.5708),0.); c=c*n.a+n.rgb; } gl_FragColor=vec4(c,1.); }` });
    this.ceu = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), this.mCeu); this.ceu.frustumCulled = false; this.ceu.renderOrder = 10; this.cena.add(this.ceu);
  }
  hora(o) { // muda a luz do dia
    const u = this.u; u.solDir.value.set(...o.sol).normalize(); u.ceuAlto.value.setRGB(...o.alto); u.ceuBaixo.value.setRGB(...o.baixo); u.solCor.value.setRGB(...o.cor);
    this.sol.color.setRGB(...o.cor).multiplyScalar(1 / Math.max(...o.cor)); this.sol.intensity = o.forca; this.sol.position.set(...(o.luz || o.sol)).normalize().multiplyScalar(30); this.pNuvens.uniforms.cobre.value = o.nuvens ?? .5; this.#sombra();
    Object.assign(this.pFim.uniforms.nevoa.value, { x: o.nevoa[0], y: o.nevoa[1] }); this.pFim.uniforms.expo.value = o.expo; this.pFim.uniforms.tom.value.set(...(o.tom || [1, 1, 1])); this.mAgua.uniforms.fundoCor.value.setRGB(...o.agua);
    this.#em(this.nuvensRT, this.pNuvens);
    const s = new THREE.Scene(), c = new THREE.Mesh(this.ceu.geometry, this.mCeu); c.frustumCulled = false; const chao = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...o.agua).lerp(u.ceuBaixo.value, .35).lerp(new THREE.Color().setRGB(.34, .235, .14).multiply(u.solCor.value), .6) })); chao.position.y = -2; s.add(c, chao);
    this.amb?.dispose(); this.amb = this.pm.fromScene(s, 0, .1, 100); this.cena.environment = this.amb.texture; this.cena.environmentIntensity = o.ambiente ?? 1; this.guarda();
  }
  /* Cenário distante: desenhado uma vez (a cada troca de luz) e guardado em 3 janelas de 60 graus, com cor e distância. */
  guarda() {
    if (!this.longe) return; const { R, cena } = this, W = 1344, H = 800, C = this.centro = V(0, 1.6, 0), T = new THREE.WebGLRenderTarget(W, H, { type: meia, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.atlas ||= new THREE.WebGLRenderTarget(W * 3, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); const tx = Math.tan(Math.PI / 6) * 1.004, y0 = -.12, y1 = tx * 2 * H / W - .12, c = new THREE.PerspectiveCamera(); c.near = 20; c.far = 900; c.matrixAutoUpdate = false;
    this.pGuarda ||= passe({ a: { value: null }, p: { value: null }, ip: { value: new THREE.Matrix4() } }, 'varying vec2 u; uniform sampler2D a,p; uniform mat4 ip; void main(){ vec4 c=texture2D(a,u); vec4 q=ip*vec4(u*2.-1.,texture2D(p,u).x*2.-1.,1.); float d=length(q.xyz/q.w); gl_FragColor=vec4(sqrt(clamp(c.rgb/4.,0.,1.)),c.a*mix(.4,1.,clamp(log2(d/32.)/4.,0.,1.))); }');
    const vis = cena.children.map((o) => [o, o.visible]); vis.forEach(([o]) => { o.visible = o === this.longe || !!o.isLight; }); this.longe.visible = true; const sb = this.sol.castShadow; this.sol.castShadow = false;
    for (let i = 0; i < 3; i++) { c.matrix.makeRotationY((1 - i) * Math.PI / 3).setPosition(C); c.updateMatrixWorld(true); c.projectionMatrix.makePerspective(-tx * 20, tx * 20, y1 * 20, y0 * 20, 20, 900); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); R.setRenderTarget(T); R.setClearColor(0, 0); R.clear(); const f = c.updateProjectionMatrix; c.updateProjectionMatrix = () => {}; R.render(cena, c); c.updateProjectionMatrix = f;
      this.pGuarda.uniforms.a.value = T.texture; this.pGuarda.uniforms.p.value = T.depthTexture; this.pGuarda.uniforms.ip.value.copy(c.projectionMatrixInverse); this.atlas.viewport.set(i * W, 0, W, H); this.#em(this.atlas, this.pGuarda); }
    this.atlas.viewport.set(0, 0, W * 3, H); T.depthTexture.dispose(); T.dispose(); vis.forEach(([o, v]) => { o.visible = v; }); this.longe.visible = false; this.sol.castShadow = sb; R.setRenderTarget(null);
    if (!this.pano) { const m = this.mPano = new THREE.ShaderMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { at: { value: this.atlas.texture }, C: { value: C }, K: { value: new THREE.Vector4(tx, y0, y1, W * 3) }, espelhado: { value: 0 } },
      vertexShader: 'varying vec3 w; void main(){ w=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 w; uniform sampler2D at; uniform vec3 C; uniform vec4 K; uniform mat4 projectionMatrix; void main(){ vec3 r=normalize(w); if(r.z>-.03) discard; vec3 o=cameraPosition; if(o.y<0.) o.y=-o.y; 
 if(r.y<0.&&o.z-o.y*r.z/r.y*1.>-44.2&&-o.y/r.y*(-r.z)<44.2+o.z) discard; float pz=-mix(47.,120.,smoothstep(0.,.32,r.y)); float s=(pz-o.z)/r.z; vec3 d=o+r*s-C; float a=atan(d.x,-d.z); float f=clamp(floor(a/1.0471976+.5),-1.,1.); float b=a-f*1.0471976; float cb=cos(b),h=length(d.xz)*cb; vec2 q=vec2(tan(b)/K.x*.5+.5,(d.y/h-K.y)/(K.z-K.y)); if(q.y>.995||abs(q.x-.5)>.5) discard; q.y=max(q.y,.002); q.x=clamp(q.x,1.5*3./K.w,1.-1.5*3./K.w);
 vec4 c=textureLod(at,vec2((q.x+f+1.)/3.,q.y),0.); float cob=clamp(c.a/.4,0.,1.); if(cob<.03) discard; float di=32.*exp2(clamp((c.a-.4)/.6,0.,1.)*4.); gl_FragColor=vec4(c.rgb*c.rgb*4.,cob);
 vec3 v=(viewMatrix*vec4(r*di,0.)).xyz; vec4 cl=projectionMatrix*vec4(v,1.); gl_FragDepth=cob>.5?clamp(cl.z/cl.w*.5+.5,0.,.999999):1.; }` }); m.depthWrite = true; m.depthFunc = THREE.LessEqualDepth; const g = new THREE.SphereGeometry(5, 32, 16, Math.PI, Math.PI, .6, 1.3); this.pano = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), m); g.dispose(); this.pano.frustumCulled = false; this.pano.renderOrder = 11; cena.add(this.pano); }
  }
  #agua() {
    const op = { type: meia, depthBuffer: false, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.LADO = 26;
    this.simA = new THREE.WebGLRenderTarget(256, 256, op); this.simB = this.simA.clone(); this.pingos = [];
    this.pSim = passe({ a: { value: null }, n: { value: 0 }, pg: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) } }, `varying vec2 u; uniform sampler2D a; uniform vec4 pg[8]; uniform int n; void main(){ vec2 e=vec2(1./256.,0.); vec2 c=texture2D(a,u).xy; float m=(texture2D(a,u+e.xy).x+texture2D(a,u-e.xy).x+texture2D(a,u+e.yx).x+texture2D(a,u-e.yx).x)*.25; float v=c.y+(m-c.x)*1.1; v*=.988; float h=(c.x+v)*.997; for(int i=0;i<n;i++){ float d=length(u-pg[i].xy)/max(pg[i].z,.0001); h+=pg[i].w*exp(-d*d*3.); } vec2 b=smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(1.),vec2(.94),u); h*=mix(.9,1.,b.x*b.y); gl_FragColor=vec4(h,v,0.,1.); }`);
    this.mAgua = new THREE.ShaderMaterial({ toneMapped: false, uniforms: { ...this.u, t: this.t, vento: this.vento, atras: { value: null }, prof: { value: null }, espelho: { value: null }, sim: { value: null }, tela: { value: new THREE.Vector2() }, ip: { value: new THREE.Matrix4() }, fundoCor: { value: new THREE.Color(.01, .09, .1) }, lado: { value: this.LADO }, liga: { value: new THREE.Vector4(1, 1, 1, 1) }, ...TEXR, ...TEXA, vpE: { value: new THREE.Matrix4() }, casco: { value: new THREE.Matrix4() }, cascoT: { value: V() } },
      vertexShader: `varying vec3 w; varying vec4 wE; uniform mat4 vpE; ${ONDAS} void main(){ vec4 p=modelMatrix*vec4(position,1.); vec2 g; float l=length(p.xz-cameraPosition.xz); p.y+=ondas(p.xz,6,l,g)*smoothstep(160.,40.,l); w=p.xyz; wE=vpE*vec4(w.x,0.,w.z,1.); gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying vec3 w; varying vec4 wE; uniform sampler2D atras,prof,espelho,sim,miuda; uniform vec2 tela; uniform mat4 ip; uniform vec3 fundoCor; uniform float lado; uniform vec4 liga; uniform mat4 casco; uniform vec3 cascoT; ${RUIDOT} ${ONDAS} ${CEU}
float dist(vec2 s){ float z=texture2D(prof,s).x; vec4 p=ip*vec4(s*2.-1.,z*2.-1.,1.); return length(p.xyz/p.w); }
void main(){ vec2 s=gl_FragCoord.xy/tela; if(cascoT.x>0.){ vec3 q=(casco*vec4(w,1.)).xyz; float k=abs(q.x)/cascoT.x; if(k<1.&&abs(q.z)<pow(1.-pow(k,2.5),.62)*cascoT.z) discard; }   // dentro do barco não entra água
 vec3 v=w-cameraPosition; float d=length(v); v/=d; vec2 g; ondas(w.xz,6,d,g);
 g+=((texture2D(miuda,w.xz*.19+t*vec2(.021,.013)).xy+texture2D(miuda,w.zx*vec2(-.27,.27)+t*vec2(-.017,.024)).yx*vec2(1.,-1.))*.036*exp(-d*.03)+texture2D(miuda,w.xz*.83+t*vec2(.09,-.06)).xy*.021*exp(-d*.05))*vento;   // ondinhas prontas em textura
 vec2 su=w.xz/lado+.5; float dentro=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.)*liga.z; float e=1./256.; vec2 gs=vec2(texture2D(sim,su+vec2(e,0.)).x-texture2D(sim,su-vec2(e,0.)).x,texture2D(sim,su+vec2(0.,e)).x-texture2D(sim,su-vec2(0.,e)).x)*dentro; g+=gs*2.6;
 vec3 N=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(N,-v),0.02); float F=.02+.98*pow(1.-nv,5.);   // Fresnel
 vec2 des=N.xz*liga.y*.11/(1.+d*.06); vec2 s2=clamp(s+des*vec2(1.,1.4),.002,.998); float fundo=dist(s2); if(fundo<d){ s2=s; fundo=dist(s); } float esp=max(fundo-d,0.);                // refração
 vec3 abs_=exp(-esp*vec3(.44,.17,.18)*liga.y-esp*(1.-liga.y)*4.); vec3 lz=solCor*max(solDir.y,.12)+ceuAlto*.5; vec3 meio=fundoCor*(.55+1.3*lz); vec3 dentroA=texture2D(atras,s2).rgb*abs_+meio*(1.-abs_);   // absorção
 dentroA+=fundoCor*solCor*2.2*pow(max(dot(v,normalize(solDir*vec3(1.,.3,1.))),0.),4.)*smoothstep(.0,.16,w.y+.02);
 vec3 rd=reflect(v,N); rd.y=abs(rd.y); vec3 esC=ceuBase(rd); if(liga.x>.5){ vec2 s3=wE.xy/wE.w*.5+.5+N.xz*vec2(.20,.30)*(.35+.65*exp(-d*.03)); esC=texture2D(espelho,clamp(s3,.003,.997)).rgb; } esC=min(esC,vec3(2.6));
 vec3 H=normalize(solDir-v); float br=pow(max(dot(N,H),0.),mix(700.,160.,clamp(d/60.,0.,1.)))*(4.+d*.25); br*=smoothstep(.30,1.0,dot(esC,vec3(.3,.6,.1))); vec3 c=mix(dentroA,esC,F)+min(solCor*br*smoothstep(-.02,.1,solDir.y),vec3(2.6,1.9,1.2));
 float fr=fb(w.xz*7.+vec2(t*.22,-t*.15)); float bor=smoothstep(.10,.0,esp)*smoothstep(.44,.66,fr); float esM=smoothstep(.06,.20,length(gs))*.6*smoothstep(.42,.68,fb(w.xz*13.-t*.4)); c=mix(c,(lz+.25)*.75,clamp(bor*.45+esM,0.,.7));
 gl_FragColor=vec4(c,1.); }` });
    const gs = []; const n = 96, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = (q) => Math.sign(q) * (Math.abs(q) * 14 + Math.pow(Math.abs(q), 5) * 420); p.setXYZ(i, f(x), 0, f(z)); }
    this.agua = new THREE.Mesh(g, this.mAgua); this.agua.frustumCulled = false; this.cenaAgua = new THREE.Scene(); this.cenaAgua.add(this.agua);
  }
  pingo(x, z, raio = .3, forca = .1) { if (this.pingos.length < 24) this.pingos.push([x / this.LADO + .5, z / this.LADO + .5, raio / this.LADO, forca]); }
  causticas(mat) { // luz que dança no fundo, para qualquer material que fique debaixo d'água
    const antes = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { antes?.(s, r); s.uniforms.t = this.t; s.uniforms.cauF = this.cauF ||= { value: 1 }; s.uniforms.caust = TEXA.caust;
      s.vertexShader = 'varying vec3 wC;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n wC=(modelMatrix*q).xyz; }');
      s.fragmentShader = `varying vec3 wC; uniform float t,cauF; uniform sampler2D caust;\n` + s.fragmentShader.replace('#include <opaque_fragment>', `if(wC.y<0.){ vec2 k=wC.xz*.34; float a=texture2D(caust,k+t*vec2(.021,.014)).r,b=texture2D(caust,k.yx*vec2(.83,-.83)+.37-t*vec2(.017,-.023)).r; outgoingLight*=1.+cauF*max(min(a,b)*5.-.55,-.18)*2.3*exp(wC.y*.28); }\n#include <opaque_fragment>`); };
    const nome = (mat.customProgramCacheKey?.() || '') + 'cau2' + (mat.chave || ''); mat.customProgramCacheKey = () => nome; return mat;
  }
  #fim() {
    const q = { value: null }, q2 = { value: null }, px = { value: new THREE.Vector2() }; this.mCopia = passe({ a: q, prof: q2 }, 'varying vec2 u; uniform sampler2D a,prof; void main(){ gl_FragColor=texture2D(a,u); gl_FragDepth=texture2D(prof,u).x; }'); this.mCopia.depthWrite = true; this.mCopia.depthTest = true; this.mCopia.depthFunc = THREE.AlwaysDepth;   // leva a distância junto: a água escondida nem é calculada
    // brilho: reduz em 4 tamanhos e volta somando (halo redondo e liso); luz volumétrica em duas passadas de 8
    this.pBrilho = passe({ a: { value: null }, prof: { value: null }, e: { value: new THREE.Vector2() }, solT: { value: new THREE.Vector3() }, asp: { value: 1 } }, `varying vec2 u; uniform sampler2D a,prof; uniform vec2 e; uniform vec3 solT; uniform float asp;
vec4 f(vec2 p){ vec3 c=texture2D(a,p).rgb; float l=dot(c,vec3(.3,.5,.2)); return vec4(c/max(l,.01)*clamp(l-1.05,0.,.9),step(.99999,texture2D(prof,p).x)*exp(-length((p-solT.xy)*vec2(asp,1.))*3.2)); }
void main(){ gl_FragColor=(f(u+e*vec2(-1,-1))+f(u+e*vec2(1,-1))+f(u+e*vec2(-1,1))+f(u+e))*.25; }`);
    this.pDesce = passe({ a: { value: null }, e: { value: new THREE.Vector2() } }, 'varying vec2 u; uniform sampler2D a; uniform vec2 e; void main(){ gl_FragColor=texture2D(a,u)*.25+(texture2D(a,u+e*vec2(-1.5,-.5))+texture2D(a,u+e*vec2(.5,-1.5))+texture2D(a,u+e*vec2(1.5,.5))+texture2D(a,u+e*vec2(-.5,1.5)))*.1875; }');
    this.pSobe = passe({ a: { value: null }, b: { value: null }, r: { value: null }, e: { value: new THREE.Vector2() }, k: { value: new THREE.Vector2() } }, 'varying vec2 u; uniform sampler2D a,b,r; uniform vec2 e,k; void main(){ vec3 c=(texture2D(a,u+e*vec2(-1,-1)).rgb+texture2D(a,u+e*vec2(1,-1)).rgb+texture2D(a,u+e*vec2(-1,1)).rgb+texture2D(a,u+e).rgb)*.25; gl_FragColor=vec4(c*k.x+texture2D(b,u).rgb*k.y,texture2D(r,u).a); }');
    this.pRaio = passe({ a: { value: null }, solT: { value: new THREE.Vector3() }, k: { value: new THREE.Vector2() } }, 'varying vec2 u; uniform sampler2D a; uniform vec3 solT; uniform vec2 k; void main(){ vec2 d=(solT.xy-u)*k.x,p=u; float s=0.,w=1.; for(int i=0;i<8;i++){ s+=texture2D(a,clamp(p,0.,1.)).a*w; w*=k.y; p+=d; } gl_FragColor=vec4(0.,0.,0.,s*.125); }');
    const CORTA = `float corta(vec2 s,out vec3 rd){ vec4 p=ip*vec4(s*2.-1.,texture2D(prof,s).x*2.-1.,1.); p.xyz/=p.w; float d=length(p.xyz); rd=normalize((cw*vec4(p.xyz,0.)).xyz); if(rd.y<-.0001) d=min(d,-camP.y/rd.y); return d; }`, ip = { value: new THREE.Matrix4() }, cw = { value: new THREE.Matrix4() }, camP = { value: V() }, prof = { value: null };
    // neblina volumétrica em 1/4 da resolução: a altura é integrada por fórmula, sobra só o ruído largo para amostrar
    this.pNeb = passe({ ...TEXR, t: this.t, prof, ip, cw, camP, fase: { value: 0 } }, `varying vec2 u; uniform sampler2D prof; uniform mat4 ip,cw; uniform vec3 camP; uniform float t,fase; ${RUIDOT} ${CORTA}
void main(){ vec3 rd; float d=min(corta(u,rd),60.), ry=abs(rd.y)<.002?(rd.y<0.?-.002:.002):rd.y; float a=(3.5-camP.y)/ry; float t0=0.,t1=d; if(camP.y>3.5){ if(ry>0.) t1=0.; else t0=min(a,d); } else if(ry>0.) t1=min(d,a);
 float dn=0.,st=(t1-t0)/8.; if(st>.001){ float s=t0,h0=exp(-max(camP.y+ry*s,0.)*1.15),j=fract(ign(gl_FragCoord.xy)+fase); for(int i=0;i<8;i++){ float h1=exp(-max(camP.y+ry*(s+st),0.)*1.15); vec2 p=camP.xz+rd.xz*(s+st*j); float n=ru(p*.16+vec2(t*.10,t*.04))*.65+ru(p*.47-vec2(t*.07,0.))*.35; dn+=smoothstep(.36,.85,n)*abs(h0-h1)/(1.15*abs(ry))*smoothstep(3.,16.,s+st*j); h0=h1; s+=st; } }
 gl_FragColor=vec4(dn,log2(d+1.),0.,1.); }`);
    this.pFim = passe({ ...this.u, ...TEXR, t: this.t, a: { value: null }, br: { value: null }, neb: { value: null }, prof, ip, cw, camP, tela: px, nevoa: { value: new THREE.Vector4(.5, .5, 1, 0) }, expo: { value: 1 }, tom: { value: V(1, 1, 1) }, foco: { value: new THREE.Vector4(0, 0, 0, 0) }, mov: { value: new THREE.Vector4(0, 0, 0, 0) }, liga: { value: new THREE.Vector4(1, 1, 1, 1) }, fase: { value: 0 } }, `varying vec2 u; uniform sampler2D a,br,prof,neb; uniform mat4 ip,cw; uniform vec3 camP,tom; uniform vec2 tela; uniform vec4 nevoa,foco,mov,liga; uniform float t,expo,fase; ${RUIDOT} ${CEU} ${CORTA}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float bruma(float d){ ivec2 m=textureSize(neb,0)-1; vec2 q=u*vec2(m+1)-.5,i=floor(q),f=q-i; float ld=log2(min(d,60.)+1.),s=0.,w=0.; for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); vec2 v=texelFetch(neb,clamp(ivec2(i)+o,ivec2(0),m),0).rg; float p=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.02; p/=.03+abs(v.y-ld); s+=v.x*p; w+=p; } return s/w; }   // só mistura vizinhos na mesma distância
void main(){ vec3 rd; float d=corta(u,rd); vec3 c; float asp=tela.x/tela.y;
 vec2 dm=(u-mov.xy)*vec2(asp,1.); float mM=smoothstep(foco.w*1.6,foco.w*.3,length(dm)); vec2 mv=mov.zw*mM;
 float cz=foco.y*clamp(abs(1./d-1./max(foco.x,.1))*foco.x*1.3-.10,0.,1.);
 if(cz>.02||length(mv)>.0008){ vec3 s=vec3(0.); float w=0.,ds=0.,z0=ip[2][3]*(texture2D(prof,u).x*2.-1.)+ip[3][3]; bool ag=rd.y<-.0001&&d>-camP.y/rd.y*.999; float j=fract(ign(gl_FragCoord.xy)+fase);
  for(int i=0;i<12;i++){ float fi=float(i); float r=sqrt((fi+.5)/12.)*cz*.017,k=fi*2.4+j*6.28; vec2 o=u+vec2(cos(k)/asp,sin(k))*r+mv*((fi+j)/12.-.5); float di=ag?d:d*z0/(ip[2][3]*(texture2D(prof,o).x*2.-1.)+ip[3][3]); float p=di<d*.9?clamp(abs(1./di-1./max(foco.x,.1))*foco.x*1.3-.10,0.,1.)/max(cz,.02)+mM*.5+.02:1.; p=min(p,1.); s+=min(texture2D(a,o).rgb,vec3(3.))*p; ds+=log2(1.+min(di,900.))*p; w+=p; } c=s/w; d=exp2(ds/w)-1.; } else c=texture2D(a,u).rgb;   // o que está nítido na frente não vaza para o desfoque; a distância também é desfocada (neblina sem recorte)
 float mu=max(dot(rd,solDir),0.); vec3 ar=mix(ceuBaixo,ceuAlto,.42)*1.02+solCor*(.30*pow(mu,6.)+.05);
 if(liga.x>.5){ float dd=min(d,600.); float b=.045; float ry=abs(rd.y)<.0005?.0005:rd.y; float f=nevoa.x*.0042*exp(-b*camP.y)*(1.-exp(-dd*ry*b))/(ry*b); c=mix(c,ar,1.-exp(-f)); c=mix(c,ar*1.12,1.-exp(-bruma(d)*nevoa.y*.075)); }
 vec4 B=texture2D(br,u); c+=B.rgb*.5*liga.y+solCor*B.a*.62*liga.y; c*=expo;
 if(liga.z>.5){ c*=tom; c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); c=mix(c,c*vec3(.96,1.,1.05),(1.-l)*.5); c=mix(c,c*vec3(1.03,1.,.96),l*.6); c=mix(c,c*c*(3.-2.*c),.38); vec2 q=u-.5; c*=1.-dot(q,q)*.62; } else c=aces(c*.92);
 c=pow(max(c,0.),vec3(1./2.2)); gl_FragColor=vec4(c+(ign(gl_FragCoord.xy+fase*61.)-.5)/1023.,1.); }`);
    /* Junção no tempo: cada quadro olha um pouquinho para o lado e soma com o anterior, no lugar certo (câmera e barco acompanhados).
       O passado é cortado pela vizinhança de agora, por isso não deixa fantasma. */
    this.pTempo = passe({ a: { value: null }, h: { value: null }, prof, ip, cw, camP, casco: { value: new THREE.Matrix4() }, vA: { value: new THREE.Matrix4() }, vB: { value: new THREE.Matrix4() }, tela: px, novo: { value: 1 } }, `varying vec2 u; uniform sampler2D a,h,prof; uniform mat4 ip,cw,casco,vA,vB; uniform vec3 camP; uniform vec2 tela; uniform float novo;
vec3 antes(vec2 s){ vec2 p=s*tela,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f; vec2 w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1.,w3=.5*f3-.5*f2,w2=1.-w0-w1-w3,w=w1+w2,m=(c+w2/w)/tela,l=(c-1.)/tela,r=(c+2.)/tela;
 vec4 o=vec4(texture2D(h,vec2(m.x,l.y)).rgb,1.)*(w.x*w0.y)+vec4(texture2D(h,vec2(l.x,m.y)).rgb,1.)*(w0.x*w.y)+vec4(texture2D(h,m).rgb,1.)*(w.x*w.y)+vec4(texture2D(h,vec2(r.x,m.y)).rgb,1.)*(w3.x*w.y)+vec4(texture2D(h,vec2(m.x,r.y)).rgb,1.)*(w.x*w3.y); return max(o.rgb/o.a,0.); }
void main(){ vec3 c=texture2D(a,u).rgb; if(novo>.5){ gl_FragColor=vec4(c,1.); return; } vec2 e=1./tela;
 vec3 v[8]; v[0]=texture2D(a,u+e*vec2(-1,-1)).rgb; v[1]=texture2D(a,u+e*vec2(0,-1)).rgb; v[2]=texture2D(a,u+e*vec2(1,-1)).rgb; v[3]=texture2D(a,u+e*vec2(-1,0)).rgb; v[4]=texture2D(a,u+e*vec2(1,0)).rgb; v[5]=texture2D(a,u+e*vec2(-1,1)).rgb; v[6]=texture2D(a,u+e*vec2(0,1)).rgb; v[7]=texture2D(a,u+e).rgb;
 vec3 m=c,m2=c*c; for(int i=0;i<8;i++){ m+=v[i]; m2+=v[i]*v[i]; } m/=9.; vec3 dv=sqrt(max(m2/9.-m*m,0.))*1.15+.002;
 vec2 s=u; float z=texture2D(prof,u).x; for(int i=0;i<4;i++){ vec2 q=u+e*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.); float y=texture2D(prof,q).x; if(y<z){ z=y; s=q; } }   // o mais perto manda: contorno segue junto
 vec4 p=ip*vec4(s*2.-1.,z*2.-1.,1.); vec3 w=(cw*vec4(p.xyz/p.w,1.)).xyz,b=abs((casco*vec4(w,1.)).xyz-vec3(0.,2.15,0.)); bool nave=b.x<3.3&&b.y<2.75&&b.z<1.4; float k=.1;
 if(!nave){ vec3 r=w-camP; if(w.y<0.){ w=camP+r*(camP.y/-r.y); k=.28; } }
 vec4 q=(nave?vB:vA)*vec4(w,1.); vec2 g=u-(s-(q.xy/q.w*.5+.5)); if(q.w<=0.||any(lessThan(g,vec2(0.)))||any(greaterThan(g,vec2(1.)))){ gl_FragColor=vec4(c,1.); return; }
 vec3 o=antes(g),di=o-m,ra=abs(di/dv); float f=max(ra.x,max(ra.y,ra.z)); if(f>1.) o=m+di/f; k=mix(k,.3,clamp((f-1.5)*.2,0.,1.));
 gl_FragColor=vec4(mix(o,c,k),1.); }`);
    // última passada, na resolução da tela: amplia seguindo os contornos e realça o contraste local (mais onde está macio, nada onde já é forte)
    this.pSai = passe({ a: { value: null }, tela: px, forca: { value: .9 }, t: this.t }, `varying vec2 u; uniform sampler2D a; uniform vec2 tela; uniform float forca,t;
float lz(vec3 c){ return dot(c,vec3(.3,.59,.11)); } float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec2 e=1./tela; vec3 M=texture2D(a,u).rgb,A=texture2D(a,u+e*vec2(-.7,-.7)).rgb,B=texture2D(a,u+e*vec2(.7,-.7)).rgb,C=texture2D(a,u+e*vec2(-.7,.7)).rgb,D=texture2D(a,u+e*.7).rgb;
 float m=lz(M),p=lz(A),q=lz(B),r=lz(C),s=lz(D),mi=min(m,min(min(p,q),min(r,s))),ma=max(m,max(max(p,q),max(r,s))); vec3 c=M; float con=ma-mi;
 if(con>.06){ vec2 d=vec2((r+s)-(p+q),(p+r)-(q+s)); d=clamp(d/(min(abs(d.x),abs(d.y))+max((p+q+r+s)*.03,.01)),-3.,3.)*e; vec3 w=.5*(texture2D(a,u-d*.1667).rgb+texture2D(a,u+d*.1667).rgb),w2=w*.5+.25*(texture2D(a,u-d*.5).rgb+texture2D(a,u+d*.5).rgb); float l=lz(w2); c=mix(M,(l<mi||l>ma)?w:w2,smoothstep(.06,.16,con)); }
 float k=forca*sqrt(clamp(min(mi,1.-ma)/max(ma,.001),0.,1.)); c+=(c-(A+B+C+D)*.25)*k;
 c+=(ign(gl_FragCoord.xy+fract(t)*57.)-.5)/200.; gl_FragColor=vec4(c,1.); }`);
  }
  #em(alvo, mat) { quadro.material = mat; this.R.setRenderTarget(alvo); this.R.render(cenaQ, camQ); }
  /* dpr: resolução da cena. tela: resolução da última passada (a da tela, com reconstrução). */
  tamanho(w, h, dpr, tela = Math.max(dpr, Math.min(globalThis.devicePixelRatio || 1, 2))) {
    if (!w || !h) return; this.w = w; this.h = h; this.dpr = dpr; const R = this.R; R.setPixelRatio(tela); R.setSize(w, h, false); const W = Math.floor(w * dpr), H = Math.floor(h * dpr); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.px = new THREE.Vector2(W, H); this.novo = 1;
    [this.A, this.B, this.E, this.F, this.N, this.R1, this.R2, ...(this.H || []), ...(this.D || []), ...(this.U || [])].forEach((r) => { r?.depthTexture?.dispose(); r?.dispose(); });
    const T = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), o), leve = { ...this.cor, depthBuffer: false }, m16 = { type: meia, depthBuffer: false }, esp = this.poupa ? .34 : .42;
    this.A = T(W, H, { ...this.cor, samples: this.amostras ?? 0, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.B = T(W, H, this.cor); this.E = T(W * esp, H * esp, this.cor);
    this.F = T(W, H, COR10); this.H = [T(W, H, COR10), T(W, H, COR10)]; this.N = T(W / 4, H / 4, { ...m16, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.D = [4, 8, 16, 32].map((k) => T(W / k, H / k, m16)); this.U = [4, 8, 16].map((k) => T(W / k, H / k, k > 4 ? leve : m16)); this.R1 = T(W / 8, H / 8, m16); this.R2 = T(W / 8, H / 8, m16);
  }
  desenha(dt) {
    const { R, cam, cena, fx } = this, tempo = fx.tempo; this.t.value += dt; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.ceu.position.copy(cam.position); this.n = (this.n || 0) + 1; this.mCeu.uniforms.tem.value = fx.nuvens; (this.cauF ||= { value: 1 }).value = fx.causticas; this.sol.castShadow = !!fx.sombras;
    const G = this.G ||= { ip: new THREE.Matrix4(), P: new THREE.Matrix4(), vp: new THREE.Matrix4(), ant: new THREE.Matrix4(), cas: new THREE.Matrix4(), x: new THREE.Matrix4(), esp: new THREE.Matrix4().makeScale(1, -1, 1), pos: V(1e9), pl: new THREE.Plane(), s: V(), d: V(), v4: new THREE.Vector4() }, A = this.mAgua.uniforms, nova = this.novo; this.novo = 0;
    G.ip.copy(cam.projectionMatrixInverse); G.P.copy(cam.projectionMatrix); G.vp.multiplyMatrices(G.P, cam.matrixWorldInverse);
    // sombra num quadro, reflexo no outro: o trabalho pesado se alterna e o ritmo fica igual
    const par = this.n % 2, tudo = this.tudo || nova; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = tudo || !par;
    // equação de onda: 120 passos por segundo, qualquer que seja o ritmo da tela
    this.acO = Math.min(4, (this.acO || 0) + dt * 120); while (this.acO >= 1) { this.acO--; const pg = this.pSim.uniforms.pg.value; this.pSim.uniforms.n.value = Math.min(8, this.pingos.length); this.pingos.splice(0, 8).forEach((q, i) => pg[i].set(...q)); this.pSim.uniforms.a.value = this.simA.texture; this.#em(this.simB, this.pSim);[this.simA, this.simB] = [this.simB, this.simA]; }
    if (fx.espelho && (tudo || par)) {
      const c = this.camE, m = c.projectionMatrix.copy(G.P).elements, l = G.pl; c.matrixWorld.copy(G.esp).multiply(cam.matrixWorld).multiply(G.esp); c.matrixWorldInverse.copy(c.matrixWorld).invert(); A.vpE.value.multiplyMatrices(G.P, c.matrixWorldInverse);
      // corta o que está sob a água inclinando o plano da câmera: sem teste por ponto e sem uma segunda versão de cada material
      l.copy(this.corte[0]).applyMatrix4(c.matrixWorldInverse); const n = l.normal, k = 2 / (n.x * (Math.sign(n.x) + m[8]) / m[0] + n.y * (Math.sign(n.y) + m[9]) / m[5] - n.z + l.constant * (1 + m[10]) / m[14]); m[2] = n.x * k; m[6] = n.y * k; m[10] = n.z * k + 1; m[14] = l.constant * k; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      this.embaixo.visible = false; (this.semReflexo || []).forEach((o) => { o.q = o.visible; o.visible = false; }); R.setRenderTarget(this.E); R.clear(); R.render(cena, c); this.embaixo.visible = true; (this.semReflexo || []).forEach((o) => { o.visible = o.q; }); }
    if (tempo) { const i = this.n % 8 + 1, hal = (b) => { let f = 1, r = 0, k = i; while (k) { f /= b; r += f * (k % b); k = k / b | 0; } return r - .5; }; cam.projectionMatrix.elements[8] += hal(2) * 2 / this.px.x; cam.projectionMatrix.elements[9] += hal(3) * 2 / this.px.y; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    R.setRenderTarget(this.A); R.clear(); R.render(cena, cam);
    this.mCopia.uniforms.a.value = this.A.texture; this.mCopia.uniforms.prof.value = this.A.depthTexture; this.#em(this.B, this.mCopia);
    A.atras.value = this.A.texture; A.prof.value = this.A.depthTexture; A.espelho.value = this.E.texture; A.sim.value = this.simA.texture; A.tela.value.copy(this.px); A.ip.value.copy(cam.projectionMatrixInverse); A.liga.value.set(fx.espelho, fx.refracao, fx.aneis, 1); this.agua.position.set(cam.position.x * .9, 0, cam.position.z * .9 - 6); if (!this.semAgua) R.render(this.cenaAgua, cam);
    cam.projectionMatrix.copy(G.P); cam.projectionMatrixInverse.copy(G.ip);
    const u = (p, o) => { for (const k in o) { const v = p.uniforms[k]; v.value?.isVector2 ? v.value.set(...o[k]) : v.value = o[k]; } return p; }, pt = (r) => [1 / r.width, 1 / r.height];
    const f = this.pFim.uniforms, prof = this.A.depthTexture, { D, U } = this, s = G.s.copy(this.u.solDir.value).multiplyScalar(500).add(cam.position).project(cam), frente = this.u.solDir.value.dot(cam.getWorldDirection(G.d)), fase = tempo ? this.n * .618034 % 1 : 0;
    f.prof.value = prof; f.ip.value.copy(G.ip); f.cw.value.copy(cam.matrixWorld); f.camP.value.copy(cam.position); f.tela.value.copy(this.px);
    if (fx.raios) { const forte = frente > 0 ? Math.min(1, frente * 1.6) * Math.max(0, 1 - Math.max(0, Math.abs(s.x) - 1, Math.abs(s.y) - 1)) : 0, sT = this.pBrilho.uniforms.solT.value.set(s.x * .5 + .5, s.y * .5 + .5, forte); this.pRaio.uniforms.solT.value = sT; this.forteRaio = forte;
      this.#em(D[0], u(this.pBrilho, { a: this.B.texture, prof, e: pt(this.B), asp: this.w / this.h })); for (let i = 1; i < 4; i++) this.#em(D[i], u(this.pDesce, { a: D[i - 1].texture, e: pt(D[i - 1]) }));
      if (forte > 0) { this.#em(this.R1, u(this.pRaio, { a: D[1].texture, k: [.115 / 8, 1] })); this.#em(this.R2, u(this.pRaio, { a: this.R1.texture, k: [.115, .86] })); }
      this.#em(U[2], u(this.pSobe, { a: D[3].texture, b: D[2].texture, r: D[2].texture, e: pt(D[3]), k: [.3, .3] })); this.#em(U[1], u(this.pSobe, { a: U[2].texture, b: D[1].texture, r: D[2].texture, e: pt(U[2]), k: [1, .25] })); this.#em(U[0], u(this.pSobe, { a: U[1].texture, b: D[0].texture, r: this.R2.texture, e: pt(U[1]), k: [1, .15] })); }
    if (fx.neblina) this.#em(this.N, u(this.pNeb, { fase }));
    f.a.value = this.B.texture; f.br.value = U[0].texture; f.neb.value = this.N.texture; f.fase.value = fase; f.liga.value.set(fx.neblina, fx.raios, fx.cinema, 1);
    const p = G.s.copy(this.foco.alvo).project(cam), dz = this.foco.alvo.distanceTo(cam.position); f.foco.value.set(dz, fx.foco ? this.foco.forca : 0, 0, this.foco.raio); f.mov.value.set(p.x * .5 + .5, p.y * .5 + .5, this.foco.borrao.x, this.foco.borrao.y); this.#em(this.F, this.pFim);
    let sai = this.F; if (tempo) { const q = this.pTempo.uniforms, cas = A.casco.value; q.a.value = this.F.texture; q.h.value = this.H[0].texture; q.casco.value.copy(cas); q.vA.value.copy(G.ant); q.vB.value.copy(G.ant).multiply(G.x.copy(G.cas).invert()).multiply(cas); q.novo.value = nova || G.pos.distanceToSquared(cam.position) > 1 ? 1 : 0; this.#em(this.H[1], this.pTempo); this.H.reverse(); sai = this.H[0]; G.ant.copy(G.vp); G.cas.copy(cas); G.pos.copy(cam.position); }
    this.pSai.uniforms.a.value = sai.texture; this.#em(null, this.pSai);
  }
}

/* ---- formas: o loft liga um contorno no outro e faz uma peça lisa ---- */
export function loft(aneis, { fecha = true, tampas = true } = {}) {
  const n = aneis[0].length, pos = [], uv = [], idx = [], L = n + (fecha ? 1 : 0); aneis.forEach((a, i) => { for (let j = 0; j < L; j++) { const p = a[j % n]; pos.push(p.x, p.y, p.z); uv.push(j / (L - 1), i / (aneis.length - 1)); } });
  for (let i = 0; i < aneis.length - 1; i++) for (let j = 0; j < L - 1; j++) { const a = i * L + j, b = a + 1, c = a + L, d = c + 1; idx.push(a, c, b, b, c, d); }
  if (tampas && fecha) [0, aneis.length - 1].forEach((i) => { const m = aneis[i].reduce((s, p) => s.add(p), V()).divideScalar(n), k = pos.length / 3; pos.push(m.x, m.y, m.z); uv.push(.5, i ? 1 : 0); for (let j = 0; j < n; j++) i ? idx.push(k, i * L + j + 1, i * L + j) : idx.push(k, j, j + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (fecha) { const N = g.attributes.normal; for (let i = 0; i < aneis.length; i++) { const a = i * L, b = a + n, v = V().fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } return g;
}
export function tubo(pontos, raios, lados = 10, passos = 24, achata = 1) { const c = new THREE.CatmullRomCurve3(pontos), q = c.computeFrenetFrames(passos), an = []; for (let i = 0; i <= passos; i++) { const k = i / passos, p = c.getPointAt(k), f = k * (raios.length - 1), j = Math.min(raios.length - 2, Math.floor(f)), r = raios[j] + (raios[j + 1] - raios[j]) * (f - j), a = []; for (let l = 0; l < lados; l++) { const t = l / lados * Math.PI * 2; a.push(p.clone().addScaledVector(q.normals[i], Math.cos(t) * r).addScaledVector(q.binormals[i], Math.sin(t) * r * achata)); } an.push(a); } return loft(an); }
export function semente(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fr = (x) => x - Math.floor(x), hv = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
export function ruido(x, y) { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (hv(i, j) * (1 - a) + hv(i + 1, j) * a) * (1 - b) + (hv(i, j + 1) * (1 - a) + hv(i + 1, j + 1) * a) * b; }
export const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * ruido(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; a *= .5; } return s; };
/* troca pedaços do material físico (vento no pano, nado, pele, escamas) */
export function mexe(mat, chave, { uniforms = {}, topoV = '', corpoV = '', topoF = '', corF = '', rugF = '', normalF = '', luzF = '' }) {
  mat.chave = chave; mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, TEXR, uniforms); s.vertexShader = topoV + '\nvarying vec3 pL; varying vec2 uL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pL=position; uL=uv;\n' + corpoV);
    s.fragmentShader = topoF + '\nvarying vec3 pL; varying vec2 uL;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + corF).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rugF).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normalF).replace('#include <opaque_fragment>', luzF + '\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => chave; mat.defines = { ...(mat.defines || {}), USE_UV: '' }; return mat;
}
/* relevo calculado na hora a partir de uma altura */
export const RELEVO = /* glsl */`vec3 relevo(vec3 N,vec3 P,float h,float f){ vec3 a=dFdx(P),b=dFdy(P); vec3 r1=cross(b,N),r2=cross(N,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*f; return normalize(abs(d)*N-g); }`;

/* junta as peças paradas que usam o mesmo material: menos ordens de desenho por quadro */
export function junta(grupo) {
  const por = new Map(); grupo.children.filter((o) => o.isMesh && !o.isInstancedMesh && !o.userData.solto && !o.children.length).forEach((o) => { (por.get(o.material) || por.set(o.material, []).get(o.material)).push(o); });
  por.forEach((l, mat) => { if (l.length < 2) return; const P = [], N = [], U = [], I = []; l.forEach((o) => { o.updateMatrix(); const g = o.geometry.clone().applyMatrix4(o.matrix), b = P.length / 3, n = g.attributes.position.count; for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.normal.array) N.push(v); for (const v of g.attributes.uv.array) U.push(v); const ix = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i); for (const i of ix) I.push(i + b); grupo.remove(o); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; grupo.add(m); });
}
