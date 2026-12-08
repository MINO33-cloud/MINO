import './style.css';
import data from './data.json';
import mapUrl from './map.png';
import {
  byId, cleanRecs, haystack, isBought, parsePrice, queryKey, starCount, subtotal, total, won,
  type Booth, type Rec, type Recs, type Top,
} from './logic.ts';

const booths = data.booths as Booth[];
const tops = data.top as Top[];
const info = data.info as { k: string; v: string }[];
const boothById = new Map(booths.map((b) => [b.id, b]));
const topById = new Map(tops.map((t) => [t.id, t]));

// 종류별 색 (글자와 함께 표시)
const TYPES: [string, string][] = [
  ['국산 와인', '#B4234F'], ['수입 와인', '#6D3CA6'], ['막걸리·약주', '#8A6D1E'],
  ['사케·백주', '#1F6FB2'], ['위스키·증류주', '#B35A00'], ['과실주·리큐르', '#2F8A3E'],
  ['맥주·RTD', '#C08A00'], ['안주·식품', '#0F7C80'], ['용품·기타', '#6B7280'],
];
const typeColor = new Map(TYPES);

// ---------- 저장 ----------
const KEY = 'busan-expo-2026.v1';
function load(): Recs {
  const raw = localStorage.getItem(KEY);
  if (!raw) return {};
  try {
    return cleanRecs(JSON.parse(raw), new Set(boothById.keys()));
  } catch {
    localStorage.setItem(KEY + '.broken', raw); // 깨진 기록을 덮어쓰기 전에 보관
    return {};
  }
}
let recs: Recs = load();
const rec = (id: string): Rec => recs[id] || {};
function update(id: string, patch: Partial<Rec>) {
  const r = { ...rec(id), ...patch };
  for (const k of Object.keys(r) as (keyof Rec)[]) if (r[k] === undefined || r[k] === false || r[k] === '' || r[k] === 0) delete r[k];
  if (Object.keys(r).length) recs[id] = r;
  else delete recs[id];
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, records: recs }));
  } catch {
    toast('저장 실패: 저장 공간을 확인하세요');
  }
  renderTab(current);
}

// ---------- 공통 ----------
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';

const chip = (type: string) => `<span class="chip" style="--c:${typeColor.get(type) || '#6B7280'}">${esc(type)}</span>`;
const starsHtml = (s: string) =>
  s === '–' ? '<span class="stars none" aria-label="추천도 없음">추천도 –</span>' : `<span class="stars" aria-label="추천도 ${starCount(s)}점">${esc(s)}</span>`;

function card(b: Booth) {
  const r = rec(b.id);
  const t = topById.get(b.id);
  return `<article class="card${r.visited ? ' is-visited' : ''}" data-id="${b.id}">
    <button class="card-main" data-act="open" aria-label="${esc(b.id + ' ' + b.name)} 자세히">
      <span class="booth-col">${current === 'top' && t ? `<span class="order">${t.order}번째</span>` : ''}<span class="booth-no">${b.id}</span></span>
      <span class="card-body">
        <span class="card-name">${esc(b.name)}</span>
        <span class="card-meta">${chip(b.type)}${starsHtml(b.stars)}</span>
        ${current === 'top' && t ? `<span class="card-try">${esc(t.tryThis)}</span>` : ''}
        <span class="card-price">참고가 ${esc(b.price.replace(/\n/g, ' · '))}</span>
      </span>
    </button>
    <div class="card-acts">
      <button class="tog fav" data-act="fav" aria-pressed="${!!r.fav}">${ICON_HEART}<span>찜</span></button>
      <button class="tog visit" data-act="visited" aria-pressed="${!!r.visited}">${ICON_CHECK}<span>방문</span></button>
    </div>
  </article>`;
}

let toastTimer = 0;
function toast(msg: string) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 1600);
}

