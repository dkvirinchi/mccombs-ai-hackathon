# Application backend (Google Apps Script)

A tiny web app that takes the form's JSON, validates it, writes one row per applicant to a Google Sheet, and sends a confirmation email. Source is versioned here and pushed with [clasp](https://github.com/google/clasp).

## One-time setup (organizer account)

1. **Create two Google Sheets** in the Tech Club shared drive: `AI Hackathon Applications` (production) and `AI Hackathon Applications (TEST)`. Share them with named organizers only. Copy each spreadsheet ID from its URL (`/spreadsheets/d/<ID>/edit`).
2. **Create the Apps Script project.** Go to script.google.com, New project, name it `mccombs-ai-hackathon-backend`. Copy the Script ID from Project Settings.
3. **Push the code from this folder.**
   ```bash
   npm install -g @google/clasp
   clasp login                       # with the organizer Google account
   cd apps-script
   cp .clasp.json.example .clasp.json   # paste the Script ID; this file is gitignored
   clasp push
   ```
4. **Set Script Properties** (Project Settings > Script Properties):

   | Key | Value |
   | --- | --- |
   | `PROD_SHEET_ID` | production spreadsheet ID |
   | `TEST_SHEET_ID` | test spreadsheet ID |
   | `RESUME_FOLDER_ID` | Drive folder ID for resumes (from the folder URL), shared with organizers only |
   | `APPLICATIONS_OPEN` | `2026-12-02T09:00:00-06:00` (same as `dates.applicationsOpen` in `site.json`) |
   | `APPLICATIONS_CLOSE` | `2027-01-22T23:59:00-06:00` (same as `dates.applicationsClose` in `site.json`) |
   | `SEND_EMAIL` | `true` to email each applicant a confirmation automatically; `false` if organizers confirm by hand |
   | `NOTIFY_EMAILS` | Comma-separated organizer addresses that get a notice for every application. Leave empty to skip. |
   | `NOTIFY_TEST` | `true` to also send notices for test-link submissions. Turn it off after testing. |
   | `FROM_NAME` | `McCombs AI Hackathon` |
   | `REPLY_TO` | organizer inbox |
   | `DECISIONS_BY` | Human-readable date, `Feb 1, 2027` |

   The open and close dates must match `website/content/site.json`. The site hides the form outside the window; the script rejects any **production** submission that still arrives. Test-link submissions (`env: "preview"`) are accepted any time and go to the TEST sheet.
5. **Run `setup`** from the editor (pick `setup` in the function dropdown, Run). Approve the permissions. Both sheets get a frozen header row.
6. **Run `testSubmit`** to write one fake row to the TEST sheet and check the computed columns.
7. **Deploy:** Deploy > New deployment > Web app. Execute as **Me**, who has access **Anyone**. Copy the URL ending in `/exec`.
8. **Give the URL to the site:** in Vercel, set `NEXT_PUBLIC_APPS_SCRIPT_URL` to that URL for every environment, and `NEXT_PUBLIC_ENV=prod` on Production only. Preview deploys then write to the TEST sheet.

## Updating the script

Edit the files here, open a PR, merge, then from the organizer account:

```bash
cd apps-script && clasp push
```

Then Deploy > Manage deployments > edit the existing deployment > New version. The `/exec` URL does not change.

## How it works

- `Code.js` handles `doPost`: honeypot check, open window, `validate()`, LockService lock, `appendApplication()`, `sendConfirmation()`.
- `validate.js` mirrors the rules in `website/src/lib/schema.ts`. Change both together.
- `sheet.js` appends one row per submission and never changes an existing row. A second submission for the same EID becomes a new row with its own ID, and its Duplicate flag names the earlier row. Organizers choose which row to keep; the newest is the lowest one. Earlier resumes stay in Drive, linked from their own rows. `Team rows found` counts every row, so a repeat submission raises a team's count until the older row is deleted.
- `Team rows found` and `Priority tier` are formulas so they stay live and organizers can change the rule in the Sheet.
- Organizer notices: when `NOTIFY_EMAILS` is set, each saved application sends one email to those addresses with the applicant's name, email, program, team and reference. Replying goes to the applicant.
- Email quota: Google counts every recipient, so a notice to three organizers uses three. A consumer Gmail account sends about 100 emails a day, a Workspace account about 1,500. Deploy from a Workspace account if possible.

## Data handling

Sheets and the Drive folder are shared only with named organizers. EIDs and resumes are deleted 30 days after demo day. The script never returns applicant data to the site.

## Upgrading to the Nov 2026 form (v2 payload)

The questions and Sheet columns changed (see [docs/application-form.md](../docs/application-form.md)). Headers are only written to an empty sheet, so after merging:

1. `clasp push`, then Deploy > Manage deployments > edit > New version (the `/exec` URL stays the same).
2. Create a Drive folder for resumes, share it with organizers only, and set `RESUME_FOLDER_ID`. Until it is set, any submission that carries a resume fails with a server error (the applicant sees the retry screen), so do this before the form opens.
3. In both spreadsheets, delete or rename the old `Applications` tab (it has the old columns).
4. Run `setup` (approve the new Drive permission), then `testSubmit`, and check the TEST sheet.
