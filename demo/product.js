const products = {
  slim: ['코튼 셔츠', '정돈된 실루엣의 기본 셔츠', [44, 46]],
  roomy: ['릴랙스 셔츠', '어깨선에 여유를 둔 코튼 셔츠', [49, 51]],
  missing: ['포켓 셔츠', '사이즈별 어깨 실측이 제공되지 않는 경우', []]
};
const query = new URLSearchParams(location.search);
const requested = query.get('item');
const key = Object.hasOwn(products, requested) ? requested : 'slim';
const [title, description, measurements] = products[key];
document.body.classList.add(key);
document.querySelector(`nav a[href="/demo/?item=${key}"]`).setAttribute('aria-current', 'page');
document.querySelector('[data-title]').textContent = title;
document.querySelector('.desc').textContent = description;
for (const [index, shoulder] of measurements.entries()) {
  const row = document.querySelector('tbody').insertRow();
  row.insertCell().textContent = ['M', 'L'][index];
  row.insertCell().textContent = shoulder;
}
if (query.get('mode') === 'extension') {
  for (const link of document.querySelectorAll('nav a')) link.href += '&mode=extension';
}
