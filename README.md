# Sunset Coast

Sunset Coast is an original browser-based 3D coastal sandbox. Two players can meet at the plaza, walk to pier parking and drive separate cars around the coastal loop.

## Prerequisites

- [Node.js 24 or 26 LTS](https://nodejs.org/en/download) with npm. In a terminal, check the installation with `node --version` and `npm --version`.
- A browser with WebGL 2 support.

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm` in the commands below.

## Run locally

Open two terminals in this repository. In the first, install the locked dependencies and start the session server.

```sh
npm ci
npm run server
```

In the second terminal run `npm run dev`. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) in two desktop browser tabs. Keep both terminals running. Press Ctrl+C in each to stop.

## Session and reconnection

The Node.js server uses the open-source ws package. Browsers send control inputs over WebSocket. The server checks interaction distance, assigns seats, simulates at 40 Hz and sends snapshots at 20 Hz. The client smooths the positions it receives. Player IDs are temporary. The two vehicle IDs last for the server session.

Input expires after 400 ms without a refresh. A reserved car coasts when input expires. A socket close releases its seat immediately. A broken connection that cannot send a close is terminated after four seconds without a pong, checked every 50 ms. Recovery returns the car to its bay if clear, or stops it in place. Clients retry every two seconds and rejoin in the plaza with a new ID.

## Two-device LAN playtest

Connect both desktops to the same private LAN. Use `ipconfig` on the host to find its LAN IPv4 address. In one PowerShell terminal run:

```powershell
$env:SESSION_HOST = '0.0.0.0'
npm.cmd run server
```

In a second terminal run `npm.cmd run dev -- --host 0.0.0.0`. On both desktops open `http://<host-LAN-IP>:5173/`. Allow private-network access to TCP ports 5173 and 8787 if the host firewall prompts. Both browsers use the page hostname and session port 8787 by default. To override, set `SESSION_PORT` in the server terminal and `VITE_SESSION_URL` in the Vite terminal before startup (for example, `ws://192.168.1.20:9000`).

Meet at the same car and press E together. Compare the driver label on both screens, drive separate cars, then reset or close one client while the other keeps driving.

## Walking controls

| Input | Action |
| --- | --- |
| W, A, S, D | Walk relative to the camera |
| Left and right arrows | Rotate the camera around the player |
| E near the car | Take the driver’s seat |
| R or the Reset button | Return your player to the plaza |

## Driving controls

| Input | Action |
| --- | --- |
| W | Accelerate |
| S | Brake, then reverse if held |
| A, D | Steer while rolling |
| E | Exit once the car is nearly stopped and has space beside it |
| R or the Reset button | Return to the plaza and put the car back in parking |

Follow the driveway to the coastal road and use either junction to enter the inner loop. Release the accelerator to coast to a stop before exiting. If the car gets wedged against an obstacle, reverse away or reset.

## Build

```sh
npm run build
```

This checks the TypeScript and writes the production files to `dist/`.

Run the vehicle, safe-exit and session ownership checks with `npm test`.
