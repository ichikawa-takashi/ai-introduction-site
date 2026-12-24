// =========================================================
// Support の WebGL：2つの円を立体のリングにする
//   - 円の位置と大きさは DOM の .pl-circle に毎フレーム合わせる（動き自体は main.js の GSAP が担当）
//   - state.settle：0 = 重なって回転している／1 = 正面を向いて止まる（弾む動きはそのまま揺れになる）
//   - 質感はヒーローの立体に合わせる（roughness .35 / metalness .05 / 露出 1.8）
//   - マウス：追従 1 秒 expo.out、傾き .12（ヒーローの .1 を少し強めに）
// =========================================================
(() => {
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const ACCENT = 0xFF5A1F;

window.initSupportGL = async function initSupportGL(canvas, inner, circles, state) {
  const THREE = await import(THREE_URL);
  const { gsap, ScrollTrigger } = window;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.8;

  // 1単位 = 1px の正投影カメラ（DOM の円とぴったり重ねるため）
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -3000, 3000);
  camera.position.z = 1000;
  const scene = new THREE.Scene();

  // 映り込み用の明るい部屋（ヒーローと同じ作り方）
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  room.background = new THREE.Color(0xF2EDE3);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [[-30, 25, -20, 30, 6], [30, 20, 10, 20, 8], [0, -30, 20, 40, 4]].forEach(([x, y, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lightMat);
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  });
  const envMap = pmrem.fromScene(room, .04).texture;

  scene.add(new THREE.AmbientLight(0xffffff, .25));
  const dir = new THREE.DirectionalLight(0xffffff, 1);
  dir.position.set(-.6, .8, 1);
  scene.add(dir);

  // 半径 100 のリング（実際の大きさは毎フレーム scale で合わせる）
  const R = 100;
  const rings = circles.map(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: ACCENT, metalness: .05, roughness: .35, clearcoat: .5, clearcoatRoughness: .3,
      envMap, envMapIntensity: .5,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, 4, 32, 160), mat);
    scene.add(mesh);
    return mesh;
  });
  // 回転の軸と速さ（2つが別々の向きに回る）
  const spinSpeed = [{ x: .9, y: 1.3 }, { x: -1.15, y: .75 }];
  const spin = rings.map((_, i) => ({ x: i * 1.3 + .6, y: i * .9 + .3 }));
  const frozen = rings.map(() => ({ x: 0, y: 0 }));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  let W = 1, H = 1;
  function layout() {
    W = inner.clientWidth; H = inner.clientHeight;
    renderer.setSize(W, H, false);
    camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2;
    camera.updateProjectionMatrix();
  }
  layout();
  new ResizeObserver(layout).observe(inner);

  const mouse = { x: 0, y: 0 };
  const mx = gsap.quickTo(mouse, 'x', { duration: 1, ease: 'expo.out' });
  const my = gsap.quickTo(mouse, 'y', { duration: 1, ease: 'expo.out' });
  addEventListener('pointermove', (e) => {
    mx((e.clientX / innerWidth) * 2 - 1);
    my(-(e.clientY / innerHeight) * 2 + 1);
  });

  let running = false, raf = 0, last = 0, lastKey = '';
  // CSS の線の太さは、毎コマ読まずに大きさが変わったときだけ読む
  let borderW = parseFloat(getComputedStyle(circles[0]).borderTopWidth) || 16;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const box = inner.getBoundingClientRect();
    const s = state.settle;
    circles.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const ring = rings[i];
      // DOM の円の中心と太さに合わせる
      const scale = r.width / el.offsetWidth || 1;
      const bw = borderW * scale;
      const radius = r.width / 2 - bw / 2;
      ring.position.set(r.left + r.width / 2 - box.left - W / 2, -(r.top + r.height / 2 - box.top - H / 2), 0);
      ring.scale.setScalar(radius / R);
      // 重なっている間は回り続け、分かれ始めたらその角度から正面へ戻る
      if (s <= 0) {
        spin[i].x += spinSpeed[i].x * dt; spin[i].y += spinSpeed[i].y * dt;
        frozen[i].x = wrap(spin[i].x); frozen[i].y = wrap(spin[i].y);
      }
      const k = 1 - s;
      const tilt = Math.min(1, Math.max(0, s));
      ring.rotation.set(frozen[i].x * k - mouse.y * .12 * tilt, frozen[i].y * k + mouse.x * .12 * tilt, 0);
      ring.visible = state.visible !== false;
    });
    // 位置・回転が前のコマと同じなら描き直さない
    const key = rings.map((r) => `${r.position.x.toFixed(1)},${r.position.y.toFixed(1)},${r.scale.x.toFixed(3)},${r.rotation.x.toFixed(4)},${r.rotation.y.toFixed(4)}`).join('|') + W + 'x' + H;
    if (key === lastKey) return;
    lastKey = key;
    renderer.render(scene, camera);
  }
  // 線の太さを CSS に合わせるため、太さが変わったときだけ形を作り直す
  let tubeNow = 0;
  function syncTube() {
    const el = circles[0];
    const bw = parseFloat(getComputedStyle(el).borderTopWidth) || 16;
    borderW = bw; lastKey = '';
    const radius = el.offsetWidth / 2 - bw / 2;
    const tube = (bw / 2) / (radius / R);
    if (Math.abs(tube - tubeNow) < .01) return;
    tubeNow = tube;
    rings.forEach((ring) => { ring.geometry.dispose(); ring.geometry = new THREE.TorusGeometry(R, tube, 32, 160); });
  }
  syncTube();
  new ResizeObserver(syncTube).observe(circles[0]);
  // シェーダーを先に作っておく（初めて描くときに止まらないように）
  // compileAsync は GPU 側の準備が終わるのを待つ間、ほかの処理を止めない
  try { await (renderer.compileAsync ? renderer.compileAsync(scene, camera) : renderer.compile(scene, camera)); } catch (e) { /* 描くときに作られる */ }
  // 一度だけ描いて、映り込み用の画像なども GPU に送っておく（画面外なので見えない）
  if (!ScrollTrigger.isInViewport(inner)) { renderer.render(scene, camera); renderer.clear(); }

  function start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(tick); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  // 画面に入っている間だけ描く。inner は main.js で固定（pin）される枠の内側にあり、
  // ScrollTrigger で判定すると終わりの位置が固定の長さだけ手前になる（速くスクロールすると分かれる途中のコマで止まる）。
  // そのため、実際の表示位置で判定する IntersectionObserver を使う
  let inView = ScrollTrigger.isInViewport(inner);
  new IntersectionObserver(([en]) => {
    inView = en.isIntersecting;
    if (inView && !document.hidden) start(); else stop();
  }).observe(inner);
  if (inView) start();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (inView) start();
  });
  return { start, stop };
};
})();
