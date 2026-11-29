# 코드 품질 리뷰 — 2026-11-29

- 대상: `lanefall/init` 브랜치 전체 (`server/`, `client-web/`, `client-unity/`)
- 기준: [`AGENTS.md`](../../AGENTS.md)의 세 가지 규칙 (파일당 책임 1개 · 주니어가 따라갈 수 있는 흐름 · 같은 종류 작업은 같은 리듬)
- 방식: 리뷰어는 제품 코드를 고치지 않습니다. 고칠 일은 전부 [`docs/briefs/`](../briefs/README.md)의 작업 지시서로 넘깁니다.
- 표기: **Critical** 막아야 함 / *(표기 없음)* 필수 / **Consider** 하면 좋음 / **Nit** 무시 가능 / **FYI** 참고

---

## 1. 표준 축 — 코드가 좋은가

### 필수

**S1. `server/src/rooms/BattleRoom.ts`(657줄)에 책임이 7가지 섞여 있음** — 규칙 1
맵 데이터(`LEVEL`), 아이템 스폰 설정, 밸런스 상수, 입력 메시지 처리, 이동, 미니언 AI, 전투·데미지, 아이템 줍기, 승패 판정이 한 파일에 있습니다. 미니언 웨이브나 스킬을 추가하면 전부 이 파일과 `update()` 하나에 쌓입니다.
→ [P0-A1](../briefs/P0-A1-split-battleroom.md)

**S2. 데미지 처리가 세 군데에서 각각 다른 모양** — 규칙 3
- 총알→탱크 (`BattleRoom.ts` 499~560행): 쉴드 차감, 사망, 점수, 킬러 기록
- 총알→포탑 (583~591행): 쉴드·무적 개념 없음, 체력 0이면 바로 승패 처리
- 미니언→미니언 (`updateMinions`, 291행~): 데미지를 모아뒀다가 일괄 적용, 0이면 삭제

Phase 1에서 챔피언·미니언·포탑이 서로 때리게 되면 이 조합이 9가지로 늘어납니다. 데미지 적용 경로는 하나여야 합니다.
→ [P0-A3](../briefs/P0-A3-single-damage-path.md)

**S3. 시간 기준이 두 가지** — 규칙 2·3
이동은 "틱당 0.3"처럼 틱 단위이고, 재장전·리스폰·미니언 공격 쿨다운은 `Date.now()` 실제 시간입니다. 서버가 느려져서 틱이 밀리면 이동은 느려지는데 쿨다운은 그대로라, 이동 속도와 공격 속도의 비율이 상황마다 달라집니다. `setSimulationInterval` 콜백은 `deltaTime`을 넘겨주는데(`@colyseus/core` `SimulationCallback = (deltaTime: number) => void`로 확인) 지금 코드는 쓰지 않습니다. 공격 속도와 쿨다운이 핵심인 Phase 1 전에 하나로 맞춰야 합니다.
→ [P0-A2](../briefs/P0-A2-single-sim-clock.md)

**S4. 스키마 클래스가 서버 시뮬레이션 상태까지 들고 있음** — 규칙 1
`TankState`에는 동기화 필드(`x`, `hp` 등) 옆에 서버 전용 필드(`movePath`, `ammo`, `reloading`, `node`, `sessionId` …)가 섞여 있고, `BulletState.ownerTank`는 다른 스키마 객체를 직접 참조합니다. 이 클래스는 "네트워크로 보내는 모양"과 "서버 계산 상태"라는 두 가지 이유로 바뀝니다. Phase 1의 공통 유닛 모델은 이걸 분리한 위에 올려야 합니다.
→ [P0-A4](../briefs/P0-A4-separate-sim-from-schema.md)

