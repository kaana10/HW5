// ── YouTube / Channel JSON tool declarations (exact names for grading) ───────

export const YOUTUBE_TOOL_DECLARATIONS = [
  {
    name: 'generateImage',
    description:
      'Generate an image based on a text prompt and an optional anchor/reference image. Use when the user asks to create an image, generate a picture, or draw something. The user may attach an image as style or content reference. Returns the generated image to display in the chat; the user can download it and click to enlarge.',
    parameters: {
      type: 'OBJECT',
      properties: {
        text_prompt: {
          type: 'STRING',
          description: 'The text description of the image to generate (e.g. "a sunset over mountains", "a logo with a cat").',
        },
        style_reference: {
          type: 'STRING',
          description: 'Optional. Brief description of the anchor/reference image if the user provided one (e.g. "user uploaded a photo of a painting").',
        },
      },
      required: ['text_prompt'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot any numeric field (views, likes, comments, duration_seconds, etc.) vs time for the channel videos. Use when the user asks for a chart, graph, or trend over time. Returns chart data to render as a React component in the chat. User can click to enlarge and download.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric_field: {
          type: 'STRING',
          description:
            'Exact field name from the channel JSON: view_count, like_count, comment_count, duration_seconds, or published_at (for time axis). Use published_at for the x-axis (time).',
        },
        value_field: {
          type: 'STRING',
          description:
            'The numeric field to plot on the y-axis: view_count, like_count, comment_count, or duration_seconds.',
        },
      },
      required: ['value_field'],
    },
  },
  {
    name: 'play_video',
    description:
      'Open or play a YouTube video from the loaded channel data. Use when the user asks to "play", "open", or "watch" a video. They can specify by title (e.g. "play the asbestos video"), by ordinal (e.g. "play the first video", "second video"), or "most viewed". Returns video URL, title, and thumbnail for a clickable card that opens the video in a new tab.',
    parameters: {
      type: 'OBJECT',
      properties: {
        selector: {
          type: 'STRING',
          description:
            'How to pick the video: "first", "second", "third", "last", "most viewed", or the exact or partial video title (e.g. "asbestos", "first video").',
        },
      },
      required: ['selector'],
    },
  },
  {
    name: 'compute_stats_json',
    description:
      'Compute mean, median, std (standard deviation), min, and max for any numeric field in the channel JSON. Use when the user asks for statistics, average, distribution, or summary of a numeric column (e.g. view_count, like_count, comment_count, duration_seconds).',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description:
            'Exact field name: view_count, like_count, comment_count, duration_seconds, or any other numeric key in the video objects.',
        },
      },
      required: ['field'],
    },
  },
];

// ── Resolve numeric field (support snake_case and variations) ────────────────
function resolveField(obj, name) {
  if (!obj || !name) return name;
  const keys = Object.keys(obj);
  if (keys.includes(name)) return name;
  const n = name.toLowerCase().replace(/[\s_-]+/g, '_');
  return keys.find((k) => k.toLowerCase().replace(/[\s_-]+/g, '_') === n) || name;
}

// ── Executor (runs on client; context has videos, anchorImage, callbacks) ────
export function executeYoutubeTool(toolName, args, context) {
  const { videos = [], anchorImage = null, generateImageFn = null } = context;

  switch (toolName) {
    case 'compute_stats_json': {
      const field = resolveField(videos[0], args.field);
      const vals = videos.map((v) => {
        const vv = v[field];
        if (vv === null || vv === undefined) return NaN;
        const n = typeof vv === 'number' ? vv : parseFloat(vv);
        return isNaN(n) ? NaN : n;
      }).filter((v) => !isNaN(v));
      if (!vals.length) {
        return { error: `No numeric values for field "${field}". Available: ${Object.keys(videos[0] || {}).join(', ')}` };
      }
      const sorted = [...vals].sort((a, b) => a - b);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const medianVal = sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)];
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      return {
        field,
        count: vals.length,
        mean: +mean.toFixed(4),
        median: +medianVal.toFixed(4),
        std: +Math.sqrt(variance).toFixed(4),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }

    case 'plot_metric_vs_time': {
      const valueField = resolveField(videos[0], args.value_field || args.metric_field);
      const timeField = args.metric_field && args.metric_field !== valueField ? resolveField(videos[0], args.metric_field) : 'published_at';
      const points = videos
        .filter((v) => v[timeField] != null && v[valueField] != null)
        .map((v) => {
          const x = v[timeField];
          const y = typeof v[valueField] === 'number' ? v[valueField] : parseFloat(v[valueField]);
          return { date: x, value: isNaN(y) ? 0 : y, title: v.title || '' };
        })
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      if (!points.length) {
        return { error: `No data for ${valueField} vs ${timeField}` };
      }
      return {
        _chartType: 'metricVsTime',
        data: points,
        valueField,
        timeField,
      };
    }

    case 'play_video': {
      const sel = (args.selector || '').toLowerCase().trim();
      let index = -1;
      if (/^first|1st|1$/.test(sel)) index = 0;
      else if (/^second|2nd|2$/.test(sel)) index = 1;
      else if (/^third|3rd|3$/.test(sel)) index = 2;
      else if (/^last$/.test(sel)) index = videos.length - 1;
      else if (/most viewed|highest views/.test(sel)) {
        const byViews = [...videos].sort((a, b) => (b.view_count || 0) - (a.view_count || 0));
        const v = byViews[0];
        if (v) {
          return {
            _chartType: 'playVideo',
            video_url: v.video_url || `https://www.youtube.com/watch?v=${v.video_id}`,
            title: v.title || 'Video',
            thumbnail_url: v.thumbnail_url || null,
          };
        }
      } else if (sel) {
        const idx = parseInt(sel, 10);
        if (!isNaN(idx) && idx >= 1 && idx <= videos.length) index = idx - 1;
        else {
          const titleMatch = videos.find((v) => (v.title || '').toLowerCase().includes(sel));
          if (titleMatch) {
            return {
              _chartType: 'playVideo',
              video_url: titleMatch.video_url || `https://www.youtube.com/watch?v=${titleMatch.video_id}`,
              title: titleMatch.title || 'Video',
              thumbnail_url: titleMatch.thumbnail_url || null,
            };
          }
        }
      }
      if (index >= 0 && videos[index]) {
        const v = videos[index];
        return {
          _chartType: 'playVideo',
          video_url: v.video_url || `https://www.youtube.com/watch?v=${v.video_id}`,
          title: v.title || 'Video',
          thumbnail_url: v.thumbnail_url || null,
        };
      }
      return { error: `Could not find video for selector "${args.selector}". Try "first", "most viewed", or a video title.` };
    }

    case 'generateImage': {
      if (typeof generateImageFn === 'function') {
        return generateImageFn({ text_prompt: args.text_prompt, style_reference: args.style_reference, anchorImage });
      }
      return {
        _chartType: 'generatedImage',
        imageData: null,
        mimeType: 'image/png',
        message: 'Image generation requires backend configuration. Use a text prompt and attach an image in the chat to try.',
      };
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}
