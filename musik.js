/* Nachglühen – kleiner House-Loop, live im Browser erzeugt (keine Audiodatei, keine Rechte nötig).
   Startet nur auf Knopfdruck, weil Browser automatisches Abspielen blockieren.
   Eigener Mix statt Loop: MP3 ins Repo legen und hier EIGENER_MIX = "mix.mp3" eintragen. */
(() => {
  const EIGENER_MIX = "";
  const knopf = document.getElementById("musik"), text = document.getElementById("musik-text");
  const BPM = 122, S16 = 60 / BPM / 4;
  let ctx, master, duck, rauschen, timer = null, naechste = 0, schritt = 0, an = false, audio = null;

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const AKKORDE = [[57, 60, 64, 67], [53, 57, 60, 64], [50, 57, 60, 65], [55, 59, 62, 65]]; // Am7 Fmaj7 Dm7 G7
  const BASS = [33, 29, 38, 31];

  function baue() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const komp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = 0;
    duck = ctx.createGain();
    duck.connect(master); master.connect(komp); komp.connect(ctx.destination);
    const n = ctx.sampleRate, puffer = ctx.createBuffer(1, n, n), d = puffer.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    rauschen = puffer;
  }
  function huelle(g, t, laut, dauer, anstieg = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + anstieg);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  }
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    huelle(g, t, 0.95, 0.32, 0.002);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.35);
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.3, t); duck.gain.linearRampToValueAtTime(1, t + 0.24);
  }
  function geraeusch(t, typ, freq, laut, dauer) {
    const q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    q.buffer = rauschen; f.type = typ; f.frequency.value = freq;
    huelle(g, t, laut, dauer, 0.002);
    q.connect(f); f.connect(g); g.connect(master); q.start(t); q.stop(t + dauer + 0.02);
  }
  function bass(t, m) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = hz(m + 12);
    f.type = "lowpass"; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(140, t + 0.18);
    huelle(g, t, 0.42, 0.2);
    o.connect(f); f.connect(g); g.connect(duck); o.start(t); o.stop(t + 0.24);
  }
  function akkord(t, noten, dauer) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "lowpass"; f.Q.value = 2; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(500, t + dauer);
    huelle(g, t, 0.11, dauer, 0.006);
    f.connect(g); g.connect(duck);
    for (const m of noten) for (const verstimmt of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = verstimmt;
      o.connect(f); o.start(t); o.stop(t + dauer + 0.05);
    }
  }
  function spiele(i, t) {
    const s = i % 16, takt = Math.floor(i / 16) % 4;
    if (s % 4 === 0) kick(t);
    if (s % 4 === 2) geraeusch(t, "highpass", 7500, 0.22, 0.11);          // offene Hi-Hat
    else if (s % 2 === 1) geraeusch(t, "highpass", 9000, 0.05, 0.03);     // leise Sechzehntel
    if (s === 4 || s === 12) geraeusch(t, "bandpass", 1700, 0.32, 0.16);  // Clap
    if (s % 4 === 2 || s === 7 || s === 15) bass(t, BASS[takt] + (s === 15 ? 12 : 0));
    if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) akkord(t, AKKORDE[takt], s === 0 ? 0.34 : 0.2);
  }
  function plane() {
    while (naechste < ctx.currentTime + 0.14) { spiele(schritt, naechste); naechste += S16; schritt = (schritt + 1) % 64; }
  }

  function zeige() {
    knopf.setAttribute("aria-pressed", an ? "true" : "false");
    document.documentElement.classList.toggle("musik-an", an);
    text.textContent = an ? "Pause" : "House an";
    if (window.plattenTempo) window.plattenTempo(an);
  }
  function start() {
    if (EIGENER_MIX) { audio = audio || new Audio(EIGENER_MIX); audio.loop = true; audio.play(); }
    else {
      if (!ctx) baue();
      ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.75, ctx.currentTime, 0.4);
      naechste = ctx.currentTime + 0.08; schritt = 0;
      clearInterval(timer); timer = setInterval(plane, 25);
    }
    an = true; zeige();
  }
  function stopp() {
    if (audio) audio.pause();
    if (ctx) {
      clearInterval(timer); timer = null;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    }
    an = false; zeige();
  }
  knopf.addEventListener("click", () => (an ? stopp() : start()));
  document.addEventListener("visibilitychange", () => { if (document.hidden && an) stopp(); });
})();
