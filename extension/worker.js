chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'fit-dialogue') return;
  fetch('http://127.0.0.1:4173/api/dialogue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message.facts),
    signal: AbortSignal.timeout(4500)
  }).then(response => response.json()).then(reply, () => reply({}));
  return true;
});

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let renderedLookup = null;

async function renderedMeasurements(message) {
  const url = new URL(message.url);
  const hosts = message.site === 'ably' ? ['mobile.a-bly.com', 'm.a-bly.com'] :
    message.site === 'zigzag' ? ['zigzag.kr', 'www.zigzag.kr', 'store.zigzag.kr'] : [];
  const prefix = message.site === 'ably' ? '/goods/' : '/catalog/products/';
  if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.port ||
      !/^\d{1,12}$/.test(message.id) || url.pathname.replace(/\/$/, '') !== prefix + message.id) return null;
  const key = message.site + ':' + message.id;
  if (renderedLookup) return renderedLookup.key === key ? renderedLookup.result : null;
  const result = (async () => {
    const tab = await chrome.tabs.create({ url: url.origin + prefix + message.id, active: false });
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
  renderedLookup = { key, result };
  try { return await result; } finally { renderedLookup = null; }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message?.type === 'fit-render-product') {
    renderedMeasurements(message).then(reply, () => reply(null));
    return true;
  }
  if (message?.type !== 'fit-crema') return;
  let url;
  try { url = new URL(message.url); } catch { return; }
  if (url.origin !== 'https://fit1.cre.ma' ||
      !/^\/[A-Za-z0-9.-]+\/fit\/products\/\d+\/combined_fit_product\/?$/.test(url.pathname)) return;
  fetch(url.origin + url.pathname, {
    credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(4500)
  }).then(async response => {
    if (!response.ok) return null;
    const html = await response.text();
    return html.length <= 400000 ? { html } : null;
  }).then(reply, () => reply(null));
  return true;
});
