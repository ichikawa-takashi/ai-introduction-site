// =========================================================
// AI業務改善支援のご案内 — メインスクリプト
// GSAP + ScrollTrigger / Lenis / three.js / Matter.js
// =========================================================

(() => {
const html = document.documentElement;
const { gsap, ScrollTrigger, Lenis } = window;

// CDN が読めなかったときは、演出なしで本体を見せる
if (!gsap || !ScrollTrigger) {
  html.classList.remove('is-loading');
  const l = document.getElementById('loading');
  if (l) l.style.display = 'none';
} else {
gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 画面に入っている間だけ true になるフラグ
function watchVisible(el, margin = '100px') {
  const state = { on: false };
  new IntersectionObserver(([en]) => { state.on = en.isIntersecting; }, { rootMargin: margin }).observe(el);
  return state;
}
// オープニングが終わってから、ブラウザの手すきの時間に処理する（スクロール中に重い準備をしないため）
// スクロールが 1.2 秒以上止まっているときだけ実行し、スクロール中なら待ち直す
let lastScrollAt = 0;
addEventListener('scroll', () => { lastScrollAt = performance.now(); }, { passive: true });
const whenIdle = (fn, delay = 4500) => {
  const tryRun = () => {
    if (document.documentElement.classList.contains('is-loading') || performance.now() - lastScrollAt < 1200) { setTimeout(tryRun, 600); return; }
    if (window.requestIdleCallback) {
      requestIdleCallback((dl) => { if (performance.now() - lastScrollAt < 1200 || dl.timeRemaining() < 8) setTimeout(tryRun, 600); else fn(); }, { timeout: 2000 });
    } else fn();
  };
  setTimeout(tryRun, delay);
};
// 必要になってから外部スクリプトを読み込む
const loadScript = (src) => new Promise((res, rej) => {
  const sc = document.createElement('script');
  sc.src = src; sc.async = true; sc.onload = res; sc.onerror = rej;
  document.head.appendChild(sc);
});
const safe = (name, fn) => { try { return fn(); } catch (e) { console.error(`[${name}]`, e); } };

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

// ---------------------------------------------------------
// 文字分割（英数字は単語ごとにまとめて、途中で改行しないようにする）
// ---------------------------------------------------------
function split(el) {
  if (el._chars) return el._chars;
  const chars = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const text = n.textContent;
        if (!text.trim()) { if (/\n/.test(text)) n.remove(); return; }
        const frag = document.createDocumentFragment();
        const re = /([A-Za-z0-9.,'’%@\-]+)|(\s+)|([\s\S])/gu;
        let m;
        while ((m = re.exec(text))) {
          if (m[2]) { frag.appendChild(document.createTextNode(' ')); continue; }
          const word = m[1] || m[3];
          const w = document.createElement('span');
          w.className = 'w';
          for (const c of word) {
            const o = document.createElement('span'); o.className = 'ch';
            const i = document.createElement('span'); i.className = 'ch-i'; i.textContent = c;
            o.appendChild(i); w.appendChild(o); chars.push(i);
          }
          frag.appendChild(w);
        }
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR' && n.tagName.toLowerCase() !== 'svg') {
        walk(n);
      }
    });
  };
  walk(el);
  el._chars = chars;
  return chars;
}

// ---------------------------------------------------------
// スムーズスクロール
// ---------------------------------------------------------
let lenis = null;
safe('lenis', () => {
  if (reduce || !Lenis) return;
  lenis = new Lenis({ lerp: .1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
});
function scrollToEl(el) {
  if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)) });
  else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}

// ---------------------------------------------------------
// セクションごとのテーマ（背景色・文字色）とスクロール進捗
// ---------------------------------------------------------
function setTheme(t) {
  const b = document.body;
  if (b.classList.contains(`theme-${t}`)) return;
  b.classList.remove('theme-cream', 'theme-ink', 'theme-accent');
  b.classList.add(`theme-${t}`);
}
safe('theme', () => {
  const themed = $$('[data-theme]');
  themed.forEach((sec, i) => {
    ScrollTrigger.create({
      trigger: sec, start: sec.dataset.themeStart || 'top 55%', end: 'bottom 55%',
      onEnter: () => setTheme(sec.dataset.theme),
      onEnterBack: () => setTheme(sec.dataset.theme),
      onLeaveBack: () => i > 0 && setTheme(themed[i - 1].dataset.theme),
    });
  });
  const bar = $('#progress');
  // 読み進み具合のバー：GPU の層で伸ばす（2D の transform だと毎コマ画面の描き直しが起きる）
  if (bar) {
    gsap.set(bar, { scaleX: 0, force3D: true });
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { bar.style.transform = `translate3d(0,0,0) scaleX(${s.progress.toFixed(4)})`; } });
  }
});

// ---------------------------------------------------------
// カーソル
// ---------------------------------------------------------
safe('cursor', () => {
  if (!fine || reduce) return;
  html.classList.add('has-cursor');
  const cur = $('#cursor'), dot = $('.cur-dot'), ring = $('.cur-ring'), label = $('.cur-label');
  gsap.set([dot, ring], { x: -100, y: -100 });
  const dx = gsap.quickTo(dot, 'x', { duration: .12 }), dy = gsap.quickTo(dot, 'y', { duration: .12 });
  const rx = gsap.quickTo(ring, 'x', { duration: .55, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: .55, ease: 'power3' });
  addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-cursor-label],a,button,[data-cursor-hover]');
    cur.classList.remove('is-label', 'is-hover');
    if (!el) return;
    if (el.dataset.cursorLabel) { label.textContent = el.dataset.cursorLabel; cur.classList.add('is-label'); }
    else cur.classList.add('is-hover');
  });
  document.documentElement.addEventListener('pointerleave', () => gsap.set([dot, ring], { x: -100, y: -100 }));
});

// ---------------------------------------------------------
// メニュー
// ---------------------------------------------------------
const menu = $('#menu'), menuBtn = $('#menuBtn'), menuLabel = $('#menuLabel');
let menuOpen = false;
function openMenu() {
  menuOpen = true;
  menu.classList.add('is-open');
  menuBtn.setAttribute('aria-expanded', 'true');
  menuLabel.textContent = 'Close';
  lenis?.stop();
  gsap.to(menu, { clipPath: 'inset(0 0 0% 0)', duration: .9, ease: 'expo.inOut' });
  gsap.fromTo('.menu-link', { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: .05, duration: 1, ease: 'expo.out', delay: .35 });
}
function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  menuBtn.setAttribute('aria-expanded', 'false');
  menuLabel.textContent = 'Menu';
  gsap.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: .8, ease: 'expo.inOut', onComplete: () => menu.classList.remove('is-open') });
  lenis?.start();
}
menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const t = $(a.getAttribute('href'));
  if (!t) return;
  e.preventDefault();
  closeMenu();
  setTimeout(() => scrollToEl(t), menuOpen ? 0 : 50);
}));

