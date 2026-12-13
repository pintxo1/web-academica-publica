// Presentation only: input must come from the future authorised import layer.
// This adapter neither authorises nor recalculates scientific results.
export const affinityScenarios=['completo','sin_funcionales','contenido','contenido_sin_pan'];
const check=(ok,message)=>{if(!ok)throw new Error(message)};
export function affinityModel(payload){
  check(payload?.version==='0.3.0-c01b' && payload.estado==='propuesta' && typeof payload.fuente_version==='string' && payload.fuente_version.length,'Invalid affinity envelope');
  const {orden,similitudes,denominadores}=payload.datos??{};
  check(Array.isArray(orden)&&orden.length>=2&&orden.every(x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,62}$/.test(x))&&new Set(orden).size===orden.length&&Array.isArray(similitudes)&&Array.isArray(denominadores),'Invalid document order');
  const index=new Map(orden.map((id,i)=>[id,i]));
  const pair=(a,b)=>JSON.stringify(index.get(a)<index.get(b)?[a,b]:[b,a]);
  const values=new Map(affinityScenarios.map(s=>[s,new Map()])), counts=new Map(affinityScenarios.map(s=>[s,new Map()]));
  for(const r of similitudes){const m=values.get(r.escenario);check(m&&index.has(r.idA)&&index.has(r.idB)&&r.idA!==r.idB&&Number.isFinite(r.coseno)&&r.coseno>=0&&r.coseno<=1,'Invalid similarity');const k=pair(r.idA,r.idB);check(!m.has(k),'Duplicate similarity');m.set(k,r.coseno);}
  for(const r of denominadores){const m=counts.get(r.escenario);check(m&&index.has(r.documento)&&Number.isSafeInteger(r.tokens)&&r.tokens>0&&!m.has(r.documento),'Invalid denominator');m.set(r.documento,r.tokens);}
  for(const s of affinityScenarios){check(values.get(s).size===orden.length*(orden.length-1)/2,'Incomplete similarity scenario');check(counts.get(s).size===orden.length,'Incomplete denominators');}
  function value(s,a,b){return a===b||!index.has(a)||!index.has(b)?null:values.get(s)?.get(pair(a,b))??null;}
  return {order:[...orden],source:payload.fuente_version,value,denominator:(s,id)=>counts.get(s)?.get(id)??null,difference(s,base,a,b){const x=value(s,a,b),y=value(base,a,b);return x===null||y===null?null:x-y;}};
}
const strings={es:{scenario:'Vocabulario analizado',mode:'Vista',matrix:'Similitud',difference:'Diferencias',base:'Comparar con',pair:'Comparar una pareja de publicaciones',first:'Primera publicación',second:'Segunda publicación',scenarios:['Vocabulario completo','Sin palabras funcionales','Vocabulario de contenido','Contenido sin «pan»'],legend:'Escala fija: 0 (menor proximidad) — 1 (mayor proximidad)',deltaLegend:'Escala fija: −1 (descenso, gris) — 0 — +1 (aumento, azul)',diagonal:'—: comparación consigo mismo no suministrada. Los valores se muestran redondeados; los cálculos conservan la precisión original.',delta:'Diferencia',tokens:'Unidades léxicas',denoms:'Denominadores de la pareja en cada escenario',docs:'Documentos de la matriz',guide:'Selecciona una celda o usa los selectores para comparar esa pareja en los cuatro escenarios.',error:'No se puede cargar esta matriz. Los datos no cumplen las comprobaciones estructurales.',caption:'Matriz de proximidad léxica',deltaCaption:'Matriz de diferencias de proximidad léxica',doc:'Documento',selected:'Pareja seleccionada',notSupplied:'No suministrado',source:'Referencia de los datos'},en:{scenario:'Vocabulary analysed',mode:'View',matrix:'Similarity',difference:'Differences',base:'Compare with',pair:'Compare two publications',first:'First publication',second:'Second publication',scenarios:['Full vocabulary','Without function words','Content vocabulary','Content without “pan”'],legend:'Fixed scale: 0 (lower proximity) — 1 (higher proximity)',deltaLegend:'Fixed scale: −1 (decrease, grey) — 0 — +1 (increase, blue)',diagonal:'—: self-comparison not supplied. Display values are rounded; calculations retain original precision.',delta:'Difference',tokens:'Lexical units',denoms:'Pair denominators for each scenario',docs:'Matrix documents',guide:'Select a cell or use the selectors to compare that pair across all four scenarios.',error:'The matrix could not load. The data did not pass structural checks.',caption:'Lexical proximity matrix',deltaCaption:'Lexical proximity difference matrix',doc:'Document',selected:'Selected pair',notSupplied:'Not supplied',source:'Data reference'}};
export function mountAffinityExplorer(root,payload,{lang='es',documents={},detailRoot=null}={}){
  const l=strings[lang]??strings.es;
  const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  let model;root.replaceChildren();try{model=affinityModel(payload)}catch{const e=make('p',l.error);e.setAttribute('role','alert');root.append(e);return;}
  const title=id=>documents[id]??id, order=model.order;
  const fmt=(n,d=4)=>n===null?'—':new Intl.NumberFormat(lang,{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
  const sign=(n,d=4)=>n===null?'—':(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),d);
  const name=s=>l.scenarios[affinityScenarios.indexOf(s)];
  const field=(label,items,initial)=>{const wrap=make('label',undefined,'aff-field');wrap.append(make('span',label));const select=make('select');for(const [v,t] of items){const opt=make('option',t);opt.value=v;select.append(opt);}select.value=initial;wrap.append(select);return [wrap,select];};
  const controls=make('div',undefined,'aff-controls');const options=affinityScenarios.map(s=>[s,name(s)]);
  const [sw,scenario]=field(l.scenario,options,'contenido'),[mw,mode]=field(l.mode,[['similarity',l.matrix],['delta',l.difference]],'similarity'),[bw,base]=field(l.base,options,'completo');
  controls.append(sw,mw,bw);root.append(controls);bw.hidden=true;
  const legend=make('p',l.legend,'aff-legend');root.append(legend);
  const scroll=make('div',undefined,'aff-matrix-scroll');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label',l.caption);root.append(scroll);
  const table=make('table',undefined,'aff-matrix');scroll.append(table);
  const note=make('p',l.diagonal,'aff-note');root.append(note);
  const names=make('details',undefined,'aff-docs');names.append(make('summary',l.docs));const list=make('ol');for(const id of order)list.append(make('li',title(id)));names.append(list);root.append(names);
  root.append(make('p',l.guide,'aff-note'));
  const detail=detailRoot??root;if(detail!==root)detail.replaceChildren();const pairHeading=make('h3',l.pair);detail.append(pairHeading);
  const pairControls=make('div',undefined,'aff-pair-controls');const docs=order.map(id=>[id,title(id)]);const [aw,a]=field(l.first,docs,order[0]),[zw,b]=field(l.second,docs,order[1]);pairControls.append(aw,zw);detail.append(pairControls);
  const status=make('p',undefined,'aff-selection');status.setAttribute('aria-live','polite');detail.append(status);
  const panel=make('div',undefined,'aff-comparison');detail.append(panel);
  const details=make('details',undefined,'aff-docs');details.append(make('summary',l.denoms));const dt=make('table',undefined,'aff-denoms');details.append(dt);detail.append(details);
  root.append(make('p',`${l.source}: ${model.source}`,'aff-note'));
  const cells=[];
  function selectPair(x,y){a.value=x;b.value=y;updateSelection();}
  function renderMatrix(){
    const delta=mode.value==='delta';bw.hidden=!delta;legend.textContent=delta?l.deltaLegend:l.legend;
    table.replaceChildren();cells.length=0;table.append(make('caption',delta?`${l.deltaCaption}: ${name(scenario.value)} − ${name(base.value)}`:`${l.caption}: ${name(scenario.value)}`));
    const head=make('thead'),hr=make('tr');hr.append(make('th',l.doc));order.forEach((id,i)=>{const th=make('th',String(i+1).padStart(2,'0'));th.scope='col';th.title=title(id);th.setAttribute('aria-label',`${i+1} · ${title(id)}`);hr.append(th);});head.append(hr);table.append(head);
    const body=make('tbody');order.forEach((x,i)=>{const tr=make('tr'),th=make('th',String(i+1).padStart(2,'0'));th.scope='row';th.title=title(x);th.setAttribute('aria-label',`${i+1} · ${title(x)}`);tr.append(th);order.forEach(y=>{const td=make('td');const v=delta?model.difference(scenario.value,base.value,x,y):model.value(scenario.value,x,y);if(v===null){td.textContent='—';td.setAttribute('aria-label',l.notSupplied);td.className='aff-diagonal';}else{const btn=make('button',delta?sign(v,2):fmt(v,2));btn.type='button';btn.style.backgroundColor=delta&&v<0?`rgba(40,40,40,${Math.abs(v)})`:`rgba(37,69,184,${Math.abs(v)})`;const rgb=(delta&&v<0?[40,40,40]:[37,69,184]).map(c=>(255+(c-255)*Math.abs(v))/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);btn.style.color=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])<.179?'#fff':'#000';btn.setAttribute('aria-label',`${title(x)} × ${title(y)}: ${delta?sign(v):fmt(v)}`);btn.addEventListener('click',()=>selectPair(x,y));cells.push({btn,x,y});td.append(btn);}tr.append(td);});body.append(tr);});table.append(body);updateSelection();
  }
  function updateSelection(){
    if(a.value===b.value)b.value=order.find(id=>id!==a.value);
    const x=a.value,y=b.value;status.textContent=`${l.selected}: ${title(x)} × ${title(y)}`;
    for(const c of cells)c.btn.setAttribute('aria-pressed',String((c.x===x&&c.y===y)||(c.x===y&&c.y===x)));
    panel.replaceChildren();dt.replaceChildren();const h=make('tr');for(const s of [l.scenario,title(x),title(y)]){const th=make('th',s);th.scope='col';h.append(th);}const dh=make('thead');dh.append(h);dt.append(dh);const db=make('tbody');
    for(const s of affinityScenarios){const v=model.value(s,x,y),r=make('div',undefined,'aff-compare-row'),label=make('span',name(s)),bar=make('span',undefined,'aff-bar'),fill=make('span');fill.style.width=`${v*100}%`;bar.setAttribute('aria-hidden','true');bar.append(fill);const num=make('strong',fmt(v));r.append(label,bar,num);if(mode.value==='delta'){r.append(make('span',`${l.delta}: ${sign(model.difference(s,base.value,x,y))}`,'aff-delta'));}panel.append(r);const tr=make('tr'),th=make('th',name(s));th.scope='row';tr.append(th,make('td',model.denominator(s,x).toLocaleString(lang)),make('td',model.denominator(s,y).toLocaleString(lang)));db.append(tr);}dt.append(db);
  }
  [scenario,mode,base].forEach(el=>el.addEventListener('change',renderMatrix));a.addEventListener('change',()=>{if(a.value===b.value)b.value=order.find(id=>id!==a.value);updateSelection();});b.addEventListener('change',()=>{if(a.value===b.value)a.value=order.find(id=>id!==b.value);updateSelection();});renderMatrix();
}
