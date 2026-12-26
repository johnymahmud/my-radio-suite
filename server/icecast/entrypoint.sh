#!/bin/sh
set -e

mkdir -p /var/log/icecast2 /tmp
chown -R icecast:icecast /var/log/icecast2 /tmp

# Export white-label station & server defaults for any unset environment variables
export STATION_NAME="${STATION_NAME:-Radio Friday}"
export STATION_DESCRIPTION="${STATION_DESCRIPTION:-Powered by My Radio Suite - 24/7 Live Online Radio}"
export STATION_LOCATION="${STATION_LOCATION:-Dhaka, Bangladesh}"
export STATION_URL="${STATION_URL:-https://myradiosuite.local}"
export ICECAST_PORT="${ICECAST_PORT:-8000}"
export ICECAST_MAX_CLIENTS="${ICECAST_MAX_CLIENTS:-1000}"
export ICECAST_MAX_SOURCES="${ICECAST_MAX_SOURCES:-10}"
export ICECAST_BURST_SIZE="${ICECAST_BURST_SIZE:-65535}"
export ICECAST_SOURCE_PASSWORD="${ICECAST_SOURCE_PASSWORD:-CharuLiveSource2026!}"
export ICECAST_RELAY_PASSWORD="${ICECAST_RELAY_PASSWORD:-CharuLiveRelay2026!}"
export ICECAST_ADMIN_USER="${ICECAST_ADMIN_USER:-admin}"
export ICECAST_ADMIN_PASSWORD="${ICECAST_ADMIN_PASSWORD:-CharuAdminSecure2026!}"

# Render runtime Icecast configuration from template without modifying mounted source file
envsubst '${STATION_NAME} ${STATION_DESCRIPTION} ${STATION_LOCATION} ${STATION_URL} ${ICECAST_PORT} ${ICECAST_MAX_CLIENTS} ${ICECAST_MAX_SOURCES} ${ICECAST_BURST_SIZE} ${ICECAST_SOURCE_PASSWORD} ${ICECAST_RELAY_PASSWORD} ${ICECAST_ADMIN_USER} ${ICECAST_ADMIN_PASSWORD}' \
    < /etc/icecast2/icecast.xml.template \
    > /tmp/icecast.xml

chown icecast:icecast /tmp/icecast.xml
chmod 600 /tmp/icecast.xml

echo "[My Radio Suite Engine] Starting Icecast2 for '${STATION_NAME}' on port ${ICECAST_PORT}..."
exec su-exec icecast icecast -c /tmp/icecast.xml
