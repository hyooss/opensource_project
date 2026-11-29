const products = {
  slim: ['코튼 셔츠', '정돈된 실루엣의 기본 셔츠', [44, 46]],
  roomy: ['릴랙스 셔츠', '어깨선에 여유를 둔 코튼 셔츠', [49, 51]],
  pants: ['와이드 팬츠', '하의의 사이즈별 실측 비교', [[37, 51, 29, 28, 101], [39, 53, 31, 29, 103], [41, 55, 33, 30, 105]]],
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
const isPants = key === 'pants';
const labels = isPants ? ['63', '65', '67'] : ['M', 'L'];
if (isPants) {
  document.querySelector('.category').textContent = '하의 / 바지';
  document.querySelector('[data-product-image]').setAttribute('aria-label','예시 바지 이미지');
  const select = document.querySelector('[data-size]');
  select.replaceChildren(new Option('사이즈를 선택하세요', ''), ...labels.map(label => new Option(label, label)));
  select.value = labels[0];
  const header = document.querySelector('thead tr');
  header.replaceChildren(...['사이즈', '허리단면', '엉덩이단면', '허벅지단면', '밑위', '총장'].map(text => {
    const cell = document.createElement('th');
    cell.textContent = text;
    return cell;
  }));
}
for (const [index, measurement] of measurements.entries()) {
  const row = document.querySelector('tbody').insertRow();
  row.insertCell().textContent = labels[index];
  for (const value of isPants ? measurement : [measurement]) row.insertCell().textContent = value;
}
if (query.get('mode') === 'extension') {
  for (const link of document.querySelectorAll('nav a')) link.href += '&mode=extension';
}
