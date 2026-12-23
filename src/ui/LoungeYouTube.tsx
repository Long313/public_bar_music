/**
 * Online Lounge — YouTube requests: the link form (Music panel) and the on-screen YouTube player that every client
 * shows while a requested video plays. Playback goes through the official embed player only.
 */
import { useEffect, useRef, useState } from 'react';
import { G, setG, useGame } from '../stores/gameStore';
import { setYtView, useYtView, ytView } from '../online/ytView';
import { TV_MIN_PX, tvView } from '../scenes/tvGeometry';

type YtStatus = 'loading' | 'playing' | 'blocked' | 'error';
import { L, LoungeClient, me, useLounge } from '../online/loungeStore';
import { parseYouTubeId, type YtSong } from '../online/protocol';
import { YT_ERRORS, YT_STATE, loadYouTubeApi, lookupYouTube, type YtPlayer } from '../online/youtube';

/** Paste a link → title check (oEmbed) → request. The host can also play it right away. */
export function YouTubeRequestForm({ disabled }: { disabled: boolean }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const host = useLounge(() => !!me()?.host);

  const submit = async (playNow: boolean) => {
    const id = parseYouTubeId(text);
    if (!id) {
      setMsg({ ok: false, text: 'Link chưa đúng. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…' });
      return;
    }
    setBusy(true);
    setMsg(null);
    const info = await lookupYouTube(id);
    setBusy(false);
    if (!info.ok && info.reason === 'not_found') {
      setMsg({ ok: false, text: 'Không tìm thấy video (có thể đã bị xoá hoặc để riêng tư).' });
      return;
    }
    if (!info.ok && info.reason === 'no_embed') {
      setMsg({ ok: false, text: 'Chủ video không cho phát nhúng ngoài YouTube — thử bài khác nhé.' });
      return;
    }
    // network failure (offline / blocked): still send; the host's player reports the real title or the error
    const title = info.ok ? info.title : '';
    LoungeClient.send(playNow ? { t: 'host_yt_play', id, title } : { t: 'request_yt', id, title });
    setText('');
    setMsg({ ok: true, text: info.ok ? `Đã gửi: ${info.title}` : 'Đã gửi (chưa lấy được tên bài).' });
  };

  return (
    <div className="flex flex-col gap-1" data-testid="yt-form">
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!busy) submit(false); }}>
        <input className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-cream outline-none focus:border-neon/60"
          value={text} onChange={(e) => setText(e.target.value)} placeholder="Dán link YouTube…" maxLength={200} inputMode="url"
          aria-label="Link YouTube" data-testid="yt-input" />
        <button className="btn !px-2 text-[11px]" type="submit" disabled={busy || disabled || !text.trim()} title={disabled ? 'Bạn đã có 1 bài trong hàng chờ' : undefined}>{busy ? '…' : 'Yêu cầu'}</button>
        {host && <button className="btn-neon !px-2 text-[11px]" type="button" disabled={busy || !text.trim()} onClick={() => submit(true)}>Phát ngay</button>}
      </form>
      {msg && <div className={`text-[10px] ${msg.ok ? 'text-neon' : 'text-amber'}`} data-testid="yt-msg">{msg.text}</div>}
    </div>
  );
}

/**
 * Header of the YouTube request (title, TV / off buttons) and the dock the player sits in when it is not on the wall TV.
 * The player itself is YouTubeStage: one iframe that moves between the dock and the TV without reloading.
 */
