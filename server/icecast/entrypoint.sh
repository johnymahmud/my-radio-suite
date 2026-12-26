#!/bin/sh
set -e

mkdir -p /var/log/icecast2 /tmp
chown -R icecast:icecast /var/log/icecast2 /tmp

# Export defaults for any unset environment variables
export ICECAST_PORT="${ICECAST_PORT:-8000}"
export ICECAST_MAX_CLIENTS="${ICECAST_MAX_CLIENTS:-1000}"
export ICECAST_MAX_SOURCES="${ICECAST_MAX_SOURCES:-10}"
export ICECAST_BURST_SIZE="${ICECAST_BURST_SIZE:-131072}"
export ICECAST_SOURCE_PASSWORD="${ICECAST_SOURCE_PASSWORD:-CharuLiveSource2026!}"
export ICECAST_RELAY_PASSWORD="${ICECAST_RELAY_PASSWORD:-CharuLiveRelay2026!}"
export ICECAST_ADMIN_USER="${ICECAST_ADMIN_USER:-admin}"
export ICECAST_ADMIN_PASSWORD="${ICECAST_ADMIN_PASSWORD:-CharuAdminSecure2026!}"

# Render runtime Icecast configuration from template without modifying mounted source file
envsubst '${ICECAST_PORT} ${ICECAST_MAX_CLIENTS} ${ICECAST_MAX_SOURCES} ${ICECAST_BURST_SIZE} ${ICECAST_SOURCE_PASSWORD} ${ICECAST_RELAY_PASSWORD} ${ICECAST_ADMIN_USER} ${ICECAST_ADMIN_PASSWORD}' \
    < /etc/icecast2/icecast.xml.template \
    > /tmp/icecast.xml

chown icecast:icecast /tmp/icecast.xml
chmod 600 /tmp/icecast.xml

echo "[Radio Charu Engine] Starting Icecast2 Media Server on port ${ICECAST_PORT}..."
exec su-exec icecast icecast -c /tmp/icecast.xml
