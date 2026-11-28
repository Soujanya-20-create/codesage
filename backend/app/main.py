import logging
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.config import settings
from app.security.redaction import SecretRedactionFilter

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logging.getLogger().addFilter(SecretRedactionFilter())
logger = logging.getLogger("reponexus")


def _error_response(status_code: int, code: str, message: str, request_id: str, details=None) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": details,
                "request_id": request_id,
            }
        },
        headers={"X-Request-ID": request_id},
    )


def create_app() -> FastAPI:
    app = FastAPI(
        title="RepoNexus API",
        version="0.1.0",
        openapi_url="/api/v1/openapi.json",
        docs_url="/docs",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def attach_request_id(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or f"req_{uuid.uuid4().hex}"
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        request_id = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex}")
        detail = exc.detail
        if isinstance(detail, dict) and "code" in detail:
            return _error_response(
                exc.status_code,
                detail["code"],
                detail.get("message", "Error"),
                request_id,
                detail.get("details"),
            )
        return _error_response(exc.status_code, f"http_{exc.status_code}", str(detail), request_id)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        request_id = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex}")
        return _error_response(
            422, "validation_error", "Invalid request input",
            request_id, exc.errors(),
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        request_id = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex}")
        logger.exception("Unhandled error request_id=%s", request_id)
        return _error_response(500, "internal_error", "Internal server error", request_id)

    app.include_router(api_router, prefix="/api/v1")
    return app


app = create_app()
