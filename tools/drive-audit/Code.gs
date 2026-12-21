/**
 * Drive Audit — web app for checking archive drives against the
 * Master Hard Drive Contents List.
 *
 * Sheet layout (every tab):
 *   Col A = drive name (first row of each drive's block)
 *   Col B = project name (one per row)
 *   Col E = AUDIT stamp (on the drive's row)
 */

var AUDIT_COL = 5;            // column E
var FLAG_COLOR = '#ffff00';   // yellow = listed but not found on drive

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Drive Audit | KWB Media')
    .setFaviconUrl('https://www.kwbmedia.com/images/favicon-32.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** All drives across all tabs: [{tab, drive, row, audit}] */
function getDrives() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = [];
  ss.getSheets().forEach(function (sh) {
    var last = sh.getLastRow();
    if (last < 1) return;
    var vals = sh.getRange(1, 1, last, AUDIT_COL).getDisplayValues();
    for (var i = 0; i < vals.length; i++) {
      var a = String(vals[i][0]).trim();
      if (a) out.push({ tab: sh.getName(), drive: a, row: i + 1, audit: vals[i][AUDIT_COL - 1] });
    }
  });
  return out;
}

/** Locate a drive block and return its project rows. */
function findBlock_(sh, driveName) {
  var last = sh.getLastRow();
  var vals = sh.getRange(1, 1, Math.max(last, 1), 2).getDisplayValues();
  var start = -1;
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === driveName) { start = i; break; }
  }
  if (start < 0) throw new Error('Drive "' + driveName + '" not found on tab ' + sh.getName());
  var end = vals.length - 1;
  for (var j = start + 1; j < vals.length; j++) {
    if (String(vals[j][0]).trim()) { end = j - 1; break; }
  }
  var projects = [];
  for (var k = start; k <= end; k++) {
    var b = String(vals[k][1]).trim();
    if (b) projects.push({ name: b, row: k + 1 });
  }
  var lastProjectRow = projects.length ? projects[projects.length - 1].row : start + 1;
  return { driveRow: start + 1, projects: projects, lastProjectRow: lastProjectRow };
}

function getProjects(tab, driveName) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
  return findBlock_(sh, driveName).projects;
}

/**
 * Apply an audit.
 * additions: project names to add to the block
 * missing:   project names (as listed in the sheet) to flag yellow
 */
function applyAudit(tab, driveName, additions, missing) {
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
    var block = findBlock_(sh, driveName);

    // Flag missing rows first (row numbers above the insertion point don't move)
    var flagged = 0;
    (missing || []).forEach(function (name) {
      var hit = block.projects.filter(function (p) { return p.name === name; })[0];
      if (hit) { sh.getRange(hit.row, 2).setBackground(FLAG_COLOR); flagged++; }
    });

    // Insert new projects right after the block's last project
    var adds = (additions || []).filter(function (s) { return String(s).trim(); });
    if (adds.length) {
      sh.insertRowsAfter(block.lastProjectRow, adds.length);
      var rng = sh.getRange(block.lastProjectRow + 1, 2, adds.length, 1);
      rng.setValues(adds.map(function (s) { return [s]; }));
      rng.setBackground(null);
    }

    // Audit stamp
    if (!String(sh.getRange(1, AUDIT_COL).getDisplayValue()).trim()) {
      sh.getRange(1, AUDIT_COL).setValue('AUDIT');
    }
    var who = Session.getActiveUser().getEmail() || 'unknown';
    var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MM/dd/yyyy');
    var stamp = 'Verified ' + when + ' - ' + who +
      (adds.length || flagged ? ' (+' + adds.length + ' added, ' + flagged + ' flagged)' : '');
    sh.getRange(block.driveRow, AUDIT_COL).setValue(stamp);

    return { added: adds.length, flagged: flagged, stamp: stamp };
  } finally {
    lock.releaseLock();
  }
}
