# hayoon.log — 하윤의 뷰티 & 데일리 로그

권하윤(@hayoon_log)의 뷰티·데일리 아이템 큐레이션 정적 사이트입니다.
GitHub Pages로 서비스되며, 빌드 과정 없이 HTML/CSS/JS/JSON만으로 동작합니다.

- 라이브: https://alstjry02.github.io/
- X: https://x.com/hayoon_log
- 인스타그램: https://www.instagram.com/hayoon_log24/

## 파일 구조

```
index.html          메인 페이지 (히어로 · 리뷰 · 데일리 로그 · 소개 · 푸터)
styles.css          전체 스타일 (모바일 퍼스트)
app.js              products.json 렌더링 · 카테고리 필터 · 리뷰 상세 모달
data/products.json  ★ 리뷰/상품 데이터 (여기만 고치면 사이트가 바뀝니다)
assets/             이미지 (JPG 최적화 + 파비콘 + OG 커버)
404.html            없는 페이지 안내
robots.txt          검색 로봇 정책 + sitemap 위치
sitemap.xml         사이트맵
.nojekyll           GitHub Pages에서 Jekyll 처리 건너뛰기
```

## 리뷰 추가하기

`data/products.json` 의 `products` 배열에 항목을 하나 추가하면 카드가 자동으로 생깁니다.

```json
{
  "id": "unique-id-here",
  "category": "lip",                 // lip | base | daily
  "brand": "브랜드명",
  "name": "제품명",
  "subtitle": "호수 · 색상 등",
  "price": "12,900원",               // 없으면 null
  "rating": 4.5,
  "image": "assets/파일명.jpg",
  "imageSrcset": "assets/파일명-600.jpg 600w, assets/파일명.jpg 900w",
  "imageAlt": "이미지 설명",
  "imageWide": false,                // 가로 사진이면 true
  "featured": false,                 // true면 그리드에서 크게(2칸) 노출
  "date": "2026-12-09",
  "summary": "카드에 보이는 한 줄 요약",
  "review": ["본문 문단 1", "본문 문단 2"],
  "pros": ["좋았던 점"],
  "cons": ["아쉬운 점"],
  "tone": "쿨톤·뉴트럴",              // 없으면 null
  "season": "봄·가을",               // 없으면 null
  "tags": ["데일리", "글로우"],
  "affiliateUrl": null               // 쿠팡 파트너스 링크가 나오면 여기에 URL
}
```

## 쿠팡 파트너스 링크 넣기

1. 쿠팡 파트너스에서 상품 링크(파트너스 URL)를 발급받습니다.
2. 해당 상품의 `affiliateUrl` 에 URL을 넣습니다.
3. `linkLabel` 을 넣으면 버튼 문구를 바꿀 수 있습니다(기본값 "쿠팡에서 보기").

`affiliateUrl` 이 `null` 이면 상세 화면에서 **"구매 링크 준비 중"** 버튼이 뜨고 링크가 열리지 않습니다.
링크가 들어가면 자동으로 `rel="sponsored nofollow noopener"` 가 붙은 새 창 링크로 바뀝니다.

### 표시 의무 문구 (반드시 유지)

> 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.

이 문구는 **리뷰 섹션 상단, 리뷰 상세 모달, 푸터** 세 곳에 이미 들어 있습니다.
문구를 지우거나 숨기면 쿠팡 파트너스 운영정책(경제적 이해관계 표시) 위반이 될 수 있으니 삭제하지 마세요.

## 배포

```bash
git add -A
git commit -m "update: 리뷰 추가"
git push origin main
```

푸시 후 30초~2분 안에 https://alstjry02.github.io/ 에 반영됩니다.

`styles.css` 나 `app.js` 를 고쳤는데 화면이 그대로라면, GitHub Pages가 파일을 10분간 캐시하기 때문입니다.
`index.html`(과 `404.html`)의 `styles.css?v=7`, `app.js?v=5` 숫자를 하나 올려서 함께 커밋하면 즉시 반영됩니다.

## 참고

- 리뷰 카드의 브랜드·제품명은 예시 데이터입니다. 실제 구매/협찬 제품으로 교체하면서 링크를 붙이면 됩니다.
- 사진은 AI로 생성된 이미지이며, 권하윤은 가상의 뷰티 캐릭터입니다(푸터에 고지).
