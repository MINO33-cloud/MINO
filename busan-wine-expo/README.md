# 부산국제주류&와인박람회 2026 — 개인용 PWA

2026-12-11(금) 벡스코 제1전시장 3홀. 혼자 폰으로 보는 부스 정리 앱. 서버·로그인·외부 API 없음.

## 명령
| 명령 | 하는 일 |
|---|---|
| `npm run data` | `source/booths.xlsx` → `src/data.json` (개수 검증, 다르면 실패) |
| `npm run map` | `source/layout.pdf` 배치도 부분 → `src/map.png` (3470×4758) |
| `npm run icons` | `public/icons/*.png` 생성 |
| `npm run dev` | 개발 서버 (서비스 워커 꺼짐) |
| `npm run build` | 변환·검증 → 로직 테스트 → 타입 검사 → `dist/` + `dist/sw.js` |
| `npm run e2e` | `dist`를 하위 경로로 띄워 390×844 점검, 스크린샷은 `tests/shots/` |

`source/`의 엑셀·PDF는 원본(바탕화면·다운로드)의 사본이다. 원본이 바뀌면 다시 복사한 뒤 `npm run data` / `npm run map`.

## 배포 (GitHub Pages)
`dist/` 폴더 내용을 그대로 올리면 된다(상대 경로라 `https://아이디.github.io/저장소/`에서도 동작). 예: 저장소에 `dist` 내용을 `docs/`로 넣고 Settings → Pages → Branch `main` / `/docs`.
다시 배포하면 폰에서는 **두 번째 실행부터** 새 버전이 뜬다. 기록(localStorage)은 그대로 남는다.

## 저장
localStorage 키 `busan-expo-2026.v1` = `{ version: 1, records: { "D-19": { fav, visited, rating, memo, price, qty } } }`.
구매 합계 = 현장가 × 수량(시중 참고가는 넣지 않음).
