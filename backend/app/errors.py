"""API errors with one JSON shape: {"detail": "...", "fields": {...}, ...extra}."""

from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        message: str,
        fields: dict[str, str] | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}
        self.extra = extra or {}


def not_found(kind: str) -> ApiError:
    return ApiError(404, f"{kind} not found.")


def field_error(field: str, message: str) -> ApiError:
    return ApiError(422, message, fields={field: message})


def _field_name(loc: tuple[Any, ...]) -> str:
    parts = [str(p) for p in loc if p not in ("body", "query", "path")]
    return parts[0] if parts else "request"


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_request: Request, exc: ApiError) -> JSONResponse:
        body: dict[str, Any] = {"detail": exc.message, **exc.extra}
        if exc.fields:
            body["fields"] = exc.fields
        return JSONResponse(status_code=exc.status, content=body)

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for error in exc.errors():
            name = _field_name(tuple(error.get("loc", ())))
            message = str(error.get("msg", "Invalid value.")).removeprefix("Value error, ")
            fields.setdefault(name, message)
        return JSONResponse(status_code=422, content={"detail": "Some fields need fixing.", "fields": fields})