// ---------------------------------------------------------
// マーキー（スクロールの向きと速さに反応）
// ---------------------------------------------------------
safe('marquee', () => {
  const tpl = $('#mqText');
  $$('[data-marquee]').forEach((m) => {
    const track = $('.mq-track', m);
    const dir = +m.dataset.dir || 1;
    const group = document.createElement('div');
    group.className = 'mq-group';
    track.appendChild(group);
    do { group.appendChild(tpl.content.cloneNode(true)); } while (group.offsetWidth < m.offsetWidth && group.children.length < 60);
    track.appendChild(group.cloneNode(true));
    let gw = group.offsetWidth, x = 0, skew = 0;
    const vis = watchVisible(m);
    addEventListener('resize', () => { gw = group.offsetWidth; });
    gsap.ticker.add((_, dt) => {
      if (!vis.on) return;
      const v = lenis ? lenis.velocity : 0;
      const sd = lenis && lenis.direction ? lenis.direction : 1;
      x -= (.9 + Math.min(Math.abs(v), 60) * .35) * dir * sd * (dt / 16.7);
      x = gsap.utils.wrap(-gw, 0, x);
      skew += (gsap.utils.clamp(-12, 12, -v * .5 * dir) - skew) * .1;
      track.style.transform = `translate3d(${x}px,0,0) skewX(${skew}deg)`;
    });
  });
});

