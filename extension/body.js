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
    hair: 'dark', style: 'short', outfit: 'lilac', glasses: false };
  const validMetrics = (height, weight) => Number.isFinite(height) && height >= 100 && height <= 230 &&
    Number.isFinite(weight) && weight >= 25 && weight <= 250;
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

  function model(height, weight, shapeId) {
    const shape = shapes[shapeId] ?? shapes.balanced;
    const h = height / 170;
    const width = Math.sqrt(weight / (65 * h));
    const parts = [];
    const part = (x, y, rx, ry, rz, color, tilt = 0, z = 0) => {
      parts.push({ x: x * width, y: y * h, z: z * width, rx: rx * width,
        ry: ry * h, rz: rz * width * shape.depth, color, tilt });
    };
    part(0, 0.86, .101, .126, .100, 'skin');
    part(0, .726, .053, .061, .052, 'skin');
    part(0, .615, .181 * shape.shoulder, .116, .096, 'shirt');
    part(0, .475, .143 * shape.waist, .145, .090, 'shirt');
    part(0, .329, .155 * shape.hips, .096, .091, 'pants');
    for (const side of [-1, 1]) {
      part(side * .172 * shape.shoulder, .595, .056, .106, .057, 'shirt', side * .18);
      part(side * .215 * shape.shoulder, .47, .042, .114, .044, 'skin', side * .25);
      part(side * .248 * shape.shoulder, .335, .036, .068, .038, 'skin', side * .12);
      part(side * .080 * shape.hips, .227, .076, .142, .077, 'pants', side * .04);
      part(side * .090 * shape.hips, .067, .056, .123, .058, 'pants', side * -.02);
      part(side * .093 * shape.hips, -.018, .063, .042, .091, 'shoe', 0, .028);
    }
    return parts;
  }

  function render(canvas, height, weight, shape, angle, colors) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width, height: pixels } = canvas;
    ctx.clearRect(0, 0, width, pixels);
    const scale = pixels * .64;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const floor = pixels * .91;
    const faces = [];
    for (const part of model(height, weight, shape)) {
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
            color: colors[part.color], light: clamp(.88 + .30 * (-.5 * nx + .48 * Math.cos(lat) + .7 * nz), .55, 1.16) });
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
    element.toggleAttribute('data-glasses', Boolean(profile.glasses));
  }

  function bind(form) {
    const get = name => form.elements.namedItem(name);
    const group = form.querySelector('.body-models');
    const caption = form.querySelector('.body-caption');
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
      for (const label of group.children) {
        const input = label.querySelector('input');
        label.classList.toggle('selected', input.checked);
        render(label.querySelector('canvas'), valid ? height : 170, valid ? weight : 65,
          input.value, rotation, colors);
      }
    }
    function refresh() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function values() {
      return { height: get('height').valueAsNumber, weight: get('weight').valueAsNumber,
        body: get('body').value, skin: get('skin').value, hair: get('hair').value,
        style: get('style').value, outfit: get('outfit').value, glasses: get('glasses').checked };
    }
    function load(profile) {
      for (const [key, value] of Object.entries({ ...defaults, ...profile })) {
        if (!Object.hasOwn(defaults, key)) continue;
        if (key === 'glasses') get(key).checked = value;
        else get(key).value = value;
      }
      refresh();
    }
    form.addEventListener('input', refresh);
    form.querySelector('.rotate').addEventListener('click', () => { rotation += Math.PI / 4; refresh(); });
    group.addEventListener('pointerdown', event => {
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
