/**
 * Nachglühen – Anmeldungen ins Google Sheet
 * In das Sheet über Erweiterungen > Apps Script einfügen und als Web-App bereitstellen.
 */
const BLATT = "Anmeldungen";
const BESTAETIGUNG_SENDEN = true; // auf false setzen, wenn keine Bestätigungs-Mail rausgehen soll
const SEITE = "https://lynesaaronpieper.github.io/nachgluehen/";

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
  const name = String(p.name || "").trim().slice(0, 120);
  const email = String(p.email || "").trim().toLowerCase().slice(0, 200);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return antwort_({ ok: false, fehler: "ungueltig" });
  const personen = Math.min(Math.max(parseInt(p.personen, 10) || 1, 1), 6);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = blatt_();
    // Doppelte Anmeldung mit derselben E-Mail: Zeile aktualisieren statt neu anlegen
    const last = sh.getLastRow();
    if (last > 1) {
      const mails = sh.getRange(2, 3, last - 1, 1).getValues().map(r => String(r[0]).toLowerCase());
      const i = mails.indexOf(email);
      if (i >= 0) {
        sh.getRange(i + 2, 1, 1, 6).setValues([[new Date(), name, email, personen, p.kuenftig === "ja" ? "ja" : "nein", p.quelle || ""]]);
        return antwort_({ ok: true, doppelt: true });
      }
    }
    sh.appendRow([new Date(), name, email, personen, p.kuenftig === "ja" ? "ja" : "nein", String(p.quelle || "").slice(0, 40)]);
  } finally {
    lock.releaseLock();
  }
  bestaetigung_(name, email, personen);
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
  if (!BESTAETIGUNG_SENDEN) return;
  try {
    const vorname = String(name).split(" ")[0].replace(/[<>&"]/g, "");
    const wer = personen > 1 ? "Ihr seid mit " + personen + " Personen angemeldet." : "Du bist angemeldet.";
    const text = "Hi " + vorname + ",\n\n" + wer + " Schön, dass du dabei bist!\n\n" +
      "NACHGLÜHEN · House & Wein\n26.12. · ab 18 Uhr · Open End\nAmici e Vino, Mittelstr. 11, 58095 Hagen\nEintritt frei\n\n" +
      "Ab 18 Uhr gibt es Wein, ab ca. 20 Uhr legen wir House auf.\nBring gern deine Leute mit: " + SEITE + "\n\n" +
      "Bis dahin!\nLynes & Henry\n\n" +
      "Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.";
    // Dunkelmodus-Schutz für Gmail: Farbflächen als Verlauf (werden nicht umgefärbt), weiße Schrift
    // in zwei Hüllen mit Mischmodus (bleibt weiß). Die Regeln "u + .body" greifen nur in Gmail.
    const fl = (f) => "background-color:" + f + ";background-image:linear-gradient(" + f + "," + f + ");";
    const w = (innen) => '<div class="gs"><div class="gd">' + innen + "</div></div>";
    const zeile = (l, wert) => '<tr><td style="padding:11px 0;border-top:1px solid #D4606A;color:#FFFFFF;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;width:86px;vertical-align:top;line-height:24px">' + l +
      '</td><td style="padding:11px 0;border-top:1px solid #D4606A;color:#FFFFFF;font-size:16px;line-height:24px">' + wert + "</td></tr>";
    const kachel = (f) => '<td style="padding:0 4px"><div style="' + fl(f) + 'width:46px;height:46px;border-radius:13px;font-size:1px;line-height:1px">&nbsp;</div></td>';
    const karte = "https://www.google.com/maps/search/?api=1&query=Amici+e+Vino+Mittelstra%C3%9Fe+11+58095+Hagen";
    const html =
      '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' +
      "<style>u + .body .gs{background:#000;mix-blend-mode:screen;}u + .body .gd{background:#000;mix-blend-mode:difference;}a{color:#FFFFFF;}</style></head>" +
      '<body class="body" style="margin:0;padding:0;' + fl("#B20D1C") + '">' +
      '<div style="' + fl("#B20D1C") + 'padding:32px 14px;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#FFFFFF">' +
      '<div style="max-width:480px;margin:0 auto">' +
      '<div style="text-align:center">' +
      '<div style="display:inline-block;' + fl("#C63540") + 'border-radius:999px;padding:8px 16px">' + w('<div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#FFFFFF">Zweiter Weihnachtstag · House &amp; Wein</div>') + "</div>" +
      w('<div style="font-size:42px;line-height:1.05;font-weight:900;letter-spacing:1px;color:#FFFFFF;padding:16px 0 18px">NACHGLÜHEN</div>') +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 24px"><tr>' +
      kachel("#1A1A1A") + kachel("#0E4B30") + kachel("#E9B949") + kachel("#1A1A1A") + kachel("#0E4B30") +
      "</tr></table></div>" +
      '<div style="' + fl("#C02531") + 'border-radius:28px;padding:26px 22px">' + w(
        '<div style="font-size:16px;line-height:1.5;color:#FFFFFF">' +
        '<p style="margin:0 0 6px;color:#FFFFFF">Hi ' + vorname + ",</p>" +
        '<p style="margin:0 0 20px;color:#FFFFFF"><b style="font-size:20px">' + wer + "</b><br>Schön, dass du dabei bist!</p>" +
        '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border-bottom:1px solid #D4606A">' +
        zeile("Wann", "<b>26.12. · ab 18 Uhr · Open End</b>") +
        zeile("Wo", 'Amici e Vino<br><a href="' + karte + '" style="color:#FFFFFF;text-decoration:underline">Mittelstr. 11, 58095 Hagen</a>') +
        zeile("Ablauf", "ab 18 Uhr Wein, ab ca. 20 Uhr House") +
        zeile("Eintritt", "frei") + "</table>" +
        '<p style="margin:24px 0 4px;text-align:center"><a href="' + SEITE + '" style="display:inline-block;border:2px solid #FFFFFF;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:13px 30px;border-radius:999px">Freunde einladen</a></p>' +
        "</div>") + "</div>" +
      w('<p style="margin:0;padding:22px 8px 0;font-size:16px;line-height:1.5;color:#FFFFFF">Bis dahin!<br><b>Lynes &amp; Henry</b></p>' +
        '<p style="margin:0;padding:14px 8px 0;font-size:13px;line-height:1.5;color:#FFFFFF">Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.</p>') +
      "</div></div></body></html>";
    MailApp.sendEmail({ to: email, subject: "Du glühst mit! Nachglühen am 26.12.", body: text, htmlBody: html, name: "Nachglühen · Lynes & Henry" });
  } catch (err) {
    console.error("Bestätigungs-Mail fehlgeschlagen: " + err);
  }
}

// EINMAL VON HAND AUSFÜHREN: oben "testMail" auswählen und auf "Ausführen" klicken.
// Google fragt dabei nach der Erlaubnis zum Mailversand. Danach kommt eine Test-Mail an deine eigene Adresse.
function testMail() {
  const ich = Session.getActiveUser().getEmail();
  MailApp.sendEmail({ to: ich, subject: "Test: Nachglühen-Bestätigung funktioniert", body: "Der Mailversand ist freigeschaltet. Verbleibende Mails heute: " + MailApp.getRemainingDailyQuota() });
  bestaetigung_("Test Person", ich, 2);
}
