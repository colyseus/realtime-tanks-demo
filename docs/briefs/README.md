# Phase 0 작업 지시서

[코드 품질 리뷰](../review/2026-11-29-code-quality.md)에서 나온 Phase 0 작업을 에이전트에게 바로 넘길 수 있게 나눈 것입니다.
지시서 하나가 GitHub 이슈 하나, 브랜치 하나, PR 하나입니다. 이슈를 만들 때는 지시서 본문을 그대로 붙이면 됩니다.

## 모든 지시서 공통 규칙

- 먼저 [`AGENTS.md`](../../AGENTS.md)를 읽는다.
- **"동작 유지"라고 적힌 작업은 게임 동작을 바꾸지 않는다.** 바꿔야 할 것을 발견하면 PR에 적고 따로 이슈를 연다.
- 자기 지시서의 **영역** 밖 파일은 고치지 않는다. 꼭 필요하면 PR 설명에 이유를 적는다.
- `server/package.json`처럼 여러 지시서가 같이 건드리는 파일은 충돌이 나면 최신 `master`에 리베이스해서 푼다.
- 완료 기준의 검증 명령 결과를 PR 설명에 붙인다.

## 순서와 병렬 진행

```
1차 (지금 바로, 서로 겹치지 않음)
  A0 시뮬레이션 테스트 하네스 ── Codex
  D1 서버 진입점·배포 설정    ── Codex
  D2 웹 클라 타입 오류         ── Codex
  C1 Unity GameManager 분리   ── Claude Code(로컬, Unity MCP) 또는 Cory
  C3 URP 전환 결정            ── Cory (결정만)

2차
  A1 BattleRoom 분리 (A0 머지 후) ── Claude
  C2 Unity 미니언·포탑 표시 (C1 머지 후, C3 결정 반영) ── Claude Code(로컬) 또는 Cory

3차 (A 트랙은 같은 에이전트가 순서대로)
  A2 시간 기준 통일 (A1 후) ── Claude
  A3 데미지 경로 통일 (A2 후) ── Claude
  A4 시뮬레이션·스키마 분리 (A3 후) ── Claude
  B1 맵 데이터 단일 원본 (A1, C1 후) ── Codex

4차
  E1 탱크 잔재 정리 (A4, B1, C2 후) ── Claude
```

## 목록

| ID | 제목 | 담당 | 선행 | 리뷰 항목 |
|---|---|---|---|---|
| [A0](P0-A0-sim-test-harness.md) | 시뮬레이션 테스트 하네스 | Codex | — | 테스트 없음 |
| [A1](P0-A1-split-battleroom.md) | BattleRoom을 시스템별 파일로 분리 | Claude | A0 | S1 |
| [A2](P0-A2-single-sim-clock.md) | 시뮬레이션 시간 기준 하나로 | Claude | A1 | S3 |
| [A3](P0-A3-single-damage-path.md) | 데미지 적용 경로 하나로 + 모서리 NaN | Claude | A2 | S2, S6 |
| [A4](P0-A4-separate-sim-from-schema.md) | 시뮬레이션 엔티티와 스키마 분리 | Claude | A3 | S4, S11 |
| [B1](P0-B1-map-single-source.md) | 맵 데이터 원본 하나로 | Codex | A1, C1 | S5 |
| [C1](P0-C1-split-unity-gamemanager.md) | Unity GameManager 분리 | Claude Code / Cory | — | S8 |
| [C2](P0-C2-unity-minions-turrets.md) | Unity에 미니언·포탑 표시 | Claude Code / Cory | C1, C3 | — |
| [C3](P0-C3-urp-decision.md) | URP 전환 여부 결정 | **Cory** | — | S10 |
| [D1](P0-D1-server-entry-and-deploy.md) | 서버 진입점·배포 설정 정리 | Codex | — | S7 |
| [D2](P0-D2-client-web-types.md) | 웹 클라 타입 오류 15건 | Codex | — | S14 |
| [E1](P0-E1-tank-leftovers.md) | 탱크 데모 잔재 정리 | Claude | A4, B1, C2 | PLAN Phase 0 |

길찾기 성능(S9)은 Phase 2 지시서에서 다룹니다.
