# [P0-A2] 시뮬레이션 시간 기준 하나로

- 담당: Claude
- 선행: P0-A1 머지
- 영역: `server/src/sim/**`, `server/src/config/balance.ts`, `server/src/rooms/BattleRoom.ts`, `server/test/**`(리스폰 테스트 추가)
- 건드리지 말 것: `server/src/schema/**`, `client-*`

## 목표

지금은 이동이 "틱당 거리"이고 쿨다운·리스폰은 `Date.now()`라서, 서버가 느려지면 둘의 비율이 바뀐다. **모든 시간 계산을 시뮬레이션 시계 하나로** 맞춘다.

## 하지 말 것

- 밸런스를 바꾸지 않는다. 정상 속도(20틱/초)에서 체감 동작은 지금과 같아야 한다.
- 틱 레이트(20Hz)를 바꾸지 않는다.

## 스펙

1. `sim/clock.ts`: 시뮬레이션 시간(ms)을 들고 있다. `setSimulationInterval((deltaTime) => ...)`의 `deltaTime`을 누적한다(Colyseus 0.17 `SimulationCallback = (deltaTime: number) => void`).
   - 한 틱의 `deltaTime`은 최대 100ms로 자른다. 서버가 멈췄다 돌아왔을 때 한 번에 순간이동하지 않게 하기 위함이다.
2. 시스템 시그니처를 `update<Name>(ctx, now)`에서 `update<Name>(ctx, clock)`로 바꾼다. `clock.now`(시뮬레이션 시간), `clock.dt`(이번 틱 초 단위)를 쓴다.
3. 이동 상수를 "초당" 단위로 바꾼다: `TANK_SPEED 0.3/틱` → `6/초`, `BULLET_SPEED 0.7/틱` → `14/초`, 특수탄 `+0.2/틱` → `+4/초`, `MINION_STEP 0.055/틱` → `1.1/초`. 이동 계산은 `speed * clock.dt`.
4. `Date.now()`를 쓰던 모든 곳(`reloading`, `tHit`, `tRecover`, `died`, `respawned`, `nextAttackAt`, 아이템 `picked`)을 `clock.now`로 바꾼다.
5. `src/` 안에 `Date.now()`가 남지 않게 한다(`loadtest.ts` 제외).
6. 리스폰·자동 회복 테스트를 A0 하네스에 추가한다. 실시간을 기다리지 말고 시계를 테스트에서 직접 진행시킨다.

## 완료 기준

- [ ] `grep -rn "Date.now" server/src --include=*.ts | grep -v loadtest` 결과 없음
- [ ] A0 테스트 전부 통과 (이동 도착 틱 수가 바뀌었다면 수정 이유를 PR에 적음)
- [ ] 새 테스트: 사망 후 시뮬레이션 시간 5초 → 리스폰, 피격 3초 후 1초마다 체력 +1
- [ ] 새 테스트: `deltaTime`을 50ms로 20번 준 것과 100ms로 10번 준 것의 탱크 이동 거리가 같음 (오차 0.01)
- [ ] `npx tsc --noEmit` 통과

## 검증

```bash
cd server && npm test && npx tsc --noEmit
```

## 열린 질문

- 정밀한 고정 틱(accumulator로 50ms씩 고정 스텝)으로 갈지: **기본값** — 지금은 가변 `dt` + 100ms 상한으로 충분. 리플레이나 결정론이 필요해지면 다시 판단.
