/* ==========================================================================
   hayoon.log — app.js
   data/products.json 을 읽어 리뷰 카드·필터·상세 모달을 그립니다.
   상품 링크는 products.json 의 "affiliateUrl" 값만 채우면 바로 연결됩니다.
   ========================================================================== */

const DISCLOSURE =
  "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.";

const state = {
  products: [],
  categories: [],
  filter: "all",
  lastFocused: null,
};

const els = {
  filters: document.getElementById("filters"),
  grid: document.getElementById("reviewGrid"),
  empty: document.getElementById("gridEmpty"),
  modal: document.getElementById("reviewModal"),
  modalClose: document.getElementById("modalClose"),
  statReviews: document.getElementById("statReviews"),
  statCats: document.getElementById("statCats"),
  header: document.getElementById("siteHeader"),
};

const esc = (str = "") =>
  String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const categoryLabel = (id) =>
  (state.categories.find((c) => c.id === id) || {}).label || id;

/* ------------------------------- data ---------------------------------- */

async function loadData() {
  const res = await fetch("data/products.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`products.json ${res.status}`);
  const data = await res.json();

  state.categories = data.categories || [];
  state.products = (data.products || []).slice().sort((a, b) => {
    if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
    return String(b.date).localeCompare(String(a.date));
  });

  if (els.statReviews) els.statReviews.textContent = String(state.products.length);
  if (els.statCats) els.statCats.textContent = String(state.categories.length);
}

/* ------------------------------ filters -------------------------------- */

function renderFilters() {
  if (!els.filters) return;
  const items = [{ id: "all", label: "전체" }, ...state.categories];

  els.filters.innerHTML = items
    .map(
      (c) => `
      <button type="button" class="chip" data-filter="${esc(c.id)}"
              aria-pressed="${state.filter === c.id}">${esc(c.label)}</button>`
    )
    .join("");

  els.filters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.filter = btn.dataset.filter;
    els.filters.querySelectorAll(".chip").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.filter === state.filter));
    });
    renderGrid();
  });
}

/* -------------------------------- cards -------------------------------- */

function cardMarkup(p, index) {
  const wide = p.imageWide ? " card--wide" : "";
  const featured = p.featured ? " card--featured" : "";
  const price = p.price ? esc(p.price) : "—";
  const tags = (p.tags || [])
    .slice(0, 3)
    .map((t) => `<span>#${esc(t)}</span>`)
    .join("");

  return `
    <article class="card${wide}${featured}" data-id="${esc(p.id)}"
             style="animation-delay:${Math.min(index * 45, 260)}ms">
      <div class="card__media">
        <img src="${esc(p.image)}"
             ${p.imageSrcset ? `srcset="${esc(p.imageSrcset)}"` : ""}
             sizes="(max-width: 620px) 92vw, (max-width: 900px) 45vw, 340px"
             width="${p.imageWide ? 1000 : 900}" height="${p.imageWide ? 750 : 1125}"
             alt="${esc(p.imageAlt || p.name)}" loading="lazy" decoding="async">
        <span class="badge">${esc(categoryLabel(p.category))}</span>
        <span class="card__rating">★ ${Number(p.rating).toFixed(1)}</span>
      </div>
      <div class="card__body">
        ${p.featured ? `<p class="card__pick">✳ 이번 주 픽</p>` : ""}
        <p class="card__brand">${esc(p.brand)}</p>
        <h3 class="card__title">${esc(p.name)}</h3>
        ${p.subtitle ? `<p class="card__sub">${esc(p.subtitle)}</p>` : ""}
        <p class="card__summary">${esc(p.summary)}</p>
        ${tags ? `<div class="card__tags">${tags}</div>` : ""}
        <div class="card__foot">
          <span class="card__price">${price}</span>
          <button type="button" class="card__more" data-open="${esc(p.id)}"
                  aria-label="${esc(p.name)} 리뷰 상세 보기">
            리뷰 보기
          </button>
        </div>
      </div>
    </article>`;
}

function renderGrid() {
  if (!els.grid) return;
  const list =
    state.filter === "all"
      ? state.products
      : state.products.filter((p) => p.category === state.filter);

  els.grid.querySelectorAll(".noscript-note").forEach((n) => n.remove());

  if (!list.length) {
    els.grid.innerHTML = "";
    els.empty.hidden = false;
    return;
  }
  els.empty.hidden = true;
  els.grid.innerHTML = list.map(cardMarkup).join("");
}

/* -------------------------------- modal -------------------------------- */

