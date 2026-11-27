{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='crockfords-demo-v1';
const now=()=>new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const ZONES=[['e_dl','Downlights','Entrance'],['l_dl','Downlights','Living room'],['l_strip','Cove strip','Living room'],['l_wall','Wall lights','Living room'],['b_dl','Downlights','Bedroom'],['b_wall','Bedside wall lights','Bedroom'],['b_strip','Under-bed strip','Bedroom'],['ba_dl','Downlights','Bathroom'],['ba_strip','Vanity mirror strip','Bathroom']];
const L=(a)=>Object.fromEntries(ZONES.map(([k],i)=>[k,a[i]]));
const SCENES={
 welcome:{l:L([80,60,70,60,40,50,30,40,60]),cct:3000,sheer:100,black:100,shade:100,tv:false,music:true},
 relax:{l:L([20,20,60,45,0,30,25,10,30]),cct:2700,sheer:0,black:100,shade:50,tv:false,music:true},
 movie:{l:L([0,0,15,0,0,0,10,0,10]),cct:2700,sheer:0,black:0,shade:0,tv:true,music:false},
 read:{l:L([30,70,30,60,40,85,0,30,40]),cct:3500,sheer:100,black:100,shade:100,tv:false,music:false},
 sleep:{l:L([0,0,0,0,0,0,0,0,0]),cct:2700,sheer:0,black:0,shade:0,tv:false,music:false,set:21},
 off:{l:L([0,0,0,0,0,0,0,0,0]),cct:3000,tv:false,music:false}};
const SC_ICON={welcome:'<path d="M5 21V4l10-1v18M15 21h4V6h-4M11 12h.01"/>',relax:'<path d="M3 15h18M5 15V9a3 3 0 0 1 6 0v6M4 19v-4M20 19v-4M13 15v-3h7"/>',movie:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l5 2-5 2zM8 21h8"/>',read:'<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',sleep:'<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',off:'<path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/>'};
const T={en:{morning:'Good morning',afternoon:'Good afternoon',evening:'Good evening',tabs:['Lighting','Climate','Curtains','Entertainment','Services'],sc:{welcome:'Welcome',relax:'Relax',movie:'Movie',read:'Read',sleep:'Sleep',off:'All off'},lang:'中文',dnd:'Do not disturb'},
 zh:{morning:'早上好',afternoon:'下午好',evening:'晚上好',tabs:['灯光','空调','窗帘','影音','服务'],sc:{welcome:'欢迎',relax:'放松',movie:'观影',read:'阅读',sleep:'睡眠',off:'全关'},lang:'EN',dnd:'请勿打扰'}};
const NAMES=['Tan','Laurent','Nakamura','Al-Sayed','Chen','Rossi','Kim','Müller','Wong','Patel','Silva','Ivanova','Lim','Haddad','Okafor','Dubois','Sato','Ng'];
function freshRoom(){return{guest:'Ms Laurent',in:true,occ:true,balcony:false,lang:'en',tab:0,scene:'welcome',l:{...SCENES.welcome.l},cct:3000,set:22.5,act:23.4,hum:58,mode:'cool',fan:'auto',sheer:100,black:100,shade:100,tv:false,src:'Hotel TV',vol:30,music:true,mzone:'Living',dnd:false,mur:false,msg:null}}
function freshHotel(){let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;const h=[];
 for(let f=20;f<=37;f++)for(let n=1;n<=7;n++){const no=f*100+n+(n>=4?1:0);const x=r();
  let st=x<.56?'occ':x<.76?'out':x<.9?'vac':x<.97?'arr':'ooo';
  const type=f===37?(n<=3?'Crockfords Mansion':'Crockfords Villa'):(n===1||n===7?'Premium Suite':'Deluxe Suite');
  h.push({no,f,type,st,guest:st==='occ'||st==='out'||st==='arr'?(r()<.5?'Mr ':'Ms ')+NAMES[Math.floor(r()*NAMES.length)]:'',dnd:st==='occ'&&r()<.17,mur:(st==='out'||st==='occ')&&r()<.12,set:+(21+Math.round(r()*6)/2).toFixed(1),lights:st==='occ'?1+Math.floor(r()*6):0,alm:null});}
 const set=(no,a)=>{const x=h.find(q=>q.no===no);if(x)x.alm=a};
 set(2305,'Balcony door open, fan coil paused');set(3102,'Thermostat offline');set(2607,'High humidity, 72%');
 return h}
function freshLog(){const ago=m=>new Date(Date.now()-m*6e4).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});return[[4,'3104','Make up room requested'],[9,'2203','PMS check-out, suite set to eco'],[16,'2808','Guest arrived, welcome scene'],[34,'3507','Do not disturb on']].map(([m,r,x])=>({t:ago(m),r,x}))}
const NT={emergency:['Emergency','#e3405f'],request:['Guest request','#3b8cff'],fault:['Fault','#ff7a2f'],info:['Update','#8a929c']};
const FAULTS=['Bedside wall light circuit not responding','Bathroom downlight failed, DALI driver fault','Blackout curtain motor did not open','TV not responding to power on','Thermostat offline','Bath shade motor overload','Music zone offline','Living cove strip flickering'];
const REQS=['Butler call from suite','Guest called reception','Laundry pickup requested','In-suite dining order placed','Make up room requested','Late check-out request','Extra towels requested'];
function freshNotes(){const ago=m=>new Date(Date.now()-m*6e4).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});let id=1;
 return[['fault',3102,'Thermostat offline',3],['request',3301,'Butler call from suite',6],['fault',2512,'Bedside wall light circuit not responding',11],['info',2808,'Setpoint changed to 22.5°C',16],['request',3104,'Make up room requested',22],['fault',2607,'High humidity, 72%',35]].map(([type,r,x,m])=>({id:id++,t:ago(m),r:String(r),type,x,read:m>10,ack:m>20}))}
function notify(r,type,x){S.notes.unshift({id:Date.now()+Math.random(),t:now(),r:String(r),type,x,read:false,ack:type==='info'});S.notes=S.notes.slice(0,80)}
function classify(x){if(/Emergency/i.test(x))return'emergency';if(/butler|Laundry|dining|Wake-up|Make up room requested/i.test(x))return'request';if(/Balcony door open/i.test(x))return'fault';if(/Setpoint|Do not disturb on|PMS check|Climate mode/i.test(x))return'info';return null}
let S;
function load(){try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&v.room&&v.hotel)return v}catch(e){}return{room:freshRoom(),hotel:freshHotel(),log:freshLog(),sel:2808,floor:28}}
S=load();if(!S.notes)S.notes=freshNotes();if(!['Hotel TV','Screen casting','Welcome channel','HDMI at desk'].includes(S.room.src))S.room.src='Hotel TV';
let bc=null;try{bc=new BroadcastChannel(KEY);bc.onmessage=e=>{if(e.data&&e.data.room){S={...e.data,sel:S.sel,floor:S.floor};S.room.tab=keepTab;renderAll()}}}catch(e){}
let keepTab=S.room.tab;
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}try{bc&&bc.postMessage(JSON.parse(JSON.stringify(S)))}catch(e){}}
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const v=JSON.parse(e.newValue);S={...v,sel:S.sel,floor:S.floor};renderAll()}catch(x){}}});
function log(r,x){S.log.unshift({t:now(),r:String(r),x,n:Date.now()});S.log=S.log.slice(0,40)}
const R=()=>S.room;
function commit(evt){if(evt){log(2808,evt);const ty=classify(evt);if(ty)notify(2808,ty,evt)}save();renderAll()}

