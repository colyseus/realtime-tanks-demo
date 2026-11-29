# [P0-A3] 데미지 적용 경로 하나로 + 블록 모서리 NaN

- 담당: Claude
- 선행: P0-A2 머지
- 영역: `server/src/sim/**`, `server/src/game/Block.ts`, `server/test/**`
- 건드리지 말 것: `server/src/schema/**`, `client-*`

## 목표

지금 데미지가 세 군데에서 각각 다른 방식으로 적용된다(총알→탱크, 총알→포탑, 미니언→미니언). 이를 **`applyDamage()` 하나**로 모아서, Phase 1에서 "누가 누구를 때려도" 같은 규칙이 적용되게 한다.

## 하지 말 것

- 새 규칙(방어력, 미니언이 포탑 공격, 포탑 반격 등)을 추가하지 않는다. 지금 규칙을 한 곳으로 모으기만 한다.
- 대상 종류마다 분기하는 거대한 `if/else`를 만들지 않는다. 차이는 대상이 가진 속성(쉴드 유무, 무적 시간, 죽었을 때 할 일)으로 표현한다.

## 스펙

1. `sim/systems/damage.ts`
   ```ts
   type DamageResult = { applied: number; killed: boolean };
   function applyDamage(ctx, target: Damageable, amount: number, source: DamageSource, clock): DamageResult
   ```
   - 순서: 무적 확인 → 쉴드 차감 → 체력 차감 → 0 이하면 사망 처리 → 사망 이벤트를 큐에 넣음
   - 사망 이벤트 처리(점수, 킬러 기록, 미니언 삭제, 포탑 파괴 시 승패)는 `damage.ts` 안의 `resolveDeaths(ctx)`가 틱 끝에 한 번에 한다.
2. `Damageable`은 태그가 붙은 유니온으로 만든다: `{ kind: "tank" | "minion" | "turret", ... }`. `resolveDeaths`의 `switch`는 `never` 검사로 끝낸다. 새 종류를 추가하면 컴파일이 실패해야 한다.
3. 총알→탱크, 총알→포탑, 미니언→미니언 세 곳을 전부 `applyDamage`로 바꾼다.
4. 포탑 파괴 시 `update()` 전체를 `return`으로 빠져나가던 흐름(리뷰 S13)을 없앤다. 승패는 `resolveDeaths`에서 정하고, 그 틱의 나머지 처리는 정상적으로 끝낸다.
5. `Block.collideCircle`: 원의 중심이 블록 모서리와 정확히 같아 `dist === 0`일 때 `NaN`을 반환하지 않도록 고친다(모서리에서 바깥 대각선 방향으로 `itemRadius`만큼 밀기).

## 완료 기준

- [ ] 데미지를 계산하는 코드가 `damage.ts` 밖에 없음 (`grep -rn "hp -=\|hp - \|\.hp = Math.max" server/src` 결과가 `damage.ts`뿐)
- [ ] A0·A2 테스트 전부 통과, 기존 동작 테스트 수정 없음
- [ ] 새 테스트: `new Block(10,10,2,2).collideCircle(11, 11, 0.75)`가 유한한 값을 반환하고, 적용 후 원이 블록과 겹치지 않음
- [ ] 새 테스트: 같은 틱에 포탑 파괴와 탱크 사망이 함께 일어나도 둘 다 처리됨
- [ ] `npx tsc --noEmit` 통과

## 검증

```bash
cd server && npm test && npx tsc --noEmit
```

## 열린 질문

- 사망 이벤트를 틱 끝에 모아 처리하면, 같은 틱에 서로를 죽인 두 탱크가 둘 다 죽는다(지금은 처리 순서에 따라 다를 수 있음). **기본값** — 둘 다 죽는 쪽이 공정하므로 그렇게 하고, 동작 변화로 PR에 명시한다.
