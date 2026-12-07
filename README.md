# ReagDoc demo page (private, PIN-protected)

Same server, theme and player as the products demo page. Zero dependencies, Node 18+.

## Run locally

PowerShell:
```powershell
$env:BASE_PATH="reagdoc-demo"; $env:DEMO_PIN="2468"; node server.js
```
bash:
```bash
BASE_PATH=reagdoc-demo DEMO_PIN=2468 node server.js
```
Open http://127.0.0.1:8080/reagdoc-demo/ and enter the PIN.

## What's in it

| File (public/media) | Length | Status |
|---|---|---|
| reagdoc-clip-editor.mp4 | 0:54 | ready |
| reagdoc-clip-templates.mp4 | 0:57 | ready |
| reagdoc-clip-template-switch.mp4 | 0:24 | ready |
| reagdoc-clip-files.mp4 | 0:50 | ready |
| reagdoc-clip-collaboration.mp4 | 0:55 | ready |
| reagdoc-clip-citations.mp4 | 0:45 | ready |
| reagdoc-clip-import.mp4 | 0:44 | ready |
| reagdoc-clip-welcome.mp4 | 0:44 | ready |
| reagdoc-clip-institute-dashboard.mp4 | 0:23 | ready |
| reagdoc-demo-full-1080p.mp4 | 1:06 | ready (poster: reagdoc-demo-full-poster.png) |

Every video is 1920×1080, 30 fps, H.264 (CRF 18), and has a poster `.png` next to it. All footage is from the live reagdoc.com. Your name, email and the Admin link were masked on screen while recording, and other people's projects were hidden.

To publish a "coming soon" video, put the `.mp4` and `.png` in `public/media/` under the name above, then remove `"comingSoon": true` from that item in `public/content.json`.

## Adding it to the reagvis-demo repo

Copy `public/media/*` into the repo's `public/media/`, and copy `public/content.json` over the repo's `public/content-reagdoc.json`. Then run a second instance with `CONTENT_FILE=content-reagdoc.json BASE_PATH=reagdoc-demo` (see the reagdoc-page spec).

The `server.js` here includes the same safety fixes as the repo version: per-folder path checks, a 400 on bad URLs, bad cookies treated as logged out, and `/static/` files rechecked on every load.

## Step strips

Each video in `public/content.json` can have a `"steps"` array of `{ "start": <seconds>, "tag", "title", "text" }`. The page shows them as numbered boxes under the card and under the video in the player. The current step is highlighted while it plays, and clicking a box jumps to that step.
