// 엑셀 → src/data.json. 값은 셀 그대로(앞뒤 공백만 제거) 옮기고, 개수가 기대와 다르면 실패한다.
import XLSX from 'xlsx';
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2] || 'source/booths.xlsx';
const wb = XLSX.read(readFileSync(src));
const rows = (name) => {
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`시트 없음: ${name}`);
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
};
const s = (v) => String(v ?? '').replace(/\r\n/g, '\n').trim();

const expectHeader = (row, cols, sheet) => {
  cols.forEach((c, i) => {
    if (s(row[i]) !== c) throw new Error(`${sheet} 머리글 ${i + 1}열이 "${s(row[i])}" (기대: "${c}")`);
  });
};

// 전체 부스: 4행 머리글, 5행부터 데이터
const allRows = rows('전체 부스');
expectHeader(allRows[3], ['부스', '업체 / 브랜드', '종류', '판매 품목', '맛', '가격 (시중 참고가, 원)', '수상 여부', '양조장 위치', '구매 추천도', '추천 이유', '정보 출처'], '전체 부스');
const booths = allRows.slice(4).filter((r) => s(r[0])).map((r) => ({
  id: s(r[0]), name: s(r[1]), type: s(r[2]), items: s(r[3]), taste: s(r[4]), price: s(r[5]),
  award: s(r[6]), origin: s(r[7]), stars: s(r[8]), reason: s(r[9]), source: s(r[10]),
}));

// TOP 15: 4행 머리글, 5행부터 데이터
const topRows = rows('TOP 15 추천');
expectHeader(topRows[3], ['순서', '부스', '업체 / 브랜드', '종류', '이걸 마셔보세요', '맛', '가격 (시중 참고가, 원)', '수상', '양조장 위치', '추천 이유', '시음 메모'], 'TOP 15 추천');
const top = topRows.slice(4).filter((r) => s(r[1])).map((r) => ({
  order: Number(r[0]), id: s(r[1]), name: s(r[2]), type: s(r[3]), tryThis: s(r[4]), taste: s(r[5]),
  price: s(r[6]), award: s(r[7]), origin: s(r[8]), reason: s(r[9]), note: s(r[10]),
}));

// 안내: A열 항목, B열 내용. B가 빈 행은 소제목
const info = rows('안내').slice(1).filter((r) => s(r[0]) || s(r[1])).map((r) => ({ k: s(r[0]), v: s(r[1]) }));

// --- 검증 ---
const errors = [];
const ids = booths.map((b) => b.id);
if (booths.length !== 189) errors.push(`부스 ${booths.length}개 (기대 189)`);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dup.length) errors.push(`중복 부스: ${dup.join(', ')}`);
const count = (st) => booths.filter((b) => b.stars === st).length;
const expected = { '★★★★★': 15, '★★★★☆': 54, '★★★☆☆': 93, '★★☆☆☆': 24, '–': 3 };
for (const [st, n] of Object.entries(expected)) if (count(st) !== n) errors.push(`${st} ${count(st)}개 (기대 ${n})`);
const five = booths.filter((b) => b.stars === '★★★★★').map((b) => b.id).sort();
const topIds = top.map((t) => t.id).sort();
if (top.length !== 15 || JSON.stringify(five) !== JSON.stringify(topIds)) errors.push(`TOP 15(${topIds}) ≠ ★5(${five})`);
for (const t of top) if (!ids.includes(t.id)) errors.push(`TOP ${t.id}가 전체 부스에 없음`);

if (errors.length) {
  console.error('검증 실패:\n- ' + errors.join('\n- '));
  process.exit(1);
}
// 2행(시트 설명)도 원문 그대로
const topNote = s(topRows[1][0]), allNote = s(allRows[1][0]);
writeFileSync('src/data.json', JSON.stringify({ booths, top, info, topNote, allNote }));
console.log(`OK: 부스 ${booths.length}, 중복 0, ★5=15 ★4=54 ★3=93 ★2=24 –=3, TOP15=★5 일치`);
