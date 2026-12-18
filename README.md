# Charles Blyth’s Bachelor Party

A static trip planner for GitHub Pages. The home illustration, switchable sections, countdown and keyboard-accessible photo viewer follow the structure of Ava and Kevin’s wedding site. All fonts, images and code are local. No build is needed.

## Hosting and checks

Publish the root of `main` with GitHub Pages. Serve the root over localhost for development. Run `npm test` with Node 22 or newer. The tests simulate the receiver and never post to the live site.

## How responses work

- The regular page is public. Anyone can choose a listed name, submit or update an RSVP, see available dates and read or post messages. The planner uses first names and distinguishes the two Matts by last initial. It does not verify identity. Share personal or financial details privately.
- Choose a name, select attendance and available days, then choose **Review RSVP → Submit RSVP**. A local draft stays on that browser until submitted. A successful receipt or read-back must include the submission ID. Guests choose **Count me in** or **Can’t make it**. The Crew groups the latest responses under **Accepted** and **Declined** with a headcount for each. Earlier tentative replies appear under **Awaiting reply** until the guest chooses. Their dates and public budget details remain available when they edit. Guests who haven't responded remain under **Awaiting reply** or **Potential guests**. On Dates, the optional **Message for Charles and the Crew (put your worst)** appears publicly under the selected name on The Crew. A note submitted on its own leaves the RSVP unchanged. Earlier notes remain visible after edits.
- Other browsers check every minute, on return to the page, and on **Refresh**. New submissions return the updated board. Timestamps come from the server. Current and older submissions can be read from the public endpoint.
- Dates and Budget show the full $700–$1,637.50 range per person, including airfare. The low end splits $4,800 among 12 people and adds $300. The high end splits $7,500 among 8 and adds $700. The sliders only change the personal estimate and lodging capacity on that device.
- On Dates, guests can choose **Works for me** or **Too Expensive** and enter an optional total maximum in USD including flights. Neither choice is selected by default. Older neutral answers show only the maximum, if provided. The Crew shows the latest public response for each person. Clear the amount and update the RSVP to remove it. A decline clears both values. **Too Expensive** directs the guest to message Charles separately. The receiver keeps that choice private, omits the amount and removes any previous spending details from the public board. The RSVP, dates and any message remain public. Older answers collected for aggregate totals stay private until a guest shares a new answer. Current public responses are included in the encrypted daily snapshots.
- Keep the order of `lineup` in `trip.js` stable. Roster positions identify replies. When adding names also update the limit in `receiver/Code.gs`.

## Google Apps Script

The live receiver uses [Code.gs](receiver/Code.gs) with Script Properties and a write lock. Deploy as a web app that executes as the owner and allows **Anyone**. Keep `config.receiver` pointed to its `/exec` URL. For updates, use **Deploy → Manage deployments → Edit → New version**. The receiver validates allowed fields, rejects duplicate dates, limits messages to 400 characters and accepts up to 30 new submissions per minute across the site. To moderate a submission, remove its `reply:<id>` property in the project settings. Removing the latest RSVP can reveal an older response for that guest.

The [daily archive](.github/workflows/reply-archive.yml) encrypts changed snapshots of the public board and budget totals before saving `board.json` to the separate `replies` branch. Run it manually in Actions if needed. The public key is in `receiver/backup.mjs`. Keep the original organizer secret securely outside Git for recovery. The `openSnapshot` function accepts the parsed snapshot and that original secret. Legacy encrypted data and its recovery utilities remain available. No guest needs the secret to use the site.

## Destinations

Charlie and Kevin choose the destination. The six listings link directly to Airbnb or Vrbo and include activities and house rules. Guest count is linked to the budget calculator. Homes too small for the group are marked in gray. Older RSVPs still work, with destination preferences and separate property calendar reports ignored.

## Updating the trip

Change `config.start` and `config.confirmed` in `trip.js` once the group chooses a date. Use an ISO timestamp with the local UTC offset and a five-day window within July and August 2027. The property IDs match the images in assets/stays. Listing links and activity sources are in `trip.js`. Prices and availability require confirmation with hosts.
