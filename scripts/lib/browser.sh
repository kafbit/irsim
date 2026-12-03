# Browser detection for the install scripts. It follows the precedence of app/src/lib/browser-path.ts:
# IRSIM_BROWSER, then the browser names on PATH, then the macOS application folders. Every candidate
# is run once with --version under a two second limit, and nothing is downloaded.
#
# install.sh is piped from curl and has no checkout to source this file from, so it carries the same
# text between the two `irsim-browser` markers. app/tests/install-browser.test.ts fails when the two
# copies differ.

irsim_browser_runs() {
  [ -f "$1" ] && [ -x "$1" ] || return 1
  (
    local pid watchdog status=0
    "$1" --version </dev/null >/dev/null 2>&1 &
    pid=$!
    ( sleep 2; kill -9 "$pid" 2>/dev/null ) </dev/null >/dev/null 2>&1 &
    watchdog=$!
    wait "$pid" || status=$?
    kill "$watchdog" 2>/dev/null || true
    wait "$watchdog" 2>/dev/null || true
    exit "$status"
  ) 2>/dev/null
}

irsim_find_browser() {
  local dir name app root
  local -a dirs
  if [ -n "${IRSIM_BROWSER:-}" ]; then
    if irsim_browser_runs "$IRSIM_BROWSER"; then
      printf '%s\n' "$IRSIM_BROWSER"
      return 0
    fi
    return 1
  fi
  IFS=: read -r -a dirs <<<"${PATH:-}"
  for dir in "${dirs[@]}"; do
    [ -n "$dir" ] || continue
    for name in google-chrome google-chrome-stable chromium chromium-browser brave brave-browser microsoft-edge microsoft-edge-stable; do
      if irsim_browser_runs "$dir/$name"; then
        printf '%s\n' "$dir/$name"
        return 0
      fi
    done
  done
  if [ "$(uname -s 2>/dev/null)" = Darwin ]; then
    for root in /Applications "${HOME:-}/Applications"; do
      for app in "Google Chrome.app/Contents/MacOS/Google Chrome" "Chromium.app/Contents/MacOS/Chromium" "Brave Browser.app/Contents/MacOS/Brave Browser" "Microsoft Edge.app/Contents/MacOS/Microsoft Edge"; do
        if irsim_browser_runs "$root/$app"; then
          printf '%s\n' "$root/$app"
          return 0
        fi
      done
    done
  fi
  return 1
}

irsim_warn_no_browser() {
  local prefix="$1" found
  found="$(irsim_find_browser)" || found=""
  [ -z "$found" ] || return 0
  if [ -n "${IRSIM_BROWSER:-}" ]; then
    printf '%s: IRSIM_BROWSER is set to %s, but that file did not run with --version\n' "$prefix" "$IRSIM_BROWSER" >&2
  else
    printf '%s: no Chrome, Chromium, Brave or Edge on PATH or in the macOS application folders\n' "$prefix" >&2
  fi
  printf '%s: check and thumbnails need one, or set IRSIM_BROWSER to its executable: docs/setup.md#browsers\n' "$prefix" >&2
  printf '%s: the install finished, this is a warning only\n' "$prefix" >&2
}
