# Sunset Coast

Sunset Coast is an original browser-based 3D coastal sandbox. Start in the pedestrian plaza, spot the Ferris wheel, and follow the marked path to pier parking. The free teal car is parked near the lot's driveway, facing the coastal road.

## Prerequisites

- [Node.js 24 or 26 LTS](https://nodejs.org/en/download) with npm. In a terminal, check the installation with `node --version` and `npm --version`.
- A browser with WebGL 2 support.

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm` in the commands below.

## Run locally

Open a terminal in this repository and run these commands.

```sh
npm ci
npm run dev
```

`npm ci` installs the versions recorded in `package-lock.json`. Vite serves the project locally and updates the browser as you edit. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) and keep the terminal open while you work. Press `Ctrl+C` to stop the server.

## Walking controls

| Input | Action |
| --- | --- |
| W, A, S, D | Walk relative to the camera |
| Left and right arrows | Rotate the camera around the player |
| E near the car | Take the driver’s seat |
| R or the Reset button | Restore the player and the car to their starting positions |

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

Run the vehicle and safe-exit checks with `node --test tests/vehicle.test.mjs`.
