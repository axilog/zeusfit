"""
ZeusFit MCP Server
Provides all fitness club operations as MCP tools for Ollama Cloud agent.
Transport: streamable HTTP on port 8001
"""
from contextlib import asynccontextmanager
from typing import AsyncIterator
import httpx
import os
from mcp.server.fastmcp import FastMCP

# ── Tool modules ──
from tools.auth import register_auth_tools
from tools.users import register_user_tools
from tools.memberships import register_membership_tools
from tools.classes import register_class_tools
from tools.bookings import register_booking_tools
from tools.personal_training import register_pt_tools
from tools.checkin import register_checkin_tools
from tools.balance import register_balance_tools
from tools.bonuses import register_bonus_tools
from tools.services import register_service_tools
from tools.products import register_product_tools
from tools.trainers import register_trainer_tools
from tools.progress import register_progress_tools
from tools.finance import register_finance_tools
from tools.reports import register_report_tools
from tools.settings import register_settings_tools

API_BASE_URL = os.getenv("API_URL", "http://localhost:8000/api")
MCP_PORT = int(os.getenv("MCP_PORT", "8001"))


@asynccontextmanager
async def lifespan() -> AsyncIterator[dict]:
    """Shared async HTTP client across all tools."""
    async with httpx.AsyncClient(
        base_url=API_BASE_URL,
        timeout=30.0,
        headers={"Content-Type": "application/json"},
    ) as client:
        yield {"client": client}


mcp = FastMCP("zeus_fitness_mcp", lifespan=lifespan)

# Register all tool groups
register_auth_tools(mcp)
register_user_tools(mcp)
register_membership_tools(mcp)
register_class_tools(mcp)
register_booking_tools(mcp)
register_pt_tools(mcp)
register_checkin_tools(mcp)
register_balance_tools(mcp)
register_bonus_tools(mcp)
register_service_tools(mcp)
register_product_tools(mcp)
register_trainer_tools(mcp)
register_progress_tools(mcp)
register_finance_tools(mcp)
register_report_tools(mcp)
register_settings_tools(mcp)

if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=MCP_PORT)
