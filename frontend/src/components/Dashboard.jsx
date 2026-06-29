import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, ArcElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { getOverviewAnalytics, getUrls } from '../api/client';

const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

ChartJS.register(
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, ArcElement, Tooltip, Legend, Filler
);

const DARK = {
  x: { ticks: { color: '#7c7c9a' }, grid: { color: '#1e1e32' } },
  y: { ticks: { color: '#7c7c9a' }, grid: { color: '#1e1e32' } },
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [urls, setUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getOverviewAnalytics(), getUrls()])
      .then(([ov, ur]) => {
        setOverview(ov);
        setUrls(ur);
      })
      .catch((err) =>
        setError(err.response?.data?.error || 'Failed to load dashboard. Is the backend running?')
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="page">
        <p className="loading">
          <span className="spinner" />
          Loading dashboard…
        </p>
      </div>
    );

  if (error)
    return (
      <div className="page">
        <div className="error-banner" style={{ maxWidth: 500, margin: '4rem auto' }}>
          ⚠ {error}
        </div>
      </div>
    );

  const last7Labels = overview.last7Days.map((r) =>
    new Date(r.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
  );

  const clickLineData = {
    labels: last7Labels,
    datasets: [
      {
        label: 'Clicks',
        data: overview.last7Days.map((r) => parseInt(r.count)),
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99,102,241,0.12)',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: '#6366f1',
        pointBorderColor: '#0d0d14',
        pointBorderWidth: 2,
      },
    ],
  };

  const deviceData = {
    labels: overview.deviceBreakdown.map((r) =>
      r.device_type.charAt(0).toUpperCase() + r.device_type.slice(1)
    ),
    datasets: [
      {
        data: overview.deviceBreakdown.map((r) => parseInt(r.count)),
        backgroundColor: ['#6366f1', '#22c55e', '#f59e0b'],
        borderColor: '#0d0d14',
        borderWidth: 3,
      },
    ],
  };

  const topUrlsData = {
    labels: overview.topUrls.map((r) => r.short_code),
    datasets: [
      {
        label: 'Clicks',
        data: overview.topUrls.map((r) => r.click_count),
        backgroundColor: [
          'rgba(99,102,241,0.75)',
          'rgba(139,92,246,0.75)',
          'rgba(34,197,94,0.75)',
          'rgba(245,158,11,0.75)',
          'rgba(239,68,68,0.75)',
        ],
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="page">
      {/* ── Page Header ──────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Overview analytics across all your short links</p>
        </div>
      </div>

      {/* ── Stat Cards ───────────────────────────────── */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Links</div>
          <div className="stat-value">{overview.totalUrls.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Clicks</div>
          <div className="stat-value">{overview.totalClicks.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg. Clicks / Link</div>
          <div className="stat-value">
            {overview.totalUrls > 0
              ? Math.round(overview.totalClicks / overview.totalUrls).toLocaleString()
              : '—'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Top Link</div>
          <div
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              marginTop: '0.4rem',
              color: 'var(--primary)',
              cursor: overview.topUrls[0] ? 'pointer' : 'default',
            }}
            onClick={() =>
              overview.topUrls[0] && navigate(`/analytics/${overview.topUrls[0].short_code}`)
            }
          >
            {overview.topUrls[0]?.short_code || '—'}
          </div>
        </div>
      </div>

      {/* ── Charts ───────────────────────────────────── */}
      <div className="chart-grid">
        {/* Clicks over last 7 days — full width */}
        <div className="chart-box" style={{ gridColumn: 'span 2' }}>
          <h3>Clicks — Last 7 Days</h3>
          {overview.last7Days.length > 0 ? (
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
            <p className="empty">No click data in the last 7 days</p>
          )}
        </div>

        {/* Device breakdown */}
        <div className="chart-box">
          <h3>Device Breakdown</h3>
          {overview.deviceBreakdown.length > 0 ? (
            <Doughnut
              data={deviceData}
              options={{
                responsive: true,
                plugins: {
                  legend: { position: 'bottom', labels: { color: '#7c7c9a', padding: 16 } },
                },
              }}
            />
          ) : (
            <p className="empty">No device data yet</p>
          )}
        </div>

        {/* Top URLs */}
        <div className="chart-box">
          <h3>Top Links by Clicks</h3>
          {overview.topUrls.length > 0 ? (
            <Bar
              data={topUrlsData}
              options={{
                responsive: true,
                plugins: { legend: { display: false } },
                scales: DARK,
                indexAxis: 'y',
                onClick: (_, elements) => {
                  if (elements.length > 0) {
                    const idx = elements[0].index;
                    navigate(`/analytics/${overview.topUrls[idx].short_code}`);
                  }
                },
              }}
            />
          ) : (
            <p className="empty">No links yet</p>
          )}
        </div>
      </div>

      {/* ── Recent URLs Table ─────────────────────────── */}
      <div style={{ marginTop: '2rem' }}>
        <div className="section-title">All Links</div>
        <div className="url-table-wrap">
          {urls.length === 0 ? (
            <p className="empty">No links yet — shorten your first URL!</p>
          ) : (
            <table className="url-table" id="dashboard-urls-table">
              <thead>
                <tr>
                  <th>Short Code</th>
                  <th>Original URL</th>
                  <th>Clicks</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {urls.map((row) => (
                  <tr key={row.short_code}>
                    <td>
                      <a
                        href={`${BACKEND_URL}/${row.short_code}`}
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
                      <span className="badge badge-green">
                        {row.click_count.toLocaleString()}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-icon"
                        id={`dash-analytics-${row.short_code}`}
                        onClick={() => navigate(`/analytics/${row.short_code}`)}
                      >
                        📊 Analytics
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
