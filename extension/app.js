(() => {
  const catalog = globalThis.FitBuddyCatalog;
  const fit = globalThis.FitBuddyFit;
  const body = globalThis.FitBuddyBody;
  const runtime = globalThis.chrome?.runtime;
  const storage = runtime?.id && chrome.storage?.local;
  // The extension owns the overlay when it is installed on the demo page.
  if (!runtime?.id && !document.body.hasAttribute('data-standalone')) return;
  if (!catalog.read() && !location.hostname.endsWith('musinsa.com')) return;

  if (document.querySelector('fit-buddy')) return;
  const host = document.createElement('fit-buddy');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host{all:initial;position:fixed;inset:auto 24px 24px auto;z-index:2147483647;color:#202634;font:15px/1.5 system-ui,sans-serif}
      *{box-sizing:border-box}[hidden]{display:none!important}
      .widget{width:min(380px,calc(100vw - 48px));display:grid;gap:10px;justify-items:end}
      .card,.speech{width:100%;background:#fff;border:1px solid #dddbea;border-radius:20px;padding:16px;box-shadow:0 12px 35px #24204030;overflow-wrap:anywhere}
      .speech{background:#f5efff;border-color:#d7c8f5} .card strong{display:block;margin-bottom:8px}
      button,input,select{font:inherit} button{cursor:pointer;border:1px solid #dcd6ef;border-radius:10px;background:#fff;color:#25203c;padding:7px 11px}
      button:hover{background:#eee7ff} button:focus-visible{outline:3px solid #7951d6;outline-offset:2px}
      .primary{background:#633cbb;color:white;border-color:#633cbb}.primary:hover{background:#4f289e}
      .controls{display:flex;align-items:center;gap:8px;padding:6px;background:white;border-radius:28px;box-shadow:0 8px 25px #24184940}
      .avatar{position:relative;display:inline-block;flex:none;width:43px;height:43px;overflow:hidden;border-radius:50%;background:#eee5ff;animation:float 3s ease-in-out infinite}
      @keyframes float{50%{transform:translateY(-4px)}}@media(prefers-reduced-motion:reduce){.avatar{animation:none}}
      .avatar i{position:absolute;display:block}
      .portrait-hair{inset:6px 10px 13px;background:var(--hair);border-radius:48% 48% 35% 35%}
      [data-hair=long] .portrait-hair{bottom:4px;left:8px;right:8px}
      [data-hair=wavy] .portrait-hair{inset:5px 8px 9px;border-radius:40% 58% 35% 35%;box-shadow:2px 1px 0 var(--hair),-2px 2px 0 var(--hair)}
      .portrait-face{inset:12px 12px 12px;background:var(--skin);border-radius:40% 42% 49% 49%}
      .portrait-bangs{top:8px;left:12px;width:18px;height:8px;background:var(--hair);border-radius:80% 55% 65% 25%;transform:rotate(-13deg)}
      [data-hair=long] .portrait-bangs{transform:rotate(13deg)}
      .portrait-eyes{top:21px;left:16px;width:2px;height:2px;background:#33223a;border-radius:50%;box-shadow:9px 0 #33223a}
      .portrait-mouth{top:25px;left:20px;width:5px;height:3px;border-bottom:1px solid #663a42;border-radius:50%}
      .portrait-shirt{top:30px;left:9px;width:25px;height:15px;background:var(--outfit);border-radius:55% 55% 0 0}
      .portrait-glasses{display:none!important;top:19px;left:13px;width:8px;height:6px;border:1px solid #402a48;border-radius:2px}
      .portrait-glasses+ .portrait-glasses{left:22px}
      [data-glasses] .portrait-glasses{display:block!important}
      form{max-height:min(72vh,730px);overflow:auto;overscroll-behavior:contain}
      form label{display:grid;gap:3px;margin:6px 0} input,select{width:100%;padding:6px;border:1px solid #c9c5d4;border-radius:8px;background:white;color:#202634}
      .profile-grid,.body-models{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}
      fieldset{padding:8px 0;margin:8px 0 0;border:0;border-top:1px solid #e5dfed;min-width:0}
      legend{font-weight:650;padding:0 5px 0 0}
      .body-choice{position:relative;text-align:center;justify-items:center;align-content:start;background:#f8f5fc;border:1px solid #e9e1f2;border-radius:12px;padding:4px;cursor:pointer;font-size:12px}
      .body-choice.selected{background:#efe6ff;border-color:#845bc7}
      .body-choice:focus-within{outline:2px solid #845bc7}
      .body-choice input{position:absolute;top:3px;left:3px;width:auto;accent-color:#633cbb}
      .body-choice canvas{max-width:100%;height:100px;object-fit:contain;cursor:grab;touch-action:pan-y}
      .rotate{font-size:12px;padding:3px 7px}
      .body-caption{min-height:1.2em;color:#514466}
      .avatar-tools{display:flex;align-items:center;justify-content:space-between}
      label.check{display:flex;align-items:center;gap:8px} .check input{width:auto}
      .avatar-preview{animation:none}
      .sizes{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:5px}.sizes:empty{display:none}
      .sizes button[aria-pressed=true]{background:#eee4ff;border-color:#7651c7}
      .hint{display:block;color:#514466;font-size:12px;margin-top:5px}
      .overlay{position:fixed;inset:0;background:#24184944;cursor:crosshair;touch-action:none}
      .selection{position:absolute;border:2px solid #ac82ff;background:#a282ff33;pointer-events:none}
      .instruction{position:absolute;top:16px;left:50%;transform:translateX(-50%);background:#25203c;color:white;padding:9px 15px;border-radius:99px;pointer-events:none}
    </style>
    <section class="widget" aria-label="핏버디" hidden>
      <div class="speech" role="status" hidden><span class="message"></span><small class="hint"></small></div>
      <div class="sizes" aria-label="핏을 확인할 사이즈"></div>
      <form class="card" hidden>
        <strong>내 체형과 캐릭터</strong>
        <div class="profile-grid">
          <label>키 (cm)<input name="height" type="number" min="100" max="230" step="0.1" placeholder="170" required></label>
          <label>몸무게 (kg)<input name="weight" type="number" min="25" max="250" step="0.1" placeholder="65" required></label>
        </div>
        <fieldset>
          <legend>나와 닮은 3D 체형</legend>
          <div class="body-models"></div>
          <button type="button" class="rotate">45° 돌려 보기</button>
          <small class="hint body-caption"></small>
          <small class="hint">키와 몸무게로 비율을 바꾼 예시 모델이야. 실제 신체 치수는 직접 확인해줘.</small>
        </fieldset>
        <fieldset>
          <legend>캐릭터 꾸미기</legend>
          <div class="avatar-tools"><span class="avatar avatar-preview" aria-label="캐릭터 미리보기" role="img"></span>
            <label class="check"><input name="glasses" type="checkbox"> 안경</label>
          </div>
          <div class="profile-grid">
            <label>머리 모양<select name="style"><option value="short">짧은 머리</option><option value="long">긴 머리</option><option value="wavy">곱슬 머리</option></select></label>
            <label>머리색<select name="hair"><option value="dark">검정</option><option value="brown">갈색</option><option value="amber">구리색</option></select></label>
            <label>피부톤<select name="skin"><option value="light">밝은 톤</option><option value="tan">중간 톤</option><option value="deep">짙은 톤</option></select></label>
            <label>상의 색<select name="outfit"><option value="lilac">라일락</option><option value="mint">민트</option><option value="navy">네이비</option></select></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>상품 핏 비교</legend>
          <label>편하게 입는 상의 어깨너비 (cm)<input name="reference" type="number" min="20" max="100" step="0.1" placeholder="예: 47"></label>
          <label>선호 핏<select name="fit"><option value="neat">기본핏</option><option value="relaxed">여유핏</option><option value="oversized">오버핏</option></select></label>
          <small class="hint">추천을 받으려면 평소 편하게 입는 상의의 어깨너비를 입력해줘.</small>
        </fieldset>
        <button type="submit" class="primary">프로필 저장</button>
      </form>
      <div class="controls"><span class="avatar floating-avatar" aria-hidden="true"></span><button type="button" class="pick primary">상품 선택</button><button type="button" class="settings" aria-expanded="false">내 체형</button></div>
    </section>
    <div class="overlay" hidden><span class="instruction">상품 사진을 네모로 감싸줘 · Esc 취소</span><div class="selection" hidden></div></div>`;
  const first = selector => shadow.querySelector(selector);
  const widget = first('.widget');
  const speech = first('.speech');
  const form = first('form');
  const settings = first('.settings');
  const overlay = first('.overlay');
  const box = first('.selection');
  const pick = first('.pick');
  const sizes = first('.sizes');
  const portrait = '<i class="portrait-hair"></i><i class="portrait-face"></i><i class="portrait-bangs"></i><i class="portrait-eyes"></i><i class="portrait-mouth"></i><i class="portrait-shirt"></i><i class="portrait-glasses"></i><i class="portrait-glasses"></i>';
  first('.floating-avatar').innerHTML = portrait;
  first('.avatar-preview').innerHTML = portrait;
  const editor = body.bind(form);
  const defaults = { ...body.defaults, height: null, weight: null, reference: null, fit: 'relaxed' };
  let profile = defaults;
  let current = null;
  let manualSize = '';
  let lastPath = '';
  let lastSiteSize = '';
  let signature = '';
  let renderedSizes = '';
  let revision = 0;
  let pointer = null;
  let awaitingSize = false;

  async function load() {
    try {
      const result = storage ? (await storage.get('profile')).profile :
        JSON.parse(localStorage.getItem('fit-buddy-profile') || 'null');
      if (result) profile = { ...defaults, ...result };
    } catch { /* The profile can still be used for this tab. */ }
    syncProfile();
    refresh();
  }

  function syncProfile() {
    form.elements.reference.value = profile.reference ?? '';
    form.elements.fit.value = profile.fit;
    editor.load(profile);
    body.avatar(first('.floating-avatar'), profile);
  }

  function show(message, source = '') {
    first('.message').textContent = message;
    first('.hint').textContent = source;
    first('.hint').hidden = !source;
    speech.hidden = !message;
  }

  async function answer(explicit) {
    const responseId = ++revision;
    if (!current) return;
    const size = manualSize || current.selected;
    const shoulder = current.sizes.get(size);
    const source = current.demo ? '예시 데이터' : '상품 페이지 실측';
    if (!Number.isFinite(profile.reference)) {
      if (explicit) {
        form.hidden = false;
        settings.setAttribute('aria-expanded', 'true');
        form.elements.reference.focus();
        show('편하게 입는 상의의 어깨너비를 먼저 입력해줘.');
      }
      return;
    }
    if (!current.sizes.size) {
      if (explicit) show('어깨 실측을 확인할 수 없어. 상품 페이지에서 사이즈 안내를 열어줘.');
      return;
    }
    if (!size) {
      if (explicit) {
        awaitingSize = true;
        show('어떤 사이즈를 볼까? 아래에서 사이즈를 골라줘.');
      }
      return;
    }
    const result = fit.evaluate(profile.reference, shoulder, profile.fit);
    if (!result) {
      if (explicit) show('이 사이즈의 어깨 실측을 확인할 수 없어.');
      return;
    }
    if (!explicit && !result.matches) return;
    const facts = { size, fit: profile.fit, reference: profile.reference, shoulder, ...result };
    show(fit.dialogue(facts), source);
    if (location.protocol === 'file:') return;
    try {
      const response = runtime?.id
        ? await runtime.sendMessage({ type: 'fit-dialogue', facts })
        : await fetch('/api/dialogue', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(facts), signal: AbortSignal.timeout(4500) }).then(result => result.json());
      if (revision === responseId && response?.text) {
        show(response.text, `${source} · Gemini`);
      }
    } catch { /* The comparison remains available when Gemini is offline. */ }
  }

  function refresh() {
    current = catalog.read();
    widget.hidden = !current;
    if (!current) {
      revision++;
      signature = '';
      lastPath = '';
      awaitingSize = false;
      show('');
      if (!overlay.hidden) stopSelection();
      return;
    }
    if (location.pathname !== lastPath || current.selected !== lastSiteSize) {
      manualSize = '';
      awaitingSize = false;
      lastPath = location.pathname;
      lastSiteSize = current.selected;
    }
    const active = manualSize || current.selected;
    const sizeKey = JSON.stringify([[...current.sizes.keys()], active]);
    if (sizeKey !== renderedSizes) {
      renderedSizes = sizeKey;
      sizes.replaceChildren(...[...current.sizes.keys()].map(size => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = size;
        button.setAttribute('aria-pressed', String(size === active));
        button.addEventListener('click', () => {
          const explicit = awaitingSize;
          awaitingSize = false;
          manualSize = size;
          refresh();
          if (explicit) answer(true);
        });
        return button;
      }));
    }
    const key = JSON.stringify([lastPath, current.title, active, [...current.sizes],
      profile.reference, profile.fit]);
    if (key === signature) return;
    signature = key;
    revision++;
    show('');
    if (!overlay.hidden) return;
    answer(false);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = editor.values();
    if (!body.validMetrics(values.height, values.weight)) return;
    const reference = form.elements.reference.valueAsNumber;
    profile = { ...values, reference: Number.isFinite(reference) ? reference : null,
      fit: form.elements.fit.value };
    syncProfile();
    form.hidden = true;
    settings.setAttribute('aria-expanded', 'false');
    refresh();
    try {
      if (storage) await storage.set({ profile });
      else localStorage.setItem('fit-buddy-profile', JSON.stringify(profile));
    } catch { /* The current profile is already applied. */ }
  });
  storage && chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.profile) return;
    profile = { ...defaults, ...changes.profile.newValue };
    syncProfile();
    refresh();
  });
  settings.addEventListener('click', () => {
    form.hidden = !form.hidden;
    settings.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) form.elements.height.focus();
  });
  pick.addEventListener('click', () => {
    revision++;
    awaitingSize = false;
    show('');
    overlay.hidden = false;
  });
  function stopSelection() {
    pointer = null;
    overlay.hidden = true;
    box.hidden = true;
    pick.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !overlay.hidden) {
      event.preventDefault();
      event.stopPropagation();
      stopSelection();
    }
  }, true);
  function bounds(event) {
    const left = Math.min(pointer.x, event.clientX);
    const top = Math.min(pointer.y, event.clientY);
    const right = Math.max(pointer.x, event.clientX);
    const bottom = Math.max(pointer.y, event.clientY);
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }
  overlay.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    overlay.setPointerCapture(event.pointerId);
  });
  overlay.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const area = bounds(event);
    box.hidden = false;
    Object.assign(box.style, { left: area.left + 'px', top: area.top + 'px',
      width: area.width + 'px', height: area.height + 'px' });
  });
  overlay.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const area = bounds(event);
    refresh();
    stopSelection();
    if (current && area.width >= 14 && area.height >= 14 && catalog.imageMatch(current, area)) {
      answer(true);
    } else {
      show('상품 사진을 네모로 감싸줘.');
    }
  });
  overlay.addEventListener('pointercancel', stopSelection);
  document.addEventListener('change', refresh);
  setInterval(refresh, 650);
  load();
})();