/* ---------- suite plan ---------- */
function glowC(){const t=(R().cct-2700)/1300;const a=[255,140,20],b=[255,196,90];return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`}
function warm(k){const t=(R().cct-2700)/1300;const a=[255,170,86],b=[255,232,200];return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`}
const arcY=(x,o)=>{const t=(x-20)/720;return 140*(1-t)**2+2*t*(1-t)*20+140*t**2+o};
const arcP=(x0,x1,o)=>{let d='';for(let i=0;i<=30;i++){const x=x0+(x1-x0)*i/30;d+=(i?'L':'M')+x.toFixed(1)+' '+arcY(x,o).toFixed(1)}return d};
function wavePanel(xs,dir,len,off,amp,folds){const N=Math.max(24,folds*10);let d='';
 for(let i=0;i<=N;i++){const x=xs+dir*len*i/N,t=(x-20)/720,dy=(-240+480*t)/720,m=Math.hypot(dy,1),nx=-dy/m,ny=1/m,o=amp*Math.sin(i/N*folds*2*Math.PI),y=arcY(x,off);
  d+=(i?'L':'M')+(x+nx*o).toFixed(1)+' '+(y+ny*o).toFixed(1)}return d}
function curtain(x0,x1,off,v,amp,folds,col,w,op){const half=(x1-x0)/2,cl=(100-v)/100,len=Math.max(34,half*cl),a=amp*(1+(1-cl)*1.3);
 return['M','N'].map((_,k)=>`<path d="${wavePanel(k?x1:x0,k?-1:1,len,off,a,folds)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${op}"/>`).join('')}
const areaT=()=>{const a=R().act;return{bed:a-.4,liv:a,bath:a+.8,ent:a+.6}};
function planSVG(id){const r=R(),c=warm(),g=k=>r.l[k]/100,on=k=>r.l[k]>0,u='u'+id,T2=areaT();
 const gc=glowC();const F='#f1f3f5',S='#8a929c',W='#9aa2ab';
 const dl=(x,y,k)=>`<circle cx="${x}" cy="${y}" r="40" fill="url(#${u}g)" opacity="${(g(k)*.95).toFixed(2)}"/><circle cx="${x}" cy="${y}" r="5" fill="${on(k)?c:'#d3d8de'}" stroke="${on(k)?'#c98a12':'#a2aab3'}"/>`;
 const st=(d,k)=>`<path d="${d}" fill="none" stroke="${gc}" stroke-width="16" stroke-linecap="round" opacity="${(g(k)*.5).toFixed(2)}"/><path d="${d}" fill="none" stroke="${on(k)?c:'#c9ced5'}" stroke-width="3.5" stroke-linecap="round"/>`;
 const wl=(x,y,dx,dy,k)=>`<ellipse cx="${x+dx*16}" cy="${y+dy*16}" rx="${dx?24:34}" ry="${dx?34:24}" fill="url(#${u}g)" opacity="${(g(k)*.9).toFixed(2)}"/><rect x="${x-5}" y="${y-5}" width="10" height="10" rx="2" fill="${on(k)?c:'#d3d8de'}" stroke="${on(k)?'#c98a12':'#a2aab3'}"/>`;
 const tint=(d,ks)=>`<path d="${d}" fill="${gc}" opacity="${(ks.reduce((a,k)=>a+g(k),0)/ks.length*.16).toFixed(2)}"/>`;
 const cl=v=>Math.max(3,(100-v)/2),da=v=>{const x=cl(v);return`${x} ${100-2*x} ${x} 0`};
 const spk=(x,y)=>`<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${r.music?'#f4b942':'#9aa2ab'}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="2.5" fill="${r.music?'#f4b942':'#9aa2ab'}"/>${r.music?`<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="#f4b942"><animate attributeName="r" values="8;22" dur="1.8s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="1.8s" repeatCount="indefinite"/></circle>`:''}`;
 const chair=(x,y,a)=>`<rect x="${x-9}" y="${y-9}" width="18" height="18" rx="5" fill="${F}" stroke="${S}" transform="rotate(${a} ${x} ${y})"/>`;
 const person=r.occ&&r.in?`<circle cx="336" cy="250" r="9" fill="#1f2329"/><circle cx="336" cy="250" r="9" fill="none" stroke="#1f2329" opacity=".5"><animate attributeName="r" values="9;26" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".5;0" dur="2.4s" repeatCount="indefinite"/></circle>`:'';
 const door=r.doorOpen?'<path d="M380 430 L380 388" stroke="#f4b942" stroke-width="3.5"/>':'<path d="M380 430 H440" stroke="#f4b942" stroke-width="3.5"/>';
 const pill2=(x,y,n,t)=>`<g><rect x="${x}" y="${y}" width="78" height="44" rx="10" fill="#eef0f3" opacity=".86" stroke="#c9ced5"/><text x="${x+10}" y="${y+17}" style="font-size:12.5px;fill:#5f6873">${n}</text><text x="${x+10}" y="${y+37}" style="font-size:18px;fill:#1f2329">${t}°</text></g>`;
 const pill=(x,y,t)=>`<g><rect x="${x}" y="${y-15}" width="${t.length*8.6+16}" height="22" rx="11" fill="#eef0f3" opacity=".82"/><text x="${x+8}" y="${y+1}" class="tl">${t}</text></g>`;
 const shadeC=(100-r.shade)/100;
 return`<svg viewBox="0 0 760 440" role="img" aria-label="Suite plan with live lighting, curtains, shades, media and room temperatures">
 <defs><clipPath id="${u}c"><path d="M20 140 Q380 20 740 140 V430 H20Z"/></clipPath>
 <radialGradient id="${u}g"><stop offset="0" stop-color="${gc}" stop-opacity=".95"/><stop offset=".45" stop-color="${gc}" stop-opacity=".45"/><stop offset="1" stop-color="${gc}" stop-opacity="0"/></radialGradient>
 <pattern id="${u}w" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" stroke="#dfe3e8" stroke-width="2"/></pattern></defs>
 <path d="M8 120 Q380 -14 752 120 L740 140 Q380 20 20 140Z" fill="#e9ecef" stroke="#c9ced5"/>
 <text x="380" y="58" text-anchor="middle" class="tl" style="fill:#7a838e">Balcony · Sentosa view</text>
 <g clip-path="url(#${u}c)"><rect width="760" height="440" fill="#f9fafb"/>
 ${tint('M20 0H300V320H20Z',['b_dl','b_wall','b_strip'])}${tint('M300 0H560V320H300Z',['l_dl','l_strip','l_wall'])}${tint('M560 0H740V430H560Z',['ba_dl','ba_strip'])}${tint('M20 320H560V430H20Z',['e_dl'])}
 <rect x="360" y="186" width="150" height="110" rx="6" fill="url(#${u}w)" opacity=".7"/>
 ${r.tv?`<path d="M548 172 L360 150 L360 300 L548 262Z" fill="#8fb7ff" opacity=".13"/>`:''}
 <!-- bedroom -->
 <rect x="40" y="152" width="26" height="24" rx="3" fill="${F}" stroke="${S}"/><rect x="40" y="286" width="26" height="24" rx="3" fill="${F}" stroke="${S}"/>
 <rect x="36" y="178" width="12" height="106" rx="3" fill="#d9dde2" stroke="${S}"/>
 <rect x="48" y="180" width="164" height="102" rx="6" fill="#eceff2" stroke="${S}"/>
 <rect x="54" y="186" width="34" height="42" rx="9" fill="#e3e6ea" stroke="${S}"/><rect x="54" y="234" width="34" height="42" rx="9" fill="#e3e6ea" stroke="${S}"/>
 <path d="M112 180 V282" stroke="${S}"/><path d="M112 180 Q118 231 112 282" fill="none" stroke="${S}" opacity=".5"/>
 <rect x="168" y="182" width="30" height="98" fill="#fbeccb" opacity=".9"/>
  ${chair(262,148,-20)}<circle cx="236" cy="128" r="10" fill="${F}" stroke="${S}"/>
 ${st('M52 176 H208 M52 286 H208','b_strip')}
 ${dl(150,140,'b_dl')}${dl(262,302,'b_dl')}${dl(150,300,'b_dl')}${wl(26,164,1,0,'b_wall')}${wl(26,298,1,0,'b_wall')}
 <!-- living -->
 <path d="M318 196 H344 V292 H450 V316 H318Z" fill="${F}" stroke="${S}" stroke-linejoin="round"/>
 <path d="M326 204 H340 V286 M326 300 H444" stroke="${S}" opacity=".45"/>
 <rect x="392" y="222" width="66" height="44" rx="22" fill="#ffffff" stroke="${S}"/>
 <circle cx="440" cy="128" r="22" fill="${F}" stroke="${S}"/>${chair(440,96,0)}${chair(440,160,0)}${chair(408,128,90)}${chair(472,128,90)}
 <rect x="536" y="172" width="12" height="94" rx="2" fill="${F}" stroke="${S}"/>
 <rect x="549" y="176" width="6" height="86" rx="1" fill="${r.tv?'#8fb7ff':'#e3e6ea'}" stroke="${r.tv?'#cfe0ff':'#9aa2ab'}"/>
 ${st('M320 184 H544 V308 H320Z','l_strip')}
 ${dl(372,206,'l_dl')}${dl(505,206,'l_dl')}${dl(372,284,'l_dl')}${dl(505,284,'l_dl')}${wl(553,150,-1,0,'l_wall')}${wl(553,288,-1,0,'l_wall')}
 <!-- bathroom -->
 <ellipse cx="652" cy="182" rx="56" ry="28" fill="#ffffff" stroke="${S}"/><ellipse cx="652" cy="182" rx="46" ry="20" fill="#ffffff" stroke="${S}"/><circle cx="696" cy="182" r="3" fill="${S}"/>
 <rect x="566" y="218" width="30" height="112" rx="3" fill="${F}" stroke="${S}"/><ellipse cx="582" cy="248" rx="9" ry="13" fill="#f9fafb" stroke="${S}"/><ellipse cx="582" cy="300" rx="9" ry="13" fill="#f9fafb" stroke="${S}"/>
 ${st('M564 222 V326','ba_strip')}
 <rect x="652" y="334" width="82" height="90" fill="#f4f5f7" stroke="${S}"/><path d="M652 334 V424" stroke="#8fc3e6" stroke-width="2.5" stroke-dasharray="6 4"/><circle cx="693" cy="379" r="14" fill="none" stroke="${S}" stroke-dasharray="2 3"/><circle cx="693" cy="379" r="3" fill="${S}"/>
 <rect x="590" y="404" width="34" height="18" rx="3" fill="${F}" stroke="${S}"/><ellipse cx="607" cy="390" rx="13" ry="16" fill="${F}" stroke="${S}"/>
 ${dl(640,290,'ba_dl')}${dl(712,262,'ba_dl')}${dl(624,360,'ba_dl')}
 <!-- wardrobe & foyer -->
 <rect x="30" y="398" width="224" height="26" fill="${F}" stroke="${S}"/><path d="M86 398V424M142 398V424M198 398V424" stroke="${S}"/>
 <rect x="104" y="342" width="72" height="34" rx="10" fill="${F}" stroke="${S}"/>
 <rect x="472" y="404" width="76" height="18" rx="3" fill="${F}" stroke="${S}"/><circle cx="510" cy="380" r="12" fill="none" stroke="${S}"/>
 ${dl(70,360,'e_dl')}${dl(210,360,'e_dl')}${dl(300,360,'e_dl')}${dl(470,360,'e_dl')}
 ${spk(420,190)}${spk(706,214)}
 ${curtain(28,296,12,r.black,5,6,'#5b6470',4,1)}${curtain(304,554,12,r.black,5,6,'#5b6470',4,1)}
 ${curtain(28,296,26,r.sheer,2.5,10,'#9fb3c7',2,.75)}${curtain(304,554,26,r.sheer,2.5,10,'#9fb3c7',2,.75)}
 <path d="${arcP(566,734,11)}" fill="none" stroke="#7a838e" stroke-width="8" opacity="${(.15+shadeC*.85).toFixed(2)}"/>
 </g>
 <path d="M300 83V320M560 95V300M560 360V430M20 320H200M250 320H300M300 320H330M530 320H560M260 320V350M260 400V430" stroke="${W}" stroke-width="4" fill="none"/>
 <path d="M20 140 V430 H740 V140" fill="none" stroke="#f4b942" stroke-width="2"/>
 <path d="M20 140 Q380 20 740 140" fill="none" stroke="${r.balcony?'#ff7a2f':'#8fc3e6'}" stroke-width="2.5" opacity=".9"/>${r.balcony?`<path d="${arcP(452,512,0)}" stroke="#ff7a2f" stroke-width="7" fill="none"/>`:''}
 ${door}${person}
 <text x="36" y="338" class="tl" style="fill:#7a838e">Walk-in wardrobe</text><text x="540" y="406" class="tl" style="fill:#7a838e;font-size:13px" text-anchor="end">Foyer</text>
 ${pill2(218,228,'Bedroom',T2.bed.toFixed(1))}${pill2(462,226,'Living',T2.liv.toFixed(1))}${pill2(604,214,'Bath',T2.bath.toFixed(1))}${pill2(346,350,'Entrance',T2.ent.toFixed(1))}
 <text x="460" y="300" class="tl" style="fill:${r.tv?'#cfe0ff':'#7a838e'}">TV ${r.tv?'on':'off'}</text>
 </svg>`}
