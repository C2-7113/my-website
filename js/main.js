/* ==========================================================================
   Itadakimasu — 料理の記録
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
  function phraseParts(name) {
    if (!segmenter) return [...name];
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
    return parts;
  }
  const phrase = (name) => (segmenter ? phraseParts(name).map((t) => `<span class="ph">${esc(t)}</span>`).join('') : esc(name));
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
        <span class="poster__top"><span>Itadakimasu</span><span>№ ${d.noStr}</span></span>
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
  track.innerHTML = dishes.map((d, i) => `<div class="archive__item" style="--dy:${DY[i % DY.length]}vh"><div style="--r:${TILT[i % TILT.length]}deg">${posterHTML(d)}</div></div>`).join('');
  const years = [...new Set(dishes.map((d) => d.y))];
  year.textContent = years.length > 1 ? `${years[years.length - 1]}—${String(years[0]).slice(2)}` : String(years[0]);
  $('#archiveCount').textContent = total;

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
  $$('.reveal, .footer .line').forEach((el) => io.observe(el));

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
  // スマホが主役：ポスターを上から下へ流して見る（縦のフィード）。
  // 広い画面のときだけ、縦スクロールを横の動きに変える
  const feedMQ = matchMedia('(max-width: 760px)');
  function layout() {
    vw = innerWidth; vh = innerHeight;
    if (feedMQ.matches) {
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
  // フィードでは、ポスターが画面に入ってきたところで、下からふわっと出す
  const itemIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); itemIO.unobserve(e.target); } });
  }, { threshold: 0.08 });
  $$('.archive__item').forEach((el) => itemIO.observe(el));
  let feedShown = '';
  addEventListener('resize', layout);
  addEventListener('load', layout);
  layout();

  const nav = $('.nav');
  let navShown = '', navAwning = null;
  const navZones = [
    { el: $('.hero'), color: () => 'var(--bone)' },
    { el: archive, color: () => 'var(--ink)' },
    { el: $('.footer'), color: () => 'var(--bone)' },
  ];
  const cursor = $('.cursor');
  const cursorLabel = $('#cursorLabel');

  let sy = scrollY, lastY = sy, vel = 0;
  let mx = 0, my = 0, smx = 0, smy = 0;          // マウス位置（-0.5〜0.5）
  let pointerSeen = false;
  let px = vw / 2, py = vh / 2, cx = px, cy = py;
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

    // ARCHIVE
    const aTop = archive.offsetTop;
    if (feedMQ.matches) {
      // スマホ：下へ読み進めた分だけ、背景の縞に左から色が入る
      const p = clamp((sy - aTop) / Math.max(1, archive.offsetHeight - vh), 0, 1).toFixed(3);
      if (p !== feedShown) { feedShown = p; archive.style.setProperty('--p', p); }
    } else if (sy > aTop - vh && sy < aTop + archive.offsetHeight) {
      // 広い画面：縦スクロールを横の動きに変える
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
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  if (fine) {
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor]');
      cursor.classList.toggle('is-on', !!t);
      if (t) cursorLabel.textContent = t.dataset.cursor;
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
    prepareShare(i);
  }
  function openModal(i, x, y) {
    opener = document.activeElement;
    modal.style.setProperty('--x', `${x}px`);
    modal.style.setProperty('--y', `${y}px`);
    renderModal(i);
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('is-locked');
    cursor.classList.remove('is-on');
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

  /* ==========================================================================
     共有：ポスターを1枚の画像にして、スマホの共有メニュー（Instagram など）へ渡す
     共有メニューの無い端末では、画像として保存する
     ========================================================================== */
  const SHARE_W = 1080, SHARE_H = 1350; // Instagram の縦長（4:5）
  const POSTER_W = 840;                 // 画像の中でのポスターの幅
  // 背景の縞：css の --stripes（色付きの縞）と同じ並び（[右端の位置 %, 色の名前]）
  const STRIPES = [[7, 'navy'], [8.5, 'bone'], [15, 'terracotta'], [18, 'gold'], [27, 'forest'], [30, 'salmon'], [38, 'oxblood'], [39.5, 'bone'], [44, 'sky'], [52, 'ochre'],
    [54, 'ink'], [61, 'olive'], [64, 'terracotta'], [66, 'bone'], [76, 'navy'], [79, 'gold'], [84, 'pink'], [92, 'forest'], [95, 'salmon'], [100, 'oxblood']];
  const FONT = {
    jp: '"Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif',
    serif: '"Instrument Serif", "Shippori Mincho B1", "Hiragino Mincho ProN", serif',
    mono: '"DM Mono", ui-monospace, "SFMono-Regular", Menlo, "Shippori Mincho B1", monospace',
  };
  const rootStyle = getComputedStyle(document.documentElement);
  const cssColor = (v) => { const m = /^var\((--[\w-]+)\)$/.exec(v); return m ? rootStyle.getPropertyValue(m[1]).trim() : v; };

  // 写真の切り抜きの形（css の .m-d などと同じ形になる角の丸み：左上・右上・右下・左下）
  function maskRadii(mask, w, h, u) {
    const half = Math.min(w, h) / 2;
    if (mask === 'm-d') { const r = Math.min(w, h / 2); return [0, r, r, 0]; }
    if (mask === 'm-arch') { const r = Math.min(w / 2, h); return [r, r, 0, 0]; }
    if (mask === 'm-leaf') { const r = Math.min(45 * u, w, h); return [0, r, 0, r]; }
    if (mask === 'm-drop') return [half, half, half, 0];
    return [half, half, half, half];
  }
  function roundedPath(ctx, x, y, w, h, [tl, tr, br, bl]) {
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.arcTo(x + w, y, x + w, y + h, tr);
    ctx.arcTo(x + w, y + h, x, y + h, br);
    ctx.arcTo(x, y + h, x, y, bl);
    ctx.arcTo(x, y, x + w, y, tl);
    ctx.closePath();
  }
  // 料理名を、言葉のかたまりを保ったまま、行の長さがそろうように折り返す
  function wrapName(ctx, name, maxW) {
    const parts = phraseParts(name);
    const width = (a, b) => ctx.measureText(parts.slice(a, b).join('')).width;
    let lines = 1;
    for (let a = 0, b = 1; b <= parts.length; b++) { if (b - a > 1 && width(a, b) > maxW) { lines++; a = b - 1; } }
    let best = null;
    (function tryBreaks(from, left, cuts, widest) {
      if (left === 1) {
        const w = Math.max(widest, width(from, parts.length));
        if (!best || w < best.w) best = { w, cuts: [...cuts, parts.length] };
        return;
      }
      for (let to = from + 1; to <= parts.length - (left - 1); to++) tryBreaks(to, left - 1, [...cuts, to], Math.max(widest, width(from, to)));
    })(0, lines, [], 0);
    return best.cuts.map((to, k) => parts.slice(k ? best.cuts[k - 1] : 0, to).join(''));
  }

  async function drawPoster(d) {
    const u = POSTER_W / 100;                 // css の 1cqw にあたる長さ
    const PH = POSTER_W * 4.2 / 3;
    const pad = 6 * u, inner = POSTER_W - pad * 2;
    const bg = cssColor(d.theme.bg), fg = cssColor(d.theme.fg);
    const bone = cssColor('var(--bone)'), ink = cssColor('var(--ink)');
    let nameSizePx = nameSize(d.name, [20, 16.5, 13.5, 11.5, 10]) * u;

    const img = new Image();
    img.src = d.src;
    await Promise.all([
      img.decode(),
      document.fonts.load(`800 ${nameSizePx}px "Shippori Mincho B1"`, d.name),
      document.fonts.load(`italic ${9 * u}px "Instrument Serif"`, `Itadakimasu ${d.dateStr}`),
      document.fonts.load(`${3.1 * u}px "DM Mono"`, `№ ${d.noStr} ${d.wd}`),
    ]);

    const c = document.createElement('canvas');
    c.width = SHARE_W; c.height = SHARE_H;
    const ctx = c.getContext('2d');
    const spacing = (px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px.toFixed(2)}px`; };

    // 背景：どの皿でも、色付きの縞。その上に、うっすら大きな年号
    let x0 = 0;
    for (const [end, color] of STRIPES) { const x1 = Math.round(SHARE_W * end / 100); ctx.fillStyle = cssColor(`var(--${color})`); ctx.fillRect(x0, 0, x1 - x0, SHARE_H); x0 = x1; }
    ctx.fillStyle = 'rgba(21, 18, 15, 0.075)';
    ctx.font = `italic ${SHARE_W * 0.96}px ${FONT.serif}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(d.y), -SHARE_W * 0.06, SHARE_H * 0.5);

    // ポスター：サイトと同じ傾きで、白ふちと影をつけて置く
    ctx.translate(SHARE_W / 2, SHARE_H / 2);
    ctx.rotate(TILT[d.i % TILT.length] * Math.PI / 180);
    ctx.translate(-POSTER_W / 2, -PH / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(21, 18, 15, 0.45)'; ctx.shadowBlur = 8 * u; ctx.shadowOffsetY = 4 * u;
    ctx.fillStyle = bone;
    ctx.fillRect(-2 * u, -2 * u, POSTER_W + 4 * u, PH + 4 * u);
    ctx.restore();
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, POSTER_W, PH);

    // 上の段：店名と番号、その下の線
    ctx.fillStyle = fg;
    ctx.textBaseline = 'alphabetic';
    const topBase = pad + 4.3 * u;
    ctx.font = `italic ${6 * u}px ${FONT.serif}`;
    ctx.fillText('Itadakimasu', pad, topBase);
    ctx.font = `${3.1 * u}px ${FONT.mono}`;
    spacing(0.31 * u);
    ctx.textAlign = 'right';
    ctx.fillText(`№ ${d.noStr}`, pad + inner, topBase);
    const ruleY = pad + 8 * u;
    ctx.fillRect(pad, ruleY, inner, Math.max(2, 0.3 * u));

    // 料理名
    ctx.textAlign = 'left';
    ctx.font = `800 ${nameSizePx}px ${FONT.jp}`;
    const widestPart = Math.max(...phraseParts(d.name).map((t) => ctx.measureText(t).width));
    if (widestPart > inner) { nameSizePx *= inner / widestPart; ctx.font = `800 ${nameSizePx}px ${FONT.jp}`; } // 長い1語がはみ出すときは、文字を小さくする
    spacing(-0.01 * nameSizePx);
    ctx.textBaseline = 'middle';
    const lineH = nameSizePx * 1.16;
    const nameTop = ruleY + 0.3 * u + 4.5 * u;
    const lines = wrapName(ctx, d.name, inner);
    lines.forEach((t, k) => ctx.fillText(t, pad, nameTop + lineH * (k + 0.5)));

    // 下の段：日付と曜日
    const bottomBase = PH - pad - 1.7 * u;
    ctx.textBaseline = 'alphabetic';
    spacing(0);
    ctx.font = `italic ${9 * u}px ${FONT.serif}`;
    ctx.fillText(d.dateStr, pad, bottomBase);
    ctx.font = `${3.1 * u}px ${FONT.mono}`;
    spacing(0.31 * u);
    ctx.textAlign = 'right';
    ctx.fillText(d.wd, pad + inner, bottomBase);
    spacing(0);

    // 写真：名前と日付のあいだの残りを、切り抜きの形で埋める
    const px = pad, py = nameTop + lineH * lines.length + 4.5 * u;
    const pw = inner, ph = (PH - pad - 9 * u - 4.5 * u) - py;
    if (ph > 0) {
      ctx.save();
      roundedPath(ctx, px, py, pw, ph, maskRadii(d.mask, pw, ph, u));
      ctx.clip();
      ctx.fillStyle = ink;
      ctx.fillRect(px, py, pw, ph);
      const iw = img.naturalWidth || 400, ih = img.naturalHeight || 400;
      const scale = Math.max(pw / iw, ph / ih);
      const sw = pw / scale, sh = ph / scale;
      const [fx, fy] = d.pos.match(/\d+/g).map(Number);
      ctx.drawImage(img, (iw - sw) * fx / 100, (ih - sh) * fy / 100, sw, sh, px, py, pw, ph);
      ctx.restore();
    }

    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('画像をつくれませんでした');
    return new File([blob], `itadakimasu-${d.noStr}.jpg`, { type: 'image/jpeg' });
  }

  const shareBtn = $('#modalShare');
  const SHARE_LABEL = shareBtn.textContent;
  const canShareFiles = () => !!(navigator.share && navigator.canShare);
  let shareMade = { i: -1, file: null }; // いま開いている皿の画像（つくっている途中の約束ごと持つ）
  let shareTimer = 0, shareLabelTimer = 0;
  function posterFile(i) {
    if (shareMade.i !== i) {
      const made = { i, file: drawPoster(dishes[i]) };
      made.file.catch(() => { if (shareMade === made) shareMade = { i: -1, file: null }; }); // 失敗したら、次に押したときにつくり直す
      shareMade = made;
    }
    return shareMade.file;
  }
  // ボタンを押してから共有メニューが開くまでに間があくと、ブラウザに断られることがある。
  // 開いて少し落ち着いたところで先につくっておき、押したらすぐ渡せるようにする
  function prepareShare(i) {
    clearTimeout(shareTimer);
    shareLabel(SHARE_LABEL);
    if (!canShareFiles()) return;
    shareTimer = setTimeout(() => { if (current === i && modal.classList.contains('is-open')) posterFile(i).catch(() => {}); }, 900);
  }
  function shareLabel(text, back) {
    clearTimeout(shareLabelTimer);
    shareBtn.textContent = text;
    if (back) shareLabelTimer = setTimeout(() => { shareBtn.textContent = SHARE_LABEL; }, 2600);
  }
  shareBtn.addEventListener('click', async () => {
    if (current < 0 || shareBtn.disabled) return;
    shareBtn.disabled = true;
    shareLabel('Making…');
    try {
      const file = await posterFile(current);
      if (canShareFiles() && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          shareLabel(SHARE_LABEL);
        } catch (err) {
          if (err && err.name === 'NotAllowedError') shareLabel('Tap again', true); // 画像はもうできているので、次はすぐ開く
          else if (err && err.name === 'AbortError') shareLabel(SHARE_LABEL);        // 自分で閉じた
          else throw err;
        }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        shareLabel('Saved ↓', true);
      }
    } catch (err) {
      console.error('共有用の画像をつくれませんでした', err);
      shareLabel('Failed', true);
    } finally {
      shareBtn.disabled = false;
    }
  });
})();
