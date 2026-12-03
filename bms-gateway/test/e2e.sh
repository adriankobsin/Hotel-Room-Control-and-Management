#!/usr/bin/env bash
# End-to-end: simulator -> discover -> automap -> run -> guarded writes -> relinquish on stop.
# Needs two local addresses: the simulator listens on SIM_IP, the gateway on 127.0.0.1.
set -euo pipefail
cd "$(dirname "$0")/.."
SIM_IP=${SIM_IP:-$(hostname -I | awk '{print $1}')}
W=$(mktemp -d); trap 'kill $(jobs -p) 2>/dev/null || true; rm -rf "$W"' EXIT
node sim/plant-sim.js --style ${STYLE:-trane} --interface "$SIM_IP" --modbus 5021 > "$W/sim.log" 2>&1 &
sleep 1.5
echo "{\"bacnet\":{\"interface\":\"127.0.0.1\",\"port\":47819}}" > "$W/d.json"
(cd "$W" && node "$OLDPWD/src/cli.js" discover --config d.json --target "$SIM_IP:47808" --wait 1500 >/dev/null)
(cd "$W" && node "$OLDPWD/src/cli.js" automap --vendor ${STYLE:-trane} | grep mapped)
node -e "
const fs=require('fs'),j=JSON.parse(fs.readFileSync('$W/points.json'));j.points.forEach(p=>p.reviewed=true);fs.writeFileSync('$W/points.json',JSON.stringify(j));
fs.writeFileSync('$W/config.json',JSON.stringify({vendor:'${STYLE:-trane}',pointsFile:'points.json',pollMs:1000,bacnet:{interface:'127.0.0.1',port:47819,devices:[{id:2001,address:'$SIM_IP:47808'}]},write:{mode:'supervised-write',allow:['plant.grms_eco','zone.*.unsold_pct'],minIntervalMs:0},local:{port:8799,token:'x'}}))"
node src/cli.js run --config "$W/config.json" > "$W/run.log" 2>&1 & GW=$!
sleep 4
H='authorization: Bearer x'
curl -sf -H "$H" localhost:8799/snapshot | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const s=JSON.parse(d);if(s.counts.ok<90)throw new Error('too few points reading: '+s.counts.ok);console.log('reading',s.counts.ok,'points, load',s.points['plant.load_rt'].v,'RT')})"
curl -sf -H "$H" -X POST localhost:8799/command -d '{"key":"plant.grms_eco","value":true}' | grep -q '"ok":true'
curl -sf -H "$H" -X POST localhost:8799/command -d '{"key":"chiller.1.enable","value":false}' | grep -q 'allow-list'
curl -sf -H "$H" -X POST localhost:8799/command -d '{"key":"zone.20.unsold_pct","value":150}' | grep -q 'above maximum'
kill -INT $GW; sleep 2
grep -q 'GRMS Eco Request = relinquish' "$W/sim.log"
echo "e2e passed: discovery, mapping, reads, guarded writes, relinquish on stop"
