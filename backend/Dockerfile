FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FLASK_APP=wsgi:app

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    iputils-ping \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY migrations ./migrations
COPY wsgi.py .

RUN useradd --create-home --shell /bin/bash cloudnet \
    && chown -R cloudnet:cloudnet /app
USER cloudnet

EXPOSE 5000

CMD ["sh", "-c", "flask db upgrade || true; exec gunicorn --bind 0.0.0.0:5000 --workers 2 --threads 4 wsgi:app"]
