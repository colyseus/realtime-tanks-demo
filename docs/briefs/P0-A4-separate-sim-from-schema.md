# [P0-A4] 시뮬레이션 엔티티와 스키마 분리

- 담당: Claude
- 선행: P0-A3 머지
- 영역: `server/src/sim/**`, `server/src/schema/BattleState.ts`, `server/src/rooms/BattleRoom.ts`, `server/test/**`, `client-unity/Assets/Scripts/Schema/**`(재생성만)
- 건드리지 말 것: `client-web/src/**`, `client-unity/Assets/Scripts/*.cs`(Schema 폴더 제외)

## 목표

지금 `TankState` 같은 스키마 클래스가 "네트워크로 보내는 필드"와 "서버만 쓰는 계산 상태"를 같이 들고 있다. 이를 나눠서 **스키마는 동기화 필드만**, 서버 계산은 `sim/entities.ts`의 일반 클래스가 맡게 한다. Phase 1의 공통 유닛 모델이 이 위에 올라간다.

## 하지 말 것

- 동기화되는 필드의 이름·타입·순서를 바꾸지 않는다. 클라이언트(웹·Unity)는 이 작업으로 바뀌면 안 된다.
- 이름 변경(Tank → Champion)은 하지 않는다. E1에서 한다.

## 스펙

1. `sim/entities.ts`: `SimTank`, `SimMinion`, `SimTurret`, `SimBullet`, `SimPickable`. 서버 전용 필드(`movePath`, `moveDestination`, `dirX/Y`, `shooting`, `reloading`, `lastShot`, `tHit`, `tRecover`, `ammo`, `died`, `respawned`, `deleted`, `node`, `radius`, `direction`, `nextAttackAt`, `ownerTank` 등)는 여기로 옮긴다.
2. 시뮬레이션은 `Sim*` 엔티티만 읽고 쓴다. 공간 인덱스(`World`)에도 `Sim*`를 넣는다.
3. `sim/sync.ts`: 틱 끝에 `Sim*` → 스키마로 **한 방향**으로 복사한다. 스키마에서 시뮬레이션으로 거꾸로 읽는 코드는 없어야 한다.
4. 스키마 클래스에는 `@type` 필드와 기본값만 남는다. `spawnPosition()` 같은 메서드도 `sim/`으로 옮긴다.
5. `BulletState.hit`(쓰기만 하고 아무도 안 읽음)은 `SimBullet`으로 옮기거나, 정말 안 쓰이면 지운다. 지운다면 PR에 grep 근거를 적는다.
6. 스키마 파일이 바뀌므로 C# 스키마를 재생성한다. 동기화 필드가 같다면 C# 결과는 헤더 외에 바뀌지 않아야 한다.

## 완료 기준

- [ ] `server/src/schema/BattleState.ts`에 `@type` 없는 필드와 메서드가 없음
- [ ] `grep -rn "state\.\(tanks\|minions\|bullets\|turrets\|pickables\)" server/src/sim` 결과가 `sync.ts`뿐
- [ ] C# 스키마 재생성 결과가 헤더 줄 외에 그대로 (CI 스키마 검사 통과)
- [ ] A0~A3 테스트 전부 통과
- [ ] 웹 클라이언트로 한 판 수동 확인
- [ ] `npx tsc --noEmit` 통과

## 검증

```bash
cd server && npm test && npx tsc --noEmit
npx schema-codegen src/schema/BattleState.ts --csharp --output ../client-unity/Assets/Scripts/Schema/
git diff --stat -- ../client-unity/Assets/Scripts/Schema/
```

## 열린 질문

- `TankState.killer`, `BattleState.totalScore`는 동기화되지만 어떤 클라이언트도 읽지 않는다. **기본값** — 킬 로그에 쓸 예정이므로 유지한다. Cory가 필요 없다고 하면 E1에서 제거한다.
