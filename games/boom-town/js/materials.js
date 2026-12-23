// ---------------------------------------------------------------
// How every surface looks. One "super material" paints concrete,
// brick, metal and glass, so the computer can draw it all in one go.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { N } from './sim.js';

export const TEX = ['0_concrete', '1_brick', '2_plaster', '3_metal', '4_rubble', '5_asphalt', '6_dirt', '7_tiles'];
export const L = { CONCRETE: 0, BRICK: 1, PLASTER: 2, METAL: 3, RUBBLE: 4, ASPHALT: 5, DIRT: 6, TILES: 7, GLASS: 8, CITY: 9, LAMP: 10, PLAIN: 11 };
const SIZE = 1024;

export const uniforms = {
  uAlb: { value: null }, uNor: { value: null }, uCells: { value: null }, uBodies: { value: null },
  uTime: { value: 0 }, uXray: { value: 0 }, uCam: { value: new THREE.Vector3() }, uHeap: { value: null }, uDusty: { value: 0 }, uDrop: { value: 0.45 }, uFade: { value: null },
};

export async function loadTextures(progress) {
  const alb = new Uint8Array(SIZE * SIZE * 4 * TEX.length), nor = new Uint8Array(SIZE * SIZE * 4 * TEX.length);
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d', { willReadFrequently: true });
  let done = 0;
  const get = async (name) => { const im = new Image(); im.src = `tex/${name}.webp`; await im.decode(); done++; progress(done / (TEX.length * 2 + 2)); return im; };
  const jobs = []; TEX.forEach((t, k) => { jobs.push(get(t + '_c').then(im => [im, alb, k]), get(t + '_n').then(im => [im, nor, k])); });
  for (const j of jobs) { const [im, arr, k] = await j; c.drawImage(im, 0, 0); arr.set(c.getImageData(0, 0, SIZE, SIZE).data, k * SIZE * SIZE * 4); }
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, SIZE, SIZE, TEX.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  uniforms.uAlb.value = mk(alb, true); uniforms.uNor.value = mk(nor, false);
  const leaf = new THREE.Texture(await get('leaf')); leaf.colorSpace = THREE.SRGBColorSpace; leaf.generateMipmaps = true; leaf.needsUpdate = true;
  const puff = new THREE.Texture(await get('puff')); puff.premultiplyAlpha = false; puff.generateMipmaps = true; puff.needsUpdate = true;
  return { leaf, puff };
}

// Notes about every room, that the graphics card can read: which falling body, damage, load, when it was placed.
export const CW = 160; export const cellData = new Float32Array(CW * CW * 4);
const cellTex = new THREE.DataTexture(cellData, CW, CW, THREE.RGBAFormat, THREE.FloatType); cellTex.needsUpdate = true; uniforms.uCells.value = cellTex;
export const bodyData = new Float32Array(256 * 3 * 4);
const bodyTex = new THREE.DataTexture(bodyData, 256, 3, THREE.RGBAFormat, THREE.FloatType); uniforms.uBodies.value = bodyTex;
export const touchCells = () => { cellTex.needsUpdate = true; };
export function setBody(k, B) {
  const R = B ? B.R : [1, 0, 0, 0, 1, 0, 0, 0, 1], c = B ? B.com : [0, 0, 0], p = B ? B.p : [0, 0, 0];
  for (let r = 0; r < 3; r++) { const o = (r * 256 + k) * 4; bodyData[o] = R[r * 3]; bodyData[o + 1] = R[r * 3 + 1]; bodyData[o + 2] = R[r * 3 + 2]; bodyData[o + 3] = p[r] - (R[r * 3] * c[0] + R[r * 3 + 1] * c[1] + R[r * 3 + 2] * c[2]); }
  bodyTex.needsUpdate = true;
}
for (let k = 0; k < 256; k++) setBody(k, null);

