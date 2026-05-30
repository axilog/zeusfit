from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.exceptions import AppException, ErrorCode

SENSITIVE_FIELDS = {"password", "new_password", "old_password", "password_confirm"}


def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    sanitized_errors = []
    for error in exc.errors():
        loc = error.get("loc", ())
        field_name = loc[-1] if loc else ""
        if str(field_name).lower() in SENSITIVE_FIELDS:
            error = {**error, "input": "***"}
        sanitized_errors.append(error)
    return JSONResponse(
        status_code=422,
        content={
            "error_code": ErrorCode.VALIDATION_ERROR,
            "message": "Validation error",
            "details": sanitized_errors,
        },
    )


def app_exception_handler(_request: Request, exc: AppException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error_code": exc.error_code,
            "message": exc.message,
            "details": exc.details,
        },
    )