**S5. 맵 데이터가 세 곳에 복사돼 있음** — 같이 움직여야 하는 복사본
`server/src/rooms/BattleRoom.ts`의 `LEVEL`, `client-web/src/MapRenderer.ts`의 `LEVEL`, `client-unity/Assets/Scripts/GameManager.cs`의 `LEVEL`이 같은 숫자 40줄입니다. 하나만 고치면 서버 충돌 판정과 화면이 어긋납니다. 새 맵(Phase 5)을 만들기 전에 원본을 하나로 만들어야 합니다.
→ [P0-B1](../briefs/P0-B1-map-single-source.md)

**S6. `Block.collideCircle`이 블록 모서리 정확한 위치에서 `NaN`을 반환** — 버그 (재현함)
원의 중심이 블록 모서리와 정확히 같으면 `dist = 0`으로 나눠 `{ x: NaN, y: NaN }`이 나옵니다. `new Block(10,10,2,2).collideCircle(11, 11, 0.75)`로 재현했습니다. 탱크 위치에 한 번 더해지면 그 탱크 좌표는 영구히 `NaN`이 되고 그대로 클라이언트에 동기화됩니다. 좌표가 실수라 실제 플레이에서 정확히 맞을 확률은 낮지만(실제 발생은 확인 못 함), 고치는 비용은 한 줄입니다.
→ [P0-A3](../briefs/P0-A3-single-damage-path.md)에 포함

**S7. 개발용 화면이 조건 없이 공개되고, 배포용 빌드는 실행되지 않음** — 배포 전 필수
`server/src/index.ts`가 `/`에 playground, `/monitor`에 monitor를 환경 구분 없이 붙입니다. 서버를 외부에 올리면 누구나 방 목록과 상태를 볼 수 있습니다. 같은 파일의 `Server` import는 쓰이지 않습니다.
또 배포용 빌드가 지금 동작하지 않습니다(재현함): `npx tsc` 결과를 `node dist/index.js`로 실행하면 `ERR_MODULE_NOT_FOUND: Cannot find module '.../dist/rooms/BattleRoom'`로 바로 죽습니다. ESM으로 출력되는데 상대 import에 확장자가 없기 때문입니다. PM2 설정(`ecosystem.config.cjs`)은 존재하지 않는 `build/index.js`를 가리킵니다. 지금은 로컬에서 `tsx`로만 돌리니 Critical은 아니지만, 첫 배포 전에 반드시 고쳐야 합니다.
→ [P0-D1](../briefs/P0-D1-server-entry-and-deploy.md)

**S8. `client-unity/Assets/Scripts/GameManager.cs`(647줄)에 책임이 6가지** — 규칙 1
접속, 맵 생성, 입력 전송, 카메라, HUD(`OnGUI`), 폭발 이펙트, 리더보드가 한 MonoBehaviour에 있습니다. Unity가 본 클라이언트이므로 미니언·포탑 표시를 넣기 전에 나눠야 합니다.
→ [P0-C1](../briefs/P0-C1-split-unity-gamemanager.md)

### Consider

**S9. 길찾기 비용이 클릭 한 번에 최대 3.6ms**
`Pathfinding.ts`의 A*는 열린 목록에서 최솟값을 매번 선형 탐색합니다. 실제 맵으로 측정한 맵 가로지르기 경로 비용은 호출당 2.1~3.6ms입니다(직선으로 갈 수 있으면 0.06ms). 한 틱 예산이 50ms인데 플레이어 12명이 같은 틱에 클릭하면 최대 약 40ms를 씁니다. 봇이나 미니언 추적이 길찾기를 쓰기 시작하면 바로 넘칩니다. 이진 힙으로 바꾸면 해결됩니다. Phase 2 전에 처리하세요.

**S10. Unity 프로젝트가 기본 렌더 파이프라인(Built-in)**
`GraphicsSettings.asset`의 `m_CustomRenderPipeline`이 비어 있고 URP 패키지가 없습니다. 스크립트도 `Shader.Find("Standard")`를 씁니다. 아트 작업을 시작한 뒤에 URP로 옮기면 머티리얼을 전부 다시 만들어야 하니, 옮길지는 지금 정해야 합니다.
→ [P0-C3](../briefs/P0-C3-urp-decision.md) (Cory 결정 필요)

