/* v0.9.4 — organic five-node layout with a collapsible compact menu. */
'use strict';
(()=>{
 const skip=document.querySelector('.skip-content'),main=document.getElementById('contenido');
 if(skip&&main)skip.addEventListener('click',event=>{event.preventDefault();main.focus({preventScroll:true});main.scrollIntoView({block:'start',behavior:'instant'});});
 const map=document.querySelector('.navmap'),svg=map.querySelector('svg');
 const links=[...map.querySelectorAll('.navlink')].sort((a,b)=>Number(a.dataset.navIndex)-Number(b.dataset.navIndex));
 const dots=[...map.querySelectorAll('.nav-nodes circle')],body=document.querySelector('.page-body');
 const pageActive=links.findIndex(a=>a.classList.contains('selected'));
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const compactMedia=matchMedia('(max-width:900px), (max-height:520px)');
 const compact=()=>compactMedia.matches;
 const sidebar=map.closest('.sidebar');
 const toggle=document.createElement('button');
 toggle.type='button';toggle.className='menu-toggle';
 const controlled=[map,...sidebar.querySelectorAll('.personal,.contact')];
 controlled.forEach((el,i)=>{if(!el.id)el.id='compact-menu-part-'+i});
 toggle.setAttribute('aria-controls',controlled.map(el=>el.id).join(' '));
 let collapsed=false;
 function updateToggle(){
  const closed=compact()&&collapsed;
  sidebar.classList.toggle('menu-collapsed',closed);
  toggle.setAttribute('aria-expanded',String(!closed));
  toggle.textContent=document.documentElement.lang==='en'?(closed?'Open menu +':'Close menu −'):(closed?'Abrir menú +':'Cerrar menú −');
 }
 sidebar.insertBefore(toggle,map);updateToggle();
 const all=links.map((_,i)=>i),order=n=>n<0?all:[n,...all.filter(i=>i!==n)];
 let active=pageActive,frame=0,sequence=0,positions=[],width=0,height=0,isCompact=false;
 function measure(){width=map.clientWidth;height=map.clientHeight;isCompact=compact();svg.setAttribute('viewBox',`0 0 ${width} ${height}`)}
 function targets(n){const o=order(n);return links.map((_,i)=>{const row=o.indexOf(i);return isCompact?[[15,22],[23,66],[16,110],[24,154],[15,198]][row]:[[12,26],[27,83],[15,140],[26,197],[13,261]].map(([x,y])=>[x,26+(y-26)*(height-65)/235])[row]})}
 const line=(id,d)=>map.querySelector('#'+id).setAttribute('d',d);
 function draw(p,energy=0){
  const endX=x=>isCompact?40:x+12, labelX=x=>isCompact?44:x+15;
  p.forEach(([x,y],i)=>{
   links[i].style.left=`${labelX(x)}px`;links[i].style.top=`${y}px`;
   // Fixed column widths prevent changing line breaks while the links travel.
   links[i].style.width=`${isCompact?Math.max(0,width-44):Math.max(80,width-44)}px`;
   dots[i].setAttribute('cx',x);dots[i].setAttribute('cy',y);dots[i].setAttribute('r',i===active?3.7:2.4);
   line('nav-stem-'+i,`M ${x} ${y} L ${endX(x)} ${y}`);
  });
  const [a,b,c,d,e]=p,bend=energy*(isCompact?6:14);
  // Bound every compact cubic control point to the left corridor.
  const cx=x=>isCompact?Math.max(4,Math.min(34,x)):x;
  const f=(u,v,k)=>{const dx=v[0]-u[0],dy=v[1]-u[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;return `C ${cx(u[0]+dx*.35+nx*k)} ${u[1]+dy*.35+ny*k} ${cx(u[0]+dx*.72-nx*k)} ${u[1]+dy*.72-ny*k} ${v[0]} ${v[1]}`};
  const scale=isCompact?.65:1,curve=(u,v,k)=>f(u,v,k*scale+Math.sign(k)*bend);
  line('nav-main',`M ${a.join(' ')} ${curve(a,b,18)} ${curve(b,c,-23)} ${curve(c,d,18)} ${curve(d,e,-19)}`);
  line('nav-dash',`M ${b.join(' ')} ${curve(b,e,30)} ${curve(e,a,-24)} ${curve(a,c,25)}`);
  line('nav-pale',`M ${e.join(' ')} ${curve(e,c,-25)} ${curve(c,a,30)} ${curve(a,b,-18)}`);
  line('nav-loop',`M ${a.join(' ')} ${curve(a,d,26)} ${curve(d,b,-32)} ${curve(b,a,17)}`);
  line('nav-loop2',`M ${b.join(' ')} ${curve(b,e,-27)} ${curve(e,c,22)} ${curve(c,b,-19)}`);
  const blue=map.querySelector('#nav-blue');blue.setAttribute('opacity',active<0?0:1);
  const node=p[active<0?0:active];line('nav-blue',`M ${node[0]} ${node[1]} L ${endX(node[0])} ${node[1]}`);
  const marks=map.querySelector('.nav-marks').children;
  [[a,b],[c,d],[d,e]].forEach(([u,v],i)=>{marks[i].setAttribute('x',Math.max(1,(u[0]+v[0])/2-7));marks[i].setAttribute('y',(u[1]+v[1])/2)});
 }
 function style(n){links.forEach((a,i)=>a.classList.toggle('selected',i===n))}
 function reset(){cancelAnimationFrame(frame);sequence++;active=pageActive;style(active);body.classList.remove('leaving');if(compact()&&collapsed)return;measure();positions=targets(active);draw(positions)}
 function select(n){
  if(n===active)return;
  cancelAnimationFrame(frame);const seq=++sequence,from=positions.map(p=>p.slice());active=n;style(n);body.classList.remove('leaving');
  const to=targets(n),start=performance.now(),duration=880,amp=isCompact?5:10;
  function tick(now){if(seq!==sequence)return;const t=Math.min(1,Math.max(0,(now-start)/duration)),s=t*t*(3-2*t),arc=Math.sin(Math.PI*t),ripple=Math.sin(2*Math.PI*t)*arc;
   positions=from.map((p,i)=>[p[0]+(to[i][0]-p[0])*s+(i===n?-amp:amp*.6)*arc+2*ripple,p[1]+(to[i][1]-p[1])*s+Math.sign(to[i][1]-p[1])*4*ripple]);
   draw(positions,arc);if(n!==pageActive&&t>=.72)body.classList.add('leaving');
   if(t<1)frame=requestAnimationFrame(tick);else if(n!==pageActive)location.assign(links[n].href);
  }frame=requestAnimationFrame(tick);
 }
 links.forEach((a,i)=>a.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.detail===0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||reduced()||i===pageActive||i===active)return;event.preventDefault();select(i)}));
 toggle.addEventListener('click',()=>{collapsed=!collapsed;updateToggle();reset()});
 function onLayoutChange(){updateToggle();reset()}
 if(compactMedia.addEventListener)compactMedia.addEventListener('change',onLayoutChange);else compactMedia.addListener(onLayoutChange);
 map.classList.add('enhanced');reset();window.addEventListener('pageshow',onLayoutChange);
 if('ResizeObserver' in window)new ResizeObserver(()=>{if(!(compact()&&collapsed)&&(map.clientWidth!==width||map.clientHeight!==height||isCompact!==compact()))reset()}).observe(map);else window.addEventListener('resize',onLayoutChange);
})();

