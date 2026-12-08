// 프로덕션 빌드(dist)를 GitHub Pages처럼 하위 경로(/sub/)로 띄우고 390×844 모바일로 점검한다.
// 사용: npm run build && node tests/e2e.mjs   → 스크린샷은 tests/shots/
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!p.startsWith('/sub/')) { res.writeHead(404).end(); return; }
  let f = normalize(p.slice(5) || 'index.html');
  if (f.endsWith('/') || f === '.') f = join(f, 'index.html');
  try {
    const body = await readFile(join('dist', f));
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(4178);
const URL0 = 'http://localhost:4178/sub/';
await mkdir('tests/shots', { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4178' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
page.on('dialog', (d) => d.accept());
const shot = (n) => page.screenshot({ path: `tests/shots/${n}.png` });
const noHScroll = async (where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `가로 스크롤 (${where})`);
const tab = (name) => page.click(`.tabbar [data-tab="${name}"]`);
const count = async () => Number((await page.textContent('#all-count')).replace(/\D/g, ''));
const ok = (m) => console.log('  ✓', m);

await page.goto(URL0);
// 추천
assert.equal(await page.locator('#tab-top .card').count(), 15);
assert.match(await page.textContent('.progress'), /15곳 중 0곳 방문/);
await page.locator('#tab-top .card').first().locator('[data-act="visited"]').click();
assert.match(await page.textContent('.progress'), /15곳 중 1곳 방문/);
await noHScroll('추천'); await shot('1-top'); ok('추천: 15곳, 방문 진행률');

// 전체: 검색·필터·정렬
await tab('all');
assert.equal(await count(), 189);
for (const q of ['d19', 'D 19', 'D-19']) {
  await page.fill('#q', q);
  assert.ok(await page.locator('#all-list .card[data-id="D-19"]').count(), q);
}
await page.fill('#q', 'd9');
assert.ok(await page.locator('#all-list .card[data-id="D-09"]').count());
await page.fill('#q', '영동'); assert.ok((await count()) > 0);
await page.fill('#q', '샤인머스캣'); const shine = await count(); assert.ok(shine > 0);
await page.fill('#q', '');
await page.selectOption('#f-type', '국산 와인'); assert.equal(await count(), 30);
await page.selectOption('#f-stars', '5'); const w5 = await count(); assert.ok(w5 > 0 && w5 < 30);
await page.selectOption('#f-type', ''); assert.equal(await count(), 15);
await page.selectOption('#f-stars', '0'); assert.equal(await count(), 3);
await page.selectOption('#f-stars', '');
await page.locator('#all-list .card[data-id="A-15"] [data-act="fav"]').click();
await page.click('#f-fav'); assert.equal(await count(), 1);
await page.click('#f-fav');
await page.click('#f-unvisited'); assert.equal(await count(), 188);
await page.click('#f-unvisited');
await page.selectOption('#f-sort', 'stars');
assert.match(await page.locator('#all-list .card .stars').first().textContent(), /★★★★★/);
await page.selectOption('#f-sort', 'id');
assert.equal(await page.locator('#all-list .card').first().getAttribute('data-id'), 'A-15');
await noHScroll('전체'); await shot('2-all'); ok(`전체: 검색(d19/D 19/d9/영동/샤인머스캣 ${shine}곳), 종류·추천도·찜·안 간 곳·정렬`);

// 상세 시트
await page.fill('#q', 'D 19');
await page.locator('#all-list .card[data-id="D-19"] .card-main').click();
await page.waitForSelector('#sheet:not([hidden])');
assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.detail dd')).whiteSpace), 'pre-line');
await page.click('[data-rate="4"]');
await page.fill('#s-price', '17000');
await page.click('[data-qty="1"]'); await page.click('[data-qty="1"]');
await page.fill('#s-memo', '산도 좋음\n한 병 더');
assert.equal(await page.textContent('#s-sub'), '소계 34,000원');
assert.equal(await page.inputValue('#s-price'), '17,000');
await noHScroll('시트'); await shot('3-sheet');
await page.locator('#sheet').evaluate((el) => (el.scrollTop = el.scrollHeight)); await shot('3b-sheet-bottom');
await page.goBack();
await page.waitForSelector('#sheet', { state: 'hidden' });
assert.ok(page.url().startsWith(URL0)); ok('상세: 별점·현장가·수량·메모, 뒤로가기로 닫힘');

// 다른 부스(TOP)의 시트 열고 X 닫기
await tab('top');
await page.locator('#tab-top .card').nth(2).locator('.card-main').click();
await shot('4-sheet-top');
await page.click('.sheet-close'); await page.waitForSelector('#sheet', { state: 'hidden' });

// 새로고침 후 유지
await page.reload();
assert.match(await page.textContent('.progress'), /15곳 중 1곳 방문/);
await tab('me');
assert.match(await page.textContent('.total .sum'), /34,000원/);
assert.match(await page.textContent('#tab-me'), /17,000원 × 2/);
assert.match(await page.textContent('#tab-me'), /산도 좋음/);
await page.click('#copy');
const clip = await page.evaluate(() => navigator.clipboard.readText());
assert.match(clip, /\[구매\] 합계 34,000원/); assert.match(clip, /D-19 블루와인컴퍼니/);
await noHScroll('내 기록'); await shot('5-me'); ok('새로고침 후 찜·방문·별점·메모·현장가·수량 유지, 텍스트 복사');
await page.click('.guide summary'); await page.screenshot({ path: 'tests/shots/5b-guide.png', fullPage: true });

// 지도
await tab('map');
const nat = await page.evaluate(() => document.querySelector('#map-img').naturalWidth);
assert.ok(nat > 3000);
await shot('6-map');
const scaleOf = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#map-img')).transform).a);
const s0 = await scaleOf();
await page.evaluate(() => {
  const v = document.querySelector('#map-view'), r = v.getBoundingClientRect();
  const ev = (type, id, x, y) => v.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: r.left + x, clientY: r.top + y, bubbles: true, pointerType: 'touch' }));
  ev('pointerdown', 11, 150, 300); ev('pointerdown', 12, 240, 300);
  for (let i = 1; i <= 10; i++) ev('pointermove', 12, 240 + i * 10, 300);
  ev('pointerup', 12, 340, 300); ev('pointerup', 11, 150, 300);
});
const s1 = await scaleOf();
assert.ok(s1 > s0 * 1.8, 'pinch ' + s0 + '→' + s1);
await page.click('[data-z="fit"]');
await page.evaluate(() => {
  const v = document.querySelector('#map-view'), r = v.getBoundingClientRect();
  const ev = (type) => v.dispatchEvent(new PointerEvent(type, { pointerId: 21, clientX: r.left + 200, clientY: r.top + 300, bubbles: true, pointerType: 'touch' }));
  ev('pointerdown'); ev('pointerup'); ev('pointerdown'); ev('pointerup');
});
assert.ok((await scaleOf()) > s0 * 2, 'double tap');
await page.click('[data-z="fit"]');
ok('지도 핀치 확대 ' + (s1 / s0).toFixed(1) + '배, 두 번 탭 확대');
await page.click('[data-z="in"]'); await page.click('[data-z="in"]'); await page.click('[data-z="in"]');
await shot('6b-map-zoom');
await noHScroll('지도'); ok('지도 이미지 ' + nat + 'px, 확대 버튼');

