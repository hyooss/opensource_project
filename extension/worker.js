importScripts('stores.js');

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'fit-dialogue') return;
  fetch('http://127.0.0.1:4173/api/dialogue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message.facts),
    signal: AbortSignal.timeout(14000)
  }).then(response => response.json()).then(reply, () => reply({}));
  return true;
});

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const renderedLookups = new Map();

async function renderedMeasurements(message) {
  const url = new URL(message.url);
  const hosts = message.site === 'ably' ? ['mobile.a-bly.com', 'm.a-bly.com'] :
    message.site === 'zigzag' ? ['zigzag.kr', 'www.zigzag.kr', 'store.zigzag.kr'] : [];
  const prefix = message.site === 'ably' ? '/goods/' : '/catalog/products/';
  if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.port ||
      !/^\d{1,12}$/.test(message.id) || url.pathname.replace(/\/$/, '') !== prefix + message.id) return null;
  const key = message.site + ':' + message.id;
  if (renderedLookups.has(key)) return renderedLookups.get(key);
  const target = new URL(url.origin + prefix + message.id);
  if (message.site === 'zigzag') target.searchParams.set('tab', 'size');
  const result = (async () => {
    const tab = await chrome.tabs.create({ url: target.href, active: false });
    let metadata = null;
    try {
      for (let i = 0; i < 12; i++) {
        await wait(750);
        const data = await chrome.tabs.sendMessage(tab.id, {
          type: 'fit-read-rendered', id: message.id, site: message.site
        }).catch(() => null);
        if (data?.sizes?.length) return data;
        if (Number.isSafeInteger(data?.totalReviews)) metadata = data;
      }
      return metadata;
    } finally {
      await chrome.tabs.remove(tab.id).catch(() => {});
    }
  })();
  renderedLookups.set(key, result);
  try { return await result; } finally { renderedLookups.delete(key); }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message?.type === 'fit-render-product') {
    renderedMeasurements(message).then(reply, () => reply(null));
    return true;
  }
  if (message?.type !== 'fit-crema') return;
  const url = globalThis.FitBuddyStores.cremaUrl(message.url);
  if (!url) return;
  fetch(url, {
    credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(4500)
  }).then(async response => {
    if (!response.ok) return null;
    const html = await response.text();
    return html.length <= 400000 ? { html } : null;
  }).then(reply, () => reply(null));
  return true;
});

const zigzagReviewQuery = `
query GetReviewSearchList($input: UxReviewSearchListInput!) {
  ux_review_search_list(input: $input) {
    total_count
    has_next
    end_cursor
    component_list {
      ... on UxReviewListItem {
        review { id product_id contents reviewer { body_text } product_info { option_detail_list { name value } } }
      }
    }
  }
}
`;

async function zigzagReviewPage(id, endCursor) {
  const input = {
    product_id: id,
    order: 'SCORE_DESC',
    option_detail_list: [],
    topic_list: [],
    type_list: [],
    body_filter: {
      my_body_filter_checked: false,
      similar_body_filter_checked: false,
      option_list: [],
      has_my_body_reviews: null
    },
    cursor: { end_cursor: endCursor, limit_count: 10 }
  };
  const response = await fetch('https://api.zigzag.kr/api/2/graphql/batch/GetReviewSearchList', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(7000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify([{ operationName: 'GetReviewSearchList', query: zigzagReviewQuery, variables: { input } }])
  });
  const raw = await response.text();
  const meta = { status: response.status, bytes: new TextEncoder().encode(raw).length };
  if (!response.ok) return { meta, error: '서버가 요청을 처리하지 못했어.' };
  if (!raw.trim()) return { meta, error: '응답 본문이 비어 있어.' };
  let parsed;
  try { parsed = JSON.parse(raw); }
  catch { return { meta, error: '응답이 후기 JSON 형식이 아니야.' }; }
  const result = (Array.isArray(parsed) ? parsed[0] : parsed)?.data?.ux_review_search_list;
  if (!Array.isArray(result?.component_list)) return { meta, error: '응답에서 후기 목록을 찾지 못했어.' };
  const rows = result.component_list.map(item => item?.review)
    .filter(row => typeof row?.id === 'string' || Number.isSafeInteger(row?.id));
  return { meta, result, rows };
}

async function collectZigzagReviews(id) {
  const rows = new Map();
  const cursors = new Set();
  let cursor = null;
  let total;
  for (let page = 0; page < 10 && rows.size < 100; page++) {
    const response = await zigzagReviewPage(id, cursor).catch(() => null);
    if (!response || response.error) break;
    total = response.result.total_count;
    for (const row of response.rows) {
      if (String(row.product_id) !== id || !row.contents?.trim()) continue;
      const options = row.product_info?.option_detail_list ?? [];
      rows.set(String(row.id), { text: row.contents, body: row.reviewer?.body_text ?? '',
        option: options.filter(item => /^(사이즈|기장|size|length)$/i.test(item.name?.trim()))
          .map(item => item.value).join(' · ') });
    }
    cursor = response.result.end_cursor;
    if (!response.result.has_next || !cursor || cursors.has(cursor)) break;
    cursors.add(cursor);
  }
  return { rows: [...rows.values()].slice(0, 100), total };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'fit-zigzag-reviews') return;
  const origin = typeof sender.url === 'string' ? URL.canParse(sender.url) && new URL(sender.url) : null;
  if (!origin || origin.protocol !== 'https:' || globalThis.FitBuddyStores.siteFor(origin.hostname) !== 'zigzag' ||
      typeof message.id !== 'string' || !/^\d{1,12}$/.test(message.id)) return;
  collectZigzagReviews(message.id).then(reply, () => reply(null));
  return true;
});
