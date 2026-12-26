/**
 * Radio Charu - Caster.fm Style Broadcaster Admin Configuration
 * Supports Dynamic Hostname Detection and Cloudflare Zero Trust Edge Tunnel
 */
function detectAdminBaseUrl() {
  const storedDomain = localStorage.getItem('rc_stream_domain');
  if (storedDomain) {
    return storedDomain;
  }

  const protocol = window.location.protocol;
  const hostname = window.location.hostname;

  if ((protocol === 'http:' || protocol === 'https:') && hostname) {
    const isStaticCloudHost = hostname.endsWith('.web.app') || hostname.endsWith('.firebaseapp.com');
    if (!isStaticCloudHost) {
      return window.location.origin;
    }
  }

  return 'http://localhost:8000';
}

const BASE_SERVER_URL = detectAdminBaseUrl();

const ADMIN_CONFIG = {
  SUITE_NAME: 'My Radio Suite',
  STATION_NAME: 'Radio Friday (রেডিও ফ্রাইডে)',
  PANEL_TITLE: 'Broadcaster Control Panel',

  // Ground-Truth Endpoints
  ICECAST_STATUS_URL: `${BASE_SERVER_URL}/status-json.xsl`,
  ICECAST_ADMIN_URL: `${BASE_SERVER_URL}/admin/`,

  // Connection Credentials
  SERVER_TYPE: 'Icecast 2',
  DEFAULT_HOST: window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' 
    ? window.location.hostname 
    : 'localhost',
  DEFAULT_PORT: '8000',
  DEFAULT_MOUNT: '/live',
  DEFAULT_SOURCE_USER: 'source',
  DEFAULT_SOURCE_PASS: 'CharuLiveSource2026!',
  DEFAULT_FORMAT: 'MP3 192kbps Stereo',

  // Authentication Passkey
  ADMIN_PASSKEY: 'charuAdmin2026',

  // Strict ground-truth polling interval (2500ms)
  POLL_INTERVAL_MS: 2500
};

// Allow runtime URL query param overrides
(function initAdminConfig() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('host')) {
    ADMIN_CONFIG.DEFAULT_HOST = params.get('host');
  }
  if (params.has('port')) {
    ADMIN_CONFIG.DEFAULT_PORT = params.get('port');
  }
  if (params.has('status')) {
    ADMIN_CONFIG.ICECAST_STATUS_URL = params.get('status');
  }
})();
