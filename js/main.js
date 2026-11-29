/* ==========================================================================
   Fait Maison — 料理の記録
   data/dishes.json の内容から、ページ全体を組み立てて動かす
   （dishes.json は、投稿ページ post.html から書き足される）
   ========================================================================== */
(async () => {
  'use strict';

  async function loadDishes() {
    try {
      const res = await fetch('data/dishes.json', { cache: 'no-cache' }); // 投稿がすぐ反映されるよう、毎回新しいか確かめる
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = await res.json();
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.error('料理データを読み込めませんでした', err);
      return [];
    }
  }

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 色の組み合わせ（皿ごとに順番に割り当て） ----------
     トップ画面のストライプと同じ色を、同じ並び順で使う */
  const THEMES = [
    { bg: 'var(--navy)', fg: 'var(--bone)' },
    { bg: 'var(--terracotta)', fg: 'var(--bone)' },
    { bg: 'var(--gold)', fg: 'var(--ink)' },
    { bg: 'var(--forest)', fg: 'var(--bone)' },
    { bg: 'var(--salmon)', fg: 'var(--ink)' },
    { bg: 'var(--oxblood)', fg: 'var(--bone)' },
    { bg: 'var(--sky)', fg: 'var(--ink)' },
    { bg: 'var(--ochre)', fg: 'var(--ink)' },
    { bg: 'var(--olive)', fg: 'var(--ink)' },
    { bg: 'var(--pink)', fg: 'var(--ink)' },
    { bg: 'var(--paper)', fg: 'var(--ink)' },
  ];
  const MASKS = ['m-d', 'm-pill', 'm-arch', 'm-leaf', 'm-drop'];
  const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  /* ---------- 写真がまだ無い皿のための、仮イラスト ---------- */
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function placeholder(seed, withTable = true) {
    const r = rng(seed * 7919 + 13);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const TABLES = ['#15120f', '#1d3b2f', '#18224a', '#5c1a1b', '#3b2a1a'];
    const FOODS = ['#b4502c', '#c2912f', '#5d6b2f', '#e3a48c', '#7a2e22', '#3d2a1c', '#f6efe0', '#2f4a3a', '#d98c3f', '#8a9a5b'];
    const table = pick(TABLES);
    const F = withTable ? 100 : 150; // 料理を置く範囲の半径
    const k = F / 100;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">';
    if (withTable) {
      s += `<rect width="400" height="400" fill="${table}"/>`;
      s += '<circle cx="214" cy="216" r="150" fill="#000" opacity=".3"/>';
      s += '<circle cx="200" cy="200" r="150" fill="#f1eadb"/>';
      s += '<circle cx="200" cy="200" r="120" fill="none" stroke="#15120f" stroke-opacity=".12" stroke-width="1.5"/>';
    } else {
      s += '<rect width="400" height="400" fill="#f1eadb"/>';
    }
    // 土台（ソースやごはん）
    const base = pick(FOODS);
    s += `<circle cx="${200 + (r() - 0.5) * 30 * k}" cy="${200 + (r() - 0.5) * 30 * k}" r="${(58 + r() * 22) * k}" fill="${base}"/>`;
    // 具
    const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const size = (18 + r() * 24) * k;
      const ang = r() * Math.PI * 2;
      const dist = r() * (F - size);
      const x = 200 + Math.cos(ang) * dist;
      const y = 200 + Math.sin(ang) * dist;
      const rot = Math.floor(r() * 360);
      let c = pick(FOODS);
      if (c === base) c = '#15120f';
      const type = Math.floor(r() * 5);
      if (type === 0) s += `<circle cx="${x}" cy="${y}" r="${size}" fill="${c}"/>`;
      else if (type === 1) s += `<path d="M${-size} 0 A${size} ${size} 0 0 1 ${size} 0 Z" fill="${c}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
      else if (type === 2) s += `<rect x="${-size}" y="${-size * 0.45}" width="${size * 2}" height="${size * 0.9}" rx="${size * 0.45}" fill="${c}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
      else if (type === 3) s += `<circle cx="${x}" cy="${y}" r="${size * 0.8}" fill="none" stroke="${c}" stroke-width="${size * 0.45}"/>`;
      else s += `<path d="M0 ${-size} L${size} ${size * 0.8} L${-size} ${size * 0.8} Z" fill="${c}" stroke="${c}" stroke-width="${size * 0.3}" stroke-linejoin="round" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    }
    // ソースの線
    const sc = pick(['#15120f', '#f6efe0', '#7a2e22', '#2f4a3a']);
    const sy = 200 + (r() - 0.5) * 60 * k;
    const w = 26 * k;
    s += `<path d="M${200 - w * 3} ${sy} q${w / 2} ${-w} ${w} 0 t${w} 0 t${w} 0 t${w} 0 t${w} 0 t${w} 0" fill="none" stroke="${sc}" stroke-width="${6 * k}" stroke-linecap="round" transform="rotate(${Math.floor(r() * 180)} 200 200)"/>`;
    // ごま・薬味
    const m = 8 + Math.floor(r() * 8);
    const pc = pick(['#15120f', '#5d6b2f', '#f6efe0', '#b4502c']);
    for (let i = 0; i < m; i++) {
      const ang = r() * Math.PI * 2;
      const dist = r() * F;
      s += `<rect x="-5" y="-2" width="${10 * k}" height="${4 * k}" rx="2" fill="${pc}" transform="translate(${200 + Math.cos(ang) * dist} ${200 + Math.sin(ang) * dist}) rotate(${Math.floor(r() * 360)})"/>`;
    }
    s += '</svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(s);
  }

  /* ---------- データの整形 ---------- */
  // データの中身はそのままページに埋め込まず、決まった形のものだけを通す
  const safePhoto = (p) => (typeof p === 'string' && /^photos\/[\w\-./]+\.(jpe?g|png|webp)$/i.test(p) && !p.includes('..') ? p : '');
  const safePos = (f) => (typeof f === 'string' && /^\d{1,3}% \d{1,3}%$/.test(f) ? f : '50% 50%');

  const dishes = (await loadDishes())
    .filter((d) => d && d.name && /^\d{4}-\d{2}-\d{2}$/.test(d.date || ''))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.photo || '').localeCompare(String(a.photo || '')))
    .map((d, i, arr) => {
      const [y, m, day] = d.date.split('-').map(Number);
      const no = arr.length - i; // 古い順に No.001 から
      return {
        ...d, i, no, y,
        noStr: pad(no, 3),
        md: `${pad(m)}.${pad(day)}`,
        dateStr: `${y}.${pad(m)}.${pad(day)}`,
        wd: WD[new Date(y, m - 1, day).getDay()],
        theme: THEMES[(no - 1) % THEMES.length],
        mask: MASKS[(no - 1) % MASKS.length],
        photo: safePhoto(d.photo),
        src: safePhoto(d.photo) || placeholder(no, true),
        plateSrc: safePhoto(d.photo) || placeholder(no, false),
        pos: safePos(d.focus),
      };
    });
  const total = dishes.length;
  if (!total) { document.body.classList.add('is-ready'); return; }

  /* ---------- 文字を1字ずつに分ける ---------- */
  function split(el, text = el.textContent) {
    el.textContent = '';
    el.setAttribute('aria-label', text);
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'char';
      s.style.setProperty('--i', i);
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch === ' ' ? ' ' : ch;
      el.appendChild(s);
    });
  }
  // 料理名を「言葉のかたまり」で折り返す（「ピ／ザ」のように語の途中で切れないように）
  const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  const PARTICLE = /^(の|と|を|に|は|が|で|も|や|へ|風|入り|のせ|添え|炒め|煮|焼き|揚げ|和え|漬け|蒸し|丼)$/;
  function phrase(name) {
    if (!segmenter) return esc(name);
    const parts = [];
    for (const { segment } of segmenter.segment(name)) {
      const prev = parts.length ? parts[parts.length - 1] : '';
      const glue = prev && (
        PARTICLE.test(segment)                               // 助詞や「炒め」などは前の語につなぐ
        || /^[ぁ-んー]{1,2}$/.test(segment)                    // 短いひらがな（送りがな等）
        || /^[一-龠々]$/.test(prev)                            // 前が漢字1字（「鶏｜団子」→「鶏団子」）
        || (/^[一-龠々]$/.test(segment) && /[一-龠々]$/.test(prev)) // 漢字1字が続く（「担々｜麺」）
      );
      if (glue) parts[parts.length - 1] += segment;
      else parts.push(segment);
    }
    return parts.map((t) => `<span class="ph">${esc(t)}</span>`).join('');
  }
  function nameSize(name, sizes) {
    const l = [...name].length;
    return l <= 4 ? sizes[0] : l <= 6 ? sizes[1] : l <= 9 ? sizes[2] : l <= 12 ? sizes[3] : sizes[4];
  }

  /* ---------- ポスター ---------- */
  function posterHTML(d) {
    const t = d.theme;
    return `<button class="poster" type="button" data-open="${d.i}" data-cursor="View" aria-label="${esc(d.name)} ${d.dateStr}"
      style="--bg:${t.bg};--fg:${t.fg};--fs:${nameSize(d.name, [20, 16.5, 13.5, 11.5, 10])}cqw">
      <span class="poster__in">
        <span class="poster__top"><span>Fait Maison</span><span>№ ${d.noStr}</span></span>
        <span class="poster__name">${phrase(d.name)}</span>
        <span class="poster__photo ${d.mask}"><img src="${d.src}" alt="" loading="lazy" style="object-position:${d.pos}"></span>
        <span class="poster__bottom"><span>${d.dateStr}</span><span>${d.wd}</span></span>
      </span>
    </button>`;
  }

  /* ==========================================================================
     組み立て
     ========================================================================== */
  // HERO
  $('#heroImg').src = dishes[0].plateSrc;
  $('#heroImg').style.objectPosition = dishes[0].pos;
  const plate2 = $('#heroPlate2');
  if (dishes[1]) {
    $('#heroImg2').src = dishes[1].plateSrc;
    $('#heroImg2').style.objectPosition = dishes[1].pos;
  } else {
    plate2.hidden = true;
  }
  $('#heroCount').textContent = pad(total, 3);


  // ARCHIVE
  const archive = $('#archive');
  const track = $('#archiveTrack');
  const year = $('#archiveYear');
  const TILT = [-3, 2, -1.5, 3, -2.5, 1.5, 2.5, -2];
  const DY = [-2, 3, -4, 1, 4, -1, 2, -3];
  track.innerHTML = dishes.map((d, i) => `<div class="archive__item" style="--dy:${DY[i % DY.length]}vh"><div style="--r:${TILT[i % TILT.length]}deg">${posterHTML(d)}</div></div>`).join('')
    + '<a class="archive__end" href="#index">View<br>all ↓</a>';
  const years = [...new Set(dishes.map((d) => d.y))];
  year.textContent = years.length > 1 ? `${years[years.length - 1]}—${String(years[0]).slice(2)}` : String(years[0]);
  $('#archiveCount').textContent = total;

  // INDEX
  const list = $('#indexList');
  $('#indexCount').textContent = pad(total, 3);
  list.innerHTML = dishes.map((d) => `<li class="row"><button class="row__btn" type="button" data-open="${d.i}" style="--bg:${d.theme.bg};--fg:${d.theme.fg}">
      <span class="row__no">${d.noStr}</span>
      <span class="row__thumb"><img src="${d.src}" alt="" loading="lazy" style="object-position:${d.pos}"></span>
      <span class="row__name">${phrase(d.name)}</span>
      <span class="row__date">${d.dateStr}</span>
      <span class="row__arrow">→</span>
    </button></li>`).join('');

  // 文字分割
  $$('[data-split]').forEach((el) => split(el));

  /* ==========================================================================
     スクロールで現れる演出
     ========================================================================== */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('is-in');
      if (el.classList.contains('line')) setTimeout(() => el.classList.add('is-done'), 1700);
      io.unobserve(el);
    });
  }, { threshold: 0.2 });
  $$('.reveal, .index .line, .footer .line').forEach((el) => io.observe(el));
  const rowIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); rowIO.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  $$('.row').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 60}ms`; rowIO.observe(el); });

  // 最初の登場（フォントの読み込みを待つ。遅ければ先に始める）
  const start = () => {
    if (document.body.classList.contains('is-ready')) return;
    document.body.classList.add('is-ready');
    $$('.hero .line').forEach((el) => { el.classList.add('is-in'); setTimeout(() => el.classList.add('is-done'), 2000); });
    layout();
  };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
  setTimeout(start, 1600);

  /* ==========================================================================
     毎フレームの動き
     ========================================================================== */
  let vw = innerWidth, vh = innerHeight;
  let archiveMax = 0;
  // スマホでは、縦スクロールを横の動きに変えるのをやめて、指で横にスワイプする形にする
  const swipeMQ = matchMedia('(max-width: 760px)');
  function layout() {
    vw = innerWidth; vh = innerHeight;
    if (swipeMQ.matches) {
      archiveMax = 0;
      archive.style.height = '';
      track.style.transform = '';
      year.style.setProperty('--x', '0px');
    } else {
      archiveMax = Math.max(0, track.scrollWidth - vw);
      archive.style.height = `${vh + archiveMax}px`;
    }
    // 犬が歩ける範囲：左下の皿数と、右下の Scroll のあいだ
    dogW = dog.offsetWidth;
    dogMin = $('.hero__count').getBoundingClientRect().right + vw * 0.03;
    dogMax = Math.max(dogMin, $('.hero__scroll').getBoundingClientRect().left - vw * 0.03 - dogW);
    if (!dogReady) { dogReady = true; dogX = dogGoal = dogMin + (dogMax - dogMin) * 0.6; }
    else { dogX = clamp(dogX, dogMin, dogMax); dogGoal = clamp(dogGoal, dogMin, dogMax); } // 画面の大きさが変わっても範囲の外に残らない
    placeDog();
  }
  const dog = $('#dog');
  let dogW = 0, dogMin = 0, dogMax = 0, dogX = 0, dogGoal = 0, dogDir = 1, dogWalking = false, dogReady = false, dogRest = 0;
  function placeDog() { dog.style.transform = `translate3d(${dogX.toFixed(1)}px,0,0) scaleX(${dogDir})`; }
  track.addEventListener('scroll', () => {
    const max = track.scrollWidth - track.clientWidth;
    archive.style.setProperty('--p', (max > 0 ? track.scrollLeft / max : 0).toFixed(4));
    year.style.setProperty('--x', `${(-track.scrollLeft * 0.12).toFixed(1)}px`);
  }, { passive: true });
  addEventListener('resize', layout);
  addEventListener('load', layout);
  layout();

  const nav = $('.nav');
  let navShown = '', navAwning = null;
  const navZones = [
    { el: $('.hero'), color: () => 'var(--bone)' },
    { el: archive, color: () => 'var(--ink)' },
    { el: $('.index'), color: () => 'var(--bone)' },
    { el: $('.footer'), color: () => 'var(--bone)' },
  ];
  const cursor = $('.cursor');
  const cursorLabel = $('#cursorLabel');
  const peek = $('.peek');
  const peekImg = $('#peekImg');

  let sy = scrollY, lastY = sy, vel = 0;
  let mx = 0, my = 0, smx = 0, smy = 0;          // マウス位置（-0.5〜0.5）
  let pointerSeen = false;
  let px = vw / 2, py = vh / 2, cx = px, cy = py, kx = px, ky = py, krot = 0;
  let archiveX = 0;

  addEventListener('pointermove', (e) => {
    px = e.clientX; py = e.clientY; pointerSeen = true;
    mx = px / vw - 0.5; my = py / vh - 0.5;
  }, { passive: true });

  function frame() {
    sy = scrollY;
    vel += ((sy - lastY) - vel) * 0.12; lastY = sy;
    smx += (mx - smx) * 0.06; smy += (my - smy) * 0.06;

    // HERO：ひさしの垂れ幕がスクロールの勢いでなびく、犬が歩く
    if (sy < vh * 1.3) {
      document.documentElement.style.setProperty('--flutter', `${clamp(-vel * 0.3, -7, 7).toFixed(2)}deg`);

      // 犬：マウスがあればそこへ、なければ気ままに行ったり来たり
      if (!reduce) {
        if (fine && pointerSeen) {
          dogGoal = clamp(px - dogW / 2, dogMin, dogMax);
        } else if (!dogWalking && --dogRest < 0) {
          dogGoal = dogMin + Math.random() * (dogMax - dogMin);
          dogRest = 140 + Math.random() * 220;
        }
        const gap = dogGoal - dogX;
        const walking = Math.abs(gap) > 3;
        if (walking) {
          dogDir = gap > 0 ? 1 : -1;
          dogX += clamp(gap * 0.05, -vw * 0.0032, vw * 0.0032);
          placeDog();
        }
        if (walking !== dogWalking) { dogWalking = walking; dog.classList.toggle('is-walking', walking); }
      }
    }

    // ナビ：いま上に来ている区画の文字色に合わせる
    let navColor = 'var(--bone)';
    for (const z of navZones) { if (z.el.getBoundingClientRect().top <= 30) navColor = z.color(); }
    if (navColor !== navShown) {
      navShown = navColor; nav.style.color = navColor;
      nav.classList.toggle('is-solid', navColor === 'var(--ink)'); // 縞の区画の上では下地を敷く
    }
    // トップ画面ではひさしの上に重なるので、店名は看板に任せてメニューだけを小さな札で出す
    const overAwning = archive.getBoundingClientRect().top > 30;
    if (overAwning !== navAwning) { navAwning = overAwning; nav.classList.toggle('is-awning', overAwning); }
    // 下へ読み進めるあいだは隠し、少し戻ると出す
    if (sy < 120 || vel < -1.5) nav.classList.remove('is-hidden');
    else if (vel > 1.5) nav.classList.add('is-hidden');

    // ARCHIVE：縦スクロールを横の動きに変える
    const aTop = archive.offsetTop;
    if (!swipeMQ.matches && sy > aTop - vh && sy < aTop + archive.offsetHeight) {
      const p = archiveMax ? clamp((sy - aTop) / archiveMax, 0, 1) : 0;
      archiveX += (-p * archiveMax - archiveX) * (reduce ? 1 : 0.12);
      track.style.transform = `translate3d(${archiveX.toFixed(1)}px,-50%,0) skewX(${clamp(-vel * 0.12, -5, 5).toFixed(2)}deg)`;
      year.style.setProperty('--x', `${(vw * 0.06 + archiveX * 0.22).toFixed(1)}px`);
      archive.style.setProperty('--p', p.toFixed(4));
    }

    // カーソルまわり
    if (fine) {
      cx += (px - cx) * 0.2; cy += (py - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      const dx = px - kx;
      kx += dx * 0.14; ky += (py - ky) * 0.14;
      krot += (clamp(dx * 0.25, -18, 18) - krot) * 0.1;
      peek.style.transform = `translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0) rotate(${krot.toFixed(2)}deg)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  if (fine) {
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor]');
      cursor.classList.toggle('is-on', !!t);
      if (t) cursorLabel.textContent = t.dataset.cursor;
      const row = e.target.closest('.row__btn');
      peek.classList.toggle('is-on', !!row);
      if (row) { const pd = dishes[+row.dataset.open]; peekImg.src = pd.src; peekImg.style.objectPosition = pd.pos; }
    });
  }

  /* ==========================================================================
     拡大表示
     ========================================================================== */
  const modal = $('#modal');
  const modalContent = $('#modalContent');
  let current = -1, opener = null;

  function renderModal(i) {
    current = i;
    const d = dishes[i];
    modal.style.setProperty('--bg', d.theme.bg);
    modal.style.setProperty('--fg', d.theme.fg);
    $('#modalNo').textContent = `№ ${d.noStr}`;
    const name = $('#modalName');
    name.innerHTML = phrase(d.name);
    name.style.setProperty('--fs', vw <= 760 ? `${nameSize(d.name, [18, 14, 11.5, 10, 8.6])}vw` : `${nameSize(d.name, [10, 8, 6.6, 5.6, 5])}vw`);
    $('#modalDate').textContent = d.dateStr;
    $('#modalWd').textContent = d.wd;
    const img = $('#modalImg');
    img.src = d.src; img.alt = d.name;
    $('.modal__photo').classList.toggle('is-photo', !!d.photo); // 本物の写真は切り抜かずに全体を見せる
    $('#modalPos').textContent = `${pad(i + 1, 3)} / ${pad(total, 3)}`;
    $('#modalPrev').disabled = i === 0;
    $('#modalNext').disabled = i === total - 1;
    modalContent.classList.remove('is-shown');
    void modalContent.offsetWidth;
    modalContent.classList.add('is-shown');
  }
  function openModal(i, x, y) {
    opener = document.activeElement;
    modal.style.setProperty('--x', `${x}px`);
    modal.style.setProperty('--y', `${y}px`);
    renderModal(i);
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('is-locked');
    cursor.classList.remove('is-on'); peek.classList.remove('is-on');
    $('#modalClose').focus({ preventScroll: true });
  }
  function closeModal() {
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('is-locked');
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    // キーボード操作のときは、押した要素の中心から開く
    const x = e.clientX || r.left + r.width / 2;
    const y = e.clientY || r.top + r.height / 2;
    openModal(+t.dataset.open, x, y);
  });
  $('#modalClose').addEventListener('click', closeModal);
  $('#modalPrev').addEventListener('click', () => current > 0 && renderModal(current - 1));
  $('#modalNext').addEventListener('click', () => current < total - 1 && renderModal(current + 1));
  // スマホ：左右にスワイプして前後の皿へ
  let touchX = 0, touchY = 0;
  modal.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  modal.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && current < total - 1) renderModal(current + 1);
    if (dx > 0 && current > 0) renderModal(current - 1);
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (!modal.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft' && current > 0) renderModal(current - 1);
    if (e.key === 'ArrowRight' && current < total - 1) renderModal(current + 1);
  });
})();
