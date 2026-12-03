const MUTE_KEY = 'pocket_arcade_muted_v1';
const COLLECT_SOUND_URL = '/assets/aistudio/candy_crush1_5df650aa.mp3';
const BGM_MUSIC_URL = '/assets/aistudio/Jolly_And_Upbeat_Christmas_Music_Orchestral_Christmas_Instrumental_4112c11e.mp3?v=2';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private collectRawBytes: ArrayBuffer | null = null;
  private collectBuffer: AudioBuffer | null = null;
  private collectLoading: Promise<void> | null = null;
  private lastCollectMs = 0;
  private muted: boolean = false;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmStarted = false;
  private bgmPlayInFlight = false;
  private bgmPlayFromGesture = false;
  private userUnlocked = false;
  private gestureListenersBound = false;
  private removeGestureListeners?: () => void;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
    if (typeof window !== 'undefined') {
      void this.preloadCollectSound();
      this.initBgm();
    }
  }

  private initBgm(): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = new Audio(BGM_MUSIC_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.4;
      audio.muted = this.muted;

      audio.addEventListener('playing', () => {
        this.bgmStarted = true;
        this.bgmPlayInFlight = false;
        this.bgmPlayFromGesture = false;
        this.cleanupGestureListeners();
      });

      audio.addEventListener('canplay', () => {
        if (!this.muted && this.userUnlocked && audio.paused) {
          this.startBgm(true);
        }
      });

      audio.addEventListener('error', () => {
        this.bgmPlayInFlight = false;
        this.bgmPlayFromGesture = false;
        this.bgmStarted = false;
      });

      // Safeguard: re-trigger on ended if loop attribute has browser hiccups
      audio.addEventListener('ended', () => {
        if (!this.muted) {
          audio.currentTime = 0;
          this.startBgm(this.userUnlocked);
        }
      });

      audio.load();
      this.bgmAudio = audio;
      this.bindGestureListeners();

      if (!this.muted) {
        this.startBgm(false);
      }
    } catch {
      // Ignore Audio initialization errors in restricted environments
    }
  }

  private cleanupGestureListeners(): void {
    if (this.removeGestureListeners) {
      this.removeGestureListeners();
      this.removeGestureListeners = undefined;
    }
  }

  private bindGestureListeners(): void {
    if (this.gestureListenersBound || typeof window === 'undefined') return;
    this.gestureListenersBound = true;

    const handleUserGesture = () => {
      this.userUnlocked = true;
      if (this.muted) return;
      this.ensureContextReady();
      this.startBgm(true);
    };

    const cleanup = () => {
      this.gestureListenersBound = false;
      window.removeEventListener('click', handleUserGesture);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      window.removeEventListener('touchend', handleUserGesture);
    };

    this.removeGestureListeners = cleanup;
    window.addEventListener('click', handleUserGesture, { passive: true });
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });
    window.addEventListener('touchend', handleUserGesture, { passive: true });
  }

  private ensureContextReady(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startBgm(fromGesture = false): void {
    if (this.muted || !this.bgmAudio) return;
    if (!this.bgmAudio.paused) {
      this.bgmStarted = true;
      this.cleanupGestureListeners();
      return;
    }
    if (this.bgmPlayInFlight && (!fromGesture || this.bgmPlayFromGesture)) return;

    if (this.bgmAudio.error) {
      this.bgmAudio.src = BGM_MUSIC_URL;
      this.bgmAudio.load();
    }

    this.bgmAudio.muted = false;
    this.bgmPlayInFlight = true;
    this.bgmPlayFromGesture = fromGesture;
    const playPromise = this.bgmAudio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          this.bgmPlayInFlight = false;
          this.bgmPlayFromGesture = false;
          this.bgmStarted = true;
          this.cleanupGestureListeners();
        })
        .catch(() => {
          this.bgmPlayInFlight = false;
          this.bgmPlayFromGesture = false;
        });
    } else {
      this.bgmPlayInFlight = false;
      this.bgmPlayFromGesture = false;
    }
  }

  private async preloadCollectSound(): Promise<void> {
    if (this.collectBuffer || this.collectLoading) return;
    this.collectLoading = (async () => {
      try {
        const res = await fetch(COLLECT_SOUND_URL);
        if (!res.ok) return;
        this.collectRawBytes = await res.arrayBuffer();
        if (this.ctx) {
          await this.decodeCollectBuffer(this.ctx);
        }
      } catch {
        // Ignore preload failure; fallback Audio handles playback if needed
      }
    })();
    return this.collectLoading;
  }

  private async decodeCollectBuffer(ctx: AudioContext): Promise<void> {
    if (this.collectBuffer || !this.collectRawBytes) return;
    try {
      const copy = this.collectRawBytes.slice(0);
      this.collectBuffer = await ctx.decodeAudioData(copy);
    } catch {
      // Ignore decode errors
    }
  }

  private getContext(): AudioContext | null {
    const ctx = this.ensureContextReady();
    if (!ctx) return null;
    if (!this.collectBuffer) {
      if (this.collectRawBytes) {
        void this.decodeCollectBuffer(ctx);
      } else {
        void this.preloadCollectSound();
      }
    }
    if (!this.bgmStarted && !this.muted) {
      this.startBgm();
    }
    return ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.06 * white) / 1.06;
      data[i] = white * 0.65 + lastOut * 1.4;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // Ignore storage errors
    }
    if (this.muted) {
      if (this.bgmAudio) {
        this.bgmAudio.muted = true;
        this.bgmAudio.pause();
      }
      this.bgmStarted = false;
      this.bgmPlayInFlight = false;
    } else {
      this.userUnlocked = true;
      if (this.bgmAudio) {
        this.bgmAudio.muted = false;
        this.startBgm(true);
      }
      this.playTick();
    }
    return this.muted;
  }

  /** Crisp two-stage mechanical arcade switch click */
  public playTick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.5, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.03);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /** Realistic multi-layered stone/brick crushing & debris crackle foley */
  public playCrush(intensity = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = Math.max(0.5, Math.min(1.6, intensity));

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135 * scale, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    subGain.gain.setValueAtTime(0.24 * scale, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.17);

    const crunch = ctx.createBufferSource();
    crunch.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    bp.Q.setValueAtTime(1.1, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.28 * scale, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    crunch.connect(bp);
    bp.connect(cg);
    cg.connect(ctx.destination);
    crunch.start(now);
    crunch.stop(now + 0.21);

    const pebbleCount = Math.round(4 * scale);
    for (let i = 0; i < pebbleCount; i++) {
      const delay = 0.018 + i * 0.022 + Math.random() * 0.015;
      const crack = ctx.createBufferSource();
      crack.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2200 + Math.random() * 2400, now + delay);
      hp.Q.setValueAtTime(3.2, now + delay);
      const kg = ctx.createGain();
      kg.gain.setValueAtTime(0.11 * scale, now + delay);
      kg.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.045);
      crack.connect(hp);
      hp.connect(kg);
      kg.connect(ctx.destination);
      crack.start(now + delay, Math.random() * 0.25, 0.05);
    }
  }

  /** Uploaded signature pickup / mini-task completion sound */
  public playCollect(cooldownMs = 70): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastCollectMs < cooldownMs) return;
    this.lastCollectMs = nowMs;

    if (this.collectBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.collectBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.62, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return;
    }

    try {
      const audio = new Audio(COLLECT_SOUND_URL);
      audio.volume = 0.62;
      void audio.play().catch(() => {});
    } catch {
      // Ignore audio element errors
    }
  }

  /** Distinct pitched bell tone for musical pattern memory */
  public playBellNote(comboStep = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = pentatonic[Math.max(0, comboStep) % pentatonic.length];
    const now = ctx.currentTime;

    [1, 1.5].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * ratio, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  /** Collect sound for gem matches, flood waves, and star pickups */
  public playGlassShatter(_step = 0): void {
    this.playCollect();
  }

  /** Wood/slate shear crack for Stack Tower slicing */
  public playWoodSlice(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playCrush(0.85);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Collect sound for pickups and mini-task clears */
  public playPop(_step = 0): void {
    this.playCollect();
  }

  /** Collect sound for bells, presents, coins, and streaks */
  public playChime(_comboStep = 0): void {
    this.playCollect();
  }

  /** Elastic spring / bumper bounce */
  public playBounce(pitch = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(480 * pitch, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Heavy collision slam with crushing gravel tail */
  public playHit(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playCrush(1.35);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(650, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  /** Crisp low-volume plasma bolt zap for 3D canyon shooter */
  public playLaser(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.065);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /** Ascending crystalline chime for slalom gates and boost hoops */
  public playGatePass(combo = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 523.25 * Math.pow(1.06, Math.min(12, Math.max(0, combo - 1)));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Mini-task / round completion sound */
  public playFanfare(): void {
    this.playCollect(30);
  }
}

export const sound = new SoundEngine();
