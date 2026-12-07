/**
 * Nachglühen – Anmeldungen ins Google Sheet
 * In das Sheet über Erweiterungen > Apps Script einfügen und als Web-App bereitstellen.
 */
const VERSION = "2026-12-07 h"; // steht nach einer Anmeldung in Spalte G, so siehst du, welcher Code wirklich läuft
const BLATT = "Anmeldungen";
const BESTAETIGUNG_SENDEN = true; // auf false setzen, wenn keine Bestätigungs-Mail rausgehen soll
const MAIL_SCHLICHT = true; // true = schlichte Mail ohne Bild und Tricks (kommt am sichersten an), false = aufwendiges Design
const ANMELDE_SCHLUSS = "2026-12-07T20:00:00+01:00"; // ab dann werden keine Anmeldungen mehr angenommen ("" = offen)
const SEITE = "https://xn--nachglhen-hagen-4vb.de/";

function blatt_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(BLATT);
  if (!sh) {
    sh = ss.insertSheet(BLATT);
    sh.appendRow(["Zeitpunkt", "Name", "E-Mail", "Personen", "Künftige Events", "Quelle"]);
    sh.setFrozenRows(1);
    sh.getRange("A1:F1").setFontWeight("bold");
  }
  return sh;
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return antwort_({ ok: true }); // Spam-Falle
  if (ANMELDE_SCHLUSS && new Date() >= new Date(ANMELDE_SCHLUSS)) return antwort_({ ok: false, fehler: "geschlossen" });
  const name = String(p.name || "").trim().slice(0, 120);
  const email = String(p.email || "").trim().toLowerCase().slice(0, 200);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return antwort_({ ok: false, fehler: "ungueltig" });
  const personen = Math.min(Math.max(parseInt(p.personen, 10) || 1, 1), 6);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let zeile = 0, sh;
  try {
    sh = blatt_();
    const werte = [new Date(), name, email, personen, p.kuenftig === "ja" ? "ja" : "nein", String(p.quelle || "").slice(0, 40)];
    // Doppelte Anmeldung mit derselben E-Mail: Zeile aktualisieren statt neu anlegen
    const last = sh.getLastRow();
    if (last > 1) {
      const mails = sh.getRange(2, 3, last - 1, 1).getValues().map(r => String(r[0]).toLowerCase());
      const i = mails.indexOf(email);
      if (i >= 0) zeile = i + 2;
    }
    if (zeile) sh.getRange(zeile, 1, 1, 6).setValues([werte]);
    else { sh.appendRow(werte); zeile = sh.getLastRow(); }
  } finally {
    lock.releaseLock();
  }
  // Bestätigung verschicken (auch bei erneuter Anmeldung) und das Ergebnis in Spalte G notieren
  const status = bestaetigung_(name, email, personen);
  try {
    if (!sh.getRange(1, 7).getValue()) sh.getRange(1, 7).setValue("Bestätigungs-Mail").setFontWeight("bold");
    sh.getRange(zeile, 7).setValue(status);
  } catch (err) {}
  return antwort_({ ok: true });
}

// Liefert nur Summen für den Zähler auf der Seite, keine Namen oder Mails
function doGet() {
  const sh = blatt_();
  const last = sh.getLastRow();
  let personen = 0;
  if (last > 1) sh.getRange(2, 4, last - 1, 1).getValues().forEach(r => personen += Number(r[0]) || 0);
  return antwort_({ anmeldungen: Math.max(last - 1, 0), personen: personen });
}

