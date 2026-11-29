const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../extension/fit.js');
require('../extension/stores.js');
require('../extension/reviews.js');
require('../extension/catalog.js');

const { compare, recommend } = globalThis.FitBuddyFit;
const cases = fs.readFileSync(path.join(__dirname, '../knime/fit-parts.csv'), 'utf8').trim().split('\n').slice(1);
for (const line of cases) {
  const [, category, , , key, input, unit, basis, ref, min, max, expected] = line.split(',');
  const profile = { fit: category === 'top' ? 'relaxed' : 'neat',
    [basis === 'body' ? 'measures' : 'garment']: { [key]: Number(ref) } };
  const result = compare(input ? { [key]: { cm: Number(input), unit } } : {}, category, profile);
  const fact = result.facts[0];
  const actual = !fact ? 'unknown' : fact.offset < 0 ? 'tight' : fact.offset > 0 ? 'loose' : 'match';
  assert.equal(actual, expected, line);
  if (fact) assert.equal(actual, fact.delta < Number(min) ? 'tight' : fact.delta > Number(max) ? 'loose' : 'match');
}
const product = globalThis.FitBuddyCatalog.packaging([
  ['63', [{ name: '허리단면', value: 37 }, { name: '허벅지단면', value: 29 }]],
  ['65', [{ name: '허리둘레', value: 78 }, { name: '허벅지단면', value: 31 }]],
  ['67', [{ name: '허리단면', value: 41 }, { name: '허벅지단면', value: 33 }, { name: '인심', value: 0 }]]
], '바지');
const profile = { fit: 'neat', measures: { waist: 76, thigh: 58 } };
assert.equal(recommend(product, '63', profile).alternative.size, '65');
assert.equal(recommend(product, '65', profile).matches, true);
assert.equal(recommend(product, '67', profile).alternative.size, '65');
assert.equal(product.sizes.get('67').inseam, undefined);
console.log(`핏 검증 CSV ${cases.length}행 및 63·65·67 추천 통과`);

const stores = globalThis.FitBuddyStores;
const reviews = globalThis.FitBuddyReviews;
assert.equal(stores.reference('https://zigzag.kr/catalog/products/167190843', 'https://zigzag.kr').site, 'zigzag');
assert.equal(stores.reference('https://mobile.a-bly.com/goods/77594221', 'https://mobile.a-bly.com').site, 'ably');
assert.equal(stores.reference('https://example.com/goods/77594221', 'https://mobile.a-bly.com'), null);
const ably = stores.sellerRows('허리단면 / 엉덩이단면 / 허벅지단면 / 총길이(숏-기본-롱) / 밑위 / 밑단 (cm)\nS : 31.5 / 41.5 / 24.5 / 95.5-100.5-105.5 / 22 / 29');
assert.deepEqual(ably.map(([name]) => name), ['S · 숏', 'S · 기본', 'S · 롱']);
assert.equal(globalThis.FitBuddyCatalog.packaging(ably).sizes.get('S · 롱').bottomLength.cm, 105.5);
const zigzag = stores.sellerRows('허리단면 / 힙단면 / 허벅지단면 / 밑단단면 / 밑위길이 / 총장\n(FREE)34~ / 64 / 43 / 23 / 39 / 90');
assert.equal(globalThis.FitBuddyCatalog.packaging(zigzag).sizes.get('FREE').waist, undefined);
const sample = [
  { option: 'S', height: 158, weight: 51, text: '기장이 길어서 수선했어요' },
  { option: 'M', height: 160, weight: 49, text: '허리가 편해요' },
  { option: 'M', height: 175, weight: 65, text: '따뜻해요' }
];
assert.match(reviews.overview(sample,'S',{height:160,weight:50}).similar,/S · 1건.*기장 관련.*길다/);
assert.match(reviews.overview(sample,'M',{height:160,weight:50}).general,/M 구매 후기 · 분석 표본 2건/);
assert.match(reviews.overview(sample,'L',{height:160,weight:50}).general,/상품 전체 · 분석 표본 3건/);
assert.equal(reviews.sizeMatches('롱 / S', 'S · 숏'), false);
console.log('쇼핑몰별 치수 형식 및 사이즈별 후기 요약 검증 통과');

const coat = compare({ sleeve: { cm: 87.5, unit: 'length' } }, 'top', { fit: 'neat', measures: { arm: 57 } });
assert.deepEqual(coat.missing, ['소매']);
assert.equal(coat.facts.length, 0);

