import { useState, useRef } from 'react';
import './YouTubeDownload.css';

const API = process.env.REACT_APP_API_URL || '';

export default function YouTubeDownload() {
  const [url, setUrl] = useState('https://www.youtube.com/@veritasium');
  const [maxVideos, setMaxVideos] = useState(10);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [downloadBlob, setDownloadBlob] = useState(null);
  const [downloadFilename, setDownloadFilename] = useState('');
  const [saveToPublic, setSaveToPublic] = useState(false);
  const progressIntervalRef = useRef(null);

  const parseChannelInput = (input) => {
    const s = (input || '').trim();
    // /channel/UCxxxx
    const channelMatch = s.match(/youtube\.com\/channel\/([A-Za-z0-9_-]+)/);
    if (channelMatch) return { type: 'channelId', value: channelMatch[1] };
    // @handle or youtube.com/@handle
    const handleMatch = s.match(/(?:youtube\.com\/)?@([A-Za-z0-9_.-]+)/);
    if (handleMatch) return { type: 'handle', value: handleMatch[1] };
    // /c/custom or /user/username
    return null;
  };

  const handleDownload = async () => {
    setError('');
    setDownloadBlob(null);
    setStatus('Starting…');
    setProgress(0);

    const parsed = parseChannelInput(url);
    if (!parsed) {
      setError('Please enter a valid YouTube channel URL (e.g. https://www.youtube.com/@veritasium or https://www.youtube.com/channel/UC...)');
      return;
    }

    const max = Math.min(100, Math.max(1, parseInt(maxVideos, 10) || 10));
    setMaxVideos(max);

    progressIntervalRef.current = setInterval(() => {
      setProgress((p) => (p < 90 ? p + 5 : 90));
    }, 400);

    try {
      const res = await fetch(`${API}/api/youtube/channel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          channelId: parsed.type === 'channelId' ? parsed.value : undefined,
          handle: parsed.type === 'handle' ? parsed.value : undefined,
          maxVideos: max,
          saveToPublic: !!saveToPublic,
        }),
      });

      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setProgress(100);

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || res.statusText);
      }

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setStatus('Done. Download your file below.');

      const blob = new Blob([JSON.stringify(data.videos ? { channelTitle: data.channelTitle, videos: data.videos } : data, null, 2)], { type: 'application/json' });
      setDownloadBlob(blob);
      setDownloadFilename(data.filename || 'channel-data.json');
    } catch (err) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setError(err.message || 'Download failed');
      setStatus('');
      setProgress(0);
    }
  };

  const handleSaveBlob = () => {
    if (!downloadBlob || !downloadFilename) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(downloadBlob);
    a.download = downloadFilename;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="youtube-download">
      <header className="youtube-download-header">
        <h1 className="youtube-download-title">YouTube Channel Download</h1>
        <p className="youtube-download-desc">
          Enter a YouTube channel URL to download metadata (title, description, transcript when available, duration, release date, views, likes, comments, video URL) for up to 100 videos.
        </p>
      </header>

      <div className="youtube-download-form">
        <label className="youtube-download-label">
          Channel URL
          <input
            type="url"
            className="youtube-download-input"
            placeholder="https://www.youtube.com/@veritasium"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <label className="youtube-download-label">
          Max videos (1–100)
          <input
            type="number"
            min={1}
            max={100}
            className="youtube-download-input youtube-download-number"
            value={maxVideos}
            onChange={(e) => setMaxVideos(e.target.value)}
          />
        </label>
        <label className="youtube-download-label youtube-download-check">
          <input
            type="checkbox"
            checked={saveToPublic}
            onChange={(e) => setSaveToPublic(e.target.checked)}
          />
          <span>Save to project folder (channel-exports) — no page refresh</span>
        </label>
        <button
          type="button"
          className="youtube-download-btn"
          onClick={handleDownload}
          disabled={progress > 0 && progress < 100}
        >
          Download Channel Data
        </button>
      </div>

      {status && (
        <div className="youtube-download-status">{status}</div>
      )}

      {(progress > 0 || error) && (
        <div className="youtube-download-progress-wrap">
          <div className="youtube-download-progress-bar">
            <div
              className="youtube-download-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          {error && <p className="youtube-download-error">{error}</p>}
        </div>
      )}

      {downloadBlob && (
        <div className="youtube-download-result">
          <button type="button" className="youtube-download-save-btn" onClick={handleSaveBlob}>
            Download {downloadFilename}
          </button>
        </div>
      )}
    </div>
  );
}
