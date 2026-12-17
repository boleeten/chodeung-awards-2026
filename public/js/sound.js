// 대형 화면 사운드: Web Audio로 직접 합성한 배경음악·효과음.
// /audio/<이름>.mp3 파일을 넣으면 그 파일을 대신 사용한다.
//   배경음악: setup, open, closed, ceremony, ending   (반복 재생)
//   효과음:   applause, cheer, fanfare, ding          (한 번 재생)

const AC = window.AudioContext || window.webkitAudioContext;

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem("aw26_sound") !== "off";
    this.scene = "";
    this.loop = null;
    this.files = {};
    this.listeners = new Set();
  }

  /* ---------- setup ---------- */

  get ready() { return !!this.ctx && (this.offline || this.ctx.state === "running"); }

  init(offlineCtx) {
    if (this.ctx || (!AC && !offlineCtx)) return;
    if (offlineCtx) this.offline = true;
    const ctx = (this.ctx = offlineCtx || new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    this.music = ctx.createGain(); this.music.gain.value = this.external ? 0 : 1.1; this.music.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.95; this.sfx.connect(this.master);

    // 공간감: 노이즈로 만든 잔향
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.reverb.buffer = ir;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.32;
    this.reverb.connect(this.wet).connect(this.master);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  async unlock() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state !== "running") { try { await this.ctx.resume(); } catch {} }
    const s = this.scene; this.scene = "";
    if (s) this.setScene(s);
    this.emit();
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem("aw26_sound", this.enabled ? "on" : "off");
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0, this.ctx.currentTime, 0.15);
    if (this.enabled) this.unlock();
    this.emit();
  }

  // 유튜브 등 외부 배경음악을 쓰는 동안에는 합성 배경음악을 끈다 (효과음은 그대로)
  useExternalMusic(on) {
    this.external = on;
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 0 : 1.1, this.ctx.currentTime, 0.3);
  }

  onChange(fn) { this.listeners.add(fn); }
  emit() { this.listeners.forEach((f) => f(this)); }

  async file(name) {
    if (name in this.files) return this.files[name];
    this.files[name] = null;
    try {
      const r = await fetch(`/audio/${name}.mp3`);
      if (r.ok && (r.headers.get("content-type") || "").includes("audio")) {
        this.files[name] = await this.ctx.decodeAudioData(await r.arrayBuffer());
      }
    } catch {}
    return this.files[name];
  }

  playBuffer(buf, out, { loop = false, gain = 1, when = 0 } = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = loop;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(g).connect(out);
    src.start(when || this.ctx.currentTime);
    return { src, g };
  }

  /* ---------- instruments ---------- */

  env(g, t, a, peak, d, sustainEnd) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (sustainEnd) g.gain.setValueAtTime(peak, sustainEnd);
    g.gain.exponentialRampToValueAtTime(0.0001, (sustainEnd || t + a) + d);
  }

  voice(out, type, freq, t, a, peak, d, { detune = 0, sustain = 0, lp = 0, wet = 0.4 } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
    const g = ctx.createGain();
    let node = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g); g.connect(out);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.reverb); }
    this.env(g, t, a, peak, d, sustain ? t + a + sustain : 0);
    o.start(t); o.stop(t + a + sustain + d + 0.1);
  }

  pad(out, notes, t, dur, vol = 0.05) {
    for (const m of notes) for (const dt of [-7, 7]) {
      this.voice(out, "triangle", hz(m), t, 1.2, vol, 1.6, { detune: dt, sustain: Math.max(0.1, dur - 1.6), lp: 1800, wet: 0.6 });
    }
  }
  bell(out, m, t, vol = 0.06) {
    this.voice(out, "sine", hz(m), t, 0.005, vol, 1.6, { wet: 0.6 });
    this.voice(out, "sine", hz(m) * 2.76, t, 0.005, vol * 0.35, 0.5, { wet: 0.6 });
  }
  pluck(out, m, t, vol = 0.08) {
    this.voice(out, "triangle", hz(m), t, 0.004, vol, 0.45, { wet: 0.35 });
    this.voice(out, "sine", hz(m) * 4, t, 0.002, vol * 0.18, 0.12, { wet: 0.2 });
  }
  bass(out, m, t, vol = 0.12) { this.voice(out, "sine", hz(m), t, 0.01, vol, 0.7, { wet: 0.1 }); }
  brass(out, notes, t, dur, vol = 0.06) {
    const ctx = this.ctx;
    for (const m of notes) for (const dt of [-6, 0, 6]) {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = dt;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.12); f.frequency.exponentialRampToValueAtTime(1400, t + dur);
      const g = ctx.createGain();
      o.connect(f).connect(g); g.connect(out);
      const w = ctx.createGain(); w.gain.value = 0.5; g.connect(w).connect(this.reverb);
      this.env(g, t, 0.06, vol, 0.6, t + dur);
      o.start(t); o.stop(t + dur + 0.8);
    }
  }
  noiseHit(out, t, { type = "highpass", freq = 5000, q = 0.7, a = 0.002, d = 0.1, vol = 0.2, wet = 0.2 } = {}) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    s.connect(f).connect(g); g.connect(out);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.reverb); }
    this.env(g, t, a, vol, d);
    s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05);
  }
  timpani(out, m, t, vol = 0.35) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(hz(m) * 1.5, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.08);
    const g = ctx.createGain(); o.connect(g); g.connect(out);
    const w = ctx.createGain(); w.gain.value = 0.4; g.connect(w).connect(this.reverb);
    this.env(g, t, 0.005, vol, 1.4);
    o.start(t); o.stop(t + 1.6);
    this.noiseHit(out, t, { type: "lowpass", freq: 400, d: 0.15, vol: 0.15 });
  }
  roll(out, t, dur, from = 0.02, to = 0.16) {
    const n = Math.floor(dur * 26);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      this.noiseHit(out, t + i / 26 + rnd(-0.006, 0.006), { type: "bandpass", freq: 2600, q: 0.8, d: 0.07, vol: from + (to - from) * k * k, wet: 0.15 });
    }
  }
  crash(out, t, vol = 0.32) {
    this.noiseHit(out, t, { type: "highpass", freq: 3800, d: 2.6, vol, wet: 0.5 });
    this.noiseHit(out, t, { type: "bandpass", freq: 900, q: 0.6, d: 0.9, vol: vol * 0.5, wet: 0.4 });
  }

  /* ---------- crowd ---------- */

  applause(t, dur = 6, vol = 1) {
    const out = this.sfx;
    // 손뼉 하나하나 (사람마다 다른 음색)
    const people = 26;
    for (let p = 0; p < people; p++) {
      const freq = rnd(900, 2600), rate = rnd(3.2, 5.2);
      let tt = t + rnd(0, 0.5);
      while (tt < t + dur) {
        const k = (tt - t) / dur;
        const shape = Math.min(1, (tt - t) / 0.6) * (k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 1);
        if (shape > 0.02) this.noiseHit(out, tt, { type: "bandpass", freq, q: 1.1, a: 0.001, d: rnd(0.03, 0.07), vol: 0.24 * shape * vol, wet: 0.25 });
        tt += 1 / rate + rnd(-0.03, 0.03);
      }
    }
    // 바닥 소음
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1600; f.Q.value = 0.5;
    const g = ctx.createGain();
    s.connect(f).connect(g).connect(out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13 * vol, t + 0.7);
    g.gain.setValueAtTime(0.13 * vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t); s.stop(t + dur + 0.1);
  }

  cheer(t, dur = 3.2, vol = 1) {
    // "와아~" 하는 여러 사람 목소리: 톱니파 + 모음(아/오) 포먼트 필터
    const ctx = this.ctx, out = this.sfx;
    const voices = 14;
    for (let v = 0; v < voices; v++) {
      const base = rnd(170, 420), st = t + rnd(0, 0.35), len = dur * rnd(0.6, 1);
      const o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.setValueAtTime(base * 0.8, st);
      o.frequency.exponentialRampToValueAtTime(base * rnd(1.15, 1.45), st + 0.35);
      o.frequency.exponentialRampToValueAtTime(base * rnd(0.85, 1.05), st + len);
      const vib = ctx.createOscillator(); vib.frequency.value = rnd(4.5, 7);
      const vg = ctx.createGain(); vg.gain.value = base * 0.03; vib.connect(vg).connect(o.frequency);
      const mix = ctx.createGain(); mix.gain.value = 1;
      const g = ctx.createGain();
      for (const [ff, q, a] of [[rnd(700, 850), 6, 1], [rnd(1100, 1250), 8, 0.6], [2600, 10, 0.25]]) {
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = ff; f.Q.value = q;
        const fg = ctx.createGain(); fg.gain.value = a;
        o.connect(f).connect(fg).connect(mix);
      }
      mix.connect(g); g.connect(out);
      const w = ctx.createGain(); w.gain.value = 0.4; g.connect(w).connect(this.reverb);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.13 * vol, st + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, st + len);
      o.start(st); vib.start(st); o.stop(st + len + 0.05); vib.stop(st + len + 0.05);
    }
    // 숨소리 섞인 함성
    this.noiseHit(out, t, { type: "bandpass", freq: 1300, q: 0.7, a: 0.3, d: dur, vol: 0.1 * vol, wet: 0.3 });
    // 휘파람 한두 개
    for (let i = 0; i < 2; i++) {
      const st = t + rnd(0.3, 1.2);
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(rnd(1800, 2200), st);
      o.frequency.exponentialRampToValueAtTime(rnd(2600, 3000), st + 0.25);
      o.frequency.exponentialRampToValueAtTime(rnd(1700, 2000), st + 0.7);
      const g = ctx.createGain(); o.connect(g).connect(out);
      this.env(g, st, 0.04, 0.025 * vol, 0.5, st + 0.4);
      o.start(st); o.stop(st + 1.2);
    }
  }

  /* ---------- background music ---------- */

  tracks() {
    const C = [48, 55, 60, 64, 67], Am = [45, 52, 57, 60, 64], F = [41, 48, 53, 57, 60], G = [43, 50, 55, 59, 62],
      Em = [40, 47, 52, 55, 59], Dm = [38, 45, 50, 53, 57], Cmaj7 = [48, 55, 59, 64, 67], Fmaj7 = [41, 48, 52, 57, 64];
    return {
      // 준비: 닫힌 커튼 앞, 잔잔한 오르골
      setup: { bpm: 70, prog: [Cmaj7, Am, Fmaj7, G], bar: (o, ch, t, b, i) => {
        this.pad(o, ch.slice(1, 4), t, b * 1.02, 0.035);
        this.bass(o, ch[0], t, 0.08);
        const top = ch.slice(2).map((m) => m + 12);
        [0, 1, 2, 3, 5, 6].forEach((s, k) => { if (Math.random() < 0.8) this.bell(o, top[(k + i) % top.length] + (k > 3 ? 12 : 0), t + s * b / 8, 0.035); });
      } },
      // 시상 입력: 경쾌한 마림바 + 셰이커
      open: { bpm: 108, prog: [C, G, Am, F], bar: (o, ch, t, b, i) => {
        this.pad(o, ch.slice(2, 5), t, b, 0.022);
        this.bass(o, ch[0], t, 0.11); this.bass(o, ch[0] + 7, t + b / 2, 0.07);
        const arp = [ch[2], ch[3], ch[4], ch[3] + 12, ch[4], ch[3], ch[2] + 12, ch[4]];
        arp.forEach((m, s) => this.pluck(o, m + 12, t + s * b / 8, s % 2 ? 0.045 : 0.065));
        for (let s = 0; s < 8; s++) this.noiseHit(o, t + s * b / 8, { freq: 7000, d: 0.04, vol: s % 2 ? 0.035 : 0.018, wet: 0 });
        if (i % 4 === 3) this.bell(o, ch[4] + 24, t + b * 0.75, 0.03);
      } },
      // 마감: 긴장감 있는 저음 + 팀파니
      closed: { bpm: 66, prog: [Am, F, Dm, Em], bar: (o, ch, t, b) => {
        this.pad(o, ch.slice(0, 3).map((m) => m - 12 + 12), t, b * 1.02, 0.04);
        this.timpani(o, ch[0] - 12, t, 0.18);
        this.timpani(o, ch[0] - 12, t + b * 0.75, 0.08);
      } },
      // 시상식: 웅장한 현악 패드 + 금관 스웰
      ceremony: { bpm: 76, prog: [C, F, Am, G], bar: (o, ch, t, b, i) => {
        this.pad(o, ch.slice(1, 5), t, b * 1.02, 0.035);
        this.bass(o, ch[0] - 12, t, 0.12);
        if (i % 2 === 0) this.brass(o, ch.slice(2, 4), t + b * 0.02, b * 0.55, 0.018);
        [0, 2].forEach((s) => this.bell(o, ch[4] + 12, t + s * b / 4, 0.02));
      } },
      // 종료: 따뜻한 축하 분위기
      ending: { bpm: 84, prog: [F, C, G, Am], bar: (o, ch, t, b, i) => {
        this.pad(o, ch.slice(1, 5), t, b * 1.02, 0.033);
        this.bass(o, ch[0], t, 0.09);
        const top = [ch[2], ch[3], ch[4]].map((m) => m + 12);
        for (let s = 0; s < 8; s++) if (s % 2 === 0 || Math.random() < 0.5) this.bell(o, top[(s + i) % 3] + (s >= 4 ? 12 : 0), t + s * b / 8, 0.03);
      } },
    };
  }

  async startLoop(name) {
    const ctx = this.ctx;
    const old = this.loop;
    if (old) {
      old.stop = true;
      old.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.6);
      setTimeout(() => { try { old.g.disconnect(); old.src?.stop(); } catch {} }, 4000);
    }
    const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(this.music);
    g.gain.setTargetAtTime(1, ctx.currentTime + 0.2, 0.7);
    const loop = (this.loop = { name, g, stop: false });

    const buf = await this.file(name);
    if (loop.stop) return;
    if (buf) { loop.src = this.playBuffer(buf, g, { loop: true }).src; return; }

    const tr = this.tracks()[name];
    if (!tr) return;
    const barDur = (60 / tr.bpm) * 4;
    let next = ctx.currentTime + 0.15, i = 0;
    const tick = () => {
      if (loop.stop) return;
      while (next < ctx.currentTime + 0.8) {
        tr.bar(g, tr.prog[i % tr.prog.length], next, barDur, i);
        next += barDur; i++;
      }
      setTimeout(tick, 120);
    };
    tick();
  }

  /* ---------- public API ---------- */

  setScene(scene) {
    if (scene === this.scene) return;
    const prev = this.scene;
    this.scene = scene;
    if (!this.ready) return;
    const music = { setup: "setup", open: "open", closed: "closed", intro: "ceremony", teacher: "ceremony", ending: "ending" }[scene];
    if (!this.loop || this.loop.name !== music) this.startLoop(music);
    const t = this.ctx.currentTime + 0.05;
    if (scene === "open" && prev) { this.crash(this.sfx, t, 0.2); this.brass(this.sfx, [60, 64, 67, 72], t, 0.8, 0.03); }
    if (scene === "closed") { this.timpani(this.sfx, 36, t, 0.4); this.crash(this.sfx, t, 0.22); }
    if (scene === "intro") this.fanfare(t, 2.2);
    if (scene === "ending" && prev) { this.fanfare(t, 1.2, false); this.applause(t + 1.2, 5, 0.8); }
  }

  async fanfare(t, rollDur = 1.2, withRoll = true) {
    const buf = await this.file("fanfare");
    if (buf) { this.playBuffer(buf, this.sfx, { when: t }); return rollDur; }
    if (withRoll) this.roll(this.sfx, t, rollDur);
    const h = t + (withRoll ? rollDur : 0);
    this.crash(this.sfx, h);
    this.timpani(this.sfx, 36, h, 0.4);
    this.brass(this.sfx, [60, 64, 67], h, 0.22, 0.05);
    this.brass(this.sfx, [62, 65, 69], h + 0.25, 0.18, 0.05);
    this.brass(this.sfx, [64, 67, 72, 76], h + 0.47, 1.4, 0.055);
    return rollDur;
  }

  // 수상자 발표: 짧은 드럼롤 → 심벌 + 팡파르 → 박수 + 환호
  async reveal() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.02;
    const hit = t + 0.45;
    const fan = await this.file("fanfare");
    if (fan) this.playBuffer(fan, this.sfx, { when: t });
    else {
      this.roll(this.sfx, t, 0.45, 0.05, 0.18);
      this.crash(this.sfx, hit, 0.34);
      this.timpani(this.sfx, 36, hit, 0.45);
      this.brass(this.sfx, [60, 64, 67, 72], hit, 0.9, 0.05);
    }
    const ap = await this.file("applause");
    if (ap) this.playBuffer(ap, this.sfx, { when: hit + 0.1 }); else this.applause(hit + 0.1, 7, 1);
    const ch = await this.file("cheer");
    if (ch) this.playBuffer(ch, this.sfx, { when: hit + 0.15 }); else this.cheer(hit + 0.15, 3.2, 1);
  }

  async ding() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.01;
    const buf = await this.file("ding");
    if (buf) { this.playBuffer(buf, this.sfx, { when: t, gain: 0.7 }); return; }
    const base = [79, 84, 88][(Math.random() * 3) | 0];
    this.bell(this.sfx, base, t, 0.06);
    this.bell(this.sfx, base + 7, t + 0.08, 0.045);
  }
}

export const sound = new Sound();
