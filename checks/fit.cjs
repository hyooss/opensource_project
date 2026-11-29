const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../extension/fit.js');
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
