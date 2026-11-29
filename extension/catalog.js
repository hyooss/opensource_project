(() => {
  const sizePattern = /^(?:[2-6]?XS|S|M|L|[2-6]?XL|X{2,5}L|FREE|F|ONE(?: SIZE)?|\d{1,3}(?:\(\d+\))?|[SML]\/\d{2,3}|[가-힣]{1,3})$/i;
  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const isShoulder = value => /^(?:\d+)?(?:어깨(?:너비|넓이|단면|길이)?|shoulder(?:width)?)(?:\(?cm\)?)?$/i.test(value.replace(/[\s·]/g, ''));
  const isSize = value => sizePattern.test(value) && !/^(?:사이즈|실측|어깨|총장|가슴|소매|단면|길이|너비)$/.test(value);

  function centimeters(value) {
    if (!/^\d{1,3}(?:\.\d+)?\s*(?:cm)?$/i.test(value)) return null;
    const number = Number.parseFloat(value);
    return number >= 20 && number <= 100 ? number : null;
  }

  function parseRows(rows) {
    const sizes = new Map();
    for (const [index, row] of rows.entries()) {
      const shoulder = row.findIndex(isShoulder);
      if (shoulder < 0) continue;
      const sizeColumn = row.findIndex(value => /^(?:사이즈|size|옵션)$/i.test(value));
      const column = sizeColumn < 0 ? 0 : sizeColumn;
      for (const measured of rows.slice(index + 1)) {
        const size = measured[column];
        const cm = centimeters(measured[shoulder] ?? '');
        if (size && isSize(size) && cm !== null) sizes.set(size.toUpperCase(), cm);
      }
      if (shoulder === 0) {
        const header = rows[index - 1] ?? [];
        row.slice(1).forEach((value, offset) => {
          const size = header[offset + 1];
          const cm = centimeters(value);
          if (size && isSize(size) && cm !== null) sizes.set(size.toUpperCase(), cm);
        });
      }
    }
    return sizes;
  }

  function readMusinsaTable(table) {
    // Musinsa pins size labels in a separate list beside the scrollable table.
    const labels = table.parentElement?.previousElementSibling;
    if (labels?.tagName !== 'UL' || !table.tHead || !table.tBodies.length) return new Map();
    const sizes = [...labels.children].map(label => normalize(label.textContent));
    if (sizes[0]?.toLowerCase() !== 'cm' || sizes[1] !== '내 사이즈') return new Map();
    const shoulder = [...table.tHead.rows[0].cells].findIndex(cell => isShoulder(normalize(cell.textContent)));
    if (shoulder < 0) return new Map();
    const rows = [...table.tBodies].flatMap(body => [...body.rows]);
    if (rows.length !== sizes.length - 1 || rows[0].cells.length === 0) return new Map();
    const measurements = new Map();
    for (const [index, row] of rows.slice(1).entries()) {
      const size = sizes[index + 2];
      const cm = centimeters(normalize(row.cells[shoulder]?.textContent));
      if (isSize(size) && cm !== null) measurements.set(size.toUpperCase(), cm);
    }
    return measurements;
  }

  function read() {
    const demo = document.body?.hasAttribute('data-fit-demo') &&
      (location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname));
    const live = ['www.musinsa.com', 'musinsa.com'].includes(location.hostname) &&
      /^\/(?:app\/goods|products)\/\d+\/?$/.test(location.pathname);
    if (!demo && !live) return null;
    const root = demo ? document.querySelector('[data-product]') : document;
    const tables = [...root.querySelectorAll('table, [role="table"], [role="grid"]')];
    let sizes = new Map();
    for (const table of tables) {
      const rows = [...table.querySelectorAll('tr, [role="row"]')].map(row =>
        [...row.querySelectorAll('th, td, [role="cell"], [role="columnheader"], [role="rowheader"]')]
          .map(cell => normalize(cell.textContent))
      );
      const split = live && table.tagName === 'TABLE' ? readMusinsaTable(table) : new Map();
      const parsed = split.size ? split : parseRows(rows);
      if (parsed.size > sizes.size) sizes = parsed;
    }
    const selection = demo ? root.querySelector('[data-size]')?.value : siteSelection(sizes);
    const imageUrl = document.querySelector('meta[property="og:image"]')?.content;
    const title = normalize(root.querySelector('[data-title], h1')?.textContent) ||
      normalize(document.querySelector('meta[property="og:title"]')?.content) || document.title;
    return { demo, title, sizes, imageUrl, selected: normalize(selection).toUpperCase() };
  }

  function siteSelection(sizes) {
    const candidates = new Set();
    for (const element of document.querySelectorAll(
      'select, [aria-pressed="true"], [aria-selected="true"], [role="radio"][aria-checked="true"], input[type="radio"]:checked'
    )) {
      if (!element.getClientRects().length) continue;
      const context = [element.name, element.id, element.getAttribute('aria-label'),
        element.closest('fieldset')?.querySelector('legend')?.textContent,
        element.closest('[role="radiogroup"],[role="listbox"],[role="group"]')?.getAttribute('aria-label')]
        .filter(Boolean).join(' ');
      if (!/사이즈|\bsize\b/i.test(context)) continue;
      const label = element.selectedOptions?.[0]?.textContent ??
        element.labels?.[0]?.textContent ?? element.textContent;
      const value = normalize(label).toUpperCase();
      if (sizes.has(value)) candidates.add(value);
    }
    return candidates.size === 1 ? [...candidates][0] : '';
  }

  function imageMatch(product, bounds) {
    const id = location.pathname.match(/\d+\/?$/)?.[0].replace('/', '');
    const candidates = product.demo ? [...document.querySelectorAll('[data-product-image]')] :
      [...document.images].filter(image => {
        try {
          const url = new URL(image.currentSrc || image.src, location.href);
          return url.hostname === 'image.msscdn.net' &&
            new RegExp('/(?:goods_img|prd_img)/[0-9]+/' + id + '/').test(url.pathname);
        } catch { return false; }
      });
    return candidates.some(image => {
      const rect = image.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) return false;
      const width = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left);
      const height = Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top);
      if (width <= 0 || height <= 0 ||
          width * height < Math.min(rect.width * rect.height, bounds.width * bounds.height) * 0.25) return false;
      const x = Math.max(rect.left, bounds.left) + width / 2;
      const y = Math.max(rect.top, bounds.top) + height / 2;
      return document.elementsFromPoint(x, y).includes(image);
    });
  }

  globalThis.FitBuddyCatalog = { parseRows, read, imageMatch };
})();
