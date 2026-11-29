# shared

서버와 클라이언트가 같이 읽는 **데이터**를 둡니다. 코드는 두지 않습니다.

예정:

- `balance/champions.json` — 챔피언 능력치·성장치
- `balance/skills.json` — 스킬 정의 (시전 타입, 사거리, 쿨다운, 계수)
- `balance/items.json` — 아이템
- `balance/minions.json` — 미니언·웨이브 설정
- `maps/lane-01.json` — 벽, 부쉬, 라인 웨이포인트, 구조물 위치

밸런스 조정은 이 JSON만 고치는 PR로 합니다. 서버 코드는 이 파일을 읽어서 쓰고, 수치를 따로 갖지 않습니다.