function antwort_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Bestätigungs-Mail an neue Anmeldungen. Geht von deinem Google-Konto raus (max. ca. 100 Mails pro Tag).
// Ein Fehler beim Mailversand verhindert die Anmeldung nicht.
function bestaetigung_(name, email, personen) {
  if (!BESTAETIGUNG_SENDEN) return "ausgeschaltet";
  try {
    const vorname = String(name).split(" ")[0].replace(/[<>&"]/g, "");
    const wer = personen > 1 ? "Ihr seid mit " + personen + " Personen angemeldet." : "Du bist angemeldet.";
    const text = "Hi " + vorname + ",\n\n" + wer + " Schön, dass du dabei bist!\n\n" +
      "NACHGLÜHEN · House & Wein\n26.12. · ab 18 Uhr · Open End\nAmici e Vino, Mittelstr. 11, 58095 Hagen\nEintritt frei\n\n" +
      "Einlass ist ab 18 Uhr, Wein gibt es den ganzen Abend. Ab ca. 20 Uhr legen Lynes & Henry House auf.\nBring gern deine Leute mit: " + SEITE + "\n\n" +
      "Bis dahin!\nLynes & Henry\n\n" +
      "Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.";
    // Dunkelmodus-Schutz für Gmail: Farbflächen als Verlauf (werden nicht umgefärbt), weiße Schrift
    // in zwei Hüllen mit Mischmodus (bleibt weiß). Die Regeln "u + .body" greifen nur in Gmail.
    const fl = (f) => "background-color:" + f + ";background-image:linear-gradient(" + f + "," + f + ");";
    const w = (innen) => '<div class="gs"><div class="gd">' + innen + "</div></div>";
    const zeile = (l, wert) => '<tr><td style="padding:11px 0;border-top:1px solid #C4525C;color:#FFFFFF;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;width:86px;vertical-align:top;line-height:24px">' + l +
      '</td><td style="padding:11px 0;border-top:1px solid #C4525C;color:#FFFFFF;font-size:16px;line-height:24px">' + wert + "</td></tr>";
    const kachel = (f) => '<td style="padding:0 4px"><div style="' + fl(f) + 'width:46px;height:46px;border-radius:13px;font-size:1px;line-height:1px">&nbsp;</div></td>';
    const karte = "https://www.google.com/maps/search/?api=1&query=Amici+e+Vino+Mittelstra%C3%9Fe+11+58095+Hagen";
    const html =
      '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' +
      "<style>u + .body .gs{background:#000;mix-blend-mode:screen;}u + .body .gd{background:#000;mix-blend-mode:difference;}a{color:#FFFFFF;}</style></head>" +
      '<body class="body" style="margin:0;padding:0">' +
      '<div style="padding:16px 8px;font-family:-apple-system,Helvetica,Arial,sans-serif">' +
      '<div style="max-width:520px;margin:0 auto;' + fl("#7A0812") + 'border-radius:32px;overflow:hidden;color:#FFFFFF">' +
      '<img src="' + SEITE + 'img/mail-kopf.jpg" width="520" alt="Nachglühen · Zweiter Weihnachtstag · House &amp; Wein" style="display:block;width:100%;max-width:520px;height:auto;border:0">' +
      '<div style="padding:6px 16px 28px">' +
      '<div style="' + fl("#A31723") + 'border-radius:26px;padding:24px 20px">' + w(
        '<div style="font-size:16px;line-height:1.5;color:#FFFFFF">' +
        '<p style="margin:0 0 6px;color:#FFFFFF">Hi ' + vorname + ",</p>" +
        '<p style="margin:0 0 20px;color:#FFFFFF"><b style="font-size:20px">' + wer + "</b><br>Schön, dass du dabei bist!</p>" +
        '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border-bottom:1px solid #C4525C">' +
        zeile("Wann", "<b>26.12. · ab 18 Uhr · Open End</b>") +
        zeile("Wo", 'Amici e Vino<br><a href="' + karte + '" style="color:#FFFFFF;text-decoration:underline">Mittelstr. 11, 58095 Hagen</a>') +
        zeile("Ablauf", "Einlass ab 18 Uhr, Wein den ganzen Abend.<br>Ab ca. 20 Uhr legen Lynes &amp; Henry House auf.") +
        zeile("Eintritt", "frei") + "</table>" +
        '<p style="margin:24px 0 4px;text-align:center"><a href="' + SEITE + '" style="display:inline-block;border:2px solid #FFFFFF;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:13px 30px;border-radius:999px">Freunde einladen</a></p>' +
        "</div>") + "</div>" +
      w('<p style="margin:0;padding:22px 8px 0;font-size:16px;line-height:1.5;color:#FFFFFF">Bis dahin!<br><b>Lynes &amp; Henry</b></p>' +
        '<p style="margin:0;padding:14px 8px 0;font-size:13px;line-height:1.5;color:#FFFFFF">Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.</p>') +
      "</div></div></div></body></html>";
    const reihe = (l, wert) => '<tr><td style="padding:10px 0;border-top:1px solid #EADFD2;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#B20D1C;width:84px;vertical-align:top;line-height:24px"><b>' + l +
      '</b></td><td style="padding:10px 0;border-top:1px solid #EADFD2;font-size:16px;line-height:24px;color:#1A1A1A">' + wert + "</td></tr>";
    const schlicht =
      '<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-radius:24px;overflow:hidden;border:1px solid #EADFD2">' +
      '<tr><td bgcolor="#B20D1C" style="background-color:#B20D1C;padding:28px 26px 26px;border-radius:24px 24px 0 0">' +
      '<p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#E9B949"><b>Zweiter Weihnachtstag · House &amp; Wein</b></p>' +
      '<p style="margin:0;font-size:40px;line-height:1.05;letter-spacing:-1px;color:#FFFFFF"><b>Nachglühen</b></p></td></tr>' +
      '<tr><td bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:26px 26px 28px;font-size:16px;line-height:1.5;color:#1A1A1A">' +
      '<p style="margin:0 0 6px">Hi ' + vorname + ",</p>" +
      '<p style="margin:0 0 20px"><b style="font-size:20px">' + wer + "</b><br>Schön, dass du dabei bist!</p>" +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #EADFD2">' +
      reihe("Wann", "<b>26.12. · ab 18 Uhr · Open End</b>") +
      reihe("Wo", "Amici e Vino<br>Mittelstr. 11, 58095 Hagen") +
      reihe("Ablauf", "Einlass ab 18 Uhr, Wein den ganzen Abend.<br>Ab ca. 20 Uhr legen Lynes &amp; Henry House auf.") +
      reihe("Eintritt", "frei") + "</table>" +
      '<p style="margin:26px 0 6px;text-align:center"><a href="' + SEITE + '" style="display:inline-block;background-color:#0E4B30;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:14px 30px;border-radius:999px">Freunde einladen</a></p>' +
      '<p style="margin:22px 0 0">Bis dahin!<br><b>Lynes &amp; Henry</b></p>' +
      '<p style="margin:14px 0 0;font-size:13px;color:#666666">Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.</p>' +
      "</td></tr></table></div>";
    MailApp.sendEmail({ to: email, subject: "Du glühst mit! Nachglühen am 26.12.", body: text, htmlBody: MAIL_SCHLICHT ? schlicht : html, name: "Lynes & Henry" });
    let rest = "";
    try { rest = ", heute noch " + MailApp.getRemainingDailyQuota() + " Mails frei"; } catch (e2) {}
    return "gesendet " + Utilities.formatDate(new Date(), "Europe/Berlin", "dd.MM. HH:mm") + " (Code " + VERSION + rest + ")";
  } catch (err) {
    console.error("Bestätigungs-Mail fehlgeschlagen: " + err);
    return "FEHLER: " + err;
  }
}

// EINMAL VON HAND AUSFÜHREN: oben "testMail" auswählen und auf "Ausführen" klicken.
// Google fragt dabei nach der Erlaubnis zum Mailversand. Danach kommt eine Test-Mail an deine eigene Adresse.
function testMail() {
  const ich = Session.getActiveUser().getEmail();
  MailApp.sendEmail({ to: ich, subject: "Test: Nachglühen-Bestätigung funktioniert", body: "Der Mailversand ist freigeschaltet. Verbleibende Mails heute: " + MailApp.getRemainingDailyQuota() });
  bestaetigung_("Test Person", ich, 2);
}
