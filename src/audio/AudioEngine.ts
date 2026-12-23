/**
 * PUBLIC BAR MUSIC — procedural Web Audio engine.
 * 8 real channel strips (gain / mute / solo / pan / HPF / LPF / reverb send / meter),
 * a master bus (3-band EQ, distortion, delay, convolution reverb, compressor, analyser)
 * and a look-ahead step sequencer so every rhythmic layer stays locked to the master BPM.
 * No audio files: everything is synthesised, so there are no licensing issues.
 */
import { CHANNEL_IDS, PRESET_MAP, presetToMix, type ChannelId, type ChannelParams, type MasterParams, type MixState, type Styles } from './presets';

const CHORDS: Record<Styles['progression'], number[][]> = {
  coffee: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], // Fmaj7 Em7 Dm7 Cmaj7
  midnight: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 62], [52, 56, 59, 62]], // Am7 Fmaj7 Dm9 E7
  dark: [[57, 60, 64, 69], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], // Am Am F G
  zero: [[50, 54, 57, 61], [47, 50, 54, 57], [43, 47, 50, 54], [45, 49, 52, 54]], // Dmaj7 Bm7 Gmaj7 A6
  rain: [[52, 55, 59, 62], [48, 52, 55, 59], [45, 48, 52, 55], [50, 53, 57, 60]], // Em7 Cmaj7 Am7 Dm7
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const logMap = (t: number, lo: number, hi: number) => lo * Math.pow(hi / lo, t);

interface Strip {
  input: GainNode;
  hpf: BiquadFilterNode;
  lpf: BiquadFilterNode;
  pan: StereoPannerNode;
  fader: GainNode;
  send: GainNode;
  meter: AnalyserNode;
  meterBuf: Float32Array;
}

export interface AudioLevels {
  rms: number;
  bass: number;
  mid: number;
  high: number;
  beat: number; // 1 at a kick, decays to 0
  beatPhase: number; // 0..1 within the current beat
  bpm: number;
}

class Engine {
  ctx: AudioContext | null = null;
  started = false;
  mix: MixState = presetToMix(PRESET_MAP.vietnamese_coffee);
  private pendingStyles: Styles | null = null;
  private strips = {} as Record<ChannelId, Strip>;
  private masterBus!: GainNode;
  private eqLow!: BiquadFilterNode;
  private eqMid!: BiquadFilterNode;
  private eqHigh!: BiquadFilterNode;
  private distDry!: GainNode;
  private distWet!: GainNode;
  private shaper!: WaveShaperNode;
  private externalMusic = false;
  private masterGain!: GainNode;
  private backup!: BiquadFilterNode;
  private comp!: DynamicsCompressorNode;
  private analyser!: AnalyserNode;
  private freq!: Uint8Array;
  private wave!: Uint8Array;
  private reverbBus!: GainNode;
  private reverbReturn!: GainNode;
  private delaySend!: GainNode;
  private delay!: DelayNode;
  private delayFb!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private crackle!: AudioBuffer;
  private guitar: Map<number, AudioBuffer> = new Map();
  private rainGain!: GainNode;
  private trafficGain!: GainNode;
  private fanGain!: GainNode;
  private radioBand!: BiquadFilterNode;
  private radioAM!: GainNode;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private lastKick = -10;
  private beatStart = 0;
  private outage = false;
  private speakersOn = true;
  private acoustic = false;
  private userVolume = 0.9;
  private levelsCache: AudioLevels = { rms: 0, bass: 0, mid: 0, high: 0, beat: 0, beatPhase: 0, bpm: 84 };
  private levelsAt = -1;
  rainAmount = 0;
  trafficAmount = 0.6;