**S11. 쓰이지 않는 것으로 보이는 필드·요소** — 삭제하지 말고 결정만
아래는 grep으로 확인한 후보입니다. 데드 코드 규칙에 따라 지우지 않고 표시만 합니다.

| 대상 | 근거 | 제안 |
|---|---|---|
| `BulletState.hit` | 서버에서 쓰기만 하고 읽는 곳 없음, 동기화도 안 됨 | P0-A4에서 시뮬레이션 쪽으로 옮길 때 정리 |
| `TankState.killer`, `BattleState.totalScore` | 동기화되지만 웹·Unity 클라이언트 모두 읽지 않음 | 킬 로그(Phase 7)에 쓸 거면 유지, 아니면 제거 |
| `#ammo-display` (웹 HUD) | 요소는 있지만 내용을 채우는 코드 없음 | 웹 클라 동결이라 그대로 둠 |
| `client-web/public/models/pixelTank.fbx`, `T_pixelTank*.png`, `scripts/recolor-tank.mjs` | 코드에서 참조 없음 | Phase 0 탱크 잔재 정리 때 삭제 (라이선스 미확인이라 상용 전 필수) |

### Nit

- **S12.** 탱크끼리 겹침을 풀 때 두 탱크를 각각 겹친 거리만큼 밀어서, 결과적으로 필요한 거리의 2배로 벌어집니다. 그리고 먼저 처리된 탱크는 벽 검사가 끝난 뒤에 밀려서 한 틱 동안 벽에 박혀 있을 수 있습니다. 코드를 읽고 확인한 것이고 실행 재현은 안 했습니다.
- **S13.** 포탑이 파괴되면 `finishMatch()` 직후 `update()` 전체를 `return`으로 빠져나갑니다. `finishMatch`가 총알 맵을 비우기 때문에 지금은 문제가 없지만, 둘 중 하나만 바뀌어도 깨집니다.

### FYI

- **S14.** `client-web/src/Game.ts`는 751줄에 `as any`가 10개 있고, 총알·아이템은 다른 엔티티와 달리 클래스 없이 즉석 메시로 만듭니다. 웹 클라는 동결이라 지시서를 만들지 않았습니다. 타입 오류 15건만 [P0-D2](../briefs/P0-D2-client-web-types.md)로 정리합니다.
- **S15.** Colyseus 최신은 0.18 계열입니다(npm 기준 `colyseus` 0.18.12, 이 리포는 0.17.8). 업그레이드는 Unity SDK 호환까지 같이 봐야 하는 별도 결정이라 Phase 0에는 넣지 않았습니다.

---

## 2. 스펙 축 — 요청한 변경이 맞는가 (`lanefall/init` 커밋 기준)

스펙: "리포 구조, CLAUDE.md·AGENTS.md 초안, Actions 설정"(2026-11-29 대화) + "`netto0-oss/realtime-tanks-demo` 저장소 써".

**빠졌거나 덜 된 것**
- 푸시가 안 됨. Claude의 git 연결 계정에 권한이 없어서 번들로 전달했습니다.
- `docs/PLAN.md` Phase 0의 "`tsc --noEmit` 양쪽 통과"가 아직 아닙니다. 웹 클라에 오류 15건이 남아 있고 CI에서는 경고로만 처리했습니다.
- Unity 프로젝트가 열리고 새 서버에 접속하는지는 확인하지 못했습니다(이 환경에 Unity 없음).

**요청에 없었는데 들어간 것** (모두 커밋 기록으로 되돌릴 수 있음)
- 쓰지 않는 엔진 데모 7개와 `assets/` 삭제 (약 390개 파일)
- 패키지 이름 변경 (`realtime-tanks-demo-*` → `lanefall-*`)
- `start-game.command`에 빌드가 없으면 먼저 빌드하는 단계 추가
- 원본 MIT 고지를 `docs/licenses/`로 이동

