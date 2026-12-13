
'use strict';
const stage=document.querySelector('#stage');
let hover=null,focused=null;
const clusters=[...document.querySelectorAll('.map .cluster')].map(el=>{const b=el.getBBox();return {el,x:b.x+b.width/2,y:b.y+b.height/2}});
const anchors=Object.fromEntries([...document.querySelectorAll('[data-anchor]')].map(el=>[el.dataset.anchor,{x:+el.getAttribute('cx'),y:+el.getAttribute('cy')} ]));
function update(){
 const key=hover||focused||'';
 stage.dataset.active=key;
 const a=anchors[key];
 for(const {el,x,y} of clusters){
  let dx=0,dy=0,angle=0,scale=1;
  if(a){
   const vx=a.x-x,vy=a.y-y,dist=Math.hypot(vx,vy)||1;
   const selected=el.dataset.part===key;
   const strength=selected?Math.min(43,dist*.19): -Math.max(9,24-dist*.014);
   dx=vx/dist*strength;dy=vy/dist*strength;
   angle=selected? (vx<0?-1:1)*1.4:0;
   scale=selected?1.035:1;
  }
  el.style.setProperty('--mag-x',`${dx.toFixed(2)}px`);
  el.style.setProperty('--mag-y',`${dy.toFixed(2)}px`);
  el.style.setProperty('--mag-angle',`${angle}deg`);
  el.style.setProperty('--mag-scale',scale);
 }
}
for(const link of document.querySelectorAll('.entry')){
 const key=link.dataset.target;
 link.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hover=key;update()}});
 link.addEventListener('pointerleave',()=>{hover=null;update()});
 link.addEventListener('focus',()=>{focused=key;update()});
 link.addEventListener('blur',()=>{focused=null;update()});
}
// Link the real map anchor to the inner end of each label underline.
// Use measured screen coordinates so resizing and font changes preserve the connection.
const connectorLayer=document.querySelector('.compact-links');
const mapSvg=document.querySelector('.map');
function layoutConnectors(){
 if(getComputedStyle(connectorLayer).display==='none') return;
 const rect=stage.getBoundingClientRect();
 const matrix=mapSvg.getScreenCTM();
 if(!matrix||!rect.width||!rect.height)return;
 connectorLayer.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
 for(const [key,a] of Object.entries(anchors)){
  const p=new DOMPoint(a.x,a.y).matrixTransform(matrix);
  const sx=p.x-rect.left,sy=p.y-rect.top;
  const label=document.querySelector(`.entry[data-target="${key}"]`).getBoundingClientRect();
  const g=connectorLayer.querySelector(`[data-connector="${key}"]`);
  if(key==='docencia'){
   const ex=label.left+label.width/2-rect.left,ey=label.top-rect.top-5;
   g.querySelector('path').setAttribute('d',`M${sx} ${sy} C${sx} ${sy+22} ${rect.width/2} ${sy+25} ${rect.width/2} ${ey-16} Q${rect.width/2} ${ey} ${ex} ${ey}`);
   g.querySelector('circle').setAttribute('cx',ex);
   g.querySelector('circle').setAttribute('cy',ey);
   continue;
  }
  const left=key==='investigacion'||key==='proyectos';
  const top=key==='investigacion'||key==='publicaciones';
  const ex=(left?label.right:label.left)-rect.left;
  const ey=label.bottom-rect.top-0.5;
  const dir=left?1:-1;
  const path=top ? `M${sx} ${sy} C${sx} ${sy-24} ${ex+dir*12} ${ey+22} ${ex} ${ey}` : `M${sx} ${sy} C${sx} ${sy+24} ${ex+dir*4} ${label.top-rect.top-20} ${ex+dir*4} ${label.top-rect.top-6} L${ex+dir*4} ${ey-4} Q${ex+dir*4} ${ey} ${ex} ${ey}`;
  g.querySelector('path').setAttribute('d',path);
  g.querySelector('circle').setAttribute('cx',ex);
  g.querySelector('circle').setAttribute('cy',ey);
 }
}
const observer=new ResizeObserver(layoutConnectors);
observer.observe(stage);observer.observe(mapSvg);
for(const link of document.querySelectorAll('.entry'))observer.observe(link);
window.addEventListener('resize',layoutConnectors);
if(document.fonts)document.fonts.ready.then(layoutConnectors);
layoutConnectors();
window.addEventListener('pageshow',()=>{hover=null;focused=null;update();layoutConnectors()});
