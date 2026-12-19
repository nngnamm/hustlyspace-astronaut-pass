"""FastAPI application factory, lifespan DB init, CORS, error handlers, and root endpoint."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    AstronautSessionNotFoundError,
    RateLimitExceededError,
)
from app.api.routes import router as api_v1_router
from app.core.config import Settings, get_settings
from app.core.logging import get_logger, setup_logging
from app.core.rate_limit import SlidingWindowRateLimiter
from app.db.database import Database
from app.schemas.models import RootResponse
from app.services.pdf_processor import PDFValidationError

logger = get_logger(__name__)


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Create and configure a FastAPI application instance."""
    settings = settings_override or get_settings()
    db = Database(settings.database_path)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        setup_logging(settings.log_level)
        db.init_db()
        logger.info(
            "Hustlyspace backend started (model=%s, ai_configured=%s, db=%s)",
            settings.gemini_model,
            settings.ai_configured,
            settings.database_path,
        )
        yield

    application = FastAPI(
        title="Hustlyspace Astronaut Pass & Mission Radar API",
        version="1.0.0",
        description=(
            "Production backend for Hustlyspace (HACK@HUSTLY 2026): column-aware PDF CV analysis, "
            "deterministic complementary crew & mission matching, and Bayesian peer trust scoring."
        ),
        lifespan=lifespan,
    )

    application.state.settings = settings
    application.state.db = db
    application.state.rate_limiter = SlidingWindowRateLimiter(
        max_requests=settings.rate_limit_live_ai_per_hour,
        window_seconds=3600.0,
    )

    origins = settings.cors_origins
    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=(origins != ["*"]),
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(PDFValidationError)
    async def handle_pdf_validation_error(
        _request: Request,
        exc: PDFValidationError,
    ) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": str(exc)})

    @application.exception_handler(AstronautSessionNotFoundError)
    async def handle_astronaut_not_found(
        _request: Request,
        _exc: AstronautSessionNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={
                "error_code": "ASTRONAUT_SESSION_NOT_FOUND",
                "message": (
                    "Phiên Phi hành gia đã hết hạn hoặc máy chủ vừa khởi động lại. "
                    "Vui lòng tải lại CV hoặc chọn CV mẫu."
                ),
            },
        )

    @application.exception_handler(RateLimitExceededError)
    async def handle_rate_limit_exceeded(
        _request: Request,
        exc: RateLimitExceededError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": str(exc.retry_after)},
            content={
                "error_code": "RATE_LIMIT_EXCEEDED",
                "message": exc.message,
            },
        )

    @application.exception_handler(Exception)
    async def handle_unexpected_error(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled exception on %s %s: %s", request.method, request.url.path, exc)
        return JSONResponse(status_code=500, content={"detail": "Internal server error."})

    @application.get("/", response_model=RootResponse, tags=["Meta"])
    def root() -> RootResponse:
        return RootResponse(
            service="Hustlyspace Astronaut Pass & Mission Radar API",
            docs="/docs",
            health="/api/v1/health",
        )

    application.include_router(api_v1_router)
    return application


app = create_app()
