// 앱 아이콘: 와인색 바탕에 흰 와인잔. public/icons/ 에 PNG로 쓴다.
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('public/icons', { recursive: true });
const draw = (size, pad) => {
  const c = createCanvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = '#8E2449';
  g.fillRect(0, 0, size, size);
  const u = (size * (1 - pad * 2)) / 100; // 100단위 그리드, 안전영역 안에 그림
  const o = size * pad;
  const P = (x, y) => [o + x * u, o + y * u];
  g.fillStyle = '#fff';
  g.beginPath(); // 잔
  g.moveTo(...P(28, 14)); g.lineTo(...P(72, 14));
  g.bezierCurveTo(...P(76, 44), ...P(66, 58), ...P(50, 58));
  g.bezierCurveTo(...P(34, 58), ...P(24, 44), ...P(28, 14));
  g.fill();
  g.fillRect(...P(47, 57), 6 * u, 24 * u); // 다리
  g.beginPath(); // 받침
  g.ellipse(...P(50, 84), 18 * u, 4.5 * u, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8E2449'; // 와인 수위선
  g.fillRect(...P(27, 30), 46 * u, 3 * u);
  return c.toBuffer('image/png');
};
writeFileSync('public/icons/icon-192.png', draw(192, 0.12));
writeFileSync('public/icons/icon-512.png', draw(512, 0.12));
writeFileSync('public/icons/maskable-512.png', draw(512, 0.22));
writeFileSync('public/icons/apple-touch-icon.png', draw(180, 0.14));
console.log('icons ok');
