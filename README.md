# Bookmark Keeper

## Install
1. Unzip. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick this folder.
2. Copy the extension ID shown on the card. The ID is fixed by `key` in the manifest, so it is `lmonknhlnlffmccheapjiihojcfenjce` on every device. Use the same client ID on all of them.

## Google sign-in (required, once)
1. In Google Cloud Console create a project and enable **Google Drive API**.
2. Configure the OAuth consent screen (External, add yourself as a test user, scope `.../auth/drive.appdata`).
3. Create an OAuth client ID of type **Chrome Extension** using the extension ID.
4. Put it in `manifest.json` under `oauth2.client_id`, then reload the extension.

Sign-in uses `chrome.identity.getAuthToken`, so it needs Google Chrome.

## How data moves
- Each device writes `device-<id>.jsonl.gz` and merges the others. Newest edit wins.
- One `backup-<date>-<id>.jsonl.gz` per day; each device keeps 30.
- Local copy: `Downloads/bookmarks-backup/`.

- Tabs: each device writes `tabs-<id>.json.gz` with its open tabs and 30 earlier snapshots. Incognito tabs are never recorded.

## Limits
- A note edited on two devices at once keeps only the newer edit.
- Local data and backups are not encrypted. Only the S3 secret is.
- Deleted items have no trash view; recover them from a backup.
