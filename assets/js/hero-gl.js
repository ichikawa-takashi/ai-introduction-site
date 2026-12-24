// =========================================================
// ヒーローの WebGL：ガラスのような立体が浮かび、マウスで傾く
//   - 素材：roughness .35 / metalness .05 / transmission .8 / ior 1.35 / thickness 3.1 / envMapIntensity .2
//   - カメラ：視野角 20 / 露出 1.8 / 環境光 .1 / 平行光 1
//   - ゆれ：周期 7・5・4 秒、幅 1.25・1・.75（大・中・小）
//   - マウス：追従 1 秒 expo.out、傾き 行き .05〜.1 / 戻り -.1
// =========================================================
(() => {
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

// 色はサイトのカラートークンから
const COL = { accent: 0xFF5A1F, deep: 0xE0400A, navy: 0x1F2D5C, cream: 0xF2EDE3, ink: 0x23262E };

// 大・中・小のゆれ（周期・幅）
const SWAY = { lg: { speed: 7, range: 1.25 }, md: { speed: 5, range: 1 }, sm: { speed: 4, range: .75 } };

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
  // 解像度の上限（重さ対策：PC・スマホとも 1 倍。形がやわらかくアンチエイリアスも効くので見た目の差は小さい）
  // 遅い環境では、下の「最初の計測」と「自動調整」でさらに下げる
  let dpr = Math.min(devicePixelRatio, 1);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.8;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, .1, 1000);
  camera.position.set(0, 0, 120);

  // 環境マップ：明るい部屋を簡易的に作って映り込みに使う
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  room.background = new THREE.Color(0xF2EDE3);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [[-30, 25, -20, 30, 6], [30, 20, 10, 20, 8], [0, -30, 20, 40, 4]].forEach(([x, y, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lightMat);
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  });
  const envMap = pmrem.fromScene(room, .04).texture;

  scene.add(new THREE.AmbientLight(0xffffff, .1));
  const dir = new THREE.DirectionalLight(0xffffff, 1);
  dir.position.set(Math.cos(2.65) * 50, Math.sin(5.82) * -50, 40);
  scene.add(dir);

  const mats = [];
  const material = (color) => mats[mats.push(new THREE.MeshPhysicalMaterial({
    color, metalness: .05, roughness: .35,
    transmission: isMobile ? 0 : .8, ior: 1.35, thickness: 3.1,
    envMap, envMapIntensity: isMobile ? .6 : .2, side: THREE.DoubleSide, transparent: true,
  })) - 1];

  // 立体（一般的な形）
  const plus = (s) => {
    const g = new THREE.Group();
    const m = material(0);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s * .32, s * .32), m));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s * .32, s, s * .32), m));
    g.userData.mat = m;
    return g;
  };
  const mesh = (geo, color) => { const m = new THREE.Mesh(geo, material(color)); m.userData.mat = m.material; return m; };
  const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 12, 32);

  // [形, 色, 位置(x,y,z) ※画面幅に対する割合, 大きさ, ゆれ, 回転]
  const defs = [
    // 主役（右側に大きく）
    [() => mesh(capsule(3.2, 6), COL.accent), [.30, .14, 0], 1, 'lg', { x: .2, y: .5, z: .1 }],
    [() => mesh(new THREE.BoxGeometry(7, 7, 7), COL.cream), [.14, -.02, -10], 1, 'md', { x: .5, y: .3, z: 0 }],
    [() => mesh(new THREE.OctahedronGeometry(4.6), COL.navy), [.40, -.16, -6], 1, 'md', { x: 0, y: .6, z: .2 }],
    // 小さい立体（奥行き方向に散らす）
    [() => { const g = plus(3.2); g.userData.mat.color.setHex(COL.deep); return g; }, [.06, .30, -30], 1, 'sm', { x: .3, y: .4, z: .5 }],
    [() => mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), COL.accent), [.46, .34, -40], 1, 'sm', { x: .6, y: .6, z: 0 }],
    [() => mesh(new THREE.ConeGeometry(2, 3.6, 32), COL.cream), [.48, .02, -50], 1, 'sm', { x: .4, y: .2, z: .3 }],
    [() => mesh(new THREE.BoxGeometry(5, 1.2, 1.2), COL.navy), [.22, .34, -20], 1, 'sm', { x: 0, y: .3, z: .6 }],
    [() => { const g = plus(2.6); g.userData.mat.color.setHex(COL.navy); return g; }, [-.02, -.30, -60], 1, 'sm', { x: .2, y: .5, z: .2 }],
    [() => mesh(new THREE.SphereGeometry(1.6, 32, 16), COL.deep), [.28, -.36, -25], 1, 'sm', { x: 0, y: 0, z: 0 }],
    [() => mesh(new THREE.OctahedronGeometry(2), COL.accent), [.02, .40, -90], 1, 'sm', { x: .3, y: .5, z: 0 }],
  ];
  const objs = defs.slice(0, isMobile ? 6 : defs.length).map(([make, pos, scale, sway, rotate], i) => {
    const o = make();
    o.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    scene.add(o);
    return { o, pos, scale: isMobile ? scale * .72 : scale, sway: SWAY[sway], rotate, phase: i * 1.7, base: new THREE.Vector3(), intro: { s: 0 } };
  });

  function layout() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    objs.forEach((d) => {
      // 奥にあるものほど広い範囲に置く
      const dist = camera.position.z - d.pos[2];
      const viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * dist;
      const viewW = viewH * camera.aspect;
      const mx = isMobile ? d.pos[0] * .55 + .12 : d.pos[0];
      d.base.set(mx * viewW, d.pos[1] * viewH + (isMobile ? viewH * .02 : 0), d.pos[2]);
    });
  }
  layout();
  addEventListener('resize', layout);

  // マウス（追従 1 秒 expo.out）
  const mouse = { x: 0, y: 0 };
  const mx = gsap.quickTo(mouse, 'x', { duration: 1, ease: 'expo.out' });
  const my = gsap.quickTo(mouse, 'y', { duration: 1, ease: 'expo.out' });
  addEventListener('pointermove', (e) => {
    mx((e.clientX / innerWidth) * 2 - 1);
    my(-(e.clientY / innerHeight) * 2 + 1);
  });

  // スクロールでカメラが下がる（立体は上へ流れる）
  const scroll = { p: 0 };
  window.ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (self) => { scroll.p = self.progress; },
  });

  // ---- 最初の計測（ローディング画面の裏で行う）----
  // 立体を実寸にして数コマ描き、GPU の処理が終わるまでの時間を測る。
  // 1 コマ 8ms を超えたら透け感（transmission）を切り、まだ重ければ解像度を下げる。
  // 透け感あり・なし両方のシェーダーを先に作っておくので、あとで切り替えても止まらない。
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  // 軽い版：透け感なし・不透明・表面だけ（半透明＋両面だと 1 つの立体を 2 回描くことになる）
  const setLow = (low) => mats.forEach((m) => {
    m.transmission = low ? 0 : (isMobile ? 0 : .8);
    m.envMapIntensity = low || isMobile ? .28 : .2;
    m.transparent = !low; m.side = low ? THREE.FrontSide : THREE.DoubleSide;
    m.needsUpdate = true;
  });
  const bench = (n) => {
    objs.forEach((d) => d.o.scale.setScalar(d.scale));
    renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    return (performance.now() - t0) / n;
  };
  let lowered = isMobile;
  const report = { ms: 0, dpr, low: lowered };
  try {
    if (isMobile) setLow(true);
    else { setLow(true); renderer.compile(scene, camera); setLow(false); }
    renderer.compile(scene, camera);
    let ms = bench(5);
    report.ms0 = +ms.toFixed(1);
    if (ms > 8 && !lowered) { lowered = true; setLow(true); ms = bench(5); }
    if (ms > 8) { dpr = .75; renderer.setPixelRatio(dpr); layout(); ms = bench(3); }
    Object.assign(report, { ms: +ms.toFixed(1), dpr, low: lowered });
  } catch (e) { /* 計測できなくても描画は続ける */ }
  objs.forEach((d) => d.o.scale.setScalar(0));
  renderer.clear();
  window.__heroGL = report;

  let running = false, raf = 0;
  const clock = new THREE.Clock();
  // 自動の画質調整：40 コマの平均が 21ms を超えたら解像度を .2 ずつ下げ、
  // .75 倍まで下げても遅ければ、いちばん重いガラスの透け感（transmission）を切る
  let acc = 0, frames = 0, lastT = 0;
  function adapt(now) {
    // 描き始めの 2 秒は準備で遅くなりやすいので数えない
    if (clock.getElapsedTime() < 2) { lastT = now; return; }
    if (lastT) { acc += Math.min(100, now - lastT); frames++; }
    lastT = now;
    if (frames < 40) return;
    const avg = acc / frames; acc = 0; frames = 0;
    if (avg <= 21) return;
    if (dpr > .8) {
      dpr = Math.max(.75, dpr - .2);
      renderer.setPixelRatio(dpr);
      layout();
    } else if (!lowered) {
      lowered = true;
      setLow(true);
    }
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    adapt(now);
    const t = clock.getElapsedTime();
    camera.position.y = -scroll.p * 30;
    objs.forEach((d) => {
      const { o, sway, rotate } = d;
      const k = (Math.PI * 2) / sway.speed;
      o.position.set(
        d.base.x + Math.cos(t * k * .5 + d.phase) * sway.range * .6,
        d.base.y + Math.sin(t * k + d.phase) * sway.range,
        d.base.z,
      );
      // 回転：1周を 8 × 周期 秒で回す割合
      o.rotation.x += (Math.PI * 2 * rotate.x) / (8 * sway.speed) / 60;
      o.rotation.y += (Math.PI * 2 * rotate.y) / (8 * sway.speed) / 60;
      o.rotation.z += (Math.PI * 2 * rotate.z) / (8 * sway.speed) / 60;
      // マウスで傾く（行き .05〜.1）
      o.rotation.x += (-mouse.y * .1 - (o.userData.sx || 0));
      o.rotation.y += (mouse.x * .1 - (o.userData.sy || 0));
      o.userData.sx = -mouse.y * .1; o.userData.sy = mouse.x * .1;
      o.scale.setScalar(d.scale * d.intro.s);
    });
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; lastT = 0; acc = 0; frames = 0; clock.start(); raf = requestAnimationFrame(tick); } }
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
      return gsap.to(objs.map((d) => d.intro), { s: 1, duration: 1.6, ease: 'expo.out', stagger: .08 });
    },
  };
};
})();