const reviewTab = {
  props: { pageProps: { dehydratedState: { queries: [{
    queryKey: ['getPdpBaseInfo'],
    state: { data: { tab_list: [{tab: { type: 'REVIEW', sub_title: { text: '2,959' } }}] } }
  }] } } }
};
assert.equal(reviews.sourceTotal({ querySelector: () => ({textContent: JSON.stringify(reviewTab)}) }, 'zigzag'), 2959);
assert.equal(reviews.sourceTotal({ querySelector: () => ({textContent: '리뷰 5,039'}) }, 'ably'), 5039);
const selected = [{option:'L',text:'허리가 편해요',height:160,weight:50}];
selected.total = 9125;
selected.sizeTotal = 2959;
const checked = reviews.overview(selected,'L',{height:160,weight:50});
assert.match(checked.counts,/상품 전체 후기 9,125건.*L 구매 후기 전체 2,959건/);
assert.match(checked.general,/분석 표본 1건/);

assert.equal(stores.cremaUrl('https://fit6.cre.ma/black-up.kr/fit/products/32835/combined_fit_product?use-google-translate-button=1'),
  'https://fit6.cre.ma/black-up.kr/fit/products/32835/combined_fit_product');
assert.equal(stores.cremaUrl('https://fit100.cre.ma/shop.kr/fit/products/123/combined_fit_product'),
  'https://fit100.cre.ma/shop.kr/fit/products/123/combined_fit_product');
assert.equal(stores.cremaUrl('https://fit6.cre.ma.example.com/shop.kr/fit/products/123/combined_fit_product'), '');
assert.equal(stores.cremaUrl('https://fit6.cre.ma/other'), '');
const inline = stores.inlineRows('봄/가을\nM\n허리33.5/힙50/허벅지31/밑위31/총장(숏)97(기본)101(롱)105\n기모/융기모\nM\n허리34.5/힙50/허벅지32/밑위31.5/총장(숏)97(기본)101(롱)105');
const layered = globalThis.FitBuddyCatalog.packaging(inline);
const m = layered.sizes.get('M · 기모/융기모 · 기본');
assert.equal(layered.sizes.size, 6);
assert.equal(m.bottomLength.cm, 101);
assert.equal(m.waist, undefined);
assert.equal(m.unverified.waist, 34.5);
const scoped = reviews.overview(selected,'L',{height:160,weight:50},sample);
assert.match(scoped.overall,/분석 표본 3건/);
assert.match(scoped.selected,/분석 표본 1건/);
console.log('CREMA 주소 검증, 기장 옵션과 단면·둘레 판정 보류 통과');

const lengthProduct = {category:'bottom', sizes: new Map([
  ['XS · 160', {waist:{cm:35,unit:'flat'}}],
  ['S · 160', {waist:{cm:37,unit:'flat'}}],
  ['S · 155', {waist:{cm:39,unit:'flat'}}]
])};
assert.deepEqual(globalThis.FitBuddyFit.sizeParts('M · 기모/융기모 · 롱'), {size:'M · 기모/융기모',variant:'롱'});
assert.equal(recommend(lengthProduct,'XS · 160',{fit:'neat',garment:{waist:39}}).alternative.size,'S · 160');
const fitNotes = [
  {option:'M', text:'허리는 편하지만 허벅지가 타이트해요.'},
  {option:'M', text:'허벅지가 넉넉해요.'}
];
const fitReview = reviews.overview(fitNotes,'M',{}).selected;
assert.match(fitReview,/허벅지 관련.*타이트하다.*넉넉하다.*의견이 나뉘었어/);
assert.match(fitReview,/허리 관련.*편하다/);
const previews = [{text:'따뜻해요'},{text:'허리가 타이트해요'},{text:'편해요'}];
previews.preview = true;
previews.total = 5039;
assert.match(reviews.overview(previews,'',{}).overall,/공개 미리보기 후기 3건/);
assert.match(reviews.overview(previews,'',{}).counts,/5,039건/);
console.log('동일 기장 추천과 부위별 상반된 후기 검증 통과');
assert.equal(globalThis.FitBuddyFit.bestSize(lengthProduct,'XS · 160',{fit:'neat',garment:{waist:39}}),'S · 160');
assert.equal(reviews.sizeMatches('XS','XS · 170'),false);
assert.equal(reviews.sizeMatches('XS / 170','XS · 170'),true);
assert.match(reviews.overview(previews,'XS · 170',{}).selected,/미리보기 후기 3건에서 구매 사이즈·기장을 확인하지 못했어/);
console.log('추천 기장과 공개 후기 미확인 안내 검증 통과');
