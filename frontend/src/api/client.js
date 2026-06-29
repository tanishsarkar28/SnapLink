import axios from 'axios';

// In dev, Vite proxies /api → http://localhost:5000
// In prod, replace with your deployed API URL
const api = axios.create({
  // In dev: Vite proxies /api → localhost:5000
  // In prod: VITE_API_URL = https://your-backend.railway.app/api
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
});

export async function shortenUrl(url) {
  const { data } = await api.post('/shorten', { url });
  return data; // { shortCode, shortUrl, originalUrl }
}

export async function getUrls() {
  const { data } = await api.get('/urls');
  return data; // array of { short_code, original_url, click_count, created_at }
}

export async function getOverviewAnalytics() {
  const { data } = await api.get('/analytics/overview');
  return data;
}

export async function getUrlAnalytics(shortCode) {
  const { data } = await api.get(`/analytics/${shortCode}`);
  return data;
}
