/**
 * YouTube requests for the Online Lounge — played through the official YouTube IFrame Player API (embed), never
 * downloaded or re-streamed: every client loads the video from YouTube itself and seeks to the room's clock.
 * The player is always shown on screen (YouTube API terms require a visible player of at least 200×200 px).
 */

/** Minimal typing of the parts of the IFrame API we use. */
export interface YtPlayer {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData?(): { title?: string; video_id?: string };
  destroy(): void;
}
interface YtNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YtPlayer;
}
declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YT_STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } as const;
/** onError codes: 100 not found / private, 101 & 150 embedding disabled by the owner, 2 bad id, 5 HTML5 error */
export const YT_ERRORS: Record<number, string> = {
  2: 'Mã video không hợp lệ.',
  5: 'Trình duyệt không phát được video này.',
  100: 'Video không tồn tại hoặc đã bị ẩn.',
  101: 'Chủ video không cho phát nhúng.',
  150: 'Chủ video không cho phát nhúng.',
};

let apiPromise: Promise<YtNamespace> | null = null;

/** Loads https://www.youtube.com/iframe_api once. Rejects after 15 s (offline, blocked by an extension…). */
export function loadYouTubeApi(): Promise<YtNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YtNamespace>((resolve, reject) => {
    const timer = setTimeout(() => {
      apiPromise = null;
      reject(new Error('timeout'));
    }, 15000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      clearTimeout(timer);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('no YT'));
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => {
      clearTimeout(timer);
      apiPromise = null;
      s.remove();
      reject(new Error('load'));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export type YtLookup = { ok: true; title: string } | { ok: false; reason: 'not_found' | 'no_embed' | 'network' };

/** Title + availability check through YouTube's public oEmbed endpoint (CORS enabled, no API key). */
export async function lookupYouTube(id: string): Promise<YtLookup> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const r = await fetch(url, { signal: ctl.signal, credentials: 'omit' });
    if (r.status === 401 || r.status === 403) return { ok: false, reason: 'no_embed' };
    if (!r.ok) return { ok: false, reason: 'not_found' };
    const j = (await r.json()) as { title?: unknown };
    return { ok: true, title: typeof j.title === 'string' ? j.title : '' };
  } catch {
    return { ok: false, reason: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export function ytThumb(id: string) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}
