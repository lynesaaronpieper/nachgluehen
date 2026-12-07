/* ==========================================================
   EINSTELLUNGEN
   Nach dem Einrichten des Google Sheets hier die Web-App-URL
   des Apps Scripts eintragen (endet auf /exec).
   Solange sie leer ist, läuft die Seite im Vorschau-Modus:
   Das Formular funktioniert, speichert aber nichts.
   ========================================================== */
const ANMELDE_URL = "https://script.google.com/macros/s/AKfycbx213tAi6e0TbfLq9ydhxSfsoPqOMmmrGYvT4RQe1cL7NjgDdPTlJXTrqJduSf9jEqT/exec";

// Zähler „Schon X dabei“ erst ab dieser Personenzahl zeigen
const ZAEHLER_AB = 25;
// Ab diesem Zeitpunkt ist die Gästeliste geschlossen (leer lassen = offen)
const ANMELDE_SCHLUSS = "2026-12-07T20:00:00+01:00";
function listeZu() { return !!ANMELDE_SCHLUSS && Date.now() >= new Date(ANMELDE_SCHLUSS).getTime(); }

/* ---------- Schnee ---------- */
(function schnee() {
  const c = document.getElementById("schnee");
  const ctx = c.getContext("2d");
  const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let flocken = [];
  let zeiger = null;
  addEventListener("pointermove", (e) => { zeiger = { x: e.clientX, y: e.clientY }; });
  addEventListener("pointerout", () => { zeiger = null; });
  function groesse() {
    const d = window.devicePixelRatio || 1;
    c.width = innerWidth * d;
    c.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round((innerWidth * innerHeight) / 30000);
    flocken = Array.from({ length: n }, () => ({ r: 0, v: 0,
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      z: Math.random(),
      w: Math.random() * Math.PI * 2,
    }));
  }
  function malen() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const f of flocken) {
      // Tiefe: nahe Flocken sind groß, schnell und weich, ferne klein und langsam
      if (!f.r) { const nah = f.z > 0.9; f.r = nah ? 5 + Math.random() * 5 : 0.6 + f.z * 2.4; f.v = nah ? 1.1 : 0.15 + f.z * 0.6; f.a = nah ? 0.22 : 0.35 + f.z * 0.6; }
      ctx.fillStyle = "rgba(255,255,255," + f.a + ")";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function schritt() {
    for (const f of flocken) {
      f.y += f.v;
      f.w += 0.01;
      f.x += Math.sin(f.w) * 0.25;
      if (zeiger) { // Flocken weichen dem Finger / der Maus aus
        const dx = f.x - zeiger.x, dy = f.y - zeiger.y, d2 = dx * dx + dy * dy;
        if (d2 < 10000 && d2 > 1) { const k = ((1 - d2 / 10000) * 2.5) / Math.sqrt(d2); f.x += dx * k; f.y += dy * k; }
      }
      if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
    }
    malen();
    requestAnimationFrame(schritt);
  }
  groesse();
  addEventListener("resize", groesse);
  if (ruhig) malen(); else requestAnimationFrame(schritt);
})();

/* ---------- Zähler ---------- */
(async function zaehler() {
  if (!ANMELDE_URL) return;
  try {
    const r = await fetch(ANMELDE_URL + "?zaehler=1");
    const d = await r.json();
    if (d && d.personen >= ZAEHLER_AB) {
      const el = document.getElementById("zaehler");
      el.textContent = "Schon " + d.personen + " glühen mit";
      el.hidden = false;
    }
  } catch (e) { /* Zähler ist nur Deko */ }
})();

/* ---------- Formular ---------- */
const formular = document.getElementById("formular");
const fehler = document.getElementById("fehler");
const knopf = document.getElementById("absenden");

function zeigeFehler(text, feld) {
  fehler.textContent = text;
  fehler.hidden = false;
  if (feld) { feld.setAttribute("aria-invalid", "true"); feld.focus(); }
}

