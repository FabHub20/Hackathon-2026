# syntax=docker/dockerfile:1

FROM python:3.13-slim AS base
WORKDIR /app

# 1. Install locked dependencies into /app/.venv
FROM base AS builder
RUN pip install --no-cache-dir uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=0
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev

# 2. Runtime image, no build tooling, non-root user
FROM base AS runner
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN groupadd --system --gid 1001 api \
 && useradd --system --uid 1001 --gid api --no-create-home api \
 && mkdir /app/uploads \
 && chown api:api /app/uploads

COPY --from=builder /app/.venv ./.venv
COPY alembic.ini ./
COPY migrations ./migrations
COPY app ./app

USER api

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers"]