export function YouTubeBox() {
  const yt = useLounge((s) => s.snapshot?.music.yt ?? null);
  const { off, onTv, status, err } = useYtView();
  const watching = useGame((s) => s.focus.kind === 'tv');
  if (!yt) return null;
  return (
    <div className="panel pointer-events-auto flex w-[min(356px,calc(100vw-16px))] flex-col gap-1 p-1.5" data-testid="yt-box" data-on-tv={onTv && !off ? '1' : '0'}>
      <div className="flex items-center gap-1.5 px-0.5 text-[10px] text-cream/60">
        <span className="font-semibold text-[#ff4e45]">▶ YouTube</span>
        <span className="min-w-0 flex-1 truncate" title={yt.title}>{yt.title}</span>
        {!off && (
          <button className="btn !px-1.5 !py-0 text-[10px]" data-testid="yt-tv"
            onClick={() => setG({ panel: null, focus: watching ? { kind: 'overview' } : { kind: 'tv' } })}>
            {watching ? '↩ Toàn cảnh' : '📺 Xem TV'}
          </button>
        )}
        <button className="btn !px-1.5 !py-0 text-[10px]" onClick={() => setYtView({ off: !off })} data-testid="yt-toggle">{off ? 'Bật trên máy tôi' : 'Tắt trên máy tôi'}</button>
      </div>
      {off ? (
        <div className="px-1 pb-1 text-[10px] text-cream/50">Bạn đã tắt video trên máy này; cả phòng vẫn đang nghe.</div>
      ) : onTv ? (
        <div className="px-1 pb-0.5 text-[10px] text-neon" data-testid="yt-on-tv">📺 Đang chiếu trên TV trong quán</div>
      ) : (
        <div data-yt-dock className="h-[200px] w-full rounded-md bg-black" />
      )}
      {!off && status === 'blocked' && <div className="px-1 text-[10px] text-amber">Trình duyệt chưa cho tự phát — bấm ▶ trên video để nghe cùng phòng.</div>}
      {!off && status === 'error' && <div className="px-1 text-[10px] text-amber" data-testid="yt-error">{err}</div>}
    </div>
  );
}

/**
 * The single YouTube iframe (≥ 200×200 px on screen, as the YouTube API terms require). It is laid exactly over the wall
 * TV when the TV is at least that big on screen and nothing covers it; otherwise it sits in the YouTubeBox dock.
 */
