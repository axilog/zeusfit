#!/bin/bash
# Запуск API + MCP для ZeusFit — каждый в своей вкладке Terminal

BASE="$(cd "$(dirname "$0")" && pwd)"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${GREEN}[zeusfit]${NC} $1"; }
warn() { echo -e "${YELLOW}[zeusfit]${NC} $1"; }
err()  { echo -e "${RED}[zeusfit]${NC} $1"; }

# ── Проверка Python 3.12 ──────────────────────────────────────────────────────
PYTHON=/opt/homebrew/bin/python3.12
if [ ! -x "$PYTHON" ]; then
    err "python3.12 не найден. Установи: brew install python@3.12"
    exit 1
fi

# ── Пересоздать venv если нужно ───────────────────────────────────────────────
setup_venv() {
    local dir="$1" venv="$1/venv"
    if [ -f "$venv/bin/python" ] && "$venv/bin/python" -c "" 2>/dev/null; then
        return 0
    fi
    warn "venv в $dir сломан — пересоздаю..."
    rm -rf "$venv"
    "$PYTHON" -m venv "$venv"
    "$venv/bin/pip" install --upgrade pip -q
}

# ── Подготовка ────────────────────────────────────────────────────────────────
log "Подготовка API..."
setup_venv "$BASE/api"
if ! "$BASE/api/venv/bin/python" -c "import fastapi" 2>/dev/null; then
    log "Устанавливаю зависимости API..."
    "$BASE/api/venv/bin/pip" install -r "$BASE/api/requirements.txt" -q
fi

log "Подготовка MCP..."
setup_venv "$BASE/mcp"
if ! "$BASE/mcp/venv/bin/python" -c "import mcp" 2>/dev/null; then
    log "Устанавливаю зависимости MCP..."
    "$BASE/mcp/venv/bin/pip" install -e "$BASE/mcp" -q
fi

# ── Открываем вкладки Terminal ────────────────────────────────────────────────
log "Открываю вкладки Terminal..."

osascript <<EOF
tell application "Terminal"
    activate

    -- Вкладка API
    set apiTab to do script "echo '━━━ ZeusFit API (uvicorn :8000) ━━━' && cd '$BASE/api' && '$BASE/api/venv/bin/uvicorn' main:app --reload --host 0.0.0.0 --port 8000 --app-dir '$BASE/api'"
    set custom title of apiTab to "ZeusFit API"

    -- Вкладка MCP
    set mcpTab to do script "echo '━━━ ZeusFit MCP (fastmcp :8001) ━━━' && cd '$BASE/mcp' && env TRANSPORT=http FASTMCP_PORT=8001 '$BASE/mcp/venv/bin/python' -m src.main"
    set custom title of mcpTab to "ZeusFit MCP"

    -- Вкладка Web
    set webTab to do script "echo '━━━ ZeusFit Web (npm run dev) ━━━' && cd '$BASE/web' && npm run dev"
    set custom title of webTab to "ZeusFit Web"
end tell
EOF

log ""
log "Запущено:"
log "  API  →  http://localhost:8000/docs   (вкладка «ZeusFit API»)"
log "  MCP  →  http://127.0.0.1:8001/mcp   (вкладка «ZeusFit MCP»)"
log "  Web  →  http://localhost:3000       (вкладка «ZeusFit Web»)"
log ""
log "Остановить: ./stop.sh  (или Ctrl+C в каждой вкладке)"
