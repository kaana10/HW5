require('dotenv').config();

// Prefer IPv4 for DNS (avoids SSL/TLS handshake errors with MongoDB Atlas on Node 17+)
const dns = require('dns');
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const express = require('express');
const path = require('path');
const fs = require('fs');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const URI = process.env.REACT_APP_MONGODB_URI || process.env.MONGODB_URI || process.env.REACT_APP_MONGO_URI;
const DB = 'chatapp';

// Ensure URI has database and Atlas options (can avoid SSL/TLS issues)
function getMongoUri() {
  if (!URI || typeof URI !== 'string') return URI;
  let u = URI.trim();
  const hostEnd = u.match(/\.mongodb\.net\/?/);
  if (hostEnd) {
    const afterHost = u.slice(hostEnd.index + hostEnd[0].length);
    const hasPath = afterHost && !afterHost.startsWith('?');
    const hasQuery = afterHost.includes('?');
    if (!hasPath) {
      const base = u.slice(0, hostEnd.index + hostEnd[0].length);
      u = base + (base.endsWith('/') ? '' : '/') + DB;
      if (!hasQuery) u += '?retryWrites=true&w=majority';
    }
  }
  return u;
}

let db;
let lastMongoError = null;
let connectPromise = null;

async function connect() {
  const uri = getMongoUri();
  if (!uri) {
    lastMongoError = 'No MONGODB_URI or REACT_APP_MONGODB_URI in .env';
    throw new Error(lastMongoError);
  }
  lastMongoError = 'Connecting to MongoDB…';
  try {
    const client = await MongoClient.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
      family: 4,
      lookup: (hostname, options, callback) => {
        dns.lookup(hostname, { family: 4, ...options }, callback);
      },
    });
    db = client.db(DB);
    lastMongoError = null;
    console.log('MongoDB connected');
  } catch (err) {
    lastMongoError = err.message;
    console.error('MongoDB connection failed:', err.message);
    if (/tls|ssl|certificate|ECONNREFUSED|authentication|timed out/i.test(err.message)) {
      console.error('→ In Atlas: Network Access (add IP or 0.0.0.0/0), Database Access (user/password). Use Node 18+.');
    }
    throw err;
  }
}