const VERT_HEAD = /* glsl */`
#ifdef CELLS
attribute float aCell;
uniform sampler2D uCells, uBodies;
#endif
uniform float uTime, uDrop;
mat4 gInst; vec4 gCell;
void cellSetup(){
  gCell = vec4(0.);
  #ifdef USE_INSTANCING
  gInst = instanceMatrix;
  #else
  gInst = mat4(1.);
  #endif
}
#ifdef CELLS
mat4 bodyMat(){
  gCell = texelFetch(uCells, ivec2(int(aCell) % ${CW}, int(aCell) / ${CW}), 0);
  int b = int(gCell.x + .5);
  vec4 r0 = texelFetch(uBodies, ivec2(b,0),0), r1 = texelFetch(uBodies, ivec2(b,1),0), r2 = texelFetch(uBodies, ivec2(b,2),0);
  mat4 m = mat4(r0.x,r1.x,r2.x,0., r0.y,r1.y,r2.y,0., r0.z,r1.z,r2.z,0., r0.w,r1.w,r2.w,1.);
  float t = (uTime - gCell.w) / uDrop;           // new rooms drop in from the crane
  if (t < 0.) m[3].y += 4000.;
  else if (t < 1.) m[3].y += (1.-t)*(1.-t)*14.;
  return m;
}
#endif
`;
const expand = src => src.replace(/#include <([\w]+)>/g, (m, n) => expand(THREE.ShaderChunk[n] || ''));

function patchVertex(shader, extra = '') {
  let v = expand(shader.vertexShader).replace(/\bgl_InstanceID\b/g, 'gl_InstanceID');
  const at = v.indexOf('void main()');
  let head = v.slice(0, at), body = v.slice(at).replace(/\binstanceMatrix\b/g, 'gFull');
  body = body.replace(/void main\(\)\s*{/, `void main() {
    cellSetup(); mat4 gFull = gInst;
    #ifdef CELLS
    gFull = bodyMat() * gInst;
    #endif
    ${extra}`);
  shader.vertexShader = head + VERT_HEAD + 'mat4 gFull_;\n' + body;
}

const VARY = /* glsl */`
varying vec3 vOrig; varying vec3 vOrigN; varying vec3 vLoc; varying vec3 vCamL; flat varying vec4 vCell; flat varying float vMat; flat varying vec4 vSeed;
`;
const NOISE = /* glsl */`
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float edgeV(vec2 p){ vec2 n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 r=g+h22(n+g)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }
`;
const FRAG_HEAD = VARY + NOISE + /* glsl */`
uniform mediump sampler2DArray uAlb, uNor; uniform float uTime, uXray; uniform sampler2D uFade;
vec3 gEmit; float gRough, gMetal, gGlass; vec3 gNorT; vec3 gTx, gTy; vec3 gGlassN;
// looks through a window into a room that is not really there
vec3 roomInside(vec3 P, vec3 ray, float seed, float lit, out float blind){
  vec3 lo=vec3(-3.,-1.62,-5.2), hi=vec3(3.,1.5,0.);
  float half_ = step(.45, h11(seed*7.7)); if(half_>.5){ if(P.x>0.) {lo.x=0.; seed+=3.1;} else hi.x=0.; }
  vec3 inv=1./ray, t0=(lo-P)*inv, t1=(hi-P)*inv, tm=max(t0,t1); float t=min(tm.x,min(tm.y,tm.z)); vec3 H=P+ray*t;
  float s1=h11(seed*3.3+1.), s2=h11(seed*5.1+2.);
  vec3 wall=mix(vec3(.62,.58,.52), s1>.7?vec3(.32,.42,.50):vec3(.60,.50,.40), s2); vec3 c;
  if(t==tm.y){ if(ray.y<0.){ c=mix(vec3(.20,.15,.11),vec3(.26,.27,.30),step(.5,s1)); c*=.85+.15*vn(H.xz*3.); }
    else { c=vec3(.62); vec2 g=abs(fract(H.xz*vec2(.5,.45))-.5); float l=step(g.x,.10)*step(g.y,.34); c=mix(c,vec3(2.6,2.45,2.1)*lit*2.2+.5,l); } }
  else { c=wall; if(t==tm.z){ float d=step(abs(H.x-lo.x-1.1),.42)*step(H.y,.55); c=mix(c,c*.45,d); vec2 q=abs(vec2(H.x-hi.x+1.3,H.y-.15)); c=mix(c,vec3(s2,s1,.4)*.6,step(q.x,.5)*step(q.y,.35)); } }
  // furniture: a desk or sofa half way in
  float tz=(-2.4-1.6*s2-P.z)*inv.z; if(tz>0.&&tz<t){ vec3 D=P+ray*tz; float top=-.75+.25*s1; float b=step(abs(D.x-(lo.x+hi.x)*.5),(hi.x-lo.x)*.32)*step(D.y,top); if(b>.5){ c=mix(vec3(.17,.13,.10),vec3(.13,.15,.19),step(.5,s2)); H=D; } }
  float depth=clamp(-H.z/5.2,0.,1.); c*=mix(1.05,.22,sqrt(depth))*.55 + lit*vec3(1.,.86,.62)*1.1;
  float bh=h11(seed*9.1+floor((P.x+3.)/1.5)*1.7); blind=step(.55,h11(seed*2.3))*step(1.75-bh*2.6,P.y);
  if(blind>.5) c=vec3(.66,.64,.6)*(.72+.2*step(.35,fract(P.y*9.)))*.62;
  return c;
}
vec4 tri(sampler2DArray s, vec2 uv, float l){ return texture(s, vec3(uv,l)); }
`;
const FRAG_COLOR = /* glsl */`
  gEmit=vec3(0.); gGlass=0.; gNorT=vec3(0.,0.,1.); gGlassN=vec3(0.); gMetal=0.; gRough=.9;
  #ifdef CITYFADE
  if(vSeed.w>.5){ float fa=texelFetch(uFade,ivec2(int(vSeed.w+.5),0),0).x; if(fa>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<fa) discard; }
  #endif
  float lay=floor(vMat+.5); vec3 an=abs(vOrigN); vec2 uv; 
  #ifdef HEAP
  an=vec3(0.,1.,0.);
  #endif
  if(an.y>an.x&&an.y>an.z){ uv=vOrig.xz; gTx=vec3(1,0,0); gTy=vec3(0,0,1); } else if(an.x>an.z){ uv=vOrig.zy; gTx=vec3(0,0,1); gTy=vec3(0,1,0); } else { uv=vOrig.xy; gTx=vec3(1,0,0); gTy=vec3(0,1,0); }
  vec3 tint=diffuseColor.rgb; float dmg=vCell.y, sd=vSeed.x;
  if(lay<7.5){
    float sc = lay<.5?1./3.: lay<1.5?1./1.2: lay<2.5?.5: lay<3.5?.5: lay<4.5?1./4.: lay<5.5?.25: lay<6.5?.2: 1./2.4;
    vec2 tuv=uv*sc;
    #ifdef HEAP
    tuv*=1.7;
    #endif
    vec4 a=tri(uAlb,tuv,lay); vec3 n=tri(uNor,tuv,lay).xyz;
    #ifdef DETAIL2
    vec4 a2=tri(uAlb,tuv*.23+.37,lay); float fa=smoothstep(20.,120.,length(vViewPosition)); a=mix(a,a2,.35+.4*fa); n.xy=mix(n.xy,vec2(.5),fa*.5);
    #endif
    if(lay>.5&&lay<1.5) a.rgb=mix(vec3(dot(a.rgb,vec3(.33))),a.rgb,.80); 
    #ifdef HEAP
    { float du=smoothstep(.30,.75,vn(uv*.21)+.25*vn(uv*1.3)); vec3 g3=vec3(dot(a.rgb,vec3(.34))); a.rgb=mix(g3,a.rgb,.42); a.rgb=mix(a.rgb*.92,vec3(.42,.405,.38)*(.8+.4*vn(uv*3.)),du*.38); n.xy=mix(n.xy,vec2(.5),du*.35); }
    #endif
    diffuseColor.rgb=a.rgb*tint; gNorT=vec3(n.xy*2.-1.,1.); gRough=n.z;
    if(lay>2.5&&lay<3.5){ gMetal=.55; gRough=mix(.32,n.z,.7); }
    // large soft stains so that walls do not repeat
    float big=vn(uv*.16+sd*3.)*.5+vn(uv*.045)*.5; diffuseColor.rgb*=.84+.32*big;
    #ifdef CELLS
    if(an.y<.5&&lay<3.) { float run=vn(vec2(uv.x*2.3,uv.y*.12+7.)); diffuseColor.rgb*=1.-.16*smoothstep(.55,.9,run); }
    #endif
  } else if(lay<8.5){
    // glass
    gGlass=1.; vec3 ray=normalize(vLoc-vCamL); if(ray.z>-.02) ray.z=-.02;
    vec2 pane=floor(vec2((vLoc.x+3.)/1.5,(vLoc.y+1.8)/1.8)); float pid=h21(pane+sd*91.7);
    float lit=step(.80,h11(sd*17.3+3.))*(.5+.5*h11(sd*4.4)); float bl; vec3 inside=roomInside(vLoc,ray,sd*37.+1.,lit,bl);
    vec2 w=vec2(vn(uv*.55+pid*9.)-.5,vn(uv*.55+31.+pid*5.)-.5)*.022+(vec2(pid,h11(pid*77.))-.5)*.014; gGlassN=vec3(w,0.);
    gEmit=inside*mix(vec3(1.),tint*1.6,.75); gRough=.035; gMetal=0.; diffuseColor.rgb=tint;
    float brk=dmg*1.7; 
    if(brk>.12){ float e=edgeV(uv*3.1+pid*40.); float hole=step(h21(pane*3.1+sd*7.),brk*1.25-.12)*smoothstep(.05,.10,e+vn(uv*1.4+pid*30.)*.5-.17); gGlass=1.-hole; gEmit=mix(gEmit*(1.-.5*smoothstep(.05,.0,e)*step(.05,brk)),inside*.55,hole); gEmit+=vec3(.35)*smoothstep(.035,.0,e)*(1.-hole)*.5; }
  } else if(lay<9.5){
    // the city around us: windows drawn by maths
    float ty=floor(vSeed.y*4.); vec2 g=vec2(ty<1.?1.6:ty<2.?3.2:ty<3.?2.4:1.5,3.5); vec2 q=uv/g; vec2 id=floor(q), f=fract(q); vec2 fw=fwidth(q)+1e-4;
    float vx=ty<1.?.05:ty<2.?.24:ty<3.?.20:.06, y0=ty<1.?.16:ty<2.?.30:ty<3.?.26:.24; 
    vec2 aa=min(fw,vec2(.5)); float win=smoothstep(vx-aa.x,vx+aa.x,f.x)*smoothstep(vx-aa.x,vx+aa.x,1.-f.x)*smoothstep(y0-aa.y,y0+aa.y,f.y)*smoothstep(.08-aa.y,.08+aa.y,1.-f.y);
    float far=clamp(max(fw.x,fw.y)*1.6,0.,1.); float avg=(1.-2.*vx)*(1.-y0-.08); win=mix(win,avg,far); if(an.y>.5) win=0.;
    float hid=h21(id+vSeed.x*97.); vec4 a=tri(uAlb,uv*.3,ty>1.5&&ty<2.5?1.:0.); vec3 wall=tint*(ty>1.5&&ty<2.5?mix(vec3(dot(a.rgb,vec3(.34))),a.rgb,.55)*1.5:mix(vec3(1.),a.rgb*1.8,.8)); wall*=.85+.3*vn(uv*.08+vSeed.x*9.);
    float rec=smoothstep(.0,.05,f.x-vx)*smoothstep(0.,.10,1.-f.y-.08); vec3 room=mix(vec3(.05,.055,.065),vec3(.30,.28,.24),step(.6,hid)*.6)*mix(rec,1.,far); room=mix(room,vec3(1.1,.8,.45)*.8,step(.955,hid)*(1.-far));
    diffuseColor.rgb=mix(wall,vec3(.02),win); gEmit=room*win*.55+win*vec3(.07,.10,.13); gRough=mix(.85,.07,win); gMetal=0.; gGlass=win*.9; gGlassN=vec3((h22(id+3.)-.5)*.03*(1.-far),0.);
    if(an.y>.5){ diffuseColor.rgb=vec3(.27,.265,.255)*(.7+.5*vn(uv*.3)); }
  } else if(lay<10.5){ gEmit=tint*3.; diffuseColor.rgb=tint; }
  else { gRough=vSeed.z; gMetal=min(1.,vSeed.w); }
  #ifdef CELLS
  if(dmg>.04&&lay<7.5){ float e=edgeV(uv*.75+vn(uv*2.)*.35); float cr=smoothstep(.055*dmg+.012,.0,e)*smoothstep(.95,.35,vn(uv*.4+sd*9.)+1.-dmg*1.6); diffuseColor.rgb*=1.-.8*cr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.48,.45),dmg*.35); }
  if(uXray>0.){ float s=clamp(vCell.z,0.,1.2); vec3 k=s<.35?mix(vec3(.02,.30,.95),vec3(.02,.80,.55),s/.35):s<.7?mix(vec3(.02,.80,.55),vec3(1.,.78,.05),(s-.35)/.35):mix(vec3(1.,.78,.05),vec3(1.,.08,.02),min(1.,(s-.7)/.3));
    float edge=smoothstep(.90,1.,max(abs(vLoc.x)/3.,abs(vLoc.y)/1.8)); diffuseColor.rgb=mix(diffuseColor.rgb,k*.35,uXray*.92); gEmit=mix(gEmit,k*(.42+.5*edge),uXray); gGlass*=1.-uXray*.7; gRough=mix(gRough,.6,uXray); }
  #endif
`;

const stdMats = [];
export function surfaceMaterial({ cells = false, detail2 = false, side = THREE.FrontSide, defines = {} } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side, envMapIntensity: 1 });
  m.defines = { STANDARD: '', ...(cells ? { CELLS: 1 } : {}), ...(detail2 ? { DETAIL2: 1 } : {}), ...defines };
  m.customProgramCacheKey = () => 'surf' + cells + detail2 + JSON.stringify(defines);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    patchVertex(sh, /* glsl */`
      vMat = aMat; vLoc = position; vCell = gCell;
      vOrig = (gInst * vec4(position,1.)).xyz; vOrigN = mat3(gInst) * normal;
      #ifdef CELLS
      vSeed = vec4(fract(sin(aCell*12.9898+4.1)*4375.5453),0.,0.,0.);
      #else
      vSeed = aSeed;
      #ifdef USE_INSTANCING
      vSeed.x = fract(sin(dot(gInst[3].xyz,vec3(12.98,7.23,3.7)))*4375.54);
      #endif
      #endif
      mat4 gW = modelMatrix * gFull; vCamL = transpose(mat3(gW)) * (cameraPosition - gW[3].xyz);
    `);
    sh.vertexShader = sh.vertexShader.replace('void cellSetup', VARY + 'attribute float aMat;\n#ifndef CELLS\nattribute vec4 aSeed;\n#endif\nvoid cellSetup');
    let f = sh.fragmentShader;
    f = f.replace('#include <common>', '#include <common>\n' + FRAG_HEAD);
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough,.03,1.);');
    f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;');
    f = f.replace('#include <normal_fragment_maps>', /* glsl */`
      { 
        // turn the bumps of the texture into the direction of this surface
        vec2 bump = gNorT.xy + gGlassN.xy; 
        vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec3 a0=dFdx(vOrig), a1=dFdy(vOrig);
        vec2 s0=vec2(dot(a0,gTx),dot(a0,gTy)), s1=vec2(dot(a1,gTx),dot(a1,gTy));
        float det=s0.x*s1.y-s1.x*s0.y; if(abs(det)>1e-12){ vec3 T=(q0*s1.y-q1*s0.y)/det, B=(q1*s0.x-q0*s1.x)/det; normal=normalize(normal+normalize(T+1e-9)*bump.x+normalize(B+1e-9)*bump.y); } }`);
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmit;');
    f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(gGlass>0.){ material.specularColor=mix(material.specularColor,vec3(.10)+diffuseColor.rgb*.22,min(1.,gGlass)); }');
    f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=1.-gGlass; reflectedLight.indirectDiffuse*=1.-gGlass; if(gGlass>0.){ float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.); totalEmissiveRadiance*=1.-gGlass*(.18+.8*fr); }');
    sh.fragmentShader = f;
  };
  stdMats.push(m); return m;
}
export function depthMaterial(cells) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.defines = cells ? { CELLS: 1 } : {}; m.customProgramCacheKey = () => 'dep' + cells;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uniforms); patchVertex(sh); };
  return m;
}
