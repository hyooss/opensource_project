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
const { fits, bluntVoice } = globalThis.FitBuddyFit;

async function dialogue(request) {
  if (!process.env.GEMINI_API_KEY) return {};
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 4096) return {};
  }
  const { size, fit, summary, voice } = JSON.parse(body);
  if (typeof size !== 'string' || !/^[A-Z0-9가-힣() /·-]{1,32}$/i.test(size) ||
      !Object.hasOwn(fits, fit) || typeof summary !== 'string' || summary.length > 360 ||
      !summary.includes(size + ' 사이즈')) return {};
  if (voice !== 'blunt') return {};
  const matches = summary.startsWith('이거 입고 싶어!');
  const alternative = !matches && summary.split(' 사이즈가 원하는 핏에 더 가까워 보여.')[0];
  const models = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] :
    ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
  const payload = JSON.stringify({ contents: [{ parts: [{ text:
      `다음은 계산된 옷 핏 판정의 요약이야. 선호는 ${fits[fit]}이야. 의미와 사이즈를 유지하면서 한국어 반말로 짧게 다듬어. ${bluntVoice.prompt} 말투 예시: ${bluntVoice.example} 예시의 사이즈와 근거는 사용하지 마. ` +
      '타이트·여유·기장 판단을 뒤집지 말고, 대안이 있으면 그 사이즈를 그대로 말해. 새 사실이나 신체 평가를 추가하지 마. “~할 수 있어”라는 가능성을 “~할 거야”처럼 단정하지 말고, 부위 이름을 빠뜨리지 마. ' +
      '좋은 핏이면 “이거 입고 싶어!”로 시작해. “딱 잘라 말할게”, “괜찮아, 같이 골라보자”, “핏 체크 간다” 같은 상투적인 시작말 없이 상품 얘기부터 해. 대사 한두 문장만 출력해. 요약: ' + summary
    }] }], generationConfig: { maxOutputTokens: 200, thinkingConfig: { thinkingLevel: 'MINIMAL' } } });
  for (const model of models) {
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) + ':generateContent', {
        method: 'POST', signal: AbortSignal.timeout(6500),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: payload
      });
      if (!response.ok) {
        console.warn(`Gemini ${model}: HTTP ${response.status}`);
        continue;
      }
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought)
        .map(part => part.text).join('').trim().replace(/^["“]|["”]$/g, '');
      if (!text || /딱 잘라 말할게|괜찮아, 같이 골라보자|핏 체크 간다/.test(text) || text.length > 320 || !text.includes(size) ||
          matches !== text.startsWith('이거 입고 싶어!') ||
          (!matches && text.includes('이거 입고 싶어')) ||
          (alternative && alternative !== summary && !text.includes(alternative))) continue;
      return { text };
    } catch (error) { console.warn(`Gemini ${model}: ${error.name}`); }
  }
  return {};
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