  /** Must be called from a user gesture. Safe to call repeatedly. */
  async start(): Promise<void> {
    if (this.started && this.ctx) {
      if (this.ctx.state !== 'running') await this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.build(ctx);
    this.started = true;
    this.applyAll(0.01);
    this.nextTime = ctx.currentTime + 0.1;
    this.beatStart = this.nextTime;
    this.timer = window.setInterval(() => this.schedule(), 25);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (ctx.state !== 'running') await ctx.resume();
  }

  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) this.ctx.suspend();
    else this.ctx.resume();
  };

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }

  // ------------------------------------------------------------------ graph
  private build(ctx: AudioContext) {
    const sr = ctx.sampleRate;
    // buffers
    this.noise = ctx.createBuffer(1, sr * 2, sr);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.crackle = ctx.createBuffer(2, sr * 4, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = this.crackle.getChannelData(ch);
      let hiss = 0;
      for (let i = 0; i < d.length; i++) {
        hiss = hiss * 0.97 + (Math.random() * 2 - 1) * 0.03;
        let v = hiss * 0.12;
        if (Math.random() < 0.0007) v += (Math.random() * 2 - 1) * 0.9;
        if (Math.random() < 0.00005) v += (Math.random() > 0.5 ? 1 : -1) * 1.0; // pop
        d[i] = v;
      }
      // rotation thump every 1.8s (33⅓ rpm)
      for (let k = 0; k < 2; k++) {
        const p = Math.floor((k * 1.8 + 0.3) * sr);
        for (let j = 0; j < 400; j++) d[p + j] += Math.sin(j / 18) * 0.25 * (1 - j / 400);
      }
    }
    this.buildGuitarBank(ctx);

    // master section
    this.masterBus = ctx.createGain();
    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = 'lowshelf';
    this.eqLow.frequency.value = 180;
    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.value = 1200;
    this.eqMid.Q.value = 0.8;
    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = 'highshelf';
    this.eqHigh.frequency.value = 4500;
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '2x';
    this.distDry = ctx.createGain();
    this.distWet = ctx.createGain();
    const distSum = ctx.createGain();
    this.masterGain = ctx.createGain();
    this.backup = ctx.createBiquadFilter();
    this.backup.type = 'lowpass';
    this.backup.frequency.value = 20000;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.005;
    this.comp.release.value = 0.2;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.wave = new Uint8Array(this.analyser.fftSize);

    this.masterBus.connect(this.eqLow).connect(this.eqMid).connect(this.eqHigh);
    this.eqHigh.connect(this.distDry).connect(distSum);
    this.eqHigh.connect(this.shaper).connect(this.distWet).connect(distSum);
    distSum.connect(this.masterGain).connect(this.backup).connect(this.comp).connect(this.analyser).connect(ctx.destination);

    // reverb (generated impulse response)
    this.reverbBus = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = this.makeImpulse(ctx, 2.8, 2.5);
    this.reverbReturn = ctx.createGain();
    this.reverbBus.connect(conv).connect(this.reverbReturn).connect(this.eqLow);

    // tempo delay
    this.delaySend = ctx.createGain();
    this.delay = ctx.createDelay(2);
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.38;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 2600;
    this.masterBus.connect(this.delaySend).connect(this.delay).connect(delayTone).connect(this.delayFb).connect(this.delay);
    delayTone.connect(this.eqLow);

    // sfx bus (UI) bypasses the music master
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.5;
    this.sfx.connect(this.comp);

    // channel strips
    for (const id of CHANNEL_IDS) {
      const s: Strip = {
        input: ctx.createGain(),
        hpf: ctx.createBiquadFilter(),
        lpf: ctx.createBiquadFilter(),
        pan: ctx.createStereoPanner(),
        fader: ctx.createGain(),
        send: ctx.createGain(),
        meter: ctx.createAnalyser(),
        meterBuf: new Float32Array(256),
      };
      s.hpf.type = 'highpass';
      s.lpf.type = 'lowpass';
      s.meter.fftSize = 256;
      s.input.connect(s.hpf).connect(s.lpf).connect(s.pan).connect(s.fader);
      s.fader.connect(this.masterBus);
      s.fader.connect(s.send).connect(this.reverbBus);
      s.fader.connect(s.meter);
      this.strips[id] = s;
    }
    this.startContinuous(ctx);
  }

  private makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  /** Karplus–Strong plucked strings, pre-rendered once (≈30 ms). */
  private buildGuitarBank(ctx: AudioContext) {
    const sr = ctx.sampleRate;
    for (let m = 40; m <= 79; m++) {
      const f = mtof(m);
      const N = Math.max(2, Math.round(sr / f));
      const len = Math.floor(sr * 1.8);
      const buf = ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < N; i++) {
        lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; // softer pick
        d[i] = lp;
      }
      const damp = 0.4985 - (m - 40) * 0.00004;
      for (let i = N; i < len; i++) d[i] = damp * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
      // fade tail
      for (let i = len - 2000; i < len; i++) d[i] *= (len - i) / 2000;
      this.guitar.set(m, buf);
    }
  }

  private loopNoise(ctx: AudioContext, buffer: AudioBuffer, rate = 1): AudioBufferSourceNode {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = rate;
    src.start(ctx.currentTime, Math.random() * buffer.duration);
    return src;
  }

  private startContinuous(ctx: AudioContext) {
    // RADIO: band-limited noise drifting like an untuned FM dial
    const rn = this.loopNoise(ctx, this.noise);
    this.radioBand = ctx.createBiquadFilter();
    this.radioBand.type = 'bandpass';
    this.radioBand.frequency.value = 1500;
    this.radioBand.Q.value = 3;
    this.radioAM = ctx.createGain();
    this.radioAM.gain.value = 0.6;
    rn.connect(this.radioBand).connect(this.radioAM).connect(this.strips.radio.input);
    // TRAFFIC: brown-ish rumble + fan hum
    const tn = this.loopNoise(ctx, this.noise, 0.25);
    const tl = ctx.createBiquadFilter();
    tl.type = 'lowpass';
    tl.frequency.value = 320;
    this.trafficGain = ctx.createGain();
    tn.connect(tl).connect(this.trafficGain).connect(this.strips.traffic.input);
    this.fanGain = ctx.createGain();
    this.fanGain.gain.value = 0;
    const hum = ctx.createOscillator();
    hum.frequency.value = 118;
    const humG = ctx.createGain();
    humG.gain.value = 0.07;
    hum.connect(humG).connect(this.fanGain);
    const fanN = this.loopNoise(ctx, this.noise, 0.6);
    const fanB = ctx.createBiquadFilter();
    fanB.type = 'bandpass';
    fanB.frequency.value = 520;
    fanB.Q.value = 0.7;
    const fanNG = ctx.createGain();
    fanNG.gain.value = 0.12;
    fanN.connect(fanB).connect(fanNG).connect(this.fanGain);
    this.fanGain.connect(this.strips.traffic.input);
    hum.start();
    // RAIN: hiss + body
    const rain = this.loopNoise(ctx, this.noise, 0.9);
    const rh = ctx.createBiquadFilter();
    rh.type = 'highpass';
    rh.frequency.value = 500;
    const rl = ctx.createBiquadFilter();
    rl.type = 'lowpass';
    rl.frequency.value = 7500;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rh).connect(rl).connect(this.rainGain).connect(this.strips.rain.input);
    // VINYL crackle loop
    const v = ctx.createBufferSource();
    v.buffer = this.crackle;
    v.loop = true;
    const vl = ctx.createBiquadFilter();
    vl.type = 'lowpass';
    vl.frequency.value = 6500;
    const vg = ctx.createGain();
    vg.gain.value = 0.9;
    v.connect(vl).connect(vg).connect(this.strips.vinyl.input);
    v.start();
  }

  // ------------------------------------------------------------------ parameters
  private ramp(p: AudioParam, v: number, t = 0.06) {
    if (!this.ctx) return;
    p.cancelScheduledValues(this.ctx.currentTime);
    p.setTargetAtTime(v, this.ctx.currentTime, t);
  }

  private applyStrip(id: ChannelId, t = 0.05) {
    const s = this.strips[id];
    if (!s) return;
    const c = this.mix.channels[id];
    const anySolo = CHANNEL_IDS.some((k) => this.mix.channels[k].solo);
    const audible = !c.mute && (!anySolo || c.solo);
    // while an external song plays, only the street ambience (traffic, rain) stays audible
    const ext = this.externalMusic && id !== 'traffic' && id !== 'rain' ? 0 : 1;
    const v = audible ? c.volume * c.volume * ext : 0; // perceptual curve
    this.ramp(s.fader.gain, v, t);
    this.ramp(s.pan.pan, c.pan, t);
    this.ramp(s.lpf.frequency, logMap(c.lpf, 200, 20000), t);
    this.ramp(s.hpf.frequency, logMap(c.hpf, 20, 2000), t);
    this.ramp(s.send.gain, c.reverb, t);
  }

  private applyMaster(t = 0.05) {
    const m = this.mix.master;
    if (!this.ctx) return;
    const cap = this.outage ? 0.35 : 1;
    const on = this.speakersOn ? 1 : 0;
    this.ramp(this.masterGain.gain, m.volume * m.volume * 1.1 * cap * on * this.userVolume, t);
    this.ramp(this.eqLow.gain, m.bass, t);
    this.ramp(this.eqMid.gain, m.mid, t);
    this.ramp(this.eqHigh.gain, m.treble, t);
    this.ramp(this.reverbReturn.gain, m.reverb * 0.9, t);
    this.ramp(this.delaySend.gain, m.delay * 0.45, t);
    this.ramp(this.distWet.gain, m.distortion * 0.7, t);
    this.ramp(this.distDry.gain, 1 - m.distortion * 0.45, t);
    const k = m.distortion * 60 + 1;
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    this.shaper.curve = curve;
    this.delay.delayTime.setTargetAtTime((60 / m.bpm) * 0.75, this.ctx.currentTime, 0.1);
    this.ramp(this.backup.frequency, this.outage ? 1600 : 20000, 0.3);
  }

  private applyAll(t = 0.05) {
    if (!this.ctx) return;
    for (const id of CHANNEL_IDS) this.applyStrip(id, t);
    this.applyMaster(t);
    this.ramp(this.rainGain.gain, this.rainAmount, 0.8);
    this.ramp(this.trafficGain.gain, 0.6 + this.trafficAmount * 0.6, 0.8);
  }

  setMix(mix: MixState, rampSeconds = 0.05) {
    const stylesChanged = JSON.stringify(mix.styles) !== JSON.stringify(this.mix.styles);
    this.mix = { channels: { ...mix.channels }, master: { ...mix.master }, styles: this.mix.styles };
    if (stylesChanged) this.pendingStyles = { ...mix.styles };
    this.applyAll(rampSeconds);
  }

  setChannel(id: ChannelId, p: Partial<ChannelParams>) {
    this.mix.channels[id] = { ...this.mix.channels[id], ...p };
    if (p.solo !== undefined || p.mute !== undefined) for (const k of CHANNEL_IDS) this.applyStrip(k);
    else this.applyStrip(id);
  }

  setMaster(p: Partial<MasterParams>) {
    this.mix.master = { ...this.mix.master, ...p };
    this.applyMaster();
  }

  setEnvironment(o: { rain?: number; traffic?: number; fans?: boolean; outage?: boolean; speakers?: boolean; acoustic?: boolean }) {
    if (!this.ctx) {
      if (o.rain !== undefined) this.rainAmount = o.rain;
      return;
    }
    if (o.rain !== undefined && Math.abs(o.rain - this.rainAmount) > 0.01) {
      this.rainAmount = o.rain;
      this.ramp(this.rainGain.gain, o.rain, 1.2);
    }
    if (o.traffic !== undefined && Math.abs(o.traffic - this.trafficAmount) > 0.01) {
      this.trafficAmount = o.traffic;
      this.ramp(this.trafficGain.gain, 0.6 + o.traffic * 0.6, 1.0);
    }
    if (o.fans !== undefined) this.ramp(this.fanGain.gain, o.fans ? 1 : 0, 0.8);
    let master = false;
    if (o.outage !== undefined && o.outage !== this.outage) {
      this.outage = o.outage;
      master = true;
    }
    if (o.speakers !== undefined && o.speakers !== this.speakersOn) {
      this.speakersOn = o.speakers;
      master = true;
    }
    if (o.acoustic !== undefined) this.acoustic = o.acoustic;
    if (master) this.applyMaster(0.2);
  }

  setUserVolume(v: number) {
    this.userVolume = v;
    this.applyMaster();
  }

  /** Silences the generated music while something else plays (a YouTube request in the Online Lounge). */
  setExternalMusic(on: boolean) {
    if (this.externalMusic === on) return;
    this.externalMusic = on;
    if (this.ctx) for (const k of CHANNEL_IDS) this.applyStrip(k, 0.6);
  }
  get externalMusicOn() {
    return this.externalMusic;
  }

  // ------------------------------------------------------------------ sequencer
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const ahead = 0.12;
    while (this.nextTime < ctx.currentTime + ahead) {
      this.playStep(this.step, this.nextTime);
      const stepDur = 60 / this.mix.master.bpm / 4;
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private playStep(step: number, t: number) {
    const s16 = step % 16;
    if (s16 === 0 && this.pendingStyles) {
      this.mix.styles = this.pendingStyles;
      this.pendingStyles = null;
    }
    const st: Styles = this.acoustic ? { ...this.mix.styles, drums: 'off', bass: 'off', synth: 'off', guitar: 'strum' } : this.mix.styles;
    const bpm = this.mix.master.bpm;
    const stepDur = 60 / bpm / 4;
    const swingT = s16 % 2 === 1 ? st.swing * stepDur * 0.33 : 0;
    const time = t + swingT;
    const bar = Math.floor(step / 16);
    const chord = CHORDS[st.progression][bar % 4];
    if (s16 % 4 === 0) this.beatStart = t;

    // --- drums
    const d = st.drums;
    if (d === 'house') {
      if (s16 % 4 === 0) this.kick(time, 1);
      if (s16 % 4 === 2) this.hat(time, 0.5, true);
      else if (s16 % 2 === 1) this.hat(time, 0.18, false);
      if (s16 === 4 || s16 === 12) this.clap(time, 0.55);
    } else if (d === 'lofi') {
      if (s16 === 0 || s16 === 10 || (s16 === 7 && bar % 2 === 1)) this.kick(time, 0.85);
      if (s16 === 4 || s16 === 12) this.snare(time, 0.6);
      if (s16 % 2 === 0) this.hat(time, s16 % 4 === 0 ? 0.22 : 0.14, false);
    } else if (d === 'broken') {
      const pat = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];
      if (pat[s16]) this.kick(time, 0.8);
      if (s16 === 4 || s16 === 13) this.snare(time, 0.55);
      if (Math.random() < 0.35) this.hat(time, 0.12 + Math.random() * 0.1, Math.random() < 0.2);
    } else if (d === 'brush') {
      if (s16 === 0 || s16 === 8) this.kick(time, 0.45);
      if (s16 % 4 === 2) this.brush(time, 0.35);
    }

    // --- bass
    const root = chord[0] - 24;
    if (st.bass === 'mellow') {
      if (s16 === 0) this.bassNote(time, root, stepDur * 6, 0.7, 'triangle');
      if (s16 === 8) this.bassNote(time, root + (bar % 2 ? 7 : 0), stepDur * 5, 0.55, 'triangle');
      if (s16 === 14 && bar % 2 === 1) this.bassNote(time, root + 12, stepDur * 2, 0.35, 'triangle');
    } else if (st.bass === 'sub') {
      if (d === 'house' ? s16 % 4 === 2 : s16 === 0 || s16 === 10) this.bassNote(time, root, stepDur * (d === 'house' ? 1.6 : 5), 0.9, 'sine');
    } else if (st.bass === 'walk') {
      if (s16 % 4 === 2) this.bassNote(time, root + [0, 7, 12, 10][(s16 / 4) | 0], stepDur * 1.7, 0.8, 'sawtooth');
    }

    // --- guitar
    if (st.guitar === 'arp') {
      if (s16 % 2 === 0) {
        const idx = [0, 1, 2, 3, 2, 1, 3, 2][(s16 / 2) % 8];
        this.pluck(time, chord[idx] + (s16 >= 8 ? 12 : 0) - 0, 0.55);
      }
    } else if (st.guitar === 'strum') {
      if (s16 === 0 || s16 === 6 || s16 === 10) {
        chord.forEach((n, i) => this.pluck(time + i * 0.018, n, s16 === 0 ? 0.5 : 0.35));
      }
    } else if (st.guitar === 'sparse') {
      if ((s16 === 0 || s16 === 6 || s16 === 11) && Math.random() < 0.75) this.pluck(time, chord[(Math.random() * 4) | 0] + 12, 0.5);
    }

    // --- synth
    if (st.synth === 'pad' && s16 === 0) this.pad(time, chord, stepDur * 16 * 1.08, 0.16);
    if (st.synth === 'drone' && s16 === 0 && bar % 2 === 0) this.pad(time, [chord[0] - 12, chord[0] - 5, chord[0]], stepDur * 32 * 1.05, 0.2);

    // --- ambience textures that follow the grid
    if (s16 % 4 === 0 && this.ctx) {
      this.radioBand.frequency.setTargetAtTime(700 + Math.random() * 2600, time, 0.4);
      this.radioAM.gain.setTargetAtTime(0.35 + Math.random() * 0.6, time, 0.05);
      if (Math.random() < 0.06) this.whistle(time);
    }
    if (this.rainAmount > 0.05 && Math.random() < this.rainAmount * 0.9) this.drop(time + Math.random() * stepDur);
  }

  // ------------------------------------------------------------------ instruments
  private env(g: GainNode, t: number, a: number, peak: number, dec: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  private kick(t: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    this.env(g, t, 0.003, v, 0.38);
    o.connect(g).connect(this.strips.drums.input);
    o.start(t);
    o.stop(t + 0.45);
    this.lastKick = t;
  }

  private noiseHit(t: number, type: BiquadFilterType, f: number, q: number, v: number, dec: number, target: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    flt.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.002, v, dec);
    src.connect(flt).connect(g).connect(target);
    src.start(t, Math.random() * 1.5, dec + 0.05);
  }

  private snare(t: number, v: number) {
    this.noiseHit(t, 'bandpass', 1900, 0.9, v, 0.2, this.strips.drums.input);
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    const g = ctx.createGain();
    this.env(g, t, 0.002, v * 0.5, 0.1);
    o.connect(g).connect(this.strips.drums.input);
    o.start(t);
    o.stop(t + 0.15);
  }

  private clap(t: number, v: number) {
    for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.011, 'bandpass', 1300, 1.2, v * (i === 2 ? 1 : 0.6), i === 2 ? 0.16 : 0.02, this.strips.drums.input);
  }

  private hat(t: number, v: number, open: boolean) {
    this.noiseHit(t, 'highpass', 7200, 0.7, v, open ? 0.22 : 0.045, this.strips.drums.input);
  }

  private brush(t: number, v: number) {
    this.noiseHit(t, 'bandpass', 3200, 0.6, v, 0.32, this.strips.drums.input);
  }

  private bassNote(t: number, midi: number, dur: number, v: number, type: OscillatorType) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = mtof(midi);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(type === 'sawtooth' ? 900 : 650, t);
    f.frequency.exponentialRampToValueAtTime(type === 'sine' ? 300 : 260, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.012);
    g.gain.setTargetAtTime(v * 0.42, t + 0.05, 0.1);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.05);
    o.connect(f).connect(g).connect(this.strips.bass.input);
    if (type === 'sine') {
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = mtof(midi + 12);
      const g2 = ctx.createGain();
      g2.gain.value = 0.12;
      o2.connect(g2).connect(f);
      o2.start(t);
      o2.stop(t + dur + 0.3);
    }
    o.start(t);
    o.stop(t + dur + 0.3);
  }

  private pluck(t: number, midi: number, v: number) {
    const m = Math.max(40, Math.min(79, midi));
    const buf = this.guitar.get(m);
    if (!buf) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.detune.value = (Math.random() - 0.5) * 14; // tape wobble
    const g = ctx.createGain();
    g.gain.value = v;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 3200;
    src.connect(f).connect(g).connect(this.strips.guitar.input);
    src.start(t);
  }

  private pad(t: number, notes: number[], dur: number, v: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1400, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(600, t + dur);
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(1.6, dur * 0.3));
    g.gain.setValueAtTime(v, t + dur - 0.2);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.4);
    f.connect(g).connect(this.strips.synth.input);
    for (const n of notes) {
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(n);
        o.detune.value = det;
        const og = ctx.createGain();
        og.gain.value = 0.22;
        o.connect(og).connect(f);
        o.start(t);
        o.stop(t + dur + 1.5);
      }
    }
  }

  private whistle(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(900 + Math.random() * 1200, t);
    o.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 1500, t + 0.6);
    const g = ctx.createGain();
    this.env(g, t, 0.1, 0.08, 0.6);
    o.connect(g).connect(this.strips.radio.input);
    o.start(t);
    o.stop(t + 0.8);
  }

  private drop(t: number) {
    this.noiseHit(t, 'bandpass', 2500 + Math.random() * 3000, 4, 0.12 * this.rainAmount, 0.03, this.strips.rain.input);
  }

  /** Motorbike pass-by (doppler + pan sweep) on the Street Traffic channel. */
  motorbike(dir: 1 | -1, duration = 2.6) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const base = 70 + Math.random() * 40;
    o.frequency.setValueAtTime(base * 1.08, t);
    o.frequency.linearRampToValueAtTime(base * 1.1, t + duration * 0.45);
    o.frequency.linearRampToValueAtTime(base * 0.86, t + duration * 0.6);
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = base * 0.5;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + duration * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(-0.9 * dir, t);
    p.pan.linearRampToValueAtTime(0.9 * dir, t + duration);
    const og2 = ctx.createGain();
    og2.gain.value = 0.3;
    o.connect(f);
    o2.connect(og2).connect(f);
    f.connect(g).connect(p).connect(this.strips.traffic.input);
    o.start(t);
    o2.start(t);
    o.stop(t + duration + 0.1);
    o2.stop(t + duration + 0.1);
    if (Math.random() < 0.12) this.horn(t + duration * 0.4);
  }

  private horn(t: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    this.env(g, t, 0.01, 0.06, 0.25);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    for (const hz of [415, 520]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = hz;
      o.connect(f);
      o.start(t);
      o.stop(t + 0.3);
    }
    f.connect(g).connect(this.strips.traffic.input);
  }

  // ------------------------------------------------------------------ UI sfx
  sfxPlay(kind: 'click' | 'coin' | 'pour' | 'shake' | 'ice' | 'door' | 'neon' | 'error' | 'patrol' | 'success' | 'page') {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const tone = (hz: number, at: number, dur: number, type: OscillatorType = 'sine', v = 0.25) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      const g = ctx.createGain();
      this.env(g, at, 0.005, v, dur);
      o.connect(g).connect(this.sfx);
      o.start(at);
      o.stop(at + dur + 0.05);
    };
    switch (kind) {
      case 'click': tone(1200, t, 0.04, 'square', 0.06); break;
      case 'page': this.noiseHit(t, 'bandpass', 2400, 1, 0.12, 0.08, this.sfx); break;
      case 'coin': tone(1318, t, 0.08, 'square', 0.08); tone(1760, t + 0.07, 0.18, 'square', 0.08); break;
      case 'success': tone(660, t, 0.1); tone(880, t + 0.08, 0.1); tone(1320, t + 0.16, 0.25); break;
      case 'error': tone(220, t, 0.18, 'sawtooth', 0.12); tone(180, t + 0.12, 0.2, 'sawtooth', 0.1); break;
      case 'pour': this.noiseHit(t, 'bandpass', 900, 2, 0.25, 0.7, this.sfx); break;
      case 'shake': for (let i = 0; i < 6; i++) this.noiseHit(t + i * 0.09, 'highpass', 3500, 1, 0.22, 0.05, this.sfx); break;
      case 'ice': for (let i = 0; i < 3; i++) tone(2400 + Math.random() * 1600, t + i * 0.06, 0.05, 'sine', 0.1); break;
      case 'door': this.noiseHit(t, 'lowpass', 500, 0.8, 0.35, 0.6, this.sfx); break;
      case 'neon': tone(120, t, 0.25, 'sawtooth', 0.05); this.noiseHit(t, 'highpass', 5000, 1, 0.1, 0.1, this.sfx); break;
      case 'patrol':
        for (let i = 0; i < 4; i++) tone(i % 2 ? 700 : 950, t + i * 0.35, 0.3, 'triangle', 0.08);
        break;
    }
  }

  // ------------------------------------------------------------------ analysis
  getLevels(): AudioLevels {
    const ctx = this.ctx;
    if (!ctx || !this.analyser) return this.levelsCache;
    const now = ctx.currentTime;
    if (now === this.levelsAt) return this.levelsCache;
    this.levelsAt = now;
    this.analyser.getByteFrequencyData(this.freq);
    const bins = this.freq.length;
    const hzPerBin = ctx.sampleRate / 2 / bins;
    let b = 0, m = 0, h = 0, nb = 0, nm = 0, nh = 0;
    for (let i = 1; i < bins; i++) {
      const hz = i * hzPerBin;
      const v = this.freq[i] / 255;
      if (hz < 180) { b += v; nb++; } else if (hz < 2500) { m += v; nm++; } else if (hz < 12000) { h += v; nh++; }
    }
    this.analyser.getByteTimeDomainData(this.wave);
    let sum = 0;
    for (let i = 0; i < this.wave.length; i++) {
      const x = (this.wave[i] - 128) / 128;
      sum += x * x;
    }
    const since = now - this.lastKick;
    const beatDur = 60 / this.mix.master.bpm;
    this.levelsCache = {
      rms: Math.min(1, Math.sqrt(sum / this.wave.length) * 3),
      bass: nb ? b / nb : 0,
      mid: nm ? m / nm : 0,
      high: nh ? h / nh : 0,
      beat: since >= 0 && since < 0.5 ? Math.exp(-since * 9) : 0,
      beatPhase: Math.max(0, Math.min(1, (now - this.beatStart) / beatDur)),
      bpm: this.mix.master.bpm,
    };
    return this.levelsCache;
  }

  getFrequencyData(): Uint8Array | null {
    return this.analyser ? this.freq : null;
  }

  getWaveform(): Uint8Array | null {
    if (!this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.wave);
    return this.wave;
  }

  getChannelLevel(id: ChannelId): number {
    const s = this.strips[id];
    if (!s) return 0;
    s.meter.getFloatTimeDomainData(s.meterBuf);
    let peak = 0;
    for (let i = 0; i < s.meterBuf.length; i++) peak = Math.max(peak, Math.abs(s.meterBuf[i]));
    return Math.min(1, peak * 1.4);
  }
}

export const AudioEngine = new Engine();
