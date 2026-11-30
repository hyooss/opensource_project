# KNIME 부위별 핏 검증

`fit-parts.csv`에는 예시 바지와 무신사 셔츠 실측 검증 행이 있다. `source_name`은 원본 표시명, `part`는 프로그램의 표준 부위명, `source_unit`은 치수 종류다. 범위는 프로그램에서 사용하는 시연 규칙이다.

1. **CSV Reader**로 파일을 읽는다. `input_cm`과 `reference_cm`은 숫자로 읽고 빈 인심은 결측값으로 유지한다.
2. **Rule Engine**으로 아래 규칙을 적용해 `conversion` 열을 추가한다.

```
$source_unit$ = "flat" AND $reference_kind$ = "body" => 2.0
$source_unit$ = "circumference" AND $reference_kind$ = "garment" => 0.5
TRUE => 1.0
```

3. **Math Formula**에서 `round(($input_cm$ * $conversion$ - $reference_cm$) * 100) / 100`을 계산해 `delta`를 만든다.
4. **Rule Engine**에서 `actual` 열을 만든다.

```
MISSING $input_cm$ => "unknown"
$delta$ < $allowed_min$ => "tight"
$delta$ > $allowed_max$ => "loose"
TRUE => "match"
```

5. 두 번째 **Rule Engine**에서 `$expected$ = $actual$ => "PASS"`, `TRUE => "FAIL"`로 `verification` 열을 만든다. 각 사이즈에서 같은 부위끼리 비교해 65가 예시 바지의 허리와 허벅지 조건을 충족하는지 확인한다.

[FitBuddy-KNIME.knwf](FitBuddy-KNIME.knwf)를 KNIME Analytics Platform에서 가져오면 입력 CSV가 함께 열린다. 전체 노드를 실행한 뒤 마지막 Rule Engine의 출력에서 `verification` 열을 확인한다. CSV Writer는 워크플로의 `data/fit-results.csv`에 결과를 저장한다. KNIME 5.4.4에서 실행한 [결과 CSV](fit-results.csv)의 10행이 모두 PASS였다. JavaScript 판정은 `node checks/fit.cjs`로 별도로 검증할 수 있다.
