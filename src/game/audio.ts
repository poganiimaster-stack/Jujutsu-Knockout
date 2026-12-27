import type { SoundEvent, SoundEventType } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  playEvents(events: SoundEvent[]): void {
    for (const ev of events) {
      this.play(ev.type, ev.intensity ?? 1);
    }
  }

  playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playMatchStart(): void {
    this.tone(110, 52, 0.45, 0.24, 'sawtooth');
    this.tone(220, 440, 0.18, 0.1, 'triangle', 0.02);
    this.playNoise(0.28, 700, 0.18, 'lowpass');
  }

  private playNoise(duration: number, freq: number, volume: number, type: BiquadFilterType = 'bandpass', delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sawtooth',
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  /** Satisfying layered punch sub-thump + crack */
  private punchLayer(intensity: number, heavy = false): void {
    // Sub bass body
    this.tone(heavy ? 125 : 165, heavy ? 30 : 52, heavy ? 0.22 : 0.1, (heavy ? 0.34 : 0.18) * intensity, 'sine');
    // Mid crunch
    this.tone(heavy ? 240 : 300, 62, heavy ? 0.13 : 0.07, (heavy ? 0.16 : 0.11) * intensity, 'square');
    // Crisp transient slap
    this.playNoise(heavy ? 0.14 : 0.06, heavy ? 950 : 1400, (heavy ? 0.24 : 0.14) * intensity, 'bandpass');
  }

  play(type: SoundEventType, intensity = 1): void {
    const v = Math.min(1.45, intensity);
    switch (type) {
      case 'jump':
        this.tone(190, 460, 0.11, 0.075 * v, 'triangle');
        this.playNoise(0.06, 2200, 0.04 * v, 'highpass');
        break;
      case 'land':
        this.tone(95, 42, 0.09, 0.12 * v, 'sine');
        this.playNoise(0.07, 450, 0.09 * v, 'lowpass');
        break;
      case 'dash':
        this.playNoise(0.15, 1650, 0.15 * v, 'highpass');
        this.tone(420, 125, 0.13, 0.08 * v, 'sine');
        break;
      case 'dodge':
        this.playNoise(0.1, 2100, 0.095 * v, 'bandpass');
        this.tone(360, 520, 0.08, 0.04 * v, 'sine');
        break;
      case 'upspecial_spent':
        this.tone(190, 130, 0.09, 0.08, 'triangle');
        break;
      case 'slash':
        this.playNoise(0.12, 2600, 0.16 * v, 'bandpass');
        this.tone(720, 210, 0.1, 0.075 * v, 'sawtooth');
        break;
      case 'hit_light':
        this.punchLayer(v, false);
        break;
      case 'hit_heavy':
        this.punchLayer(v, true);
        this.tone(920, 180, 0.11, 0.07 * v, 'triangle');
        break;
      case 'blue_cast':
        this.tone(280, 740, 0.24, 0.11 * v, 'sine');
        this.tone(560, 220, 0.3, 0.07 * v, 'triangle', 0.04);
        this.playNoise(0.22, 1200, 0.08 * v, 'bandpass', 0.02);
        break;
      case 'red_blast':
        this.punchLayer(v * 1.1, true);
        this.tone(520, 58, 0.28, 0.22 * v, 'sawtooth');
        break;
      case 'purple_boom':
        this.tone(260, 26, 0.52, 0.32 * v, 'sawtooth');
        this.tone(960, 95, 0.42, 0.12 * v, 'sine');
        this.playNoise(0.4, 480, 0.28 * v, 'lowpass');
        break;
      case 'rush_hit':
        this.punchLayer(v * 1.1, true);
        this.tone(170, 760, 0.17, 0.18 * v, 'sawtooth');
        break;
      case 'rush_slam':
        this.punchLayer(v * 1.25, true);
        this.tone(620, 28, 0.32, 0.3 * v, 'sawtooth');
        this.playNoise(0.26, 420, 0.28 * v, 'lowpass');
        break;
      case 'black_flash':
        // Iconic bass drop + crackling crimson-black lightning thunder!
        this.tone(140, 24, 0.44, 0.36 * v, 'sine');
        this.tone(68, 22, 0.48, 0.26 * v, 'sawtooth');
        this.playNoise(0.32, 1800, 0.24 * v, 'highpass', 0.02);
        this.playNoise(0.38, 420, 0.32 * v, 'lowpass');
        this.tone(1280, 140, 0.18, 0.11 * v, 'square', 0.03);
        break;
      case 'divergent_pop':
        this.tone(360, 920, 0.08, 0.11 * v, 'sine');
        this.punchLayer(v * 0.9, false);
        this.tone(720, 180, 0.16, 0.1 * v, 'triangle', 0.03);
        break;
      case 'wolf_snap':
        this.tone(240, 95, 0.18, 0.16 * v, 'sawtooth');
        this.playNoise(0.14, 1500, 0.17 * v, 'bandpass', 0.03);
        break;
      case 'nue_zap':
        this.playNoise(0.16, 3200, 0.15 * v, 'highpass');
        this.tone(980, 240, 0.14, 0.11 * v, 'square');
        this.tone(440, 120, 0.16, 0.09 * v, 'sawtooth', 0.04);
        break;
      case 'wave_crash':
        this.playNoise(0.32, 620, 0.22 * v, 'lowpass');
        this.tone(160, 48, 0.28, 0.2 * v, 'sine');
        break;
      case 'escape':
        this.tone(520, 940, 0.13, 0.09 * v, 'sine');
        this.tone(780, 1220, 0.1, 0.06 * v, 'triangle', 0.05);
        break;
      case 'ko':
        this.tone(180, 24, 0.72, 0.32 * v, 'sawtooth');
        this.tone(110, 20, 0.8, 0.26 * v, 'sine');
        this.playNoise(0.55, 680, 0.3 * v, 'lowpass');
        this.tone(920, 320, 0.25, 0.09 * v, 'triangle', 0.04);
        break;
      case 'respawn':
        this.tone(320, 680, 0.22, 0.095, 'triangle');
        this.tone(640, 960, 0.18, 0.06, 'sine', 0.06);
        break;
      case 'shield_hit':
        // Taut glassy energy barrier ping + thud
        this.tone(920, 540, 0.085, 0.13 * v, 'triangle');
        this.tone(240, 120, 0.09, 0.14 * v, 'sine');
        this.playNoise(0.06, 2600, 0.09 * v, 'highpass');
        break;
      case 'shield_break':
        // Shattering glass barrier crash + descending stun chime
        this.playNoise(0.42, 3400, 0.28 * v, 'highpass');
        this.playNoise(0.36, 1200, 0.26 * v, 'bandpass');
        this.tone(1180, 180, 0.34, 0.18 * v, 'sawtooth');
        this.tone(680, 95, 0.45, 0.22 * v, 'triangle', 0.04);
        this.tone(460, 320, 0.14, 0.09 * v, 'sine', 0.28);
        break;
      case 'grab_catch':
        // Snappy clamp + cloth snap
        this.tone(210, 88, 0.09, 0.18 * v, 'square');
        this.playNoise(0.07, 1300, 0.14 * v, 'bandpass');
        this.tone(480, 320, 0.07, 0.08 * v, 'triangle', 0.02);
        break;
      case 'grab_pummel':
        this.punchLayer(v * 0.85, false);
        break;
      case 'grab_throw':
        this.playNoise(0.22, 1800, 0.2 * v, 'bandpass');
        this.tone(360, 82, 0.2, 0.22 * v, 'sawtooth');
        this.punchLayer(v * 1.05, true);
        break;
      case 'rabbit_spawn':
        // Rapid fluttering shadow summon pops
        for (let i = 0; i < 4; i++) {
          this.tone(360 + i * 95, 620 + i * 110, 0.07, 0.075 * v, 'sine', i * 0.045);
        }
        this.playNoise(0.18, 900, 0.11 * v, 'lowpass');
        break;
      case 'rabbit_nip':
        this.tone(640, 290, 0.045, 0.085 * v, 'triangle');
        this.playNoise(0.035, 2400, 0.07 * v, 'bandpass');
        break;
      case 'final_smash_start':
        // Epic anime power-up bass drop + rising harmonic chime
        this.tone(180, 32, 0.55, 0.34 * v, 'sawtooth');
        this.tone(90, 24, 0.65, 0.3 * v, 'sine');
        this.tone(440, 1180, 0.38, 0.16 * v, 'triangle', 0.02);
        this.playNoise(0.35, 1600, 0.22 * v, 'bandpass');
        break;
      case 'shock_zap':
        this.playNoise(0.18, 3800, 0.2 * v, 'highpass');
        this.tone(1120, 190, 0.14, 0.14 * v, 'sawtooth');
        this.tone(680, 260, 0.18, 0.12 * v, 'square', 0.04);
        break;
      case 'level_up':
        this.tone(523, 523, 0.12, 0.14, 'triangle', 0);
        this.tone(659, 659, 0.12, 0.14, 'triangle', 0.09);
        this.tone(784, 784, 0.12, 0.14, 'triangle', 0.18);
        this.tone(1046, 1046, 0.34, 0.18, 'triangle', 0.27);
        break;
      case 'nail_shot':
        // Crisp metallic hammer ting + flying nail zip
        this.tone(1320, 480, 0.09, 0.12 * v, 'triangle');
        this.playNoise(0.06, 3200, 0.09 * v, 'highpass');
        break;
      case 'hairpin_pop':
        this.punchLayer(v * 1.05, true);
        this.tone(860, 220, 0.18, 0.14 * v, 'sawtooth');
        this.playNoise(0.18, 2200, 0.15 * v, 'bandpass');
        break;
      case 'resonance':
        // Sharp cursed nail strike + deep resonant crimson chime
        this.tone(1480, 320, 0.16, 0.16 * v, 'square');
        this.tone(190, 44, 0.36, 0.28 * v, 'sawtooth');
        this.playNoise(0.26, 1400, 0.22 * v, 'bandpass');
        break;
      case 'wave_start':
        this.tone(330, 440, 0.16, 0.14 * v, 'triangle', 0);
        this.tone(440, 660, 0.24, 0.16 * v, 'triangle', 0.12);
        break;
      case 'curse_ko':
        this.tone(240, 52, 0.22, 0.2 * v, 'sawtooth');
        this.playNoise(0.18, 950, 0.16 * v, 'bandpass');
        break;
      case 'boss_spawn':
        // Menacing low cursed warhorn rumble!
        this.tone(92, 58, 0.85, 0.32 * v, 'sawtooth');
        this.tone(62, 34, 0.95, 0.28 * v, 'sine');
        this.playNoise(0.55, 620, 0.22 * v, 'lowpass', 0.08);
        break;
      case 'rock_throw':
        this.playNoise(0.14, 520, 0.16 * v, 'lowpass');
        this.tone(180, 90, 0.14, 0.14 * v, 'triangle');
        break;
      case 'rock_break':
        this.punchLayer(v * 0.95, true);
        this.playNoise(0.22, 1100, 0.22 * v, 'bandpass');
        break;
      case 'soul_touch':
        this.tone(420, 140, 0.22, 0.16 * v, 'sawtooth');
        this.tone(640, 260, 0.18, 0.11 * v, 'sine', 0.04);
        this.playNoise(0.16, 1800, 0.12 * v, 'bandpass');
        break;
      case 'fire_blast':
        this.playNoise(0.32, 680, 0.25 * v, 'lowpass');
        this.tone(240, 56, 0.28, 0.18 * v, 'sawtooth');
        break;
      case 'root_erupt':
        this.tone(130, 58, 0.22, 0.2 * v, 'square');
        this.playNoise(0.2, 820, 0.18 * v, 'bandpass');
        break;
      case 'water_surge':
        this.playNoise(0.3, 950, 0.22 * v, 'bandpass');
        this.tone(300, 90, 0.25, 0.14 * v, 'sine');
        break;
      case 'clap':
        // Crisp iconic Boogie Woogie double-snap hand clap!
        this.playNoise(0.065, 2200, 0.34 * v, 'bandpass');
        this.playNoise(0.045, 4200, 0.24 * v, 'highpass');
        this.tone(680, 210, 0.055, 0.16 * v, 'triangle');
        this.tone(1120, 1480, 0.08, 0.07 * v, 'sine', 0.02);
        break;
      case 'ratio_crit':
        // Sharp golden 7:3 chime + cleaver crunch
        this.punchLayer(v * 1.05, true);
        this.tone(1320, 880, 0.14, 0.16 * v, 'triangle');
        this.tone(1760, 1320, 0.18, 0.1 * v, 'sine', 0.03);
        break;
      case 'blade_clang':
        // Ringing steel/cursed tool slash ping
        this.playNoise(0.09, 3600, 0.18 * v, 'highpass');
        this.tone(1520, 740, 0.11, 0.11 * v, 'triangle');
        this.tone(940, 420, 0.08, 0.08 * v, 'sawtooth', 0.015);
        break;
      case 'rika_roar':
        // Menacing Queen of Curses spectral shriek + sub growl
        this.tone(160, 62, 0.42, 0.26 * v, 'sawtooth');
        this.tone(540, 240, 0.36, 0.13 * v, 'square', 0.02);
        this.playNoise(0.32, 1750, 0.2 * v, 'bandpass', 0.03);
        break;
      case 'love_beam':
        // Massive Pure Love Beam laser discharge!
        this.tone(220, 48, 0.72, 0.32 * v, 'sawtooth');
        this.tone(980, 340, 0.65, 0.16 * v, 'triangle', 0.02);
        this.playNoise(0.68, 1200, 0.28 * v, 'bandpass');
        break;
      case 'cursed_speech':
        // Deep resonant booming command ring
        this.tone(190, 78, 0.38, 0.24 * v, 'sawtooth');
        this.tone(380, 156, 0.32, 0.14 * v, 'triangle', 0.02);
        this.playNoise(0.24, 900, 0.16 * v, 'lowpass');
        break;
      case 'toad_tongue':
        // Elastic whip snap + sticky slurp pop
        this.tone(240, 680, 0.09, 0.14 * v, 'sine');
        this.playNoise(0.11, 2100, 0.16 * v, 'bandpass', 0.02);
        this.tone(540, 180, 0.14, 0.11 * v, 'triangle', 0.06);
        break;
      case 'domain_cast':
        // Monumental sub bass boom + haunting chime resonance
        this.tone(120, 26, 0.85, 0.34 * v, 'sawtooth');
        this.tone(68, 20, 0.95, 0.3 * v, 'sine');
        this.tone(520, 1040, 0.48, 0.14 * v, 'triangle', 0.04);
        this.playNoise(0.55, 850, 0.24 * v, 'lowpass');
        break;
      case 'domain_clash':
        // Shattering pressure collision between two domains!
        this.tone(150, 32, 0.72, 0.36 * v, 'square');
        this.tone(920, 190, 0.48, 0.22 * v, 'sawtooth');
        this.playNoise(0.52, 2400, 0.28 * v, 'bandpass');
        break;
      case 'domain_win':
        // Triumphant shattering victory surge
        this.tone(220, 880, 0.4, 0.22 * v, 'triangle');
        this.tone(110, 28, 0.7, 0.32 * v, 'sine');
        this.playNoise(0.45, 1600, 0.22 * v, 'bandpass');
        break;
      case 'fire_arrow':
        // Roaring bow draw ignite + blazing explosion
        this.tone(320, 68, 0.62, 0.3 * v, 'sawtooth');
        this.playNoise(0.58, 720, 0.3 * v, 'lowpass');
        this.tone(1240, 260, 0.22, 0.14 * v, 'triangle', 0.03);
        break;
      case 'gunshot':
        this.playNoise(0.11, 2800, 0.28 * v, 'highpass');
        this.tone(420, 64, 0.1, 0.2 * v, 'square');
        break;
      case 'lightning':
        this.playNoise(0.24, 4200, 0.26 * v, 'highpass');
        this.tone(1480, 110, 0.2, 0.18 * v, 'sawtooth');
        this.tone(860, 180, 0.16, 0.14 * v, 'square', 0.03);
        break;
      case 'jackpot':
        // Bright sparkling pachinko slot chime!
        this.tone(587, 587, 0.1, 0.15 * v, 'triangle', 0);
        this.tone(784, 784, 0.1, 0.15 * v, 'triangle', 0.07);
        this.tone(988, 988, 0.1, 0.16 * v, 'triangle', 0.14);
        this.tone(1174, 1568, 0.34, 0.2 * v, 'sine', 0.21);
        break;
      case 'cannon_beam':
        this.tone(180, 44, 0.56, 0.28 * v, 'sawtooth');
        this.tone(780, 210, 0.45, 0.14 * v, 'triangle', 0.02);
        this.playNoise(0.45, 1300, 0.24 * v, 'bandpass');
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
