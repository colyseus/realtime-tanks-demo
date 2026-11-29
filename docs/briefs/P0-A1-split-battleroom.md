# [P0-A1] BattleRoom을 시스템별 파일로 분리 (동작 유지)

- 담당: Claude
- 선행: P0-A0 머지
- 영역: `server/src/rooms/BattleRoom.ts`, 새 폴더 `server/src/config/`, `server/src/sim/`
- 건드리지 말 것: `server/src/schema/**`, `server/src/game/**`, `server/test/**`(테스트는 그대로 통과해야 함), `client-*`

## 목표

657줄짜리 `BattleRoom.ts`를 책임별 파일로 나눈다. **게임 동작은 하나도 바꾸지 않는다.** 로직은 위치만 옮기고, 이름과 계산식은 그대로 둔다.

## 하지 말 것

- 데미지 처리 통합(A3), 시간 기준 변경(A2), 스키마 분리(A4)는 하지 않는다. 그 작업이 쉬워지도록 파일만 나눈다.
- 범용 엔진, 레지스트리, 플러그인 구조를 만들지 않는다. 시스템은 그냥 함수다.

## 스펙

[리뷰 §4 목표 구조](../review/2026-11-29-code-quality.md#4-목표-구조-phase-0-이후-서버)를 따른다. 이번 단계에서 만들 것:

| 파일 | 옮길 내용 |
|---|---|
| `config/balance.ts` | `TANK_SPEED` ~ `MINION_ATTACK_COOLDOWN` 등 모든 수치 상수 |
| `config/map.ts` | `LEVEL`, `PICKABLE_SPAWNS`, `MINION_LANE`, `TURRET_SPAWNS`, `MINION_SPAWNS` |
| `sim/Simulation.ts` | `update()`의 순서 조정만: 각 시스템을 정해진 순서로 호출 |
| `sim/systems/movement.ts` | `moveTank`, 탱크-탱크·탱크-블록 충돌 |
| `sim/systems/minions.ts` | `spawnMinions`, `updateMinions` |
| `sim/systems/combat.ts` | 재장전, 발사(`createBullet`), 총알 이동·충돌·피해 |
| `sim/systems/pickups.ts` | 아이템 줍기, 리스폰 |
| `sim/systems/respawn.ts` | 탱크 자동 회복, 사망 후 리스폰 |
| `rooms/BattleRoom.ts` | 방 수명주기, 메시지 → 상태 변경, 입장·퇴장 |

- 모든 시스템 함수는 같은 모양: `export function update<Name>(ctx: SimContext, now: number): void`. `SimContext`에는 `state`, `world`, `navigation`, 필요한 내부 상태(`pickSpawns`, 카운터)를 담는다.
- `LEVEL`을 `export`하던 것은 `config/map.ts`에서 계속 `export`한다(다른 곳에서 쓸 수 있음).
- 시스템 호출 순서는 지금 `update()`의 실행 순서와 정확히 같아야 한다: 미니언 → 탱크(이동·회복·충돌·줍기·리스폰·발사) → 아이템 리스폰 → 총알.
  - 탱크 루프 안에서 시스템이 섞여 있다(한 탱크에 대해 이동 → 충돌 → 발사). 순서가 바뀌면 결과가 미세하게 달라질 수 있으니, **탱크별 처리 순서를 그대로 유지하는 쪽**을 택하고 그 이유를 `Simulation.ts`에 한 줄 주석으로 남긴다.

## 완료 기준

- [ ] `BattleRoom.ts` 150줄 이하, 다른 모든 새 파일 300줄 이하
- [ ] A0 테스트가 **테스트 수정 없이** 전부 통과
- [ ] `npx tsc --noEmit` 통과
- [ ] 부하 테스트 8명 60초 동안 서버 오류 없음: `npm run loadtest`
- [ ] 웹 클라이언트로 접속해서 이동·사격·미니언 전투·포탑 파괴까지 한 판 수동 확인 (PR에 스크린샷 1장)

## 검증

```bash
cd server && npm test && npx tsc --noEmit
wc -l src/rooms/BattleRoom.ts src/sim/**/*.ts src/config/*.ts
```

## 열린 질문

- 탱크 루프를 시스템별로 완전히 쪼개면(모든 탱크 이동 → 모든 탱크 충돌 …) 더 깔끔하지만 동작이 조금 바뀐다. **기본값** — 이번엔 쪼개지 않는다. A4에서 엔티티를 분리할 때 다시 판단한다.
