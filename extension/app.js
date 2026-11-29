(() => {
  const catalog = globalThis.FitBuddyCatalog;
  const fit = globalThis.FitBuddyFit;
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
      .widget{width:min(345px,calc(100vw - 48px));display:grid;gap:10px;justify-items:end}
      .card,.speech{width:100%;background:#fff;border:1px solid #dddbea;border-radius:20px;padding:16px;box-shadow:0 12px 35px #24204030;overflow-wrap:anywhere}
      .speech{background:#f5efff;border-color:#d7c8f5} .card strong{display:block;margin-bottom:8px}
      button,input,select{font:inherit} button{cursor:pointer;border:1px solid #dcd6ef;border-radius:10px;background:#fff;color:#25203c;padding:7px 11px}
      button:hover{background:#eee7ff} button:focus-visible{outline:3px solid #7951d6;outline-offset:2px}
      .primary{background:#633cbb;color:white;border-color:#633cbb}.primary:hover{background:#4f289e}
      .controls{display:flex;align-items:center;gap:8px;padding:6px;background:white;border-radius:28px;box-shadow:0 8px 25px #24184940}
      .avatar{font-size:31px;line-height:1.25;padding:4px;border-radius:50%;background:#e9deff;animation:float 3s ease-in-out infinite}
      @keyframes float{50%{transform:translateY(-4px)}}@media(prefers-reduced-motion:reduce){.avatar{animation:none}}
      form label{display:grid;gap:3px;margin:8px 0} input,select{width:100%;padding:6px;border:1px solid #c9c5d4;border-radius:8px;background:white;color:#202634}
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
        <strong>내 핏 프로필</strong>
        <label>편하게 입는 상의 어깨너비 (cm)<input name="reference" type="number" min="20" max="100" step="0.1" required></label>
        <label>선호 핏<select name="fit"><option value="neat">기본핏</option><option value="relaxed">여유핏</option><option value="oversized">오버핏</option></select></label>
        <label>내 캐릭터<select name="avatar"><option>👩🏻</option><option>👩🏽</option><option>👨🏻</option><option>👨🏽</option><option>🧑🏻‍🦱</option><option>🧑🏽‍🦱</option><option>🧑🏻‍🦰</option></select></label>
        <button type="submit" class="primary">저장</button>
      </form>
      <div class="controls"><span class="avatar" aria-hidden="true"></span><button type="button" class="pick primary">상품 선택</button><button type="button" class="settings" aria-expanded="false">내 핏</button></div>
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
  const defaults = { reference: null, fit: 'relaxed', avatar: '👩🏻' };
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
    form.elements.avatar.value = profile.avatar;
    first('.avatar').textContent = profile.avatar;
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
    profile = { reference: form.elements.reference.valueAsNumber, fit: form.elements.fit.value,
      avatar: form.elements.avatar.value };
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
    if (!form.hidden) form.elements.reference.focus();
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
