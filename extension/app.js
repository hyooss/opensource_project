(() => {
  const catalog = globalThis.FitBuddyCatalog;
  const fit = globalThis.FitBuddyFit;
  const body = globalThis.FitBuddyBody;
  const runtime = globalThis.chrome?.runtime;
  const storage = runtime?.id && chrome.storage?.local;
  // The extension owns the overlay when it is installed on the demo page.
  if (!runtime?.id && !document.body.hasAttribute('data-standalone')) return;
  if (!catalog.read() && !catalog.supported()) return;

  if (document.querySelector('fit-buddy')) return;
  const host = document.createElement('fit-buddy');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host{all:initial;position:fixed;inset:auto var(--dock-right,24px) var(--dock-bottom,24px) auto;z-index:2147483647;color:#202634;font:15px/1.5 system-ui,sans-serif}
      *{box-sizing:border-box}[hidden]{display:none!important}
      .widget{width:min(380px,calc(100vw - 48px));display:grid;gap:10px;justify-items:end}
      .card,.speech{width:100%;background:#fff;border:1px solid #dddbea;border-radius:20px;padding:16px;box-shadow:0 12px 35px #24204030;overflow-wrap:anywhere}
      .speech{background:#f5efff;border-color:#d7c8f5;max-height:min(48vh,430px);overflow:auto;overscroll-behavior:contain}
      .review-counts{font-weight:650;margin-bottom:5px}
      @media(max-width:600px){:host{inset:auto 10px 10px auto}.widget{width:min(330px,calc(100vw - 20px));gap:6px}
      .speech{max-height:40vh;padding:10px}.sizes{max-height:74px;overflow:auto}.sizes button{padding:4px 8px}.controls{gap:5px}} .card strong{display:block;margin-bottom:8px}
      button,input,select{font:inherit} button{cursor:pointer;border:1px solid #dcd6ef;border-radius:10px;background:#fff;color:#25203c;padding:7px 11px}
      button:hover{background:#eee7ff} button:focus-visible{outline:3px solid #7951d6;outline-offset:2px}
      .primary{background:#633cbb;color:white;border-color:#633cbb}.primary:hover{background:#4f289e}
      .avatar-open{padding:0;border:0;border-radius:50%;height:43px;background:transparent}
      .appearance[open]{position:fixed;inset:0;margin:auto;width:min(520px,calc(100vw - 20px));max-height:calc(100dvh - 20px);border:0;color:#202634;overflow:auto}
      .appearance::backdrop{background:#24184966}
      :host([data-appearance]) .avatar-stage{height:200px}
      :host([data-appearance]) .avatar-stage .avatar{transform:scale(3.5)}
      form .character-fields{display:none}
      .voice-options{display:flex;flex-wrap:wrap;gap:8px}
      .voice-options [aria-pressed=true]{background:#eee4ff;border-color:#633cbb}
      .voice-example{margin:8px 0 0;color:#514466}
      .appearance-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
      .controls{width:100%;display:flex;align-items:center;gap:8px;padding:6px;background:white;border-radius:28px;box-shadow:0 8px 25px #24184940}
      .controls .pick,.controls .settings{flex:1;min-width:0;overflow-wrap:anywhere}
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
      .profile-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}
      fieldset{padding:8px 0;margin:8px 0 0;border:0;border-top:1px solid #e5dfed;min-width:0}
      legend{font-weight:650;padding:0 5px 0 0}
      .rotate{font-size:12px;padding:3px 7px}
      .body-caption{min-height:1.2em;color:#514466}
      .avatar-tools{display:flex;align-items:center;justify-content:space-between}
      label.check{display:flex;align-items:center;gap:8px} .check input{width:auto}
      .avatar-preview{animation:none}
      [data-face=soft] .portrait-face{inset-inline:13px}
      [data-face=square] .portrait-face{border-radius:27%;inset-inline:11px}
      .body-edit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;height:270px}
      .body-model,.body-measures{height:100%;min-width:0;min-height:0}
      .body-model{display:grid;grid-template-rows:minmax(0,1fr) auto;gap:6px}
      .body-measures{overflow-y:auto;overflow-x:hidden;padding:0 5px 0 1px;scrollbar-gutter:stable}
      form input,form select{min-width:0;max-width:100%}
      .measure-pair{margin-bottom:4px}.measure-pair label{font-size:12px;margin:0}
      .measure-pair input[type=range]{padding:0;height:12px;accent-color:#633cbb}
      .avatar-stage{height:112px;display:grid;place-items:center;border-radius:16px;background:radial-gradient(#fff,#eee3ff)}
      .avatar-stage .avatar{transform:scale(2.1)}
      .avatar-tabs,.avatar-options{display:grid;gap:5px;margin-top:7px;grid-template-columns:repeat(4,minmax(0,1fr))}
      .avatar-options{grid-template-columns:repeat(3,minmax(0,1fr))}
      .avatar-option{display:grid;justify-items:center;gap:4px;font-size:11px;padding:4px}
      .avatar-tabs button{font-size:12px;padding:5px 2px}
      .avatar-tabs button[aria-pressed=true],.avatar-option[aria-pressed=true]{background:#eee4ff;border-color:#7651c7}
      h4{margin:9px 0 1px;font-size:13px}
      .evidence[hidden]{display:none}
      .review-panel{border-top:1px solid #dcd2ec;margin-top:9px;padding-top:7px;font-size:12px;color:#453755}
      .review-panel p{margin:3px 0}.review-panel strong{display:block}
      .product-link{display:inline-block;margin-top:7px;font-size:13px;color:#5733a1}
      .sizes{width:100%;display:flex;justify-content:flex-start;flex-wrap:wrap;gap:5px;max-height:120px;overflow:auto}.sizes:empty{display:none}.size-group{display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:flex-start;width:100%}.widget .sizes button[data-recommended=true]{background:#eee3ff;border-color:#a984e4;color:#48277c}
      .sizes button[data-recommended=true][aria-pressed=true]{outline:2px solid #633cbb;outline-offset:-2px}
      .sizes button[data-recommended=true]::after{content:'추천';margin-left:5px;font-size:10px;font-weight:700}
      .size-group>span{font-size:12px;margin-right:4px}
      .sizes button{min-width:54px;max-width:100%;overflow-wrap:anywhere}.sizes button[aria-pressed=true]{border-color:#633cbb;box-shadow:inset 0 0 0 1px #633cbb}
      .hint{display:block;color:#514466;font-size:12px;margin-top:5px}
      .card-mark{position:fixed;pointer-events:none;border:3px solid #845bc7;border-radius:8px;box-shadow:0 0 0 4px #e6d7ffa0}
      .product-title:empty{display:none}.clear-card{float:right;padding:2px 6px;font-size:11px;margin:0 0 3px 5px}
      .body-preview{width:100%;height:100%;cursor:grab;touch-action:pan-y;object-fit:contain;background:#f8f5fc;border-radius:12px}
      .product-title{display:block;font-weight:750;margin-bottom:5px}.evidence{margin:7px 0 0;padding-left:17px;font-size:12px;color:#514466}
      .overlay{position:fixed;inset:0;background:#24184944;cursor:crosshair;touch-action:none}
      .selection{position:absolute;border:2px solid #ac82ff;background:#a282ff33;pointer-events:none}
      .instruction{position:absolute;top:16px;left:50%;transform:translateX(-50%);background:#25203c;color:white;padding:9px 15px;border-radius:99px;pointer-events:none}
    </style>
    <section class="widget" aria-label="핏버디" hidden>
      <div class="speech" role="status" hidden><button type="button" class="clear-card" hidden>선택 해제</button><strong class="product-title"></strong><span class="message"></span><ul class="evidence"></ul><small class="hint source"></small><div class="review-panel" hidden></div><a class="product-link" target="_blank" rel="noopener" hidden>상품 상세에서 확인</a></div>
      <div class="sizes" aria-label="핏을 확인할 사이즈"></div>
      <form class="card" hidden>
        <strong>내 체형</strong>
        <div class="profile-grid">
          <label>키 (cm)<input name="height" type="number" min="100" max="230" step="0.1" placeholder="170" required></label>
          <label>몸무게 (kg)<input name="weight" type="number" min="25" max="250" step="0.1" placeholder="65" required></label>
        </div>
        <fieldset>
          <legend>내 몸 치수</legend>
          <div class="body-edit">
            <div class="body-model"><canvas class="body-preview" width="220" height="310" aria-label="회전 가능한 전체 체형"></canvas>
            <button type="button" class="rotate">45° 돌려 보기</button></div>
            <div class="body-measures" aria-label="부위별 신체 치수"></div>
          </div>
          <small class="hint body-caption"></small>
          <small class="hint">키와 몸무게로 비율을 바꾼 예시 모델이야. 실제 신체 치수는 직접 확인해줘.</small>
        </fieldset>
        <fieldset class="character-fields">
          <legend>캐릭터 꾸미기</legend>
          <label>친구 이름<input name="buddyName" maxlength="20" placeholder="예: 보리"></label>
          <div class="avatar-stage"><span class="avatar avatar-preview" aria-label="캐릭터 미리보기" role="img"></span></div>
          <div class="avatar-tabs" aria-label="꾸미기 항목"></div>
          <div class="avatar-options"></div>
          <div hidden>
            <select name="style"><option value="short"></option><option value="long"></option><option value="wavy"></option></select>
            <select name="hair"><option value="dark"></option><option value="brown"></option><option value="amber"></option></select>
            <select name="skin"><option value="light"></option><option value="tan"></option><option value="deep"></option></select>
            <select name="outfit"><option value="lilac"></option><option value="mint"></option><option value="navy"></option></select>
            <select name="face"><option value="round"></option><option value="soft"></option><option value="square"></option></select>
            <input name="glasses" type="checkbox">
          </div>
        </fieldset>
        <fieldset>
          <legend>이미 잘 맞는 옷의 치수</legend>
          <label>선호 핏<select name="fit"><option value="neat">기본핏</option><option value="relaxed">여유핏</option><option value="oversized">오버핏</option></select></label>
          <small class="hint">옷을 평평하게 놓고 잰 값이야. 아는 치수만 적으면 돼.</small>
          <h4>잘 맞는 상의</h4>
          <div class="garment-top profile-grid">
            <label>상의 어깨너비 (cm)<input name="reference" type="number" min="20" max="100" step="0.1" placeholder="예: 47"></label>
          </div>
          <h4>잘 맞는 바지</h4>
          <div class="garment-bottom profile-grid"></div>
        </fieldset>
        <button type="submit" class="primary">프로필 저장</button>
      </form>
      <div class="controls"><button type="button" class="avatar-open" aria-label="캐릭터 꾸미기"><span class="avatar floating-avatar" aria-hidden="true"></span></button><button type="button" class="pick primary">상품 선택</button><button type="button" class="settings" aria-expanded="false">내 체형</button></div>
      <dialog class="card appearance" aria-labelledby="buddy-title">
        <h2 id="buddy-title">쇼핑 친구를 만들어 볼까?</h2>
        <fieldset>
          <legend>말투</legend>
          <div class="voice-options"><button type="button" class="blunt-toggle" aria-pressed="false">팩폭</button></div>
          <p class="voice-example" aria-live="polite"></p>
        </fieldset>
        <div class="appearance-actions"><button type="button" class="primary save-buddy">친구 저장</button><button type="button" class="skip-buddy">기본 친구로 시작</button></div>
      </dialog>
    </section>
    <div class="card-mark" hidden></div>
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
  const defaults = { ...body.defaults, height: null, weight: null, reference: null, fit: 'relaxed', voice: '' };
  let profile = defaults;
  let current = null;
  let manualSize = '';
  let lastPath = '';
  let lastSiteSize = '';
  let signature = '';
  let renderedSizes = '';
  let revision = 0;
  let pointer = null;
  let inspected = false;
  let selectedCard = null;
  let productData = null;
  let fetchSequence = 0;
  let automaticBusy = false;
  let automaticSeen = new Set();
  let detailRequested = '';
  let detailStatus = '';
  let selectionNotice = '';
  const mark = first('.card-mark');
  const reviews = globalThis.FitBuddyReviews;
  let reviewKey = '';
  let activeReviews = null;
  let overallReviews = null;
  const zigzagReviews = new Map();
  const reviewPanel = first('.review-panel');

  async function load() {
    try {
      const result = storage ? (await storage.get('profile')).profile :
        JSON.parse(localStorage.getItem('fit-buddy-profile') || 'null');
      if (result) profile = { ...defaults, ...result };
    } catch { /* The profile can still be used for this tab. */ }
    syncProfile();
    refresh();
    if (!profile.buddyReady && !current?.demo && !document.hidden) openBuddy();
  }

  function syncProfile() {
    form.elements.reference.value = profile.reference ?? '';
    form.elements.fit.value = profile.fit;
    editor.load(profile);
    form.elements.buddyName.value = profile.buddyName ?? '';
    first('.avatar-open').title = profile.buddyName ? profile.buddyName + ' 꾸미기' : '캐릭터 꾸미기';
    body.avatar(first('.floating-avatar'), profile);
  }

  function show(message, source = '', result = null) {
    first('.clear-card').hidden = !selectedCard;
    first('.product-title').textContent = message && selectedCard ? selectedCard.title : '';
    first('.message').textContent = message;
    first('.source').textContent = source;
    first('.source').hidden = !source;
    const evidence = first('.evidence');
    const lines = result?.facts.map(fact => {
      const origin = fact.useGarment ? '기준 옷' : '내 몸';
      const measured = fact.doubled ? `${fact.raw} × 2 = ${fact.measured}` : fact.measured;
      const gap = fact.delta > 0 ? '+' + fact.delta : fact.delta;
      return `${fact.label} · ${origin} ${fact.base}cm / 상품 ${measured}cm (${gap}cm, ${fact.unit})`;
    }) ?? [];
    const row = current?.sizes.get(manualSize || current.selected);
    if (result && !result.facts.length && row) {
      for (const [key, value] of Object.entries(row)) {
        if (!value.cm) continue;
        const label = fit.fields[key]?.[0];
        if (label) lines.push(`${label} ${value.cm}cm${value.unit === 'flat' ? ' (단면)' : ''}`);
      }
    }
    for (const [key, value] of Object.entries(row?.unverified ?? {})) {
      lines.push(`${fit.fields[key][0]} ${value}cm · 단면/둘레 표기가 없어 판정 보류`);
    }
    const missing = result?.missing.filter(label => !Object.keys(row?.unverified ?? {}).some(key => fit.fields[key][0] === label));
    if (missing?.length) lines.push('상품 실측 없음 · ' + missing.join(', '));
    evidence.replaceChildren(...lines.map(line => {
      const item = document.createElement('li');
      item.textContent = line;
      return item;
    }));
    evidence.hidden = !lines.length;
    speech.hidden = !message;
    const link = first('.product-link');
    link.hidden = !selectedCard?.url || !message || message.includes('불러오는 중');
    if (selectedCard?.url) link.href = selectedCard.url;
    updateReviews();
    positionMark();
  }

  function updateReviews() {
    const size = manualSize || current?.selected || '';
    if (!current || speech.hidden || current.demo || (selectedCard && !productData)) {
      reviewPanel.hidden = true;
      reviewKey = '';
      return;
    }
    const product = current;
    const reviewId = product.id + ':' + size;
    if (product.site === 'musinsa' && overallReviews?.id !== product.id) {
      const state = { id: product.id, rows: null };
      overallReviews = state;
      reviews.fetchMusinsa(product).then(rows => {
        if (overallReviews !== state) return;
        state.rows = rows;
        updateReviews();
      });
    }
    if (size && product.site === 'musinsa' && activeReviews?.id !== reviewId) {
      const state = { id: reviewId, rows: null };
      activeReviews = state;
      reviews.fetchMusinsa(product, size).then(rows => {
        if (activeReviews !== state) return;
        state.rows = rows;
        updateReviews();
      });
    }
    let zigzag;
    if (product.site === 'zigzag' && runtime?.id) {
      zigzag = zigzagReviews.get(product.id);
      if (!zigzag) {
        zigzag = { rows: null };
        const state = zigzag;
        zigzagReviews.set(product.id, state);
        if (zigzagReviews.size > 16) zigzagReviews.delete(zigzagReviews.keys().next().value);
        runtime.sendMessage({ type: 'fit-zigzag-reviews', id: product.id }).then(data => {
          state.rows = (data?.rows ?? []).map(row => reviews.record(row.text, row.option, row.body)).filter(Boolean);
          state.rows.total = data?.total;
          updateReviews();
        }, () => { state.rows = []; updateReviews(); });
      }
    }
    const remote = product.site === 'musinsa' && activeReviews?.id === reviewId ? activeReviews.rows : zigzag?.rows;
    const visible = catalog.visibleReviews(product);
    const rows = remote?.length ? remote : visible;
    if (remote?.total !== undefined) rows.total = remote.total;
    if (remote?.sizeTotal !== undefined) rows.sizeTotal = remote.sizeTotal;
    if (remote?.ai) rows.ai = remote.ai;
    if (rows.total == null) rows.total = visible.total;
    const overall = product.site === 'musinsa' && overallReviews?.id === product.id ? overallReviews.rows : zigzag ? zigzag.rows : visible;
    const result = reviews.overview(rows, size, profile, overall?.length ? overall : visible);
    if (remote === null) {
      result.similar = '선택한 사이즈의 공개 후기를 불러오는 중이야.';
      result.selected = result.similar;
    }
    if (overall === null) result.overall = '상품 전체 후기 표본을 불러오는 중이야.';
    const key = JSON.stringify([current.id, size, result]);
    if (key === reviewKey) return;
    reviewKey = key;
    reviewPanel.replaceChildren();
    if (result.counts) {
      const counts = document.createElement('p');
      counts.className = 'review-counts';
      counts.textContent = result.counts;
      reviewPanel.append(counts);
    }
    for (const [heading, detail] of [
      ['선택한 사이즈의 착용 후기', result.selected],
      ['나와 비슷한 체형의 후기', result.similar],
      ['전체 요약', result.ai ? '' : result.overall]
    ]) {
      const line = document.createElement('p');
      const title = document.createElement('strong');
      title.textContent = heading;
      line.append(title, detail);
      reviewPanel.append(line);
    }
    if (result.ai) {
      for (const [label, text] of [['좋았던 점', result.ai.positive], ['참고할 점', result.ai.negative]]) {
        if (!text) continue;
        const line = document.createElement('p');
        const sentences = text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
        line.textContent = label + ' · ' + sentences.slice(0, 240);
        reviewPanel.append(line);
      }
      const attribution = document.createElement('small');
      attribution.textContent = '무신사 제공';
      reviewPanel.append(attribution);
    }
    reviewPanel.hidden = false;
  }

  const dialogueCache = new Map();

  async function answer(explicit) {
    const responseId = ++revision;
    if (!current || (selectedCard && !productData)) {
      if (explicit && !selectedCard) show('상품 사진을 네모로 감싸줘.');
      return;
    }
    const size = manualSize || current.selected;
    if (!current.sizes.size) {
      if (explicit) show(selectedCard
        ? '상품은 찾았지만 미리보기에서 실측을 읽지 못했어. 상세에서 사이즈 안내를 확인해줘.'
        : '이 상품의 실측을 확인할 수 없어. 상세에 보이는 실측표가 이미지이거나 읽을 수 없는 형식일 수 있어.');
      return;
    }
    if (!size) {
      if (explicit) show('어떤 사이즈를 볼까? 아래에서 골라줘.');
      return;
    }
    const result = fit.recommend(current, size, profile);
    if (!result.facts.length) {
      if (explicit) show('비교할 수 있는 부위가 없어. 내 체형 또는 기준 옷 치수와 상품 실측을 확인해줘.', '', result);
      return;
    }
    if (!explicit && (!result.matches || result.missing.length)) return;
    const source = current.demo ? '예시 데이터' : catalog.label(current.site) + ' 상품 실측';
    const summary = fit.fitSummary(size, result);
    if (profile.voice !== 'blunt') {
      show(summary, source, result);
      return;
    }
    const fallback = fit.voiceSummary(summary, profile.voice);
    if (location.protocol === 'file:') {
      show(fallback, source, result);
      return;
    }
    const facts = { size, fit: profile.fit, summary, voice: profile.voice };
    const key = JSON.stringify(facts);
    let entry = dialogueCache.get(key);
    if (entry?.text) {
      show(entry.text, `${source} · Gemini`, result);
      return;
    }
    show(fallback, `${source} · 말투 적용 중…`, result);
    if (!entry) {
      entry = {};
      const request = runtime?.id
        ? runtime.sendMessage({ type: 'fit-dialogue', facts })
        : fetch('/api/dialogue', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: key, signal: AbortSignal.timeout(14000) }).then(value => value.json());
      entry.pending = request.catch(() => null).then(response => {
        if (response?.text) entry.text = response.text;
        else if (dialogueCache.get(key) === entry) dialogueCache.delete(key);
      });
      dialogueCache.set(key, entry);
      if (dialogueCache.size > 100) dialogueCache.delete(dialogueCache.keys().next().value);
    }
    await entry.pending;
    if (revision === responseId) {
      show(entry.text || fallback, entry.text ? `${source} · Gemini` : source, result);
    }
  }

  function positionMark() {
    const element = selectedCard?.element;
    const rect = element?.isConnected && element.getBoundingClientRect();
    mark.hidden = !rect || rect.bottom <= 0 || rect.top >= innerHeight || !overlay.hidden;
    if (!mark.hidden) Object.assign(mark.style, { left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px' });
    let right = 24, bottom = 24;
    if (rect && !mark.hidden && form.hidden) {
      const panelWidth = widget.getBoundingClientRect().width;
      if (innerWidth - rect.right > panelWidth + 28) right = innerWidth - rect.right - panelWidth - 12;
      else if (rect.left > panelWidth + 28) right = innerWidth - rect.left + 12;
      if (right !== 24) bottom = Math.max(24, Math.min(innerHeight - widget.offsetHeight - 12,
        innerHeight - rect.bottom));
    }
    host.style.setProperty('--dock-right', right + 'px');
    host.style.setProperty('--dock-bottom', bottom + 'px');
  }

  function refresh() {
    const detailId = catalog.getId(location.href);
    const page = detailId ? location.hostname + ':' + detailId : location.pathname + location.search;
    if (page !== lastPath) {
      lastPath = page;
      selectedCard = null;
      productData = null;
      manualSize = '';
      inspected = false;
      lastSiteSize = '';
      automaticSeen = new Set();
      detailRequested = '';
      detailStatus = '';
      selectionNotice = '';
      current = null;
      activeReviews = null;
      overallReviews = null;
      fetchSequence++;
      revision++;
      signature = '';
      show('');
    }
    const detail = selectedCard ? null : catalog.read(productData);
    const siteSize = detail?.selected ?? '';
    if (siteSize !== lastSiteSize) {
      if (siteSize && current?.id === detail?.id) {
        inspected = true;
        manualSize = '';
      }
      lastSiteSize = siteSize;
    }
    const zigSizeTab = new URLSearchParams(location.search).get('tab') === 'size';
    const detailKey = detail && detail.id + ':' + (detail.site === 'zigzag' && zigSizeTab ? 'size' : 'detail');
    if (detail && !detail.demo && !productData?.sizes.size &&
        (detail.site === 'musinsa' || !detail.sizes.size) && detailRequested !== detailKey) {
      detailRequested = detailKey;
      detailStatus = 'loading';
      const requestedPage = lastPath;
      const requestedKey = detailKey;
      const requestedSelection = fetchSequence;
      const query = detail.site === 'musinsa' ? catalog.lookup(detail) :
        zigSizeTab ? catalog.readRendered() : catalog.readRendered().then(data =>
          data?.sizes.size ? data : catalog.lookupSelected(detail).then(fallback => fallback ?? data));
      query.then(data => {
        if (lastPath !== requestedPage || detailRequested !== requestedKey || fetchSequence !== requestedSelection) return;
        detailStatus = data?.sizes.size ? 'ready' : 'failed';
        if (data) productData = data;
        refresh();
      }, () => {
        if (lastPath !== requestedPage || detailRequested !== requestedKey || fetchSequence !== requestedSelection) return;
        detailStatus = 'failed';
        refresh();
      });
    }
    if (detail?.sizes.size) {
      detailStatus = 'ready';
      if (detail.site === 'zigzag') {
        const previous = productData?.category === detail.category ? productData.sizes : [];
        productData = { ...productData, category: detail.category, sizes: new Map([...previous, ...detail.sizes]) };
      }
    }
    current = selectedCard
      ? { ...selectedCard, selected: '', ...productData, sizes: productData?.sizes ?? new Map() }
      : detail && (productData?.sizes.size
        ? { ...detail, ...productData, sizes: detail.category === productData.category
          ? new Map([...detail.sizes, ...productData.sizes]) : productData.sizes }
        : detail);
    widget.hidden = !current && !catalog.supported();
    positionMark();
    const active = manualSize || siteSize;
    const labels = [...(current?.sizes.keys() ?? [])];
    const recommended = fit.bestSize(current, active, profile);
    const sizeKey = JSON.stringify([labels, active, recommended]);
    if (sizeKey !== renderedSizes) {
      renderedSizes = sizeKey;
      const button = (name, chosen, action, suggested = false) => {
        const element = document.createElement('button');
        element.type = 'button';
        element.textContent = name;
        if (suggested) {
          element.dataset.recommended = 'true';
          element.setAttribute('aria-label', name + ' 추천');
          element.title = '추천';
        }
        element.setAttribute('aria-pressed', String(chosen));
        element.addEventListener('click', action);
        return element;
      };
      const choose = label => {
        manualSize = label;
        inspected = true;
        refresh();
      };
      const variants = new Map();
      for (const label of labels) {
        const { size, variant } = fit.sizeParts(label);
        if (!variants.has(size)) variants.set(size, new Map());
        variants.get(size).set(variant, label);
      }
      if (labels.some(label => fit.sizeParts(label).variant)) {
        const selected = fit.sizeParts(active);
        const group = (name, controls) => {
          const row = document.createElement('div');
          row.className = 'size-group';
          row.setAttribute('role', 'group');
          row.setAttribute('aria-label', name);
          const title = document.createElement('span');
          title.textContent = name;
          row.append(title, ...controls);
          return row;
        };
        const sizeButtons = [...variants].map(([name, lengths]) => button(name, name === selected.size,
          () => choose(lengths.get(selected.variant) ?? lengths.get('기본') ?? lengths.values().next().value),
          Boolean(recommended && name === fit.sizeParts(recommended).size)));
        const lengths = variants.get(selected.size);
        const lengthButtons = [...(lengths ?? [])].filter(([name]) => name).map(([name, label]) =>
          button(name, name === selected.variant, () => choose(label), label === recommended));
        sizes.replaceChildren(group('사이즈', sizeButtons));
        if (lengthButtons.length) sizes.append(group('기장', lengthButtons));
      } else sizes.replaceChildren(...labels.map(label => button(label, label === active, () => choose(label), label === recommended)));
    }
    const key = JSON.stringify([current?.id, active, [...(current?.sizes ?? [])],
      profile.reference, profile.fit, profile.voice, profile.measures, profile.garment, inspected, detailStatus, selectionNotice]);
    if (key === signature) return;
    signature = key;
    revision++;
    show('');
    if (!overlay.hidden) return;
    if (selectionNotice) show(selectionNotice);
    else if (selectedCard && !productData) show('상품을 찾았어. 실측을 불러오는 중이야…');
    else if (detail && !labels.length && detailStatus === 'loading') show('실측을 불러오는 중이야…');
    else if (detail?.site === 'zigzag' && !labels.length && detailStatus === 'failed') {
      show('실측을 자동으로 불러오지 못했어. 사이즈 탭을 열면 실측을 확인할 수 있어.');
    } else if (detail && !labels.length && detailStatus === 'failed') answer(true);
    else answer(inspected);
  }

  async function chooseCard(card) {
    const sequence = ++fetchSequence;
    selectedCard = card;
    selectionNotice = '';
    activeReviews = null;
    overallReviews = null;
    productData = null;
    manualSize = '';
    inspected = true;
    refresh();
    const result = await catalog.lookupSelected(card);
    if (sequence !== fetchSequence || card.id !== selectedCard?.id) return;
    productData = result ?? { sizes: new Map() };
    manualSize = productData.sizes.keys().next().value ?? '';
    signature = '';
    refresh();
  }

  async function scanVisibleCard() {
    const hasMeasures = Number.isFinite(profile.reference) ||
      Object.values(profile.measures ?? {}).some(Number.isFinite) ||
      Object.values(profile.garment ?? {}).some(Number.isFinite);
    if (selectionNotice || !hasMeasures || automaticBusy || automaticSeen.size >= 6 || current || !form.hidden || !overlay.hidden) return;
    const card = catalog.cards().find(candidate => !automaticSeen.has(candidate.id));
    if (!card) return;
    const sequence = fetchSequence;
    automaticSeen.add(card.id);
    automaticBusy = true;
    try {
      const data = await catalog.lookup(card);
      if (!data || sequence !== fetchSequence || selectedCard || current || !overlay.hidden || !form.hidden ||
          !catalog.cards().some(candidate => candidate.id === card.id)) return;
      const matching = [...data.sizes].find(([, row]) => {
        const result = fit.compare(row, data.category, profile);
        return result.matches && result.facts.length >= 2 && !result.missing.length;
      });
      if (!matching) return;
      selectedCard = card;
      productData = data;
      manualSize = matching[0];
      refresh();
    } finally { automaticBusy = false; }
  }

  const appearance = first('.appearance');
  const characterFields = first('.character-fields');
  const fieldsHome = document.createComment('character fields');
  characterFields.before(fieldsHome);
  let draftVoice = '';
  const bluntToggle = first('.blunt-toggle');
  function chooseVoice(voice) {
    draftVoice = voice === 'blunt' ? 'blunt' : '';
    bluntToggle.setAttribute('aria-pressed', String(Boolean(draftVoice)));
    first('.voice-example').textContent = draftVoice ? fit.bluntVoice.example : '기본 핏 요약을 보여줘.';
  }
  bluntToggle.addEventListener('click', () => chooseVoice(draftVoice ? '' : 'blunt'));
  function openBuddy() {
    if (appearance.open) return;
    first('.skip-buddy').textContent = profile.buddyReady ? '닫기' : '기본 친구로 시작';
    chooseVoice(profile.voice);
    first('.voice-options').closest('fieldset').before(characterFields);
    for (const control of characterFields.querySelectorAll('input, select')) control.setAttribute('form', 'fit-buddy-profile');
    host.dataset.appearance = '';
    appearance.showModal();
  }
  form.id = 'fit-buddy-profile';
  appearance.addEventListener('close', () => {
    fieldsHome.after(characterFields);
    delete host.dataset.appearance;
    syncProfile();
  });
  async function saveBuddy(useDefault) {
    const styles = Object.fromEntries(['skin','hair','style','outfit','face','glasses'].map(key => {
      const input = form.elements[key];
      return [key, useDefault ? defaults[key] : key === 'glasses' ? input.checked : input.value];
    }));
    profile = { ...profile, ...styles, buddyReady: true,
      voice: useDefault ? '' : draftVoice,
      buddyName: useDefault ? '' : form.elements.buddyName.value.trim() };
    appearance.close();
    fieldsHome.after(characterFields);
    syncProfile();
    refresh();
    try {
      if (storage) await storage.set({ profile });
      else localStorage.setItem('fit-buddy-profile', JSON.stringify(profile));
    } catch { /* The current profile is already applied. */ }
  }
  first('.avatar-open').addEventListener('click', openBuddy);
  first('.save-buddy').addEventListener('click', () => saveBuddy(false));
  first('.skip-buddy').addEventListener('click', () => profile.buddyReady ? appearance.close() : saveBuddy(true));
  appearance.addEventListener('cancel', event => {
    if (!profile.buddyReady) { event.preventDefault(); saveBuddy(true); }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = editor.values();
    if (!body.validMetrics(values.height, values.weight)) return;
    const reference = form.elements.reference.valueAsNumber;
    profile = { ...profile, ...values, reference: Number.isFinite(reference) ? reference : null,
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
    selectionNotice = '';
    show('');
    overlay.hidden = false;
    positionMark();
  });
  function stopSelection() {
    pointer = null;
    overlay.hidden = true;
    box.hidden = true;
    pick.focus({ preventScroll: true });
    positionMark();
  }
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !overlay.hidden) {
      event.preventDefault();
      event.stopPropagation();
      stopSelection();
      signature = '';
      refresh();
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
    {
      const target = area.width < 10 || area.height < 10 ? {
        left: event.clientX - 2, right: event.clientX + 2,
        top: event.clientY - 2, bottom: event.clientY + 2, width: 4, height: 4
      } : area;
      const card = catalog.cardAt(target);
      if (card) { chooseCard(card); return; }
      if (current && !selectedCard && catalog.imageMatch(current, target)) {
        inspected = true;
        signature = '';
        refresh();
        return;
      }
    }
    if (catalog.getId(location.href) || current?.demo) {
      show('상품 사진 한 장을 네모로 감싸줘.');
      return;
    }
    fetchSequence++;
    selectedCard = null;
    current = null;
    productData = null;
    manualSize = '';
    inspected = false;
    activeReviews = null;
    overallReviews = null;
    selectionNotice = '선택한 영역에서 상품 링크를 찾지 못했어. 카드 한 장을 눌러줘.';
    signature = '';
    refresh();
  });
  overlay.addEventListener('pointercancel', stopSelection);
  document.addEventListener('change', refresh);
  first('.clear-card').addEventListener('click', () => {
    if (selectedCard) automaticSeen.add(selectedCard.id);
    fetchSequence++;
    selectedCard = null;
    productData = null;
    manualSize = '';
    inspected = false;
    detailRequested = '';
    detailStatus = '';
    signature = '';
    refresh();
  });
  window.addEventListener('scroll', positionMark, { passive: true });
  window.addEventListener('resize', positionMark);
  setInterval(refresh, 650);
  setInterval(scanVisibleCard, 2600);
  setInterval(() => { if (!speech.hidden) updateReviews(); }, 2200);
  load();
})();
