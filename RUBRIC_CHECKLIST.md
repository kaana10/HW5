# Homework 5 — Rubric Checklist

Use this to verify each requirement before submission and during demo.

---

## 1. Chat personalization (10 pts)

**Requirement:** First Name and Last Name are added to the Create Account form, saved in the database, and used in the chat context.

| Check | Where |
|-------|--------|
| Create Account form has First Name and Last Name fields | `src/components/Auth.js` — inputs with placeholders "First Name" / "Last Name" (shown when mode === 'create') |
| Values saved in DB | `server/index.js` — POST `/api/users` reads `firstName`, `lastName` and stores them in `users` collection |
| Returned on login | `server/index.js` — POST `/api/users/login` returns `firstName`, `lastName` in the user object |
| Used in chat context | `src/components/Chat.js` — `userContext = [user?.firstName, user?.lastName].filter(Boolean).join(' ')` passed to Gemini system prompt |

**How to verify:** Create a new account with first/last name, log in, send a message — the AI should address you by name (e.g. "John Doe").

---

## 2. YouTube Channel Data Download Tab (20 pts)

**Requirement:** Tab is functional with URL input, max videos field, progress bar, and JSON download.

| Check | Where |
|-------|--------|
| Tab exists and is reachable | App routing / nav — YouTube Channel Download tab |
| URL input | `src/components/YouTubeDownload.js` — "Channel URL" input |
| Max videos field (1–100) | Same file — "Max videos (1–100)" number input |
| Progress bar | Same file — `youtube-download-progress-bar` / `progress-fill` during fetch |
| JSON download | Same file — "Download {filename}" button after success; creates blob and saves JSON |

