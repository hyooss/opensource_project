(() => {
  const sites = {
    musinsa: { label: '무신사', hosts: ['www.musinsa.com', 'musinsa.com'], path: /^\/(?:app\/goods|products)\/(\d{1,10})\/?$/ },
    zigzag: { label: '지그재그', hosts: ['zigzag.kr', 'www.zigzag.kr', 'store.zigzag.kr'], path: /^\/(?:app\/)?catalog\/products\/(\d{1,12})\/?$/ },
    ably: { label: '에이블리', hosts: ['a-bly.com', 'www.a-bly.com', 'mobile.a-bly.com', 'm.a-bly.com'], path: /^\/goods\/(\d{1,12})\/?$/ }
  };

  const siteFor = host => Object.keys(sites).find(key => sites[key].hosts.includes(host)) ?? '';
  function reference(href, base = location.href) {
    try {
      const url = new URL(href, base);
      const site = siteFor(url.hostname);
      const id = site && url.protocol === 'https:' && url.pathname.match(sites[site].path)?.[1];
      return id ? { id, site, url: (site === 'ably' ? 'https://mobile.a-bly.com' : url.origin) + (site === 'zigzag' ? '/catalog/products/' + id : url.pathname) } : null;
    } catch { return null; }
  }

  function cremaUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.port || url.username || url.password ||
          !/^fit\d+\.cre\.ma$/.test(url.hostname) ||
          !/^\/[A-Za-z0-9.-]+\/fit\/products\/\d+\/combined_fit_product\/?$/.test(url.pathname)) return '';
      return url.origin + url.pathname;
    } catch { return ''; }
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

  function inlineRows(text) {
    const rows = new Map();
    let fabric = '', size = '';
    const sizePattern = /^(FREE|ONE SIZE|XS|S|M|L|XL|[2-6]XL|F|\d{2,3})(?:\s*[:：]\s*|$)/i;
    const fieldPattern = /^(어깨(?:너비)?|가슴(?:단면|둘레)?|허리(?:단면|둘레)?|(?:힙|엉덩이)(?:단면|둘레)?|허벅지(?:단면|둘레)?|밑위(?:길이)?|밑단(?:단면)?|소매(?:길이)?|인심|총장|총길이)\s*(\d{1,3}(?:\.\d+)?)\s*(?:cm)?$/i;
    for (const raw of text.split(/[\r\n]+/)) {
      let line = raw.trim();
      if (!line) continue;
      if (/^MODEL SIZE/i.test(line)) { size = ''; fabric = ''; continue; }
      if (/^(?:봄\s*\/\s*가을|기모\s*\/\s*융기모|기모|융기모|여름|사계절)$/.test(line)) {
        fabric = line.replace(/\s+/g,''); size = ''; continue;
      }
      const found = line.match(sizePattern);
      if (found) {
        size = found[1].toUpperCase();
        line = line.slice(found[0].length).trim();
      }
      if (!size || !line || line.length > 260 || !line.includes('/')) continue;
      const fields = [];
      const lengths = new Map();
      for (const part of line.split('/').map(value => value.trim())) {
        if (/^(총장|총길이)\s*\(/.test(part)) {
          for (const match of part.matchAll(/\((숏|기본|롱)\)\s*(\d{1,3}(?:\.\d+)?)/g)) {
            lengths.set(match[1], Number(match[2]));
          }
          continue;
        }
        const match = part.match(fieldPattern);
        if (match) fields.push({ name: match[1], value: Number(match[2]) });
      }
      if (fields.length < 3 || !/허리|가슴|어깨/.test(line)) continue;
      const label = [size, fabric].filter(Boolean).join(' · ');
      if (lengths.size) {
        for (const [variant, value] of lengths) rows.set(label + ' · ' + variant, [...fields, { name: '총장', value }]);
      } else rows.set(label, fields);
      size = '';
    }
    return [...rows];
  }

  function measurements(document, site) {
    const text = site === 'zigzag' ? htmlLines(description(document)) : '';
    const visible = document.body?.innerText ?? '';
    const source = text || visible;
    const standard = sellerRows(source);
    return standard.length ? standard : inlineRows(source);
  }

  globalThis.FitBuddyStores = { sites, siteFor, reference, measurements, sellerRows, inlineRows, cremaUrl };
})();
