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
    return `${matches ? '이거 입고 싶어! ' : ''}${size} 사이즈는 네가 편하게 입는 셔츠와 비교하면 어깨가 ${comparison}. ${fits[fit]} 조건에 ${matches ? '맞아' : '벗어나'}.`.replace('조건에 벗어나', '조건에서 벗어나');
  }

  globalThis.FitBuddyFit = { evaluate, dialogue, fits, ranges };
})();
