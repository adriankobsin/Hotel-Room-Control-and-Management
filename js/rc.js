/* Room Control tablet: dark gold, bound to the live suite (S.room). */
(function(){
const A=window.APP;if(!A)return;
const {$,commit,R,ZONES}=A;
A.SCENES.dining={l:Object.fromEntries(ZONES.map(([k],i)=>[k,[60,40,50,70,30,40,20,30,50][i]])),cct:3000,sheer:100,black:100,shade:100,tv:false,music:true};
A.T.en.sc.dining='Dining';
const IC={welcome:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',relax:'<path d="M3 15h18M5 15V9a3 3 0 0 1 6 0v6M4 19v-4M20 19v-4"/>',read:'<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',dining:'<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',sleep:'<rect x="4" y="9" width="16" height="9" rx="1"/><path d="M4 13h16M7 9V6h10v3"/>',off:'<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10zM17 3v3M15.5 4.5h3"/>'};
const NAME={welcome:'Welcome',relax:'Relax',read:'Reading',dining:'Dining',sleep:'Night',off:'All Off'};
const st={zone:'Bedroom',page:'room'};
const unit=()=>R().unit||'C';
const toU=c=>unit()==='C'?c:c*9/5+32;
const ZN=['Living','Bedroom','Bathroom'],OFF={Living:0,Bedroom:-.3,Bathroom:.6};
function zc(r,z){r.zc=r.zc||{};if(!r.zc[z])r.zc[z]={set:r.set,act:+(r.act+OFF[z]).toFixed(1),mode:r.mode==='off'?'off':'cool',fan:r.fan||'auto',eco:!!r.eco};return r.zc[z]}
const CK=[['sheer','Sheer curtains'],['black','Blackout curtains'],['shade','Bathroom shade']];
function cst(r,k){const d=(r.cm&&r.cm[k])||0,p=Math.round(r[k]);return d>0?'Opening':d<0?'Closing':p>=100?'Open':p<=0?'Closed':'Stopped'}
function call(r){const ks=CK.map(c=>c[0]),mv=ks.filter(k=>r.cm&&r.cm[k]);if(mv.length)return (r.cm[mv[0]]>0?'Opening':'Closing')+' · '+Math.round(ks.reduce((a,k)=>a+r[k],0)/ks.length)+'%';const av=Math.round(ks.reduce((a,k)=>a+r[k],0)/ks.length);return av>=100?'All open':av<=0?'All closed':'Curtains at '+av+'%'}
function sync(r){const l=zc(r,'Living');r.set=l.set;r.mode=l.mode;r.fan=l.fan;r.eco=l.eco}
const PAGES=[['room','Room Control'],['lights','Lights'],['curtains','Curtains'],['services','Services'],['full','Full panel']];
function dial(r){const c=zc(r,st.zone);const a=(c.set-16)/14,ang=(90+180*a)*Math.PI/180,C=320,R1=300,R2=225;let t='';
 for(let i=0;i<=120;i++){const q=(90+1.5*i)*Math.PI/180,x1=C+R1*Math.cos(q),y1=C+R1*Math.sin(q),x2=C+(R1-(i%5?10:20))*Math.cos(q),y2=C+(R1-(i%5?10:20))*Math.sin(q);t+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#8a7550" stroke-opacity="${i%5?.45:.8}"/>`}
 const mx=C+(R2+30)*Math.cos(ang),my=C+(R2+30)*Math.sin(ang),dx=Math.cos(ang),dy=Math.sin(ang),px=-dy,py=dx;
 const pts=[[mx+dx*-18,my+dy*-18],[mx+px*14,my+py*14],[mx+dx*18,my+dy*18],[mx-px*14,my-py*14]].map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ');
 return `<svg class="rc-dial2" id="rcDial" viewBox="0 0 640 640" role="slider" aria-label="Set temperature" aria-valuemin="16" aria-valuemax="30" aria-valuenow="${c.set}" tabindex="0"><defs><radialGradient id="rg" cx="50%" cy="50%" r="50%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#c9a15c" stop-opacity=".12"/></radialGradient><radialGradient id="gl"><stop offset="0" stop-color="#f3d9a4" stop-opacity=".55"/><stop offset="1" stop-color="#f3d9a4" stop-opacity="0"/></radialGradient></defs><circle cx="320" cy="320" r="310" fill="url(#rg)" stroke="#3a3326"/><circle cx="320" cy="320" r="225" fill="none" stroke="#2c271d"/>${t}<circle cx="${mx}" cy="${my}" r="46" fill="url(#gl)"/><polygon points="${pts}" fill="#f3d9a4"/><text x="110" y="335" style="font:300 84px Jost">${Math.round(toU(c.set))}°</text><text x="112" y="372" text-anchor="start" style="font:400 15px Jost;fill:#b8ab92">${st.zone} ${toU(c.act).toFixed(1)}° · ${r.hum}%</text></svg>`}
function body(r){
 if(st.page==='lights')return `<div class="rc-body"><div class="rc-lab">${st.zone} lighting</div><div class="rc-page">${ZONES.filter(([k,n,g])=>st.zone==='Living'?!/bed|bath/i.test(g):new RegExp(st.zone.slice(0,4),'i').test(g)).map(([k,n])=>`<div class="row"><label for="rz-${k}">${n}</label><input id="rz-${k}" type="range" min="0" max="100" value="${r.l[k]}" data-z2="${k}"><output>${r.l[k]}%</output></div>`).join('')}</div></div>`;
 if(st.page==='curtains')return `<div class="rc-body"><div class="rc-lab">Curtains</div><div class="rc-page">${CK.map(([k,n])=>{const p=Math.round(r[k]),s=cst(r,k);return `<div class="rc-cv ${r.cm&&r.cm[k]?'mv':''}"><div class="rc-cvh"><span>${n}</span><b>${s} · ${p}%</b></div><div class="rc-cvr"><div class="rc-bar"><i style="width:${p}%"></i></div><div class="rc-cvb"><button data-cm="${k}:open" type="button">Open</button><button data-cm="${k}:stop" type="button">Stop</button><button data-cm="${k}:close" type="button">Close</button></div></div></div>`}).join('')}</div><div class="rc-cur2" style="margin-top:10px"><span class="rc-cst">${call(r)}</span><button data-cur="open" type="button">Open All</button><button data-cur="close" type="button">Close All</button></div></div>`;
 if(st.page==='services')return `<div class="rc-body"><div class="rc-lab">Guest services</div><div class="rc-tog"><button data-svc="dnd" class="${r.dnd?'on':''}" type="button">Do not disturb<br><small>${r.dnd?'On':'Off'}</small></button><button data-svc="mur" class="${r.mur?'on':''}" type="button">Make up room<br><small>${r.mur?'Requested':'Off'}</small></button></div></div>`;
 const keys=st.zone==='Living'?['welcome','relax','read','dining','sleep','off']:['welcome','read','sleep','off'];
 const fans=[['off','AC Off'],['low','Low'],['medium','Medium'],['high','High'],['auto','Auto'],['eco','Eco']];
 const c=zc(r,st.zone);const on=k=>k==='off'?c.mode==='off':c.mode!=='off'&&(k==='eco'?!!c.eco:(!c.eco&&c.fan===k));
 return `<div class="rc-body"><div class="rc-lab">Lighting scenes</div><div class="rc-sc ${keys.length>4?'six':''}">${keys.map(k=>`<button data-sc="${k}" class="${r.scene===k?'on':''}" type="button"><svg viewBox="0 0 24 24">${IC[k]}</svg>${NAME[k]}</button>`).join('')}</div>
 <div class="rc-lab">Controls<label class="rc-u">Unit <select id="rcUnit" aria-label="Temperature unit"><option value="C"${unit()==='C'?' selected':''}>°C Celsius</option><option value="F"${unit()==='F'?' selected':''}>°F Fahrenheit</option></select></label></div>
 <div class="rc-fan">${fans.map(([k,n])=>`<button data-fan="${k}" class="${on(k)?'on':''}" type="button">${n}</button>`).join('')}</div>
 <div class="rc-cur2"><span class="rc-cst">${call(r)}</span><button data-cur="open" type="button">Open All</button><button data-cur="close" type="button">Close All</button><span class="rc-prog"><i style="width:${Math.round(CK.reduce((a,c)=>a+r[c[0]],0)/3)}%"></i></span></div></div>`}
function render(){const r=R(),root=$('rcRoot');if(!root||(document.activeElement&&root.contains(document.activeElement)&&document.activeElement.type==='range'))return;
 const d=new Date();
 root.innerHTML=`<div class="rc-stage"><div class="rc"><div class="rc-top">${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} &nbsp; ${d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</div>
 <div class="rc-main"><div class="rc-hd"><button class="rc-back" data-go="suite" type="button" aria-label="Back to guest panel">←</button><h2>Room Control</h2></div><div class="rc-sub">Suite 2808 · ${r.in?r.guest:'Vacant'}</div>
 <div class="rc-seg2">${['Living','Bedroom','Bathroom'].map(z=>`<button data-z="${z}" class="${st.zone===z?'on':''}" type="button">${z}</button>`).join('')}</div>${body(r)}</div>
 ${dial(r)}
 <button class="rc-fab" data-go="admin" type="button" aria-label="Menu">≡</button>
 <nav class="rc-nav" aria-label="Room control sections">${PAGES.map(([k,n])=>`<button data-page="${k}" class="${st.page===k?'on':''}" type="button">${n}</button>`).join('')}</nav>
 <div class="rc-note">Simulated room. Drives the same live state as the Guest suite panel and Reception.</div></div></div>`;fit()}
function fit(){const root=$('rcRoot'),stg=root&&root.querySelector('.rc-stage'),c=stg&&stg.firstElementChild;if(!stg)return;const w=Math.max(320,Math.min(root.clientWidth||1024,(innerHeight-136)*1024/768)),s=w/1024;stg.style.width=w+'px';stg.style.height=(768*s)+'px';c.style.transform='scale('+s+')'}
window.addEventListener('resize',fit);
const n=k=>CK.find(c=>c[0]===k)[1];
function setFromPointer(svg,e){const b=svg.getBoundingClientRect(),x=e.clientX-(b.left+b.width/2),y=e.clientY-(b.top+b.height/2);let g=Math.atan2(y,x)*180/Math.PI;if(g<0)g+=360;if(g<90)g=90;if(g>270)g=g<315?270:90;
 const r=R(),c=zc(r,st.zone);c.set=Math.max(16,Math.min(30,Math.round((16+14*(g-90)/180)*2)/2));if(c.mode==='off')c.mode='cool';sync(r)}
document.addEventListener('click',e=>{const root=$('rcRoot');if(!root||!root.contains(e.target))return;const t=e.target.closest('button');if(!t)return;const r=R(),d=t.dataset;
 if(d.z){st.zone=d.z;return render()}
 if(d.page){if(d.page==='full'){location.hash='#suite';return}st.page=d.page;return render()}
 if(d.sc){A.applyScene(d.sc);return}
 if(d.fan){const c=zc(r,st.zone);if(d.fan==='off'){c.mode='off';c.eco=false}else{if(c.mode==='off')c.mode='cool';c.eco=d.fan==='eco';c.fan=d.fan==='eco'?'low':d.fan}sync(r);return commit(st.zone+' climate: '+t.textContent)}
 if(d.cm){const [k,a]=d.cm.split(':');r.cm=r.cm||{};if(a==='stop'){const was=r.cm[k];r.cm[k]=0;return commit(was?n(k)+' stopped at '+Math.round(r[k])+'%':null)}r.cm[k]=a==='open'?1:-1;if(r[k]>=100&&a==='open'||r[k]<=0&&a==='close')r.cm[k]=0;return commit(r.cm[k]?n(k)+(a==='open'?' opening':' closing'):null)}
 if(d.cur){r.cm=r.cm||{};CK.forEach(([k])=>{r.cm[k]=d.cur==='open'?(r[k]<100?1:0):(r[k]>0?-1:0)});return commit(d.cur==='open'?'All curtains opening':'All curtains closing')}
 if(d.svc){r[d.svc]=!r[d.svc];if(r[d.svc])r[d.svc==='dnd'?'mur':'dnd']=false;return commit(d.svc==='dnd'?(r.dnd?'Do not disturb on':'Do not disturb off'):(r.mur?'Make up room requested':'Make up room cleared'))}
 if(d.go)location.hash='#'+d.go});
setInterval(()=>{const r=R();if(!r.cm)return;let mv=false,done=[];Object.keys(r.cm).forEach(k=>{const d=r.cm[k];if(!d)return;mv=true;r[k]=Math.max(0,Math.min(100,r[k]+d*6));if(r[k]<=0||r[k]>=100){r.cm[k]=0;done.push(k)}});if(!mv)return;if(done.length)commit(done.map(k=>n(k)+(r[k]>=100?' fully open':' fully closed')).join(', '));else{A.commit()}},300);
document.addEventListener('change',e=>{if(e.target.id==='rcUnit'){R().unit=e.target.value;commit('Temperature unit '+(e.target.value==='C'?'°C':'°F'))}});
setInterval(()=>{const r=R();let ch=false;ZN.forEach(z=>{const c=zc(r,z),tgt=c.mode==='off'?r.act+OFF[z]+(r.balcony?1:0):c.set,d=tgt-c.act;if(Math.abs(d)>.05){c.act=+(c.act+Math.sign(d)*Math.min(.1,Math.abs(d))).toFixed(1);ch=true}});if(ch&&document.body.dataset.v==='rc'&&!drag)render()},2000);
document.addEventListener('input',e=>{const t=e.target,r=R();if(!t.dataset)return;if(t.dataset.z2){r.l[t.dataset.z2]=+t.value;r.scene=''}else if(t.dataset.cv){r[t.dataset.cv]=+t.value}else return;t.nextElementSibling.textContent=t.value+'%';A.commit()});
let drag=false;document.addEventListener('pointerdown',e=>{const s=e.target.closest&&e.target.closest('#rcDial');if(s){drag=true;setFromPointer(s,e);A.commit()}});
document.addEventListener('pointermove',e=>{if(!drag)return;const s=$('rcDial');if(s){setFromPointer(s,e);A.commit()}});
document.addEventListener('pointerup',()=>{if(drag){drag=false;A.commit(st.zone+' setpoint '+toU(zc(R(),st.zone).set).toFixed(1)+'°'+unit())}});
document.addEventListener('keydown',e=>{if(e.target.id==='rcDial'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){const r=R(),c=zc(r,st.zone);c.set=Math.max(16,Math.min(30,c.set+(e.key==='ArrowUp'?.5:-.5)));sync(r);commit();setTimeout(()=>{const d=$('rcDial');d&&d.focus()},0)}});
sync(R());render();window.addEventListener('storage',render);window.addEventListener('hashchange',render);
setInterval(()=>{if(document.body.dataset.v==='rc'&&!drag)render()},2000);
A.renderRC=render;
})();
