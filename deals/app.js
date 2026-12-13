/* deal.log — 오늘의 핫딜 최저가 */
(() => {
  'use strict';

  const el = (id) => document.getElementById(id);
  const grid = el('grid');
  const chips = el('chips');
  const note = el('listNote');
  const empty = el('empty');
  const resetBtn = el('reset');
  const qInput = el('q');
  const qClear = el('qClear');
  const sortSel = el('sort');
  const moreWrap = el('moreWrap');
  const moreBtn = el('moreBtn');

  const PAGE = 24;

  const won = (n) => Number(n).toLocaleString('ko-KR');
  const md = (iso) => {
    const p = String(iso || '').split('-');
    return p.length === 3 ? `${Number(p[1])}.${p[2]}` : '';
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  let DATA = null;
  let state = { cat: 'all', q: '', sort: 'popularity', shown: PAGE };

  const discountOf = (it) =>
    it.listPrice && it.listPrice > it.price
      ? Math.round((1 - it.price / it.listPrice) * 100)
      : 0;

  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13"/><path d="m12 5 7 7-7 7"/></svg>';

  function readHash() {
    const h = (location.hash || '').replace('#', '').trim();
    if (h && DATA.categories.some((c) => c.id === h)) state.cat = h;
  }

  function chipsRender() {
    const counts = {};
    DATA.items.forEach((it) => { counts[it.category] = (counts[it.category] || 0) + 1; });
    chips.innerHTML = DATA.categories.map((c) => {
      const n = c.id === 'all' ? DATA.items.length : (counts[c.id] || 0);
      return `<button class="chip" type="button" data-cat="${c.id}"
        aria-pressed="${state.cat === c.id}">${esc(c.label)}<span class="n">${n}</span></button>`;
    }).join('');
  }

  function metaLine(it) {
    const bits = [];
    if (it.mall && it.mall !== '최저가 비교') bits.push(`<span class="mall">${esc(it.mall)}</span>`);
    if (it.shipping) bits.push(`<span>${esc(it.shipping)}</span>`);
    if (it.unit) bits.push(`<span>${esc(it.unit)}</span>`);
    if (it.rating) bits.push(`<span>★ ${it.rating}</span>`);
    bits.push(`<span>${md(it.updated)} 확인</span>`);
    return bits.join('<span class="sep">·</span>');
  }

  function dataLine(it) {
    const bits = [];
    if (it.offers > 1) bits.push(`판매처 ${it.offers}곳 중 최저`);
    if (it.reviews) bits.push(`리뷰 ${won(it.reviews)}`);
    if (!bits.length) bits.push('오늘 확인한 최저가');
    return bits.join(' · ');
  }

  function cardHTML(it) {
    const label = (DATA.categories.find((c) => c.id === it.category) || {}).label || '';
    const d = discountOf(it);
    const isPartner = it.linkType === 'partner';
    const badge = isPartner
      ? '<span class="badge badge--partner">쿠팡 파트너스</span>'
      : (d ? `<span class="badge">-${d}%</span>` : '');

    const rel = isPartner ? 'noopener sponsored noreferrer' : 'noopener noreferrer';
    const cta = it.ctaLabel || '최저가 보러가기';
    const alt = it.compareUrl
      ? `<a class="card__alt" href="${esc(it.compareUrl)}" target="_blank" rel="${rel}"
           data-id="${esc(it.id)}" data-role="compare">${esc(it.compareLabel || '다른 판매처 가격 보기')}${ARROW}</a>`
      : '';
    const feature = it.feature
      ? `<p class="card__feature">${esc(it.feature)}</p>`
      : `<p class="card__feature card__feature--data">${esc(dataLine(it))}</p>`;
    const affNote = isPartner
      ? '<p class="card__affnote">이 카드의 링크는 쿠팡 파트너스 활동으로, 구매 시 일정액의 수수료를 받을 수 있습니다.</p>'
      : '';

    return `
      <article class="card${isPartner ? ' card--partner' : ''}">
        <div class="card__top">
          <span class="cat" data-cat="${esc(it.category)}">${esc(label)}</span>
          ${badge}
        </div>
        <div class="card__head">
          <div class="card__media">
            <img src="images/${esc(it.id)}.jpg" alt="${esc(it.brand)} ${esc(it.name)}"
                 width="76" height="76" loading="lazy" decoding="async">
          </div>
          <div class="card__titles">
            <p class="card__brand">${esc(it.brand)}</p>
            <h3 class="card__name">${esc(it.name)}</h3>
            <p class="card__spec">${esc(it.spec)}</p>
          </div>
        </div>
        ${feature}
        <div class="card__price">
          <div class="price__row">
            ${it.listPrice ? `<span class="price__was">${won(it.listPrice)}원</span>` : ''}
            <strong class="price__now">${won(it.price)}<span>원</span></strong>
          </div>
          <p class="price__meta">${metaLine(it)}</p>
        </div>
        <a class="cta" href="${esc(it.link)}" target="_blank" rel="${rel}"
           data-id="${esc(it.id)}" data-link-type="${esc(it.linkType)}">
          ${esc(cta)}
          ${ARROW}
        </a>
        ${alt}
        ${affNote}
      </article>`;
  }

  function hay(it) {
    return [it.brand, it.name, it.spec, it.feature, it.mall, ...(it.tags || [])]
      .join(' ').toLowerCase();
  }

  function current() {
    const q = state.q.trim().toLowerCase();
    let list = DATA.items.filter((it) => {
      if (state.cat !== 'all' && it.category !== state.cat) return false;
      if (!q) return true;
      return hay(it).includes(q);
    });

    const by = {
      price: (a, b) => a.price - b.price,
      popularity: (a, b) => (b.popularity || 0) - (a.popularity || 0) || a.price - b.price,
      updated: (a, b) => (a.updated < b.updated ? 1 : a.updated > b.updated ? -1 : a.price - b.price)
    };
    return list.sort(by[state.sort] || by.popularity);
  }

  function render(keepScroll) {
    const list = current();
    const slice = list.slice(0, state.shown);

    grid.innerHTML = slice.map(cardHTML).join('');
    empty.hidden = list.length > 0;
    moreWrap.hidden = list.length <= slice.length;
    moreBtn.textContent = `더 보기 (${slice.length}/${list.length})`;

    const catLabel = (DATA.categories.find((c) => c.id === state.cat) || {}).label || '전체';
    note.innerHTML = `<b>${list.length}</b>개 상품 · ${esc(catLabel)}`
      + (state.q.trim() ? ` · ‘${esc(state.q.trim())}’ 검색` : '')
      + (state.sort === 'popularity' ? ' · 인기순' : state.sort === 'price' ? ' · 가격 낮은순' : '');

    resetBtn.hidden = !(state.q.trim() || state.cat !== 'all');
    qClear.hidden = !state.q;
    if (!keepScroll) window.scrollTo({ top: el('toolbar').offsetTop - 4, behavior: 'auto' });
  }

  function stats() {
    el('statCount').textContent = DATA.items.length;
    const min = Math.min(...DATA.items.map((it) => it.price));
    el('statMin').textContent = `${won(min)}원`;
    el('statCats').textContent = DATA.categories.filter((c) => c.id !== 'all').length;
    el('heroDate').textContent = DATA.site.priceCheckedAt;
  }

  function foot() {
    el('footSource').textContent = DATA.site.priceSource;
    el('footUpdate').textContent = DATA.site.updateNote;
    el('footAff').textContent = DATA.site.affiliateDisclosure;
    el('year').textContent = new Date().getFullYear();
  }

  function bind() {
    chips.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      state.cat = btn.dataset.cat;
      state.shown = PAGE;
      history.replaceState(null, '', state.cat === 'all' ? location.pathname : `#${state.cat}`);
      chipsRender();
      render();
    });

    let t = 0;
    qInput.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = qInput.value; state.shown = PAGE; render(true); }, 120);
    });
    qInput.addEventListener('search', () => { state.q = qInput.value; state.shown = PAGE; render(true); });

    qClear.addEventListener('click', () => {
      qInput.value = ''; state.q = ''; state.shown = PAGE; render(true); qInput.focus();
    });

    sortSel.addEventListener('change', () => {
      state.sort = sortSel.value; state.shown = PAGE; render(true);
    });

    moreBtn.addEventListener('click', () => {
      state.shown += PAGE;
      render(true);
    });

    resetBtn.addEventListener('click', () => {
      state = { cat: 'all', q: '', sort: sortSel.value, shown: PAGE };
      qInput.value = '';
      history.replaceState(null, '', location.pathname);
      chipsRender(); render();
    });

    window.addEventListener('hashchange', () => { readHash(); chipsRender(); render(); });

    // 썸네일 로드 실패 시 카드가 깨지지 않게 처리
    grid.addEventListener('error', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG') img.closest('.card__media')?.classList.add('is-empty');
    }, true);
  }

  async function boot() {
    try {
      const res = await fetch('deals-data.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      DATA = await res.json();
    } catch (err) {
      note.textContent = '상품 목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.';
      console.error(err);
      return;
    }
    state.sort = sortSel.value;
    readHash();
    stats();
    foot();
    chipsRender();
    bind();
    render(true);
  }

  boot();
})();