// ---------------------------------------------------------
// 文字の出現・フェード・クリップ・パララックス
// ---------------------------------------------------------
safe('reveals', () => {
  // ヒーローの英字はオープニングで出すので、ここでは分割だけ
  $$('.hero-line').forEach((l) => gsap.set(split(l), { y: 0, yPercent: 110 }));

  // 見出し：文字が上から手前に倒れるように出る
  // y −80%・rotateX −90° → 0、.9s、文字の間隔 .024s
  // （見出し全体へのぼかしは毎コマ描き直しになり重いので使わない。transform と opacity だけで動かす）
  $$('[data-split]').forEach((el) => {
    const chars = split(el);
    if (reduce) return;
    gsap.fromTo(chars, { y: '-80%', rotateX: -90, opacity: 0, transformPerspective: 600, force3D: true }, {
      y: '0%', rotateX: 0, opacity: 1, duration: .9, ease: 'power4.out',
      stagger: Math.min(.024, .7 / chars.length),
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  $$('[data-reveal]').forEach((el) => {
    if (reduce) return;
    const targets = el.dataset.reveal === 'stagger' ? [...el.children] : el;
    gsap.from(targets, { y: 50, opacity: 0, duration: 1.15, ease: 'power3.out', stagger: .12, scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  // 写真：外枠で切り抜き、中の枠を下からせり上げる（transform だけなので GPU で動き、描き直しが起きない）
  // 中の枠 yPercent 100 → 0（1.5s power3.out）、写真 scale 1.45 → 1.2（1.9s power2.out）
  $$('[data-clip]').forEach((el) => {
    if (reduce) return;
    const inner = $('.clip-in', el) || el;
    const img = $('img', el);
    gsap.set(inner, { yPercent: 100, force3D: true, willChange: 'transform' });
    if (img) gsap.set(img, { scale: 1.45, force3D: true });
    ScrollTrigger.create({
      trigger: el, start: 'top 85%', once: true,
      onEnter: () => {
        gsap.to(inner, { yPercent: 0, duration: 1.5, ease: 'power3.out', onComplete: () => gsap.set(inner, { clearProps: 'willChange' }) });
        if (img) gsap.to(img, { scale: 1.2, duration: 1.9, ease: 'power2.out' });
      },
    });
  });

  $$('[data-parallax]').forEach((el) => {
    if (reduce) return;
    gsap.set(el, { willChange: 'transform', force3D: true });
    gsap.fromTo(el, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.closest('[data-clip]') || el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // 数字のカウントアップ
  $$('[data-count]').forEach((el) => {
    const n = +el.dataset.count;
    const o = { v: 0 };
    const fmt = () => { el.textContent = Math.round(o.v).toLocaleString('en-US'); };
    if (reduce) { o.v = n; fmt(); return; }
    ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: () => gsap.to(o, { v: n, duration: 2.2, ease: 'expo.out', onUpdate: fmt }),
    });
  });

  // About：スクロールに合わせて文字が塗られていく
  $$('[data-fill]').forEach((el) => {
    const chars = split(el);
    if (reduce) return;
    gsap.fromTo(chars, { opacity: .22 }, {
      opacity: 1, ease: 'none', stagger: .05,
      scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 42%', scrub: 1 },
    });
  });

  // ヒーローの英字の行を、スクロールで左右にずらす
  if (!reduce) {
    [['1', -.1], ['2', .05], ['3', .14]].forEach(([k, f]) => {
      gsap.to(`[data-hero-line="${k}"]`, { x: () => innerWidth * f, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
    });
  }
});

// ---------------------------------------------------------
// 英字の太さ：スクロールが速いほど細くなり、止まると戻る（可変フォント）
// 基準 800 から「速さ × 17」だけ細く（下限 380）、追従 0.18
// ---------------------------------------------------------
safe('proximity', () => {
  if (reduce) return;
  const BASE = 800, MIN = 380, K = 17;
  const fv = (g) => `'wdth' 125, 'wght' ${Math.round(g)}`;
  const vis = new Set();
  let lastY = scrollY, v = 0, cur = BASE, last = BASE;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { vis.add(e.target); e.target.style.fontVariationSettings = fv(cur); }
    else vis.delete(e.target);
  }));
  $$('[data-prox]').forEach((el) => io.observe(el));
  gsap.ticker.add(() => {
    const y = scrollY;
    v += (Math.abs(y - lastY) - v) * .2;
    lastY = y;
    cur += (Math.max(MIN, BASE - v * K) - cur) * .18;
    // 重さ対策：太さは 20 刻みで変わったときだけ書き換える（毎コマの文字の組み直しを減らす）
    const q = Math.round(cur / 20) * 20;
    if (q === last) return;
    last = q;
    const str = fv(q);
    vis.forEach((el) => { el.style.fontVariationSettings = str; });
  });
});

// ---------------------------------------------------------
// Numbers：固定した画面で、スクロールの進み具合に合わせて数字を切り替える
// 段階 0・25・50・75%、切り替えは CSS の 0.7s
// ---------------------------------------------------------
safe('numbers', () => {
  const sec = $('#numbers'), item = $('.nm-item', sec);
  const RATIOS = [0, .25, .5, .75];
  const items = $$('.nm-list li', sec);
  let cur = -1;
  const apply = (st) => {
    if (st === cur) return;
    cur = st;
    item.dataset.stage = st;
    items.forEach((li, i) => {
      li.classList.toggle('is-active', i === st);
      const b = $('button', li);
      if (i === st) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  };
  const st = ScrollTrigger.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => {
      const p = self.progress;
      apply(p >= RATIOS[3] ? 3 : p >= RATIOS[2] ? 2 : p >= RATIOS[1] ? 1 : 0);
    },
  });
  apply(0);
  // 左の項目を押すと、その段階の位置まで移動する
  items.forEach((li, i) => $('button', li).addEventListener('click', () => {
    const y = st.start + (st.end - st.start) * RATIOS[i] + (i ? 3 : 0);
    if (lenis) lenis.scrollTo(y, { duration: 1 }); else scrollTo({ top: y, behavior: 'smooth' });
  }));
});

// ---------------------------------------------------------
// Difference：デメリットに手描きの線
// 1.2s をなめらかに描く（コマ送りはかくついて見えるのでやめた）。スマホと動きを減らす設定では最初から表示
// ---------------------------------------------------------
safe('difference', () => {
  const still = reduce || innerWidth < 768;
  $$('.scribble path').forEach((p) => {
    if (still) { p.style.strokeDashoffset = 0; return; }
    gsap.to(p, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', scrollTrigger: { trigger: p.closest('li'), start: 'top 82%' } });
  });
});

// ---------------------------------------------------------
// Service：固定した画面で、工程の柱が下から伸びる
// ---------------------------------------------------------
safe('service', () => {
  // 柱の上を渡る1本の線：絡まった線（現状）→ 波（提案）→ まっすぐ（使えるまで）
  // スクロールに合わせて線が左から右へ描かれる
  const box = $('.pc-cards'), path = $('.pc-line-path'), tip = $('.pc-line-tip');
  const st = { p: reduce ? 1 : 0 };
  let len = 0;
  const draw = () => {
    if (!len) return;
    path.style.strokeDashoffset = 1 - st.p;
    const pt = path.getPointAtLength(len * st.p);
    tip.setAttribute('cx', pt.x.toFixed(1));
    tip.setAttribute('cy', pt.y.toFixed(1));
    tip.style.opacity = st.p > .003 ? 1 : 0;
  };
  const build = () => {
    const W = box.clientWidth, H = box.clientHeight;
    if (W < 10 || H < 10 || getComputedStyle(path.ownerSVGElement).display === 'none') return;
    path.ownerSVGElement.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const s = W / 3, cy = H * .44, pts = [];
    // 1本目の柱：ループしながら進む。両端は線の高さに戻し、大きさは不ぞろいにする
    const N1 = 420, loops = 5.5, x0 = s * .08, l1 = s * .86;
    for (let i = 0; i <= N1; i++) {
      const t = i / N1, a = t * loops * Math.PI * 2;
      const r = H * .12 * Math.sin(Math.PI * t) ** .6 * (.72 + .28 * Math.sin(t * 19 + 1));
      pts.push([x0 + t * l1 + r * Math.sin(a), cy - r * (1 - Math.cos(a))]);
    }
    // 2本目の柱：波がだんだん小さくなる
    const N2 = 160;
    for (let i = 0; i <= N2; i++) {
      const u = i / N2;
      pts.push([s + u * s, cy + H * .06 * (1 - u) ** 1.4 * Math.sin(u * 3.5 * Math.PI * 2)]);
    }
    // 3本目の柱：まっすぐ
    pts.push([W - s * .1, cy]);
    path.setAttribute('d', `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`);
    len = path.getTotalLength();
    draw();
  };
  new ResizeObserver(build).observe(box);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
    const cards = $$('.pc-card');
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.pc-area', start: 'top top', end: 'bottom bottom', scrub: 1 } });
    cards.forEach((c, i) => {
      tl.fromTo(c, { clipPath: `inset(${82 + i * 6}% 0% 0% 0%)` }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', duration: 1 }, i * .35);
    });
    tl.to(st, { p: 1, ease: 'none', duration: 1.7, onUpdate: draw }, 0);
  });
});

// ---------------------------------------------------------
// Case：動画の窓が広がる／見えたら再生／時間のメーターが縮む
// 動画は「音声なしのプレビュー」で自動再生し、
// 中央のボタンで「最初から・音声付き」に切り替える。見始めたら下に操作バーを出す。
// ---------------------------------------------------------
safe('cases', () => {
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
    restart: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };
  const fmt = (s) => {
    if (!isFinite(s)) return '--:--';
    s = Math.floor(s);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const players = [];

  $$('[data-media]').forEach((m) => {
    const v = $('video', m);
    if (!reduce) {
      // 窓が広がる：clip-path だと動画の1コマごとに枠ごと描き直しになり重いので、枠を 0.8 → 1 倍に拡大する（transform のみ）
      gsap.fromTo(m, { scale: .8, force3D: true }, { scale: 1, ease: 'none', scrollTrigger: { trigger: m, start: 'top 95%', end: 'center 55%', scrub: 1 } });
      gsap.fromTo(v, { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'center 55%', scrub: 1 } });
    }

    // 操作UIを組み立てる
    m.insertAdjacentHTML('beforeend', `
      <button type="button" class="vp-start" data-cursor-label="Sound ON">
        <span class="vp-start-pill">${ICON.play}<span class="vp-start-text">音声付きで最初から見る</span></span>
        <span class="vp-start-note">いまは音声なしのプレビューです</span>
      </button>
      <div class="vp-bar" data-cursor-hover>
        <button type="button" class="vp-btn vp-toggle" aria-label="一時停止">${ICON.pause}</button>
        <button type="button" class="vp-btn vp-restart" aria-label="最初から再生">${ICON.restart}</button>
        <input class="vp-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="再生位置">
        <span class="vp-time">0:00 / --:--</span>
        <button type="button" class="vp-btn vp-mute" aria-label="音声をオフにする">${ICON.sound}</button>
      </div>`);
    const start = $('.vp-start', m), startText = $('.vp-start-text', m), note = $('.vp-start-note', m);
    const toggle = $('.vp-toggle', m), restart = $('.vp-restart', m), seek = $('.vp-seek', m), time = $('.vp-time', m), mute = $('.vp-mute', m);
    const p = { m, v };
    players.push(p);

    // 音声付きで再生するときは、ほかの音声付き動画を止める（同時に鳴らさない）
    const solo = () => players.forEach((o) => {
      if (o !== p && !o.v.muted && !o.v.paused) { o.m.dataset.userPaused = '1'; o.v.pause(); }
    });
    const playWithSound = (fromStart) => {
      m.classList.add('is-engaged');
      m.classList.remove('is-ended');
      delete m.dataset.userPaused;
      v.loop = false;
      v.muted = false;
      if (fromStart) v.currentTime = 0;
      solo();
      v.play().catch(() => {});
    };

    // 表示の更新
    const paint = () => {
      const d = v.duration, ratio = d ? v.currentTime / d : 0;
      if (!seek.dataset.drag) seek.value = Math.round(ratio * 1000);
      seek.style.setProperty('--p', `${ratio * 100}%`);
      time.textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
    };
    const paintPlay = () => {
      toggle.innerHTML = v.paused ? ICON.play : ICON.pause;
      toggle.setAttribute('aria-label', v.paused ? '再生' : '一時停止');
    };
    const paintMute = () => {
      mute.innerHTML = v.muted ? ICON.mute : ICON.sound;
      mute.setAttribute('aria-label', v.muted ? '音声をオンにする' : '音声をオフにする');
    };
    const onMeta = () => {
      note.textContent = `いまは音声なしのプレビューです（全${fmt(v.duration)}）`;
      paint();
    };
    v.addEventListener('loadedmetadata', onMeta);
    if (v.readyState >= 1) onMeta(); // スクリプトより先に読み込みが済んでいた場合
    v.addEventListener('timeupdate', paint);
    v.addEventListener('play', () => { m.classList.remove('is-ended'); paintPlay(); });
    v.addEventListener('pause', paintPlay);
    v.addEventListener('volumechange', paintMute);
    v.addEventListener('ended', () => {
      m.classList.add('is-ended');
      startText.textContent = 'もう一度 最初から見る';
      paintPlay();
    });

    // 画面に入ったら再生、外れたら止める（見終わった動画と、自分で止めた動画はそのまま）
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting) {
        if (!m.dataset.userPaused && !m.classList.contains('is-ended')) v.play().catch(() => {});
      } else v.pause();
    }, { threshold: .35 }).observe(m);

    // 中央のボタン：最初から音声付きで再生
    start.addEventListener('click', () => playWithSound(true));

    // 動画そのものをクリック：見始めたあとは再生／一時停止
    m.addEventListener('click', (e) => {
      if (e.target.closest('.vp-start, .vp-bar')) return;
      if (!m.classList.contains('is-engaged')) { playWithSound(true); return; }
      if (v.paused) playWithSound(false);
      else { m.dataset.userPaused = '1'; v.pause(); }
    });

    // 操作バー
    toggle.addEventListener('click', () => {
      if (v.paused) playWithSound(m.classList.contains('is-ended'));
      else { m.dataset.userPaused = '1'; v.pause(); }
    });
    restart.addEventListener('click', () => playWithSound(true));
    mute.addEventListener('click', () => {
      v.muted = !v.muted;
      if (!v.muted) solo();
    });
    seek.addEventListener('pointerdown', () => { seek.dataset.drag = '1'; });
    const endDrag = () => { delete seek.dataset.drag; };
    seek.addEventListener('pointerup', endDrag);
    seek.addEventListener('change', endDrag);
    seek.addEventListener('input', () => {
      if (!isFinite(v.duration)) return;
      v.currentTime = (seek.value / 1000) * v.duration;
      if (v.currentTime < v.duration - .3) m.classList.remove('is-ended');
      paint();
    });
  });

});

// ---------------------------------------------------------
// ヒーロー：マウスの軌跡にキャラクターが現れ、縮みながら消える（文字の後ろ）
// 115px 動くごとに1枚、位置の追従 .1、.8s expo.out で移動、.45s 後に .9s で消えつつ .25 まで縮む
// ---------------------------------------------------------
safe('trail', () => {
  const hero = $('#top'), layer = $('#heroTrail');
  if (!fine || reduce || !layer) return;
  const srcs = [['mini-icchy-laugh', 360, 357], ['mini-kawacchi-wink', 360, 281], ['mini-kawacchi-smile', 360, 292], ['mini-duo-heads', 360, 231]];
  const imgs = [];
  for (let k = 0; k < 2; k++) srcs.forEach(([n, w, h]) => {
    const im = new Image();
    im.src = `assets/img/${n}.webp`; im.alt = ''; im.decoding = 'async';
    im.className = 'trail-img'; im.dataset.r = h / w;
    layer.appendChild(im); imgs.push(im);
  });
  const size = () => Math.round(Math.min(170, Math.max(110, innerWidth * .1)));
  let mx = 0, my = 0, cx = 0, cy = 0, lx = 0, ly = 0, idx = 0, z = 1, inside = false, primed = false;
  const vis = watchVisible(hero, '0px');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top; inside = true;
    if (!primed) { cx = lx = mx; cy = ly = my; primed = true; }
  });
  hero.addEventListener('pointerleave', () => { inside = false; });
  gsap.ticker.add(() => {
    if (!vis.on || !primed) return;
    cx += (mx - cx) * .1; cy += (my - cy) * .1;
    if (!inside || Math.hypot(mx - lx, my - ly) < 115) return;
    lx = mx; ly = my;
    const im = imgs[idx]; idx = (idx + 1) % imgs.length;
    const w = size(), h = w * im.dataset.r;
    gsap.killTweensOf(im);
    gsap.timeline()
      .set(im, { width: w, opacity: 1, scale: 1, zIndex: ++z, x: cx - w / 2, y: cy - h / 2 })
      .to(im, { duration: .8, ease: 'expo.out', x: mx - w / 2, y: my - h / 2 }, 0)
      .to(im, { duration: .9, ease: 'power1.out', opacity: 0 }, .45)
      .to(im, { duration: .9, ease: 'quint.out', scale: .25 }, .45);
  });
});

// ---------------------------------------------------------
// Case の動画：マウスを乗せると枠が少し縮み、中の動画が膨らんでマウスと逆に動く
// 枠 .975・中 1.05、中 ±1.8%・枠 ±.9%、.75s
// ---------------------------------------------------------
safe('mediaHover', () => {
  if (!fine || reduce) return;
  const D = .75, E = 'power3.out';
  $$('.case-media').forEach((m) => {
    const v = $('video', m);
    if (!v) return;
    const q = (el, p) => gsap.quickTo(el, p, { duration: D, ease: E });
    const vx = q(v, 'xPercent'), vy = q(v, 'yPercent'), fx = q(m, 'xPercent'), fy = q(m, 'yPercent');
    m.addEventListener('mouseenter', () => {
      gsap.to(m, { scale: .975, duration: 1, ease: 'power1.out', overwrite: 'auto' });
      gsap.to(v, { scaleX: 1.05, duration: 1, delay: .1, ease: 'back.out', overwrite: 'auto' });
      gsap.to(v, { scaleY: 1.05, duration: 1, ease: 'power4.out' });
    });
    m.addEventListener('mousemove', (e) => {
      const r = m.getBoundingClientRect();
      const jx = ((e.clientX - r.left) / r.width - .5) * 2, jy = ((e.clientY - r.top) / r.height - .5) * 2;
      vx(-jx * 1.8); vy(-jy * 1.8); fx(-jx * .9); fy(-jy * .9);
    }, { passive: true });
    m.addEventListener('mouseleave', () => {
      vx(0); vy(0); fx(0); fy(0);
      gsap.to(m, { scale: 1, duration: D, ease: E, overwrite: 'auto' });
      gsap.to(v, { scaleX: 1, scaleY: 1, duration: D, ease: E, overwrite: 'auto' });
    });
  });
});

// ---------------------------------------------------------
// Case の成果カード：下から傾いて飛び込み、まっすぐ止まる
// y 画面の 55%・rotateZ 24° → 0、1.1s power3.out、カードの間隔 .12s
// ---------------------------------------------------------
safe('resultCards', () => {
  if (reduce) return;
  // 最初から見えない状態にしておき、画面に入ったら飛び込ませる
  // （位置の測り直しで初期状態が消えないよう、初期状態は set で固定し、再生は1回だけ）
  $$('.rs-list').forEach((list) => {
    const cards = $$('.rs-card', list);
    gsap.set(cards, { y: innerHeight * .55, rotation: 24, autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: list, start: 'top 85%', once: true,
      onEnter: () => {
        gsap.to(cards, { y: 0, rotation: 0, duration: 1.1, ease: 'power3.out', stagger: .12 });
        gsap.to(cards, { autoAlpha: 1, duration: .35, ease: 'power1.out', stagger: .12 });
      },
    });
  });
});

// ---------------------------------------------------------
// ボタン・メール：マウスを乗せると文字が上に抜け、下から同じ文字が入る
// yPercent −100、power4.inOut、.6s、文字の間隔 .05s（長い文字は全体で .5s に収める）
// ---------------------------------------------------------
safe('roll', () => {
  if (!fine || reduce) return;
  $$('[data-roll]').forEach((el) => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    const wrap = document.createElement('span');
    wrap.className = 'roll';
    wrap.setAttribute('aria-hidden', 'true');
    [...text].forEach((c) => {
      const sp = document.createElement('span');
      sp.className = 'roll-ch'; sp.dataset.ch = c; sp.textContent = c;
      wrap.appendChild(sp);
    });
    el.replaceChildren(wrap);
    const chs = [...wrap.children];
    const st = Math.min(.05, .5 / chs.length);
    el.addEventListener('mouseenter', () => gsap.fromTo(chs, { yPercent: 0 }, { yPercent: -100, duration: .6, ease: 'power4.inOut', stagger: st, overwrite: true }));
  });
});

// ---------------------------------------------------------
// キャラクター
// 登場／ときどき揺れる／クリックでジャンプ／寝ているときの呼吸
//   （動きの値は style.css の chPop・chSway・chJump に記載）
// ---------------------------------------------------------
safe('characters', () => {
  $$('[data-bounce]').forEach((img) => {
    img.addEventListener('click', () => {
      if (reduce || img.classList.contains('is-jump')) return;
      img.classList.add('is-jump');
    });
    img.addEventListener('animationend', (e) => { if (e.target === img && e.animationName === 'chJump') img.classList.remove('is-jump'); });
  });
  if (reduce) return;
  // 画面に入っているときだけ動かす（画面外で無限に動き続けると、見えていなくても描き直しが続く）
  const whileVisible = (el, on, off) => new IntersectionObserver(([en]) => (en.isIntersecting ? on() : off()), { rootMargin: '80px' }).observe(el);
  // 寝ているかわっち：わずかに膨らんで戻る
  $$('[data-sleep] [data-bounce]').forEach((img) => {
    const tw = gsap.to(img, { scaleX: 1.02, scaleY: 1.025, transformOrigin: '50% 100%', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true });
    whileVisible(img, () => tw.play(), () => tw.pause());
  });
  // 電球の光（CSS アニメーション）
  $$('.bulb-glow').forEach((g) => whileVisible(g, () => g.classList.add('is-on'), () => g.classList.remove('is-on')));
  // ときどき小さく揺れる（常には動かさない）
  const idle = (w) => {
    const v = watchVisible(w, '0px');
    const tick = () => { if (v.on && !document.hidden) w.classList.add('is-sway'); gsap.delayedCall(rand(6, 10), tick); };
    gsap.delayedCall(rand(3, 6), tick);
  };
  $$('[data-duo],[data-guide],[data-sleep]').forEach((w) => {
    w.classList.add('js-pop');
    ScrollTrigger.create({ trigger: w, start: 'top 85%', once: true, onEnter: () => w.classList.add('is-pop') });
    w.addEventListener('animationend', (e) => {
      if (e.target !== w) return;
      if (e.animationName === 'chPop') { w.classList.replace('is-pop', 'js-done'); w.classList.replace('js-pop', 'js-shown'); if (!w.matches('[data-sleep]')) idle(w); }
      if (e.animationName === 'chSway') w.classList.replace('is-sway', 'js-idle');
    });
  });
});

// ---------------------------------------------------------
// Chatwork ID のコピー
// ---------------------------------------------------------
safe('copy', () => {
  const toast = $('#toast');
  $('#copyId').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('tgsmmute'); }
    catch {
      const t = document.createElement('textarea');
      t.value = 'tgsmmute'; document.body.appendChild(t); t.select();
      document.execCommand('copy'); t.remove();
    }
    toast.classList.add('is-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('is-show'), 1800);
  });
});

