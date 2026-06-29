import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, ArcElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { getUrlAnalytics } from '../api/client';

const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

ChartJS.register(
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, ArcElement, Tooltip, Legend, Filler
);

const DARK = {
  x: { ticks: { color: '#7c7c9a' }, grid: { color: '#1e1e32' } },
  y: { ticks: { color: '#7c7c9a' }, grid: { color: '#1e1e32' } },
};

export default function UrlAnalytics() {
  const { shortCode } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getUrlAnalytics(shortCode)
      .then(setData)
      .catch((err) => setError(err.response?.data?.error || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, [shortCode]);

  if (loading)
    return (
      <div className="page">
        <p className="loading">
          <span className="spinner" />Loading analytics…
        </p>
      </div>
    );
  if (error)
    return (
      <div className="page">
        <p className="empty">⚠ {error}</p>
      </div>
    );
  if (!data) return null;

  const { url, dailyClicks, deviceBreakdown, browserBreakdown, countryBreakdown, refererBreakdown } = data;
  const shortUrl = `${BACKEND_URL}/${shortCode}`;

  // ── Chart datasets ──────────────────────────────────────────
  const clickLineData = {
    labels: dailyClicks.map((r) =>
      new Date(r.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Clicks',
        data: dailyClicks.map((r) => parseInt(r.count)),
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99,102,241,0.12)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: '#6366f1',
        pointBorderColor: '#0d0d14',
        pointBorderWidth: 2,
      },
    ],
  };

  const deviceData = {
    labels: deviceBreakdown.map(
      (r) => r.device_type.charAt(0).toUpperCase() + r.device_type.slice(1)
    ),
    datasets: [
      {
        data: deviceBreakdown.map((r) => parseInt(r.count)),
        backgroundColor: ['#6366f1', '#22c55e', '#f59e0b'],
        borderColor: '#0d0d14',
        borderWidth: 3,
      },
    ],
  };

  const countryData = {
    labels: countryBreakdown.map((r) => r.country),
    datasets: [
      {
        label: 'Clicks',
        data: countryBreakdown.map((r) => parseInt(r.count)),
        backgroundColor: 'rgba(99,102,241,0.7)',
        borderRadius: 4,
      },
    ],
  };

  const browserData = {
    labels: browserBreakdown.map((r) => r.browser),
    datasets: [
      {
        label: 'Clicks',
        data: browserBreakdown.map((r) => parseInt(r.count)),
        backgroundColor: 'rgba(34,197,94,0.7)',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="page">
      {/* ── Header ──────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <button
          className="btn btn-ghost"
          onClick={() => navigate(-1)}
          style={{ padding: '0.4rem 0.8rem' }}
          id="back-btn"
        >
          ← Back
        </button>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>
            Analytics:{' '}
            <span className="badge" style={{ fontSize: '1rem' }}>
              {shortCode}
            </span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
            <a href={url.original_url} target="_blank" rel="noreferrer">
              {url.original_url.length > 70
                ? url.original_url.slice(0, 70) + '…'
                : url.original_url}
            </a>
          </p>
        </div>
      </div>

      {/* ── Stat Cards ─────────────────────────────────────── */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Clicks</div>
          <div className="stat-value">{url.click_count.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Short URL</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--primary)', marginTop: '0.4rem', fontWeight: 500 }}>
            <a href={shortUrl} target="_blank" rel="noreferrer">{shortUrl}</a>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Created</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginTop: '0.4rem' }}>
            {new Date(url.created_at).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Top Country</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginTop: '0.4rem' }}>
            {countryBreakdown[0]?.country || '—'}
          </div>
        </div>
      </div>

      {/* ── Charts ─────────────────────────────────────────── */}
      <div className="chart-grid">
        {/* Daily Clicks — full width */}
        <div className="chart-box" style={{ gridColumn: 'span 2' }}>
          <h3>Daily Clicks — Last 30 Days</h3>
          {dailyClicks.length > 0 ? (
            <Line
              data={clickLineData}
              options={{
                responsive: true,
                plugins: {
                  legend: { display: false },
                  tooltip: { mode: 'index', intersect: false },
                },
                scales: DARK,
              }}
            />
          ) : (
            <p className="empty">No clicks recorded yet</p>
          )}
        </div>

        {/* Device breakdown */}
        <div className="chart-box">
          <h3>Device Type</h3>
          {deviceBreakdown.length > 0 ? (
            <Doughnut
              data={deviceData}
              options={{
                responsive: true,
                plugins: { legend: { position: 'bottom', labels: { color: '#7c7c9a', padding: 16 } } },
              }}
            />
          ) : (
            <p className="empty">No data</p>
          )}
        </div>

        {/* Browser breakdown */}
        <div className="chart-box">
          <h3>Top Browsers</h3>
          {browserBreakdown.length > 0 ? (
            <Bar
              data={browserData}
              options={{
                responsive: true,
                plugins: { legend: { display: false } },
                scales: DARK,
                indexAxis: 'y',
              }}
            />
          ) : (
            <p className="empty">No data</p>
          )}
        </div>

        {/* Country breakdown */}
        <div className="chart-box">
          <h3>Top Countries</h3>
          {countryBreakdown.length > 0 ? (
            <Bar
              data={countryData}
              options={{
                responsive: true,
                plugins: { legend: { display: false } },
                scales: DARK,
                indexAxis: 'y',
              }}
            />
          ) : (
            <p className="empty">No data</p>
          )}
        </div>

        {/* Referrers */}
        <div className="chart-box">
          <h3>Top Referrers</h3>
          {refererBreakdown.length === 0 ? (
            <p className="empty">No data</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {refererBreakdown.map((r) => {
                const max = refererBreakdown[0].count;
                const pct = max > 0 ? (r.count / max) * 100 : 0;
                return (
                  <div key={r.referer}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.8rem',
                        marginBottom: '0.2rem',
                      }}
                    >
                      <span
                        style={{
                          color: 'var(--text)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '200px',
                        }}
                      >
                        {r.referer}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>{r.count}</span>
                    </div>
                    <div
                      style={{
                        background: 'var(--surface-2)',
                        borderRadius: '999px',
                        height: '5px',
                      }}
                    >
                      <div
                        style={{
                          background: '#f59e0b',
                          borderRadius: '999px',
                          height: '5px',
                          width: `${pct}%`,
                          transition: 'width 0.6s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
