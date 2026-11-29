const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');
const file = process.env.FIT_DEMO_FILE;
const base = process.env.FIT_DEMO_URL || (file ? pathToFileURL(file).href : 'http://127.0.0.1:4173/demo/');
const mode = file || process.argv.includes('--standalone') ? '' : '&mode=extension';

async function run() {
  const port = process.env.FIT_CDP_PORT || 9294;
  const tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json());
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const response = JSON.parse(data);
    const handler = pending.get(response.id);
    if (!handler) return;
    pending.delete(response.id);
    if (response.error) handler.reject(response.error);
    else handler.resolve(response.result);
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.result.description);
    return result.result.value;
  };
  const shadow = selector => `document.querySelector('fit-buddy')?.shadowRoot.querySelector(${JSON.stringify(selector)})`;
  async function until(check) {
    for (let attempt = 0; attempt < 60; attempt++) {
      try { if (await check()) return; } catch (error) { if (!/context/i.test(String(error))) throw error; }
      await delay(100);
    }
    throw Error('기대했던 화면 상태에 도달하지 못함');
  }
  async function open(item) {
    await call('Page.navigate', { url: base + '?item=' + item + mode });
    await until(() => evaluate(`location.search.includes('item=${item}') && ${shadow('.widget')}?.hidden === false`));
  }
  async function drag(x, y, endX, endY) {
    for (const [type, xx, yy, buttons] of [
      ['mousePressed', x, y, 1], ['mouseMoved', endX, endY, 1], ['mouseReleased', endX, endY, 0]
    ]) {
      await call('Input.dispatchMouseEvent', { type, x: xx, y: yy, button: 'left', buttons, clickCount: 1 });
    }
  }
  const message = () => evaluate(`${shadow('.message')}.textContent`);
  try {
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
    await open('slim');
    if (!mode) {
      await evaluate("localStorage.removeItem('fit-buddy-profile')");
      await call('Page.reload');
      await until(() => evaluate(`${shadow('form')}?.elements.height.value === ''`));
    }
    await evaluate(`${shadow('.settings')}.click()`);
    const canvas = shadow('.body-choice canvas');
    await until(() => evaluate(`${canvas}.getContext('2d').getImageData(0,0,140,160).data.some((v,i)=>i%4===3&&v>0)`));
    const initial = await evaluate(`${canvas}.toDataURL()`);
    await evaluate(`(() => {
      const form = ${shadow('form')};
      form.elements.height.value = '181';
      form.elements.weight.value = '83';
      form.elements.weight.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await until(async () => (await evaluate(`${canvas}.toDataURL()`)) !== initial);
    const adjusted = await evaluate(`${canvas}.toDataURL()`);
    await evaluate(`${shadow('.rotate')}.click()`);
    await until(async () => (await evaluate(`${canvas}.toDataURL()`)) !== adjusted);
    await evaluate(`(() => {
      const form = ${shadow('form')};
      form.elements.body.value = 'shoulder';
      form.elements.reference.value = '47';
      form.elements.fit.value = 'relaxed';
      form.elements.style.value = 'wavy';
      form.elements.glasses.checked = true;
      form.requestSubmit();
    })()`);
    assert.equal(await message(), '');
    const [x, y] = await evaluate(`(() => {
      const r = document.querySelector('[data-product-image]').getBoundingClientRect();
      return [r.left + 90, r.top + 90];
    })()`);
    const pick = () => evaluate(`${shadow('.pick')}.click()`);
    await pick();
    await drag(x, y, x + 160, y + 170);
    assert.match(await message(), /어깨.*타이트/);
    await pick();
    await drag(2, 720, 70, 780);
    assert.match(await message(), /상품 사진 한 장을 네모로/);
    await open('roomy');
    await until(async () => /이거 입고 싶어!.*어깨는 조건에 맞아/.test(await message()));
    assert.equal(await evaluate(`${shadow('.floating-avatar')}.dataset.hair`), 'wavy');
    assert.equal(await evaluate(`${shadow('.floating-avatar')}.hasAttribute('data-glasses')`), true);
    assert.deepEqual(await evaluate(`(() => { const form = ${shadow('form')};
      return [form.elements.height.valueAsNumber, form.elements.weight.valueAsNumber, form.elements.body.value];
    })()`), [181, 83, 'shoulder']);
    await evaluate(`document.querySelector('[data-size]').value = '';
      document.querySelector('[data-size]').dispatchEvent(new Event('change', { bubbles: true }));`);
    assert.equal(await message(), '');
    await pick();
    await drag(x + 160, y + 170, x, y);
    assert.match(await message(), /어떤 사이즈/);
    await evaluate(`${shadow('.sizes button:last-child')}.click()`);
    assert.match(await message(), /L 사이즈.*여유가 클 수 있어/);
    await open('missing');
    assert.equal(await message(), '');
    await pick();
    await drag(x, y, x + 160, y + 170);
    assert.match(await message(), /이 상품의 실측을 확인할 수 없어/);
    await open('pants');
    await evaluate(`${shadow('.settings')}.click()`);
    const waist = shadow('[name="body-waist"]');
    const slider = shadow('.measure-pair:has([name="body-waist"]) input[type="range"]');
    const model = shadow('.body-preview');
    const before = await evaluate(`${model}.toDataURL()`);
    await evaluate(`const range = ${slider}; range.value = '76'; range.dispatchEvent(new Event('input', { bubbles: true }));`);
    assert.equal(await evaluate(`${waist}.valueAsNumber`), 76);
    await until(async () => (await evaluate(`${model}.toDataURL()`)) !== before);
    await evaluate(`(() => {
      const form = ${shadow('form')};
      form.elements.namedItem('body-thigh').value = '58';
      form.elements.fit.value = 'neat';
      const tabs = form.querySelector('.avatar-tabs');
      tabs.children[0].click();
      form.querySelector('.avatar-options button:nth-child(3)').click();
      form.requestSubmit();
    })()`);
    assert.equal(await evaluate(`${shadow('.floating-avatar')}.dataset.face`), 'square');
    await pick();
    await drag(x,y,x+150,y+150);
    assert.match(await message(), /63 사이즈.*타이트/);
    await evaluate(`${shadow('.sizes button:nth-child(2)')}.click()`);
    assert.match(await message(), /이거 입고 싶어! 65 사이즈/);
    assert.match(await evaluate(`${shadow('.evidence')}.textContent`), /39 × 2 = 78/);
    await evaluate(`${shadow('.sizes button:nth-child(3)')}.click()`);
    assert.match(await message(), /67 사이즈.*여유가 클 수 있어.*65 사이즈/);
    if (process.argv.includes('--live')) {
      const result = await call('Page.navigate', { url: 'https://www.musinsa.com/products/3138641' });
      console.log('Live navigation:', result.errorText || 'navigated');
      await delay(2000);
      console.log('Live page:', await evaluate('document.title + " / " + document.body.innerText.slice(0, 300)'));
    }
    console.log(mode ? 'Chrome MV3 extension checks passed' : 'Standalone demo checks passed');
  } finally {
    socket.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