// ---------------------------------------------------------
// キーボード：← → でセクション移動、F で全画面
// ---------------------------------------------------------
safe('keyboard', () => {
  const sections = $$('[data-section]');
  const topOf = (el) => el.getBoundingClientRect().top + scrollY;
  addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') closeMenu();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      let idx = 0;
      sections.forEach((s, i) => { if (topOf(s) <= scrollY + innerHeight * .3) idx = i; });
      idx = gsap.utils.clamp(0, sections.length - 1, idx + (e.key === 'ArrowRight' ? 1 : -1));
      scrollToEl(sections[idx]);
    }
    if (e.key === 'f' || e.key === 'F') {
      if (!document.fullscreenElement) html.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    }
  });
});

// ---------------------------------------------------------
// And More：タグが降ってきて、つかんで投げられる・ゆらせる（Matter.js）
// ---------------------------------------------------------
const playground = { start: () => {}, shake: () => {} };
safe('playground', () => {
  const area = $('#playground');
  if (!area) return;
  let Engine, Runner, Bodies, Body, Composite, Mouse, MouseConstraint;
  let matterReady = null;
  const loadMatter = () => (matterReady ||= loadScript('https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js').then(() => {
    ({ Engine, Runner, Bodies, Body, Composite, Mouse, MouseConstraint } = window.Matter);
  }));
  const cells = $$('#moreGrid [data-cat]');
  const pills = [];
  const mk = (text, ci, isCat) => {
    const p = document.createElement('span');
    p.className = `pill ${isCat ? `pill-cat${ci % 3 === 1 ? ' pill-acc' : ''}` : 'pill-item'}`;
    p.textContent = text;
    p.dataset.cat = ci;
    p.setAttribute('aria-hidden', 'true');
    area.appendChild(p);
    pills.push(p);
  };
  cells.forEach((c, ci) => {
    mk($('h3', c).textContent, ci, true);
    $$('li', c).forEach((li) => mk(li.textContent, ci, false));
  });
  // キャラクターのミニアイコン（丸い体で転がる）
  const minis = [
    ['mini-icchy-laugh', 360, 357], ['mini-kawacchi-wink', 360, 281],
    ['mini-kawacchi-smile', 360, 292], ['mini-duo-heads', 360, 231],
  ];
  const miniW = innerWidth < 768 ? 78 : 118;
  minis.forEach(([name, w, h]) => {
    const img = document.createElement('img');
    img.src = `assets/img/${name}.webp`;
    img.alt = '';
    img.width = miniW; img.height = Math.round(miniW * h / w);
    img.className = 'pill pill-mini';
    img.dataset.cat = 'mini';
    img.decoding = 'async';
    area.appendChild(img);
    pills.push(img);
  });

  let engine, runner, bodies = [], walls = {}, started = false, W = 0, H = 0;
  async function start() {
    if (started) return;
    started = true;
    await loadMatter();
    W = area.clientWidth; H = area.clientHeight;
    engine = Engine.create();
    engine.gravity.y = 1.1;
    const o = { isStatic: true };
    walls.ground = Bodies.rectangle(W / 2, H + 50, W * 4, 100, o);
    walls.left = Bodies.rectangle(-50, -1200, 100, 6000, o);
    walls.right = Bodies.rectangle(W + 50, -1200, 100, 6000, o);
    walls.ceil = Bodies.rectangle(W / 2, -3200, W * 4, 100, o);
    Composite.add(engine.world, Object.values(walls));

    const order = pills.map((p, i) => i).sort(() => Math.random() - .5);
    // 大きさは先にまとめて読む（読む・書くを交互にすると、そのたびにレイアウトの計算がやり直しになる）
    const sizes = pills.map((p) => [p.offsetWidth || p.width, p.offsetHeight || p.height]);
    bodies = pills.map((p, i) => {
      const [w, h] = sizes[i];
      if (p.tagName === 'IMG') {
        const b = Bodies.rectangle(rand(w, Math.max(w + 1, W - w)), -h - order[i] * 24, w * .9, h * .9, { chamfer: { radius: Math.min(w, h) * .44 }, restitution: .6, friction: .2, frictionAir: .01, density: .002 });
        b.plugin = { el: p, w, h };
        return b;
      }
      const b = Bodies.rectangle(rand(w / 2 + 6, Math.max(w / 2 + 7, W - w / 2 - 6)), -h - order[i] * 24 - rand(0, 24), w, h, {
        chamfer: { radius: h / 2 - 1 }, restitution: .4, friction: .35, frictionAir: .014, density: .0016, angle: rand(-.5, .5),
      });
      b.plugin = { el: p, w, h };
      return b;
    });
    Composite.add(engine.world, bodies);

    if (fine) {
      const mouse = Mouse.create(area);
      ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach((ev) => mouse.element.removeEventListener(ev, mouse.mousewheel));
      const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: .18, damping: .1 } });
      Composite.add(engine.world, mc);
    }
    runner = Runner.create();
    Runner.run(runner, engine);

    const vis = watchVisible(area, '0px');
    let shown = false;
    gsap.ticker.add(() => {
      if (!vis.on && shown) return;
      for (const b of bodies) {
        const { el, w, h } = b.plugin;
        el.style.transform = `translate(${b.position.x - w / 2}px, ${b.position.y - h / 2}px) rotate(${b.angle}rad)`;
      }
      // 最初の位置を書き込んでから、まとめて表示する
      if (!shown) { shown = true; bodies.forEach((b) => b.plugin.el.classList.add('is-in')); }
    });
    ScrollTrigger.create({ trigger: area, start: 'top bottom', end: 'bottom top', onToggle: (s) => { runner.enabled = s.isActive; } });

    addEventListener('resize', gsap.utils.debounce ? gsap.utils.debounce(onResize, 200) : onResize);
  }
  function onResize() {
    W = area.clientWidth; H = area.clientHeight;
    Body.setPosition(walls.ground, { x: W / 2, y: H + 50 });
    Body.setPosition(walls.right, { x: W + 50, y: -1200 });
    bodies.forEach((b) => { if (b.position.x > W - 10) Body.setPosition(b, { x: W - b.plugin.w / 2 - 10, y: b.position.y - 100 }); });
  }

  // カーソル（指）で押しのける
  let lx = 0, ly = 0;
  area.addEventListener('pointermove', (e) => {
    if (!started) return;
    const r = area.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const vx = x - lx, vy = y - ly; lx = x; ly = y;
    const sp = Math.min(40, Math.hypot(vx, vy));
    if (sp < 6) return;
    bodies.forEach((b) => {
      const d = Math.hypot(b.position.x - x, b.position.y - y);
      if (d < 90) Body.setVelocity(b, { x: b.velocity.x + vx * .25, y: b.velocity.y + vy * .25 });
    });
  });
  if (!fine) {
    area.addEventListener('pointerdown', (e) => {
      if (!started) return;
      const r = area.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      bodies.forEach((b) => {
        const dx = b.position.x - x, dy = b.position.y - y, d = Math.hypot(dx, dy) || 1;
        if (d < 200) Body.setVelocity(b, { x: (dx / d) * 10, y: -12 + (dy / d) * 3 });
      });
    });
  }

  // 一覧の項目にホバー：同じ分野のタグがジャンプして光る
  cells.forEach((c) => {
    c.addEventListener('mouseenter', () => {
      area.classList.add('is-focus');
      pills.forEach((p) => p.classList.toggle('is-hl', p.dataset.cat === c.dataset.cat));
      bodies.forEach((b) => { if (b.plugin.el.dataset.cat === c.dataset.cat) Body.setVelocity(b, { x: rand(-3, 3), y: -13 }); });
    });
    c.addEventListener('mouseleave', () => area.classList.remove('is-focus'));
  });

  playground.start = start;
  playground.shake = () => {
    if (!started) { start(); return; }
    bodies.forEach((b) => { Body.setVelocity(b, { x: rand(-12, 12), y: rand(-24, -10) }); Body.setAngularVelocity(b, rand(-.3, .3)); });
  };
  $('#shakeBtn').addEventListener('click', () => playground.shake());
  // 近づいたら先に読み込んでおき、画面に入ったら落とし始める
  ScrollTrigger.create({ trigger: area, start: 'top 250%', once: true, onEnter: () => loadMatter().catch(() => {}) });
  whenIdle(() => loadMatter().catch(() => {}), 5500);
  ScrollTrigger.create({ trigger: area, start: 'top 70%', once: true, onEnter: () => start().catch((e) => console.error(e)) });
});

