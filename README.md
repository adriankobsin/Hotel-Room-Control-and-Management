# Hotel Room Control and Management

Guest room management system (GRMS) demonstration by **Wave-AVI** for Crockfords Tower, Resorts World Sentosa.

One self-contained web app with four views:

| View | URL hash | What it shows |
| --- | --- | --- |
| Guest suite panel | `#suite` | The in-suite touch panel: scenes, 9 lighting circuits, climate, curtains and shade, entertainment, services and emergency assistance, with a live suite plan |
| Reception platform | `#reception` | Tower and floor-ring status of all suites, suite details and actions, live room feedback, events, housekeeping, alerts and the notification bell |
| Side by side | `#split` | Guest panel and reception together, for live presentations |
| Admin | `#admin` | Hotel operations: live staff board, task board, staff and roles, roster and cover, and booking channel integrations |

The app represents a Crestron Hospitality installation. In this demo, suite 2808 is live-linked between the panel and reception. All other suites, staff names and the suite layout are sample data.

## Operations features

- **Live tasks:** guest requests and faults are assigned to the right person on shift, automatically or by hand. Each task moves from Assigned to Accepted, In progress and Completed. Completion clears the make up room or fault on that suite.
- **Reception staff activity:** live progress of every task (for example "Cleaning in progress" or "Engineer on site, fixing"), labels on the floor ring, and a pop-up when a job is completed.
- **Live staff board:** who is on shift, available, busy or on break, with current task, progress and jobs done today.
- **Crestron Cevo Mini remote:** on the guest panel page, a live simulation of the HR-CV-MINI handheld remote on the real product image. The glass display buttons change label by layout (Entertainment, Suite control, Bedside). The mode button switches the rocker and pad between TV volume, lights and curtains. Voice, home, menu, playback and a simulated TV screen are included, with a guided demo. Every press controls suite 2808 on the panel and reception.
- **Booking channels:** OPERA Cloud PMS, SiteMinder channel manager, Booking.com, Expedia Group, Agoda, Trip.com, Google Hotel Ads, Amadeus and Sabre GDS and the hotel's direct booking engine, with a live reservation feed. Same-day bookings assign a vacant suite as an arrival. Booking sites reach the GRMS through the channel manager and PMS, never directly.

Demo time runs fast, so a task completes in about a minute.

## Run it locally

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# or
python3 -m http.server 8080
```

State is kept in the browser's `localStorage` and synced between open tabs, so the guest panel and reception can run in two windows or on two screens of the same browser.

## Deploy

The repository deploys as a static site. `vercel.json` serves `index.html` with security headers. Connect the repository to Vercel, or any static host, and every push to `main` redeploys.

## Live presentation

1. Open the app and choose **Side by side**.
2. Open **Presenter controls** at the bottom-right to trigger guest arrival or departure, balcony door, make up room, emergency call, a random fault, a guest request or a new booking arriving today.
3. Use **Reset demo** before each run.

## Project structure

```
index.html    the whole app: HTML, CSS and JavaScript
vercel.json   static hosting headers
README.md     this file
```

## Documentation

The system user manual (integration with Crestron, HVAC, PMS and maintenance systems, guest panel, reception, notifications and admin) is kept as a Claude doc alongside this project.


## Live sync between devices (physical iPad + laptop)

Open `/#ipad` on an iPad for the full-screen bedside Room Control. Every screen (iPad page, Room panel,
Reception, Admin) shares one live state through `api/state.js`, stored in Upstash Redis connected to the
Vercel project (env vars `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Taps are pushed at once and each screen
checks for changes every second. Without the database the demo runs per browser, as before
("Local only" in the bottom-left corner).
