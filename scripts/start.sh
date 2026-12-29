#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
if [[ -d "$HOME/.jdks/jdk-25.0.4.1+1" ]]; then source scripts/env.sh; fi
if [[ ! -f .env ]]; then
    umask 077
    echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env
fi
docker compose up -d --wait
cd frontend
if [[ ! -d node_modules ]]; then npm ci; fi
npm run build
cd ../backend
exec ./gradlew bootRun --args="--spring.web.resources.static-locations=file:../frontend/dist/"
