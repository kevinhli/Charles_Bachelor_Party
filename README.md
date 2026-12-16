# Charles Blyth’s Bachelor Party

A static trip planner for GitHub Pages. The home illustration, switchable sections, countdown and keyboard-accessible photo viewer follow the structure of Ava and Kevin’s wedding site. All fonts, images and code are local. No build is needed.

## Hosting and checks

Publish the root of `main` with GitHub Pages and leave Issues enabled. Serve the root over localhost for development. Run `npm test` with Node 22 or newer. The tests use simulated responses and never post to GitHub.

## How responses work

- The public page shows the wedding party’s first names and roles, photos, lodging, calendars and calculator. It accepts drafts for the wedding party. Only the group invite reveals the full roster, RSVPs, dates and messages. In The crew, each person who has replied appears first with their latest status and available dates. Additional invitees move into this list when they respond.
- Keep the invite outside the repository. Its URL fragment supplies the group key. The page strips the fragment and remembers the key for the tab. “Remember invite on this device” also saves it in that browser across sessions. Use this only on a personal device.
- The roster and each response use a fresh random 12-byte IV followed by ciphertext and its authentication tag, encoded with base64url. The same group key opens the roster and responses. Anyone who has the invite can see the group’s answers and act under any listed name. Use a trusted group chat to share it.
- Drafts, including the selected guest index and unsent text, and calculator settings stay in local storage on that browser. Avoid shared computers. Clear site data after use on a borrowed device.
- After reviewing a response, guests can share a single-reply link with Kevin through their phone’s share sheet or copy it. The link carries its own single-response key. Anyone holding the link can see that one reply. To publish it Kevin opens the reply, unlocks the group with his invite if necessary, selects Post with GitHub and presses Create. Old invite-and-delivery links still work.
- Invited guests can also post directly through a prefilled GitHub issue. The issue payload is encrypted. The GitHub username and time are public. The site never stores GitHub write credentials. A copied link is not a posted response.
- Refresh loads open issues through the GitHub API. A newer RSVP replaces the previous status, availability and budget feedback for that name. Each nonempty message stays in the thread. Closing an issue removes it from the planner on refresh, and may restore the previous RSVP. It does not erase the GitHub record. API failures are displayed. Avoid repeated refreshing because GitHub limits anonymous reads.

## Destinations

Charlie and Kevin choose the destination. The six listings link directly to Airbnb or Vrbo and include activities and house rules. Guest count is linked to the budget calculator. Homes too small for the group are marked in gray. Older RSVPs still work, with destination preferences and separate property calendar reports ignored.

## Updating the trip

Change `config.start` and `config.confirmed` in `trip.js` once the group chooses a date. Use an ISO timestamp with the local UTC offset and a five-day window within July and August 2027. The property IDs match the images in assets/stays. Listing links and activity sources are in `trip.js`. Prices and availability require confirmation with hosts.

Keep the invite backed up privately. No copy of the key is in this repository. Losing the only copy prevents recovery of existing answers. Do not include private links in issues or commit messages.
