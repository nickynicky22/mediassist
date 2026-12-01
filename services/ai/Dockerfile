# syntax=docker/dockerfile:1
# Service IA MediAssist — image de production.
# Ne jamais publier de port : ce service n'est joignable que par l'API, sur le réseau Docker interne.

FROM python:3.11-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    APP_ENV=production

WORKDIR /srv/ai

COPY services/ai/pyproject.toml ./
COPY services/ai/app ./app
RUN pip install --no-cache-dir .

RUN useradd --create-home --uid 10001 ai
USER ai

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--workers", "2"]
