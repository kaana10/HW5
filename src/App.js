import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubeDownload from './components/YouTubeDownload';
import './App.css';

function App() {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('chatapp_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return localStorage.getItem('chatapp_user'); // legacy: string username
    }
  });

  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (userObj) => {
    const u = typeof userObj === 'string' ? { username: userObj, firstName: null, lastName: null } : userObj;
    localStorage.setItem('chatapp_user', JSON.stringify(u));
    setUser(u);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
  };

  if (user) {
    const userObj = typeof user === 'string' ? { username: user, firstName: null, lastName: null } : user;
    return (
      <div className="app-with-tabs">
        <header className="app-tabs-header">
          <nav className="app-tabs-nav">
            <button
              type="button"
              className={`app-tab ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              Chat
            </button>
            <button
              type="button"
              className={`app-tab ${activeTab === 'youtube' ? 'active' : ''}`}
              onClick={() => setActiveTab('youtube')}
            >
              YouTube Channel Download
            </button>
          </nav>
          <button type="button" className="app-logout-btn" onClick={handleLogout}>
            Log out
          </button>
        </header>
        <main className="app-tabs-content">
          {activeTab === 'chat' ? (
            <Chat user={userObj} onLogout={handleLogout} />
          ) : (
            <YouTubeDownload />
          )}
        </main>
      </div>
    );
  }
  return <Auth onLogin={handleLogin} />;
}

export default App;