function dbUnavailable(res) {
  return res.status(503).json({
    error: 'Database not connected.',
    hint: lastMongoError || 'Check server terminal. In Atlas: Network Access (allow your IP or 0.0.0.0/0) and Database Access (correct user/password). Use Node 18+.',
  });
}

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family:sans-serif;padding:2rem;background:#00356b;color:white;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0">
        <div style="text-align:center">
          <h1>Chat API Server</h1>
          <p>Backend is running. Use the React app at <a href="http://localhost:3000" style="color:#ffd700">localhost:3000</a></p>
          <p><a href="/api/status" style="color:#ffd700">Check DB status</a></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/api/status', async (req, res) => {
  try {
    if (!db) {
      return res.status(503).json({
        error: 'Database not connected.',
        hint: lastMongoError || 'Check server terminal. In Atlas: Network Access and Database Access.',
        usersCount: null,
        sessionsCount: null,
      });
    }
    const usersCount = await db.collection('users').countDocuments();
    const sessionsCount = await db.collection('sessions').countDocuments();
    res.json({ usersCount, sessionsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = String(username).trim().toLowerCase();
    const existing = await db.collection('users').findOne({ username: name });
    if (existing) return res.status(400).json({ error: 'Username already exists' });
    const hashed = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      username: name,
      password: hashed,
      email: email ? String(email).trim().toLowerCase() : null,
      firstName: firstName ? String(firstName).trim() : null,
      lastName: lastName ? String(lastName).trim() : null,
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/login', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = username.trim().toLowerCase();
    const user = await db.collection('users').findOne({ username: name });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid password' });
    res.json({
      ok: true,
      username: name,
      firstName: user.firstName || null,
      lastName: user.lastName || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sessions ─────────────────────────────────────────────────────────────────

app.get('/api/sessions', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'username required' });
    const sessions = await db
      .collection('sessions')
      .find({ username })
      .sort({ createdAt: -1 })
      .toArray();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        agent: s.agent || null,
        title: s.title || null,
        createdAt: s.createdAt,
        messageCount: (s.messages || []).length,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { username, agent } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });
    const { title } = req.body;
    const result = await db.collection('sessions').insertOne({
      username,
      agent: agent || null,
      title: title || null,
      createdAt: new Date().toISOString(),
      messages: [],
    });
    res.json({ id: result.insertedId.toString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sessions/:id', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    await db.collection('sessions').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sessions/:id/title', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { title } = req.body;
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { title } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

app.post('/api/messages', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { session_id, role, content, imageData, charts, toolCalls } = req.body;
    if (!session_id || !role || content === undefined)
      return res.status(400).json({ error: 'session_id, role, content required' });
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(imageData && {
        imageData: Array.isArray(imageData) ? imageData : [imageData],
      }),
      ...(charts?.length && { charts }),
      ...(toolCalls?.length && { toolCalls }),
    };
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(session_id) },
      { $push: { messages: msg } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', async (req, res) => {
  try {
    if (!db) return dbUnavailable(res);
    const { session_id } = req.query;
    if (!session_id) return res.status(400).json({ error: 'session_id required' });
    const doc = await db
      .collection('sessions')
      .findOne({ _id: new ObjectId(session_id) });
    const raw = doc?.messages || [];
    const msgs = raw.map((m, i) => {
      const arr = m.imageData
        ? Array.isArray(m.imageData)
          ? m.imageData
          : [m.imageData]
        : [];
      return {
        id: `${doc._id}-${i}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        images: arr.length
          ? arr.map((img) => ({ data: img.data, mimeType: img.mimeType }))
          : undefined,
        charts: m.charts?.length ? m.charts : undefined,
        toolCalls: m.toolCalls?.length ? m.toolCalls : undefined,
      };
    });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── YouTube channel data ─────────────────────────────────────────────────────

const YOUTUBE_API_KEY = process.env.REACT_APP_YOUTUBE_API_KEY || process.env.YOUTUBE_API_KEY;

function parseISO8601Duration(d) {
  if (!d || typeof d !== 'string') return null;
  const match = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

app.post('/api/youtube/channel', async (req, res) => {
  try {
    if (!YOUTUBE_API_KEY) {
      return res.status(503).json({ error: 'YouTube API key not configured. Set YOUTUBE_API_KEY or REACT_APP_YOUTUBE_API_KEY in .env' });
    }
    const { channelId, handle, maxVideos: rawMax, saveToPublic } = req.body;
    const maxVideos = Math.min(100, Math.max(1, parseInt(rawMax, 10) || 10));

    let resolvedChannelId = channelId;
    if (!resolvedChannelId && handle) {
      const handleParam = handle.startsWith('@') ? handle : `@${handle}`;
      const handleClean = handleParam.replace(/^@/, '');
      // Try forHandle first (works for modern @handles)
      let chRes = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&forHandle=${encodeURIComponent(handleParam)}&key=${YOUTUBE_API_KEY}`
      );
      let chData = await chRes.json();
      if (chData.error) {
        return res.status(400).json({ error: 'YouTube API: ' + (chData.error.message || JSON.stringify(chData.error)) });
      }
      // If forHandle returns nothing, try search (works for custom URLs like Dude Perfect)
      if (!chData.items || chData.items.length === 0) {
        // Try handle as-is, title-case, and known channel names for common handles
        const titleCase = (s) => s.split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        const knownNames = { dudeperfect: 'Dude Perfect', veritasium: 'Veritasium' };
        const searchQueries = [
          handleClean,
          handleClean.charAt(0).toUpperCase() + handleClean.slice(1).toLowerCase(),
          handleClean.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (c) => c.toUpperCase()),
          knownNames[handleClean.toLowerCase()],
        ].filter((q, i, arr) => q && arr.indexOf(q) === i);
        for (const q of searchQueries) {
          const searchRes = await fetch(
            `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(q)}&maxResults=5&key=${YOUTUBE_API_KEY}`
          );
          const searchData = await searchRes.json();
          if (searchData.error) {
            return res.status(400).json({ error: 'YouTube API: ' + (searchData.error.message || JSON.stringify(searchData.error)) });
          }
          const channelItem = searchData.items && searchData.items.find((it) => it.id && it.id.kind === 'youtube#channel' && it.id.channelId);
          if (channelItem) {
            resolvedChannelId = channelItem.id.channelId;
            break;
          }
        }
      } else {
        resolvedChannelId = chData.items[0].id;
      }
      if (!resolvedChannelId) {
        return res.status(400).json({ error: 'Channel not found for handle: ' + handleParam + '. Try the channel URL (e.g. youtube.com/channel/UC...) or paste the channel ID from the channel About page.' });
      }
    }
    if (!resolvedChannelId) {
      return res.status(400).json({ error: 'Provide channelId or handle (e.g. veritasium) in request body' });
    }

    const chRes = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&id=${resolvedChannelId}&key=${YOUTUBE_API_KEY}`
    );
    const chData = await chRes.json();
    if (!chData.items || chData.items.length === 0) {
      return res.status(400).json({ error: 'Channel not found' });
    }
    const uploadsPlaylistId = chData.items[0].contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsPlaylistId) {
      return res.status(400).json({ error: 'Channel has no uploads playlist' });
    }

    const videoIds = [];
    let nextPageToken = null;
    do {
      const plRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${uploadsPlaylistId}&maxResults=50&key=${YOUTUBE_API_KEY}${nextPageToken ? '&pageToken=' + nextPageToken : ''}`
      );
      const plData = await plRes.json();
      const items = plData.items || [];
      for (const item of items) {
        const vid = item.contentDetails?.videoId;
        if (vid) videoIds.push(vid);
        if (videoIds.length >= maxVideos) break;
      }
      nextPageToken = plData.nextPageToken || null;
      if (videoIds.length >= maxVideos) break;
    } while (nextPageToken);

    const ids = videoIds.slice(0, maxVideos);
    const videos = [];
    for (let i = 0; i < ids.length; i += 50) {
      const batch = ids.slice(i, i + 50);
      const vRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${batch.join(',')}&key=${YOUTUBE_API_KEY}`
      );
      const vData = await vRes.json();
      const items = vData.items || [];
      for (const v of items) {
        const vid = v.id;
        const sn = v.snippet || {};
        const stat = v.statistics || {};
        const content = v.contentDetails || {};
        const durationSec = parseISO8601Duration(content.duration);
        videos.push({
          video_id: vid,
          video_url: `https://www.youtube.com/watch?v=${vid}`,
          title: sn.title || '',
          description: (sn.description || '').slice(0, 5000),
          duration_seconds: durationSec,
          duration: content.duration || null,
          published_at: sn.publishedAt || null,
          view_count: parseInt(stat.viewCount, 10) || 0,
          like_count: parseInt(stat.likeCount, 10) || 0,
          comment_count: parseInt(stat.commentCount, 10) || 0,
          thumbnail_url: sn.thumbnails?.high?.url || sn.thumbnails?.default?.url || null,
          transcript: null,
        });
      }
    }

    let YoutubeTranscript;
    try {
      YoutubeTranscript = require('youtube-transcript').YoutubeTranscript;
    } catch {
      YoutubeTranscript = null;
    }
    if (YoutubeTranscript) {
      for (let i = 0; i < videos.length; i++) {
        try {
          const segments = await YoutubeTranscript.fetchTranscript(videos[i].video_id);
          videos[i].transcript = segments.map((s) => s.text).join(' ');
        } catch {
          videos[i].transcript = null;
        }
      }
    }

    const channelTitle = (chData.items[0].snippet || {}).title || 'Channel';
    const safeName = channelTitle.replace(/[^a-z0-9_-]/gi, '_').slice(0, 40);
    const filename = `${safeName}-${videos.length}-videos.json`;

    if (saveToPublic) {
      const exportDir = path.join(process.cwd(), 'channel-exports');
      try {
        if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });
        const outPath = path.join(exportDir, filename);
        fs.writeFileSync(outPath, JSON.stringify({ channelTitle, videos }, null, 2), 'utf8');
      } catch (e) {
        console.error('[YouTube] Failed to save to channel-exports:', e.message);
      }
    }

    res.json({ channelTitle, videos, filename });
  } catch (err) {
    console.error('[YouTube channel]', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Generate image (placeholder; replace with Imagen/API for production) ─────
app.post('/api/generate-image', async (req, res) => {
  try {
    const { text_prompt, anchor_image_base64 } = req.body;
    if (!text_prompt) return res.status(400).json({ error: 'text_prompt required' });
    // Visible placeholder: SVG with prompt text so the user sees something (not a 1x1 transparent pixel)
    const label = String(text_prompt).slice(0, 40) + (String(text_prompt).length > 40 ? '…' : '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="200" viewBox="0 0 280 200"><rect width="280" height="200" fill="#e8eaf6"/><text x="140" y="90" text-anchor="middle" fill="#3949ab" font-family="sans-serif" font-size="14" font-weight="bold">Generated image</text><text x="140" y="115" text-anchor="middle" fill="#5c6bc0" font-family="sans-serif" font-size="12">"${label.replace(/"/g, '&quot;')}"</text><text x="140" y="155" text-anchor="middle" fill="#9fa8da" font-family="sans-serif" font-size="11">(placeholder — add Imagen/API for real generation)</text></svg>`;
    const imageData = Buffer.from(svg, 'utf8').toString('base64');
    res.json({ imageData, mimeType: 'image/svg+xml' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;

// Start server first; connect to MongoDB in background
app.listen(PORT, () => {
  console.log(`Server on http://localhost:${PORT}`);
  connectPromise = connect()
    .then(() => console.log('MongoDB connected'))
    .catch((err) => {
      console.error('MongoDB connection failed:', err.message);
      console.error('API will return 503 until MongoDB is available. Check Atlas Network Access and Database Access.');
    });
});