/* Desktop navigation: session collapse, explicit persistent pin and keyboard recovery. */
(()=>{
 const shell=document.querySelector('.interior'),sidebar=shell?.querySelector('.sidebar'),rail=shell?.querySelector('.desktop-rail'),pin=sidebar?.querySelector('.desktop-pin');
 if(!shell||!sidebar||!rail||!pin)return;
 const desktop=matchMedia('(min-width:901px) and (min-height:521px)');
 const hover=matchMedia('(hover:hover) and (pointer:fine)');
 const en=document.documentElement.lang==='en';
 const get=(store,key)=>{try{return window[store].getItem(key)}catch{return null}};
 const put=(store,key,value)=>{try{window[store].setItem(key,value)}catch{}};
 let pinned=get('localStorage','dmp-nav-pin')==='1',seen=get('sessionStorage','dmp-nav-seen')==='1',open=true,timer=0,initial=false;
 const stop=()=>clearTimeout(timer);
 function render(){
  const enabled=desktop.matches,layout=enabled&&!pinned&&!initial,closed=layout&&!open;
  shell.classList.toggle('desktop-nav',enabled);shell.classList.toggle('rail-layout',layout);shell.classList.toggle('rail-closed',closed);
  rail.hidden=!layout;pin.hidden=!enabled;sidebar.inert=closed;
  rail.setAttribute('aria-expanded',String(enabled&&open));pin.setAttribute('aria-pressed',String(pinned));
  pin.querySelector('span').textContent=pinned?(en?'Unpin menu':'Desfijar menú'):(en?'Pin menu':'Fijar menú');
 }
 function busy(){return (sidebar.contains(document.activeElement)||rail===document.activeElement)||(hover.matches&&(sidebar.matches(':hover')||(!rail.hidden&&rail.matches(':hover'))))}
 function close(force=false){if(!desktop.matches||pinned||(!force&&busy()))return;stop();initial=false;seen=true;put('sessionStorage','dmp-nav-seen','1');open=false;render()}
 function schedule(ms){stop();if(desktop.matches&&!pinned)timer=setTimeout(()=>{if(busy())return;close()},ms)}
 function reveal(){if(!desktop.matches)return;stop();open=true;render()}
 function configure(){stop();initial=desktop.matches&&!pinned&&!seen;open=!desktop.matches||pinned||initial;render();if(initial)schedule(5000)}
 rail.addEventListener('pointerenter',()=>{if(hover.matches)reveal()});
 rail.addEventListener('pointerleave',()=>schedule(450));
 rail.addEventListener('focusout',()=>schedule(450));
 rail.addEventListener('click',()=>{reveal();sidebar.querySelector('.home')?.focus({preventScroll:true})});
 sidebar.addEventListener('pointerenter',()=>{if(hover.matches)stop()});
 sidebar.addEventListener('pointerleave',()=>schedule(initial?5000:450));
 sidebar.addEventListener('focusin',stop);
 sidebar.addEventListener('focusout',()=>schedule(initial?5000:450));
 pin.addEventListener('click',()=>{pinned=!pinned;put('localStorage','dmp-nav-pin',pinned?'1':'0');initial=false;open=true;seen=true;put('sessionStorage','dmp-nav-seen','1');render();if(!pinned)schedule(5000)});
 document.addEventListener('focusin',e=>{if(desktop.matches&&!pinned&&open&&!initial&&!sidebar.contains(e.target)&&e.target!==rail)close(true)});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!desktop.matches||pinned||!open||!sidebar.contains(document.activeElement))return;e.preventDefault();close(true);rail.focus({preventScroll:true})});
 desktop.addEventListener('change',configure);configure();
})();
