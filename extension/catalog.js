(() => {
  const stores = globalThis.FitBuddyStores;
  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const siteName = () => stores.siteFor(location.hostname);
  const supported = () => Boolean(siteName());
  const isDemo = () => document.body?.hasAttribute('data-fit-demo') &&
    (location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname));
  const getId = url => stores.reference(url)?.id ?? '';

  function field(name, category) {
    const text = normalize(name).replace(/^[\d.]+\s*/, '').replace(/[\s()·]/g, '').replace(/cm$/i, '');
    if (/^(?:어깨(?:너비|넓이|단면|길이)?|shoulder(?:width)?)$/i.test(text)) return 'shoulder';
    if (/^가슴(?:단면|둘레|너비|넓이)?$/.test(text)) return 'chest';
    if (/^소매(?:길이|기장)?$/.test(text)) return 'sleeve';
    if (/^허리(?:단면|둘레|너비|넓이)?$/.test(text)) return 'waist';
    if (/^(?:엉덩이|힙)(?:단면|둘레|너비|넓이)?$/.test(text)) return 'hip';
    if (/^허벅지(?:단면|둘레|너비|넓이)?$/.test(text)) return 'thigh';
    if (/^(?:앞)?밑위(?:길이|기장)?$/.test(text)) return 'rise';
    if (/^(?:인심|안쪽기장|안쪽다리길이)(?:길이)?$/.test(text)) return 'inseam';
    if (/^(?:총장|총길이|기장)$/.test(text)) return category === 'bottom' ? 'bottomLength' : 'topLength';
    return '';
  }

  function packaging(entries, label = '') {
    if (/(스커트|치마|원피스|점프수트)/.test(label)) return null;
    const headings = entries.flatMap(([, items]) => items.map(item => item.name));
    const bottom = headings.some(name => ['waist', 'hip', 'thigh', 'rise', 'inseam'].includes(field(name))) &&
      !headings.some(name => ['shoulder', 'chest', 'sleeve'].includes(field(name)));
    const top = headings.some(name => ['shoulder', 'chest', 'sleeve'].includes(field(name)));
    if (!bottom && !top) return null;
    const category = bottom ? 'bottom' : 'top';
    const sizes = new Map();
    for (const [label, items] of entries) {
      if (typeof label !== 'string' || !label.trim() || label.length > 32) continue;
      const dimensions = {};
      for (const { name, value } of items) {
        const key = field(name, category);
        if (!globalThis.FitBuddyFit.categoryFields[category].includes(key)) continue;
        const cm = Number(typeof value === 'string' ? value.replace(/\s*cm$/i, '') : value);
        if (!Number.isFinite(cm) || cm <= 0 || cm > 300) continue;
        const flat = globalThis.FitBuddyFit.fields[key][1] === 'flat';
        // A heading without either width or circumference is ambiguous for girths.
        const unit = !flat ? 'length' : /둘레/.test(name) ? 'circumference' :
          /단면|너비|넓이/.test(name) ? 'flat' : null;
        if (unit) dimensions[key] = { cm, unit };
      }
      if (Object.keys(dimensions).length) sizes.set(normalize(label).toUpperCase(), dimensions);
    }
    return { category, sizes };
  }

  function readTable(root) {
    for (const table of root.querySelectorAll('table')) {
      const head = table.tHead?.rows?.[0];
      if (!head) continue;
      const headers = [...head.cells].map(cell => normalize(cell.innerText ?? cell.textContent));
      const rows = [...table.tBodies].flatMap(tbody => [...tbody.rows]);
      const pinned = table.parentElement?.previousElementSibling;
      const items = (row, keys, offset = 0) => keys.map((name, index) =>
        ({ name, value: normalize(row.cells[index + offset]?.textContent) }));
      let entries;
      if (pinned?.tagName === 'UL' && normalize(pinned.children[1]?.textContent) === '내 사이즈' &&
          rows.length === pinned.children.length - 1) {
        entries = rows.slice(1).map((row, i) => [normalize(pinned.children[i + 2].textContent), items(row, headers)]);
      } else if (/^(사이즈|size)$/i.test(headers[0])) {
        entries = rows.map(row => [normalize(row.cells[0]?.textContent), items(row, headers.slice(1), 1)]);
      } else continue;
      const parsed = packaging(entries);
      if (parsed?.sizes.size) return parsed;
    }
    return { category: null, sizes: new Map() };
  }

  let detailCache = null;
  function read(fallback) {
    const demo = isDemo();
    if (!demo && !supported()) return null;
    const ref = demo ? { id: 'demo:' + location.search, site: 'demo' } : stores.reference(location.href);
    if (!ref) return null;
    const root = demo ? document.querySelector('[data-product]') : document;
    if (!root) return null;
    let result = readTable(root);
    if (!result.sizes.size && ['zigzag','ably'].includes(ref.site)) {
      const now = Date.now();
      if (detailCache?.id !== ref.id || detailCache.site !== ref.site ||
          (!detailCache.result?.sizes.size && now - detailCache.time > 1500)) {
        detailCache = { ...ref, time: now, result: packaging(stores.measurements(document, ref.site)) };
      }
      if (detailCache.result?.sizes.size) result = detailCache.result;
    }
    return { ...result, ...ref, demo, title: normalize(root.querySelector('[data-title], h1')?.textContent) ||
      normalize(document.querySelector('meta[property="og:title"]')?.content) || document.title,
      selected: demo ? root.querySelector('[data-size]')?.value : siteSelection(result.sizes.size ? result.sizes : fallback?.sizes ?? result.sizes) };
  }

  function siteSelection(sizes) {
    const result = new Set();
    const controls = 'select,[aria-pressed="true"],[aria-selected="true"],[role="radio"][aria-checked="true"],input[type="radio"]:checked';
    for (const element of document.querySelectorAll(controls)) {
      if (!element.getClientRects().length) continue;
      const group = element.closest('fieldset,[role="radiogroup"],[role="listbox"],[role="group"]');
      const context = [element.name, element.id, element.getAttribute('aria-label'),
        group?.getAttribute('aria-label'), group?.querySelector('legend')?.textContent].join(' ');
      if (!/사이즈|size/i.test(context)) continue;
      const value = normalize(element.selectedOptions?.[0]?.textContent ??
        element.labels?.[0]?.textContent ?? element.textContent).toUpperCase();
      if (sizes.has(value)) result.add(value);
    }
    return result.size === 1 ? [...result][0] : '';
  }

  function cards() {
    if (!supported() || getId(location.href)) return [];
    const root = document.querySelector('main') ?? document;
    const selector = 'a[href*="/products/"],a[href*="/app/goods/"],a[href*="/goods/"]';
    return [...root.querySelectorAll(selector)]
      .filter(link => stores.reference(link.href)?.site === siteName() && (link.querySelector('img') || link.textContent.trim()))
      .map(link => {
        const ref = stores.reference(link.href);
        const { id } = ref;
        let element = link;
        for (let ancestor = link.parentElement, depth = 0; ancestor && depth < 4; ancestor = ancestor.parentElement, depth++) {
          const links = [...ancestor.querySelectorAll(selector)];
          if (!links.length || links.some(other => getId(other.href) !== id)) break;
          if (links.length > 1) element = ancestor;
        }
        return { ...ref, element,
          title: normalize(link.querySelector('img')?.alt || link.getAttribute('aria-label') || link.textContent) || '선택한 상품' };
      })
      .filter(card => {
        const rect = card.element.getBoundingClientRect();
        return rect.width >= 65 && rect.height >= 70 && rect.top < innerHeight && rect.bottom > 0;
      });
  }

  function overlap(element, bounds) {
    const rect = element.getBoundingClientRect();
    const width = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left);
    const height = Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top);
    if (width <= 0 || height <= 0) return 0;
    const x = Math.max(rect.left, bounds.left) + width / 2;
    const y = Math.max(rect.top, bounds.top) + height / 2;
    if (!document.elementsFromPoint(x, y).some(hit => element.contains(hit))) return 0;
    return width * height / Math.min(rect.width * rect.height, bounds.width * bounds.height);
  }

  function cardAt(bounds) {
    const hits = cards().map(card => ({ ...card, score: overlap(card.element, bounds) }))
      .filter(card => card.score >= .25).sort((a, b) => b.score - a.score);
    return hits.length && !hits.some(card => card.id !== hits[0].id && card.score >= hits[0].score * .80)
      ? hits[0] : null;
  }

  function imageMatch(product, bounds) {
    const images = product.demo ? [...document.querySelectorAll('[data-product-image]')] :
      [...document.images].filter(image => {
        try {
          const url = new URL(image.currentSrc || image.src, location.href);
          if (product.site === 'musinsa') return url.hostname === 'image.msscdn.net' &&
            new RegExp('/(?:goods_img|prd_img)/[0-9]+/' + product.id + '/').test(url.pathname);
          if (stores.reference(image.closest('a[href]')?.href)) return false;
          const og = document.querySelector('meta[property="og:image"]')?.content;
          if (og && url.pathname === new URL(og, location.href).pathname) return true;
          if (product.site === 'ably' && url.pathname.includes('/pr:GOODS_DETAIL/')) return true;
          return product.site === 'zigzag' && image.alt.length >= 8 &&
            normalize(product.title).includes(normalize(image.alt));
        } catch { return false; }
      });
    return images.some(image => image.getBoundingClientRect().width >= 80 && overlap(image, bounds) >= .25);
  }

  const cache = new Map();
  function lookup(ref) {
    if (!ref || !/^\d{1,12}$/.test(ref.id) || !supported()) return Promise.resolve(null);
    const key = ref.site + ':' + ref.id;
    if (cache.has(key)) return cache.get(key);
    const available = ref.site === 'musinsa'
      ? `https://goods-detail.musinsa.com/api2/goods/${ref.id}/actual-size` : ref.url;
    if (!available) return Promise.resolve(null);
    const request = fetch(available, { credentials: 'omit', signal: AbortSignal.timeout(5000) })
      .then(async response => {
        if (!response.ok) throw Error('실측 조회 실패');
        if (ref.site === 'musinsa') {
          const { data } = await response.json();
          if (!Array.isArray(data?.sizes)) return null;
          return packaging(data.sizes.filter(row => Array.isArray(row.items))
            .map(row => [row.name, row.items]), data.typeName);
        }
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        return packaging(stores.measurements(page, ref.site));
      }).catch(() => {
        cache.delete(key);
        return null;
      });
    cache.set(key, request);
    if (cache.size > 50) cache.delete(cache.keys().next().value);
    return request;
  }

  function label(site) {
    return stores.sites[site]?.label ?? '';
  }

  function visibleReviews(product) {
    const ref = stores.reference(location.href);
    return ref && ref.id === product.id && ref.site === product.site
      ? globalThis.FitBuddyReviews.read(document, ref.site) : [];
  }

  globalThis.FitBuddyCatalog = { read, imageMatch, cards, cardAt, lookup, getId, supported, packaging, label, visibleReviews };
})();
