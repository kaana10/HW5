import { useState, useRef } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function MetricVsTimeChart({ data, valueField, timeField }) {
  const [enlarged, setEnlarged] = useState(false);
  const chartContainerRef = useRef(null);

  if (!data?.length) return null;

  const formatDate = (str) => {
    try {
      const d = new Date(str);
      return d.toLocaleDateString([], { month: 'short', year: '2-digit', day: 'numeric' });
    } catch {
      return str;
    }
  };

  const chartData = data.map((p) => ({
    ...p,
    dateLabel: formatDate(p.date),
    [valueField]: p.value,
  }));

  const downloadChart = () => {
    const container = chartContainerRef.current;
    const svg = container?.querySelector('svg');
    if (svg) {
      const svgStr = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([svgStr], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `plot-${valueField}-vs-time.svg`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="metric-vs-time-chart" ref={chartContainerRef}>
      <div className="metric-vs-time-chart-inner">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
            <XAxis
              dataKey="dateLabel"
              tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={55}
            />
            <Tooltip
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="metric-vs-time-tooltip">
                    <p>{label}</p>
                    <p><strong>{valueField}:</strong> {payload[0]?.value?.toLocaleString?.() ?? payload[0]?.value}</p>
                  </div>
                ) : null
              }
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            />
            <Line
              type="monotone"
              dataKey={valueField}
              stroke="rgba(99, 102, 241, 0.9)"
              strokeWidth={2}
              dot={{ fill: 'rgba(99, 102, 241, 0.6)', r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
        <div className="metric-vs-time-actions">
          <button type="button" className="metric-vs-time-btn" onClick={() => setEnlarged(true)}>
            Enlarge
          </button>
          <button
            type="button"
            className="metric-vs-time-btn"
            onClick={downloadChart}
          >
            Download
          </button>
        </div>
      </div>

      {enlarged && (
        <div className="metric-vs-time-modal" onClick={() => setEnlarged(false)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Escape' && setEnlarged(false)}>
          <div className="metric-vs-time-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>{valueField} vs time</h3>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                <XAxis dataKey="dateLabel" tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.12)' }} tickLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                <Tooltip
                  content={({ active, payload, label }) => (active && payload?.length ? <div className="metric-vs-time-tooltip"><p>{label}</p><p><strong>{valueField}:</strong> {payload[0]?.value?.toLocaleString?.() ?? payload[0]?.value}</p></div> : null)}
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                />
                <Line type="monotone" dataKey={valueField} stroke="rgba(99, 102, 241, 0.9)" strokeWidth={2} dot={{ fill: 'rgba(99, 102, 241, 0.6)', r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
            <button type="button" className="metric-vs-time-close" onClick={() => setEnlarged(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
