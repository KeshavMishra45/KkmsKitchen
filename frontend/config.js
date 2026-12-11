// Local frontend uses the local API; deployed frontend uses Render.
const localHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

window.KKM_CONFIG = {
  API_BASE_URL: localHost ? 'http://localhost:5050' : 'https://kkmskitchen.onrender.com',
};
