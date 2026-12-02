/* Nachglühen – Beat-Baukasten: ein House-Loop aus fünf Spuren, live im Browser erzeugt
   (keine Audiodatei, keine Rechte nötig). Startet nur auf Antippen, weil Browser
   automatisches Abspielen blockieren. */
(() => {
  const knopf = document.getElementById("musik"), text = document.getElementById("musik-text");
  const kacheln = {};
  document.querySelectorAll("#kacheln .k").forEach((k) => { kacheln[k.dataset.spur] = k; });
  const spuren = { vocals: false, beats: false, chords: false, hats: false, claps: false };
  const BPM = 122, S16 = 60 / BPM / 4;
  let ctx, master, duck, echo, rauschen, timer = null, naechste = 0, schritt = 0, an = false;

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const AKKORDE = [[57, 60, 64, 67], [53, 57, 60, 64], [50, 57, 60, 65], [55, 59, 62, 65]]; // Am7 Fmaj7 Dm7 G7
  const BASS = [33, 29, 38, 31];
  const FORMANT = {
    a: [[800, 8, 1], [1150, 9, 0.6], [2900, 10, 0.25]],
    o: [[450, 8, 1], [800, 9, 0.5], [2830, 10, 0.15]],
    e: [[400, 8, 1], [1700, 10, 0.5], [2600, 10, 0.25]],
  };
  const GESANG = [
    [[2, 76, "a"], [5, 72, "o"], [8, 76, "a"]],
    [[2, 76, "e"], [6, 77, "a"], [10, 72, "o"]],
    [[2, 74, "a"], [5, 77, "o"], [8, 74, "a"]],
    [[2, 74, "e"], [6, 71, "a"], [12, 74, "o"], [14, 79, "a"]],
  ];

  function baue() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const komp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = 0;
    duck = ctx.createGain();
    duck.connect(master); master.connect(komp); komp.connect(ctx.destination);
    echo = ctx.createDelay(1); echo.delayTime.value = S16 * 3;
    const rueck = ctx.createGain(); rueck.gain.value = 0.38;
    const echoLaut = ctx.createGain(); echoLaut.gain.value = 0.45;
    echo.connect(rueck); rueck.connect(echo); echo.connect(echoLaut); echoLaut.connect(duck);
    const n = ctx.sampleRate, puffer = ctx.createBuffer(1, n, n), d = puffer.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    rauschen = puffer;
  }
  function huelle(g, t, laut, dauer, anstieg = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + anstieg);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  }
  function blitz(name, t) {
    const k = kacheln[name]; if (!k) return;
    setTimeout(() => { k.classList.add("puls"); setTimeout(() => k.classList.remove("puls"), 110); }, Math.max(0, (t - ctx.currentTime) * 1000));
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
  function stimme(t, m, vokal) { // Vocal-Chop aus Formanten ("ah", "oh", "eh")
    const dauer = 0.24, g = ctx.createGain();
    huelle(g, t, 0.55, dauer, 0.02);
    for (const versatz of [0, 9]) {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.detune.value = versatz;
      o.frequency.setValueAtTime(hz(m) * 0.96, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.06);
      for (const [fr, q, laut] of FORMANT[vokal]) {
        const b = ctx.createBiquadFilter(), fg = ctx.createGain();
        b.type = "bandpass"; b.frequency.value = fr; b.Q.value = q; fg.gain.value = laut;
        o.connect(b); b.connect(fg); fg.connect(g);
      }
      o.start(t); o.stop(t + dauer + 0.05);
    }
    g.connect(duck); g.connect(echo);
  }
  function spiele(i, t) {
    const s = i % 16, takt = Math.floor(i / 16) % 4;
    if (spuren.beats && s % 4 === 0) { kick(t); blitz("beats", t); }
    if (spuren.hats) {
      if (s % 4 === 2) { geraeusch(t, "highpass", 7500, 0.22, 0.11); blitz("hats", t); }
      else if (s % 2 === 1) geraeusch(t, "highpass", 9000, 0.05, 0.03);
    }
    if (spuren.claps && (s === 4 || s === 12)) { geraeusch(t, "bandpass", 1700, 0.34, 0.16); blitz("claps", t); }
    if (spuren.chords) {
      if (s % 4 === 2 || s === 7 || s === 15) bass(t, BASS[takt] + (s === 15 ? 12 : 0));
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) { akkord(t, AKKORDE[takt], s === 0 ? 0.34 : 0.2); blitz("chords", t); }
    }
    if (spuren.vocals) for (const [wann, note, vokal] of GESANG[takt]) if (wann === s) { stimme(t, note, vokal); blitz("vocals", t); }
  }
  function plane() {
    while (naechste < ctx.currentTime + 0.14) { spiele(schritt, naechste); naechste += S16; schritt = (schritt + 1) % 64; }
  }

  function zeige() {
    knopf.setAttribute("aria-pressed", an ? "true" : "false");
    document.documentElement.classList.toggle("musik-an", an);
    text.textContent = an ? "Pause" : "House an";
    for (const n in kacheln) {
      const aktiv = an && spuren[n];
      kacheln[n].setAttribute("aria-pressed", aktiv ? "true" : "false");
      kacheln[n].classList.toggle("aktiv", aktiv);
    }
    if (window.plattenTempo) window.plattenTempo(an);
  }
  function start() {
    if (!ctx) baue();
    ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.75, ctx.currentTime, 0.25);
    naechste = ctx.currentTime + 0.08; schritt = 0;
    clearInterval(timer); timer = setInterval(plane, 25);
    an = true; zeige();
  }
  function stopp() {
    if (ctx) {
      clearInterval(timer); timer = null;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    }
    an = false; zeige();
  }
  // Großer Knopf: alles an (oder die zuletzt gewählte Mischung) bzw. Pause
  knopf.addEventListener("click", () => {
    if (an) return stopp();
    if (!Object.values(spuren).some(Boolean)) for (const n in spuren) spuren[n] = true;
    start();
  });
  // Kacheln: einzelne Spuren an- und ausschalten
  for (const n in kacheln) kacheln[n].addEventListener("click", () => {
    if (!an) { for (const m in spuren) spuren[m] = false; spuren[n] = true; return start(); }
    spuren[n] = !spuren[n];
    if (!Object.values(spuren).some(Boolean)) return stopp();
    zeige();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && an) stopp(); });
  window.__spuren = spuren;
})();
