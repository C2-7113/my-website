/* ==========================================================================
   Fait Maison — 投稿ページ
   写真を選んで料理名を入れると、
     1. 写真をこの端末の中で縮小する（位置情報などの埋め込み情報もここで消える）
     2. 写真を GitHub の photos/web に保存する
     3. data/dishes.json に1件足す
   までを行う。サーバーは使わず、GitHub に直接書き込む。

   post.html?dry を開くと「お試しモード」になり、実際には何も送らない。
   ========================================================================== */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const DRY = new URLSearchParams(location.search).has('dry');
  const STORE_KEY = 'fait-maison-post';
  const DATA = 'data/dishes.json';
  const PHOTO_DIR = 'photos/web';
  const MAX_PX = 1800;      // 長辺
  const QUALITY = 0.82;
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- 設定（この端末の中にだけ保存） ---------- */
  // GitHub Pages の住所（ユーザー名.github.io/リポジトリ名/）から、保管場所を自動で読み取る
  function guessRepo() {
    const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    if (!m) return {};
    const first = location.pathname.split('/').filter(Boolean)[0] || '';
    return { owner: m[1], repo: first && !first.includes('.') ? first : `${m[1]}.github.io` };
  }
  function loadConfig() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) { saved = {}; }
    return { branch: 'main', ...guessRepo(), ...saved };
  }
  let cfg = loadConfig();
  const configured = () => DRY || !!(cfg.owner && cfg.repo && cfg.branch && cfg.token);

  /* ---------- 文字と写真を GitHub が受け取れる形にする ---------- */
  function textToB64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const b64ToText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const blobToB64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');
  const serialize = (list) => `[\n${list.map((d) => `  ${JSON.stringify(d)}`).join(',\n')}\n]\n`;

  /* ---------- GitHub とのやりとり ---------- */
  const dry = { list: null, log: [] }; // お試しモード用の、仮の保管場所
  async function api(path, opts = {}) {
    const res = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}${path ? `/${path}` : ''}`, {
      ...opts,
      // GitHub の返事はブラウザが1分ほど覚えてしまう。覚えた古い内容をもとに書き込むと食い違うので、毎回取り直す
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cfg.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (!res.ok) {
      let msg = '';
      try { msg = (await res.json()).message || ''; } catch (e) { /* 本文なし */ }
      const err = new Error(msg || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }
  async function readList() {
    if (DRY) {
      if (!dry.list) dry.list = await fetch(DATA, { cache: 'no-store' }).then((r) => r.json());
      return { list: dry.list.slice(), sha: 'dry' };
    }
    const f = await api(`contents/${encPath(DATA)}?ref=${encodeURIComponent(cfg.branch)}`);
    return { list: JSON.parse(b64ToText(f.content)), sha: f.sha };
  }
  async function writeList(list, sha, message) {
    if (DRY) { dry.list = list.slice(); dry.log.push({ put: DATA, message, entries: list.length }); return; }
    await api(`contents/${encPath(DATA)}`, {
      method: 'PUT',
      body: JSON.stringify({ message, content: textToB64(serialize(list)), sha, branch: cfg.branch }),
    });
  }
  // 一覧を読み、変更して書き戻す。ふたりが同時に投稿して食い違ったら、少し待って読み直し、やり直す
  async function updateList(change, message) {
    for (let attempt = 0; ; attempt++) {
      const { list, sha } = await readList();
      const next = change(list);
      try { await writeList(next, sha, message); return next; }
      catch (err) {
        if ((err.status !== 409 && err.status !== 422) || attempt >= 2) throw err;
        await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
      }
    }
  }
  async function putPhoto(path, blob, message) {
    if (DRY) { dry.log.push({ put: path, message, kb: Math.round(blob.size / 1024) }); return; }
    await api(`contents/${encPath(path)}`, {
      method: 'PUT',
      body: JSON.stringify({ message, content: await blobToB64(blob), branch: cfg.branch }),
    });
  }
  async function removePhoto(path, message) {
    if (DRY) { dry.log.push({ delete: path, message }); return; }
    const f = await api(`contents/${encPath(path)}?ref=${encodeURIComponent(cfg.branch)}`);
    await api(`contents/${encPath(path)}`, {
      method: 'DELETE',
      body: JSON.stringify({ message, sha: f.sha, branch: cfg.branch }),
    });
  }
  function explain(err) {
    if (err && err.status === 401) return '鍵が正しくないか、期限が切れています。「設定」から登録し直してください。';
    if (err && err.status === 403) return '鍵に書き込みの権限がありません。鍵の権限（Contents: Read and write）を確かめてください。';
    if (err && err.status === 404) return '保管場所が見つかりません。ユーザー名・リポジトリ名と、鍵の対象を確かめてください。';
    if (err && err.status === 409) return 'ほかの変更と重なりました。1分ほど待って、もう一度ためしてください。';
    if (err instanceof TypeError) return '通信できませんでした。電波のよい場所で、もう一度ためしてください。';
    return `うまくいきませんでした（${(err && err.message) || '原因不明'}）`;
  }

  /* ---------- 写真：撮影日を読む、縮小する ---------- */
  const stamp = (d) => ({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}${pad(d.getMinutes())}` });
  // 実在する日付で、まだ来ていない日でもないこと
  function realDay(y, m, d) {
    const day = new Date(y, m - 1, d);
    return y >= 2000 && day.getMonth() === m - 1 && day.getDate() === d && day.getTime() < Date.now() + 86400000;
  }

  // 撮影情報（v はその中身だけを切り出したもの）から、撮影日時を読む
  function exifDate(v) {
    const le = v.getUint16(0) === 0x4949;
    const u16 = (p) => v.getUint16(p, le);
    const u32 = (p) => v.getUint32(p, le);
    const table = (start) => { const tags = {}; const n = u16(start); for (let i = 0; i < n; i++) { const e = start + 2 + i * 12; tags[u16(e)] = e; } return tags; };
    const text = (e) => { const count = u32(e + 4); const p = count > 4 ? u32(e + 8) : e + 8; let s = ''; for (let i = 0; i < count - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; };
    const main = table(u32(4));
    const sub = main[0x8769] ? table(u32(main[0x8769] + 8)) : {};
    // 撮影した日時 → 取り込んだ日時 → 保存した日時 の順に、読めたものを使う
    for (const e of [sub[0x9003], sub[0x9004], main[0x0132]]) {
      const m = e && text(e).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/);
      if (m && realDay(+m[1], +m[2], +m[3])) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}${m[5]}` };
    }
    return null;
  }
  // JPEG：先頭近くに撮影情報のかたまりがある
  function jpegExif(v) {
    let o = 2;
    while (o + 10 < v.byteLength) {
      const marker = v.getUint16(o);
      if ((marker & 0xff00) !== 0xff00) break;
      const size = v.getUint16(o + 2);
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return new DataView(v.buffer, o + 10, Math.min(size - 8, v.byteLength - o - 10));
      o += 2 + size;
    }
    return null;
  }
  // HEIC（iPhone の標準の形式）：入れ子の箱でできている。目次（meta）から撮影情報のありかを調べて、そこだけ読む
  async function heicExif(file, v) {
    const str = (p) => String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));
    const num = (p, bytes) => { let n = 0; for (let i = 0; i < bytes; i++) n = n * 256 + v.getUint8(p + i); return n; };
    const boxes = (from, to) => {
      const found = {};
      for (let o = from; o + 8 <= to;) {
        let size = v.getUint32(o), head = 8;
        if (size === 1) { size = num(o + 8, 8); head = 16; }
        if (size === 0) size = to - o;
        if (size < head) break;
        (found[str(o + 4)] = found[str(o + 4)] || []).push({ start: o + head, end: Math.min(o + size, to) });
        o += size;
      }
      return found;
    };
    const meta = (boxes(0, v.byteLength).meta || [])[0];
    if (!meta) return null;
    const inner = boxes(meta.start + 4, meta.end);
    const iinf = (inner.iinf || [])[0];
    const iloc = (inner.iloc || [])[0];
    if (!iinf || !iloc) return null;

    // 入っているものの一覧から、撮影情報の番号を探す
    let id = -1;
    for (const b of boxes(iinf.start + (v.getUint8(iinf.start) ? 8 : 6), iinf.end).infe || []) {
      const ver = v.getUint8(b.start);
      if (ver < 2) continue;
      const wide = ver === 2 ? 2 : 4;
      if (str(b.start + 4 + wide + 2) === 'Exif') { id = num(b.start + 4, wide); break; }
    }
    if (id < 0) return null;

    // 置き場所の一覧から、その番号の位置と長さを探す
    const ver = v.getUint8(iloc.start);
    const offSize = v.getUint8(iloc.start + 4) >> 4, lenSize = v.getUint8(iloc.start + 4) & 15;
    const baseSize = v.getUint8(iloc.start + 5) >> 4, idxSize = ver ? v.getUint8(iloc.start + 5) & 15 : 0;
    const wide = ver < 2 ? 2 : 4;
    const count = num(iloc.start + 6, wide);
    let o = iloc.start + 6 + wide;
    for (let i = 0; i < count; i++) {
      const item = num(o, wide); o += wide;
      const method = ver ? num(o, 2) & 15 : 0; if (ver) o += 2;
      o += 2;
      const base = num(o, baseSize); o += baseSize;
      const extents = num(o, 2); o += 2;
      let at = 0, len = 0;
      for (let k = 0; k < extents; k++) {
        o += idxSize;
        const off = num(o, offSize); o += offSize;
        const l = num(o, lenSize); o += lenSize;
        if (k === 0) { at = base + off; len = l; }
      }
      if (item !== id) continue;
      if (method !== 0 || len < 12 || len > 1048576) return null;
      const d = new DataView(await file.slice(at, at + len).arrayBuffer());
      const skip = 4 + d.getUint32(0); // 先頭の4バイトが、本体までの距離
      return new DataView(d.buffer, skip, d.byteLength - skip);
    }
    return null;
  }
  // ファイル名に入っている日付（例: 2026-12-01_1930.jpg、IMG_20261201_193000.jpg）
  function nameDate(name) {
    const m = String(name || '').match(/(?:^|\D)(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})(?:[-_ T.]?([01]\d|2[0-3])[-_.:]?([0-5]\d))?(?!\d{3})/);
    if (!m || !realDay(+m[1], +m[2], +m[3])) return null;
    return { date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] ? `${m[4]}${m[5]}` : '' };
  }
  // 選んだ写真から、日付の候補を出す。from は、どこから読んだか（photo: 撮影日 / name: ファイル名 / file: ファイルの日付）
  async function photoDate(file) {
    try {
      const v = new DataView(await file.slice(0, 524288).arrayBuffer());
      const exif = v.getUint16(0) === 0xffd8 ? jpegExif(v) : v.getUint32(4) === 0x66747970 ? await heicExif(file, v) : null;
      const taken = exif && exifDate(exif);
      if (taken) return { ...taken, from: 'photo' };
    } catch (e) { /* 読めない形式は、撮影日なしとして扱う */ }
    const modified = stamp(new Date(file.lastModified || Date.now()));
    const named = nameDate(file.name);
    return named ? { date: named.date, time: named.time || modified.time, from: 'name' } : { ...modified, from: 'file' };
  }

  // 長辺 1800px の JPEG に描き直す。描き直すことで、位置情報などの埋め込み情報は残らない
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, MAX_PX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', QUALITY));
      if (!blob) throw new Error('写真を変換できませんでした');
      return blob;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------- 画面 ---------- */
  const el = {
    setup: $('#setup'), openSetup: $('#openSetup'), saveSetup: $('#saveSetup'), clearSetup: $('#clearSetup'), setupStatus: $('#setupStatus'),
    owner: $('#cfgOwner'), repo: $('#cfgRepo'), branch: $('#cfgBranch'), token: $('#cfgToken'),
    form: $('#form'), file: $('#file'), box: $('#photoBox'), hint: $('#photoHint'), preview: $('#preview'), dot: $('#focusDot'),
    focusRow: $('#focusRow'), round: $('#roundPreview'), change: $('#changePhoto'),
    name: $('#name'), date: $('#date'), dateNote: $('#dateNote'), submit: $('#submit'), status: $('#status'),
    list: $('#list'), listStatus: $('#listStatus'),
  };
  function say(node, text, kind) {
    node.textContent = text;
    node.className = `status${kind ? ` is-${kind}` : ''}`;
  }

  // 設定
  function fillSetup() {
    el.owner.value = cfg.owner || '';
    el.repo.value = cfg.repo || '';
    el.branch.value = cfg.branch || 'main';
    el.token.value = '';
    el.token.placeholder = cfg.token ? '登録済み（変えるときだけ入力）' : 'github_pat_…';
  }
  el.openSetup.addEventListener('click', () => { el.setup.hidden = !el.setup.hidden; if (!el.setup.hidden) { fillSetup(); el.setup.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  el.saveSetup.addEventListener('click', async () => {
    const next = {
      owner: el.owner.value.trim(), repo: el.repo.value.trim(), branch: el.branch.value.trim() || 'main',
      token: el.token.value.trim() || cfg.token || '',
    };
    if (!next.owner || !next.repo || !next.token) { say(el.setupStatus, 'ユーザー名・リポジトリ名・鍵をすべて入れてください。', 'err'); return; }
    const before = cfg;
    cfg = next;
    el.saveSetup.disabled = true;
    say(el.setupStatus, '鍵を確かめています…');
    try {
      const repo = await api('');
      if (repo.permissions && repo.permissions.push === false) { const e = new Error('no push'); e.status = 403; throw e; }
      localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
      say(el.setupStatus, '保存しました。この端末から投稿できます。', 'ok');
      el.setup.hidden = true;
      say(el.status, '');
      loadRecent();
    } catch (err) {
      cfg = before;
      say(el.setupStatus, explain(err), 'err');
    } finally {
      el.saveSetup.disabled = false;
    }
  });
  el.clearSetup.addEventListener('click', () => {
    if (!confirm('この端末に保存した鍵を消します。よろしいですか？')) return;
    localStorage.removeItem(STORE_KEY);
    cfg = loadConfig();
    fillSetup();
    say(el.setupStatus, 'この端末から鍵を消しました。', 'ok');
  });

  // 写真えらび
  let picked = null; // { blob, url, time, focus: {x, y} }
  // 日付の候補をどこから入れたかを、日付の下に添える（自分で直したら消す）
  const DATE_NOTES = {
    photo: '写真の撮影日を入れました。違うときは直してください。',
    name: 'ファイル名の日付を入れました。違うときは直してください。',
    file: '写真に撮影日が残っていなかったので、ファイルの日付を入れました。合っているか確かめてください。',
  };
  function noteDate(from) {
    el.dateNote.textContent = DATE_NOTES[from] || '';
    el.dateNote.hidden = !DATE_NOTES[from];
  }
  el.date.addEventListener('input', () => noteDate(''));
  function showFocus() {
    const { x, y } = picked.focus;
    el.dot.style.left = `${x}%`;
    el.dot.style.top = `${y}%`;
    el.round.style.objectPosition = `${x}% ${y}%`;
  }
  function clearPhoto() {
    if (picked) URL.revokeObjectURL(picked.url);
    picked = null;
    el.file.value = '';
    el.preview.hidden = true; el.dot.hidden = true; el.focusRow.hidden = true; el.hint.hidden = false;
    el.box.classList.remove('has-photo');
    noteDate('');
  }
  el.file.addEventListener('change', async () => {
    const file = el.file.files && el.file.files[0];
    if (!file) return;
    say(el.status, '写真を準備しています…');
    try {
      const [blob, when] = await Promise.all([shrink(file), photoDate(file)]);
      if (picked) URL.revokeObjectURL(picked.url);
      picked = { blob, url: URL.createObjectURL(blob), time: when.time, focus: { x: 50, y: 50 } };
      el.preview.src = picked.url; el.round.src = picked.url;
      el.preview.hidden = false; el.dot.hidden = false; el.focusRow.hidden = false; el.hint.hidden = true;
      el.box.classList.add('has-photo');
      el.date.value = when.date;
      noteDate(when.from);
      showFocus();
      say(el.status, '');
      if (!el.name.value) el.name.focus({ preventScroll: true });
    } catch (err) {
      clearPhoto();
      say(el.status, 'この写真は読み込めませんでした。別の写真か、JPEG に書き出したものでためしてください。', 'err');
    }
  });
  // 写真が入ったあとは、タップで「丸く切り抜くときの中心」を決める
  el.box.addEventListener('click', (e) => {
    if (!picked) return; // まだ無いときは、ふつうに写真えらびが開く
    e.preventDefault();
    const r = el.preview.getBoundingClientRect();
    picked.focus = {
      x: Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))),
      y: Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))),
    };
    showFocus();
  });
  el.change.addEventListener('click', () => el.file.click());

  // 投稿
  let known = []; // いま分かっている一覧（ファイル名の重なりを避けるのに使う）
  const justPosted = {}; // 投稿した直後は、サイト側にまだ写真が無いので、手元の写真を見せる
  el.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.name.value.trim();
    const date = el.date.value;
    if (!configured()) { say(el.status, '先に「設定」で鍵を登録してください。', 'err'); el.setup.hidden = false; fillSetup(); return; }
    if (!picked) { say(el.status, '写真をえらんでください。', 'err'); return; }
    if (!name) { say(el.status, '料理名を入れてください。', 'err'); el.name.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { say(el.status, '日付を入れてください。', 'err'); return; }

    let path = `${PHOTO_DIR}/${date}_${picked.time}.jpg`;
    if (known.some((d) => d.photo === path)) path = `${PHOTO_DIR}/${date}_${picked.time}${pad(new Date().getSeconds())}.jpg`;
    const entry = { date, name, photo: path };
    if (picked.focus.x !== 50 || picked.focus.y !== 50) entry.focus = `${picked.focus.x}% ${picked.focus.y}%`;

    el.submit.disabled = true;
    try {
      say(el.status, '写真を送っています…');
      await putPhoto(path, picked.blob, `料理を追加：${name}（写真）`);
      say(el.status, '一覧に足しています…');
      known = await updateList((list) => [entry, ...list.filter((d) => d.photo !== path)], `料理を追加：${name}`);
      justPosted[path] = URL.createObjectURL(picked.blob);
      el.status.className = 'status is-ok';
      el.status.textContent = DRY ? 'お試しモード：ここまで問題なく進みました（実際には送っていません）。' : '投稿しました。1〜2分でサイトに載ります。';
      if (!DRY) { const a = document.createElement('a'); a.href = './'; a.textContent = ' サイトを見る'; el.status.appendChild(a); }
      el.name.value = '';
      clearPhoto();
      renderList();
    } catch (err) {
      say(el.status, explain(err), 'err');
    } finally {
      el.submit.disabled = false;
    }
  });

  // 最近の投稿：直す・消す
  let shown = 12;
  function renderList() {
    el.list.textContent = '';
    const all = known.slice().sort((a, b) => b.date.localeCompare(a.date) || String(b.photo).localeCompare(String(a.photo)));
    const recent = all.slice(0, shown);
    if (!recent.length) { say(el.listStatus, 'まだ投稿がありません。'); return; }
    say(el.listStatus, '');
    // 古い投稿も直せるように、続きを足していける
    if (all.length > shown) {
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'textbtn'; more.textContent = `もっと見る（あと${all.length - shown}件）`;
      more.addEventListener('click', () => { shown += 12; renderList(); });
      queueMicrotask(() => { const li = document.createElement('li'); li.className = 'item item--more'; li.appendChild(more); el.list.appendChild(li); });
    }
    for (const d of recent) {
      const li = document.createElement('li');
      li.className = 'item';
      const thumb = document.createElement('span'); thumb.className = 'item__thumb';
      if (d.photo) { const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.src = justPosted[d.photo] || d.photo; if (d.focus) img.style.objectPosition = d.focus; thumb.appendChild(img); }
      const name = document.createElement('p'); name.className = 'item__name'; name.textContent = d.name;
      const meta = document.createElement('p'); meta.className = 'item__meta';
      const day = document.createElement('span'); day.textContent = d.date.replace(/-/g, '.');
      const fix = document.createElement('button'); fix.type = 'button'; fix.className = 'textbtn'; fix.textContent = '直す';
      const del = document.createElement('button'); del.type = 'button'; del.className = 'textbtn'; del.textContent = '消す';
      meta.append(day, fix, del);
      li.append(thumb, name, meta);
      fix.addEventListener('click', () => openEdit(li, d));
      del.addEventListener('click', () => remove(d));
      el.list.appendChild(li);
    }
  }
  function openEdit(li, d) {
    if (li.querySelector('.item__edit')) return;
    const box = document.createElement('div'); box.className = 'item__edit';
    box.innerHTML = '<label class="field"><span>料理名</span><input type="text" maxlength="40"></label><label class="field"><span>日付</span><input type="date"></label><div class="row"><button class="btn" type="button">保存する</button><button class="textbtn" type="button">やめる</button></div>';
    const [nameIn, dateIn] = box.querySelectorAll('input');
    const [save, cancel] = box.querySelectorAll('button');
    nameIn.value = d.name; dateIn.value = d.date;
    cancel.addEventListener('click', () => box.remove());
    save.addEventListener('click', async () => {
      const name = nameIn.value.trim(); const date = dateIn.value;
      if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { say(el.listStatus, '料理名と日付を入れてください。', 'err'); return; }
      if (!configured()) { say(el.listStatus, '先に「設定」で鍵を登録してください。', 'err'); return; }
      save.disabled = true;
      say(el.listStatus, '直しています…');
      try {
        known = await updateList((list) => list.map((x) => (x.photo === d.photo ? { ...x, name, date } : x)), `料理を修正：${name}`);
        renderList();
        say(el.listStatus, DRY ? 'お試しモード：直せました（実際には送っていません）。' : '直しました。1〜2分でサイトに反映されます。', 'ok');
      } catch (err) { say(el.listStatus, explain(err), 'err'); save.disabled = false; }
    });
    li.appendChild(box);
    nameIn.focus();
  }
  async function remove(d) {
    if (!configured()) { say(el.listStatus, '先に「設定」で鍵を登録してください。', 'err'); return; }
    if (!confirm(`「${d.name}」（${d.date}）を消します。写真も消え、元に戻せません。よろしいですか？`)) return;
    say(el.listStatus, '消しています…');
    try {
      known = await updateList((list) => list.filter((x) => x.photo !== d.photo), `料理を削除：${d.name}`);
      renderList();
      // 一覧から外したあとで写真を消す（順番が逆だと、写真の無い料理がサイトに出てしまう）
      try { if (d.photo) await removePhoto(d.photo, `料理を削除：${d.name}（写真）`); }
      catch (err) { say(el.listStatus, '一覧からは消しましたが、写真のファイルは消せませんでした。', 'err'); return; }
      say(el.listStatus, DRY ? 'お試しモード：消せました（実際には送っていません）。' : '消しました。1〜2分でサイトに反映されます。', 'ok');
    } catch (err) { say(el.listStatus, explain(err), 'err'); }
  }
  async function loadRecent() {
    try {
      // 鍵があれば GitHub の最新を、無ければ公開されている一覧を見せる
      known = configured() ? (await readList()).list : await fetch(DATA, { cache: 'no-cache' }).then((r) => r.json());
      renderList();
    } catch (err) {
      say(el.listStatus, configured() ? explain(err) : '', 'err');
    }
  }

  /* ---------- はじめに ---------- */
  el.date.value = stamp(new Date()).date;
  fillSetup();
  if (DRY) say(el.status, 'お試しモード：実際には何も送りません。', 'ok');
  else if (!configured()) { el.setup.hidden = false; say(el.status, '先に上の「はじめての設定」を済ませてください。'); }
  loadRecent();

  // 確認用（お試しモードのときだけ、何を送ろうとしたかを覗ける）
  if (DRY) window.__dry = dry;
})();