// ---------------------------------------------------------
// Support：2つのご支援が、重なった円から左右に分かれる
//   - 画面を固定し、大きな円が縮む（scale 1.8 → 1・追従 1.4 秒）
//   - 重なった円が弾みながら左右へ（1.3 秒 elastic.out(1, .8)）
//   - 白い面が現れる（.25 秒 power3.out）
//   - 帯が左から伸びる（1.2 秒 expo.out・.1 秒ずつずらす）
//   - 文字はばらばらの順に 1 文字ずつ現れ、.12 秒後に本来の色へ（間隔 .016）
//   - 円そのものは WebGL の立体のリング（support-gl.js）。回りながら重なり、分かれると正面を向く
// ---------------------------------------------------------
safe('support', () => {
  const sec = $('#support'), frame = $('.pl-frame', sec), inner = $('.pl-inner', sec);
  if (!inner || reduce) return;
  const halves = $$('.pl-half', inner);
  const circles = $$('.pl-circle', inner);
  const center = $('.pl-center', inner);
  const bands = $$(':scope > span', center);
  const isPC = matchMedia('(min-width: 768px)').matches;

  // 文字を分割し、本来の色を覚えてから隠す（最初に光る色は背景に合わせる）
  const prep = (el, flash) => {
    const chars = split(el);
    chars.forEach((c) => { c._color = getComputedStyle(c).color; });
    gsap.set(chars, { visibility: 'hidden', color: flash });
    return chars;
  };
  const show = (chars, stagger = .016) => gsap.to(gsap.utils.shuffle([...chars]), {
    keyframes: [
      { visibility: 'visible', duration: .1 },
      { color: (i, c) => c._color, ease: 'steps(1)', duration: .1, delay: .12 },
    ],
    stagger,
  });
  const parts = halves.map((h) => {
    const light = h.classList.contains('pl-light');
    const flash = light ? '#0E0F12' : '#F2EDE3';
    return {
      half: h, light,
      name: prep($('.pl-name', h), getComputedStyle(document.body).getPropertyValue('--color-accent').trim() || '#FF5A1F'),
      text: prep($('.pl-text', h), flash),
      rest: [$('.pl-when', h), ...$$('.pl-list li', h)],
    };
  });
  const bandChars = bands.map((b) => prep(b, '#F2EDE3'));
  gsap.set(bands, { clipPath: 'inset(0% 100% 0% 0%)' });
  parts.forEach((pt) => gsap.set(pt.rest, { y: 32, autoAlpha: 0 }));

  // 文字・帯・リストを出す部分（PC・スマホ共通）
  const revealHalf = (tl, pt, at) => {
    tl.add(show(pt.name, .03), at);
    tl.add(show(pt.text), at + .1);
    tl.to(pt.rest, { y: 0, autoAlpha: 1, duration: 1.2, ease: 'expo.out', stagger: .1 }, at + .3);
  };
  const revealBands = (tl, at) => {
    tl.to(bands, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.out', stagger: .1 }, at);
    bandChars.forEach((chars, i) => tl.add(show(chars, .012), at + .15 + i * .1));
  };

  if (!isPC) {
    // スマホ：固定はせず、円ごとに回りながら弾んで現れる
    parts.forEach((pt, i) => {
      gsap.set(circles[i], { scale: 0, rotation: -140 });
      const tl = gsap.timeline({ paused: true });
      tl.to(circles[i], { scale: 1, rotation: 0, duration: 1.3, ease: 'elastic.out(1, .8)' }, 0);
      revealHalf(tl, pt, .35);
      ScrollTrigger.create({ trigger: pt.half, start: 'top 70%', once: true, onEnter: () => tl.play() });
    });
    const tlc = gsap.timeline({ paused: true });
    revealBands(tlc, 0);
    ScrollTrigger.create({ trigger: center, start: 'top 80%', once: true, onEnter: () => tlc.play() });
    return;
  }

  // ---- PC：画面を固定して場面を進める ----
  const state = { settle: 0 };
  const lightHalf = parts.find((pt) => pt.light)?.half;
  const lightBg = lightHalf ? getComputedStyle(lightHalf).backgroundColor : '#fff';
  if (lightHalf) gsap.set(lightHalf, { backgroundColor: '#0E0F12' });

  // 円を中央に寄せておく（中心どうしの距離の半分ずつ）
  const offset = (el) => inner.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2);
  const placeCenter = () => circles.forEach((c) => gsap.set(c, { x: offset(c) }));
  gsap.set(circles, { scale: 1.8 });
  placeCenter();

  const openTl = gsap.timeline({ paused: true });
  openTl.fromTo(circles, { x: (i, c) => offset(c) }, { x: 0, duration: 1.3, ease: 'elastic.out(1, .8)', immediateRender: false }, 0);
  openTl.to(state, { settle: 1, duration: 1.3, ease: 'elastic.out(1, .8)' }, 0);
  if (lightHalf) openTl.to(lightHalf, { backgroundColor: lightBg, duration: .25, ease: 'power3.out' }, .05);
  parts.forEach((pt) => revealHalf(openTl, pt, .2));
  revealBands(openTl, .45);

  // 縮む動きは、スクロールに 1.4 秒かけて追いつく
  const scaleTo = (v) => gsap.to(circles, { scale: v, duration: 1.4, ease: 'power3.out', overwrite: 'auto' });
  let opened = false;
  // 速くスクロールしても、円が開き切らないまま次へ進まないようにする
  //   - 固定を長めに取り（140%）、分かれる位置を手前に（40%）
  //   - スクロールの速さに応じて、分かれる動きも速く再生する（最大 2.5 倍）
  //   - 固定を抜けた時点で途中なら、4 倍速で最後まで仕上げる
  const speedOf = (self) => gsap.utils.clamp(1, 2.5, Math.abs(self.getVelocity()) / 1500);
  const open = (rate) => {
    opened = true;
    gsap.to(circles, { scale: 1, duration: .4 / rate, ease: 'power3.out', overwrite: 'auto' });
    openTl.timeScale(rate).play();
  };
  const close = (rate) => {
    opened = false;
    openTl.timeScale(rate).reverse();
  };
  ScrollTrigger.create({
    trigger: frame, start: 'top top', end: '+=140%',
    pin: true, pinSpacing: true, anticipatePin: 1,
    onUpdate: (self) => {
      const p = self.progress;
      if (!opened) scaleTo(1.8 - .8 * Math.min(1, p / .32));
      if (p >= .4 && !opened) open(speedOf(self));
      else if (p < .4 && opened) close(Math.max(1.6, speedOf(self)));
    },
    onLeave: () => {
      if (!opened) open(4);
      else if (openTl.progress() < 1) openTl.timeScale(4).play();
    },
    onLeaveBack: () => {
      if (opened) close(4);
      else if (openTl.progress() > 0) openTl.timeScale(4).reverse();
    },
    onRefresh: () => { if (!opened) placeCenter(); },
  });

  // リングの WebGL は、近づいてから読み込む（読めなければ CSS の円のまま動く）
  const canvas = $('.pl-gl', inner);
  if (!canvas) return;
  // オープニング後の手すきの時間に先に準備しておき、間に合わなければ近づいたときに読み込む
  let glLoading = null;
  const loadGL = () => (glLoading ||= loadScript('assets/js/support-gl.js')
    .then(() => window.initSupportGL(canvas, inner, circles, state))
    .then((gl) => { if (gl) inner.classList.add('is-gl'); })
    .catch((e) => console.error('[support-gl]', e)));
  ScrollTrigger.create({ trigger: frame, start: 'top 250%', once: true, onEnter: loadGL });
  whenIdle(loadGL);
});

