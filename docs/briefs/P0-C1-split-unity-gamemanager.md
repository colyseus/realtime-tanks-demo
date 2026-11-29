# [P0-C1] Unity GameManager 분리 (동작 유지)

- 담당: Claude Code(로컬, Unity MCP 연결) 또는 Cory. Unity 에디터가 필요함
- 선행: 없음 (C3 결정과 무관하게 진행 가능)
- 영역: `client-unity/Assets/Scripts/*.cs` (Schema 폴더 제외), `client-unity/Assets/Main.unity`
- 건드리지 말 것: `client-unity/Assets/Scripts/Schema/**`(자동 생성), `server/**`, `client-web/**`

## 목표

`GameManager.cs`(647줄)는 접속, 맵 생성, 입력, 카메라, HUD, 이펙트, 리더보드를 혼자 한다. Unity가 본 클라이언트이므로, 미니언·포탑 표시(C2)를 넣기 전에 **책임별 컴포넌트로 나눈다.** 화면과 조작은 지금과 똑같아야 한다.

## 하지 말 것

- 입력 방식, UI 시스템(`OnGUI` → UGUI/UI Toolkit), 렌더 파이프라인을 바꾸지 않는다. 각각 Phase 1, Phase 7, C3에서 한다.
- 이벤트 버스나 DI 프레임워크를 들이지 않는다. 컴포넌트끼리는 인스펙터 참조나 `GameManager`가 넘겨주는 참조로 연결한다.

## 스펙

| 새 파일 | 맡는 일 | 지금 GameManager의 위치 |
|---|---|---|
| `NetworkClient.cs` | 서버 접속, `Room<BattleState>` 보관, 접속 상태 문자열 | `Start()` 접속 부분, `OnDestroy()` |
| `RoomBinder.cs` | 상태 콜백(OnAdd/OnRemove/Listen) → 각 View 생성·갱신 | `BindRoomEvents()` |
| `LevelView.cs` | 바닥·블록·외곽 벽·조명 생성 | `BuildLevel()`, `SetupLighting()`, `LEVEL` |
| `InputSender.cs` | 키보드·마우스 → 서버 메시지 | `Update()` 입력 부분, `SendInput()` |
| `CameraRig.cs` | 카메라 설정·추적 | `SetupCamera()`, `Update()` 카메라 부분 |
| `HudView.cs` | 체력·쉴드바, 리더보드, 알림, 승패 화면 | `OnGUI()`, `InitGUIStyles()`, `UpdateLeaderboard()`, `ShowAnnouncement()`, `ClearWinnerFlag()` |
| `Effects.cs` | 폭발 이펙트 | `SpawnExplosion()`, `SetMaterialTransparent()` |
| `GameManager.cs` | 위 컴포넌트를 붙이고 서로 연결하는 진입점만 | — |

- 같은 종류 작업은 같은 모양으로: 엔티티 표시는 기존 `TankEntity`처럼 "생성자에서 GameObject 만들기 → `Update(dt)` → `Destroy()`" 순서를 따른다. 총알·아이템도 지금은 GameObject를 직접 다루는데, 이번에는 위치만 `RoomBinder`로 옮기고 클래스로 만들지는 않는다(C2에서 판단).
- 서버 주소(`ws://localhost:2567`)는 `NetworkClient`의 인스펙터 필드로 둔다.

## 완료 기준

- [ ] `GameManager.cs` 150줄 이하, 새 파일 각각 250줄 이하
- [ ] 컴파일 경고 0 (Console 기준)
- [ ] 로컬 서버에 접속해서 이동·조준·사격·사망·리스폰·아이템·승패 화면이 전과 같음. 전후 플레이 화면 스크린샷 각 1장
- [ ] 씬(`Main.unity`) 변경은 컴포넌트 추가·연결만

## 검증

- Unity MCP가 있으면: 플레이 모드 진입 → 10초 대기 → 스크린샷 → Console 오류 확인
- 없으면: Cory가 Play 버튼으로 확인하고 스크린샷 첨부
