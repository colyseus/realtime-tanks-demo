# client-web — Three.js 디버그 클라이언트

> **기능 추가 동결.** 본 클라이언트는 `client-unity/`로 이전합니다. 이 클라이언트는 서버 디버그 뷰어·부하 테스트용으로만 유지합니다 (서버 변경으로 깨진 부분 수리만 허용).

![Screenshot](screenshot.webp)

3D web client originally from the Colyseus Realtime Tanks demo, built with [Three.js](https://threejs.org/), [Colyseus TypeScript SDK](https://docs.colyseus.io/getting-started/typescript), and Vite.

## Setup

```bash
npm install
npm run dev
```

Make sure the [game server](../server/) is running on port 2567.

Use **Copy invite link** to bring a friend into the same match. For play on a local network, start Vite with `npm run dev -- --host 0.0.0.0`, then open the web client using the host machine's network address before copying the invite link.

Red and blue each defend one turret on the lane. Shoot the enemy turret until it is destroyed to win. The result screen offers **New match** to start another round.

## Controls

- **WASD / Arrow keys** — Move
- **Right click** — Move to a point on the ground
- **Mouse** — Aim
- **Left click** — Shoot

## Character asset

Kay Lousberg created the Knight model and its `Idle` and `Running_A` animations. The local GLB includes the rig, texture, and those two clips. [KayKit Adventurers source](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/tree/672074b73ba276876a19e8816ecdc5241817ab47) · [CC0 license](public/models/kaykit/LICENSE.txt)
