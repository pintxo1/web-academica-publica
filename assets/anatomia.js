'use strict';
(()=>{
 const root=document.querySelector('.anatomy'),map=root?.querySelector('.anatomy-map');if(!map)return;
 const nodes=[...map.querySelectorAll('.anatomy-node')],edges=[...map.querySelectorAll('[data-edge]')],panels=[...root.querySelectorAll('.anatomia-modules li')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)'),mobile=matchMedia('(max-width:640px)');
 let active=-1,frame=0,timer=0,suppressFocus=false,hoverOpen=false;
 function draw(){const rect=map.getBoundingClientRect();if(!rect.width||!rect.height||mobile.matches)return;
  const positions=nodes.map(node=>{const dot=node.querySelector('.anatomy-dot').getBoundingClientRect();return [(dot.left+dot.width/2-rect.left)*1000/rect.width,(dot.top+dot.height/2-rect.top)*400/rect.height]});
  edges.forEach(edge=>{const [a,b]=edge.dataset.edge.split('-').map(Number),[x,y]=positions[a],[u,v]=positions[b],dx=u-x,dy=v-y;edge.setAttribute('d',`M${x} ${y} C${x+dx*.33+dy*.13} ${y+dy*.33-dx*.09} ${x+dx*.66-dy*.13} ${y+dy*.66+dx*.09} ${u} ${v}`);edge.classList.toggle('highlight',a===active||b===active)});
 }
 function position(){if(active<0)return;const panel=panels[active],r=nodes[active].getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight,gap=8,pad=12;
  const below=r.bottom+gap,above=r.top-gap-h;
  const y=below+h<=innerHeight-pad?below:above>=pad?above:Math.max(pad,Math.min(below,innerHeight-h-pad));
  panel.style.left=`${Math.max(pad,Math.min(r.left+r.width/2-w/2,innerWidth-w-pad))}px`;panel.style.top=`${y}px`;
 }
 function stop(){clearTimeout(timer)}
 function select(i,fromHover=false){stop();active=i;hoverOpen=fromHover;nodes.forEach((n,j)=>n.querySelector('.anatomy-info').setAttribute('aria-expanded',String(j===i)));panels.forEach((p,j)=>p.hidden=j!==i);position();draw()}
 function closeLater(){stop();timer=setTimeout(()=>{if(active<0)return;const n=nodes[active],p=panels[active];if(n.matches(':hover')||p.matches(':hover')||p.contains(document.activeElement)||(!hoverOpen&&n.contains(document.activeElement)))return;select(-1)},300)}
 function animate(){cancelAnimationFrame(frame);const until=performance.now()+220;function tick(t){draw();position();if(t<until)frame=requestAnimationFrame(tick)}frame=requestAnimationFrame(tick)}
 nodes.forEach((node,i)=>{
  let panel=panels[i];const info=node.querySelector('.anatomy-info');
  // Keep the revealed link immediately after its controlling button in tab order.
  const floating=document.createElement('div');floating.className='anatomy-popover';floating.id=panel.id;panel.querySelector('.project-number')?.remove();floating.append(...panel.childNodes);panel.remove();panels[i]=floating;node.after(floating);panel=floating;floating.setAttribute('role','group');panel.setAttribute('aria-label',node.textContent.trim());
  node.addEventListener('pointerenter',()=>{if(fine.matches&&!panels.some(p=>p.contains(document.activeElement))) {stop();timer=setTimeout(()=>select(i,true),150)}});
  node.addEventListener('focusin',()=>{if(!suppressFocus)select(i)});
  info.addEventListener('click',()=>{select(i);const link=panel.querySelector('a');if(link)link.focus()});
  node.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&panel.querySelector('a')){e.preventDefault();select(i);panel.querySelector('a').focus()}});
  node.addEventListener('pointermove',e=>{if(!fine.matches||reduced.matches||mobile.matches)return;const r=node.getBoundingClientRect();node.style.setProperty('--dx',`${Math.max(-8,Math.min(8,(e.clientX-r.left-r.width/2)*.08))}px`);node.style.setProperty('--dy',`${Math.max(-6,Math.min(6,(e.clientY-r.top-r.height/2)*.08))}px`);animate()});
  node.addEventListener('pointerleave',()=>{node.style.removeProperty('--dx');node.style.removeProperty('--dy');animate();closeLater()});
  panel.addEventListener('pointerenter',stop);panel.addEventListener('pointerleave',closeLater);
  node.addEventListener('focusout',closeLater);panel.addEventListener('focusout',closeLater);
 });
 document.addEventListener('pointerdown',e=>{if(active>=0&&!nodes[active].contains(e.target)&&!panels[active].contains(e.target))select(-1)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active>=0){const node=nodes[active];if(panels[active].contains(document.activeElement)){suppressFocus=true;node.querySelector('.anatomy-info').focus({preventScroll:true});suppressFocus=false}select(-1);e.preventDefault()}});
 window.addEventListener('resize',position);window.addEventListener('scroll',position,{passive:true});
 root.classList.add('anatomy-enhanced');map.hidden=false;select(-1);
 if('ResizeObserver' in window)new ResizeObserver(()=>{draw();position()}).observe(map);else window.addEventListener('resize',draw);
 document.fonts?.ready.then(draw);
 const hash=location.hash.slice(1);
 // Legacy shortcuts now belong to Intellectual mapping; preserve a meaningful entry point.
 const target=['construccion','metodologia','panel-construccion','panel-metodologia'].includes(hash)?'exploracion':hash.replace(/^panel-/,'');
 const index=panels.findIndex(p=>p.id===target);if(index>=0)select(index);
})();
