# AGENTS.md

Chrome extension (Manifest V3) for bookmarks, plain-text notes and per-device tabs, synced to Google Drive.
Plain JavaScript ES modules. No build step, no dependencies, no framework.

## Layout
| File | Role |
|---|---|
| `core.js` | Storage, records, merge, restore, import/export formats, local backup |
| `remote.js` | Google token, Drive API, `sync()`, backup listing |
| `tabs-core.js` | Tab capture and snapshot history |
| `bg.js` | Service worker: alarms and tab/storage listeners |
| `ui.js` | DOM helpers, theme, sign-in gate (`start()`) |
| `popup`, `manager`, `notes`, `tabs`, `options` | One `.html` + `.js` pair per screen |
| `style.css` | Shared styles and light/dark colour variables |

## Run and check
- Load: `chrome://extensions` > Developer mode > Load unpacked. Reload after edits.
- Syntax: `for f in *.js; do node --check --input-type=module < $f; done`
- There is no test suite in the repo. Test by hand with throwaway data.
- Setup of the OAuth client is in `README.md`.

## Data
- `chrome.storage.local`: `items` (bookmarks and notes by id), `cfg`, `tabs`, `remoteTabs`.
- Bookmark: `id,url,title,folder,tags,note,createdAt,updatedAt,deviceId,deleted`.
- Note: same metadata with `type:'note',title,text`. Bookmarks have no `type`.
- Folders are path strings such as `Work/Research`.
- Drive app data folder: `device-<id>.jsonl.gz`, `tabs-<id>.json.gz`, `backup-<date>-<id>.jsonl.gz`.

## Rules to keep
- A device writes and deletes only files ending in its own id.
- Merge is newest `updatedAt` wins, `deviceId` breaks ties. Deletes are tombstones; never drop them.
- Change `items` only through `save`, `addNew`, `remove`, `merge` or `restore` (they take the lock).
- The service worker can stop at any time: use alarms and storage, not timers or globals. No DOM APIs in modules it imports.
- Never put user data into `innerHTML`; use `el()` / `textContent`. Link only safe URL schemes.
- No inline scripts (extension CSP).
- Keep the OAuth scope at `drive.appdata` unless the owner asks otherwise.
- Do not change `key` in `manifest.json`: it fixes the extension ID. Never commit client secrets or private keys.
- Keep existing stored data readable, or add a migration.
- Test both light and dark themes after UI changes.

## Known limits
- Concurrent edits to one record keep only the newer one, and rely on device clocks.
- Local data and Drive backups are not encrypted by the extension.
- Tab history is snapshots (30 per device), not a full log. Incognito is excluded.
- No trash view.
