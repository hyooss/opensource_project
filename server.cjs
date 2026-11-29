const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
require('./extension/fit.js');

const files = new Map([
  ['/demo/', ['demo/index.html', 'text/html']],
  ['/demo/style.css', ['demo/style.css', 'text/css']],
  ['/demo/product.js', ['demo/product.js', 'text/javascript']],
  ['/demo/boot.js', ['demo/boot.js', 'text/javascript']],
  ...['fit.js', 'stores.js', 'reviews.js', 'catalog.js', 'body.js', 'app.js'].map(file =>
    ['/extension/' + file, ['extension/' + file, 'text/javascript']])
]);
const { fits } = globalThis.FitBuddyFit;

async function dialogue(request) {
  if (!process.env.GEMINI_API_KEY) return {};
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 4096) return {};
  }
  const { size, fit, summary } = JSON.parse(body);
  if (typeof size !== 'string' || !/^[A-Z0-9가-힣() /·-]{1,32}$/i.test(size) ||
      !Object.hasOwn(fits, fit) || typeof summary !== 'string' || summary.length > 360 ||
      !summary.includes(size + ' 사이즈')) return {};
  const matches = summary.startsWith('이거 입고 싶어!');
  const alternative = !matches && summary.split(' 사이즈가 원하는 핏에 더 가까워 보여.')[0];
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent', {
    method: 'POST', signal: AbortSignal.timeout(3600),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text:
      `다음은 계산된 옷 핏 판정의 요약이야. 선호는 ${fits[fit]}이야. 의미와 사이즈를 유지하면서 한국어 반말로 짧게 다듬어. ` +
      '타이트·여유·기장 판단을 뒤집지 말고, 대안이 있으면 그 사이즈를 그대로 말해. 새 사실이나 신체 평가를 추가하지 마. ' +
      '좋은 핏이면 “이거 입고 싶어!”로 시작해. 요약: ' + summary
    }] }], generationConfig: { maxOutputTokens: 200, thinkingConfig: { thinkingBudget: 0 } } })
  });
  if (!response.ok) return {};
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.map(part => part.text).join('').trim();
  if (!text || text.length > 320 || !text.includes(size) ||
      matches !== text.startsWith('이거 입고 싶어!') ||
      (!matches && text.includes('이거 입고 싶어')) ||
      (alternative && alternative !== summary && !text.includes(alternative))) return {};
  return { text };
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/api/dialogue') {
    let result = {};
    if (req.headers['content-type'] === 'application/json' &&
        (!req.headers.origin || /^(?:http:\/\/(?:localhost|127\.0\.0\.1):4173|chrome-extension:\/\/[a-p]{32})$/.test(req.headers.origin))) {
      try { result = await dialogue(req); } catch { /* Use the comparison template. */ }
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(result));
  }
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(302, { Location: '/demo/' });
    return res.end();
  }
  const file = files.get(url.pathname);
  if (req.method !== 'GET' || !file) {
    res.writeHead(404);
    return res.end('Not found');
  }
  try {
    const content = await fs.readFile(path.join(__dirname, file[0]));
    res.writeHead(200, { 'Content-Type': file[1] + '; charset=utf-8' });
    res.end(content);
  } catch {
    res.writeHead(500);
    res.end();
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173/demo/'));
