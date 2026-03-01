export default function VideoCard({ video_url, title, thumbnail_url }) {
  return (
    <div
      className="video-card"
      role="button"
      tabIndex={0}
      onClick={() => window.open(video_url, '_blank', 'noopener,noreferrer')}
      onKeyDown={(e) => e.key === 'Enter' && window.open(video_url, '_blank', 'noopener,noreferrer')}
    >
      {thumbnail_url ? (
        <img src={thumbnail_url} alt="" className="video-card-thumb" />
      ) : (
        <div className="video-card-thumb video-card-thumb-placeholder">▶</div>
      )}
      <div className="video-card-info">
        <span className="video-card-title">{title || 'Video'}</span>
        <span className="video-card-hint">Click to open on YouTube</span>
      </div>
    </div>
  );
}