// ---------- 탭 ----------
type Tab = 'top' | 'all' | 'map' | 'me';
const TITLES: Record<Tab, string> = { top: '꼭 들를 TOP 15', all: '전체 부스 189곳', map: '부스 배치도', me: '내 기록' };
let current: Tab = 'top';
const scrollPos: Partial<Record<Tab, number>> = {};

function showTab(tab: Tab) {
  if (tab === current) {
    window.scrollTo(0, 0);
    return;
  }
  scrollPos[current] = window.scrollY;
  current = tab;
  document.querySelectorAll<HTMLElement>('.tab').forEach((s) => (s.hidden = s.id !== 'tab-' + tab));
  document.querySelectorAll('.tabbar button').forEach((b) => {
    if ((b as HTMLElement).dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('#title').textContent = TITLES[tab];
  document.body.classList.toggle('map-mode', tab === 'map');
  renderTab(tab);
  window.scrollTo(0, scrollPos[tab] || 0);
  if (tab === 'map') mapView.show();
}

function renderTab(tab: Tab) {
  if (tab === 'top') renderTop();
  if (tab === 'all') renderAllList();
  if (tab === 'me') renderMe();
}

// ---------- 추천 ----------
function renderTop() {
  const done = tops.filter((t) => rec(t.id).visited).length;
  $('#tab-top').innerHTML = `
    <div class="progress" role="group" aria-label="방문 진행률">
      <p><strong>15곳 중 ${done}곳 방문</strong></p>
      <div class="bar"><span style="width:${(done / 15) * 100}%"></span></div>
      <p class="note">${esc(data.topNote)}</p>
    </div>
    <div class="list">${tops.map((t) => card(boothById.get(t.id)!)).join('')}</div>`;
}

// ---------- 전체 ----------
const filters = { q: '', type: '', stars: '', fav: false, unvisited: false, sort: 'id' };
function setupAll() {
  const el = $('#tab-all');
  el.innerHTML = `
    <div class="controls">
      <label class="search"><span class="sr">검색</span>
        <input id="q" type="search" placeholder="부스 번호·업체·품목·맛·지역" autocomplete="off" enterkeyhint="search" />
      </label>
      <div class="row">
        <label><span class="sr">종류</span><select id="f-type"><option value="">종류 전체</option>${TYPES.map(([t]) => `<option>${t}</option>`).join('')}</select></label>
        <label><span class="sr">추천도</span><select id="f-stars"><option value="">추천도 전체</option>${[5, 4, 3, 2].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}<option value="0">–</option></select></label>
      </div>
      <div class="row">
        <button class="pill" id="f-fav" aria-pressed="false">찜한 곳</button>
        <button class="pill" id="f-unvisited" aria-pressed="false">안 간 곳</button>
        <label><span class="sr">정렬</span><select id="f-sort"><option value="id">부스 번호순</option><option value="stars">추천도순</option></select></label>
      </div>
      <p class="note">${esc(data.allNote.split('|').slice(1).map((s) => s.trim()).join(' · '))}</p>
    </div>
    <p class="count" id="all-count" aria-live="polite"></p>
    <div class="list" id="all-list"></div>`;
  const inp = $<HTMLInputElement>('#q');
  inp.addEventListener('input', () => { filters.q = inp.value; renderAllList(); });
  const sel = (id: string, k: 'type' | 'stars' | 'sort') =>
    $<HTMLSelectElement>(id).addEventListener('change', (e) => { filters[k] = (e.target as HTMLSelectElement).value; renderAllList(); });
  sel('#f-type', 'type'); sel('#f-stars', 'stars'); sel('#f-sort', 'sort');
  for (const [id, k] of [['#f-fav', 'fav'], ['#f-unvisited', 'unvisited']] as const) {
    const b = $(id);
    b.addEventListener('click', () => { filters[k] = !filters[k]; b.setAttribute('aria-pressed', String(filters[k])); renderAllList(); });
  }
}

function renderAllList() {
  const q = queryKey(filters.q);
  let list = booths.filter((b) =>
    (!q || haystack(b).includes(q)) &&
    (!filters.type || b.type === filters.type) &&
    (!filters.stars || starCount(b.stars) === Number(filters.stars)) &&
    (!filters.fav || rec(b.id).fav) &&
    (!filters.unvisited || !rec(b.id).visited));
  list = filters.sort === 'stars' ? list.sort((a, b) => starCount(b.stars) - starCount(a.stars) || byId(a, b)) : list.sort(byId);
  $('#all-count').textContent = `${list.length}곳`;
  $('#all-list').innerHTML = list.length ? list.map(card).join('') : '<p class="empty">조건에 맞는 부스가 없어요.</p>';
}

// ---------- 지도 ----------
const mapView = (() => {
  const el = $('#tab-map');
  el.innerHTML = `
    <div class="map-view" id="map-view">
      <img id="map-img" src="${mapUrl}" alt="부스 배치도" draggable="false" />
    </div>
    <p class="map-hint">두 손가락으로 확대 · 두 번 탭하면 확대/전체</p>
    <div class="map-btns">
      <button data-z="in" aria-label="확대">+</button>
      <button data-z="out" aria-label="축소">−</button>
      <button data-z="fit" aria-label="전체 보기">전체</button>
    </div>`;
  const view = $('#map-view');
  const img = $<HTMLImageElement>('#map-img');
  let s = 1, x = 0, y = 0, min = 0.1, max = 1.5, ready = false;
  const pts = new Map<number, { x: number; y: number }>();
  let lastTap = { t: 0, x: 0, y: 0 }, moved = 0;

  const apply = () => {
    s = Math.min(max, Math.max(min, s));
    const W = view.clientWidth, H = view.clientHeight, w = img.naturalWidth * s, h = img.naturalHeight * s;
    x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x));
    y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
    img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
  };
  const fit = () => {
    if (!img.naturalWidth || !view.clientWidth) return;
    min = Math.min(view.clientWidth / img.naturalWidth, view.clientHeight / img.naturalHeight);
    s = min; x = 0; y = 0; ready = true; apply();
  };
  const zoomAt = (f: number, cx: number, cy: number) => {
    const ns = Math.min(max, Math.max(min, s * f));
    x = cx - ((cx - x) * ns) / s; y = cy - ((cy - y) * ns) / s; s = ns; apply();
  };
  const local = (e: PointerEvent) => { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  view.addEventListener('pointerdown', (e) => {
    try { view.setPointerCapture(e.pointerId); } catch { /* 합성 포인터 등 */ }
    pts.set(e.pointerId, local(e));
    if (pts.size === 1) moved = 0;
  });
  view.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    if (pts.size === 1) {
      x += p.x - prev.x; y += p.y - prev.y; moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
      pts.set(e.pointerId, p); apply();
    } else if (pts.size === 2) {
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
      const c0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 }, c1 = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
      x += c1.x - c0.x; y += c1.y - c0.y; moved = 99;
      pts.set(e.pointerId, p);
      if (d0 > 0) zoomAt(d1 / d0, c1.x, c1.y); else apply();
    }
  });
  const end = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    if (!p || pts.size || moved > 10 || e.type === 'pointercancel') return;
    const now = Date.now();
    if (now - lastTap.t < 350 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40) {
      if (s < min * 3) zoomAt(Math.max(min * 6, 0.6) / s, p.x, p.y);
      else fit();
      lastTap.t = 0;
    } else lastTap = { t: now, x: p.x, y: p.y };
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('wheel', (e) => { e.preventDefault(); const p = local(e as unknown as PointerEvent); zoomAt(Math.exp(-e.deltaY * 0.002), p.x, p.y); }, { passive: false });
  el.querySelector('.map-btns')!.addEventListener('click', (e) => {
    const z = (e.target as HTMLElement).closest('button')?.dataset.z;
    const cx = view.clientWidth / 2, cy = view.clientHeight / 2;
    if (z === 'in') zoomAt(1.8, cx, cy);
    if (z === 'out') zoomAt(1 / 1.8, cx, cy);
    if (z === 'fit') fit();
  });
  img.addEventListener('load', () => { if (current === 'map') fit(); });
  window.addEventListener('resize', () => { if (current === 'map') { const was = ready && s > min; fit(); if (was) apply(); } });
  return { show: () => (ready ? apply() : fit()) };
})();

