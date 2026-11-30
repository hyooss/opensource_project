(() => {
  const ranges = { neat: [-1, 1], relaxed: [1, 3], oversized: [3, 6] };
  const fits = { neat: '기본핏', relaxed: '여유핏', oversized: '오버핏' };

  function evaluate(reference, shoulder, fit) {
    const range = ranges[fit];
    if (!range || !Number.isFinite(reference) || !Number.isFinite(shoulder)) return null;
    const delta = Math.round((shoulder - reference) * 100) / 100;
    return { delta, matches: delta >= range[0] && delta <= range[1] };
  }

  function dialogue({ size, fit, delta, matches }) {
    const comparison = delta === 0 ? '같아' : `${Math.abs(delta)}cm ${delta > 0 ? '넓어' : '좁아'}`;
    return `${matches ? '이거 입고 싶어! ' : ''}${size} 사이즈는 네가 편하게 입는 셔츠와 비교하면 어깨가 ${comparison}. ${fits[fit]} 조건${matches ? '에 맞아' : '에서 벗어나'}.`;
  }

  const fields = {
    shoulder: ['어깨', 'width'], chest: ['가슴', 'flat'], sleeve: ['소매', 'length'],
    topLength: ['상의 총장', 'length'], waist: ['허리', 'flat'], hip: ['엉덩이', 'flat'],
    thigh: ['허벅지', 'flat'], rise: ['밑위', 'length'], inseam: ['인심', 'length'],
    bottomLength: ['바지 총장', 'length']
  };
  const categoryFields = { top: ['shoulder', 'chest', 'sleeve', 'topLength'],
    bottom: ['waist', 'hip', 'thigh', 'rise', 'inseam', 'bottomLength'] };
  const ease = { chest: [8, 12], waist: [2, 5], hip: [4, 8], thigh: [2, 5] };

  function compare(row, category, profile) {
    const facts = [];
    const missing = [];
    for (const key of categoryFields[category] ?? []) {
      const measurement = row?.[key];
      const garment = profile.garment?.[key] ?? (key === 'shoulder' ? profile.reference : null);
      const bodyKey = key === 'sleeve' ? 'arm' : key;
      const body = profile.measures?.[bodyKey];
      const [label, kind] = fields[key];
      const useGarment = Number.isFinite(garment);
      if (!useGarment && !Number.isFinite(body)) continue;
      if (!measurement || (key === 'sleeve' && !row.shoulder)) { missing.push(label); continue; }
      const base = useGarment ? garment : body;
      const flat = kind === 'flat';
      const measured = flat
        ? measurement.unit === 'circumference' ? measurement.cm / (useGarment ? 2 : 1) :
          measurement.cm * (useGarment ? 1 : 2)
        : measurement.cm;
      const delta = Math.round((measured - base) * 100) / 100;
      const shift = { neat: 0, relaxed: 3, oversized: 7 }[profile.fit] ?? 0;
      const interval = useGarment
        ? (key === 'shoulder' || flat ? ranges[profile.fit] ?? ranges.neat : [-2, 2])
        : flat ? [ease[key][0] + shift, ease[key][1] + shift]
        : key === 'shoulder' ? [0, 2 + shift] : [-2, 2];
      const offset = delta < interval[0] ? delta - interval[0] : delta > interval[1] ? delta - interval[1] : 0;
      facts.push({ key, label, delta, measured, base, offset, useGarment,
        unit: flat ? (useGarment ? '단면' : '둘레 환산') : '길이', raw: measurement.cm,
        doubled: flat && !useGarment && measurement.unit === 'flat' });
    }
    const score = facts.reduce((total, fact) => total + Math.abs(fact.offset), 0);
    return { facts, missing, score, matches: facts.length > 0 && score === 0 };
  }

  function sizeParts(label) {
    const parts = (label || '').split(' · ');
    const variant = parts.length > 1 && /^(?:숏|기본|롱|SHORT|REGULAR|LONG|1\d{2})$/i.test(parts.at(-1))
      ? parts.pop() : '';
    return { size: parts.join(' · '), variant };
  }

  function recommend(product, size, profile) {
    const current = compare(product.sizes.get(size), product.category, profile);
    const keys = current.facts.map(fact => fact.key).join(',');
    const { variant } = sizeParts(size);
    const alternatives = [...product.sizes].filter(([label]) => label !== size)
      .map(([label, row]) => ({ size: label, ...compare(row, product.category, profile) }))
      .filter(candidate => candidate.facts.map(fact => fact.key).join(',') === keys &&
        candidate.facts.length && candidate.score < current.score)
      .sort((a, b) => {
        const sameLength = label => variant && sizeParts(label).variant === variant ? 1 : 0;
        return sameLength(b.size) - sameLength(a.size) || a.score - b.score;
      });
    return { ...current, alternative: alternatives[0] };
  }

  function bestSize(product, active, profile) {
    if (!product) return '';
    const variant = sizeParts(active).variant;
    const candidates = [...product.sizes].map(([label, row]) => ({
      label, ...compare(row, product.category, profile)
    })).filter(candidate => candidate.facts.length);
    const sameLength = variant ? candidates.filter(candidate => sizeParts(candidate.label).variant === variant) : [];
    const pool = sameLength.length ? sameLength : candidates;
    pool.sort((a, b) => b.facts.length - a.facts.length || a.score - b.score ||
      Number(b.label === active) - Number(a.label === active));
    return pool[0]?.label ?? '';
  }

  function fitSummary(size, result) {
    const alt = result.alternative;
    const opening = result.matches ? `이거 입고 싶어! ${size} 사이즈가 원하는 핏에 가까워 보여.`
      : alt ? `${alt.size} 사이즈가 원하는 핏에 더 가까워 보여.` +
          (sizeParts(size).variant && sizeParts(alt.size).variant !== sizeParts(size).variant
            ? ' 기장 옵션도 달라서 총장을 확인해줘.' : '')
        : `${size} 사이즈는 네가 원하는 핏과 조금 다를 수 있어.`;
    const outside = result.facts.filter(fact => fact.offset)
      .sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset)).slice(0, 2);
    if (!outside.length) return opening;
    const groups = new Map();
    for (const fact of outside) {
      const length = fields[fact.key][1] === 'length';
      const description = length ? (fact.offset < 0 ? '조금 짧을 수 있어' : '조금 길 수 있어')
        : fact.offset < 0 ? '조금 타이트할 수 있어' : '원하는 것보다 넉넉할 수 있어';
      if (!groups.has(description)) groups.set(description, []);
      groups.get(description).push(fact.label);
    }
    const reason = [...groups].map(([description, labels]) =>
      `${labels.join('랑 ')} 쪽이 ${description}`).join('. ');
    const goodLength = result.facts.find(fact => !fact.offset && fields[fact.key][1] === 'length');
    return `${opening} ${size} 사이즈는 ${reason}.` +
      (goodLength ? ` ${goodLength.label} 길이는 괜찮아 보여.` : '');
  }

  const voices = {
    kind: { label: '다정', prompt: '따뜻하고 부드러운 친구처럼 말해.',
      example: 'M은 허벅지가 살짝 타이트할 수 있어. 편하게 입고 싶으면 L이 더 잘 맞을 것 같아.' },
    blunt: { label: '팩폭', prompt: '결론과 옷의 핏을 짧고 솔직하게 전해. 사람이나 체형을 평가하지 마.',
      example: 'M은 허벅지 쪽이 타이트할 수 있어. 여유핏 원하면 L이야.' },
    lively: { label: '발랄', prompt: '밝고 경쾌한 친구처럼 말해. 판단의 확실성을 과장하지 마.',
      example: '오, 여유핏이면 L이야! M은 허벅지 쪽이 살짝 타이트할 수 있거든!' }
  };

  function voiceSummary(summary, voice) {
    if (voice === 'blunt') return summary
      .replace('사이즈가 원하는 핏에 가까워 보여.', '사이즈를 추천해.')
      .replace('사이즈가 원하는 핏에 더 가까워 보여.', '사이즈가 더 맞는 선택이야.')
      .replace('네가 원하는 핏과 조금 다를 수 있어.', '원하는 핏과 차이가 날 수 있어.');
    if (voice === 'lively') {
      const opening = '이거 입고 싶어!';
      return summary.startsWith(opening)
        ? opening + ' 오,' + summary.slice(opening.length)
        : '오, ' + summary;
    }
    return summary;
  }

  globalThis.FitBuddyFit = { evaluate, dialogue, fits, ranges, fields, categoryFields, compare, recommend, fitSummary, voices, voiceSummary, sizeParts, bestSize };
})();
