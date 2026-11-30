(() => {
  const signals = [
    ['기장이 길다는 의견', /(?:기장|총장|길이|소매).{0,20}(?:길어|길고|길었|깁니다|길다)/],
    ['기장이 짧다는 의견', /(?:기장|총장|길이|소매).{0,20}(?:짧아|짧고|짧았|짧다)/],
    ['허리가 편하다는 의견', /(?:허리|밴딩).{0,20}(?:편하|편해|편했|잘 맞)/],
    ['허리가 타이트하다는 의견', /허리.{0,20}(?:작아|좁아|타이트|끼어|꽉)/],
    ['허벅지 쪽이 넉넉하다는 의견', /허벅지.{0,20}(?:여유|넉넉|널널)/],
    ['정사이즈라는 의견', /정s?사이즈/],
    ['소재가 부드럽다는 의견', /(?:소재|원단|기모|촉감).{0,20}(?:부드럽|부드러)/],
    ['따뜻하다는 의견', /따뜻|포근/],
    ['구김이 생긴다는 의견', /구김.{0,12}(?:많|생|잘 가)/]
  ];

  function record(text, option = '', body = '') {
    const value = text.trim().slice(0, 1200);
    if (!value) return null;
    const height = body.match(/\b(1\d\d|2[0-2]\d)\s*cm/i)?.[1];
    const weight = body.match(/\b(\d{2,3}(?:\.\d+)?)\s*kg/i)?.[1];
    return { text: value, option: option.trim(), height: Number(height), weight: Number(weight) };
  }

  function read(document, site) {
    if (site === 'musinsa') {
      const nodes = [...document.querySelectorAll('[data-button-id="review_content"]')].slice(0, 30);
      const unique = new Map();
      for (const node of nodes) {
        const parent = node.closest('[class*="review-list-item__Container"]');
        if (!parent) continue;
        const lines = (parent.innerText || '').split('\n').map(line => line.trim());
        const after = key => lines.includes(key) ? lines[lines.indexOf(key) + 1] ?? '' : '';
        const item = record((node.innerText || '') + '\n' + after('만족도'), after('구매옵션'), after('체형정보'));
        if (item) unique.set(item.option + item.text, item);
      }
      return [...unique.values()];
    }
    if (site === 'ably') {
      const lines = (document.body?.innerText || '').split('\n').map(line => line.trim());
      const start = lines.findIndex(line => /^리뷰\s+\d/.test(line));
      if (start < 0) return [];
      const end = lines.findIndex((line, i) => i > start && /^(함께 코디한 상품|상품정보)$/.test(line));
      if (end < 0) return [];
      const chunks = lines.slice(start + 1, end).join('\n').split(/(?:^|\n)(?:만족해요|아쉬워요)\n/).slice(1);
      return chunks.map(chunk => {
        const content = chunk.replace(/^(?:BEST\n)?/, '').replace(/\n전체보기[\s\S]*$/, '');
        const option = content.match(/(?:^|\n)(?:구매\s*(?:옵션|사이즈)|선택\s*옵션)\s*[:：]?\s*([^\n]+)/)?.[1];
        const body = content.match(/(?:^|\n)체형\s*정보\s*[:：]?\s*([^\n]+)/)?.[1];
        return record(content, option, body);
      }).filter(Boolean).slice(0, 100);
    }
    return [];
  }

  const requests = new Map();
  const metadata = new Map();
  const origin = 'https://goods.musinsa.com/api2/review/v1/';
  async function endpoint(path, params) {
    const response = await fetch(origin + path + '?' + new URLSearchParams(params), {
      credentials: 'omit', signal: AbortSignal.timeout(4500)
    });
    return response.ok ? (await response.json()).data : null;
  }
  function reviewCount(value) {
    const digits = String(value ?? '').trim().replace(/,/g, '');
    const count = Number(digits);
    return /^\d+$/.test(digits) && Number.isSafeInteger(count) ? count : undefined;
  }
  function sourceTotal(doc, site) {
    if (site === 'ably') {
      const title = doc.querySelector('[data-testid="goods-detail-review-count"]')?.textContent ??
        (doc.body?.innerText ?? '').split('\n').find(line => /^리뷰\s+[\d,]+$/.test(line.trim()));
      return reviewCount(title?.match(/^\s*(?:리뷰\s*)?([\d,]+)\s*$/)?.[1]);
    }
    if (site === 'zigzag') {
      try {
        const queries = JSON.parse(doc.querySelector('#__NEXT_DATA__').textContent).props.pageProps.dehydratedState.queries;
        const tabs = queries.find(item => item.queryKey?.[0] === 'getPdpBaseInfo')?.state.data.tab_list;
        const tab = tabs?.map(item => item.tab ?? item).find(item => item.type === 'REVIEW');
        const count = reviewCount(tab?.sub_title?.text);
        if (count !== undefined) return count;
      } catch { /* Try a count rendered in the page instead. */ }
      const line = (doc.body?.innerText ?? '').split('\n').find(text => /^리뷰\s*[\d,]+$/.test(text.trim()));
      return reviewCount(line?.replace(/^\s*리뷰\s*/, ''));
    }
    return undefined;
  }

  function fetchMusinsa(product, size = '') {
    if (product.site !== 'musinsa' || !/^\d{1,10}$/.test(product.id)) return Promise.resolve([]);
    const key = product.id + ':' + size;
    if (requests.has(key)) return requests.get(key);
    const common = { goodsNo: product.id, selectedSimilarNo: product.id,
      myFilter: 'false', hasPhoto: 'false', isExperience: 'false' };
    if (!metadata.has(product.id)) {
      metadata.set(product.id, Promise.allSettled([
        endpoint('product/detail/filter', common), endpoint('view/list/count', common),
        endpoint('ai-summary/' + product.id, {})
      ]));
      if (metadata.size > 25) metadata.delete(metadata.keys().next().value);
    }
    const request = (async () => {
      const [filter, total, ai] = await metadata.get(product.id);
      const options = filter.value?.filterOption;
      const match = /사이즈|size/i.test(options?.firstName ?? '') && options.firstOptions?.find(item =>
        typeof item.name === 'string' && item.name.trim().toUpperCase() === size.toUpperCase());
      const pageSize = 20;
      const query = { ...common, pageSize: String(pageSize), sort: 'up_cnt_desc' };
      if (match) query.option1List = match.name;
      const first = await endpoint('view/list', { ...query, page: '0' }).catch(() => null);
      const count = reviewCount(first?.total);
      const pageCount = first?.list?.length === pageSize ? Math.min(5, Math.ceil((count ?? 100) / pageSize)) : 1;
      const later = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) =>
        endpoint('view/list', { ...query, page: String(i + 1) }).catch(() => null)));
      const unique = new Map();
      for (const entry of [first, ...later].flatMap(data => Array.isArray(data?.list) ? data.list : [])) {
        const key = entry.no ?? JSON.stringify([entry.goodsOption, entry.content]);
        if (!unique.has(key)) unique.set(key, entry);
      }
      const entries = [...unique.values()].slice(0, 100);
      const rows = entries.map(row => {
        const content = typeof row.content === 'string' ? row.content : '';
        const option = typeof row.goodsOption === 'string' ? row.goodsOption : '';
        const person = row.userProfileInfo;
        const publicBody = person?.userHeight && person?.userWeight
          ? `${person.userHeight}cm ${person.userWeight}kg` : '';
        return record(content, option, publicBody);
      }).filter(Boolean);
      rows.total = reviewCount(total.value) ?? (!match ? count : undefined);
      if (match && entries.every(item => sizeMatches(item.goodsOption, size))) rows.sizeTotal = count;
      const summary = ai.value?.sentimentSummary;
      if (summary?.positive || summary?.negative) rows.ai = {
        positive: typeof summary.positive === 'string' ? summary.positive : '',
        negative: typeof summary.negative === 'string' ? summary.negative : ''
      };
      return rows;
    })().catch(() => []);
    requests.set(key, request);
    if (requests.size > 30) requests.delete(requests.keys().next().value);
    return request;
  }

  function sizeMatches(option, size) {
    if (typeof option !== 'string' || !option || !size) return false;
    const [base, ...variants] = size.toUpperCase().split(' · ');
    const tokens = option.toUpperCase().split(/[^A-Z0-9가-힣]+/);
    return (option.toUpperCase() === base || tokens.includes(base)) && variants.every(variant => tokens.includes(variant));
  }

  const tight = /타이트|조이|조여|끼(?:어|고|는)|당기|당겨|당겼|꽉|작아|좁/;
  const roomy = /넉넉|여유|널널|남아/;
  const comfortable = /편하|편해|편했|잘 맞|딱 맞/;
  const longer = /길어|길고|길었|깁니다|길다|길긴|끌려|수선/;
  const shorter = /짧아|짧고|짧았|짧다|짧긴/;
  const fitSignals = [
    ['허리', /허리|밴딩/, [['편하다', comfortable], ['타이트하다', tight], ['넉넉하다', roomy]]],
    ['허벅지', /허벅지/, [['편하다', comfortable], ['타이트하다', tight], ['넉넉하다', roomy]]],
    ['엉덩이', /엉덩이|골반|힙/, [['편하다', comfortable], ['타이트하다', tight], ['넉넉하다', roomy]]],
    ['어깨', /어깨/, [['타이트하다', tight], ['넉넉하다', roomy]]],
    ['가슴', /가슴/, [['타이트하다', tight], ['넉넉하다', roomy]]],
    ['기장', /기장|총장/, [['길다', longer], ['짧다', shorter], ['잘 맞다', comfortable]]],
    ['소매', /소매/, [['길다', longer], ['짧다', shorter], ['잘 맞다', comfortable]]]
  ];

  function summarize(rows, prioritizeFit = true) {
    if (!rows.length) return '확인할 수 있는 후기가 없어.';
    const parts = rows.map(row => row.text.split(/[.!?\n]|(?:지만|는데|으나|반면|한데)/));
    const fit = fitSignals.map(([part, named, judgments]) => {
      const results = judgments.map(([label, judgment]) => [label, parts.filter(review => review.some(clause => {
        const match = clause.match(named);
        if (!match) return false;
        const next = clause.slice(match.index + match[0].length)
          .split(/허리|밴딩|허벅지|엉덩이|골반|힙|어깨|가슴|기장|총장|소매/)[0];
        return judgment.test(next.slice(0, 30));
      })).length]).filter(([, count]) => count).sort((a,b) => b[1] - a[1]);
      return { part, results, score: results.reduce((sum, result) => sum + result[1], 0) };
    }).filter(item => item.score).sort((a,b) => b.score - a.score);
    const material = signals.slice(5).map(([label, pattern]) => [label, rows.filter(row => pattern.test(row.text)).length])
      .filter(([, count]) => count).sort((a,b) => b[1] - a[1]).slice(0, 2);
    const opinions = values => values.map(([label,count]) => `‘${label}’ ${count}건`).join(', ');
    const notes = fit.slice(0, 3).map(item => item.part + ' 관련 후기는 ' + opinions(item.results) +
      (item.results.length > 1 ? '으로 의견이 나뉘었어.' : '이야.'));
    if (material.length) notes.push(opinions(material) + '이 있었어.');
    if (!fit.length && prioritizeFit) notes.push('이 표본에서는 부위별 착용감을 판단하기 어려워.');
    return notes.join(' ') || '핏이나 소재에서 뚜렷한 의견을 확인하기 어려워.';
  }

  function overview(rows, size, profile, overall = rows) {
    const matching = rows.filter(row => sizeMatches(row.option, size)).slice(0, 100);
    const comparable = Number.isFinite(profile.height) && Number.isFinite(profile.weight);
    const similar = comparable ? matching.filter(row => Number.isFinite(row.height) && Number.isFinite(row.weight) &&
      Math.abs(row.height - profile.height) <= 5 && Math.abs(row.weight - profile.weight) <= 5) : [];
    const general = matching.length ? matching : overall;
    const preview = overall.preview && overall.length && !matching.length
      ? `공개 미리보기 후기 ${overall.length}건에서 ${size.includes(' · ') ? '구매 사이즈·기장' : '구매 사이즈'}을 확인하지 못했어.` : '';
    const missing = preview || (!rows.length ? '공개 후기 본문을 불러오지 못했어.' :
      rows.some(row => row.option) ? '읽은 후기에서 선택한 구매 옵션을 찾지 못했어.' :
        '읽은 후기에서 구매 옵션을 확인하지 못했어.');
    return {
      similar: similar.length ? `${size} · ${similar.length}건. ${summarize(similar)}` :
        !size ? '사이즈를 고르면 해당 구매 후기를 비교해.' :
        !comparable ? '키와 몸무게를 저장하면 비교할 수 있어.' :
        !matching.length ? missing :
        `${size} 구매 후기에서 비슷한 키·몸무게를 확인한 사례가 없어.`,
      counts: [
        Number.isSafeInteger(overall.total ?? rows.total) ? `상품 전체 후기 ${(overall.total ?? rows.total).toLocaleString('ko-KR')}건` : '',
        Number.isSafeInteger(rows.sizeTotal) ? `${size} 구매 후기 전체 ${rows.sizeTotal.toLocaleString('ko-KR')}건` : ''
      ].filter(Boolean).join(' · '),
      ai: overall.ai ?? rows.ai,
      overall: overall.length ? `${overall.preview ? '공개 미리보기 후기' : '분석 표본'} ${overall.length}건. ${summarize(overall, false)}` : '현재 화면에서 공개 후기 본문을 불러오지 못했어.',
      selected: size ? matching.length ? `분석 표본 ${matching.length}건. ${summarize(matching)}` :
        missing : '사이즈를 고르면 해당 후기를 비교해.',
      general: general.length ? `${matching.length ? size + ' 구매 후기' : '상품 전체'} · 분석 표본 ${general.length}건. ` +
        summarize(general) :
        '현재 화면에서 읽을 수 있는 후기가 없어.'
    };
  }

  globalThis.FitBuddyReviews = { read, record, overview, sizeMatches, fetchMusinsa, sourceTotal };
})();