formular.addEventListener("input", (e) => {
  e.target.removeAttribute("aria-invalid");
  fehler.hidden = true;
});

formular.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = formular.elements;
  const name = f.name.value.trim();
  const email = f.email.value.trim();

  if (name.length < 2) return zeigeFehler("Bitte gib deinen Namen ein.", f.name);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return zeigeFehler("Bitte prüf deine E-Mail-Adresse.", f.email);
  if (!f.datenschutz.checked) return zeigeFehler("Bitte bestätige noch die Datenschutzhinweise.", f.datenschutz);
  if (f.website.value) return fertig(name); // Bot: so tun, als ob
  if (listeZu()) return schliesseListe();

  const daten = new URLSearchParams({
    name,
    email,
    personen: f.personen.value,
    kuenftig: f.kuenftig.checked ? "ja" : "nein",
    quelle: new URLSearchParams(location.search).get("q") || "",
  });

  knopf.disabled = true;
  knopf.textContent = "Einen Moment …";
  try {
    if (ANMELDE_URL) {
      // no-cors: Google Apps Script akzeptiert das, die Antwort ist aber nicht lesbar
      await fetch(ANMELDE_URL, { method: "POST", mode: "no-cors", body: daten });
    } else {
      await new Promise((r) => setTimeout(r, 500));
      console.info("Vorschau-Modus: Anmeldung nicht gespeichert", Object.fromEntries(daten));
    }
    try { localStorage.setItem("nachgluehen-angemeldet", name); } catch (e) {}
    fertig(name);
  } catch (err) {
    // Vorschau innerhalb von Claude: dort sind Verbindungen nach außen gesperrt, also nur so tun als ob
    if (/claude/i.test(location.hostname)) { console.info("Vorschau: Anmeldung nicht gespeichert"); return fertig(name); }
    knopf.disabled = false;
    knopf.textContent = "Ich glühe mit";
    zeigeFehler("Das hat nicht geklappt. Bitte prüf deine Verbindung und versuch es noch mal.");
  }
});

function schliesseListe() {
  const danke = document.getElementById("danke");
  if (!danke.hidden) return; // wer gerade seine Bestätigung sieht, behält sie
  document.getElementById("formular-bereich").hidden = true;
  document.getElementById("voll").hidden = false;
  const e = document.getElementById("eintritt-text");
  if (e) e.textContent = "frei, Gästeliste geschlossen";
  let dabei = "";
  try { dabei = localStorage.getItem("nachgluehen-angemeldet") || ""; } catch (err) {}
  if (dabei) document.getElementById("voll-text").textContent = "Die Gästeliste ist geschlossen. Du stehst drauf, wir sehen uns am 26.12. ab 18 Uhr!";
}
(function schlussWache() {
  if (!ANMELDE_SCHLUSS) return;
  if (listeZu()) return schliesseListe();
  const t = setInterval(() => { if (listeZu()) { clearInterval(t); schliesseListe(); } }, 15000);
})();

function fertig(name) {
  document.getElementById("formular-bereich").hidden = true;
  const danke = document.getElementById("danke");
  danke.hidden = false;
  document.getElementById("anmeldung").scrollIntoView({ behavior: "smooth", block: "start" });
  baueStory(name.split(" ")[0]);
  if (window.konfetti) setTimeout(window.konfetti, 350);
}

/* ---------- Kalender (.ics) ---------- */
document.getElementById("kalender").addEventListener("click", (e) => {
  e.preventDefault();
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nachgluehen//DE",
    "BEGIN:VEVENT",
    "UID:nachgluehen-2026@amici-e-vino",
    "DTSTAMP:20261201T120000Z",
    "DTSTART;TZID=Europe/Berlin:20261226T180000",
    "DTEND;TZID=Europe/Berlin:20261227T020000",
    "SUMMARY:Nachglühen · House & Wein",
    "LOCATION:Amici e Vino\\, Mittelstraße 11\\, 58095 Hagen",
    "DESCRIPTION:Ab 18 Uhr Wein\\, ab ca. 20 Uhr House mit Lynes & Henry. Open End\\, Eintritt frei.",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "nachgluehen.ics";
  a.click();
});

