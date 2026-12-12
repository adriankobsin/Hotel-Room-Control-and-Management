# Crockfords Room Control for Crestron touch panels (CH5)

This folder builds the bedside **Room Control** as a Crestron HTML5 (CH5) project for TSW / TS touch panels
(TSW-1070, TSW-770, TS-1070, TS-770 and other landscape panels; developed for the 1280 × 800 x70 series on firmware 3.x).

The iPad Room Control in `../index.html` is **not changed**. The build copies its styles and its Room Control
code into a stand-alone panel page, so a change to the iPad design flows into the next panel build.

## What you get

| File | Use |
|---|---|
| `out/crockfords-room.ch5z` | **Production.** Talks to the room processor through CrComLib joins (see `JOIN-MAP.md`). |
| `out/crockfords-room-demo.ch5z` | **Demo kit.** No processor needed: shares the live demo state with the iPad, reception and engineering screens at crockfords-grms.vercel.app. The panel needs internet access. |
| `JOIN-MAP.md`, `joins.csv` | Join list for the SIMPL / SIMPL# Pro programmer (ranges: general 1–99, lighting 100–199, AV 200–299, HVAC 300–399, curtains 400–499, services 500–599, alarm 600–699). |

## Build

Needs Node.js 18 or newer.

```
cd crestron-ch5
npm install
npm run archive        # builds dist/ and writes both .ch5z files to out/
```

`npm run build` only rebuilds `dist/` and the join map.

## Load onto a panel

Either:

```
npx ch5-cli deploy -p -H <panel IP> -t touchscreen out/crockfords-room.ch5z
```

(`-p` asks for the panel's admin user name and password; add `-s` for slow mode if the upload fails with "Permission denied"),

or in Crestron Toolbox open the panel and use its **Project** function to send the `.ch5z` file.

Then, on the panel's setup screen, set the **control system IP address and IP ID** to match the processor's IP table
(production build only; the demo build does not use a processor).

## How it behaves on the panel

- Fills the screen (the iPad's 4:3 layout is widened to 16:10; the climate dial takes the extra width).
- Guest changes are sent to the processor; feedback from the processor is the truth and redraws the panel.
- Scenes are sent as a single pulse; the processor recalls the scene and reports the new levels back.
- Curtains send open / close / stop pulses; the processor reports position and movement.
- Temperatures and curtain movement are not simulated on the panel (they come from the processor).
- "Processor offline" shows at the bottom right while the control system connection is down; the last known state stays on screen.
- Fonts (Jost, Cormorant Garamond) are inside the project, so the panel needs no internet for the production build.
