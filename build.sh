#!/usr/bin/env bash
# Render Resume_AI.html and Resume_DS.html to PDF using headless Chrome.
# Chrome preserves the resume.css @page rules and web fonts for pixel-accurate print output.

set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

CHROME_BIN="${CHROME_BIN:-$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)}"
if [ -z "$CHROME_BIN" ]; then
  echo "ERROR: no Chrome/Chromium found. Install google-chrome, chromium, or set CHROME_BIN=/path/to/browser" >&2
  exit 1
fi

render() {
  local name="$1"
  local html="$DIR/${name}.html"
  local pdf="$DIR/${name}.pdf"
  if [ ! -f "$html" ]; then
    echo "SKIP: $html not found" >&2
    return
  fi
  echo "Rendering $name.html -> $name.pdf"
  "$CHROME_BIN" \
    --headless \
    --disable-gpu \
    --no-sandbox \
    --no-pdf-header-footer \
    --print-to-pdf-no-header \
    --print-to-pdf="$pdf" \
    "file://$html" 2>/dev/null
  echo "  -> $pdf ($(stat -c%s "$pdf" 2>/dev/null || stat -f%z "$pdf") bytes)"
}

render Resume_DS

echo ""
echo "Done."
echo "Output:"
ls -la "$DIR"/*.pdf