const pos=v=>v>=100?'open':v<=0?'closed':v+'% open';
function feedbackHTML(){const r=R(),n=ZONES.filter(([k])=>r.l[k]>0).length;
 return[[n+' of 9 light circuits on',n>0],['Sheers '+pos(r.sheer),r.sheer>0],['Blackout '+pos(r.black),r.black>0],['Bath shade '+pos(r.shade),r.shade>0],[r.tv?'TV on · '+r.src:'TV off',r.tv],[r.music?'Music on · '+r.mzone:'Music off',r.music]]
  .map(([t,o])=>`<span class="fbc ${o?'on':''}">${esc(t)}</span>`).join('')}
/* ---------- panel ---------- */
function rangeEl(id,v,min,max,step){const p=((v-min)/(max-min)*100).toFixed(0);return`<input type="range" id="${id}" min="${min}" max="${max}" step="${step||1}" value="${v}" style="--p:${p}%">`}
function paneHTML(){const r=R(),t=T[r.lang];
 if(r.tab===0)return ZONES.map(([k,n,gp],i)=>`${i===0||ZONES[i-1][2]!==gp?`<div class="h3">${gp}</div>`:''}<div class="row"><label for="z-${k}">${n}</label>${rangeEl('z-'+k,r.l[k],0,100)}<output id="o-${k}">${r.l[k]}%</output></div>`).join('')+
  `<div class="row"><label for="cct">Colour</label>${rangeEl('cct',r.cct,2700,4000,100)}<output id="o-cct">${r.cct}K</output></div>
  <div class="btns"><button class="chip" data-a="allon" type="button">All on</button><button class="chip" data-a="alloff" type="button">All off</button></div>`;
 if(r.tab===1){const a=(r.set-16)/14,ang=-225+270*a,rad=d=>d*Math.PI/180,P=(d,R)=>[85+R*Math.cos(rad(d)),85+R*Math.sin(rad(d))];
  const [x0,y0]=P(-225,70),[x1,y1]=P(ang,70),big=270*a>180?1:0,[kx,ky]=P(ang,70);
  return`<div class="dial"><svg viewBox="0 0 170 170" aria-hidden="true"><path d="M${P(-225,70)} A70 70 0 1 1 ${P(45,70)}" fill="none" stroke="#c9ced5" stroke-width="6" stroke-linecap="round"/><path d="M${x0} ${y0} A70 70 0 ${big} 1 ${x1} ${y1}" fill="none" stroke="#f4b942" stroke-width="6" stroke-linecap="round"/><circle cx="${kx}" cy="${ky}" r="9" fill="#1f2329"/><text x="85" y="92" text-anchor="middle" style="font:500 30px 'Cormorant Garamond',serif;fill:#1f2329">${r.set.toFixed(1)}°</text></svg>
  <div><div class="tbig">${r.act.toFixed(1)}°C</div><div class="tmeta">Room now · humidity ${r.hum}%${r.balcony?' · <span style="color:#ff7a2f">paused, balcony open</span>':''}</div><div class="btns"><button class="pm" data-a="tdown" type="button" aria-label="Cooler">−</button><button class="pm" data-a="tup" type="button" aria-label="Warmer">+</button></div></div></div>
  <div class="h3">Mode</div><div class="seg">${['cool','auto','fan','off'].map(m=>`<button class="chip ${r.mode===m?'on':''}" data-mode="${m}" type="button">${m[0].toUpperCase()+m.slice(1)}</button>`).join('')}</div>
  <div class="h3">Fan speed</div><div class="seg">${['auto','low','medium','high'].map(m=>`<button class="chip ${r.fan===m?'on':''}" data-fan="${m}" type="button">${m[0].toUpperCase()+m.slice(1)}</button>`).join('')}</div>`}
 if(r.tab===2)return[['sheer','Sheer curtains, living & bedroom'],['black','Blackout curtains, living & bedroom'],['shade','Bathroom roller shade']].map(([k,n])=>`<div class="h3">${n}</div><div class="row"><label for="c-${k}">Open</label>${rangeEl('c-'+k,r[k],0,100,5)}<output id="o-c${k}">${r[k]}%</output></div><div class="seg"><button class="chip" data-cur="${k}:100" type="button">Open</button><button class="chip" data-cur="${k}:50" type="button">Half</button><button class="chip" data-cur="${k}:0" type="button">Close</button></div>`).join('')+'<div class="h3" style="margin-top:22px">Curtains close automatically at sleep, and the sheers draw to keep the afternoon sun off the furniture.</div>';
 if(r.tab===3)return`<div class="seg"><button class="chip ${r.tv?'on':''}" data-a="tv" type="button">Television ${r.tv?'on':'off'}</button>${['Hotel TV','Screen casting','Welcome channel','HDMI at desk'].map(s=>`<button class="chip ${r.src===s&&r.tv?'on':''}" data-src="${s}" type="button">${s}</button>`).join('')}</div>
  <div class="row" style="margin-top:10px"><label for="vol">Volume</label>${rangeEl('vol',r.vol,0,100)}<output id="o-vol">${r.vol}</output></div>
  <div class="h3">Music</div><div class="seg"><button class="chip ${r.music?'on':''}" data-a="music" type="button">${r.music?'Playing':'Paused'}</button>${['Living','Bathroom','Whole suite'].map(z=>`<button class="chip ${r.mzone===z?'on':''}" data-mz="${z}" type="button">${z}</button>`).join('')}</div>
  <p class="tmeta" style="margin-top:14px">Now playing · Sentosa evening, the hotel's curated playlist</p>`;
 return`<div class="svc">
  <button class="tog dnd ${r.dnd?'on':''}" data-a="dnd" type="button">${t.dnd}<small>${r.dnd?'On · doorbell silenced':'Off'}</small></button>
  <button class="tog mur ${r.mur?'on':''}" data-a="mur" type="button">Make up room<small>${r.mur?'Requested · housekeeping notified':'Off'}</small></button>
  <button class="tog sos ${r.sos?'on':''}" data-a="sos" type="button">Emergency assistance<small>${r.sos?'Alert sent · help is on the way':'Alerts reception and security now'}</small></button>
  <button class="tog gen" data-req="Laundry pickup requested" type="button">Laundry pickup<small>Valet collects within 20 min</small></button>
  <button class="tog gen" data-req="Butler call from suite" type="button">Call your butler<small>24 hours</small></button>
  <button class="tog gen" data-req="In-suite dining menu opened" type="button">In-suite dining<small>Resort delivery menu</small></button>
  <button class="tog gen" data-req="Wake-up call set for 07:00" type="button">Wake-up call<small>Tomorrow 07:00</small></button></div>`}
