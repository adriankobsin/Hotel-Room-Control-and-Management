# Crockfords GRMS · BMS gateway

Connects the hotel platform to the existing air-conditioning plant, whoever made it. It reads the
chillers, cooling towers, pumps, fresh air units and air handlers over **BACnet/IP** (or **Modbus TCP**
where there is no BACnet), turns every point into one standard name, and sends it to the platform.
It writes back to the plant only when the hotel has allowed it, point by point.

```
 Chiller plant ──► BMS (Honeywell, Siemens, JCI, Schneider…) ──BACnet/IP──► bms-gateway ──HTTPS──► platform
 (Daikin, Carrier, Trane, York, Mitsubishi, Samsung…)                        on-site server      engineering screen
 Energy meters / VSDs ──────────────────────────────Modbus TCP──┘
```

We talk to the **BMS**, not to the chillers directly. The BMS already has every chiller's points,
whatever the maker, and keeps control of its own sequences. This is the usual arrangement and what
RWS IT will expect. If a chiller is not on the BMS, the gateway can read its BACnet card or Modbus
gateway directly in the same way.

## What it does

| | |
|---|---|
| Discovery | Who-Is on the local subnet or to listed addresses (for routed networks or a BBMD), then reads every object's name, description and units |
| Point list import | The BMS contractor's EDE file (the standard BACnet export), or our CSV template |
| Auto-mapping | Recognises the usual naming styles (CH-1 CHWS Temp, CHLR_01_LWT, Chiller 1 Evaporator Leaving Water Temperature, CH1 Evap LWT, CH-1 LCHWT…) and maps them to standard keys such as `chiller.1.lwt`. Vendor profiles: generic, daikin, carrier, trane, york, mitsubishi, samsung, honeywell, siemens, schneider |
| Reads | ReadPropertyMultiple in batches, single reads as fallback, status flags, °F and W converted to °C and kW, plant kW, load and kW/RT worked out when the BMS does not publish them |
| Writes | Off by default. Allowed only in `supervised-write` mode, for keys in the allow-list, on points an engineer has marked reviewed, inside the limits, no more than once per interval. BACnet priority 12 by default, so life safety and BMS operators always win |
| Release | On stop, every point it commanded is relinquished, handing control back to the BMS |
| Audit | Every command, accepted or refused, is logged with time, key, value and who asked |
| Uplink | Pushes a snapshot to the platform every few seconds and collects commands, over HTTPS with a token |
| Local API | `GET /snapshot` and `POST /command` on the on-site server, for a platform installed inside the hotel network |

## Standard keys

`plant.*` (oat, rh, chws, chwr, cws, cwr, chw_sp, load_rt, kw, kw_per_rt, sec_flow, dp, grms_eco),
`chiller.N.*` (status, enable, alarm, lwt, ewt, cond_lwt, cond_ewt, sp, load_pct, kw),
`ct.N.*`, `chwp.N.*`, `cdwp.N.*`, `pau.N.*`, `ahu.N.*`, `zone.FLOOR.*` (unsold_pct, occupied: written by
the GRMS), `vrf.N.*` (VRF indoor units), `meter.N.*`. The full list with units and limits is in
`src/model.js`.

## On site, step by step

You need: the on-site server on the BMS network (or a route and BBMD to it, agreed with RWS IT),
Node.js 18 or later, and from the BMS contractor the BMS device address and its EDE point list.

1. Copy this folder to the server and run `npm install`.
2. Copy `config.example.json` to `config.json`. Set `bacnet.interface` to the server's address on the
   BMS network, and list the BMS device under `bacnet.devices` if it is on another subnet.
3. Get the points, either way:
   - `node src/cli.js discover` (reads them live from the BMS), or
   - `node src/cli.js import bms-points.csv` (the contractor's EDE file or our template).
4. `node src/cli.js automap --vendor carrier` (or the profile that fits; `node src/cli.js profiles`
   lists them). This writes `points.json` with every mapped point, and the unmapped ones and any
   clashes for an engineer to look at.
5. Review `points.json` with the BMS contractor: fix any key that is wrong, add any point that was
   missed, and set `"reviewed": true` on each one. Nothing is written to a point that is not reviewed.
6. Start read-only: `node src/cli.js run`. Check the values against the BMS front end for a few days.
7. When RWS agrees, set `write.mode` to `supervised-write` and list only the agreed keys in
   `write.allow`. For unsold-floor eco that is `plant.grms_eco` and `zone.*.unsold_pct`, plus the
   matching sequence that the BMS contractor programs on their side.
8. Run it as a service (systemd on Linux, NSSM or a scheduled task on Windows) so it restarts on boot.

## The BMS contractor's part

The gateway can tell the BMS which floors are unsold. Acting on it is the BMS contractor's work: they
create the agreed points (for example a binary value `GRMS Eco Request` and one analog value per floor,
`GRMS L20 Unsold` … `GRMS L37 Unsold`) and program the plant response, such as reducing fresh air to
those floors and resetting the chilled water. `templates/point-list-template.csv` shows the points we
ask for.

## Before we have access: the simulator

`sim/plant-sim.js` is a BACnet/IP device that behaves like a hotel chiller plant seen through a BMS:
3 chillers of 800 RT, towers, pumps, 2 PAUs, 2 AHUs, headers, plant kW and the GRMS floor points. It
responds to the eco request, so the load drops when unsold floors go to eco. It can also serve a
Modbus TCP energy meter.

```
node sim/plant-sim.js --style trane --interface 192.168.1.50 --modbus 5020
```

`--style` sets the naming: generic, daikin, carrier, trane or york. Use it for training, for the
tender demo (the gateway reads it over real BACnet), and for testing changes.

## Tests

`node test/unit.js` checks the auto-mapping on names in each vendor's style.
`bash test/e2e.sh` runs the simulator and the gateway together: discovery, mapping, reads, refused and
accepted writes, and release on stop. It needs two local addresses (`SIM_IP`, and 127.0.0.1).

## Notes

- Crestron 4-Series processors also speak BACnet/IP natively. The Crestron room processors keep the
  suite fan coils; this gateway feeds the engineering platform and dashboards, and adds Modbus.
- The vendor profiles are starting points from common naming styles, not vendor documentation. Every
  site is confirmed against its own point list in step 5.
- Write priority, allow-list and limits are agreed with RWS and the BMS contractor before step 7.