// ---------------------------------------------------------
// WebGL（ヒーロー）
// ---------------------------------------------------------
// three.js は重いので、ほかの処理を止めないよう後から読み込む
let heroGL = null, heroRevealed = false;
const glReady = loadScript('assets/js/hero-gl.js')
  .then(() => window.initHeroGL($('#heroGl'), $('#top')))
  .then((gl) => { heroGL = gl; if (heroRevealed) heroGL?.reveal(); })
  .catch((e) => console.error('[webgl]', e));

// 横スクロールの pin より前に作ったトリガーも、ページ上の順に計算し直す
ScrollTrigger.sort();

// ---------------------------------------------------------
// ローディング → オープニング
// ---------------------------------------------------------
function decode(img) {
  if (!img) return Promise.resolve();
  return (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
}
async function opening() {
  const num = $('#ldNum'), bar = $('#ldBar');
  const c = { v: 0 };
  const set = () => { num.textContent = Math.round(c.v); bar.style.transform = `scaleX(${c.v / 100})`; };
  // CSS で先に進めていたバーの位置から続ける
  const pre = new DOMMatrixReadOnly(getComputedStyle(bar).transform).a || 0;
  bar.style.animation = 'none';
  c.v = Math.min(80, pre * 100);
  set();
  const ready = Promise.race([Promise.all([document.fonts.ready, decode($('#profile img')), glReady]), wait(3000)]);
  await gsap.to(c, { v: 84, duration: reduce ? .2 : 1.5, ease: 'power2.inOut', onUpdate: set });
  await ready;
  await gsap.to(c, { v: 100, duration: reduce ? .1 : .45, ease: 'power2.out', onUpdate: set });

  clearTimeout(window.__loadFailSafe);
  html.classList.remove('is-loading');
  ScrollTrigger.refresh();

  const tl = gsap.timeline();
  tl.to('#ldNum', { yPercent: -105, duration: .6, ease: 'power3.in' })
    .to('#loading', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.15, ease: 'expo.inOut' }, '-=.1')
    .set('#loading', { display: 'none' });

  // ヒーロー
  const t0 = .75;
  $$('.hero-line').forEach((l, i) => {
    tl.to(split(l), { yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: .035 }, t0 + i * .12);
  });
  tl.from('.hero-meta > *', { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .12 }, t0 + .3);
  tl.add(() => { heroRevealed = true; heroGL?.reveal(); }, t0 - .1);
  tl.add(() => lenis?.start(), t0 + .4);
}

opening().catch((e) => {
  console.error(e);
  html.classList.remove('is-loading');
  $('#loading').style.display = 'none';
  gsap.set('.hero-line .ch-i', { y: 0, yPercent: 0 });
  lenis?.start();
});

// 戻るボタン（bfcache）で途中の状態を見せない
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  html.classList.remove('is-loading');
  $('#loading').style.display = 'none';
  gsap.set('.hero-line .ch-i', { y: 0, yPercent: 0 });
  lenis?.start();
});

// フォントの読み込み後に位置を測り直す
document.fonts?.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
}
})();
