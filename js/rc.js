/* Room Control tablet screen: light silver/gold, bound to the live suite (S.room). */
(function(){
const A=window.APP;if(!A)return;
const {$,commit,R,ZONES,SCENES}=A;
A.SCENES.dining={l:Object.fromEntries(ZONES.map(([k],i)=>[k,[60,40,50,70,30,40,20,30,50][i]])),cct:3000,sheer:100,black:100,shade:100,tv:false,music:true};
A.T.en.sc.dining='Dining';
const ORDER=['welcome','relax','read','dining','sleep','off'];
const NAME={welcome:'Welcome',relax:'Relax',read:'Reading',dining:'Dining',sleep:'Night',off:'All Off'};
const ICON={welcome:'<path d="M5 21V4l10-1v18M15 21h4V6h-4M11 12h.01"/>',relax:'<path d="M3 15h18M5 15V9a3 3 0 0 1 6 0v6M4 19v-4M20 19v-4"/>',read:'<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',dining:'<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',sleep:'<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',off:'<path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/>'};
const st={zone:'Living',unit:'C'};
const ZGROUP={Living:z=>z!=='Bedroom'&&z!=='Bathroom'};
const toU=c=>st.unit==='C'?c:c*9/5+32;
function dial(r){const a=(r.set-16)/14,ang=-225+270*a,rad=d=>d*Math.PI/180,P=(d,R)=>[110+R*Math.cos(rad(d)),110+R*Math.sin(rad(d))];
 const [x0,y0]=P(-225,86),[x1,y1]=P(ang,86),big=270*a>180?1:0;
 return `<svg id="rcDial" viewBox="0 0 220 220" role="slider" aria-label="Set temperature" aria-valuemin="16" aria-valuemax="30" aria-valuenow="${r.set}" tabindex="0"><path d="M${P(-225,86)} A86 86 0 1 1 ${P(45,86)}" fill="none" stroke="#c9ced5" stroke-width="10" stroke-linecap="round"/><path d="M${x0} ${y0} A86 86 0 ${big} 1 ${x1} ${y1}" fill="none" stroke="#f4b942" stroke-width="10" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="12" fill="#a8700a" stroke="#fff" stroke-width="3"/><text x="110" y="112" text-anchor="middle" style="font:500 46px 'Cormorant Garamond',serif;fill:#1f2329">${toU(r.set).toFixed(1)}°</text><text x="110" y="136" text-anchor="middle" style="font:500 12px Jost;fill:#4b535d">Room ${toU(r.act).toFixed(1)}° · ${r.hum}%</text></svg>`}
function render(){const r=R(),root=$('rcRoot');if(!root)return;
 const fans=[['off','AC Off'],['low','Low'],['medium','Medium'],['high','High'],['auto','Auto'],['eco','Eco']];
 const fanOn=k=>k==='off'?r.mode==='off':k==='eco'?(r.mode!=='off'&&r.fan==='low'&&r.eco):(r.mode!=='off'&&r.fan===k&&!r.eco);
 root.innerHTML=`<div class="rc"><div class="rc-h"><div><h2>Room Control</h2><small>Suite 2808 · ${r.in?r.guest:'Vacant'}</small></div><div class="rc-unit"><button data-u="C" class="${st.unit==='C'?'on':''}" type="button">°C</button> <button data-u="F" class="${st.unit==='F'?'on':''}" type="button">°F</button></div></div>
 <div class="rc-tabs">${['Living','Bedroom','Bathroom'].map(z=>`<button data-z="${z}" class="${st.zone===z?'on':''}" type="button">${z}</button>`).join('')}</div>
 <div class="rc-grid"><div><div class="rc-scenes">${ORDER.map(k=>`<button class="sc ${r.scene===k?'on':''}" data-sc="${k}" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" width="28" height="28">${ICON[k]}</svg>${NAME[k]}</button>`).join('')}</div>
 <div class="rc-card" style="margin-top:12px"><h3>${st.zone} lighting</h3>${ZONES.filter(([k,n,g])=>st.zone==='Living'?!/bed|bath/i.test(g):new RegExp(st.zone.slice(0,4),'i').test(g)).map(([k,n])=>`<div class="row"><label for="rz-${k}">${n}</label><input id="rz-${k}" type="range" min="0" max="100" value="${r.l[k]}" data-z2="${k}"><output>${r.l[k]}%</output></div>`).join('')||'<p class="rc-note">No lighting zones in this area.</p>'}</div></div>
 <div><div class="rc-card rc-dial"><h3>Temperature</h3>${dial(r)}<div class="rc-seg">${fans.map(([k,n])=>`<button data-fan="${k}" class="${fanOn(k)?'on':''}" type="button">${n}</button>`).join('')}</div></div>
 <div class="rc-cur"><button data-cur="open" type="button">Open all curtains</button><button data-cur="close" type="button">Close all curtains</button></div></div></div>
 <div class="rc-dock"><button class="on" type="button"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>Room</button><button data-svc="dnd" class="${r.dnd?'on':''}" type="button"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M8 12h8"/></svg>DND</button><button data-svc="mur" class="${r.mur?'on':''}" type="button"><svg viewBox="0 0 24 24"><path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 8V6"/></svg>Make up</button><button data-go="suite" type="button"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>Full panel</button></div>
 <p class="rc-note">Simulated room. Setpoint, scenes and curtains drive the same live state as the Guest suite panel and Reception.</p></div>`}
function setFromPointer(svg,e){const b=svg.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;let d=Math.atan2(y,x)*180/Math.PI;if(d<-225+360&&d>45&&d<=135){d=d<90?45:135}
 let t=d;if(t>45)t=t-360;if(t<-225)t+=360;if(t<-225||t>45){t=t>-90?45:-225}
 const v=16+14*((t+225)/270);const r=R();r.set=Math.max(16,Math.min(30,Math.round(v*2)/2));if(r.mode==='off')r.mode='cool';return r}
document.addEventListener('click',e=>{const root=$('rcRoot');if(!root||!root.contains(e.target))return;const t=e.target.closest('button');if(!t)return;const r=R(),d=t.dataset;
 if(d.u){st.unit=d.u;return render()}if(d.z){st.zone=d.z;return render()}
 if(d.sc){A.applyScene(d.sc);return}
 if(d.fan){if(d.fan==='off'){r.mode='off';r.eco=false}else{if(r.mode==='off')r.mode='cool';r.eco=d.fan==='eco';r.fan=d.fan==='eco'?'low':d.fan}return commit('Climate set from room control: '+t.textContent)}
 if(d.cur){const v=d.cur==='open'?100:0;r.sheer=v;r.black=v;r.shade=v;return commit(d.cur==='open'?'All curtains opened':'All curtains closed')}
 if(d.svc){r[d.svc]=!r[d.svc];if(r[d.svc])r[d.svc==='dnd'?'mur':'dnd']=false;return commit(d.svc==='dnd'?(r.dnd?'Do not disturb on':'Do not disturb off'):(r.mur?'Make up room requested':'Make up room cleared'))}
 if(d.go){location.hash='#'+d.go}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.z2){const r=R();r.l[t.dataset.z2]=+t.value;r.scene='';t.nextElementSibling.textContent=t.value+'%';A.commit()}});
let drag=false;document.addEventListener('pointerdown',e=>{const s=e.target.closest&&e.target.closest('#rcDial');if(s){drag=true;setFromPointer(s,e);A.commit()}});
document.addEventListener('pointermove',e=>{if(!drag)return;const s=$('rcDial');if(s){setFromPointer(s,e);A.commit()}});
document.addEventListener('pointerup',()=>{if(drag){drag=false;A.commit('Setpoint set to '+R().set.toFixed(1)+'°')}});
document.addEventListener('keydown',e=>{if(e.target.id==='rcDial'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){const r=R();r.set=Math.max(16,Math.min(30,r.set+(e.key==='ArrowUp'?.5:-.5)));commit();setTimeout(()=>{const d=$('rcDial');d&&d.focus()},0)}});
render();
const mo=new MutationObserver(()=>{});window.addEventListener('storage',render);window.addEventListener('hashchange',render);
setInterval(()=>{if(document.body.dataset.v==='rc'&&!drag&&!document.activeElement?.matches?.('input[type=range]'))render()},2000);
window.APP.renderRC=render;
})();
