# [P0-C3] Unity 렌더 파이프라인: URP로 옮길지 결정

- 담당: **Cory (결정)**. 옮기기로 하면 실행은 Claude Code(로컬) 또는 Cory
- 선행: 없음. C2보다 먼저 결정해야 함

## 지금 상태

`client-unity`는 Unity 기본 렌더 파이프라인(Built-in)입니다. `ProjectSettings/GraphicsSettings.asset`의 `m_CustomRenderPipeline`이 비어 있고 URP 패키지가 없으며, 스크립트는 `Shader.Find("Standard")`로 머티리얼을 만듭니다.

## 선택지

| | 지금 URP로 옮김 (추천) | Built-in 유지, 아트 단계에서 판단 |
|---|---|---|
| 지금 비용 | 작음. 머티리얼을 코드로 만드는 곳 몇 군데만 고침 | 없음 |
| 나중 비용 | 없음 | 모델·머티리얼·셰이더·후처리를 만든 뒤 옮기면 전부 다시 손봐야 함 |
| 얻는 것 | Shader Graph, VFX Graph, URP 후처리, 최신 Unity 기능·에셋 대부분이 URP 기준 | — |
| 위험 | 기본 도형 화면이라 깨질 게 거의 없음 | 아트 작업 후 전환하면 일정이 밀림 |

## 결정이 없을 때 기본값

**URP로 옮긴다.** 순서는 C1 머지 → URP 전환 → C2.

## URP로 가기로 하면 실행 범위

- 영역: `client-unity/Packages/manifest.json`, `client-unity/ProjectSettings/**`, `client-unity/Assets/Settings/**`(새 URP 에셋), 머티리얼 만드는 스크립트의 셰이더 이름
- `com.unity.render-pipelines.universal` 설치 → URP 에셋·렌더러 생성 → Graphics/Quality 설정에 연결
- `Shader.Find("Standard")` → `Shader.Find("Universal Render Pipeline/Lit")`. 투명 처리(`SetMaterialTransparent`)도 URP 방식으로 바꾼다
- 완료 기준: 전환 전후 화면이 같고(분홍 머티리얼 없음), 컴파일 경고 0, 전후 스크린샷 첨부