function renderPanel(){const r=R(),t=T[r.lang],h=new Date().getHours();
 const g=h<12?t.morning:h<18?t.afternoon:t.evening;
 $('greet').textContent=r.in?(r.lang==='zh'?`${g}，${r.guest.replace(/^(Mr|Ms) /,'')} ${r.guest.startsWith('Mr')?'先生':'女士'}`:`${g}, ${r.guest}`):g;
 $('psub').textContent=`Deluxe Suite 2808 · ${r.occ?'Welcome back':'Suite on standby'}`;
 $('lang').textContent=t.lang;$('qdnd').textContent=t.dnd;$('qdnd').classList.toggle('on',r.dnd);
 $('plan').innerHTML=planSVG('p');$('pfb').innerHTML=feedbackHTML();
 $('scenes').innerHTML=Object.keys(SCENES).map(k=>`<button class="sc ${r.scene===k?'on':''}" data-scene="${k}" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">${SC_ICON[k]}</svg>${t.sc[k]}</button>`).join('');
 $('ptabs').innerHTML=t.tabs.map((n,i)=>`<button class="${r.tab===i?'on':''}" data-tab="${i}" type="button">${n}</button>`).join('');
 $('pane').innerHTML=paneHTML();
 $('idle').hidden=r.in;$('idleT').textContent=now();
 $('toast').hidden=!r.msg;if(r.msg)$('toastT').textContent=r.msg;}

function applyScene(k){const r=R(),s=SCENES[k];r.scene=k;r.l={...s.l};if(s.cct)r.cct=s.cct;if(s.sheer!=null)r.sheer=s.sheer;if(s.black!=null)r.black=s.black;if(s.shade!=null)r.shade=s.shade;r.tv=s.tv;r.music=s.music;if(s.set)r.set=s.set;commit(`${T.en.sc[k]} scene`)}

$('v-suite').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const r=R(),d=b.dataset;
 if(d.scene)return applyScene(d.scene);
 if(d.tab){r.tab=+d.tab;keepTab=r.tab;return renderPanel()}
 if(b.id==='lang'){r.lang=r.lang==='en'?'zh':'en';return commit()}
 if(b.id==='qdnd'||d.a==='dnd'){r.dnd=!r.dnd;if(r.dnd)r.mur=false;return commit(r.dnd?'Do not disturb on':'Do not disturb off')}
 if(b.id==='toastX'){r.msg=null;return commit('Guest read the message')}
 if(d.a==='sos'){if(r.sos)return;r.sos=true;r.msg='Reception and security have been alerted. Help is on the way.';return commit('Emergency assistance pressed in suite')}
 if(d.a==='mur'){r.mur=!r.mur;if(r.mur)r.dnd=false;return commit(r.mur?'Make up room requested':'Make up room cancelled')}
 if(d.a==='allon'){ZONES.forEach(([k])=>r.l[k]=80);r.scene='';return commit('All lights on')}
 if(d.a==='alloff'){ZONES.forEach(([k])=>r.l[k]=0);r.scene='off';return commit('All lights off')}
 if(d.a==='tup'||d.a==='tdown'){r.set=Math.min(28,Math.max(18,r.set+(d.a==='tup'?.5:-.5)));return commit(`Setpoint ${r.set.toFixed(1)}°C`)}
 if(d.mode){r.mode=d.mode;return commit(`Climate mode ${d.mode}`)}
 if(d.fan){r.fan=d.fan;return commit()}
 if(d.cur){const[k,v]=d.cur.split(':');r[k]=+v;return commit(`${k==='sheer'?'Sheers':k==='black'?'Blackouts':'Bath shade'} ${v==='0'?'closed':v==='100'?'opened':'half'}`)}
 if(d.a==='tv'){r.tv=!r.tv;return commit(r.tv?'Television on':'Television off')}
 if(d.src){r.src=d.src;r.tv=true;return commit(`TV source ${d.src}`)}
 if(d.a==='music'){r.music=!r.music;return commit()}
 if(d.mz){r.mzone=d.mz;r.music=true;return commit(`Music in ${d.mz.toLowerCase()}`)}
 if(d.req)return commit(d.req);});
