from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer
from fastapi.staticfiles import StaticFiles

from app.core.error_handlers import validation_exception_handler, app_exception_handler
from app.core.exceptions import AppException
from app.core.database import engine
from app.routers import (
    auth, users, membership_levels, time_windows, membership_durations,
    base_prices, price_overrides, membership_options, memberships,
    class_types, classes, bookings, personal_training, check_in,
    balance, bonuses, trainers, progress, goals, services_, products,
    finance, reports, settings, audit, conversations, notifications,
    public_api,
)
from app.tasks.scheduler import start_scheduler, stop_scheduler


Path("uploads/avatars").mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(application: FastAPI):
    start_scheduler()
    yield
    stop_scheduler()
    await engine.dispose()


app = FastAPI(
    title="ZeusFit API",
    version="1.0.0",
    lifespan=lifespan,
    swagger_ui_parameters={
        "persistAuthorization": True,
    },
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(AppException, app_exception_handler)

routers = [
    (auth.router, "/api/auth", ["Auth"]),
    (users.router, "/api/users", ["Users"]),
    (membership_levels.router, "/api/membership-levels", ["Membership Levels"]),
    (time_windows.router, "/api/time-windows", ["Time Windows"]),
    (membership_durations.router, "/api/membership-durations", ["Membership Durations"]),
    (base_prices.router, "/api/base-prices", ["Base Prices"]),
    (price_overrides.router, "/api/price-overrides", ["Price Overrides"]),
    (membership_options.router, "/api/membership-options", ["Membership Options"]),
    (memberships.router, "/api/memberships", ["Memberships"]),
    (class_types.router, "/api/class-types", ["Class Types"]),
    (classes.router, "/api/classes", ["Classes"]),
    (bookings.router, "/api/bookings", ["Bookings"]),
    (personal_training.router, "/api/personal-training", ["Personal Training"]),
    (check_in.router, "/api/check-in", ["Check-In"]),
    (balance.router, "/api/balance", ["Balance"]),
    (bonuses.router, "/api/bonuses", ["Bonuses"]),
    (trainers.router, "/api/trainers", ["Trainers"]),
    (progress.router, "/api/progress", ["Progress"]),
    (goals.router, "/api/goals", ["Goals"]),
    (services_.router, "/api/services", ["Services"]),
    (products.router, "/api/products", ["Products"]),
    (finance.router, "/api/finance", ["Finance"]),
    (reports.router, "/api/reports", ["Reports"]),
    (settings.router, "/api/settings", ["Settings"]),
    (audit.router, "/api/audit-log", ["Audit Log"]),
    (conversations.router, "/api/conversations", ["Conversations"]),
    (notifications.router, "/api/notifications", ["Notifications"]),
    # Public — без auth (для лендинга)
    (public_api.router, "", ["Public"]),
]

for router_instance, prefix, tags in routers:
    app.include_router(router_instance, prefix=prefix, tags=tags)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
