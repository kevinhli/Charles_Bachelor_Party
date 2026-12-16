# Charles Blyth’s Bachelor Party

A static trip planner for GitHub Pages. The home illustration, switchable sections, countdown and keyboard-accessible photo viewer follow the structure of Ava and Kevin’s wedding site. All fonts, images and code are local. No build is needed.

## Hosting and checks

Publish the root of `main` with GitHub Pages and leave Issues enabled. Serve the root over localhost for development. Run `npm test` with Node 22 or newer. The tests use simulated responses and never post to GitHub.

## How responses work

- The public page shows the plan, photos, lodging, calendar and calculator. The organizer keeps the full invite outside the repository. The URL fragment contains a random 256-bit AES-GCM key. The page removes the fragment from the address bar and keeps the key in session storage for that tab.
- The roster and each response use a fresh random 12-byte IV followed by ciphertext and its authentication tag, encoded with base64url. The same group key opens the roster and responses. Anyone who has the invite can see the group’s answers and act under any listed name. Use a trusted group chat to share it.
- Drafts, including the selected name and unsent text, and calculator settings stay in local storage on that browser. Avoid shared computers. Clear site data after use on a borrowed device.
- A guest opens a prefilled issue on GitHub and presses Create. The issue contains encrypted data. The GitHub username and time are public. No write token is embedded. Guests without GitHub can privately send their response link to the organizer, who reviews and submits it. That link also grants group access.
- Refresh loads open issues through the GitHub API. A newer RSVP replaces previous votes for that name. Each nonempty message stays in the thread. Closing an issue removes it from the planner on refresh, and may restore the previous RSVP. It does not erase the GitHub record. API failures are displayed. Avoid repeated refreshing because GitHub limits anonymous reads.

## Updating the trip

Change `config.start` and `config.confirmed` in `trip.js` once the group chooses a date. Use an ISO timestamp with the local UTC offset and a five-day window within July and August 2027. Keep the property IDs stable so earlier votes still match. Listing links and activity sources are in `trip.js`. Prices and availability require confirmation with hosts.

Keep the invite backed up privately. No copy of the key is in this repository. Losing the only copy prevents recovery of existing answers. Do not include private links in issues or commit messages.
