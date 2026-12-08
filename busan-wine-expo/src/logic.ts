// 화면과 무관한 계산: 검색 정규화, 추천도, 구매 합계, 백업 검증.
export type Booth = {
  id: string; name: string; type: string; items: string; taste: string; price: string;
  award: string; origin: string; stars: string; reason: string; source: string;
};
export type Top = {
  order: number; id: string; name: string; type: string; tryThis: string; taste: string;
  price: string; award: string; origin: string; reason: string; note: string;
};
export type Rec = { fav?: boolean; visited?: boolean; rating?: number; memo?: string; price?: number; qty?: number };
export type Recs = Record<string, Rec>;

// 공백·하이픈·구두점을 빼고 소문자로: "D 19", "d-19", "d19" 모두 "d19"
export const norm = (s: string) => s.toLowerCase().replace(/[\s\-–~·,.()/]/g, '');

// "d9" 처럼 한 자리 번호는 "d09"로 맞춘다
export const queryKey = (q: string) => norm(q).replace(/^([a-k])(\d)$/, '$10$2');

export const haystack = (b: Booth) => norm([b.id, b.name, b.items, b.taste, b.origin].join(' '));

export const starCount = (s: string) => (s.match(/★/g) || []).length;

export const byId = (a: Booth, b: Booth) => a.id.localeCompare(b.id, 'en', { numeric: true });

// 구매 = 수량 1 이상. 합계는 현장가 × 수량만 (시중 참고가는 넣지 않음)
export const isBought = (r?: Rec) => !!r && (r.qty ?? 0) > 0;
export const subtotal = (r?: Rec) => (r && r.price && r.qty ? r.price * r.qty : 0);
export const total = (recs: Recs) => Object.values(recs).reduce((n, r) => n + subtotal(r), 0);

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';

// 숫자만 남긴다. 빈 값이면 undefined
export const parsePrice = (s: string) => {
  const d = s.replace(/[^\d]/g, '').slice(0, 9);
  return d ? Number(d) : undefined;
};

// 불러온 백업을 검사: 알 수 없는 부스·필드는 버리고 타입이 맞는 값만 남긴다
export function cleanRecs(input: unknown, validIds: Set<string>): Recs {
  const src = (input as { records?: unknown })?.records ?? input;
  if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('백업 형식이 아닙니다');
  const out: Recs = {};
  for (const [id, v] of Object.entries(src as Record<string, unknown>)) {
    if (!validIds.has(id) || !v || typeof v !== 'object') continue;
    const r = v as Record<string, unknown>;
    const c: Rec = {};
    if (r.fav === true) c.fav = true;
    if (r.visited === true) c.visited = true;
    if (Number.isInteger(r.rating) && (r.rating as number) >= 1 && (r.rating as number) <= 5) c.rating = r.rating as number;
    if (typeof r.memo === 'string' && r.memo) c.memo = r.memo.slice(0, 5000);
    if (typeof r.price === 'number' && r.price > 0 && Number.isFinite(r.price)) c.price = Math.round(r.price);
    if (Number.isInteger(r.qty) && (r.qty as number) > 0) c.qty = Math.min(r.qty as number, 999);
    if (Object.keys(c).length) out[id] = c;
  }
  return out;
}
