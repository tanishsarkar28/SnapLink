import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { shortenUrl, getUrls } from '../api/client';

// Derive the redirect base URL from the env var or fall back to local backend
const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

function CopyToast({ show }) {
  return <div className={`toast${show ? ' show' : ''}`}>✅ Copied to clipboard!</div>;
}

function UrlRow({ row, onCopy }) {
  const navigate = useNavigate();
  const shortUrl = `${BACKEND_URL}/${row.short_code}`;

  return (
    <tr>
      <td>
        <a
          href={shortUrl}
          target="_blank"
          rel="noreferrer"
          className="url-short"
        >
          {row.short_code}
        </a>
      </td>
      <td>
        <span className="url-original" title={row.original_url}>
          {row.original_url}
        </span>
      </td>
      <td>
        <span className="badge badge-green">{row.click_count.toLocaleString()}</span>
      </td>
      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
        {new Date(row.created_at).toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}
      </td>
      <td>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            className="btn btn-icon"
            title="Copy short URL"
            id={`copy-${row.short_code}`}
            onClick={() => onCopy(shortUrl)}
          >
            📋
          </button>
          <button
            className="btn btn-icon"
            title="View analytics"
            id={`analytics-${row.short_code}`}
            onClick={() => navigate(`/analytics/${row.short_code}`)}
          >
            📊
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function Home() {
  const [inputUrl, setInputUrl] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [urls, setUrls] = useState([]);
  const [urlsLoading, setUrlsLoading] = useState(true);
  const [showToast, setShowToast] = useState(false);

  const fetchUrls = useCallback(async () => {
    try {
      const data = await getUrls();
      setUrls(data);
    } catch {
      // silently fail — table just stays empty
    } finally {
      setUrlsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUrls();
  }, [fetchUrls]);

  async function handleShorten(e) {
    e.preventDefault();
    if (!inputUrl.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await shortenUrl(inputUrl.trim());
      setResult(data);
      setInputUrl('');
      fetchUrls(); // refresh list
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2500);
    });
  }

  return (
    <div className="page">
      {/* ── Hero ───────────────────────────────────────── */}
      <div className="hero">
        <div className="hero-badge">⚡ Lightning Fast</div>
        <h1>Shorten. Share. Analyze.</h1>
        <p>
          Transform long URLs into sleek short links — backed by Redis caching
          and real-time analytics.
        </p>
      </div>

      {/* ── Shorten Card ───────────────────────────────── */}
      <div className="shorten-card">
        <form className="shorten-form" onSubmit={handleShorten} id="shorten-form">
          <input
            id="url-input"
            type="url"
            className="shorten-input"
            placeholder="Paste your long URL here… https://example.com/very/long/path"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            autoFocus
          />
          <button
            id="shorten-btn"
            type="submit"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" />
                Shortening…
              </>
            ) : (
              '✂ Shorten'
            )}
          </button>
        </form>

        {error && <div className="error-banner" id="error-msg">⚠ {error}</div>}

        {result && (
          <div className="result-banner" id="result-banner">
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                Your short link is ready:
              </div>
              <a
                className="result-url"
                href={result.shortUrl}
                target="_blank"
                rel="noreferrer"
                id="result-url"
              >
                {result.shortUrl}
              </a>
            </div>
            <button
              className="btn btn-icon"
              onClick={() => copyToClipboard(result.shortUrl)}
              id="copy-result-btn"
              title="Copy to clipboard"
            >
              📋 Copy
            </button>
          </div>
        )}
      </div>

      {/* ── Recent URLs ────────────────────────────────── */}
      <div className="section-title">
        🔗 Recent Links
        <span className="badge" style={{ marginLeft: '0.25rem' }}>{urls.length}</span>
      </div>

      <div className="url-table-wrap">
        {urlsLoading ? (
          <p className="loading">
            <span className="spinner" />Loading links…
          </p>
        ) : urls.length === 0 ? (
          <p className="empty">No links yet — shorten your first URL above!</p>
        ) : (
          <table className="url-table" id="urls-table">
            <thead>
              <tr>
                <th>Short Code</th>
                <th>Original URL</th>
                <th>Clicks</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {urls.map((row) => (
                <UrlRow key={row.short_code} row={row} onCopy={copyToClipboard} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <CopyToast show={showToast} />
    </div>
  );
}
