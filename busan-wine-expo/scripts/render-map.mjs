// PDF 1쪽에서 배치도 부분만 고해상도 PNG로 자른다.
// 사용: node scripts/render-map.mjs  (영역은 PDF pt 좌표, 1920×5584 페이지 기준: 배치도 테두리 + 여백)
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { readFileSync, writeFileSync } from 'node:fs';

const SCALE = 2; // 약 3400×4800px: 확대 시 부스 번호가 읽히고, iOS 이미지 한도(약 16MP) 근처
const [X0, Y0, X1, Y1] = [95, 346, 1830, 2725];
const out = process.argv[2] || 'src/map.png';

const doc = await getDocument({ data: new Uint8Array(readFileSync('source/layout.pdf')), standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/', cMapUrl: 'node_modules/pdfjs-dist/cmaps/', cMapPacked: true }).promise;
const page = await doc.getPage(1);
const vp = page.getViewport({ scale: SCALE });
const full = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
const ctx = full.getContext('2d');
ctx.fillStyle = '#fff';
ctx.fillRect(0, 0, full.width, full.height);
await page.render({ canvasContext: ctx, viewport: vp, canvas: full }).promise;
const w = (X1 - X0) * SCALE, h = (Y1 - Y0) * SCALE;
const c = createCanvas(w, h);
c.getContext('2d').drawImage(full, X0 * SCALE, Y0 * SCALE, w, h, 0, 0, w, h);
writeFileSync(out, c.toBuffer('image/png'));
console.log(out, w, 'x', h);
