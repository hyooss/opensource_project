const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
require('./extension/fit.js');

const files = new Map([
  ['/demo/', ['demo/index.html', 'text/html']],
  ['/demo/style.css', ['demo/style.css', 'text/css']],
  ['/demo/product.js', ['demo/product.js', 'text/javascript']],
  ['/demo/boot.js', ['demo/boot.js', 'text/javascript']],
  ...['fit.js', 'catalog.js', 'body.js', 'app.js'].map(file =>
    ['/extension/' + file, ['extension/' + file, 'text/javascript']])
]);
const { evaluate, fits } = globalThis.FitBuddyFit;

async function dialogue(request) {
  if (!process.env.GEMINI_API_KEY) return {};
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 4096) return {};
  }
  const { size, fit, shoulder, reference } = JSON.parse(body);
  const validMeasure = value => Number.isFinite(value) && value >= 20 && value <= 100;
  if (typeof size !== 'string' || !/^[A-Z0-9가-힣() /-]{1,14}$/.test(size) ||
      !Object.hasOwn(fits, fit) || !validMeasure(shoulder) || !validMeasure(reference)) return {};
  const { delta, matches } = evaluate(reference, shoulder, fit);
  const movement = delta > 0 ? '넓' : delta < 0 ? '좁' : '같';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent', {
    method: 'POST', signal: AbortSignal.timeout(3600),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text:
      `쇼핑 친구 캐릭터로 한국어 반말 1~2문장을 작성해. 사이즈 ${size}, 기준 셔츠 대비 어깨 ${Math.abs(delta)}cm, 비교 ${movement}, 선호 ${fits[fit]}, 조건 ${matches ? '충족' : '미충족'}. ` +
      '사이즈, 차이(cm), 비교 방향을 그대로 포함해. 차이가 0이면 0cm라고 쓰고 같다고 표현해. 다른 수치와 신체 평가는 금지. 조건 충족이면 “이거 입고 싶어!”로 시작하고 아니면 이 표현을 쓰지 마.'
    }] }], generationConfig: { maxOutputTokens: 200, thinkingConfig: { thinkingBudget: 0 } } })
  });
  if (!response.ok) return {};
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.map(part => part.text).join('').trim();
  if (!text || text.length > 180 || !text.includes(size) || !text.includes(movement) ||
      !text.includes(Math.abs(delta) + 'cm') || matches !== text.startsWith('이거 입고 싶어!') ||
      (!matches && text.includes('이거 입고 싶어'))) return {};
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
