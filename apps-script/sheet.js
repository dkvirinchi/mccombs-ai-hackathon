/**
 * Sheet access: open the right spreadsheet, create headers, append one row per submission,
 * and keep the computed columns as live formulas so organizers can tweak them.
 */

function openSheet(env) {
  var id = env === "prod" ? prop("PROD_SHEET_ID", "") : prop("TEST_SHEET_ID", "");
  if (!id) throw new Error("Script property " + (env === "prod" ? "PROD_SHEET_ID" : "TEST_SHEET_ID") + " is not set.");
  var ss = SpreadsheetApp.openById(id);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) writeHeaders(sheet);
  return sheet;
}

function writeHeaders(sheet) {
  sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, COLUMNS.length).setBackground("#D6D2C4");
  sheet.setColumnWidth(col("Teammate emails"), 260);
  sheet.setColumnWidth(col("Resume link"), 260);
}

/** Live formulas for the computed columns on a given row. */
function computedFormulas(row) {
  var team = colLetter("Team name");
  var cap = colLetter("Captain");
  var prog = colLetter("Program");
  var boot = colLetter("Boot camp");
  var as = colLetter("Applying as");
  var L = LABELS;
  var sameTeam = "--(LOWER(TRIM($" + team + "$2:$" + team + "))=LOWER(TRIM(" + team + row + ")))";

  var teamRows = "=IF(" + team + row + '="","",SUMPRODUCT(' + sameTeam + "))";
  var captains = "=IF(" + team + row + '="","",SUMPRODUCT(' + sameTeam + ",--($" + cap + "$2:$" + cap + '="' + L.captain.yes + '")))';

  // Priority rules from the PRD. Organizers can edit this formula in the Sheet.
  var tier =
    "=IFS(" +
    boot + row + '="' + L.availability.no + '","0 Excluded (boot camp No)",' +
    "AND(" + prog + row + '="' + L.program.fulltime_mba + '",' + as + row + '="' + L.applyingAs.team + '",' + boot + row + '="' + L.availability.yes + '"),"1 Full-time team, Yes",' +
    "AND(" + as + row + '="' + L.applyingAs.team + '",' + boot + row + '="' + L.availability.yes + '"),"2 Other team, Yes",' +
    "AND(" + as + row + '="' + L.applyingAs.solo + '",' + boot + row + '="' + L.availability.yes + '"),"3 Solo, Yes",' +
    boot + row + '="' + L.availability.maybe + '","4 Not sure",' +
    'TRUE,"")';

  return { teamRows: teamRows, captains: captains, tier: tier };
}

/**
 * Applicant text goes into the Sheet as plain text, never as a formula. Sheets treats a cell
 * that starts with = + - or @ as a formula, so those get a leading apostrophe, which Sheets
 * hides and which forces text.
 */
function safeCell(v) {
  var s = String(v === null || v === undefined ? "" : v);
  return /^[=+\-@\t\r\n]/.test(s) ? "'" + s : s;
}

function findRowByEid(sheet, eid) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var values = sheet.getRange(2, col("EID"), last - 1, 1).getValues();
  // Search from the bottom: with several submissions for one EID, the newest is the last one.
  for (var i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]).trim().toLowerCase() === eid) return i + 2;
  }
  return 0;
}

function newSubmissionId() {
  return "HK-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
}

function formatStamp(date) {
  return Utilities.formatDate(date, "America/Chicago", "yyyy-MM-dd HH:mm");
}

/**
 * Save an uploaded resume to the RESUME_FOLDER_ID Drive folder and return its link.
 * Test-link submissions get a "[TEST]" prefix so they are easy to clean up.
 * The folder inherits its sharing, so keep it shared with organizers only.
 * Throws when the folder is not configured: the applicant then sees the retry screen
 * instead of a success message for a file that was never stored.
 */
function saveResume(d, env) {
  if (!d.resume) return "";
  var folderId = prop("RESUME_FOLDER_ID", "");
  if (!folderId) throw new Error("Script property RESUME_FOLDER_ID is not set.");
  var name = (env === "prod" ? "" : "[TEST] ") + d.lastName + ", " + d.firstName + " (" + d.eid + ").pdf";
  var blob = Utilities.newBlob(Utilities.base64Decode(d.resume.base64), "application/pdf", name);
  var file = DriveApp.getFolderById(folderId).createFile(blob);
  return file.getUrl();
}

/**
 * Move a resume file to the Drive trash, given its link. Only used to clean up a file whose
 * row could not be written. Best effort: a failure is logged, not raised.
 */
function trashResume(link) {
  var m = String(link || "").match(/\/d\/([A-Za-z0-9_-]+)/);
  if (!m) return;
  try {
    DriveApp.getFileById(m[1]).setTrashed(true);
  } catch (err) {
    console.warn("Could not trash resume " + link + ": " + err.message);
  }
}

/**
 * Append the application as a new row. Call inside a LockService lock.
 * Existing rows are never changed or removed, so a second submission for the same EID cannot
 * destroy the first one, whoever sent it. The new row gets its own Submission ID, and its
 * Duplicate flag points at the earlier row so organizers can pick the one to keep.
 * Earlier resumes stay in Drive, each linked from its own row.
 * @returns {{id: string, row: number, resubmission: boolean}}
 */
function appendApplication(sheet, d, now) {
  var existingRow = findRowByEid(sheet, d.eid);
  var resubmission = existingRow > 0;
  var row = sheet.getLastRow() + 1;

  var id = newSubmissionId();
  var timestamp = now;
  var duplicateFlag = "";
  var resumeLink = d.resumeLink;
  var resumeShare = d.resumeShare;
  if (resubmission) {
    var earlierId = String(sheet.getRange(existingRow, col("Submission ID")).getValue());
    duplicateFlag = "Same EID as row " + existingRow + (earlierId ? " (" + earlierId + ")" : "") + ". This row is newer.";
  }

  var f = computedFormulas(row);
  var areas = d.useCases.map(function (a) { return LABELS.businessAreas[a]; });
  var values = [
    timestamp,
    id,
    safeCell(d.firstName),
    safeCell(d.lastName),
    safeCell(d.eid),
    safeCell(d.email),
    LABELS.program[d.program],
    LABELS.applyingAs[d.applyingAs],
    safeCell(d.teamName),
    safeCell(d.teammateEmails.join(", ")),
    d.captain ? LABELS.captain[d.captain] : "",
    d.captainCommit ? "Yes" : "",
    LABELS.availability[d.bootCamp],
    LABELS.availability[d.buildWindow],
    LABELS.availability[d.finalPresentation],
    areas[0] || "",
    areas[1] || "",
    areas[2] || "",
    areas.slice(3).join(", "),
    LABELS.aiSubscription[d.aiSubscription],
    LABELS.buildExperience[d.buildExperience],
    Number(d.aiComfort),
    resumeLink,
    resumeLink ? (resumeShare ? "Yes" : "No") : "",
    f.teamRows,
    f.captains,
    f.tier,
    duplicateFlag,
  ];

  // Decision and Team assignment are organizer-owned; this only ever writes a new row.
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
  sheet.getRange(row, col("Timestamp")).setNumberFormat("yyyy-mm-dd hh:mm");
  return { id: id, row: row, resubmission: resubmission };
}
