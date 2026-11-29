(() => {
  const shapes = {
    balanced: { label: '균형 잡힌 비율', shoulder: 1, waist: 1, hips: 1, depth: 1 },
    shoulder: { label: '어깨가 넓은 편', shoulder: 1.15, waist: 0.88, hips: 0.91, depth: 1 },
    hip: { label: '골반이 넓은 편', shoulder: 0.92, waist: 0.9, hips: 1.15, depth: 1 },
    waist: { label: '허리 볼륨이 있는 편', shoulder: 0.98, waist: 1.18, hips: 1, depth: 1.17 }
  };
  const palette = {
    skin: { light: '#f5c1a2', tan: '#c98e6d', deep: '#8e573f' },
    hair: { dark: '#382938', brown: '#654336', amber: '#ad672f' },
    outfit: { lilac: '#9977d1', mint: '#538f85', navy: '#4c5e91' }
  };
  const defaults = { height: 170, weight: 65, body: 'balanced', skin: 'light',
    hair: 'dark', style: 'short', outfit: 'lilac', face: 'round', glasses: false };
  const validMetrics = (height, weight) => Number.isFinite(height) && height >= 100 && height <= 230 &&
    Number.isFinite(weight) && weight >= 25 && weight <= 250;
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

  const measures = {
    shoulder: ['어깨너비', 24, 68, 42], chest: ['가슴둘레', 50, 170, 92],
    waist: ['허리둘레', 45, 174, 76], hip: ['엉덩이둘레', 50, 178, 96],
    thigh: ['허벅지둘레', 25, 105, 54], arm: ['팔 길이', 35, 84, 57],
    inseam: ['다리 안쪽 길이', 40, 108, 75]
  };
  const choices = {
    '얼굴': { face: [['round','둥근 얼굴'],['soft','부드러운 얼굴'],['square','각진 얼굴']],
      skin: [['light','밝은 톤'],['tan','중간 톤'],['deep','짙은 톤']] },
    '머리': { style: [['short','짧은 머리'],['long','긴 머리'],['wavy','곱슬 머리']],
      hair: [['dark','검정'],['brown','갈색'],['amber','구리색']] },
    '옷': { outfit: [['lilac','라일락'],['mint','민트'],['navy','네이비']] },
    '액세서리': { glasses: [[false,'안경 없음'],[true,'안경 쓰기']] }
  };

  function model(height, weight, shapeId, values = {}) {
    const shape = shapes[shapeId] ?? shapes.balanced;
    const h = height / 170;
    const width = Math.sqrt(weight / (65 * h));
    const factor = key => Number.isFinite(values[key]) ? clamp(values[key] / measures[key][3], .65, 1.65) : 1;
    const shoulder = shape.shoulder * factor('shoulder');
    const hips = shape.hips * factor('hip');
    const legs = factor('inseam');
    const arm = factor('arm');
    const parts = [];
    const part = (x, y, rx, ry, rz, color, tilt = 0, z = 0) => {
      parts.push({ x: x * width, y: y * h, z: z * width, rx: rx * width,
        ry: ry * h, rz: rz * width * shape.depth, color, tilt });
    };
    part(0, 0.86, .101, .126, .100, 'skin');
    part(0, .726, .053, .061, .052, 'skin');
    part(0, .615, .181 * shoulder * Math.sqrt(factor('chest')), .116, .096 * factor('chest'), 'shirt');
    part(0, .475, .143 * shape.waist * factor('waist'), .145, .090 * factor('waist'), 'shirt');
    part(0, .329, .155 * hips, .096, .091 * factor('hip'), 'pants');
    for (const side of [-1, 1]) {
      part(side * .172 * shoulder, .595, .056, .106 * arm, .057, 'shirt', side * .18);
      part(side * .215 * shoulder, .595 - .125 * arm, .042, .114 * arm, .044, 'skin', side * .25);
      part(side * .248 * shoulder, .595 - .260 * arm, .036, .068, .038, 'skin', side * .12);
      part(side * .080 * hips, .19 + .037 * legs, .076 * factor('thigh'), .142 * legs, .077 * factor('thigh'), 'pants', side * .04);
      part(side * .090 * hips, .067 * legs, .056, .123 * legs, .058, 'pants', side * -.02);
      part(side * .093 * hips, -.018, .063, .042, .091, 'shoe', 0, .028);
    }
    return parts;
  }

  function render(canvas, height, weight, shape, angle, colors, values, activeMeasure) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width, height: pixels } = canvas;
    ctx.clearRect(0, 0, width, pixels);
    const scale = pixels * .64;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const floor = pixels * .91;
    const faces = [];
    const activeZones = { shoulder: [.54,.76], chest: [.54,.69], waist: [.41,.54],
      hip: [.27,.40], thigh: [.13,.31], arm: [.31,.60], inseam: [.00,.28] };
    for (const part of model(height, weight, shape, values)) {
      const ct = Math.cos(part.tilt), st = Math.sin(part.tilt);
      function point(lat, lon) {
        const x = Math.sin(lat) * Math.cos(lon), y = Math.cos(lat), z = Math.sin(lat) * Math.sin(lon);
        const px = x * part.rx * ct - y * part.ry * st + part.x;
        const py = x * part.rx * st + y * part.ry * ct + part.y;
        const pz = z * part.rz + part.z;
        return [px * cosine + pz * sine, py, -px * sine + pz * cosine];
      }
      const rows = 9, columns = 14;
      const points = Array.from({ length: rows + 1 }, (_, row) =>
        Array.from({ length: columns + 1 }, (_, column) =>
          point(row * Math.PI / rows, column * 2 * Math.PI / columns)));
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const vertices = [points[row][column], points[row + 1][column],
            points[row + 1][column + 1], points[row][column + 1]];
          const lat = (row + .5) * Math.PI / rows;
          const lon = (column + .5) * 2 * Math.PI / columns - angle;
          const nx = Math.sin(lat) * Math.cos(lon), nz = Math.sin(lat) * Math.sin(lon);
          if (nz < -.12) continue;
          faces.push({ vertices, depth: vertices.reduce((sum, v) => sum + v[2], 0) / 4,
            color: activeZones[activeMeasure] && part.y / (height / 170) >= activeZones[activeMeasure][0] &&
              part.y / (height / 170) <= activeZones[activeMeasure][1] ? '#c184ec' : colors[part.color], light: clamp(.88 + .30 * (-.5 * nx + .48 * Math.cos(lat) + .7 * nz), .55, 1.16) });
        }
      }
    }
    ctx.fillStyle = '#33214b20';
    ctx.beginPath();
    ctx.ellipse(width / 2, floor + 7, width * .22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const shade = (hex, light) => `rgb(${[1, 3, 5].map(i =>
      clamp(Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * light), 0, 255)).join(',')})`;
    for (const face of faces.sort((a, b) => a.depth - b.depth)) {
      ctx.beginPath();
      face.vertices.forEach(([x, y], i) => {
        const coords = [width / 2 + x * scale, floor - y * scale];
        if (i) ctx.lineTo(...coords); else ctx.moveTo(...coords);
      });
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = shade(face.color, face.light);
      ctx.lineWidth = .8;
      ctx.fill();
      ctx.stroke();
    }
  }

  function avatar(element, profile) {
    element.style.setProperty('--skin', palette.skin[profile.skin] ?? palette.skin.light);
    element.style.setProperty('--hair', palette.hair[profile.hair] ?? palette.hair.dark);
    element.style.setProperty('--outfit', palette.outfit[profile.outfit] ?? palette.outfit.lilac);
    element.dataset.hair = profile.style ?? defaults.style;
    element.dataset.face = profile.face ?? defaults.face;
    element.toggleAttribute('data-glasses', Boolean(profile.glasses));
  }

  function bind(form) {
    const get = name => form.elements.namedItem(name);
    const group = form.querySelector('.body-models');
    const previewCanvas = form.querySelector('.body-preview');
    const caption = form.querySelector('.body-caption');
    const measurements = form.querySelector('.body-measures');
    const garment = form.querySelector('.garment-measures');
    let activeMeasure = '';
    for (const [key, [label, min, max, sample]] of Object.entries(measures)) {
      const row = document.createElement('div');
      row.className = 'measure-pair';
      const numberLabel = document.createElement('label');
      numberLabel.textContent = label + ' (cm)';
      const number = document.createElement('input');
      Object.assign(number, { type: 'number', min, max, step: .1, name: 'body-' + key, placeholder: sample });
      const slider = document.createElement('input');
      Object.assign(slider, { type: 'range', min, max, step: .1, value: sample });
      slider.setAttribute('aria-label', label + ' 조절');
      numberLabel.append(number);
      row.append(numberLabel, slider);
      measurements.append(row);
      number.addEventListener('input', () => { slider.value = number.value || sample; activeMeasure = key; });
      slider.addEventListener('input', () => { number.value = slider.value; activeMeasure = key; });
      number.addEventListener('focus', () => { activeMeasure = key; refresh(); });
      slider.addEventListener('focus', () => { activeMeasure = key; refresh(); });
    }
    for (const [key, [label, kind]] of Object.entries(globalThis.FitBuddyFit.fields)) {
      if (key === 'shoulder') continue;
      const wrapper = document.createElement('label');
      wrapper.textContent = `${label}${kind === 'flat' ? ' 단면' : ''} (cm)`;
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', min: 1, max: 250, step: .1, name: 'garment-' + key });
      wrapper.append(input);
      garment.append(wrapper);
    }

    const tabs = form.querySelector('.avatar-tabs');
    const options = form.querySelector('.avatar-options');
    let tab = '얼굴';
    function renderChoices() {
      const profile = values();
      for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.textContent === tab));
      options.replaceChildren();
      for (const [key, items] of Object.entries(choices[tab])) {
        for (const [value, label] of items) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'avatar-option';
          button.setAttribute('aria-pressed', String(profile[key] === value));
          const preview = form.querySelector('.avatar-preview').cloneNode(true);
          preview.classList.remove('avatar-preview');
          preview.setAttribute('aria-hidden', 'true');
          avatar(preview, { ...profile, [key]: value });
          const text = document.createElement('span');
          text.textContent = label;
          button.append(preview, text);
          button.addEventListener('click', () => {
            if (key === 'glasses') get(key).checked = value;
            else get(key).value = value;
            refresh();
            renderChoices();
            options.querySelectorAll('button')[[...options.children].indexOf(button)]?.focus();
          });
          options.append(button);
        }
      }
    }
    for (const category of Object.keys(choices)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = category;
      button.addEventListener('click', () => { tab = category; renderChoices(); });
      tabs.append(button);
    }
    let rotation = .32;
    let drag = null;
    let frame = 0;
    for (const [id, shape] of Object.entries(shapes)) {
      const label = document.createElement('label');
      label.className = 'body-choice';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'body';
      radio.value = id;
      radio.required = true;
      const canvas = document.createElement('canvas');
      canvas.width = 140;
      canvas.height = 160;
      canvas.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.textContent = shape.label;
      label.append(radio, canvas, name);
      group.append(label);
    }
    function paint() {
      frame = 0;
      const height = get('height').valueAsNumber, weight = get('weight').valueAsNumber;
      const valid = validMetrics(height, weight);
      caption.textContent = valid
        ? `${height}cm · ${weight}kg 기준. 마우스로 돌리거나 회전 버튼을 눌러 비교해.`
        : '키와 몸무게를 입력하면 모델 비율이 반영돼.';
      const profile = values();
      avatar(form.querySelector('.avatar-preview'), profile);
      const colors = { skin: palette.skin[profile.skin], shirt: palette.outfit[profile.outfit],
        pants: '#57536f', shoe: '#3b374c' };
      render(previewCanvas, valid ? height : 170, valid ? weight : 65,
        profile.body || 'balanced', rotation, colors, profile.measures, activeMeasure);
      for (const label of group.children) {
        const input = label.querySelector('input');
        label.classList.toggle('selected', input.checked);
        render(label.querySelector('canvas'), valid ? height : 170, valid ? weight : 65,
          input.value, rotation, colors, profile.measures, activeMeasure);
      }
    }
    function refresh() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function numbers(keys, prefix) {
      return Object.fromEntries(keys.map(key => [key, get(prefix + key)?.valueAsNumber])
        .filter(([, value]) => Number.isFinite(value)));
    }
    function values() {
      return { height: get('height').valueAsNumber, weight: get('weight').valueAsNumber,
        body: get('body').value, skin: get('skin').value, hair: get('hair').value,
        style: get('style').value, outfit: get('outfit').value, face: get('face').value, glasses: get('glasses').checked,
        measures: numbers(Object.keys(measures), 'body-'),
        garment: numbers(Object.keys(globalThis.FitBuddyFit.fields), 'garment-') };
    }
    function load(profile) {
      for (const [key, value] of Object.entries({ ...defaults, ...profile })) {
        if (!Object.hasOwn(defaults, key)) continue;
        if (key === 'glasses') get(key).checked = value;
        else get(key).value = value;
      }
      for (const [key, [, , , sample]] of Object.entries(measures)) {
        const input = get('body-' + key);
        input.value = profile.measures?.[key] ?? '';
        input.closest('.measure-pair').querySelector('[type=range]').value = input.value || sample;
      }
      for (const key of Object.keys(globalThis.FitBuddyFit.fields)) {
        const input = get('garment-' + key);
        if (input) input.value = profile.garment?.[key] ?? '';
      }
      activeMeasure = '';
      refresh();
      renderChoices();
    }
    form.addEventListener('input', refresh);
    form.querySelector('.rotate').addEventListener('click', () => { rotation += Math.PI / 4; refresh(); });
    form.querySelector('.body-edit').addEventListener('pointerdown', event => {
      if (event.button === 0 && event.target.tagName === 'CANVAS') {
        drag = { start: event.clientX, angle: rotation };
      }
    });
    window.addEventListener('pointermove', event => {
      if (!drag) return;
      rotation = drag.angle + (event.clientX - drag.start) * .022;
      refresh();
    });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointercancel', () => { drag = null; });
    return { load, values };
  }

  globalThis.FitBuddyBody = { avatar, bind, model, validMetrics, defaults };
})();
