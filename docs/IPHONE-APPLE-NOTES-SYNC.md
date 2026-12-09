# iPhone Apple Notes → Airport Briefing sync

This repository-side workflow receives a note snapshot from an iPhone Shortcut and saves it under `pending-airport-note-updates/` for review. It deliberately does **not** edit `data.js`, `domestic-tables.js`, airport PDFs, escape routes, SIDs, frequencies, runway data, or other live briefing content.

## Important behavior and safety

- A missing/deleted/empty note never deletes airport data.
- Every successful submission creates a new timestamped snapshot; older snapshots remain available.
- Changes are not published to the live briefing automatically. Review the snapshot, compare it with current approved material, then make the intended edits in a separate reviewed commit.
- Do not treat a shared Apple Note as an authoritative operational source unless its contents have been checked against current approved company documentation.
- This is scheduled polling from the iPhone, not an instant Apple Notes webhook. iOS may delay automations; the iPhone must be able to run Shortcuts and have network access.

## 1. Add the workflow to GitHub

Copy `.github/workflows/import-apple-notes-update.yml` from this project into the same path in your GitHub repository's default branch. Keep the existing weather workflow unchanged. Commit the new workflow.

## 2. Create a GitHub token

Create a fine-grained personal access token restricted to this repository with **Contents: Read and write** permission. Use it only in your private iPhone Shortcut. Never paste it into this repository, website JavaScript, a public note, or a shared Shortcut. If exposed, revoke it immediately.

## 3. Create the iPhone Shortcut

In Shortcuts, create a shortcut named **Sync Airport Notes Now**:

1. Add **Find Notes**. Filter by the exact title of the shared airport note. Limit to 1 result. If your iOS version offers a folder/account filter, select the folder/account where the shared note appears.
2. Add **Get Details of Notes** and choose **Body**. Use the found note as input.
3. Add **Get Contents of URL**.
   - URL: `https://api.github.com/repos/selahadinosman45-svg/airport/dispatches`
   - Method: `POST`
   - Headers:
     - `Accept` = `application/vnd.github+json`
     - `X-GitHub-Api-Version` = `2022-11-28`
     - `Authorization` = `Bearer YOUR_FINE_GRAINED_TOKEN`
     - `Content-Type` = `application/json`
   - Request Body: JSON
     - `event_type` = `apple_notes_sync`
     - `client_payload` = Dictionary containing:
       - `note_title` = the note title (text)
       - `note_text` = the Body output from Get Details of Notes
       - `sent_at` = Current Date formatted as ISO 8601
4. Add a final **Show Notification** action: `Airport note snapshot sent to GitHub for review.`

If the shared note is not returned by Find Notes, open it in Apple Notes first and confirm it is available in your Notes list. Do not create a shortcut that searches the public iCloud URL by scraping its webpage; that is not a supported stable interface.

## 4. Add the two scheduled automations

In Shortcuts → Automation → New Personal Automation → Time of Day:

- Set 06:00, Repeat Daily, Run Immediately (or disable Ask Before Running on older iOS).
- Select **Sync Airport Notes Now** as the action.
- Create a second Time of Day automation for 18:00 with the same shortcut.

Keep the shortcut itself for manual use whenever you want an immediate sync.

## 5. Verify

After a manual run, open GitHub → Actions → **Import Apple Notes airport updates**. A successful run creates a new Markdown snapshot in `pending-airport-note-updates/`. The workflow_dispatch button alone does not import a note; it is only available for workflow administration.

## Troubleshooting

- HTTP 404: check repository owner/name and that the token has access to this private repository.
- HTTP 401/403: recreate the fine-grained token with repository Contents read/write access and update the Shortcut header.
- Empty snapshot: confirm Find Notes selected the shared note and Get Details of Notes returned its Body.
- Automation ran late: iOS scheduling is best-effort; check Shortcuts notifications and ensure the phone has network access.
