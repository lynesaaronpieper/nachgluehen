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
    const html =
      '<div style="background:#B20D1C;padding:28px 16px;font-family:Helvetica,Arial,sans-serif">' +
      '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden">' +
      '<div style="background:#0E4B30;color:#ffffff;padding:28px 24px;text-align:center">' +
      '<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#E9B949">Zweiter Weihnachtstag · House &amp; Wein</div>' +
      '<div style="font-size:36px;font-weight:800;letter-spacing:1px;margin-top:8px">NACHGLÜHEN</div></div>' +
      '<div style="padding:24px;color:#1A1A1A;font-size:16px;line-height:1.5">' +
      '<p style="margin:0 0 14px">Hi ' + vorname + ',</p>' +
      '<p style="margin:0 0 18px"><b>' + wer + '</b> Schön, dass du dabei bist!</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:15px">' +
      '<tr><td style="padding:8px 0;border-top:1px solid #eee;color:#777;width:90px">Wann</td><td style="padding:8px 0;border-top:1px solid #eee"><b>26.12. · ab 18 Uhr · Open End</b></td></tr>' +
      '<tr><td style="padding:8px 0;border-top:1px solid #eee;color:#777">Wo</td><td style="padding:8px 0;border-top:1px solid #eee">Amici e Vino, Mittelstr. 11, 58095 Hagen</td></tr>' +
      '<tr><td style="padding:8px 0;border-top:1px solid #eee;color:#777">Ablauf</td><td style="padding:8px 0;border-top:1px solid #eee">ab 18 Uhr Wein, ab ca. 20 Uhr House</td></tr>' +
      '<tr><td style="padding:8px 0;border-top:1px solid #eee;border-bottom:1px solid #eee;color:#777">Eintritt</td><td style="padding:8px 0;border-top:1px solid #eee;border-bottom:1px solid #eee">frei</td></tr></table>' +
      '<p style="margin:20px 0 0;text-align:center"><a href="' + SEITE + '" style="display:inline-block;background:#B20D1C;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:999px">Freunde einladen</a></p>' +
      '<p style="margin:20px 0 0">Bis dahin!<br>Lynes &amp; Henry</p>' +
      '<p style="margin:18px 0 0;font-size:13px;color:#777">Du kannst doch nicht? Antworte einfach auf diese Mail, dann streichen wir dich.</p>' +
      '</div></div></div>';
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
