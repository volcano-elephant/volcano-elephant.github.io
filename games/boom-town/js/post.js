// ---------------------------------------------------------------
// The camera: soft shadows in corners, dust, glow and film colours.
// ---------------------------------------------------------------
import * as THREE from 'three';
const VS = 'varying vec2 uv_; void main(){ uv_=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r, dust) {
    this.r = r; this.dust = dust; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.tri = new THREE.Mesh(new THREE.BufferGeometry(), null); this.tri.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.tri); this.ao = true; this.flash = 0;
    const H = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoA = rt({ type: THREE.UnsignedByteType }); this.aoB = rt({ type: THREE.UnsignedByteType }); this.dustT = rt(); this.bl = [0, 1, 2, 3, 4].map(() => rt()); this.bu = [0, 1, 2, 3].map(() => rt());
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 uv_;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
    const cam = { near: { value: 1 }, far: { value: 1 }, pj: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }; this.u = cam;
    const LZ = 'uniform float near,far; uniform vec2 pj,px; uniform sampler2D dep; float lz(vec2 u){ float d=texture2D(dep,u).x; return near*far/(far-d*(far-near)); }\n';
    this.mAO = mk(LZ + `vec3 vp(vec2 u){ float z=lz(u); return vec3((u*2.-1.)*pj*z,-z); }
      void main(){ vec3 P=vp(uv_); if(-P.z>far*.6){ gl_FragColor=vec4(1.); return; }
        vec3 a=vp(uv_+vec2(px.x,0.))-P,b=P-vp(uv_-vec2(px.x,0.)),c=vp(uv_+vec2(0.,px.y))-P,d=P-vp(uv_-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
        float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, o=0., R=clamp(-P.z*.05,1.6,9.); vec2 sr=R/(-P.z*pj); 
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float an=ph+f*6.2832*2.4; vec3 q=vp(uv_+vec2(cos(an),sin(an))*sr*f*.5)-P; float l=length(q); o+=max(0.,dot(q,n)-.012*-P.z*.12-.02)/(l*l+.02)*l*smoothstep(R,R*.3,l); }
        gl_FragColor=vec4(clamp(1.-o/12.*1.75,0.,1.),clamp(-P.z/far,0.,1.),0.,1.); }`, { ...cam, dep: { value: null } });
    this.mBl = mk(LZ + `uniform sampler2D t; uniform vec2 dir; void main(){ float z=lz(uv_),s=0.,w=0.; for(int i=-3;i<=3;i++){ vec2 u=uv_+dir*float(i); float k=exp(-float(i*i)*.12)*max(0.,1.-abs(lz(u)-z)/(z*.02+.4)); s+=texture2D(t,u).x*k; w+=k; } gl_FragColor=vec4(s/max(w,1e-3),0.,0.,1.); }`, { ...cam, dep: { value: null }, t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mDn = mk(`uniform sampler2D t,du; uniform vec2 q; uniform float first; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)*q; vec3 s=texture2D(t,uv_+o).rgb; if(first>.5){ vec4 d=texture2D(du,uv_+o); s=min(s,vec3(40.))*(1.-d.a)+d.rgb; float l=max(s.r,max(s.g,s.b)); s*=max(0.,l-1.5)/(l+.001); s=s/(1.+l*.05);} c+=s; } gl_FragColor=vec4(c*.25,1.); }`, { t: { value: null }, du: { value: null }, q: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = mk(`uniform sampler2D t,b; uniform vec2 q; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t,uv_+vec2(x,y)*q).rgb*w; } gl_FragColor=vec4(texture2D(b,uv_).rgb+c/16.*.85,1.); }`, { t: { value: null }, b: { value: null }, q: { value: new THREE.Vector2() } });
    this.mOut = mk(`uniform sampler2D t,ao,du,bl; uniform float useAO,flash,time,asp; 
      vec3 agx(vec3 v){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=A*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.17)); v=l+1.36*(v-l); const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return B*v; }
      void main(){ vec3 c=texture2D(t,uv_).rgb; if(useAO>.5) c*=mix(vec3(1.),vec3(.0)+texture2D(ao,uv_).x,.82); vec4 d=texture2D(du,uv_); c=c*(1.-d.a)+d.rgb; c+=texture2D(bl,uv_).rgb*.10; c*=1.+flash; 
        c=agx(c*1.62); c=mix(c,c*c*(3.-2.*c),.22); c=mix(c,c*vec3(1.025,1.,.965),.7); vec2 q=(uv_-.5)*vec2(asp,1.); c*=1.-.20*smoothstep(.45,1.15,length(q)); float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.016; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`, { t: { value: null }, ao: { value: null }, du: { value: null }, bl: { value: null }, useAO: { value: 1 }, flash: { value: 0 }, time: { value: 0 }, asp: { value: 1 } });
  }
  size(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.aoA.setSize(a, b); this.aoB.setSize(a, b); this.dustT.setSize(a, b); this.dust.mat.uniforms.res.value.set(a, b); this.mOut.uniforms.asp.value = w / h;
    this.bl.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.bu.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  pass(m, t) { this.tri.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam, time) {
    const r = this.r, u = this.u, D = this.main.depthTexture; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    u.near.value = cam.near; u.far.value = cam.far; u.pj.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]); u.px.value.set(1 / this.aoA.width, 1 / this.aoA.height);
    if (this.ao) { this.mAO.uniforms.dep.value = D; this.pass(this.mAO, this.aoA); const b = this.mBl.uniforms; b.dep.value = D; b.t.value = this.aoA.texture; b.dir.value.set(1 / this.aoA.width, 0); this.pass(this.mBl, this.aoB); b.t.value = this.aoB.texture; b.dir.value.set(0, 1 / this.aoA.height); this.pass(this.mBl, this.aoA); }
    const d = this.dust.mat.uniforms; d.depth.value = D; d.near.value = cam.near; d.far.value = cam.far; r.setRenderTarget(this.dustT); r.setClearColor(0, 0); r.clear(); if (this.dust.mesh.visible) r.render(this.dust.scene, cam);
    const n = this.mDn.uniforms; let src = this.main.texture; this.bl.forEach((t, i) => { n.t.value = src; n.du.value = this.dustT.texture; n.first.value = i ? 0 : 1; n.q.value.set(.5 / t.width, .5 / t.height); this.pass(this.mDn, t); src = t.texture; });
    let up = this.bl[4]; for (let i = 3; i >= 0; i--) { const v = this.mUp.uniforms; v.t.value = up.texture; v.b.value = this.bl[i].texture; v.q.value.set(1 / up.width, 1 / up.height); this.pass(this.mUp, this.bu[i]); up = this.bu[i]; }
    const o = this.mOut.uniforms; o.t.value = this.main.texture; o.ao.value = this.aoA.texture; o.du.value = this.dustT.texture; o.bl.value = up.texture; o.useAO.value = this.ao ? 1 : 0; o.flash.value = this.flash; o.time.value = time; this.pass(this.mOut, null); r.shadowMap.autoUpdate = sh;
  }
}
