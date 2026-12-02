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
  const BASIS = ruhig ? 0 : 50; // Grad pro Sekunde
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
    if (Math.abs(v) > 500 && Math.random() < 0.35) funken(e.clientX, e.clientY, 3, 3);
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
    requestAnimationFrame(dreh);
  }
  requestAnimationFrame(dreh);

  /* ---------- Kacheln antippen ---------- */
  const getippt = new Set();
  let gefeiert = false;
  document.querySelectorAll("#kacheln .k").forEach((k, i) => {
    k.addEventListener("click", () => {
      k.classList.remove("hit"); void k.offsetWidth; k.classList.add("hit");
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
