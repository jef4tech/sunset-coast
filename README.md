# Sunset Coast

Sunset Coast is an original browser-based 3D coastal sandbox. In M1, start in the pedestrian plaza, spot the Ferris wheel, and follow the marked path to pier parking. After reaching parking, you can walk the rest of the waterfront.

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
| R or the Reset button | Return to the plaza and restore the starting view |

## Build

```sh
npm run build
```

This checks the TypeScript and writes the production files to `dist/`.
