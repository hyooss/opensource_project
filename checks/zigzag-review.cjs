const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const extension = path.join(__dirname, '../extension');
const read = file => fs.readFileSync(path.join(extension, file), 'utf8');
const listeners = [];
let respond;
const context = vm.createContext({
  URL, TextEncoder, AbortSignal, setTimeout,
  chrome: {runtime: {id: 'test', onMessage: {addListener: listener => listeners.push(listener)}}},
  fetch: (...args) => respond(...args)
});
context.importScripts = file => vm.runInContext(read(file), context);
vm.runInContext(read('worker.js'), context);
const check = id => new Promise(resolve => {
  const dispatched = listeners.some(listener => listener({type: 'fit-zigzag-review-check', id},
    {id: 'test', url: 'https://zigzag.kr/catalog/products/169131450'}, resolve));
  assert.equal(dispatched, true);
});
const page = (ids, cursor) => new Response(JSON.stringify([{data: {ux_review_search_list: {
  end_cursor: cursor, has_next: Boolean(cursor),
  component_list: ids.map(id => ({review: {id, contents: '핏이 괜찮아요',
    product_info: {option_detail_list: [{name: '사이즈', value: '080'}]}}}))
}}}]));

async function run() {
  const seen = [];
  respond = async (url, settings) => {
    assert.equal(new URL(url).hostname, 'api.zigzag.kr');
    assert.equal(settings.credentials, 'omit');
    assert.equal(settings.headers['User-Agent'], undefined);
    const input = JSON.parse(settings.body)[0].variables.input;
    seen.push(input.cursor.end_cursor);
    return input.cursor.end_cursor === null ? page(['1','2'], 'next') : page(['2','3'], null);
  };
  const report = await check('169131450');
  assert.deepEqual(seen, [null, 'next']);
  assert.equal(report.first.count, 2);
  assert.equal(report.second.newCount, 1);
  assert.equal(report.second.withText, 1);
  assert.equal(report.second.withOption, 1);

  respond = async () => new Response('');
  const empty = await check('169131450');
  assert.equal(empty.phase, '첫 페이지');
  assert.equal(empty.page.status, 200);
  assert.equal(empty.page.bytes, 0);

  respond = async (_url, settings) => {
    const input = JSON.parse(settings.body)[0].variables.input;
    return input.cursor.end_cursor ? new Response('no', {status: 403}) : page(['1'], 'next');
  };
  const failure = await check('169131450');
  assert.equal(failure.phase, '다음 페이지');
  assert.equal(failure.page.status, 403);
  console.log('지그재그 커서·중복 제외·빈 응답·다음 페이지 오류 검증 통과');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
