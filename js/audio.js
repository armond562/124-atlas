// Sound on and off. The engine is a real 2019 Abarth 124 Spider with the Record Monza exhaust (see README for credit).
export class Sound {
  constructor() { this.on = false; this.v = {}; this.monza = true; }
  async enable(v) {
    this.on = v; if (v && !this.ctx) { const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); c.resume(); try { const [a, rows] = await Promise.all([fetch('assets/engine.flac').then(r => { if (!r.ok) throw new Error('engine sound ' + r.status); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)), fetch('assets/engine.json').then(r => r.json()), c.audioWorklet.addModule('js/worklet.js')]); this.n = new AudioWorkletNode(c, 'engine-voice', { outputChannelCount: [2] }); const buf = a.getChannelData(0).slice(); this.n.port.postMessage({ buf, rows }, [buf.buffer]); this.g = c.createGain(); this.g.gain.value = 0; const k = c.createDynamicsCompressor(); k.threshold.value = -9; k.ratio.value = 4; this.n.connect(this.g).connect(k).connect(c.destination); this.n.port.postMessage(this.v); } catch (e) { console.warn('sound unavailable:', e); this.ctx.close(); this.ctx = this.n = null; this.on = false; return false; } }
    if (this.n) { if (this.on) this.ctx.resume(); this.g.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .08); } return this.on; }
  set(o) { Object.assign(this.v, o); this.n && this.n.port.postMessage(o); }
  quiet() { this.set({ on: 0, skid: 0, wind: 0, load: 0 }); }
  thud(a = .2) { if (!this.on || !this.n) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, c.currentTime); o.frequency.exponentialRampToValueAtTime(45, c.currentTime + .12); g.gain.setValueAtTime(a, c.currentTime); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + .16); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .18); }
}
