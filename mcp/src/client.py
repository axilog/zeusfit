"""
Shared HTTP client and auth utilities for Zeus Fitness MCP server.

Токен авторизации передаётся динамически с каждым MCP-запросом:
  - HTTP-транспорт: из заголовка Authorization входящего запроса
    (Next.js передаёт JWT пользователя → MCP проксирует его в бэкенд)
  - stdio-транспорт: из переменной окружения ZEUS_ACCESS_TOKEN
    (локальная разработка)
"""
from __future__ import annotations

import os
from contextvars import ContextVar
from typing import Any, NoReturn, Optional
import httpx
from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.exceptions import ToolError
from mcp.server.fastmcp.server import Context

# Устанавливается Starlette-middleware для каждого входящего HTTP-запроса.
# Позволяет инструментам читать токен без явного ctx-параметра.
_request_token: ContextVar[str] = ContextVar("_request_token", default="")

BASE_URL = os.getenv("API_URL", "http://localhost:8000/api")
TIMEOUT = 30.0


def _get_token(ctx: Optional[Context] = None) -> str:
    # 1. Из контекста запроса (если ctx передан)
    if ctx is not None:
        try:
            request_context = ctx.request_context
            if request_context is not None:
                headers = dict(request_context.request.headers)
                auth = headers.get("authorization", "") or headers.get("Authorization", "")
                if auth.startswith("Bearer "):
                    return auth[7:]
        except Exception:
            pass

    # 2. Из ContextVar — устанавливается Starlette middleware для каждого запроса
    token = _request_token.get("")
    if token:
        return token

    # 3. Из переменной окружения (stdio / локальная разработка)
    token = os.getenv("ZEUS_ACCESS_TOKEN", "")
    if token:
        return token

    raise RuntimeError(
        "Токен не найден. При HTTP-транспорте передавай заголовок "
        "'Authorization: Bearer <token>' в MCP-запросе. "
        "При stdio установи ZEUS_ACCESS_TOKEN в окружении."
    )


def _auth_headers(ctx: Optional[Context] = None) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {_get_token(ctx)}",
        "Content-Type": "application/json",
    }


async def api_get(
    path: str,
    params: Optional[dict[str, Any]] = None,
    ctx: Optional[Context] = None,
) -> dict[str, Any]:
    clean = {k: v for k, v in (params or {}).items() if v is not None}
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.get(f"{BASE_URL}{path}", headers=_auth_headers(ctx), params=clean)
        r.raise_for_status()
        return r.json()


async def api_post(
    path: str,
    body: Optional[dict[str, Any]] = None,
    ctx: Optional[Context] = None,
) -> dict[str, Any]:
    clean = {k: v for k, v in (body or {}).items() if v is not None}
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.post(f"{BASE_URL}{path}", headers=_auth_headers(ctx), json=clean)
        r.raise_for_status()
        return {"message": "OK"} if r.status_code == 204 else r.json()


async def api_patch(
    path: str,
    body: Optional[dict[str, Any]] = None,
    ctx: Optional[Context] = None,
) -> dict[str, Any]:
    clean = {k: v for k, v in (body or {}).items() if v is not None}
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.patch(f"{BASE_URL}{path}", headers=_auth_headers(ctx), json=clean)
        r.raise_for_status()
        return r.json()


async def api_delete(
    path: str,
    ctx: Optional[Context] = None,
) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.delete(f"{BASE_URL}{path}", headers=_auth_headers(ctx))
        r.raise_for_status()
        return {"message": "OK"} if r.status_code == 204 else r.json()


async def api_post_public(path: str, body: dict[str, Any]) -> dict[str, Any]:
    """POST без авторизации — для login/register/refresh."""
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        r = await client.post(
            f"{BASE_URL}{path}",
            headers={"Content-Type": "application/json"},
            json=body,
        )
        r.raise_for_status()
        return r.json()


def handle_error(e: Exception) -> NoReturn:
    """
    Превращает исключение из api_* вызовов в ToolError. FastMCP/lowlevel
    ловит исключение и возвращает клиенту CallToolResult с isError=true —
    благодаря этому UI рендерит таблетку красной, а модель видит сообщение
    об ошибке отдельно от успешных результатов.

    Возвращаемый тип NoReturn: функция всегда бросает, существующие в тулзах
    конструкции `return handle_error(e)` остаются корректными по форме (до
    return управление не дойдёт), но теперь работают как `raise`.
    """
    if isinstance(e, httpx.HTTPStatusError):
        try:
            data = e.response.json()
            code = data.get("error_code", "ERROR")
            msg = data.get("message", str(e))
            details = data.get("details")
            text = f"Ошибка [{code}]: {msg}" + (f". Детали: {details}" if details else "")
        except Exception:
            text = f"Ошибка HTTP {e.response.status_code}: {e.response.text[:200]}"
    elif isinstance(e, httpx.TimeoutException):
        text = "Ошибка: превышено время ожидания. Попробуйте позже."
    elif isinstance(e, RuntimeError):
        text = f"Ошибка конфигурации: {e}"
    else:
        text = f"Неожиданная ошибка: {type(e).__name__}: {e}"
    raise ToolError(text) from e
