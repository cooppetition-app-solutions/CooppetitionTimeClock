#!/usr/bin/env bash
# A local copy of TimeClock on its built-in demo data, plus the recording stage, for the videos.
#
#   bash local-app/timeclock-local.sh start office    serve a fresh copy at the office video's time
#   bash local-app/timeclock-local.sh start crew      … at the crew video's time (likewise promo, teaser)
#   bash local-app/timeclock-local.sh start "2026-12-11 14:52:00"   … at any time (UTC)
#   bash local-app/timeclock-local.sh stop
#
# The time sets what "now" is for the app, so every recording starts at the same moment of the
# work day and the demo data (generated relative to "now") looks the same each run; each video's
# time is in local-app/clocks.json. It needs `faketime` (apt install faketime / brew install
# libfaketime); without it the app runs on the real clock. Start a fresh copy before each video:
# recording changes the data (shifts added, timesheets approved).
#
# The app runs with DATA_BACKEND=memory: no database, no network, nothing leaves the machine, and
# a restart resets the data. The demo access gate is on with throwaway local credentials; the
# recording sets the matching cookie itself, so no sign-in screen is ever filmed.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
repo="$(cd "$here/.." && pwd)"
work="$here/.local-timeclock"
www="$work/www"
app_port="${DEMO_APP_PORT:-3100}"
stage_port="${DEMO_STAGE_PORT:-8096}"
mkdir -p "$work"

stage() {
  rm -rf "$www" && mkdir -p "$www/stage/fonts"
  cp "$here/stage/"* "$www/stage/"
  fs="$here/node_modules/@fontsource"
  cp "$fs/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2" "$fs/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2" \
     "$fs/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2" "$fs/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2" \
     "$fs/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2" "$www/stage/fonts/"
  cat > "$www/stage/fonts/fonts.css" <<'CSS'
@font-face { font-family: "Barlow Condensed"; font-weight: 700; font-display: block; src: url(barlow-condensed-latin-700-normal.woff2) format("woff2"); }
@font-face { font-family: "Barlow Condensed"; font-weight: 800; font-display: block; src: url(barlow-condensed-latin-800-normal.woff2) format("woff2"); }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 400; font-display: block; src: url(atkinson-hyperlegible-latin-400-normal.woff2) format("woff2"); }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 700; font-display: block; src: url(atkinson-hyperlegible-latin-700-normal.woff2) format("woff2"); }
@font-face { font-family: "JetBrains Mono"; font-weight: 600; font-display: block; src: url(jetbrains-mono-latin-600-normal.woff2) format("woff2"); }
CSS
}

start() {
  stop >/dev/null 2>&1 || true
  [ -d "$repo/node_modules" ] || (cd "$repo" && npm ci)
  [ -f "$repo/.next/BUILD_ID" ] || (cd "$repo" && npm run build)
  stage
  local clock="${1:-}"
  # A video id → its time from clocks.json.
  if [ -n "$clock" ] && [[ "$clock" != [0-9]* ]]; then
    clock="$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])" "$here/local-app/clocks.json" "$clock")"
  fi
  local pre=()
  if [ -n "$clock" ] && command -v faketime >/dev/null; then pre=(faketime "$clock"); echo "App clock starts at $clock UTC"; fi
  (cd "$repo" && exec env DATA_BACKEND=memory ACCESS_EMAIL=demo@timeclock.local ACCESS_PASSWORD=local-demo-only \
     setsid nohup "${pre[@]}" npx next start -p "$app_port" -H 127.0.0.1 > "$work/app.log" 2>&1 < /dev/null) &
  echo $! > "$work/app.pid"
  setsid nohup python3 -m http.server "$stage_port" --bind 127.0.0.1 --directory "$www" > "$work/stage.log" 2>&1 < /dev/null &
  echo $! > "$work/stage.pid"
  for _ in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$app_port/access" && break; sleep 0.5; done
  echo "App   http://127.0.0.1:$app_port   Stage http://127.0.0.1:$stage_port/stage/index.html"
}

stop() {
  for f in app stage; do
    [ -f "$work/$f.pid" ] && { pkill -P "$(cat "$work/$f.pid")" 2>/dev/null || true; kill "$(cat "$work/$f.pid")" 2>/dev/null || true; }
    rm -f "$work/$f.pid"
  done
  # npx leaves next-server running under a new parent; free the ports themselves.
  for port in "$app_port" "$stage_port"; do fuser -k -n tcp "$port" >/dev/null 2>&1 || true; done
  for _ in $(seq 1 20); do fuser -n tcp "$app_port" >/dev/null 2>&1 || break; sleep 0.25; done
  echo "stopped"
}

case "${1:-start}" in
  start) start "${2:-}" ;;
  stop) stop ;;
  *) echo "usage: $0 start [office|crew|promo|teaser|\"YYYY-MM-DD HH:MM:SS\"] | stop"; exit 1 ;;
esac
