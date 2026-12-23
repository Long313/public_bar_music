import { create } from 'zustand';

/** Local (per-machine) state of the YouTube player: where it is shown and whether this player turned it off. */
interface YtView {
  /** the player is laid over the wall TV (otherwise docked in the small YouTube box) */
  onTv: boolean;
  /** this machine turned the video off; the room keeps listening */
  off: boolean;
  status: 'loading' | 'playing' | 'blocked' | 'error';
  err: string;
}

export const useYtView = create<YtView>(() => ({ onTv: false, off: false, status: 'loading', err: '' }));
export const ytView = useYtView.getState;
export const setYtView = useYtView.setState;
