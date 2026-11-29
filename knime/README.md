# KNIME 실측 검증

1. **CSV Reader**에서 `fit-cases.csv`를 읽는다. `reference_cm`과 `shoulder_cm`을 숫자로 읽고, 비어 있는 실측은 결측값으로 유지한다.
2. **Math Formula**에서 `round(($shoulder_cm$ - $reference_cm$) * 100) / 100`을 계산해 `delta` 열을 만든다.
3. **Rule Engine**에서 아래 규칙을 적용해 `actual` 열을 만든다.

```
MISSING $shoulder_cm$ => "unknown"
$fit$ = "neat" AND $delta$ >= -1 AND $delta$ <= 1 => "match"
$fit$ = "relaxed" AND $delta$ >= 1 AND $delta$ <= 3 => "match"
$fit$ = "oversized" AND $delta$ >= 3 AND $delta$ <= 6 => "match"
TRUE => "different"
```

4. 두 번째 **Rule Engine**에서 `$expected$ = $actual$ => "PASS"`와 `TRUE => "FAIL"`로 `verification` 열을 만든다. 결과는 7행 모두 PASS가 목표다.

이 폴더에는 검증 입력과 구성 순서가 들어 있다. KNIME 데스크톱에서 워크플로를 실행한 결과는 포함하지 않는다.