// 다크 모드
await page.emulateMedia({ colorScheme: 'dark' });
await tab('all'); await shot('7-dark-all');
await page.locator('#all-list .card').first().locator('.card-main').click(); await shot('7b-dark-sheet');
await page.goBack();
await page.emulateMedia({ colorScheme: 'light' });

// 오프라인: 서비스 워커가 모두 캐시한 뒤 네트워크 차단
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
await page.waitForFunction(() => !!navigator.serviceWorker.controller);
await ctx.setOffline(true);
await page.reload();
assert.equal(await page.locator('#tab-top .card').count(), 15);
await tab('map');
await page.waitForFunction(() => document.querySelector('#map-img').complete && document.querySelector('#map-img').naturalWidth > 0);
await tab('me');
assert.match(await page.textContent('.total .sum'), /34,000원/);
await shot('8-offline'); ok('오프라인(서비스 워커)에서 목록·지도·기록 동작');
await ctx.setOffline(false);

// 백업 내보내기 → 초기화 → 불러오기
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
const backupPath = 'tests/shots/backup.json';
await dl.saveAs(backupPath);
await page.click('#reset');
assert.match(await page.textContent('.total .sum'), /^0원$/);
await page.setInputFiles('#import', backupPath);
await page.waitForFunction(() => /34,000원/.test(document.querySelector('.total .sum').textContent));
ok('백업 내보내기 → 초기화(확인) → 불러오기');

assert.deepEqual(errors, [], '콘솔 오류');
ok('콘솔 오류 0');
await browser.close();
server.close();
console.log('e2e ok');
