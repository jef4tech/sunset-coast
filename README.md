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

Input expires after 400 ms without a refresh. A reserved car coasts when input expires. A socket close releases its seat immediately. A broken connection that cannot send a close is terminated after four seconds without a pong, checked every 50 ms. Recovery returns the car to its bay if clear, or stops it in place. Clients retry every two seconds. Once the old connection releases its slot, the returning tab respawns in the plaza with the same identity and wanted status. A server-issued token stays in that tab’s session storage. Open the URL in an independent tab for the second player. A server restart ends the session and clears its records.

## Waterfront collision playtest

1. Leave one player in the teal-outlined pedestrian plaza. Walk the other to Car 1 at the driveway end of parking.
2. Drive straight out of the bay and across the boulevard. The orange test marker stands on the far shoulder beyond the eastern leg of the inner loop. Turn onto the loop for a peaceful drive, or continue straight to test the marker.
3. A slow bump stops the car. An impact at **5 m/s (18 km/h)** or faster tips the marker, records the incident and marks that driver wanted. Both HUDs identify the responsible driver. Walking into the plaza, resetting and reconnecting in the same tab preserve wanted status.
4. Back away or reset. After all player cars stay at least 3 m clear of the marker’s centre (measured from each car’s footprint) for five seconds, it stands upright again. Swap roles and repeat. Restart the session server for a completely neutral run.

Provisional tuning lives in `server/activity.mjs`: pedestrian count (0–3), traffic count (0–1), impact speed and repair delay. Walkers use three short sidewalks clear of the parking entrance. The ochre civilian car follows the inner loop. Actors stop near players or their cars and try a clear waypoint after three seconds of obstruction. Their movement never pushes players. Only the orange marker can create an incident.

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
