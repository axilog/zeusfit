#!/bin/bash
# Остановка API + MCP

GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'

stopped=0

if pkill -f "uvicorn main:app" 2>/dev/null; then
    echo -e "${GREEN}[zeusfit]${NC} API остановлен."
    stopped=$((stopped+1))
else
    echo -e "${RED}[zeusfit]${NC} API не найден."
fi

if pkill -f "src.main" 2>/dev/null; then
    echo -e "${GREEN}[zeusfit]${NC} MCP остановлен."
    stopped=$((stopped+1))
else
    echo -e "${RED}[zeusfit]${NC} MCP не найден."
fi

if pkill -f "npm run dev" 2>/dev/null; then
    echo -e "${GREEN}[zeusfit]${NC} Web остановлен."
    stopped=$((stopped+1))
else
    echo -e "${RED}[zeusfit]${NC} Web не найден."
fi

[ $stopped -gt 0 ] && echo -e "${GREEN}[zeusfit]${NC} Готово." || echo -e "${RED}[zeusfit]${NC} Процессы не найдены."
