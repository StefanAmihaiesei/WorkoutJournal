#!/usr/bin/env bash
# Build and run the integration suite in an isolated, temporary PostgreSQL instance.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -d "$HOME/.jdks/jdk-25.0.4.1+1" ]]; then source scripts/env.sh; fi
export POSTGRES_DB=workoutjournal_test POSTGRES_USER=workoutjournal_test
POSTGRES_PASSWORD=$(openssl rand -hex 24)
export POSTGRES_PASSWORD
image=$(docker compose config --images | grep '^postgres:')
db=$(docker run --rm -d -p 127.0.0.1::5432 -e POSTGRES_DB -e POSTGRES_USER -e POSTGRES_PASSWORD "$image")
trap 'docker rm -fv "$db" >/dev/null 2>&1 || true' EXIT
for attempt in {1..60}; do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null; then
        break
    fi
    if (( attempt == 60 )); then echo "PostgreSQL failed to start" >&2; exit 1; fi
    sleep 1
done
address=$(docker port "$db" 5432/tcp)
export SPRING_DATASOURCE_URL="jdbc:postgresql://$address/$POSTGRES_DB"
export SPRING_DATASOURCE_USERNAME="$POSTGRES_USER" SPRING_DATASOURCE_PASSWORD="$POSTGRES_PASSWORD"
cd backend
./gradlew build --rerun-tasks "$@"
