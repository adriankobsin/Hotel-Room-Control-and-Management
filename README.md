# Hotel Room Control and Management

Guest room management system (GRMS) demonstration by **Wave-AVI** for Crockfords Tower, Resorts World Sentosa.

One self-contained web app with four views:

| View | URL hash | What it shows |
| --- | --- | --- |
| Guest suite panel | `#suite` | The in-suite touch panel: scenes, 9 lighting circuits, climate, curtains and shade, entertainment, services and emergency assistance, with a live suite plan |
| Reception platform | `#reception` | Tower and floor-ring status of all suites, suite details and actions, live room feedback, events, housekeeping, alerts and the notification bell |
| Side by side | `#split` | Guest panel and reception together, for live presentations |
| Admin | `#admin` | Staff, roles, sections, weekly roster, current cover and notification routing |

The app represents a Lutron myRoom XC or Crestron Hospitality installation. In this demo, suite 2808 is live-linked between the panel and reception. All other suites, staff names and the suite layout are sample data.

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
2. Open **Presenter controls** at the bottom-right to trigger guest arrival or departure, balcony door, make up room, emergency call, a random fault or a guest request.
3. Use **Reset demo** before each run.

## Project structure

```
index.html    the whole app: HTML, CSS and JavaScript
vercel.json   static hosting headers
README.md     this file
```

## Documentation

The system user manual (integration with Lutron or Crestron, HVAC, PMS and maintenance systems, guest panel, reception, notifications and admin) is kept as a Claude doc alongside this project.
