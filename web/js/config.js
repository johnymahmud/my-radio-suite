/**
 * Radio Charu - Central Runtime Configuration
 * Supports Dynamic Hostname Detection, Cloudflare Zero Trust Edge Tunnel, and Localhost Fallback
 */
function detectBaseStreamUrl() {
  // 1. Explicit custom stream domain override stored in browser
  const storedDomain = localStorage.getItem('rc_stream_domain');
  if (storedDomain) {
    return storedDomain;
  }

  const protocol = window.location.protocol;
  const hostname = window.location.hostname;

  // 2. When served over HTTP/HTTPS via Nginx container (localhost:3000, LAN IP:3000, Cloudflare Tunnel, or custom domain),
  //    use same-origin reverse proxy (/live & /status-json.xsl) so remote laptops & phones work seamlessly!
  if ((protocol === 'http:' || protocol === 'https:') && hostname) {
    // Only exclude static-only cloud hosts without Nginx reverse proxy (unless same origin is stream.*)
    const isStaticCloudHost = hostname.endsWith('.web.app') || hostname.endsWith('.firebaseapp.com');
    if (!isStaticCloudHost) {
      return window.location.origin;
    }
  }

  // 3. Fallback for local file:// or unconfigured static preview
  return 'http://localhost:8000';
}

const BASE_EDGE_URL = detectBaseStreamUrl();

const CONFIG = {
  SUITE_NAME: 'My Radio Suite',
  STATION_NAME: 'রেডিও ফ্রাইডে',
  STATION_TAGLINE: 'কথা, গান ও মানুষের সংযোগ',
  STATION_LOCATION: 'Dhaka, Bangladesh',

  // Audio Stream Endpoint (Localhost or Cloudflare Edge Tunnel)
  DEFAULT_STREAM_URL: `${BASE_EDGE_URL}/live`,

  // Real-time Telemetry JSON Endpoint
  DEFAULT_STATUS_URL: `${BASE_EDGE_URL}/status-json.xsl`,

  // Polling interval for Icecast telemetry (milliseconds)
  POLL_INTERVAL_MS: 3000,

  // Stream reconnect backoff (milliseconds)
  RECONNECT_INTERVAL_MS: 3000,
  MAX_RECONNECT_ATTEMPTS: 5
};

// Allow runtime overrides via URL query params or localStorage
(function initRuntimeConfig() {
  const urlParams = new URLSearchParams(window.location.search);
  
  if (urlParams.has('stream')) {
    CONFIG.DEFAULT_STREAM_URL = urlParams.get('stream');
  } else if (localStorage.getItem('rc_stream_url')) {
    CONFIG.DEFAULT_STREAM_URL = localStorage.getItem('rc_stream_url');
  }

  if (urlParams.has('status')) {
    CONFIG.DEFAULT_STATUS_URL = urlParams.get('status');
  } else if (localStorage.getItem('rc_status_url')) {
    CONFIG.DEFAULT_STATUS_URL = localStorage.getItem('rc_status_url');
  }
})();
