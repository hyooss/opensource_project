(() => {
  const sites = {
    musinsa: { label: '무신사', hosts: ['www.musinsa.com', 'musinsa.com'], path: /^\/(?:app\/goods|products)\/(\d{1,10})\/?$/ },
    zigzag: { label: '지그재그', hosts: ['zigzag.kr', 'www.zigzag.kr', 'store.zigzag.kr'], path: /^\/catalog\/products\/(\d{1,12})\/?$/ },
    ably: { label: '에이블리', hosts: ['a-bly.com', 'www.a-bly.com', 'mobile.a-bly.com', 'm.a-bly.com'], path: /^\/goods\/(\d{1,12})\/?$/ }
  };

  const siteFor = host => Object.keys(sites).find(key => sites[key].hosts.includes(host)) ?? '';
  function reference(href, base = location.href) {
    try {
      const url = new URL(href, base);
      const site = siteFor(url.hostname);
      const id = site && url.protocol === 'https:' && url.pathname.match(sites[site].path)?.[1];
      return id ? { id, site, url: url.origin + url.pathname } : null;
    } catch { return null; }
  }

  function description(document) {
    const next = document.querySelector('#__NEXT_DATA__')?.textContent;
    if (!next) return '';
    try {
      const queries = JSON.parse(next).props.pageProps.dehydratedState.queries;
      return queries.find(query => query.queryKey?.[0] === 'getPdpBaseInfo')?.state.data.product.description ?? '';
    } catch { return ''; }
  }

  function htmlLines(html) {
    if (!html) return '';
    const document = new DOMParser().parseFromString(html.replace(/<\/?(?:br|p|div|tr|li|section|h[1-6])\b[^>]*>/gi, '\n')
      .replace(/<\/(?:td|th)\s*>/gi, ' / '), 'text/html');
    document.querySelectorAll('style,script,head').forEach(node => node.remove());
    return document.body.textContent;
  }

  // A row is accepted only if it has a recognizable size and enough exact cm figures.
  function sellerRows(text) {
    const rows = new Map();
    let headings = [];
    let variants = [];
    const known = /어깨|가슴|총장|총길이|기장|허리|엉덩이|힙|허벅지|밑위|밑단|소매|인심/;
    const size = /^(?:사이즈\s*)?\(?(FREE|ONE SIZE|XS|S|M|L|XL|[2-6]XL|[2-6]XS|F|\d{2,3})(?:\)(?=\d)|\)?(?:\s*[:：-]\s*|\s+|\s*\/\s*))/i;
    for (const raw of text.split(/[\r\n]+/)) {
      const line = raw.replace(/^[\s/|]+|[\s/|]+$/g, '');
      if (!line || line.length > 400) continue;
      const tokens = line.split(/\s*[|/]\s*/).filter(Boolean);
      const names = tokens.filter(token => known.test(token) && !/\d/.test(token));
      if (names.length >= 3 && names.length >= tokens.length - 1) {
        headings = names;
        variants = line.includes('숏-기본-롱') ? ['숏','기본','롱'] : [];
        continue;
      }
      const match = line.match(size);
      if (!match) continue;
      const label = match[1].toUpperCase();
      const cells = line.slice(match[0].length).split(/\s*[|/]\s*/);
      if (headings.length < 3 || cells.length !== headings.length) continue;
      const variantIndex = variants.length ? headings.findIndex(heading => /총길이|총장|기장/.test(heading)) : -1;
      const lengths = cells[variantIndex]?.split(/\s*-\s*/);
      function items(variant) {
        return cells.map((cell, i) => {
          const raw = variant !== undefined && i === variantIndex ? lengths[variant] : cell;
          if (!/^\d{1,3}(?:\.\d+)?(?:\s*cm)?$/i.test(raw.trim())) return null;
          return { name: headings[i].replace(/\([^)]*\)/g, '').trim(), value: Number.parseFloat(raw) };
        }).filter(Boolean);
      }
      if (variantIndex >= 0 && lengths?.length === variants.length) {
        for (const [index, variant] of variants.entries()) rows.set(`${label} · ${variant}`, items(index));
      } else rows.set(label, items());
    }
    return [...rows];
  }

  function measurements(document, site) {
    const text = site === 'zigzag' ? htmlLines(description(document)) : '';
    const visible = document.body?.innerText ?? '';
    return sellerRows(text || visible);
  }

  globalThis.FitBuddyStores = { sites, siteFor, reference, measurements, sellerRows };
})();
