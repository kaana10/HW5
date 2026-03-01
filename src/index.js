import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

// Convert non-Error promise rejections so the error overlay shows a message instead of "Unknown promise rejection reason"
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  if (reason instanceof Error) return;
  const message = reason == null
    ? 'Unknown error'
    : typeof reason === 'object' && reason !== null && 'message' in reason
      ? String(reason.message)
      : typeof reason === 'object'
        ? JSON.stringify(reason)
        : String(reason);
  event.reason = new Error(message);
});

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
