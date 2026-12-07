/* Second Spring sounds: lets the sound tool (tools/make_sounds.py) write the editor's changes back into this sheet.

   Set up once:
   1. In the sheet: Extensions > Apps Script. Delete what is there, paste all of this, save.
   2. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy, and allow it.
   3. Copy the web app address it shows (https://script.google.com/macros/s/.../exec) into the editor's Sound tab.

   Only a caller with the token below can change anything. The token was made on your computer by the sound tool
   and lives there in audio/takes/writeback.json; it is never committed. */
const TOKEN = 'PUT-TOKEN-HERE';

function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'not JSON' }); }
  if (b.token !== TOKEN) return out({ ok: false, error: 'wrong token (copy the script again from the Sound tab)' });
  if (b.ping) return out({ ok: true, pong: true });
  const sh = SpreadsheetApp.getActive().getSheetByName(b.tab);
  if (!sh) return out({ ok: false, error: 'no tab called ' + b.tab });
  const data = sh.getDataRange().getValues(), head = data[0].map(h => String(h).trim().toLowerCase()), key = String(b.key).trim();
  let r = -1; for (let i = 1; i < data.length; i++) if (String(data[i][0]).trim() === key) { r = i; break; }
  if (b.delete) { if (r > 0) sh.deleteRow(r + 1); return out({ ok: true, deleted: r > 0 }); }
  if (r < 0) { r = Math.max(1, sh.getLastRow()); sh.getRange(r + 1, 1).setValue(key); }
  for (const k in (b.row || {})) { const c = head.indexOf(String(k).trim().toLowerCase()); if (c >= 0) sh.getRange(r + 1, c + 1).setValue(b.row[k]); }
  return out({ ok: true, row: r + 1 });
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
