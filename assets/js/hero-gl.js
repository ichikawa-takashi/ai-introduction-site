// =========================================================
// ヒーローの WebGL：マウスとクリックに反応する、等高線入りのブロブ
// =========================================================
(() => {
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const vertexShader = /* glsl */`
uniform float uTime; uniform float uAmp; uniform float uFreq; uniform float uPulse; uniform vec3 uMouse;
varying float vDisp; varying vec3 vNormal; varying vec3 vView;
${NOISE}
float disp(vec3 p){
  float n  = snoise(p * uFreq + vec3(uTime * .22, uTime * .17, -uTime * .12));
  float n2 = snoise(p * uFreq * 2.4 - uTime * .28) * .32;
  float m  = smoothstep(1.5, 0.0, distance(normalize(p), normalize(uMouse))) * .28;
  float r  = uPulse * .32 * sin(dot(normalize(p), normalize(uMouse)) * 10.0 - uTime * 14.0);
  return (n + n2) * uAmp + m + r;
}
void main(){
  vec3 p = position;
  vec3 n = normalize(p);
  float d = disp(p);
  vec3 dp = p + n * d;
  vec3 t = normalize(abs(n.y) > .99 ? cross(n, vec3(1., 0., 0.)) : cross(n, vec3(0., 1., 0.)));
  vec3 b = normalize(cross(n, t));
  float e = .012;
  vec3 p1 = p + t * e; p1 = p1 + normalize(p1) * disp(p1);
  vec3 p2 = p + b * e; p2 = p2 + normalize(p2) * disp(p2);
  vec3 nn = normalize(cross(p1 - dp, p2 - dp));
  if (dot(nn, n) < 0.) nn = -nn;
  vNormal = normalize(normalMatrix * nn);
  vec4 mv = modelViewMatrix * vec4(dp, 1.);
  vView = normalize(-mv.xyz);
  vDisp = d;
  gl_Position = projectionMatrix * mv;
}`;

const fragmentShader = /* glsl */`
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uColC; uniform float uTime;
varying float vDisp; varying vec3 vNormal; varying vec3 vView;
void main(){
  vec3 n = normalize(vNormal);
  float fres = pow(1. - max(dot(n, vView), 0.), 2.4);
  float t = smoothstep(-.32, .42, vDisp);
  vec3 col = mix(uColB, uColA, t);
  vec3 L = normalize(vec3(.5, .9, .8));
  float diff = max(dot(n, L), 0.);
  col *= .62 + .55 * diff;
  vec3 H = normalize(L + vView);
  col += pow(max(dot(n, H), 0.), 70.) * .55;
  // 等高線
  float k = vDisp * 13. + uTime * .06;
  float w = fwidth(k);
  float line = 1. - smoothstep(w * .6, w * 1.8, abs(fract(k) - .5));
  col = mix(col, uColC, line * .9);
  col = mix(col, uColC, fres * .45);
  gl_FragColor = vec4(col, 1.);
}`;

const PALETTES = [
  ['#FF5A1F', '#1F2D5C', '#F2EDE3'],
  ['#1F2D5C', '#FF5A1F', '#F2EDE3'],
  ['#F2EDE3', '#FF5A1F', '#15171C'],
  ['#FF5A1F', '#15171C', '#FFD65C'],
];

window.initHeroGL = async function initHeroGL(canvas, section) {
  const THREE = await import(THREE_URL);
  const gsap = window.gsap;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    canvas.remove();
    return null;
  }
  const isMobile = matchMedia('(max-width: 767px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  camera.position.z = 7;

  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: .3 }, uFreq: { value: 1.05 }, uPulse: { value: 0 },
    uMouse: { value: new THREE.Vector3(0, 0, 1) },
    uColA: { value: new THREE.Color(PALETTES[0][0]) },
    uColB: { value: new THREE.Color(PALETTES[0][1]) },
    uColC: { value: new THREE.Color(PALETTES[0][2]) },
  };
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.3, isMobile ? 32 : 56),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
  );
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);

  const base = { x: 0, y: 0, s: 1 };
  function layout() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const mobile = w < 768;
    const viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    const viewW = viewH * camera.aspect;
    // 英字（左下）にかぶらないよう、右上に置く
    base.x = mobile ? viewW * .16 : viewW * .27;
    base.y = mobile ? viewH * .04 : viewH * .15;
    base.s = mobile ? .58 : Math.min(.95, viewH / 5.2);
  }
  layout();
  addEventListener('resize', layout);

  // マウス
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, speed: 0 };
  let lastX = 0, lastY = 0;
  addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = -(e.clientY / innerHeight) * 2 + 1;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    mouse.speed = Math.min(1, mouse.speed + Math.hypot(dx, dy) / 600);
    lastX = e.clientX; lastY = e.clientY;
  });

  // クリック：波紋＋配色の切り替え
  let pal = 0;
  section.addEventListener('click', (e) => {
    if (e.target.closest('a,button')) return;
    pal = (pal + 1) % PALETTES.length;
    const [a, b, c] = PALETTES[pal].map((h) => new THREE.Color(h));
    gsap.to(uniforms.uColA.value, { r: a.r, g: a.g, b: a.b, duration: 1.2, ease: 'power3.out' });
    gsap.to(uniforms.uColB.value, { r: b.r, g: b.g, b: b.b, duration: 1.2, ease: 'power3.out' });
    gsap.to(uniforms.uColC.value, { r: c.r, g: c.g, b: c.b, duration: 1.2, ease: 'power3.out' });
    gsap.fromTo(uniforms.uPulse, { value: 1 }, { value: 0, duration: 2.2, ease: 'power2.out' });
    gsap.fromTo(group.scale, { x: base.s * 1.18, y: base.s * .86, z: base.s }, { x: base.s, y: base.s, z: base.s, duration: 1.6, ease: 'elastic.out(1, .35)' });
  });

  // スクロールで奥へ沈む
  const scroll = { p: 0 };
  window.ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (self) => { scroll.p = self.progress; },
  });

  const intro = { s: 0 };
  let running = false, raf = 0;
  const clock = new THREE.Clock();
  function tick() {
    raf = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    mouse.x += (mouse.tx - mouse.x) * .06;
    mouse.y += (mouse.ty - mouse.y) * .06;
    mouse.speed *= .95;
    uniforms.uAmp.value += ((.28 + mouse.speed * .35) - uniforms.uAmp.value) * .08;
    uniforms.uMouse.value.set(mouse.x * 1.4, mouse.y * 1.4, 1);

    const s = base.s * intro.s * (1 + scroll.p * .6);
    if (!gsap.isTweening(group.scale)) group.scale.setScalar(s);
    group.position.set(base.x + mouse.x * .25 - scroll.p * base.x, base.y + mouse.y * .18 - scroll.p * 1.2, 0);
    mesh.rotation.y = t * .12 + mouse.x * .5;
    mesh.rotation.x = -mouse.y * .35;
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; clock.start(); tick(); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  window.ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom top', onToggle: (self) => (self.isActive ? start() : stop()) });
  start();
  // タブが裏にある間は描画しない
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (window.ScrollTrigger.isInViewport(section)) start();
  });

  return {
    // オープニングで呼ぶ
    reveal() {
      return gsap.to(intro, { s: 1, duration: 2, ease: 'elastic.out(1, .45)' });
    },
  };
}
})();