export function YouTubeStage() {
  const yt = useLounge((s) => s.snapshot?.music.yt ?? null);
  const off = useYtView((s) => s.off);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!yt || off) {
      setYtView({ onTv: false });
      return;
    }
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const el = box.current;
      if (!el) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tvFits = tvView.visible && tvView.width >= TV_MIN_PX && tvView.height >= TV_MIN_PX
        && tvView.left >= 0 && tvView.top >= 0 && tvView.left + tvView.width <= vw && tvView.top + tvView.height <= vh
        && !G().panel && !L().panel;
      let r: { left: number; top: number; width: number; height: number } | null = null;
      if (tvFits) r = tvView;
      else {
        const dock = document.querySelector('[data-yt-dock]');
        if (dock) {
          const d = dock.getBoundingClientRect();
          r = { left: d.left, top: d.top, width: d.width, height: d.height };
        }
      }
      if (ytView().onTv !== tvFits) setYtView({ onTv: tvFits });
      if (!r) {
        el.style.visibility = 'hidden';
        return;
      }
      el.style.visibility = 'visible';
      el.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.top)}px)`;
      el.style.width = `${Math.round(r.width)}px`;
      el.style.height = `${Math.round(r.height)}px`;
      el.style.zIndex = tvFits ? '0' : '1';
      el.style.borderRadius = tvFits ? '0' : '6px';
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [yt?.id, off]);
  if (!yt || off) return null;
  return (
    <div ref={box} className="pointer-events-auto fixed left-0 top-0 overflow-hidden bg-black" style={{ visibility: 'hidden', width: 356, height: 200 }} data-testid="yt-stage">
      <Player song={yt} />
    </div>
  );
}

function Player({ song }: { song: YtSong }) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YtPlayer | null>(null);
  const ready = useRef(false);
  const current = useRef('');
  const reported = useRef('');
  const setStatus = (f: YtStatus | ((s: YtStatus) => YtStatus)) => setYtView({ status: typeof f === 'function' ? f(ytView().status) : f });
  const setErr = (err: string) => setYtView({ err });
  const volume = useGame((s) => s.settings.masterVolume);

  const elapsed = () => {
    const m = L().snapshot?.music;
    return m ? Math.max(0, (Date.now() + L().offset - m.startedAt) / 1000) : 0;
  };
  const isHost = () => !!me()?.host;

  /** host: tell the room the real length (getDuration is 0 until the metadata arrived, so retried while playing) */
  const reportLength = () => {
    const p = player.current;
    const id = current.current;
    if (!p || !isHost() || reported.current === id) return;
    const seconds = p.getDuration();
    if (!(seconds > 0)) return;
    reported.current = id;
    LoungeClient.send({ t: 'host_yt', id, seconds, title: p.getVideoData?.().title ?? '' });
  };

  const load = (id: string) => {
    const p = player.current;
    if (!p || !ready.current) return;
    current.current = id;
    setStatus('loading');
    setErr('');
    p.loadVideoById({ videoId: id, startSeconds: elapsed() });
  };

  // create the player once
  useEffect(() => {
    let dead = false;
    loadYouTubeApi()
      .then((YT) => {
        if (dead || !holder.current) return;
        const el = document.createElement('div');
        holder.current.appendChild(el);
        player.current = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, autoplay: 1, controls: 1, fs: 0, origin: location.origin },
          events: {
            onReady: () => {
              ready.current = true;
              player.current?.setVolume(Math.round(useGame.getState().settings.masterVolume * 100));
              const id = L().snapshot?.music.yt?.id;
              if (id) load(id);
            },
            onStateChange: (e: { data: number }) => {
              const p = player.current;
              if (!p) return;
              const id = current.current;
              if (e.data === YT_STATE.PLAYING) {
                setStatus('playing');
                reportLength();
              } else if (e.data === YT_STATE.ENDED && isHost()) {
                LoungeClient.send({ t: 'host_yt', id, ended: true });
              }
            },
            onError: (e: { data: number }) => {
              setStatus('error');
              setErr(YT_ERRORS[e.data] ?? `Không phát được video này (mã lỗi ${e.data}).`);
              console.warn('[lounge] YouTube player error', e.data);
              if (isHost()) LoungeClient.send({ t: 'host_yt', id: current.current, error: true });
            },
          },
        });
      })
      .catch(() => {
        if (!dead) {
          setStatus('error');
          setErr('Không tải được trình phát YouTube (mất mạng hoặc bị trình chặn quảng cáo chặn).');
        }
      });
    return () => {
      dead = true;
      ready.current = false;
      try {
        player.current?.destroy();
      } catch {
        /* iframe already gone */
      }
      player.current = null;
    };
  }, []);

  // new video requested by the room
  useEffect(() => {
    if (song.id !== current.current) load(song.id);
  }, [song.id]);

  useEffect(() => {
    if (ready.current) player.current?.setVolume(Math.round(volume * 100));
  }, [volume]);

  // stay in sync with the room clock; detect autoplay being blocked
  useEffect(() => {
    const iv = setInterval(() => {
      const p = player.current;
      if (!p || !ready.current || !current.current) return;
      const st = p.getPlayerState();
      if (st === YT_STATE.PLAYING) {
        reportLength();
        const want = elapsed();
        const dur = p.getDuration();
        if (Math.abs(p.getCurrentTime() - want) > 3 && (!dur || want < dur - 1)) p.seekTo(want, true);
      } else if (st === YT_STATE.UNSTARTED || st === YT_STATE.CUED || st === YT_STATE.PAUSED) {
        setStatus((s) => (s === 'error' ? s : 'blocked'));
      }
    }, 2500);
    return () => clearInterval(iv);
  }, []);

  return <div ref={holder} className="relative h-full w-full bg-black [&>iframe]:h-full [&>iframe]:w-full" data-testid="yt-player" />;
}
