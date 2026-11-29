# [P0-C2] Unity에 미니언·포탑 표시

- 담당: Claude Code(로컬, Unity MCP) 또는 Cory
- 선행: P0-C1 머지, P0-C3 결정 (URP로 가기로 했다면 전환이 먼저)
- 영역: `client-unity/Assets/Scripts/*.cs` (Schema 제외), `client-unity/Assets/Main.unity`
- 건드리지 말 것: `server/**`, `client-web/**`, Schema 폴더

## 목표

서버는 이미 미니언(`state.minions`)과 포탑(`state.turrets`)을 동기화하고 C# 스키마도 생성돼 있다. Unity 클라이언트가 이를 **웹 클라이언트와 같은 수준으로 보여주게** 한다.

## 하지 말 것

- 최종 아트를 만들지 않는다. 기본 도형(실린더·큐브 등)과 팀 색으로 충분하다.
- 서버나 스키마를 바꾸지 않는다.

## 스펙 (참고 구현: `client-web/src/Minion.ts`, `client-web/src/Turret.ts`, `client-web/src/Game.ts`의 minions·turrets 콜백)

1. `MinionView.cs`: 팀 색 몸통 + 머리, 머리 위 체력바. 위치는 서버 값을 향해 부드럽게 보간. `attacks` 값이 늘면 짧게 튀는 공격 연출, `hp`가 줄면 짧게 번쩍임.
2. `TurretView.cs`: 받침 + 기둥 + 팀 색 장식. `hp`가 0이 되면 기둥을 숨기고 잔해 표시. 맞으면 번쩍임.
3. `HudView`에 양 팀 포탑 체력 표시(`n / maxHp`, 파괴되면 "Destroyed").
4. `RoomBinder`에 `minions`, `turrets`의 OnAdd/OnRemove/Listen을 `tanks`와 **같은 순서와 모양**으로 추가한다.
5. 두 포탑 사이 바닥에 라인 표시(점선이든 실선이든).

## 완료 기준

- [ ] 웹 클라와 Unity를 같은 방에 동시에 띄웠을 때 미니언 수·위치·체력, 포탑 체력이 같게 보임 (나란히 찍은 스크린샷 1장)
- [ ] 미니언이 죽으면 Unity에서도 사라짐, 오브젝트가 남지 않음 (Hierarchy 확인)
- [ ] 포탑 파괴 시 잔해 표시 + 승패 화면
- [ ] 컴파일 경고 0, 새 파일 각각 250줄 이하

## 열린 질문

- 미니언·포탑 모델: **기본값** — 기본 도형. KayKit 캐릭터 적용은 E1이나 Phase 7에서.