/* ---------- „Ich bin dabei“-Story ---------- */
const FARBE = { rot: "#B20D1C", gruen: "#0E4B30", gold: "#E9B949", schwarz: "#1A1A1A", weiss: "#FFFFFF" };
let storyBlob = null;

async function baueStory(vorname) {
  try { await document.fonts.load('800 100px "League Spartan"'); await document.fonts.load('200 100px "League Spartan"'); } catch (e) {}
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  const font = (gew, px) => `${gew} ${px}px "League Spartan", system-ui, sans-serif`;

  // Hintergrund + Schnee
  x.fillStyle = FARBE.rot; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,0.9)";
  let s = 7;
  const zufall = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const L = 100, B = W - 2 * L;
  // Flocken nur im Rand, damit sie keine Schrift überdecken
  for (let i = 0; i < 70; i++) {
    const fx = zufall() < 0.5 ? zufall() * (L - 16) + 4 : W - L + 12 + zufall() * (L - 16);
    x.beginPath(); x.arc(fx, zufall() * H, zufall() * 4 + 2, 0, 7); x.fill();
  }
  for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(L + zufall() * B, 20 + zufall() * 110, zufall() * 4 + 2, 0, 7); x.fill(); }

  // Label oben
  x.fillStyle = FARBE.weiss; x.fillRect(L, 150, B, 60);
  x.fillStyle = FARBE.schwarz; x.font = font(700, 30); x.textBaseline = "middle";
  x.fillText("ZWEITER WEIHNACHTSTAG · HOUSE & WEIN", L + 18, 183);
  x.fillStyle = FARBE.gold; x.beginPath(); x.arc(W - L - 52, 180, 13, 0, 7); x.fill();
  x.fillStyle = FARBE.gruen; x.beginPath(); x.arc(W - L - 22, 180, 13, 0, 7); x.fill();

  // Titel
  x.fillStyle = FARBE.weiss; x.font = font(800, 150); x.textBaseline = "alphabetic";
  passend(x, "NACHGLÜHEN", L, 360, B, 150, 800);

  // Grünes Feld mit Platte
  const fy = 420, fh = 760;
  x.fillStyle = FARBE.gruen; x.fillRect(L, fy, B, fh);
  const cx = W / 2, cy = fy + fh / 2, r = 340;
  x.fillStyle = "#161616"; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  x.strokeStyle = "rgba(255,255,255,0.06)"; x.lineWidth = 2;
  for (let rr = 140; rr < r - 8; rr += 9) { x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke(); }
  x.fillStyle = FARBE.rot; x.beginPath(); x.arc(cx, cy, 120, 0, 7); x.fill();
  stern(x, cx, cy - 20, 46, FARBE.gold);
  x.fillStyle = FARBE.schwarz; x.beginPath(); x.arc(cx, cy + 40, 8, 0, 7); x.fill();

  // Kachelreihe
  const ky = fy + fh, kb = B / 5;
  [[FARBE.schwarz], [FARBE.gruen], [FARBE.gold], [FARBE.schwarz], ["streifen"]].forEach(([f], i) => {
    const kx = L + i * kb;
    if (f === "streifen") {
      x.save(); x.beginPath(); x.rect(kx, ky, kb, kb); x.clip();
      x.fillStyle = FARBE.weiss; x.fillRect(kx, ky, kb, kb);
      x.strokeStyle = FARBE.rot; x.lineWidth = 16;
      for (let d = -kb; d < kb * 2; d += 44) { x.beginPath(); x.moveTo(kx + d, ky); x.lineTo(kx + d + kb, ky + kb); x.stroke(); }
      x.restore();
    } else { x.fillStyle = f; x.fillRect(kx, ky, kb, kb); }
  });
  stern(x, L + kb * 1.5, ky + kb / 2, 50, FARBE.weiss);
  baum(x, L + kb * 0.5, ky + kb / 2, FARBE.gold);
  x.fillStyle = FARBE.rot; x.beginPath(); x.arc(L + kb * 2.5, ky + kb / 2 + 8, 42, 0, 7); x.fill();
  x.fillStyle = FARBE.schwarz; x.fillRect(L + kb * 2.5 - 12, ky + kb / 2 - 46, 24, 16);
  x.fillStyle = FARBE.gold; x.beginPath(); x.arc(L + kb * 3.5, ky + kb / 2, 48, 0, 7); x.fill();
  x.fillStyle = FARBE.rot; x.beginPath(); x.arc(L + kb * 3.5, ky + kb / 2, 17, 0, 7); x.fill();

  // „Ich bin dabei“
  const dy = ky + kb + 50;
  x.fillStyle = FARBE.gold; x.fillRect(L, dy, B, 140);
  x.fillStyle = FARBE.schwarz; x.font = font(800, 92); x.textBaseline = "middle";
  passend(x, "ICH BIN DABEI", L + 36, dy + 77, B - 72, 92, 800);

  // Datum + Ort
  x.fillStyle = FARBE.weiss; x.textBaseline = "alphabetic";
  x.font = font(200, 96);
  x.fillText("26.12. · 18.00", L, dy + 245);
  x.font = font(400, 38);
  x.fillText("AMICI E VINO · MITTELSTR. 11 · HAGEN", L, dy + 305);

  // Handles
  x.fillStyle = FARBE.weiss; x.fillRect(L, H - 150, B, 64);
  x.fillStyle = FARBE.schwarz; x.font = font(700, 30); x.textBaseline = "middle";
  passend(x, "@LYNESPR  @_.HENRYMORGAN._  @AMICI_E_VINO", L + 18, H - 116, B - 36, 30, 700);

  c.toBlob((b) => {
    storyBlob = b;
    document.getElementById("story-vorschau").src = URL.createObjectURL(b);
  }, "image/png");
}