$('v-suite').addEventListener('input',e=>{const el=e.target;if(el.type!=='range')return;const r=R(),v=+el.value;
 el.style.setProperty('--p',((v-el.min)/(el.max-el.min)*100)+'%');
 if(el.id.startsWith('z-')){const k=el.id.slice(2);r.l[k]=v;r.scene='';$('o-'+k).textContent=v+'%'}
 else if(el.id==='cct'){r.cct=v;$('o-cct').textContent=v+'K'}
 else if(el.id.startsWith('c-')){const k=el.id.slice(2);r[k]=v;$('o-c'+k).textContent=v+'%'}
 else if(el.id==='vol'){r.vol=v;$('o-vol').textContent=v}
 $('plan').innerHTML=planSVG('p');$('pfb').innerHTML=feedbackHTML();renderRec();
 document.querySelectorAll('.sc').forEach(b=>b.classList.toggle('on',b.dataset.scene===r.scene));});
$('v-suite').addEventListener('change',e=>{if(e.target.type==='range'){save();renderRec()}});

/* ---------- reception ---------- */
const COL={occ:'var(--occ)',out:'var(--out)',vac:'var(--vac)',arr:'var(--arr)',ooo:'#8a929c'};
const LBL={occ:'Occupied, guest in',out:'Occupied, guest out',vac:'Vacant, eco',arr:'Arrival today',ooo:'Out of order'};
function live(){const r=R(),x=S.hotel.find(q=>q.no===2808);
 Object.assign(x,{st:!r.in?'vac':r.occ?'occ':'out',guest:r.in?r.guest:'',dnd:r.dnd,mur:r.mur,set:r.set,act:r.act,lights:ZONES.filter(([k])=>r.l[k]>0).length,alm:r.balcony?'Balcony door open, fan coil paused':null,type:'Deluxe Suite',live:true});return x}
function flagCol(q){return q.alm?'var(--alm)':q.dnd?'var(--dnd)':q.mur?'var(--mur)':''}
function ringSVG(W,H){const cx=W/2,cy=H/2,Ro=Math.min(W,H)/2-14,Ri=Ro*.5,rooms=S.hotel.filter(q=>q.f===S.floor),n=rooms.length,gap=.035;
 const pt=(a,r)=>[cx+r*Math.cos(a),cy+r*Math.sin(a)].map(v=>v.toFixed(1)).join(' ');
 let s=`<defs><radialGradient id="rc" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef1f4"/><stop offset="1" stop-color="#cfd5dc"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${Ri-10}" fill="url(#rc)" stroke="#c9ced5"/><text x="${cx}" y="${cy-4}" text-anchor="middle" style="font:600 ${Math.max(18,Ro*.13)}px 'Cormorant Garamond',serif;fill:var(--ink)">Floor ${S.floor}</text><text x="${cx}" y="${cy+16}" text-anchor="middle" style="fill:var(--mute)">Lift core</text>`;
 rooms.forEach((q,i)=>{const a0=-Math.PI/2+i*2*Math.PI/n+gap,a1=-Math.PI/2+(i+1)*2*Math.PI/n-gap,am=(a0+a1)/2,sel=q.no===S.sel;
  s+=`<path class="seg-r" data-no="${q.no}" d="M${pt(a0,Ri)} L${pt(a0,Ro)} A${Ro} ${Ro} 0 0 1 ${pt(a1,Ro)} L${pt(a1,Ri)} A${Ri} ${Ri} 0 0 0 ${pt(a0,Ri)}Z" fill="${COL[q.st]}" stroke="${sel?'var(--ink)':'var(--card)'}" stroke-width="${sel?3:2}"><title>Suite ${q.no}</title></path>`;
  const [tx,ty]=pt(am,(Ri+Ro)/2).split(' ');s+=`<text x="${tx}" y="${+ty+5}" text-anchor="middle" style="pointer-events:none;font-weight:600;fill:${q.st==='arr'||q.st==='ooo'?'#fff':q.st==='vac'?'var(--ink)':'#1c2127'}">${q.no}</text>`;
  const fc=flagCol(q);if(fc){const [fx,fy]=pt(am,Ro-12).split(' ');s+=`<circle cx="${fx}" cy="${fy}" r="6" fill="${fc}" stroke="var(--card)" stroke-width="2" style="pointer-events:none"/>`}
  if(q.no===2808){const [lx,ly]=pt(am,Ro+2).split(' ');s+=`<circle cx="${lx}" cy="${ly}" r="5" fill="var(--arr)"><animate attributeName="opacity" values="1;.3;1" dur="1.6s" repeatCount="indefinite"/></circle>`}});
 return s}
