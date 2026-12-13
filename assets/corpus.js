'use strict';
(()=>{
 const en=document.documentElement.lang==='en', t=(es,english)=>en?english:es, local=path=>en?'/en'+path:path;

 const data=window.DMP_NOTAS.map(n=>en?{...n,...n.en,links:n.links.map(([id,reason])=>[id,n.en.reasons[id]])}:n), pubs=new Map(window.DMP_PUBLICACIONES.map(p=>[p.id,p])), notes=new Map(data.map(n=>[n.id,n]));
 const panels=document.getElementById('corpus-panels'), trailNav=document.getElementById('corpus-trail'), status=document.getElementById('corpus-status');
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 const link=(text,href)=>{const a=el('a','',text);a.href=href;return a;};
 const btn=(text,cb,cls)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',cb);return b;};
 // A repeated concept returns to its existing position; graph edges stay intact.
 function normalize(ids){const path=['inicio'];for(const id of ids){if(!notes.has(id))continue;const existing=path.indexOf(id);if(existing>=0)path.splice(existing+1);else path.push(id);}return path;}
 function read(){const raw=location.hash.slice(1);const path=normalize(raw.split('/').filter(Boolean));const canonical=path.slice(1).join('/')||'inicio';if(raw&&raw!==canonical)history.replaceState(history.state,'','#'+canonical);return path;}
 let trail=read(), renderedTrail=[], lastWidth=0;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function visibleCount(){return panels.clientWidth<540?3:Math.max(1,Math.min(10,Math.floor((panels.clientWidth-340)/44)));}
 function updateTabs(){
  const tabs=[...panels.querySelectorAll('.corpus-tab')], max=visibleCount();
  tabs.forEach((tab,i)=>{tab.hidden=!(i===0||i>=tabs.length-(max-1));});
  panels.classList.toggle('compact',panels.clientWidth<540);
  lastWidth=panels.clientWidth;
 }
 function navigate(next){const path=normalize(next);if(path.length===trail.length&&path.every((id,i)=>trail[i]===id))return;location.hash=path.slice(1).join('/')||'inicio';}
 function noteLink(id,i){return btn(notes.get(id).title+' ↗',()=>navigate([...trail.slice(0,i+1),id]),'corpus-note-link');}
 function render(focus=false){
  const previous=panels.querySelector('.corpus-panel');
  const forward=focus&&trail.length>renderedTrail.length&&renderedTrail.every((id,i)=>trail[i]===id);
  let ghost=null;
  if(forward&&previous&&!reduced()&&panels.clientWidth>=540){
   ghost=previous.cloneNode(true);ghost.className='corpus-panel corpus-ghost';ghost.inert=true;ghost.setAttribute('aria-hidden','true');ghost.removeAttribute('tabindex');ghost.removeAttribute('aria-labelledby');ghost.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));ghost.style.left=previous.offsetLeft+'px';ghost.style.width=previous.offsetWidth+'px';
  }
  document.getElementById("corpus-map-link").href=local("/cartografia/#")+new URLSearchParams({ruta:trail.slice(1).join("/"),nodo:trail.length>1?trail[trail.length-1]:""});
  trailNav.replaceChildren();panels.replaceChildren();
  trail.forEach((id,i)=>{if(i)trailNav.append(el('span','','→'));const b=btn(id==='inicio'?t("Índice","Index"):notes.get(id).title,()=>navigate(trail.slice(0,i+1)));if(i===trail.length-1)b.setAttribute('aria-current','location');trailNav.append(b);});
  if(trail.length>1)trailNav.append(btn(t("Reiniciar ↺","Reset ↺"),()=>navigate(['inicio']),'trail-reset'));
  trail.slice(0,-1).forEach((id,i)=>{const title=id==='inicio'?t("Índice de conceptos","Concept index"):notes.get(id).title;const tab=btn('',()=>navigate(trail.slice(0,i+1)),'corpus-tab');tab.setAttribute('aria-label',t("Volver a ","Back to ")+title+t(" (paso "," (step ")+(i+1)+')');tab.title=title;tab.append(el('span','tab-number',String(i+1).padStart(2,'0')),el('span','tab-title',title));panels.append(tab);});
  trail.slice(-1).forEach(id=>{const i=trail.length-1;const p=el('section','corpus-panel');p.tabIndex=-1;const h=el('h2','',id==='inicio'?t("Índice de conceptos","Concept index"):notes.get(id).title);h.id='nota-'+i;p.setAttribute('aria-labelledby',h.id);p.append(h);
   if(id==='inicio'){p.classList.add('corpus-index-panel');const ul=el('ul','corpus-concept-index');data.forEach(n=>{const li=el('li');li.append(noteLink(n.id,i));ul.append(li);});p.append(ul);}
   else{const n=notes.get(id);p.append(el('p','',n.text),el('h3','',t("Conexiones interpretativas","Interpretative connections")));const ul=el('ul');n.links.forEach(([target,reason])=>{const li=el('li');li.append(noteLink(target,i),el('p','reason',reason));ul.append(li);});p.append(ul,el('h3','',t("Volver a los artículos","Back to the articles")));const sources=el('ul');n.sources.forEach(([key,start,end])=>{const pub=pubs.get(key),li=el('li','corpus-source');const sourceTitle=el('div','source-title',pub.journal+' · '+pub.year+' · '+pub.title);sourceTitle.lang='es';li.append(sourceTitle);const printedStart=({'dato-construido':138,'pan-ateneo':93,'cuando-pan':91,'reinvencion-pan':56,'ishi':263,'nuevas-formas':1})[key];const a=printedStart?printedStart+start-1:start,b=printedStart?printedStart+end-1:end;const pageLabel=(printedStart?'p. ':t("p. PDF ","PDF p. "))+a+(a===b?'':'–'+b);const localPdf=pub.pdf.startsWith('/pdf/');const pdf=link(pageLabel+(localPdf?' ↗':t(' · repositorio ↗',' · repository ↗')),localPdf?pub.pdf+'#page='+start:pub.pdf);pdf.target='_blank';pdf.rel='noopener';li.append(pdf,link(t("Ficha ↗","Record ↗"),local('/publicaciones/#')+key));sources.append(li);});p.append(sources);}
   panels.append(p);});
  const last=panels.lastElementChild;updateTabs();renderedTrail=trail.slice();
  if(ghost){panels.append(ghost);const anim=last.animate([{transform:'translateX(100%)'},{transform:'translateX(0)'}],{duration:440,easing:'cubic-bezier(.22,.8,.25,1)'});anim.finished.then(()=>ghost.remove(),()=>ghost.remove());}
  status.textContent=trail.length===1?data.length+t(' notas disponibles.',' notes available.'):(trail.length-1)+t(' paso(s) en el itinerario.',' step(s) in the trail.');
  if(focus){last.focus({preventScroll:true});if(panels.clientWidth<540)last.scrollIntoView({block:'nearest',behavior:reduced()?'instant':'smooth'});}

 }
 document.querySelector('.navlink.selected').addEventListener('click',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0)location.assign(local('/publicaciones/'));});
 window.addEventListener('hashchange',()=>{trail=read();render(true);});render();
 if('ResizeObserver' in window)new ResizeObserver(()=>{if(panels.clientWidth!==lastWidth)updateTabs();}).observe(panels);else window.addEventListener('resize',updateTabs);
})();
