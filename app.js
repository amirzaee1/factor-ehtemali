// فاکتور احتمالی — a new Nafis member's first order, built from what the people around them need.
(() => {
  // --- rules (nafislife.com dashboard «مدال‌های فردی», confirmed by Amir) ---
  // shortcut: 1 point = 1,000 toman of member price is an assumption, not read from the site; change here if Nafis counts otherwise.
  const TOMAN_PER_POINT = 1000;
  const BADGES = [
    { name: 'مشاور فروش', min: 5000, p: 12, months: 1, img: 'img/badges/badge-1.webp' },
    { name: 'مشاور فروش ستاره‌دار', min: 7000, p: 16, months: 1, img: 'img/badges/badge-2.webp' },
    { name: 'آموزشیار فروش', min: 9000, p: 20, months: 1, img: 'img/badges/badge-3.webp' },
    { name: 'آموزشیار فروش ستاره‌دار', min: 12000, p: 25, months: 1, img: 'img/badges/badge-4.webp' },
    { name: 'کمک مربی فروش', min: 18000, p: 28, months: 2, img: 'img/badges/badge-5.webp' },
    { name: 'مربی فروش', min: 25000, p: 30, months: 2, img: 'img/badges/badge-6.webp' },
  ];
  const PLANS = [
    { id: 'masraf', name: 'طرح مصرف', pts: 12000, theme: 'green', imgs: [4], line: 'برای خونهٔ خودت و فامیل نزدیک. چیزایی که هر ماه تو خونه‌تون مصرف می‌شه.' },
    { id: 'roshd', name: 'طرح رشد', pts: 25000, theme: 'gold', imgs: [6], line: 'وقتی لیستت از فامیل نزدیک بزرگ‌تره: همسایه، دوست، همکار.' },
    { id: 'business', name: 'طرح بیزنس', pts: 50000, theme: 'night', imgs: [4, 6, 5], line: 'وقتی آدمای زیادی رو می‌شناسی که این محصولا رو هر ماه لازم دارن.' },
  ];
  // [relation, avatar colour, category to open first in the picker]
  const RELATIONS = [
    ['خودم', '#141A28', ''],
    ['مامان', '#D8433B', 'پوست صورت'], ['بابا', '#2F6BDB', 'مو و پوست سر'], ['همسر', '#B4527A', 'آرایشی'],
    ['خواهر', '#D9971C', 'آرایشی'], ['برادر', '#1E9A63', 'مو و پوست سر'], ['خاله', '#C2603A', 'آرایشی'],
    ['عمه', '#8C6A2F', 'پوست صورت'], ['دایی', '#3B7C8C', 'مو و پوست سر'], ['عمو', '#4A5A8C', 'دهان و دندان'],
    ['زن‌دایی', '#A2533F', 'آرایشی'], ['زن‌عمو', '#7A5C3A', 'پوست صورت'], ['مادربزرگ', '#6E4E7A', 'پوست بدن'],
    ['دخترخاله', '#C4527A', 'آرایشی'], ['دوست', '#2E8A72', ''], ['همکار', '#555F73', ''], ['همسایه', '#8A7A3A', ''],
  ];

  // --- data ---
  // Sales tools (cards, bags, catalogue) are not sold to family: left out.
  const products = window.PRODUCTS
    .filter(p => p[3] !== 'محصولات آموزشی')
    .map(([id, name, stock, brand, cat, consumer, member]) => ({ id, name, stock, brand, cat, consumer, member }));
  const byId = new Map(products.map(p => [p.id, p]));
  const cats = [...new Set(products.map(p => p.cat))].filter(Boolean); // site order, from data.js
  const brands = [...new Set(products.map(p => p.brand))];

  // --- helpers ---
  const $ = s => document.querySelector(s);
  const fa = n => Math.round(n).toLocaleString('fa-IR');
  const tm = n => fa(n) + ' تومان';
  const short = n => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('fa-IR') + ' میلیون' : fa(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const img = id => `img/products/${id}.webp`;
  // The site's badge price = member price ÷ (1 + badge %), rounded to 100 toman (checked on all 421 products that show one).
  const badgePrice = (member, p) => Math.round(member / (1 + p / 100) / 100) * 100;
  products.forEach(p => p.key = norm(p.name + ' ' + p.brand));
  const relOf = r => RELATIONS.find(x => x[0] === r);
  // Ready makeup packs (داده‌ها/packs.json); drop any whose items left the catalogue.
  const packs = (window.PACKS || []).filter(k => k.items.every(it => byId.has(it.id))).map(k => {
    const t = totals(Object.fromEntries(k.items.map(it => [it.id, it.q])));
    return { ...k, consumer: t.consumer, member: t.member };
  });

  // --- state (this phone only) ---
  const KEY = 'factor-ehtemali-v2';
  let state = { member: '', people: [], plan: null };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));
  let current = null;

  function totals(items) {
    let consumer = 0, member = 0, n = 0;
    for (const [id, q] of Object.entries(items)) {
      const p = byId.get(+id); if (!p) continue;
      consumer += p.consumer * q; member += p.member * q; n += q;
    }
    return { consumer, member, n };
  }
  function compute() {
    const items = {};
    state.people.forEach(pp => Object.entries(pp.items).forEach(([id, q]) => items[id] = (items[id] || 0) + q));
    const t = totals(items);
    const points = Math.floor(t.member / TOMAN_PER_POINT);
    let bi = -1; BADGES.forEach((b, i) => { if (points >= b.min) bi = i; });
    const perBadge = BADGES.map(b => {
      let paid = 0;
      for (const [id, q] of Object.entries(items)) { const p = byId.get(+id); if (p) paid += badgePrice(p.member, b.p) * q; }
      return paid;
    });
    return { ...t, points, bi, perBadge, profit: t.consumer - t.member };
  }

  // --- hero: real products floating ---
  (function floaters() {
    const spots = [[5, 12, 92, -8], [64, 9, 104, 7], [35, 26, 84, 4], [76, 36, 78, -6], [3, 42, 76, 9], [44, 48, 66, -4]];
    const pick = cats.map(c => products.find(p => p.cat === c && p.stock)).filter(Boolean).slice(0, spots.length);
    $('#floaters').innerHTML = pick.map((p, i) => {
      const [x, y, s, r] = spots[i];
      return `<div class="fl" style="left:${x}%;top:${y}%;--s:${s}px;--r0:${r}deg;--d:${.15 + i * .12}s"><img src="${img(p.id)}" alt=""></div>`;
    }).join('');
  })();

  // --- badge ladder ---
  function renderLadder(c) {
    $('#ladder').innerHTML = BADGES.map((b, i) => `
      <div class="rung ${c && c.n ? (i <= c.bi ? 'got' : 'off') : ''}">
        <img src="${b.img}" alt="${b.name}" loading="lazy">
        <div class="bn">${b.name}</div>
        <div class="bp num">${fa(b.min)}<small>امتیاز در ماه</small></div>
        <span class="bpc">${fa(b.p)}٪ سود بیشتر</span>${c && c.n && i === c.bi ? '<span class="here-chip">لیست تو اینجاست</span>' : ''}
      </div>`).join('');
  }

  // --- relations ---
  function renderRelations() {
    $('#relations').innerHTML = RELATIONS.map(([r, col]) => {
      const n = state.people.filter(p => p.rel === r).length;
      return `<button class="rel" data-rel="${r}"><span class="av" style="background:${col}">${r[0]}</span>${r}${n ? `<span class="n">${fa(n)}</span>` : ''}</button>`;
    }).join('');
  }
  function addPerson(name, rel) {
    const same = state.people.filter(p => p.base === name).length;
    state.people.push({ id: Date.now() + Math.random(), name: same ? `${name} ${fa(same + 1)}` : name, base: name, rel, items: {} });
    save(); renderAll();
  }
  $('#relations').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) addPerson(b.dataset.rel, b.dataset.rel); });
  $('#customForm').addEventListener('submit', e => {
    e.preventDefault(); const v = $('#customName').value.trim(); if (!v) return;
    addPerson(v, null); $('#customName').value = '';
  });

  // --- people ---
  function renderPeople() {
    $('#emptyPeople').hidden = state.people.length > 0;
    $('#people').innerHTML = state.people.map(pp => {
      const t = totals(pp.items), col = (relOf(pp.rel) || [, '#1C2333'])[1];
      const rows = Object.entries(pp.items).map(([id, q]) => {
        const p = byId.get(+id); if (!p) return '';
        return `<li class="item"><img src="${img(p.id)}" alt="" loading="lazy">
          <div><div class="nm">${esc(p.name)}</div><div class="pr num">${tm(p.consumer * q)}</div></div>
          <div class="qty"><button data-inc="${p.id}" aria-label="یکی بیشتر">+</button><span class="num">${fa(q)}</span><button data-dec="${p.id}" aria-label="یکی کمتر">−</button></div></li>`;
      }).join('');
      return `<article class="person" data-pid="${pp.id}">
        <div class="p-head"><span class="av" style="background:${col}">${esc(pp.name[0])}</span>
          <div class="grow"><h3>${esc(pp.name)}</h3><div class="p-sum num">${t.n ? fa(t.n) + ' محصول، ' + tm(t.consumer) : 'هنوز چیزی انتخاب نشده'}</div></div>
          <button class="icon-btn" data-del aria-label="حذف ${esc(pp.name)}">✕</button></div>
        ${rows ? `<ul class="items">${rows}</ul>` : ''}
        <button class="add" data-open>+ ${rows ? 'یه محصول دیگه' : 'چی مصرف می‌کنه؟'}</button>
      </article>`;
    }).join('');
  }
  $('#people').addEventListener('click', e => {
    const card = e.target.closest('[data-pid]'); if (!card) return;
    const pp = state.people.find(p => p.id === +card.dataset.pid);
    if (e.target.closest('[data-open]')) return openPicker(pp);
    if (e.target.closest('[data-del]')) {
      if (Object.keys(pp.items).length && !confirm(`«${pp.name}» و محصولاتش از لیست حذف بشه؟`)) return;
      state.people = state.people.filter(p => p !== pp); save(); return renderAll();
    }
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
    if (inc) pp.items[inc.dataset.inc] = (pp.items[inc.dataset.inc] || 0) + 1;
    if (dec) { const id = dec.dataset.dec; pp.items[id]--; if (pp.items[id] <= 0) delete pp.items[id]; }
    if (inc || dec) { save(); renderPeople(); renderSummary(); }
  });

  // --- picker (laid out like the products page of nafislife.com: list rows + filter sheet) ---
  let fCats = new Set(), fBrands = new Set();
  function openPicker(pp) {
    current = pp.id;
    const c0 = (relOf(pp.rel) || [])[2];
    fCats = new Set(c0 ? [c0] : []); fBrands = new Set();
    $('#sheetTitle').textContent = `${pp.name} چی مصرف می‌کنه؟`;
    $('#search').value = ''; $('#filter').hidden = true;
    $('#sheet').hidden = false; document.body.classList.add('lock');
    renderList();
  }
  function closePicker() {
    $('#sheet').hidden = true; document.body.classList.remove('lock'); current = null;
    renderAll();
  }
  const match = (p, words) => (!fCats.size || fCats.has(p.cat)) && (!fBrands.size || fBrands.has(p.brand))
    && (!$('#onlyStock').checked || p.stock) && words.every(w => p.key.includes(w));
  function renderFilter() {
    const only = $('#onlyStock').checked;
    const n = f => fa(products.filter(p => (!only || p.stock) && f(p)).length);
    $('#cats').innerHTML = cats.map(c => `<label class="ck"><input type="checkbox" data-cat="${c}" ${fCats.has(c) ? 'checked' : ''}><span>${c}</span><small class="num">${n(p => p.cat === c)}</small></label>`).join('');
    $('#brands').innerHTML = brands.map(b => `<label class="ck"><input type="checkbox" data-brand="${b}" ${fBrands.has(b) ? 'checked' : ''}><span>${b}</span><small class="num">${n(p => p.brand === b)}</small></label>`).join('');
    $('#fApply').textContent = `مشاهدهٔ ${fa(products.filter(p => match(p, [])).length)} محصول`;
  }
  function renderChips() {
    const on = [...fCats].map(c => ['cat', c]).concat([...fBrands].map(b => ['brand', b]));
    $('#fCount').textContent = on.length ? fa(on.length) : '';
    $('#chips').innerHTML = on.length ? on.map(([k, v]) => `<button class="chip" data-un${k}="${v}">${v}<b>×</b></button>`).join('')
      : '<span class="all">همهٔ محصولات</span>';
  }
  const stepper = (id, n) => n
    ? `<div class="step-q"><button data-inc="${id}" aria-label="یکی بیشتر">+</button><b class="num">${fa(n)}</b><button data-dec="${id}" aria-label="یکی کمتر">${n === 1 ? '🗑' : '−'}</button></div>`
    : `<button class="add-p" data-inc="${id}">+ افزودن</button>`;
  function renderList() {
    const pp = state.people.find(p => p.id === current); if (!pp) return;
    renderChips();
    const words = norm($('#search').value).split(' ').filter(Boolean);
    const shown = products.filter(p => match(p, words));
    const showPacks = packs.length && !words.length && !fBrands.size && (!fCats.size || fCats.has('آرایشی'));
    const packsHtml = showPacks ? `<div class="packs"><div class="packs-t">پک‌های آرایشی آماده</div><div class="packs-row">${packs.map(k => `
      <button class="pack ${k.star ? 'star' : ''}" data-pack="${k.id}">
        <span class="pk-pics">${k.items.slice(0, 4).map(it => `<img src="${img(it.id)}" alt="" loading="lazy">`).join('')}</span>
        <span class="pk-st">${k.style}${k.star ? ' ⭐' : ''}</span>
        <span class="pk-n">${esc(k.name)}</span>
        <span class="pk-c num">${fa(k.items.length)} قلم، ${short(k.consumer)} تومان</span>
        <span class="pm num">سود تو: ${short(k.consumer - k.member)}</span>
      </button>`).join('')}</div></div>` : '';
    $('#list').innerHTML = packsHtml + `<div class="count num">${fa(shown.length)} محصول</div>` + (shown.length ? shown.map(p => `
      <div class="rp ${p.stock ? '' : 'out'}" data-id="${p.id}">
        <div class="rp-side"><img class="rp-img" src="${img(p.id)}" alt="" loading="lazy"><div class="rp-act">${stepper(p.id, pp.items[p.id] || 0)}</div></div>
        <div class="rp-mid">
          <div class="rp-tags">${p.brand ? `<span class="rp-brand">${esc(p.brand)}</span>` : ''}<span class="rp-st">${p.stock ? 'موجود' : 'ناموجود'}</span></div>
          <div class="rp-nm">${esc(p.name)}</div>
          <div class="rp-bot"><div class="rp-pr num">${fa(p.consumer)} <small>تومان</small></div><div class="pm num">سود تو: ${fa(p.consumer - p.member)} تومان</div></div>
        </div>
      </div>`).join('') : '<p class="empty">محصولی پیدا نشد. فیلتر رو کمتر کن یا یه کلمهٔ دیگه بنویس.</p>');
    sheetSum();
  }
  function sheetSum() {
    const pp = state.people.find(p => p.id === current); if (!pp) return;
    const t = totals(pp.items);
    $('#sheetSum').textContent = t.n ? `${fa(t.n)} محصول، ${tm(t.consumer)}` : 'روی «افزودن» بزن تا به لیست اضافه بشه.';
  }
  $('#search').addEventListener('input', renderList);
  $('#filterBtn').addEventListener('click', () => { renderFilter(); $('#filter').hidden = false; });
  $('#fClose').addEventListener('click', () => { $('#filter').hidden = true; renderList(); });
  $('#fApply').addEventListener('click', () => { $('#filter').hidden = true; renderList(); $('#list').scrollTop = 0; });
  $('#fClear').addEventListener('click', () => { fCats.clear(); fBrands.clear(); renderFilter(); });
  $('#filter').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.cat) t.checked ? fCats.add(t.dataset.cat) : fCats.delete(t.dataset.cat);
    if (t.dataset.brand) t.checked ? fBrands.add(t.dataset.brand) : fBrands.delete(t.dataset.brand);
    renderFilter();
  });
  $('#chips').addEventListener('click', e => {
    const c = e.target.closest('[data-uncat],[data-unbrand]'); if (!c) return;
    fCats.delete(c.dataset.uncat); fBrands.delete(c.dataset.unbrand); renderList(); $('#list').scrollTop = 0;
  });
  $('#list').addEventListener('click', e => {
    const pp = state.people.find(p => p.id === current); if (!pp) return;
    const pk = e.target.closest('[data-pack]');
    if (pk) {
      const k = packs.find(x => x.id === pk.dataset.pack);
      k.items.forEach(it => pp.items[it.id] = (pp.items[it.id] || 0) + it.q); save();
      const top = $('#list').scrollTop; renderList(); $('#list').scrollTop = top; renderBar(compute());
      const again = $(`[data-pack="${k.id}"]`); if (again) again.classList.add('added');
      return;
    }
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'); if (!inc && !dec) return;
    const id = (inc || dec).dataset.inc || (inc || dec).dataset.dec;
    if (inc) pp.items[id] = (pp.items[id] || 0) + 1;
    else { pp.items[id]--; if (pp.items[id] <= 0) delete pp.items[id]; }
    save();
    const row = e.target.closest('.rp'); row.querySelector('.rp-act').innerHTML = stepper(id, pp.items[id] || 0);
    row.classList.remove('pop'); void row.offsetWidth; row.classList.add('pop');
    sheetSum(); renderBar(compute());
  });
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closePicker(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || $('#sheet').hidden) return; if (!$('#filter').hidden) { $('#filter').hidden = true; renderList(); } else closePicker(); });

  // --- sticky bar ---
  function renderBar(c) {
    $('#barProfit').textContent = fa(c.profit);
    $('#barPoints').textContent = fa(c.points);
    const b = BADGES[c.bi] || BADGES[0];
    const nx = BADGES[c.bi + 1], ring = nx ? Math.min(100, c.points / nx.min * 100) : 100;
    $('#barBadge').style.setProperty('--ring', ring + '%');
    $('#barBadge').innerHTML = `<img src="${b.img}" alt="${c.bi >= 0 ? b.name : ''}" class="${c.bi >= 0 ? '' : 'off'}">`;
    $('#bar').classList.toggle('show', c.n > 0 && scrollY > innerHeight * .6);
  }
  addEventListener('scroll', () => renderBar(compute()), { passive: true });

  // --- count-up for the big number ---
  function countUp(el, to) {
    const from = +el.dataset.v || 0; el.dataset.v = to;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || from === to) { el.textContent = fa(to); return; }
    const t0 = performance.now(), d = 700;
    const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fa(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // --- invoice ---
  function renderSummary() {
    const c = compute();
    renderBar(c); renderLadder(c);
    $('#invName').textContent = state.member ? `${state.member}` : '';
    if (!c.n) { $('#summary').innerHTML = '<p class="empty">برای آدمای لیستت محصول بزن. فاکتورت همین‌جا خودش ساخته می‌شه.</p>'; return; }

    const people = state.people.map(pp => ({ pp, t: totals(pp.items) })).filter(x => x.t.n);
    const badge = BADGES[c.bi], next = BADGES[c.bi + 1];
    const show = badge || BADGES[0];
    const fitPlan = [...PLANS].reverse().find(pl => c.points >= pl.pts);
    const prevBig = $('#bigV');

    let html = `
    <div class="big">
      <div class="k">اگه همینا بخرن، سود فروش تو</div>
      <div class="v num"><span id="bigV" data-v="${prevBig ? prevBig.dataset.v : 0}">۰</span> <small>تومان</small></div>
      <div class="note">حدسه، قول نیست. از ${fa(people.length)} نفر و ${fa(c.n)} محصول.</div>
      <div class="pair">
        <div><small>اونا می‌دن (قیمت مصرف‌کننده)</small><b class="num">${tm(c.consumer)}</b></div>
        <div><small>تو می‌دی (قیمت عضو)</small><b class="num">${tm(c.member)}</b></div>
      </div>
    </div>

    <div class="card"><h3>امتیاز و بج</h3>
      <div class="bnow"><span class="bimg ${badge ? 'shine' : ''}" style="--m:url(${show.img})"><img src="${show.img}" alt="${show.name}" class="${badge ? '' : 'off'}"></span>
        <div><div class="muted">امتیاز این لیست</div><div class="t num">${fa(c.points)}</div>
        <div>${badge ? `با همین لیست، بج «${badge.name}» مال توئه.` : 'هنوز به اولین بج نرسیدی. کسی از لیستت جا نیفتاده؟'}</div></div></div>
      ${badge ? `<p class="muted" style="margin-top:10px">از ماه بعد${badge.months === 2 ? ' تا دو ماه' : ''}، هر خریدت <b class="pos">${fa(badge.p)}٪</b> سود بیشتر داره.</p>` : ''}
      ${next ? `<div class="prog"><i data-w="${Math.min(100, c.points / next.min * 100)}"></i></div>
        <div class="muted">${fa(next.min - c.points)} امتیاز دیگه تا «${next.name}». کسی هست که از لیستت جا افتاده باشه؟</div>`
        : '<div class="muted" style="margin-top:8px">به بالاترین بج رسیدی.</div>'}
    </div>

    <div class="card"><h3>هر نفر چقدر</h3><div class="rows">
      ${people.map(({ pp, t }) => `<div class="row"><span>${esc(pp.name)}، ${fa(t.n)} محصول</span><b class="num">${tm(t.consumer)}</b></div>`).join('')}
    </div></div>

    <h2 class="sec-t" style="margin-top:36px">طرحت رو انتخاب کن</h2>
    <p class="sec-s">طرحی رو بردار که لیست آدمات خودش بهش می‌رسه. لازم نیست بیشتر از نیاز اونا بخری.</p>
    <div class="plans">
      ${PLANS.map(pl => {
        const done = c.points >= pl.pts, fit = fitPlan && fitPlan.id === pl.id, chosen = state.plan === pl.id;
        return `<div class="plan t-${pl.theme} ${fit ? 'fit' : ''} ${chosen ? 'chosen' : ''}">
          ${fit ? '<span class="tag">با لیستت جوره</span>' : ''}
          <div class="plan-top"><div class="plan-imgs">${pl.imgs.map(n => `<img src="img/badges/badge-${n}.webp" alt="">`).join('')}</div>
            <div><h4>${pl.name}</h4><div class="pts num">${fa(pl.pts)} امتیاز در ماه</div></div></div>
          <p class="plan-line">${pl.line}</p>
          <div class="prog"><i data-w="${Math.min(100, c.points / pl.pts * 100)}"></i></div>
          <div class="st num ${done ? 'pos' : ''}">${done ? 'لیستت به این طرح می‌رسه ✓' : `هنوز ${fa(pl.pts - c.points)} امتیاز مونده. کی از لیستت جا افتاده؟`}</div>
          <button class="btn ${chosen ? 'dark' : 'line'}" data-plan="${pl.id}">${chosen ? 'انتخاب شد ✓' : 'همین رو انتخاب می‌کنم'}</button>
        </div>`;
      }).join('')}
    </div>
    ${state.plan && c.points < PLANS.find(p => p.id === state.plan).pts ? '<p class="plan-help">این طرح هنوز از لیستت بزرگ‌تره. چند نفر دیگه رو اضافه کن که واقعاً اینا رو لازم دارن. چیزی که کسی لازم نداره رو نخر.</p>' : ''}
    <p class="boss-line">هر طرحی برداشتی، از حموم خونهٔ خودت شروع کن.</p>`;

    if (badge) {
      const paid = c.perBadge[c.bi], profit2 = c.consumer - paid;
      html += `<div class="card"><h3>اگه ماه بعد هم همینا رو لازم داشته باشن</h3><div class="rows">
        <div class="row"><span>تو می‌دی (با بج ${fa(badge.p)}٪)</span><b class="num">${tm(paid)}</b></div>
        <div class="row"><span>سود فروش ماه بعد، اگه همینا بخرن</span><b class="num pos">${tm(profit2)}</b></div>
        <div class="muted">بج هر ماه از صفر حساب می‌شه. ماه بعد هم فقط به اندازهٔ نیاز سفارش بده. سفارش تازه وقتیه که دست‌کم ۷۰ درصد سفارش قبلی مصرف شده یا رسیده دست صاحبش.</div>
      </div></div>`;
    }

    html += `<div class="card"><h3>همین لیست، با هر بج</h3>
      <table><thead><tr><th>بج</th><th>تو می‌دی</th><th>سود تو</th></tr></thead><tbody>
      <tr class="${c.bi < 0 ? 'here' : ''}"><td>بدون بج</td><td class="num">${fa(c.member)}</td><td class="num pos">${fa(c.profit)}</td></tr>
      ${BADGES.map((b, i) => `<tr class="${i === c.bi ? 'here' : ''}"><td><img src="${b.img}" alt="">${b.name}</td>
        <td class="num">${fa(c.perBadge[i])}</td><td class="num pos">${fa(c.consumer - c.perBadge[i])}</td></tr>`).join('')}
      </tbody></table><p class="muted" style="margin-top:8px">عددها به تومان. سود بج روی خرید ماه بعد میاد، نه همین فاکتور. حدسه، قول نیست.</p></div>

    <div class="last"><b>لیستت آماده‌ست.</b> چاپش کن و جلوی هر اسم بنویس: کِی می‌بینیش؟ از اولین نفر بپرس چی لازم داره. بعد سفارش بده.</div>
    <div class="actions"><button class="btn red" id="print">ذخیره یا چاپ لیست</button>
      <button class="btn line" id="reset">از نو</button></div>`;

    $('#summary').innerHTML = html;
    countUp($('#bigV'), c.profit);
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('#summary .prog i').forEach(i => i.style.width = i.dataset.w + '%')));
    $('#print').onclick = () => window.print();
    $('#reset').onclick = () => {
      if (!confirm('همهٔ اسم‌ها و محصولات پاک بشه؟')) return;
      state = { member: '', people: [], plan: null }; save(); $('#memberName').value = ''; renderAll();
    };
    document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { state.plan = state.plan === b.dataset.plan ? null : b.dataset.plan; save(); renderSummary(); });
  }

  $('#memberName').value = state.member;
  $('#memberName').addEventListener('input', e => { state.member = e.target.value.trim(); save(); $('#invName').textContent = state.member; });
  $('#priceDate').textContent = window.PRICE_DATE;

  function renderAll() { renderRelations(); renderPeople(); renderSummary(); }
  renderAll();

  // --- intro pages: hero, why, story and badges shown one screen at a time, moved with «بعدی» ---
  (function deck() {
    const slides = [...document.querySelectorAll('[data-slide]')];
    if (['#start', '#step2', '#invoice'].includes(location.hash)) return;
    let i = 0;
    document.body.classList.add('deck');
    // a page taller than the phone is shrunk to fit, so nothing ever needs scrolling
    const fit = () => {
      const s = slides[i]; if (!s) return;
      s.style.zoom = ''; s.style.height = '';
      const have = s.clientHeight, need = s.scrollHeight;
      if (need > have + 1) { const z = have / need; s.style.zoom = z; s.style.height = (have / z) + 'px'; }
    };
    addEventListener('resize', () => document.body.classList.contains('deck') && fit());
    const show = n => {
      slides[i].classList.remove('on'); slides[i].style.zoom = ''; slides[i].style.height = '';
      i = n; slides[i].classList.add('on'); fit();
      $('#deckNav').classList.toggle('show', i > 0);
      $('#dDots').innerHTML = slides.slice(1).map((_, k) => `<i class="${k + 1 === i ? 'on' : ''}"></i>`).join('');
      $('#dNext').textContent = slides[i].dataset.label || 'بعدی';
    };
    const finish = () => {
      document.body.classList.remove('deck'); slides[i].classList.remove('on'); slides[i].style.zoom = ''; slides[i].style.height = ''; $('#deckNav').classList.remove('show');
      $('#start').scrollIntoView({ behavior: 'instant' });
    };
    document.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', e => {
      if (!document.body.classList.contains('deck')) return;
      e.preventDefault(); i < slides.length - 1 ? show(i + 1) : finish();
    }));
    $('#dPrev').addEventListener('click', () => i > 0 && show(i - 1));
    slides[0].classList.add('on'); show(0);
  })();

  // fixed frame: iOS Safari ignores user-scalable=no, so block pinch gestures here too
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
})();