const ringBox=$('ring');ringBox.innerHTML='<svg role="img" aria-label="Floor plan of suites around the lift core"></svg>';
const ringSvg=ringBox.firstChild;const drawRing=()=>{ringSvg.innerHTML=ringSVG(ringSvg.clientWidth||400,ringSvg.clientHeight||380)};
const ro=new ResizeObserver(drawRing);ro.observe(ringSvg);
function renderRec(){const r=R();live();const H=S.hotel,cnt=f=>H.filter(f).length;
 $('rnow').textContent=new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+', '+now();
 const k=[['Occupied',cnt(q=>q.st==='occ'||q.st==='out'),'var(--occ)'],['Arrivals',cnt(q=>q.st==='arr'),'var(--arr)'],['Vacant, eco',cnt(q=>q.st==='vac'),'var(--vac)'],['Do not disturb',cnt(q=>q.dnd),'var(--dnd)'],['Make up room',cnt(q=>q.mur),'var(--mur)'],['Alerts',cnt(q=>q.alm),'var(--alm)']];
 $('kpis').innerHTML=k.map(([n,v,c])=>`<div class="kpi"><b>${v}</b><span><i style="background:${c}"></i>${n}</span></div>`).join('');
 const floors=[...new Set(H.map(q=>q.f))].sort((a,b)=>b-a);
 $('tower').innerHTML=floors.map(f=>`<button class="fl ${f===S.floor?'on':''}" data-fl="${f}" type="button" aria-label="Floor ${f}"><em>${f}</em><span class="cells">${H.filter(q=>q.f===f).map(q=>`<i class="${flagCol(q)?'f':''}" style="background:${COL[q.st]};--fc:${flagCol(q)}"></i>`).join('')}</span></button>`).join('');
 const fr=H.filter(q=>q.f===S.floor);
 $('fhead').innerHTML=`<b>Floor ${S.floor}</b><span>${fr.filter(q=>q.st==='occ'||q.st==='out').length} of ${fr.length} occupied · tap a suite</span>`;
 drawRing();
 $('legend').innerHTML=Object.keys(LBL).map(s=>`<span><i style="background:${COL[s]}"></i>${LBL[s]}</span>`).join('')+'<span><i style="background:var(--dnd);border-radius:50%"></i>Do not disturb</span><span><i style="background:var(--mur);border-radius:50%"></i>Make up room</span><span><i style="background:var(--alm);border-radius:50%"></i>Alert</span>';
 const q=H.find(x=>x.no===S.sel)||H[0],isL=q.no===2808;
 const st=`${q.lights} lighting circuits on`;
 $('detail').innerHTML=`<h2>Suite ${q.no}</h2><div>${isL?'<span class="live">● Live link to the demo panel</span>':''}</div>
  <div style="margin:6px 0">${`<span class="badge" style="background:${COL[q.st]};color:${q.st==='arr'||q.st==='ooo'?'#fff':q.st==='vac'?'var(--ink)':'#1c2127'}">${LBL[q.st]}</span>`}${q.dnd?'<span class="badge" style="background:var(--dnd)">Do not disturb</span>':''}${q.mur?'<span class="badge" style="background:var(--mur)">Make up room</span>':''}</div>
  <dl class="dt"><dt>Type</dt><dd>${esc(q.type)}</dd><dt>Guest</dt><dd>${esc(q.guest)||'None'}</dd><dt>Presence</dt><dd>${q.st==='occ'?'Guest in suite':q.st==='out'?'Vacant, setback':'No guest'}</dd>
  <dt>Temperature</dt><dd>${isL?`${r.act.toFixed(1)}° · set ${r.set.toFixed(1)}°`:`set ${q.set.toFixed(1)}°`}</dd><dt>Lighting</dt><dd>${isL?ZONES.filter(([k])=>r.l[k]>0).length+' of 9 circuits on':st}</dd>${isL?`<dt>Entertainment</dt><dd>${r.tv?'TV on, '+esc(r.src):'TV off'}${r.music?', music':''}</dd><dt>Scene</dt><dd>${r.scene?T.en.sc[r.scene]||'Custom':'Custom'}</dd>`:''}
  ${q.alm?`<dt>Alert</dt><dd style="color:var(--alm)">${esc(q.alm)}</dd>`:''}</dl>
  <div class="acts">${q.st==='vac'||q.st==='arr'?`<button class="rb p" data-ra="in" type="button">PMS check-in</button>`:`<button class="rb p" data-ra="outc" type="button">PMS check-out</button>`}
  <button class="rb" data-ra="tdown" type="button">Setpoint −</button><button class="rb" data-ra="tup" type="button">Setpoint +</button>
  <button class="rb" data-ra="loff" type="button">All lights off</button>${q.mur?'<button class="rb" data-ra="clean" type="button">Mark cleaned</button>':''}${q.alm?'<button class="rb" data-ra="ack" type="button">Acknowledge alert</button>':''}
  ${isL&&r.in?'<button class="rb" data-ra="msg" type="button">Send welcome message</button>':''}</div>`;
 {const on=R().in;$('livec').innerHTML=`<div class="mini">${planSVG('r')}</div><div><h2>Suite 2808 · live room feedback</h2><p class="live" style="margin:0 0 8px">● Updates as the guest uses the panel</p>${on?`<div class="rfb fb" style="margin-top:0">${feedbackHTML()}</div><div class="circ">${ZONES.map(([k,n,gp])=>`<div><span>${gp==='Living room'?'Living':gp} · ${n.toLowerCase()}</span><i><b style="width:${r.l[k]}%"></b></i><span>${r.l[k]}%</span></div>`).join('')}</div><dl class="dt"><dt>Climate</dt><dd>${r.act.toFixed(1)}° now · set ${r.set.toFixed(1)}° · ${r.mode}</dd><dt>Scene</dt><dd>${r.scene?T.en.sc[r.scene]:'Custom'}</dd><dt>Guest</dt><dd>${esc(r.guest)} · ${r.occ?'in suite':'out'}</dd></dl>`:'<p class="empty">Suite checked out, in eco mode. Use PMS check-in to prepare it for the next guest.</p>'}</div>`}
 const seen=renderRec.seen||0;
 $('log').innerHTML=S.log.slice(0,25).map(e=>`<li class="${(e.n||0)>seen?'new':''}"><time>${esc(e.t)}</time><b>${esc(e.r)}</b><span>${esc(e.x)}</span></li>`).join('')||'<li class="empty">No events yet</li>';
 renderRec.seen=Date.now();
 const hk=H.filter(x=>x.mur||(x.st==='vac'&&x.f%5===0));
 $('hk').innerHTML=hk.map(x=>`<li><time>${x.mur?'MUR':'Vacant'}</time><b>${x.no}</b><span>${x.mur?'Make up room requested':'Vacant clean due'}${x.dnd?' · DND':''}</span></li>`).join('')||'<li class="empty">Nothing waiting</li>';
 $('alerts').innerHTML=H.filter(x=>x.alm).map(x=>`<li><time>${x.no===2808?'Live':'Open'}</time><b>${x.no}</b><span>${esc(x.alm)}</span></li>`).join('')||'<li class="empty">All systems normal</li>';}
$('v-rec').addEventListener('click',e=>{const t=e.target.closest('[data-fl],[data-no],[data-ra]');if(!t)return;const d=t.dataset;
 if(d.fl){S.floor=+d.fl;S.sel=S.hotel.find(q=>q.f===S.floor).no;return renderRec()}
 if(d.no){S.sel=+d.no;return renderRec()}
 const q=S.hotel.find(x=>x.no===S.sel),r=R(),isL=q.no===2808;
 if(isL){
  if(d.ra==='in'){Object.assign(r,{in:true,occ:false,guest:'Ms Laurent',set:22.5,sheer:100,black:100,mur:false,dnd:false,scene:'off'});ZONES.forEach(([k])=>r.l[k]=0);return commit('PMS check-in Ms Laurent · suite pre-cooled to 22.5°, curtains open')}
  if(d.ra==='outc'){Object.assign(r,{in:false,occ:false,guest:'',set:26,tv:false,music:false,dnd:false,mur:true,sheer:0,black:100,shade:50,scene:'off',msg:null});ZONES.forEach(([k])=>r.l[k]=0);return commit('PMS check-out · eco mode 26°, sheers closed, housekeeping notified')}
  if(d.ra==='tup'||d.ra==='tdown'){r.set=Math.min(28,Math.max(18,r.set+(d.ra==='tup'?.5:-.5)));return commit(`Reception set ${r.set.toFixed(1)}°C`)}
  if(d.ra==='loff'){ZONES.forEach(([k])=>r.l[k]=0);r.scene='off';return commit('Reception switched all lights off')}
  if(d.ra==='clean'){r.mur=false;return commit('Housekeeping: suite cleaned')}
  if(d.ra==='ack'){r.balcony=false;return commit('Alert acknowledged')}
  if(d.ra==='msg'){r.msg=`Welcome to Crockfords Tower, ${r.guest}. Your butler, Daniel, is at your service 24 hours. Dial 0 or tap Services.`;return commit('Welcome message sent to panel')}
 }else{
  if(d.ra==='in'){Object.assign(q,{st:'out',guest:'Mr '+NAMES[q.no%NAMES.length],set:22.5});log(q.no,'PMS check-in · suite prepared')}
  if(d.ra==='outc'){Object.assign(q,{st:'vac',guest:'',dnd:false,mur:true,lights:0,set:26});log(q.no,'PMS check-out · eco mode, housekeeping notified')}
  if(d.ra==='tup'||d.ra==='tdown'){q.set=Math.min(28,Math.max(18,q.set+(d.ra==='tup'?.5:-.5)));log(q.no,`Reception set ${q.set.toFixed(1)}°C`)}
  if(d.ra==='loff'){q.lights=0;log(q.no,'Reception switched all lights off')}
  if(d.ra==='clean'){q.mur=false;log(q.no,'Housekeeping: suite cleaned')}
  if(d.ra==='ack'){q.alm=null;log(q.no,'Alert acknowledged')}
  save();renderAll()}});

/* ---------- presenter ---------- */
document.querySelector('.dock').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const r=R(),d=b.dataset.d;
 if(d==='sos'){r.sos=true;r.msg='Reception and security have been alerted. Help is on the way.';return commit('Emergency assistance pressed in bathroom')}
 if(d==='fault'||d==='req')return randomEvent(d==='fault'?'fault':'request');
 if(d==='reset'){S={room:freshRoom(),hotel:freshHotel(),log:freshLog(),notes:freshNotes(),staff:freshStaff(),sel:2808,floor:28};log(2808,'Demo reset');save();return renderAll()}
 if(!r.in){Object.assign(r,{in:true,guest:'Ms Laurent'})}
 if(d==='in'){r.occ=true;r.doorOpen=true;r.set=22.5;if(ZONES.every(([k])=>r.l[k]===0)){r.l={...SCENES.welcome.l};r.scene='welcome'}commit('Door opened, presence detected · welcome scene');setTimeout(()=>{r.doorOpen=false;save();renderAll()},2500)}
 if(d==='out'){r.occ=false;ZONES.forEach(([k])=>r.l[k]=0);r.tv=false;r.music=false;r.set=25;r.scene='off';commit('No presence for 20 min · lights off, setback to 25°')}
 if(d==='balc'){r.balcony=!r.balcony;commit(r.balcony?'Balcony door open · fan coil paused':'Balcony door closed · climate resumed')}
 if(d==='mur'){r.mur=true;r.dnd=false;commit('Make up room requested')}});

