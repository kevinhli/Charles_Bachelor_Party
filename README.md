# Charles Blyth’s Bachelor Party

A static trip planner for GitHub Pages. The home illustration, switchable sections, countdown and keyboard-accessible photo viewer follow the structure of Ava and Kevin’s wedding site. All fonts, images and code are local. No build is needed.

## Hosting and checks

Publish the root of `main` with GitHub Pages and leave Issues enabled. Serve the root over localhost for development. Run `npm test` with Node 22 or newer. The tests use simulated responses and never post to GitHub.

## How responses work

- The public page shows the wedding party’s first names and roles, photos, lodging, calendars and calculator. It accepts drafts for the wedding party. Only the group invite reveals the full roster, RSVPs, dates and messages. In The crew, each person who has replied appears first with their latest status and available dates. Additional invitees move into this list when they respond.
- Keep the invite outside the repository. Its URL fragment supplies the group key. The page strips the fragment and remembers the key for the tab. “Remember invite on this device” also saves it in that browser across sessions. Use this only on a personal device.
- The roster and each response use a fresh random 12-byte IV followed by ciphertext and its authentication tag, encoded with base64url. The same group key opens the roster and responses. Anyone who has the invite can see the group’s answers and act under any listed name. Use a trusted group chat to share it.
- Drafts, including the selected guest index and unsent text, and calculator settings stay in local storage on that browser. Avoid shared computers. Clear site data after use on a borrowed device.
- With the receiver configured, guests use the private link and select Review RSVP → Submit RSVP or Review message → Post message. A receipt or a read-back of the same submission ID is required before success is displayed. The submitting browser shows the update immediately. Other open tabs check every minute, on return to the page, and on Refresh.
- The group sees the most recent RSVP for each name and all messages. Date changes before submission stay in the browser. The private invite acts as a shared key, so it does not verify individual identities.
- While `config.receiver` is empty, invite holders can still post through GitHub Issues using a GitHub account. The GitHub username and timestamp are public. Existing encrypted issues and earlier reply links remain readable after activation.

## Connect Google Apps Script

1. Create a standalone project at [Google Apps Script](https://script.google.com/home). Replace the starter script with [Code.gs](receiver/Code.gs) and save. It needs no spreadsheet, Gmail access or GitHub credentials.
2. Choose **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy. The script checks an invite-derived proof on every write. No guest needs to sign into Google.
3. Copy the web app URL ending in `/exec` into `config.receiver` in `trip.js`. Publish the change to `main`. Never put the invite in the script, repository or deployment URL. When changing the script later, update the existing deployment to a new version.
4. Check that the private invite opens and that Review RSVP offers Submit RSVP. Use a separate invited browser to confirm a submitted reply appears on Refresh.

The receiver stores encrypted data in Script Properties, one record per submission ID. A public read returns only opaque packets, receipt times and random IDs. It cannot decrypt names, dates or message text. The invite is needed to read or post replies. The script includes a verifier specific to the existing invitation. Rotating the invite requires updating the verifier and migrating existing encrypted data.

The [reply archive workflow](.github/workflows/reply-archive.yml) backs up encrypted packets to `board.json` on a separate `replies` branch daily when the receiver is configured and data has changed. It can also run manually from Actions. Confirm the scheduled workflow is still enabled after prolonged repository inactivity. The public archive contains no key. Its history can retain old encrypted replies.

## Destinations

Charlie and Kevin choose the destination. The six listings link directly to Airbnb or Vrbo and include activities and house rules. Guest count is linked to the budget calculator. Homes too small for the group are marked in gray. Older RSVPs still work, with destination preferences and separate property calendar reports ignored.

## Updating the trip

Change `config.start` and `config.confirmed` in `trip.js` once the group chooses a date. Use an ISO timestamp with the local UTC offset and a five-day window within July and August 2027. The property IDs match the images in assets/stays. Listing links and activity sources are in `trip.js`. Prices and availability require confirmation with hosts.

Keep the invite backed up privately. No copy of the key is in this repository. Losing the only copy prevents recovery of existing answers. Do not include private links in issues or commit messages.
