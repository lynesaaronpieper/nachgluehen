/* Nachglühen – alles, was sich bewegt: Countdown, Platte, Kacheln, Konfetti, Einblenden */
(() => {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!ruhig) document.documentElement.classList.add("bewegt");

  /* ---------- Funken / Konfetti ---------- */
  const fc = document.getElementById("funken");
  const fx = fc.getContext("2d");
  const FARBEN = ["#E9B949", "#FFFFFF", "#0E4B30", "#1A1A1A", "#E9B949"];
  let teile = [], laeuft = false;
  function groesse() {
    const d = devicePixelRatio || 1;
    fc.width = innerWidth * d; fc.height = innerHeight * d;
    fx.setTransform(d, 0, 0, d, 0, 0);
  }
  groesse(); addEventListener("resize", groesse);

  function funken(x, y, n = 22, kraft = 6) {
    if (ruhig) return;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * Math.PI * 2, k = kraft * (0.4 + Math.random() * 0.8);
      teile.push({
        x, y, vx: Math.cos(w) * k, vy: Math.sin(w) * k - kraft * 0.35,
        l: 1, a: 0.012 + Math.random() * 0.012, r: 3 + Math.random() * 5,
        f: FARBEN[(Math.random() * FARBEN.length) | 0], rund: Math.random() < 0.4,
        d: Math.random() * 6, dv: (Math.random() - 0.5) * 0.4,
      });
    }
    if (!laeuft) { laeuft = true; requestAnimationFrame(tick); }
  }
  function tick() {
    fx.clearRect(0, 0, innerWidth, innerHeight);
    teile = teile.filter((t) => t.l > 0 && t.y < innerHeight + 20);
    for (const t of teile) {
      t.vy += 0.16; t.vx *= 0.99; t.x += t.vx; t.y += t.vy; t.l -= t.a; t.d += t.dv;
      fx.globalAlpha = Math.max(0, Math.min(1, t.l * 1.6));
      fx.fillStyle = t.f;
      if (t.rund) { fx.beginPath(); fx.arc(t.x, t.y, t.r / 2, 0, 7); fx.fill(); }
      else { fx.save(); fx.translate(t.x, t.y); fx.rotate(t.d); fx.fillRect(-t.r / 2, -t.r / 4, t.r, t.r / 2); fx.restore(); }
    }
    fx.globalAlpha = 1;
    if (teile.length) requestAnimationFrame(tick); else laeuft = false;
  }
  window.konfetti = () => {
    for (let i = 0; i < 7; i++) {
      setTimeout(() => funken(innerWidth * (0.1 + Math.random() * 0.8), innerHeight * (0.15 + Math.random() * 0.35), 46, 10), i * 130);
    }
  };

  /* ---------- Countdown ---------- */
  const START = new Date("2026-12-26T18:00:00+01:00").getTime();
  const ENDE = new Date("2026-12-27T06:00:00+01:00").getTime();
  const cd = document.getElementById("countdown"), jetzt = document.getElementById("jetzt");
  const feld = { t: "cd-t", h: "cd-h", m: "cd-m", s: "cd-s" };
  for (const k in feld) feld[k] = document.getElementById(feld[k]);
  function setze(el, wert) {
    const txt = String(wert).padStart(2, "0");
    if (el.textContent === txt) return;
    el.textContent = txt;
    el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick");
  }
  function zaehle() {
    const rest = START - Date.now();
    if (rest <= 0) {
      cd.hidden = true;
      jetzt.hidden = Date.now() > ENDE;
      return;
    }
    cd.hidden = false;
    const s = Math.floor(rest / 1000);
    setze(feld.t, Math.floor(s / 86400));
    setze(feld.h, Math.floor((s % 86400) / 3600));
    setze(feld.m, Math.floor((s % 3600) / 60));
    setze(feld.s, s % 60);
  }
  zaehle(); setInterval(zaehle, 1000);

  /* ---------- Platte: dreht sich, lässt sich scratchen ---------- */
  const platte = document.getElementById("platte");
  const scheibe = platte.querySelector(".scheibe");
  const tipp = document.getElementById("tipp");
  let BASIS = ruhig ? 0 : 14; // Grad pro Sekunde, mit Musik schneller
  window.plattenTempo = (an) => { BASIS = an ? 198 : (ruhig ? 0 : 14); };
  let winkel = 0, v = BASIS, zieht = false, letzterW = 0, letzteZ = 0, zuletzt = 0;
  const zeigerWinkel = (e) => {
    const r = platte.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };
  platte.addEventListener("pointerdown", (e) => {
    zieht = true; letzterW = zeigerWinkel(e); letzteZ = performance.now(); v = 0;
    platte.setPointerCapture(e.pointerId);
    platte.classList.add("greift");
    if (tipp) tipp.classList.add("weg");
  });
  platte.addEventListener("pointermove", (e) => {
    if (!zieht) return;
    const w = zeigerWinkel(e);
    let d = w - letzterW;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    const z = performance.now(), dt = Math.max(1, z - letzteZ) / 1000;
    winkel += d;
    v = v * 0.6 + (d / dt) * 0.4;
    letzterW = w; letzteZ = z;
    
  });
  const los = () => { zieht = false; platte.classList.remove("greift"); };
  platte.addEventListener("pointerup", los);
  platte.addEventListener("pointercancel", los);
  function dreh(t) {
    const dt = Math.min(0.05, (t - zuletzt) / 1000 || 0); zuletzt = t;
    if (!zieht) {
      v += (BASIS - v) * Math.min(1, dt * 1.8);
      winkel += v * dt;
    }
    scheibe.style.transform = "rotate(" + winkel.toFixed(2) + "deg)";
    kippe(t);
    requestAnimationFrame(dreh);
  }
  /* 3D-Bühne: kippt mit Maus, Handy-Neigung oder schwingt von selbst */
  const buehne = document.getElementById("buehne");
  const wurzel = document.documentElement;
  const maus = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let zx = 0, zy = 0, ax = 0, ay = 0, hatZeiger = false, hatNeigung = false;
  if (maus) addEventListener("pointermove", (e) => {
    hatZeiger = true;
    zy = (e.clientX / innerWidth - 0.5) * 2; zx = (e.clientY / innerHeight - 0.5) * 2;
  });
  addEventListener("deviceorientation", (e) => {
    if (e.gamma == null || e.beta == null) return;
    hatNeigung = true;
    zy = Math.max(-1, Math.min(1, e.gamma / 28)); zx = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  });
  function kippe(t) {
    if (ruhig) { buehne.style.transform = "rotateX(16deg)"; return; }
    if (!hatZeiger && !hatNeigung) { zy = Math.sin(t / 3600) * 0.6; zx = Math.cos(t / 4700) * 0.4; }
    ax += (zx - ax) * 0.06; ay += (zy - ay) * 0.06;
    buehne.style.transform = "rotateX(" + (16 - ax * 5).toFixed(2) + "deg) rotateY(" + (ay * 8).toFixed(2) + "deg)";
    wurzel.style.setProperty("--px", ay.toFixed(3)); wurzel.style.setProperty("--py", ax.toFixed(3));
  }
  requestAnimationFrame(dreh);

  /* Karten kippen unter der Maus */
  if (maus && !ruhig) document.querySelectorAll(".dj, .countdown > div").forEach((el) => {
    el.classList.add("kipp");
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--ry", ((x - 0.5) * 22).toFixed(1) + "deg");
      el.style.setProperty("--rx", ((0.5 - y) * 22).toFixed(1) + "deg");
      el.style.setProperty("--gx", (x * 100).toFixed(0) + "%"); el.style.setProperty("--gy", (y * 100).toFixed(0) + "%");
    });
    el.addEventListener("pointerleave", () => { el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); });
  });

  /* Lichterkette */
  const kette = document.getElementById("kette");
  function baueKette() {
    const b = innerWidth, bogen = b < 600 ? 130 : 190, n = Math.ceil(b / bogen), bw = b / n, tief = 30;
    let pfad = "M0 6", lichter = "";
    const LF = ["#FFD77A", "#FFFFFF", "#7CE0A6", "#FFD77A", "#FF9A8A"];
    let z = 0;
    for (let i = 0; i < n; i++) {
      const x0 = i * bw;
      pfad += " Q" + (x0 + bw / 2) + " " + (6 + tief * 2) + " " + (x0 + bw) + " 6";
      for (const p of [0.2, 0.5, 0.8]) {
        const y = 6 + 2 * (1 - p) * p * tief * 2, f = LF[z % LF.length];
        lichter += '<i style="left:' + (x0 + bw * p).toFixed(1) + "px;top:" + y.toFixed(1) + "px;--f:" + f + ";animation-delay:" + ((z * 0.37) % 2.4).toFixed(2) + 's"></i>';
        z++;
      }
    }
    kette.innerHTML = '<svg width="' + b + '" height="80"><path d="' + pfad + '" fill="none" stroke="#1A1A1A" stroke-width="2"/></svg>' + lichter;
  }
  baueKette(); addEventListener("resize", baueKette);

  /* Bokeh-Lichter im Hintergrund */
  const bokeh = document.getElementById("bokeh");
  for (let i = 0; i < 9; i++) {
    const s = document.createElement("i"), g = 140 + Math.random() * 220;
    s.style.cssText = "width:" + g + "px;height:" + g + "px;left:" + (Math.random() * 100) + "%;top:" + (Math.random() * 100) + "%;--t:" + (0.3 + Math.random() * 0.9).toFixed(2) +
      ";background:" + (i % 3 ? "rgba(255,196,92,0.20)" : "rgba(255,255,255,0.12)") + ";animation-duration:" + (14 + Math.random() * 14).toFixed(0) + "s;animation-delay:-" + (Math.random() * 10).toFixed(1) + "s";
    bokeh.appendChild(s);
  }

  /* ---------- Kacheln antippen ---------- */
  const getippt = new Set();
  let gefeiert = false;
  const RUECK = ["26.12.", "House", "Wein", "Frei", "Hagen"];
  document.querySelectorAll("#kacheln .k").forEach((k, i) => {
    const vorn = document.createElement("span"); vorn.className = "vorn";
    while (k.firstChild) vorn.appendChild(k.firstChild);
    const hinten = document.createElement("span"); hinten.className = "hinten"; hinten.textContent = RUECK[i];
    k.append(vorn, hinten);
    k.addEventListener("click", () => {
      k.classList.toggle("um");
      const r = k.getBoundingClientRect();
      funken(r.left + r.width / 2, r.top + r.height / 2, 18, 5);
      getippt.add(i);
      if (getippt.size === 5 && !gefeiert) { gefeiert = true; setTimeout(window.konfetti, 250); }
    });
  });

  /* ---------- Personen-Stepper ---------- */
  const minus = document.getElementById("minus"), plus = document.getElementById("plus");
  const anzeige = document.getElementById("personen-anzeige");
  const wert = document.querySelector('input[name="personen"]');
  const TEXT = ["", "Nur ich", "2 Personen", "3 Personen", "4 Personen", "5 Personen", "6 oder mehr"];
  function stelle(n) {
    n = Math.max(1, Math.min(6, n));
    wert.value = n;
    anzeige.textContent = TEXT[n];
    minus.disabled = n === 1; plus.disabled = n === 6;
    anzeige.classList.remove("tick"); void anzeige.offsetWidth; anzeige.classList.add("tick");
  }
  minus.addEventListener("click", () => stelle(+wert.value - 1));
  plus.addEventListener("click", () => stelle(+wert.value + 1));

  /* ---------- Titel: Buchstaben einzeln ---------- */
  const h1 = document.querySelector("h1");
  if (!ruhig && h1) {
    const text = h1.textContent;
    h1.setAttribute("aria-label", text);
    h1.textContent = "";
    [...text].forEach((b, i) => {
      const s = document.createElement("span");
      s.textContent = b; s.setAttribute("aria-hidden", "true");
      s.style.animationDelay = 80 + i * 55 + "ms";
      h1.appendChild(s);
    });
  }

  /* ---------- Einblenden beim Scrollen ---------- */
  const ziele = document.querySelectorAll(".mehr .block h2, .mehr .block > p, .ablauf li, .dj");
  if (!ruhig && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("da"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    ziele.forEach((z, i) => { z.classList.add("ein"); z.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(z); });
  }
})();