/* ---------- staff ---------- */
const ROLES={hk:['Housekeeping','#f4b942','Make up room, vacant cleans, turndown, laundry and amenity requests','Make up room · laundry · towels'],
 bt:['Butler','#3b8cff','Guest calls, in-suite dining, special requests, first response with security','Butler calls · dining · guest requests · emergencies'],
 mt:['Maintenance','#ff7a2f','Lighting, curtain, AV and HVAC faults, preventive checks, work orders','All faults and system alerts'],
 sc:['Security','#e3405f','Emergency response, balcony and door alerts, night patrols','Emergencies · door and balcony alerts'],
 fo:['Front office','#16c7b0','Check-in and check-out, PMS, guest calls to reception','Arrivals · departures · guest calls'],
 dm:['Duty manager','#2a2f36','Oversees all sections, escalations and VIP arrivals','Escalations · all emergencies']};
const AREAS={all:['Whole tower',20,37],a:['Floors 20–25',20,25],b:['Floors 26–31',26,31],c:['Floors 32–37',32,37],pub:['Lobby & public areas',0,0]};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const pat=(sh,off)=>DAYS.map((_,i)=>off.includes(i)?'O':sh);
function freshStaff(){let id=1;return[['Siti Rahman','hk','a','M',[5,6],'4101'],['Arjun Nair','hk','b','M',[0,1],'4102'],['Mei Ling Tan','hk','c','M',[2,3],'4103'],['Nur Aisyah','hk','all','A',[2,3],'4104'],['Ahmad Yusof','hk','all','A',[5,6],'4106'],['Lina Wong','hk','all','M',[4,5],'4107'],['Rizal Hamid','hk','all','N',[0,6],'4105'],
 ['Daniel Koh','bt','b','M',[5,6],'4201'],['Priya Menon','bt','a','A',[2,3],'4202'],['Marco Ferri','bt','all','A',[0,1],'4203'],['Sofia Lim','bt','all','M',[2,3],'4205'],['Hui Min Ong','bt','all','N',[2,3],'4204'],
 ['Wei Jie Lim','mt','all','M',[5,6],'4301'],['Kumar Selvam','mt','all','A',[0,1],'4302'],['Aaron Goh','mt','all','N',[3,4],'4303'],
 ['Farah Aziz','sc','all','M',[1,2],'4401'],['Ravi Das','sc','all','A',[5,6],'4402'],['Jonas Weber','sc','all','N',[0,1],'4403'],
 ['Hannah Lee','fo','pub','M',[2,3],'4001'],['Jonathan Ong','dm','all','A',[4,5],'4000']].map(([name,role,area,sh,off,ext])=>({id:id++,name,role,area,week:pat(sh,off),ext}))}
const todayI=()=>(new Date().getDay()+6)%7,curSh=()=>{const h=new Date().getHours();return h>=7&&h<15?'M':h>=15&&h<23?'A':'N'};
const onShift=st=>st.week[todayI()]===curSh();
const covers=(st,f)=>{const a=AREAS[st.area];return st.area==='all'||(f>=a[1]&&f<=a[2])};
function routeRole(n){return n.type==='emergency'?'sc':n.type==='fault'?'mt':/Make up|Laundry|towels|clean/i.test(n.x)?'hk':'bt'}
function pickStaff(n){const role=routeRole(n),f=Math.floor(+n.r/100),L=S.staff.filter(x=>x.role===role);
 return L.find(x=>onShift(x)&&covers(x,f)&&x.area!=='all')||L.find(x=>onShift(x)&&covers(x,f))||L.find(onShift)||L[0]}
if(!S.staff)S.staff=freshStaff();
let editId=null;
function renderAdmin(){if(!S.staff)return;const st=S.staff,ti=todayI();
 const onN=r=>st.filter(x=>(!r||x.role===r)&&onShift(x)).length;
 $('akpi').innerHTML=[['On shift now',onN(),'#0a7d6f'],['Housekeeping',onN('hk'),ROLES.hk[1]],['Butlers',onN('bt'),ROLES.bt[1]],['Maintenance',onN('mt'),ROLES.mt[1]],['Security',onN('sc'),ROLES.sc[1]],['Total staff',st.length,'#8a929c']].map(([n,v,c])=>`<div class="kpi"><b>${v}</b><span><i style="background:${c}"></i>${n}</span></div>`).join('');
 const chip=r=>`<span class="chipr"><i style="background:${ROLES[r][1]}"></i>${ROLES[r][0]}</span>`;
 const shN={M:'Morning 07–15',A:'Afternoon 15–23',N:'Night 23–07',O:'Off'};
 $('stbl').innerHTML=`<thead><tr><th>Name</th><th>Role</th><th>Section</th><th>Today</th><th>Status</th><th></th></tr></thead><tbody>${st.map(x=>`<tr class="${editId===x.id?'sel':''}"><td><b style="font-weight:500">${esc(x.name)}</b><br><small style="color:var(--mute)">Ext ${esc(x.ext)}</small></td><td>${chip(x.role)}</td><td>${AREAS[x.area][0]}</td><td style="white-space:nowrap">${shN[x.week[ti]]}</td><td>${onShift(x)?'<span class="on-s">● On shift</span>':'<span class="off-s">Off now</span>'}</td><td><button class="ack" data-ed="${x.id}" type="button">Edit</button></td></tr>`).join('')}</tbody>`;
 $('roster').innerHTML=`<thead><tr><th>Staff</th>${DAYS.map((d,i)=>`<th class="${i===ti?'today':''}">${d}${i===ti?' · today':''}</th>`).join('')}</tr></thead><tbody>${st.map(x=>`<tr><td>${esc(x.name)} <small style="color:var(--mute)">· ${ROLES[x.role][0]}</small></td>${x.week.map((v,i)=>`<td><button class="sh ${v} ${i===ti?'today-col':''}" data-rs="${x.id}:${i}" type="button" aria-label="${esc(x.name)} ${DAYS[i]} ${shN[v]}">${v==='O'?'Off':v}</button></td>`).join('')}</tr>`).join('')}</tbody>`;
 const cr=['hk','bt','mt','sc'];
 $('cover').innerHTML=`<thead><tr><th>Section</th>${cr.map(r=>`<th>${ROLES[r][0]}</th>`).join('')}</tr></thead><tbody>${['a','b','c'].map(a=>`<tr><td style="white-space:nowrap">${AREAS[a][0]}</td>${cr.map(r=>{const L=st.filter(x=>x.role===r&&onShift(x)&&covers(x,AREAS[a][1]));return`<td>${L.length?L.map(x=>esc(x.name.split(' ')[0])).join(', '):'<span class="gap">No cover</span>'}</td>`}).join('')}</tr>`).join('')}</tbody>`;
 $('roles').innerHTML=Object.entries(ROLES).map(([k,v])=>`<div class="role"><i style="background:${v[1]}"></i><div><b style="font-weight:600">${v[0]}</b> · ${st.filter(x=>x.role===k).length} staff<small>${v[2]}</small><small>Receives: ${v[3]}</small></div></div>`).join('');
 if(!$('sfRole').options.length){$('sfRole').innerHTML=Object.entries(ROLES).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('');$('sfArea').innerHTML=Object.entries(AREAS).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}}
function editStaff(id){editId=id;const x=S.staff.find(q=>q.id===id);$('sfH').textContent=x?'Edit staff member':'Add staff member';
 $('sfName').value=x?x.name:'';$('sfRole').value=x?x.role:'hk';$('sfArea').value=x?x.area:'a';$('sfShift').value=x?(x.week.find(v=>v!=='O')||'M'):'M';$('sfExt').value=x?x.ext:'';
 $('sfSave').textContent=x?'Save changes':'Add staff member';$('sfCancel').hidden=!x;$('sfDel').hidden=!x;renderAdmin()}
