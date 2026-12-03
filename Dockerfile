FROM python:3.12-slim-bookworm

RUN apt-get update \
 && apt-get install -y --no-install-recommends nginx libnginx-mod-stream certbot \
 && rm -rf /var/lib/apt/lists/* /etc/nginx/sites-enabled/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY run.py docker-entrypoint.sh ./

ENV PYTHONUNBUFFERED=1
ENTRYPOINT ["sh", "/app/docker-entrypoint.sh"]
