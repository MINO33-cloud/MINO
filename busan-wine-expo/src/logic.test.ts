// node src/logic.test.ts (Node 23+ 타입 제거 실행)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanRecs, haystack, parsePrice, queryKey, total, type Booth } from './logic.ts';

const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8')) as { booths: Booth[] };
const find = (q: string) => data.booths.filter((b) => haystack(b).includes(queryKey(q))).map((b) => b.id);

for (const q of ['d19', 'D 19', 'D-19', 'd-19']) assert.ok(find(q).includes('D-19'), q);
assert.ok(find('d9').includes('D-09'));
assert.ok(find('영동').length > 0);

assert.equal(parsePrice('17,000원'), 17000);
assert.equal(parsePrice(''), undefined);
assert.equal(total({ a: { price: 17000, qty: 2 }, b: { price: 5000 }, c: { qty: 3 }, d: { price: 1000, qty: 1 } }), 35000);

const ids = new Set(['D-19']);
assert.deepEqual(cleanRecs({ records: { 'D-19': { fav: true, rating: 9, qty: 2, price: 100, x: 1 }, 'Z-99': { fav: true } } }, ids), { 'D-19': { fav: true, qty: 2, price: 100 } });
assert.throws(() => cleanRecs([], ids));
console.log('logic ok');