// ---------- 내 기록 ----------
const row = (b: Booth, extra = '') => {
  const r = rec(b.id);
  return `<button class="rec-row" data-open="${b.id}">
    <span class="booth-no sm">${b.id}</span>
    <span class="rec-body"><span class="rec-name">${esc(b.name)}</span>
      ${r.rating ? `<span class="mine">내 별점 ${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>` : ''}
      ${extra}
      ${r.memo ? `<span class="rec-memo">${esc(r.memo)}</span>` : ''}</span>
  </button>`;
};
const buyLine = (r: Rec) =>
  r.price ? `${won(r.price)} × ${r.qty} = <strong>${won(subtotal(r))}</strong>` : `현장가 미입력 × ${r.qty} (합계 제외)`;

function lists() {
  const all = booths.slice().sort(byId);
  return {
    bought: all.filter((b) => isBought(recs[b.id])),
    visited: all.filter((b) => rec(b.id).visited),
    fav: all.filter((b) => rec(b.id).fav),
  };
}

function renderMe() {
  const { bought, visited, fav } = lists();
  const section = (title: string, items: Booth[], empty: string, extra?: (b: Booth) => string) => `
    <section class="box"><h2>${title} <span class="n">${items.length}</span></h2>
      ${items.length ? items.map((b) => row(b, extra?.(b))).join('') : `<p class="empty">${empty}</p>`}</section>`;
  const infoHtml = info.map(({ k, v }) => {
    if (!v) return `</dl><h3>${esc(k)}</h3><dl class="info">`;
    const val = /^https?:\/\//.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v);
    return `<dt>${esc(k)}</dt><dd>${val}</dd>`;
  }).join('');
  $('#tab-me').innerHTML = `
    <div class="total">
      <p>구매 합계 <small>(현장가 × 수량)</small></p>
      <p class="sum">${won(total(recs))}</p>
      <button class="primary" id="copy">텍스트로 복사하기</button>
    </div>
    ${section('구매', bought, '상세 화면에서 현장가와 수량을 넣으면 여기에 모여요.', (b) => `<span class="buy">${buyLine(rec(b.id))}</span>`)}
    ${section('방문', visited, '아직 방문한 곳이 없어요.')}
    ${section('찜', fav, '카드의 찜 버튼을 누르면 여기에 모여요.')}
    <details class="box guide"><summary><h2>관람 안내</h2></summary><dl class="info">${infoHtml}</dl></details>
    <section class="box">
      <h2>백업</h2>
      <p class="note">기록은 이 폰의 브라우저에만 저장돼요. 행사 전후로 백업 파일을 받아 두세요.</p>
      <div class="btns">
        <button class="secondary" id="export">백업 내보내기</button>
        <label class="secondary file">백업 불러오기<input type="file" id="import" accept="application/json,.json" /></label>
        <button class="danger" id="reset">전체 초기화</button>
      </div>
    </section>`;
  $('#copy').onclick = copyText;
  $('#export').onclick = exportBackup;
  $<HTMLInputElement>('#import').onchange = importBackup;
  $('#reset').onclick = () => {
    if (!confirm('찜·방문·별점·메모·현장가·수량을 모두 지웁니다. 되돌릴 수 없어요. 계속할까요?')) return;
    recs = {};
    localStorage.removeItem(KEY);
    renderTab(current);
    toast('전체 초기화했어요');
  };
}

function summaryText() {
  const { bought, visited, fav } = lists();
  const name = (b: Booth) => `${b.id} ${b.name}`;
  const mine = (b: Booth) => {
    const r = rec(b.id);
    return (r.rating ? ` (내 별점 ${r.rating})` : '') + (r.memo ? `\n    메모: ${r.memo.replace(/\n/g, ' / ')}` : '');
  };
  const out = ['부산국제주류&와인박람회 2026 내 기록', '', `[구매] 합계 ${won(total(recs))}`];
  for (const b of bought) out.push(`- ${name(b)}: ${buyLine(rec(b.id)).replace(/<[^>]+>/g, '')}`);
  out.push('', `[방문] ${visited.length}곳`);
  for (const b of visited) out.push(`- ${name(b)}${mine(b)}`);
  out.push('', `[찜] ${fav.length}곳`);
  for (const b of fav) out.push(`- ${name(b)}${rec(b.id).visited ? ' (방문함)' : ''}`);
  return out.join('\n');
}

async function copyText() {
  const text = summaryText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 클립보드 API가 막힌 환경용
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast('복사했어요');
}

function exportBackup() {
  const blob = new Blob([JSON.stringify({ app: 'busan-expo-2026', version: 1, savedAt: new Date().toISOString(), records: recs }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `주류박람회-기록-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function importBackup(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const next = cleanRecs(JSON.parse(await file.text()), new Set(boothById.keys()));
    if (!confirm(`백업의 ${Object.keys(next).length}곳 기록으로 지금 기록을 바꿉니다. 계속할까요?`)) return;
    recs = next;
    localStorage.setItem(KEY, JSON.stringify({ version: 1, records: recs }));
    renderTab(current);
    toast('백업을 불러왔어요');
  } catch {
    toast('불러오지 못했어요: 이 앱의 백업 파일인지 확인하세요');
  }
}

// ---------- 상세 시트 ----------
const sheet = $('#sheet');
const backdrop = $('#sheet-backdrop');
let sheetId: string | null = null;

function openSheet(id: string) {
  const b = boothById.get(id);
  if (!b) return;
  if (!sheetId) history.pushState({ sheet: id }, '');
  else history.replaceState({ sheet: id }, '');
  sheetId = id;
  renderSheet(b);
  sheet.hidden = false;
  backdrop.hidden = false;
  document.body.classList.add('sheet-open');
  sheet.scrollTop = 0;
  $<HTMLElement>('.sheet-close', sheet).focus({ preventScroll: true });
}
function hideSheet() {
  sheet.hidden = true;
  backdrop.hidden = true;
  document.body.classList.remove('sheet-open');
  const id = sheetId;
  sheetId = null;
  if (id) document.querySelector<HTMLElement>(`.card[data-id="${id}"] .card-main, [data-open="${id}"]`)?.focus({ preventScroll: true });
}
const closeSheet = () => (history.state?.sheet ? history.back() : hideSheet());
window.addEventListener('popstate', () => { if (sheetId && !history.state?.sheet) hideSheet(); });
if (history.state?.sheet) history.replaceState(null, ''); // 새로고침 후 남은 시트 상태 정리
backdrop.addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetId) closeSheet(); });

function renderSheet(b: Booth) {
  const r = rec(b.id);
  const t = topById.get(b.id);
  const field = (label: string, v: string) => (v ? `<dt>${label}</dt><dd>${esc(v)}</dd>` : '');
  sheet.innerHTML = `
    <div class="sheet-head">
      <div><span class="booth-no">${b.id}</span><h2 id="sheet-title">${esc(b.name)}</h2></div>
      <button class="sheet-close" aria-label="닫기">닫기</button>
    </div>
    <div class="card-meta">${chip(b.type)}${starsHtml(b.stars)}</div>
    <div class="sheet-acts">
      <button class="tog fav big" data-act="fav" aria-pressed="${!!r.fav}">${ICON_HEART}<span>찜</span></button>
      <button class="tog visit big" data-act="visited" aria-pressed="${!!r.visited}">${ICON_CHECK}<span>방문</span></button>
    </div>
    ${t ? `<div class="top-box"><p class="top-label">TOP 15 · ${t.order}번째</p><p class="top-try"><span>이걸 마셔보세요</span>${esc(t.tryThis)}</p></div>` : ''}
    <dl class="detail">
      ${field('판매 품목', b.items)}${field('맛', b.taste)}${field('가격 (시중 참고가, 원)', b.price)}
      ${field('수상 여부', b.award)}${field('양조장 위치', b.origin)}${field('추천 이유', b.reason)}${field('정보 출처', b.source)}
    </dl>
    <h3>내 기록</h3>
    <div class="mine-form">
      <div class="f"><span class="lbl" id="rate-lbl">내 별점</span>
        <div class="rating" role="group" aria-labelledby="rate-lbl">${[1, 2, 3, 4, 5].map((n) => `<button data-rate="${n}" aria-label="${n}점" aria-pressed="${(r.rating || 0) >= n}">★</button>`).join('')}</div>
      </div>
      <div class="f two">
        <label><span class="lbl">현장가 (1개)</span><span class="won-input"><input id="s-price" type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="${r.price ? r.price.toLocaleString('ko-KR') : ''}" /><span>원</span></span></label>
        <div><span class="lbl" id="qty-lbl">구매 수량</span>
          <div class="stepper" role="group" aria-labelledby="qty-lbl"><button data-qty="-1" aria-label="수량 빼기">−</button><output id="s-qty">${r.qty || 0}</output><button data-qty="1" aria-label="수량 더하기">+</button></div>
        </div>
      </div>
      <p class="sub" id="s-sub"></p>
      <label class="f"><span class="lbl">메모</span><textarea id="s-memo" rows="3" placeholder="맛, 산 것, 다시 올지…">${esc(r.memo || '')}</textarea></label>
    </div>`;
  const sub = () => {
    const x = rec(b.id);
    $('#s-sub', sheet).textContent = x.qty ? (x.price ? `소계 ${won(subtotal(x))}` : '현장가를 넣으면 구매 합계에 들어가요') : '';
  };
  sub();
  $('.sheet-close', sheet).addEventListener('click', closeSheet);
  const price = $<HTMLInputElement>('#s-price', sheet);
  price.addEventListener('input', () => {
    const v = parsePrice(price.value);
    update(b.id, { price: v });
    price.value = v ? v.toLocaleString('ko-KR') : '';
    sub();
  });
  $<HTMLTextAreaElement>('#s-memo', sheet).addEventListener('input', (e) => update(b.id, { memo: (e.target as HTMLTextAreaElement).value }));
  sheet.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.rate);
      update(b.id, { rating: rec(b.id).rating === n ? undefined : n });
      sheet.querySelectorAll('[data-rate]').forEach((x, i) => x.setAttribute('aria-pressed', String((rec(b.id).rating || 0) > i)));
    }));
  sheet.querySelectorAll<HTMLButtonElement>('[data-qty]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const q = Math.min(999, Math.max(0, (rec(b.id).qty || 0) + Number(btn.dataset.qty)));
      update(b.id, { qty: q });
      $('#s-qty', sheet).textContent = String(q);
      sub();
    }));
}

// 찜·방문 토글 / 카드 열기 (카드 목록과 시트 공통)
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const open = t.closest<HTMLElement>('[data-open]');
  if (open) return openSheet(open.dataset.open!);
  const act = t.closest<HTMLElement>('[data-act]');
  if (!act) return;
  const id = act.closest<HTMLElement>('.card')?.dataset.id ?? (act.closest('#sheet') ? sheetId : null);
  if (!id) return;
  const kind = act.dataset.act;
  if (kind === 'open') return openSheet(id);
  if (kind === 'fav' || kind === 'visited') {
    const on = !rec(id)[kind];
    update(id, { [kind]: on });
    if (act.closest('#sheet')) act.setAttribute('aria-pressed', String(on));
    toast(`${id} ${kind === 'fav' ? (on ? '찜했어요' : '찜 해제') : on ? '방문 표시' : '방문 해제'}`);
  }
});

document.querySelectorAll<HTMLElement>('.tabbar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab as Tab)));

setupAll();
renderTop();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
