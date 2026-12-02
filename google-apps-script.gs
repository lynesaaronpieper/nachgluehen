/**
 * Nachglühen – Anmeldungen ins Google Sheet
 * In das Sheet über Erweiterungen > Apps Script einfügen und als Web-App bereitstellen.
 */
const BLATT = "Anmeldungen";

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