function passend(x, text, px, py, maxB, groesse, gew) {
  let g = groesse;
  x.font = `${gew} ${g}px "League Spartan", system-ui, sans-serif`;
  while (x.measureText(text).width > maxB && g > 10) {
    g -= 2;
    x.font = `${gew} ${g}px "League Spartan", system-ui, sans-serif`;
  }
  x.fillText(text, px, py);
}

function stern(x, cx, cy, r, farbe) {
  x.fillStyle = farbe; x.beginPath();
  for (let i = 0; i < 10; i++) {
    const w = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    x.lineTo(cx + Math.cos(w) * rr, cy + Math.sin(w) * rr);
  }
  x.closePath(); x.fill();
}

function baum(x, cx, cy, farbe) {
  x.fillStyle = farbe; x.beginPath();
  x.moveTo(cx, cy - 58);
  x.lineTo(cx + 30, cy - 18); x.lineTo(cx + 16, cy - 18);
  x.lineTo(cx + 42, cy + 16); x.lineTo(cx + 22, cy + 16);
  x.lineTo(cx + 50, cy + 46); x.lineTo(cx - 50, cy + 46);
  x.lineTo(cx - 22, cy + 16); x.lineTo(cx - 42, cy + 16);
  x.lineTo(cx - 16, cy - 18); x.lineTo(cx - 30, cy - 18);
  x.closePath(); x.fill();
  x.fillRect(cx - 7, cy + 46, 14, 14);
}

document.getElementById("story-teilen").addEventListener("click", async () => {
  if (!storyBlob) return;
  const datei = new File([storyBlob], "nachgluehen-ich-bin-dabei.png", { type: "image/png" });
  // Auf dem Handy direkt das Teilen-Menü öffnen (Instagram, WhatsApp …)
  if (navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return;
    } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(storyBlob);
  a.download = datei.name;
  a.click();
});