**된 것처럼 보이지만 아닌 것**
- 없음.

---

## 3. 기술 부채 목록 — 우선순위

영향(1~5)과 위험(1~5)을 곱한 값으로 정렬했습니다. 위험은 미룰수록 커지는 정도입니다.

| # | 부채 | 영향 | 위험 | 점수 | 언제 |
|---|---|---|---|---|---|
| S1 | `BattleRoom` 단일 파일 | 5 | 5 | 25 | Phase 0 최우선 |
| S2 | 데미지 경로 3개 | 5 | 5 | 25 | Phase 1 전 |
| S3 | 시간 기준 2개 | 4 | 5 | 20 | Phase 1 전 |
| S4 | 스키마와 시뮬레이션 상태 혼재 | 4 | 5 | 20 | Phase 1 전 |
| S5 | 맵 데이터 3벌 | 4 | 4 | 16 | Phase 5 전, 가능하면 Phase 0 |
| S8 | Unity `GameManager` 단일 파일 | 4 | 4 | 16 | 미니언·포탑 표시 전 |
| S10 | Built-in 렌더 파이프라인 | 3 | 5 | 15 | 아트 작업 전 |
| S9 | 길찾기 선형 탐색 | 3 | 4 | 12 | Phase 2 전 |
| S7 | 개발용 화면 공개 | 5 | 2 | 10 | 첫 배포 전 |
| S6 | 모서리 `NaN` | 4 | 2 | 8 | S2와 함께 |
| — | 자동 테스트 없음 | 5 | 5 | 25 | **모든 리팩터링 전에** → [P0-A0](../briefs/P0-A0-sim-test-harness.md) |

자동 테스트가 하나도 없다는 점이 가장 큰 부채입니다. 위 리팩터링은 전부 "동작은 그대로"여야 하는데, 지금은 그걸 증명할 방법이 없습니다. 그래서 테스트 하네스(P0-A0)를 맨 앞에 뒀습니다.

---

## 4. 목표 구조 (Phase 0 이후 서버)

```
server/src/
  index.ts                  서버 진입점 (개발용 화면은 환경 변수로만 켬)
  config/
    balance.ts              속도·사거리·데미지·쿨다운 등 수치 (Phase 1에서 shared/balance/*.json으로 이동)
    map.ts                  shared/maps/*.json 읽기
  rooms/
    BattleRoom.ts           방 수명주기 + 메시지 → 명령 변환만 (목표 150줄 이하)
  sim/
    Simulation.ts           틱 순서 조정: 입력 → 이동 → AI → 전투 → 구조물 → 정리
    clock.ts                시뮬레이션 시간 (deltaTime 누적), 모든 타이머가 이걸 씀
    entities.ts             서버 전용 엔티티 (Champion/Minion/Turret/Projectile)
    systems/
      movement.ts           경로 이동 + 충돌 해소
      minions.ts            미니언 스폰·이동·타겟팅
      combat.ts             공격 발생 → 투사체
      damage.ts             applyDamage() 단일 경로 (쉴드·사망·보상·승패 신호)
      pickups.ts            (Phase 0 끝에 삭제 예정)
    sync.ts                 시뮬레이션 엔티티 → 스키마 복사 (한 방향)
  schema/
    BattleState.ts          동기화 필드만
  game/
    World.ts, Block.ts, Navigation.ts, Pathfinding.ts
```

**틱 하나의 흐름** (모든 시스템이 같은 모양: `(sim, dt) => void`)

```
입력 큐 비우기 → movement → minions → combat → damage 적용 → 구조물·승패 → sync(스키마로 복사)
```

이렇게 나누면 새 기능은 "시스템 파일 하나 추가 + `Simulation.ts`에 한 줄"이 되고, 데미지·보상·승패는 `damage.ts` 한 곳만 보면 됩니다.