$('sform').addEventListener('submit',e=>{e.preventDefault();const name=$('sfName').value.trim();if(!name)return;
 const v={name,role:$('sfRole').value,area:$('sfArea').value,ext:$('sfExt').value.trim()||'—'},sh=$('sfShift').value;
 if(editId){const x=S.staff.find(q=>q.id===editId);const old=x.week.find(w=>w!=='O');Object.assign(x,v);if(old!==sh)x.week=x.week.map(w=>w==='O'?'O':sh);log('Admin',`${name} updated`)}
 else{S.staff.push({id:Math.max(0,...S.staff.map(q=>q.id))+1,...v,week:pat(sh,[5,6])});log('Admin',`${name} added as ${ROLES[v.role][0]}`)}
 save();editStaff(null)});
$('sfCancel').addEventListener('click',()=>editStaff(null));
$('sfDel').addEventListener('click',()=>{const x=S.staff.find(q=>q.id===editId);if(x){S.staff=S.staff.filter(q=>q.id!==editId);log('Admin',`${x.name} removed`)}save();editStaff(null)});
$('v-admin').addEventListener('click',e=>{const b=e.target.closest('[data-ed],[data-rs]');if(!b)return;
 if(b.dataset.ed)return editStaff(+b.dataset.ed);
 const[id,i]=b.dataset.rs.split(':').map(Number),x=S.staff.find(q=>q.id===id),cyc={M:'A',A:'N',N:'O',O:'M'};x.week[i]=cyc[x.week[i]];save();renderAdmin()});

/* ---------- notifications ---------- */
let nOpen=false,nF='all',lastToast=Math.max(0,...S.notes.map(n=>n.id));
function randomEvent(type){const pool=S.hotel.filter(q=>(q.st==='occ'||q.st==='out')&&q.no!==2808),q=pool[Math.floor(Math.random()*pool.length)];
 const x=type==='fault'?FAULTS[Math.floor(Math.random()*FAULTS.length)]:type==='request'?REQS[Math.floor(Math.random()*REQS.length)]:`Setpoint changed to ${(20+Math.round(Math.random()*8)/2).toFixed(1)}°C`;
 if(type==='fault')q.alm=x;if(/Make up room/.test(x))q.mur=true;
 log(q.no,x);notify(q.no,type,x);save();renderAll()}
function renderBell(){const N=S.notes,un=N.filter(n=>!n.read).length,sos=N.some(n=>n.type==='emergency'&&!n.ack);
 $('bellN').hidden=!un;$('bellN').textContent=un>99?'99+':un;$('bell').classList.toggle('sos',sos);
 const cnt=t=>N.filter(n=>t==='all'||n.type===t).length;
 const list=N.filter(n=>nF==='all'||n.type===nF);
 $('npanel').hidden=!nOpen;
 if(nOpen)$('npanel').innerHTML=`<div class="nh"><b>Notifications</b><button class="ack" data-n="readall" type="button">Mark all read</button></div>
  <div class="nf">${[['all','All'],['emergency','Emergencies'],['request','Requests'],['fault','Faults'],['info','Updates']].map(([k,l])=>`<button class="${nF===k?'on':''}" data-nf="${k}" type="button">${l} ${cnt(k)}</button>`).join('')}</div>
  <ul class="nl">${list.map(n=>`<li class="ni ${n.type} ${n.read?'':'unread'} ${n.ack?'':'unack'}"><i style="background:${NT[n.type][1]}"></i><div><span class="ty" style="color:${n.type==='emergency'?'#b0213e':'#14181d'}">${NT[n.type][0]}</span> · Suite ${esc(n.r)}<small>${esc(n.t)} · ${esc(n.x)}</small>${!n.ack&&n.type!=='info'&&S.staff?(()=>{const w=pickStaff(n);return w?`<small>Routes to ${esc(w.name)}, ${ROLES[w.role][0]}${onShift(w)?'':' (off shift)'}</small>`:''})():''}</div>${n.type==='info'?'':n.ack?`<span class="ack done">${n.to?'Sent · '+esc(n.to.split(' ')[0]):'Handled'}</span>`:`<button class="ack" data-n="${n.id}" type="button">${n.type==='emergency'?'Respond':n.type==='fault'?'Send engineer':'Assign'}</button>`}</li>`).join('')||'<li class="empty" style="padding:10px 4px">Nothing here</li>'}</ul>`;
 const fresh=N.filter(n=>n.id>lastToast&&n.type!=='info');
 if(fresh.length){lastToast=Math.max(...N.map(n=>n.id));fresh.slice(0,3).reverse().forEach(n=>toastN(n))}}
function toastN(n){const el=document.createElement('div');el.className='nt '+n.type;
 el.innerHTML=`<i style="background:${NT[n.type][1]}"></i><div><b>${NT[n.type][0]} · Suite ${esc(n.r)}</b><br>${esc(n.x)}</div><button type="button" data-tn="${n.id}">${n.type==='emergency'?'Respond':'View'}</button>`;
 $('ntoasts').prepend(el);setTimeout(()=>el.remove(),n.type==='emergency'?20000:8000)}
function ackNote(id){const n=S.notes.find(x=>String(x.id)===String(id));if(!n)return;n.ack=true;n.read=true;const who=pickStaff(n);n.to=who?who.name:'';const whoT=who?` → ${who.name} (${ROLES[who.role][0]}, ext ${who.ext})`:'';
 if(n.type==='emergency'&&n.r==='2808'){R().sos=false;R().msg='Reception has received your call. Our team is on the way to your suite.';log(2808,'Emergency acknowledged'+whoT)}
 else if(n.type==='fault'){const q=S.hotel.find(x=>String(x.no)===n.r);if(q&&q.alm===n.x)q.alm=null;log(n.r,'Engineer dispatched: '+n.x+whoT)}
 else log(n.r,'Request assigned'+whoT);save();renderAll()}
$('bell').addEventListener('click',()=>{nOpen=!nOpen;if(nOpen){S.notes.forEach(n=>n.read=true);save()}renderBell()});
$('npanel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.nf){nF=b.dataset.nf;return renderBell()}
 if(b.dataset.n==='readall'){S.notes.forEach(n=>n.read=true);save();return renderBell()}
 if(b.dataset.n)ackNote(b.dataset.n)});
$('ntoasts').addEventListener('click',e=>{const b=e.target.closest('[data-tn]');if(!b)return;const n=S.notes.find(x=>String(x.id)===b.dataset.tn);
 b.closest('.nt').remove();if(n&&n.type==='emergency')return ackNote(n.id);
 nOpen=true;nF=n?n.type:'all';if(location.hash!=='#split')location.hash='#reception';renderBell()});
setInterval(()=>{if(document.visibilityState==='visible'&&document.hasFocus()&&Math.random()<.6){const x=Math.random();randomEvent(x<.55?'request':x<.8?'info':'fault')}},40000);

/* ---------- views & loop ---------- */
function setView(){const v=['suite','rc','reception','split','admin'].includes(location.hash.slice(1))?location.hash.slice(1):'suite';document.body.dataset.v=v;document.querySelectorAll('.views a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));requestAnimationFrame(drawRing)}
window.addEventListener('hashchange',setView);
function renderAll(){R().tab=keepTab;renderPanel();renderRec();renderBell();renderAdmin();if(window.APP&&window.APP.renderRC)window.APP.renderRC()}
setInterval(()=>{const r=R();$('clock').textContent=now();
 if(r.mode!=='off'&&!r.balcony&&r.in){const d=r.set-r.act;if(Math.abs(d)>.05){r.act=+(r.act+Math.sign(d)*.1).toFixed(1);if(document.activeElement?.type!=='range'){$('plan').innerHTML=planSVG('p');$('pfb').innerHTML=feedbackHTML();if(r.tab===1)$('pane').innerHTML=paneHTML()}}}
 else if(r.balcony&&r.act<29){r.act=+(r.act+.1).toFixed(1)}},2000);
setView();renderAll();$('clock').textContent=now();

window.APP={T,$,esc,S:()=>S,R,commit,applyScene,ZONES,SCENES,planSVG,renderAll};
}
