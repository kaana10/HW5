import { useState } from 'react';

export default function GeneratedImageBlock({ imageData, mimeType, message }) {
  const [enlarged, setEnlarged] = useState(false);

  if (!imageData && message) {
    return <div className="generated-image-placeholder">{message}</div>;
  }

  if (!imageData) return null;

  const src = `data:${mimeType || 'image/png'};base64,${imageData}`;

  const download = () => {
    const a = document.createElement('a');
    a.href = src;
    a.download = 'generated-image.png';
    a.click();
  };

  return (
    <>
      <div className="generated-image-block">
        <img
          src={src}
          alt="Generated"
          className="generated-image-img"
          onClick={() => setEnlarged(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setEnlarged(true)}
        />
        <div className="generated-image-actions">
          <button type="button" className="metric-vs-time-btn" onClick={() => setEnlarged(true)}>Enlarge</button>
          <button type="button" className="metric-vs-time-btn" onClick={download}>Download</button>
        </div>
      </div>
      {enlarged && (
        <div className="metric-vs-time-modal" onClick={() => setEnlarged(false)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Escape' && setEnlarged(false)}>
          <div className="metric-vs-time-modal-content" onClick={(e) => e.stopPropagation()}>
            <img src={src} alt="Generated (enlarged)" className="generated-image-enlarged" />
            <button type="button" className="metric-vs-time-close" onClick={() => setEnlarged(false)}>Close</button>
            <button type="button" className="metric-vs-time-btn" style={{ marginTop: 8 }} onClick={download}>Download</button>
          </div>
        </div>
      )}
    </>
  );
}
