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
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => gsap.set(bar, { scaleX: s.progress }) });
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
// ヘッダーの時計
// ---------------------------------------------------------
safe('clock', () => {
  const el = $('#clock');
  const tick = () => {
    const d = new Date();
    el.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  };
  tick(); setInterval(tick, 1000);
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

  $$('[data-split]').forEach((el) => {
    const chars = split(el);
    if (reduce) return;
    gsap.from(chars, {
      yPercent: 115, rotate: 7, duration: 1.25, ease: 'expo.out',
      stagger: Math.min(.045, .7 / chars.length),
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  $$('[data-reveal]').forEach((el) => {
    if (reduce) return;
    const targets = el.dataset.reveal === 'stagger' ? [...el.children] : el;
    gsap.from(targets, { y: 50, opacity: 0, duration: 1.15, ease: 'power3.out', stagger: .12, scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  $$('[data-clip]').forEach((el) => {
    if (reduce) return;
    gsap.fromTo(el, { clipPath: 'inset(100% 0% 0% 0% round 1.25rem)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 1.25rem)', duration: 1.5, ease: 'expo.inOut',
      scrollTrigger: { trigger: el, start: 'top 82%' },
    });
  });

  $$('[data-parallax]').forEach((el) => {
    if (reduce) return;
    gsap.fromTo(el, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // 写真を傾ける
  $$('[data-tilt]').forEach((el) => {
    if (!fine || reduce) return;
    gsap.set(el, { transformPerspective: 900 });
    const rxTo = gsap.quickTo(el, 'rotationX', { duration: .8, ease: 'power3' });
    const ryTo = gsap.quickTo(el, 'rotationY', { duration: .8, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      ryTo(((e.clientX - r.left) / r.width - .5) * 14);
      rxTo(-((e.clientY - r.top) / r.height - .5) * 14);
    });
    el.addEventListener('pointerleave', () => { rxTo(0); ryTo(0); });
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
// カーソルに近い文字ほど、細く・狭くなる（可変フォント）
// ---------------------------------------------------------
safe('proximity', () => {
  if (!fine || reduce) return;
  const groups = $$('[data-prox]').map((el) => ({ el, chars: split(el).map((c) => ({ c, w: 125, g: 800, lw: 0, lg: 0 })) }));
  let mx = -9999, my = -9999, active = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; active = 90; });
  addEventListener('scroll', () => { if (active < 30) active = 30; }, { passive: true });
  gsap.ticker.add(() => {
    if (active <= 0) return;
    active--;
    for (const grp of groups) {
      const r = grp.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) continue;
      const radius = Math.max(180, r.height * 1.6);
      const near = my > r.top - radius && my < r.bottom + radius;
      const rects = near ? grp.chars.map((o) => o.c.getBoundingClientRect()) : null;
      grp.chars.forEach((o, i) => {
        let tw = 125, tg = 800;
        if (rects) {
          const cr = rects[i];
          const d = Math.hypot(cr.left + cr.width / 2 - mx, cr.top + cr.height / 2 - my);
          const f = Math.max(0, 1 - d / radius);
          const e = f * f * (3 - 2 * f);
          tw = 125 - e * 60; tg = 800 - e * 560;
        }
        o.w += (tw - o.w) * .14; o.g += (tg - o.g) * .14;
        if (Math.abs(o.w - o.lw) > .2 || Math.abs(o.g - o.lg) > 2) {
          o.c.style.fontVariationSettings = `'wdth' ${o.w.toFixed(1)}, 'wght' ${Math.round(o.g)}`;
          o.lw = o.w; o.lg = o.g;
        }
      });
    }
  });
});

// ---------------------------------------------------------
// Difference：横スクロール＋落とし穴に手書き線
// ---------------------------------------------------------
safe('difference', () => {
  const mm = gsap.matchMedia();
  mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
    const pin = $('.diff-pin'), track = $('.diff-track');
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 },
    });
    $$('.diff-panel', track).forEach((p) => {
      const h3 = $('h3', p);
      if (h3) gsap.from(h3, { xPercent: 25, opacity: 0, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 95%', end: 'left 45%', scrub: true } });
      const paths = $$('.scribble path', p);
      if (paths.length) gsap.to(paths, { strokeDashoffset: 0, duration: .7, stagger: .25, ease: 'power2.inOut', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 40%' } });
    });
    const last = $('.diff-panel.is-last > div', track);
    gsap.fromTo(last, { scale: .7, rotate: -4, borderRadius: '6rem' }, { scale: 1, rotate: 0, borderRadius: '2rem', ease: 'none', scrollTrigger: { trigger: last.parentElement, containerAnimation: tween, start: 'left right', end: 'left 10%', scrub: true } });
  });
  mm.add('(max-width: 767px), (prefers-reduced-motion: reduce)', () => {
    $$('.scribble path').forEach((p) => gsap.to(p, { strokeDashoffset: 0, duration: .8, ease: 'power2.inOut', scrollTrigger: { trigger: p.closest('li'), start: 'top 82%' } }));
  });
});

// ---------------------------------------------------------
// Service：左の大きな数字が、右の手順に合わせて回る
// ---------------------------------------------------------
safe('service', () => {
  const roll = $('#numRoll');
  const steps = $$('.step');
  steps[0]?.classList.add('is-active');
  steps.forEach((s, i) => ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 55%',
    onToggle: (self) => {
      if (!self.isActive) return;
      steps.forEach((x) => x.classList.toggle('is-active', x === s));
      roll.style.transform = `translateY(${-i}em)`;
    },
  }));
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
      gsap.fromTo(m, { clipPath: 'inset(9% 15% 9% 15% round 3rem)' }, { clipPath: 'inset(0% 0% 0% 0% round 1rem)', ease: 'none', scrollTrigger: { trigger: m, start: 'top 95%', end: 'center 55%', scrub: 1 } });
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

  $$('[data-meter]').forEach((m) => {
    const r = +m.dataset.ratio;
    const bar = $('.meter-after', m);
    if (reduce) { bar.style.width = `${r * 100}%`; return; }
    gsap.fromTo(bar, { width: '100%' }, { width: `${r * 100}%`, ease: 'power2.inOut', scrollTrigger: { trigger: m, start: 'top 82%', end: 'top 38%', scrub: 1 } });
  });
});

// ---------------------------------------------------------
// キャラクター：ふわふわ浮く／クリックで跳ねる
// ---------------------------------------------------------
safe('characters', () => {
  $$('[data-bounce]').forEach((img, i) => {
    const wrap = img.closest('[data-duo],[data-guide]') || img;
    if (!reduce) {
      if (img.closest('[data-sleep]')) gsap.to(img, { scaleY: 1.04, scaleX: .99, transformOrigin: '50% 100%', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      else gsap.to(img, { y: -12, duration: 2.4 + (i % 3) * .3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }
    img.addEventListener('click', () => {
      if (gsap.isTweening(wrap) && wrap._jumping) return;
      wrap._jumping = true;
      gsap.timeline({ onComplete: () => { wrap._jumping = false; } })
        .to(wrap, { scaleX: 1.08, scaleY: .9, duration: .12, ease: 'power2.out', transformOrigin: '50% 100%' })
        .to(wrap, { scaleX: .95, scaleY: 1.06, y: -50, rotation: rand(-6, 6), duration: .32, ease: 'power2.out' })
        .to(wrap, { scaleX: 1, scaleY: 1, y: 0, rotation: 0, duration: 1, ease: 'bounce.out' });
    });
  });
  if (reduce) return;
  $$('[data-duo]').forEach((w) => gsap.from(w, { opacity: 0, scale: .8, y: 80, duration: 1.6, ease: 'elastic.out(1, .6)', scrollTrigger: { trigger: w, start: 'top 62%' } }));
  $$('[data-guide]').forEach((w) => gsap.from(w, { xPercent: 30, opacity: 0, rotation: 6, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: w, start: 'top 85%' } }));
  $$('[data-sleep]').forEach((w) => gsap.from(w, { y: -260, rotation: -25, duration: 1.4, ease: 'bounce.out', scrollTrigger: { trigger: w, start: 'top 90%' } }));
});

// ---------------------------------------------------------
// マグネット（ボタンがカーソルに吸い寄せられる）
// ---------------------------------------------------------
safe('magnetic', () => {
  if (!fine || reduce) return;
  $$('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: .7, ease: 'elastic.out(1, .4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: .7, ease: 'elastic.out(1, .4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * .3);
      yTo((e.clientY - r.top - r.height / 2) * .4);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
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
// And More：タグが降ってきて、つかんで投げられる（Matter.js）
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
    bodies = pills.map((p, i) => {
      const w = p.offsetWidth || p.width, h = p.offsetHeight || p.height;
      if (p.tagName === 'IMG') {
        const b = Bodies.rectangle(rand(w, Math.max(w + 1, W - w)), -h - order[i] * 24, w * .9, h * .9, { chamfer: { radius: Math.min(w, h) * .44 }, restitution: .6, friction: .2, frictionAir: .01, density: .002 });
        b.plugin = { el: p, w, h };
        p.classList.add('is-in');
        return b;
      }
      const b = Bodies.rectangle(rand(w / 2 + 6, Math.max(w / 2 + 7, W - w / 2 - 6)), -h - order[i] * 24 - rand(0, 24), w, h, {
        chamfer: { radius: h / 2 - 1 }, restitution: .4, friction: .35, frictionAir: .014, density: .0016, angle: rand(-.5, .5),
      });
      b.plugin = { el: p, w, h };
      p.classList.add('is-in');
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
    gsap.ticker.add(() => {
      if (!vis.on) return;
      for (const b of bodies) {
        const { el, w, h } = b.plugin;
        el.style.transform = `translate(${b.position.x - w / 2}px, ${b.position.y - h / 2}px) rotate(${b.angle}rad)`;
      }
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
  ScrollTrigger.create({ trigger: area, start: 'top 70%', once: true, onEnter: () => start().catch((e) => console.error(e)) });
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
