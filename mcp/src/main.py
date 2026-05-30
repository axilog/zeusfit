"""
ZeusFit MCP Server

Запуск:
    # stdio (локальная разработка):
    ZEUS_ACCESS_TOKEN=<token> python -m src.main

    # HTTP (для Next.js):
    TRANSPORT=http python -m src.main
"""
from __future__ import annotations

import os
import uvicorn
from mcp.server.fastmcp import FastMCP
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.types import ASGIApp

from .client import _request_token


class AuthExtractMiddleware(BaseHTTPMiddleware):
    """Извлекает Bearer-токен из заголовка Authorization и кладёт в ContextVar."""

    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)

    async def dispatch(self, request: Request, call_next):
        auth = request.headers.get("authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
            ctx_token = _request_token.set(token)
            try:
                return await call_next(request)
            finally:
                _request_token.reset(ctx_token)
        return await call_next(request)

from .tools_auth import register_auth_tools
from .tools_users import register_user_tools
from .tools_memberships import register_membership_tools
from .tools_classes import register_class_tools
from .tools_pt_checkin_balance import register_pt_checkin_balance_tools
from .tools_remaining import register_remaining_tools

mcp = FastMCP(
    "zeus_fitness_mcp",
    instructions="""
Ты ИИ-ассистент фитнес-клуба ZeusFit.
Ты можешь полностью заменить взаимодействие с UI для всех ролей:
client, trainer, admin, superadmin.

Правила:
1. Перед деструктивными операциями (отмена абонемента, удаление занятия,
   списание средств) всегда запрашивай явное подтверждение.
2. При отмене записи менее чем за 4 часа — предупреждай о штрафе 50 бонусов.
3. При отмене ПТ менее чем за 12 часов — предупреждай о списании тренировки.
4. Перед отменой абонемента вызывай membership_cancel_preview.
5. Все timestamps в UTC, показывай в московском времени (UTC+3).
""",
    host=os.getenv("FASTMCP_HOST", "127.0.0.1"),
    port=int(os.getenv("FASTMCP_PORT", "8000")),
)

register_auth_tools(mcp)
register_user_tools(mcp)
register_membership_tools(mcp)
register_class_tools(mcp)
register_pt_checkin_balance_tools(mcp)
register_remaining_tools(mcp)


def run() -> None:
    transport = os.getenv("TRANSPORT", "stdio")
    if transport == "http":
        host = os.getenv("FASTMCP_HOST", "127.0.0.1")
        port = int(os.getenv("FASTMCP_PORT", "8000"))
        # Оборачиваем FastMCP ASGI-app в middleware для извлечения токена
        base_app = mcp.streamable_http_app()
        app = AuthExtractMiddleware(base_app)
        uvicorn.run(app, host=host, port=port)
    else:
        # stdio: токен из ZEUS_ACCESS_TOKEN
        mcp.run(transport="stdio")


if __name__ == "__main__":
    run()