**How to verify:** Open YouTube tab → enter a channel URL (e.g. https://www.youtube.com/@veritasium) → set max videos → click "Download Channel Data" → see progress bar → click "Download channel-data.json" to save file.

---

## 3. JSON chat input (10 pts)

**Requirement:** User can drag JSON into chat; it loads into context and is available for code execution. Described in prompt_chat.txt.

| Check | Where |
|-------|--------|
| Drag JSON into chat | `src/components/Chat.js` — `handleDrop` filters `.json` / `application/json`; parses and sets `sessionJsonData` / `sessionJsonName` |
| File input also accepts JSON | Same — `handleFileSelect`; input `accept="... .json,application/json"` |
| Loads into context | Same — `jsonPrefix` in `promptForGemini` includes channel info and instructs use of tools when JSON is loaded |
| Available for tools | Same — `useYoutubeTools` path uses `sessionJsonData?.videos` for plot/play/stats; generateImage works with or without JSON |
| Described in prompt | `public/prompt_chat.txt` — "Users can drag and drop a YouTube channel JSON file into the chat to load it into context" and tool descriptions |

**How to verify:** Drag a channel JSON file (or the one from YouTube tab) onto the chat area → chip appears (e.g. "channel-data.json · X videos") → ask "plot view_count over time" or "play the first video" → tool runs.

---

## 4. Chat Tool: generateImage (10 pts)

**Requirement:** Image generation from text prompt and anchor image works; images display in chat with download and lightbox. Described in prompt_chat.txt.

| Check | Where |
|-------|--------|
| Text prompt | `youtubeTools.js` — generateImage has `text_prompt`; Chat passes it to POST `/api/generate-image` |
| Anchor image | `Chat.js` — `anchor_image_base64: capturedImages[0]?.data` sent when user attached an image; backend accepts it |
| Images display in chat | `GeneratedImageBlock` — renders `imageData` as img; shown when tool returns `_chartType: 'generatedImage'` |
| Download | `GeneratedImageBlock` — "Download" button saves image (PNG/SVG) |
| Lightbox | Same — "Enlarge" opens modal; click/Close or Escape closes |
| In prompt | `prompt_chat.txt` — **generateImage** paragraph describes prompt, anchor, display, download, enlarge |

**How to verify:** (With or without channel JSON loaded) ask "Generate an image of a sunset." → image appears in reply → Enlarge opens modal → Download saves file.

---

## 5. Chat Tool: plot_metric_vs_time (15 pts)

**Requirement:** Plot metric vs time tool works with channel JSON; chart is a React component displayed in chat with enlarge and download. Described in prompt_chat.txt.

| Check | Where |
|-------|--------|
| Works with channel JSON | `youtubeTools.js` — `plot_metric_vs_time` uses `context.videos`; `value_field` / `metric_field` (e.g. view_count, published_at) |
| React component in chat | `MetricVsTimeChart.js` — LineChart (recharts); Chat.js renders it for `_chartType: 'metricVsTime'` |
| Enlarge | `MetricVsTimeChart` — "Enlarge" opens modal with larger chart |
| Download | Same — "Download" exports the actual chart as SVG (`plot-{valueField}-vs-time.svg`) |
| In prompt | `prompt_chat.txt` — **plot_metric_vs_time** describes value_field, time axis, React component, enlarge and download |

**How to verify:** Load channel JSON → ask "Plot view_count over time" or "chart of likes vs time" → chart appears → Enlarge → Download saves .svg of the chart.

---

## 6. Chat Tool: play_video (15 pts)

**Requirement:** Play video tool shows video title and thumbnail; click opens in new tab.

| Check | Where |
|-------|--------|
| Title and thumbnail | `VideoCard.js` — displays `title`, `thumbnail_url` (or placeholder) |
| Click opens in new tab | Same — `onClick` → `window.open(video_url, '_blank', 'noopener,noreferrer')` |
| Tool returns URL/title/thumbnail | `youtubeTools.js` — play_video returns `_chartType: 'playVideo'`, `video_url`, `title`, `thumbnail_url` |
| In prompt | `prompt_chat.txt` — **play_video** describes selector and "clickable card with title and thumbnail; clicking opens in a new tab on YouTube" |

**How to verify:** Load channel JSON → "Play the first video" or "open the most viewed" → card with thumbnail and title appears → click card → YouTube opens in new tab.

---

## 7. Chat Tool: compute_stats_json (10 pts)

**Requirement:** Stats tool computes mean, median, std, min, max for numeric fields in channel JSON. Described in prompt_chat.txt.

| Check | Where |
|-------|--------|
| mean, median, std, min, max | `youtubeTools.js` — `compute_stats_json` returns `mean`, `median`, `std`, `min`, `max` (and `field`, `count`) |
| Numeric fields from channel JSON | Same — uses `videos` from context; `resolveField` for field names (e.g. view_count, like_count, duration_seconds) |
| In prompt | `prompt_chat.txt` — **compute_stats_json** lists mean, median, std, min, max and field names |

**How to verify:** Load channel JSON → "What's the average view count?" or "compute stats for like_count" → reply shows mean, median, std, min, max.

---

## 8. Prompt engineering (5 pts)

**Requirement:** System prompt tells the AI it is a YouTube analyze assistant, will receive JSON files of channel data, and has tools to analyze data and generate content.

| Check | Where |
|-------|--------|
| YouTube analyze assistant | `prompt_chat.txt` — "you are also a YouTube analyze assistant" when JSON is loaded |
| Receive JSON files / load into context | Same — "Users can drag and drop a YouTube channel JSON file into the chat to load it into context; once loaded, you will receive context about that channel's videos..." |
| Tools to analyze data | Same — plot_metric_vs_time, play_video, compute_stats_json described |
| Tools to generate content | Same — generateImage described |
| Tool list and when to use | Same — "Use the exact tool names when calling them" and "When a YouTube channel JSON is present, use these tools..." |

**How to verify:** Read `public/prompt_chat.txt` and confirm the YouTube assistant role, drag-and-drop JSON, and all four tools (generateImage, plot_metric_vs_time, play_video, compute_stats_json) are clearly described.

---

## Quick demo order

1. **Personalization:** Create account (first + last name) → log in → send any message → AI uses your name.
2. **YouTube tab:** Open tab → URL + max videos → Download → progress bar → Download JSON.
3. **JSON in chat:** Drag the downloaded JSON (or sample) into chat → chip appears.
4. **plot_metric_vs_time:** "Plot view count over time" → chart → Enlarge → Download SVG.
5. **play_video:** "Play the most viewed video" → card → click → new tab.
6. **compute_stats_json:** "Average view count?" or "stats for like_count" → mean, median, std, min, max.
7. **generateImage:** "Generate an image of a puppy" → image → Enlarge → Download.
8. **Prompt:** Open `public/prompt_chat.txt` and show YouTube assistant + JSON + tools text.

All requirements are implemented in the codebase and reflected in this checklist.