function openReview(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p || !els.modal) return;

  state.lastFocused = document.activeElement;

  const img = document.getElementById("modalImage");
  img.src = p.image;
  img.alt = p.imageAlt || p.name;
  img.width = p.imageWide ? 1000 : 900;
  img.height = p.imageWide ? 750 : 1125;

  document.getElementById("modalBadge").textContent = categoryLabel(p.category);
  document.getElementById("modalBrand").textContent = p.brand || "";
  document.getElementById("modalTitle").textContent = p.name;
  document.getElementById("modalSub").textContent = p.subtitle || "";
  document.getElementById("modalRating").textContent = `★ ${Number(p.rating).toFixed(1)}`;
  document.getElementById("modalPrice").textContent = p.price || "—";
  document.getElementById("modalDate").textContent = formatDate(p.date);
  document.getElementById("modalSummary").textContent = p.summary;

  document.getElementById("modalReview").innerHTML = (p.review || [])
    .map((t) => `<p>${esc(t)}</p>`)
    .join("");

  document.getElementById("modalPros").innerHTML = (p.pros || [])
    .map((t) => `<li>${esc(t)}</li>`)
    .join("");
  document.getElementById("modalCons").innerHTML = (p.cons || [])
    .map((t) => `<li>${esc(t)}</li>`)
    .join("");

  const specs = [
    ["카테고리", categoryLabel(p.category)],
    ["추천 피부톤", p.tone],
    ["추천 계절", p.season],
  ].filter(([, v]) => v);

  document.getElementById("modalSpecs").innerHTML = specs
    .map(
      ([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`
    )
    .join("");

  const linkWrap = document.getElementById("modalLinkWrap");
  if (p.affiliateUrl) {
    linkWrap.innerHTML = `
      <a class="btn btn--primary" href="${esc(p.affiliateUrl)}"
         target="_blank" rel="sponsored nofollow noopener">
        ${esc(p.linkLabel || "쿠팡에서 보기")} <span aria-hidden="true">↗</span>
      </a>
      <p class="modal__link-note">파트너스 링크로 이동합니다. 구매 시 추가 비용은 없어요.</p>`;
  } else {
    linkWrap.innerHTML = `
      <button type="button" class="btn btn--pending" disabled>구매 링크 준비 중</button>
      <p class="modal__link-note">상품 링크를 준비하고 있어요. 곧 이 자리에서 바로 연결됩니다.</p>`;
  }

  const share = document.getElementById("modalShare");
  const pageUrl = `${location.origin}${location.pathname}#review/${p.id}`;
  const text = `${p.name}${p.subtitle ? ` (${p.subtitle})` : ""} 솔직 후기 — ${p.summary}`;
  share.href = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(pageUrl)}`;

  if (!els.modal.open) els.modal.showModal();
  document.body.style.overflow = "hidden";

  try {
    history.replaceState(null, "", `#review/${p.id}`);
  } catch (_) { /* file:// 에서는 무시 */ }
}

function closeReview() {
  if (!els.modal || !els.modal.open) return;
  els.modal.close();
  document.body.style.overflow = "";
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (_) { /* noop */ }
  if (state.lastFocused && typeof state.lastFocused.focus === "function") {
    state.lastFocused.focus();
  }
}

function formatDate(value) {
  if (!value) return "";
  const [y, m, d] = String(value).split("-");
  return `${y}.${m}.${d} 기록`;
}

function bindModal() {
  if (!els.modal) return;

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open]");
    if (trigger) {
      e.preventDefault();
      openReview(trigger.dataset.open);
    }
  });

  els.modalClose.addEventListener("click", closeReview);

  // 바깥(백드롭) 클릭으로 닫기
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) closeReview();
  });

  // ESC 는 dialog 가 기본 처리하지만, overflow 복원을 위해 함께 잡습니다.
  els.modal.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeReview();
  });

  els.modal.addEventListener("close", () => {
    document.body.style.overflow = "";
  });

  const m = location.hash.match(/^#review\/([\w-]+)$/);
  if (m) {
    const found = state.products.find((p) => p.id === m[1]);
    if (found) setTimeout(() => openReview(found.id), 120);
  }
}

/* 위 bindModal() 은 데이터 로드 후 한 번만 호출합니다. */

/* ------------------------------ chrome --------------------------------- */

function bindHeader() {
  const onScroll = () => {
    els.header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

function bindReveal() {
  const targets = document.querySelectorAll(
    ".section-head, .disclosure-bar, .filters, .log-card, .about__visual, .about__copy"
  );
  if (!("IntersectionObserver" in window)) return;

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );

  targets.forEach((t) => {
    t.setAttribute("data-reveal", "");
    io.observe(t);
  });
}

/* -------------------------------- init --------------------------------- */

(async function init() {
  bindHeader();
  bindReveal();

  try {
    await loadData();
    renderFilters();
    renderGrid();
    bindModal();
  } catch (err) {
    console.error("[hayoon.log] 데이터를 불러오지 못했어요:", err);
    if (els.grid) {
      els.grid.innerHTML = `
        <p class="noscript-note">
          리뷰를 불러오지 못했어요. 잠시 후 새로고침하거나
          <a href="https://x.com/hayoon_log">X(@hayoon_log)</a>,
          <a href="https://www.instagram.com/hayoon_log24/" target="_blank" rel="noopener me">인스타그램(@hayoon_log24)</a>에서 확인해 주세요.
        </p>`;
    }
  }
})();
