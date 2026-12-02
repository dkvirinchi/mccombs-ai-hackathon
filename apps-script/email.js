/** Confirmation email (F-12), sent from the account that deployed the script. */

function fill(template, vars) {
  return Object.keys(vars).reduce(function (s, k) {
    return s.split("{" + k + "}").join(vars[k]);
  }, template);
}

/**
 * Applicant confirmation. Production only: the form's env flag comes from the browser, so a
 * test-link submission must not be able to make this account send mail to an arbitrary address.
 */
function sendConfirmation(d, result, env) {
  if (env !== "prod") return false;
  if (prop("SEND_EMAIL", "false") !== "true") return false;
  var vars = {
    name: d.firstName,
    id: result.id,
    teamName: d.teamName,
    decisionsBy: prop("DECISIONS_BY", "the decision date"),
    teamLine: d.applyingAs === "team" ? fill(EMAIL.teamLine, { teamName: d.teamName }) : "",
  };
  var body = fill(EMAIL.body, vars);
  if (result.resubmission) body = body.replace("Your application is in.\n\n", "Your application is in.\n\n" + EMAIL.resubmitLine);

  try {
    MailApp.sendEmail({
      to: d.email,
      subject: EMAIL.subject,
      body: body,
      name: prop("FROM_NAME", "McCombs AI Hackathon"),
      replyTo: prop("REPLY_TO", ""),
      noReply: false,
    });
    return true;
  } catch (err) {
    // Email failure must not fail the submission; the row is already saved.
    console.error("Confirmation email failed for " + result.id + ": " + err);
    return false;
  }
}

/**
 * Organizer notice: one email to the NOTIFY_EMAILS addresses for every saved application,
 * so organizers can follow up by hand. Skipped when NOTIFY_EMAILS is empty.
 * Test-link submissions are marked [TEST] and only send when NOTIFY_TEST is "true", so test
 * traffic cannot use up the daily email quota. Details stay in the Sheet; the email carries
 * only what is needed to recognize the applicant.
 */
function sendOrganizerNotice(d, result, env) {
  var to = prop("NOTIFY_EMAILS", "")
    .split(",")
    .map(function (e) { return e.trim(); })
    .filter(function (e) { return e.length > 0; })
    .join(",");
  if (!to) return false;
  if (env !== "prod" && prop("NOTIFY_TEST", "false") !== "true") return false;

  var tag = env === "prod" ? "" : "[TEST] ";
  var kind = result.resubmission ? "Repeat application (same EID)" : "New application";
  var lines = [
    kind + " for the McCombs AI Hackathon.",
    "",
    "Name: " + d.firstName + " " + d.lastName,
    "Email: " + d.email,
    "Program: " + LABELS.program[d.program],
    "Applying as: " + LABELS.applyingAs[d.applyingAs] + (d.teamName ? " (" + d.teamName + ")" : ""),
    "Reference: " + result.id,
    "Sheet row: " + result.row,
    "",
    "Full answers are in the " + (env === "prod" ? "production" : "TEST") + " Sheet.",
  ];

  try {
    MailApp.sendEmail({
      to: to,
      subject: tag + kind + ": " + d.firstName + " " + d.lastName,
      body: lines.join("\n"),
      name: prop("FROM_NAME", "McCombs AI Hackathon"),
      replyTo: d.email,
    });
    return true;
  } catch (err) {
    // A failed notice must not fail the submission; the row is already saved.
    console.error("Organizer notice failed for " + result.id + ": " + err);
    return false;
  }
}
