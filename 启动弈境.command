#!/bin/zsh
cd -- "${0:A:h}"
port=${YIJING_PORT:-47319}
if curl -fsS --max-time 1 "http://127.0.0.1:$port/api/status" 2>/dev/null | grep -q '"game":"yijing"'; then
  open "http://127.0.0.1:$port"
  exit 0
fi
if ! command -v node >/dev/null && [[ -f "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if command -v node >/dev/null; then
  node server/main.mjs --open
else
  open "dist/弈境.html"
fi
