// Presentation adapter only. No scientific inference, computation of queries or authorisation.
export const trajectoryScenarios=Object.freeze(['completo','sin_funcionales','contenido','contenido_sin_pan']);
const check=(condition,message)=>{if(!condition)throw new Error(message)};
const id=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{0,62}$/.test(value);
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
export function trajectoryModel(payload,publications){
  check(exact(payload,['version','fuente_version','estado','datos'])&&payload.version==='0.3.0-c01b'&&payload.estado==='propuesta'&&text(payload.fuente_version,100),'Invalid trajectory envelope');
  check(Array.isArray(publications),'Invalid publication catalogue');
  const documents=new Map();
  for(const d of publications){check(id(d?.id)&&text(d.titulo,300)&&Number.isSafeInteger(d.anio)&&d.anio>0&&!documents.has(d.id),'Invalid publication');documents.set(d.id,{id:d.id,titulo:d.titulo,anio:d.anio});}
  const order=[...documents.values()].sort((a,b)=>a.anio-b.anio||a.id.localeCompare(b.id,'en'));
  check(exact(payload.datos,['consultas','indicadores']),'Invalid trajectory data');
  const {consultas,indicadores}=payload.datos;
  check(Array.isArray(consultas)&&Array.isArray(indicadores),'Invalid queries or indicators');
  const queries=new Map(),values=new Map();
  for(const q of consultas){check(exact(q,['id','etiqueta','definicion','estado'])&&id(q.id)&&!queries.has(q.id)&&text(q.etiqueta,120)&&text(q.definicion,500)&&q.estado==='consulta_aprobada','Invalid approved query');queries.set(q.id,{...q});}
  const key=(q,d,s)=>JSON.stringify([q,d,s]);
  for(const v of indicadores){
    check(exact(v,['consulta','documento','escenario','n','denominador'])&&queries.has(v.consulta)&&documents.has(v.documento)&&trajectoryScenarios.includes(v.escenario)&&Number.isSafeInteger(v.n)&&v.n>=0&&Number.isSafeInteger(v.denominador)&&v.denominador>0,'Invalid indicator');
    const k=key(v.consulta,v.documento,v.escenario);
    check(!values.has(k),'Duplicate indicator');
    values.set(k,{...v});
  }
  return {source:payload.fuente_version,order,queries:[...queries.values()],query:q=>queries.get(q)??null,document:d=>documents.get(d)??null,value(q,d,s){const v=values.get(key(q,d,s));return v?{...v,perThousand:v.n/v.denominador*1000}:null;}};
}
const strings={es:{scenario:'Vocabulario analizado',measure:'Medida de consulta',count:'Recuento',rate:'Por mil unidades del denominador',scenarios:['Vocabulario completo','Sin palabras funcionales','Vocabulario de contenido','Contenido sin «pan»'],timeline:'Consultas por publicación y año',query:'Consulta',publication:'Publicación',empty:'Todavía no hay consultas aprobadas ni indicadores disponibles.',missing:'No suministrado',zero:'Cero observado',caption:'Cada columna es una publicación; los textos de un mismo año se muestran por separado. No se interpolan resultados.',note:'Las consultas contabilizan ocurrencias según una definición explícita. Ni el recuento ni su tasa miden la importancia teórica de un concepto.',select:'Selecciona una celda para consultar la definición y el denominador.',detail:'Observación seleccionada',definition:'Definición de la consulta',denominator:'Denominador',error:'No se puede cargar la herramienta: los datos no cumplen las comprobaciones estructurales.',noDocuments:'No se han suministrado publicaciones.',source:'Referencia de los datos',observed:'Observación disponible'},en:{scenario:'Vocabulary analysed',measure:'Query measure',count:'Count',rate:'Per thousand denominator units',scenarios:['Full vocabulary','Without function words','Content vocabulary','Content without “pan”'],timeline:'Queries by publication and year',query:'Query',publication:'Publication',empty:'No approved queries or indicators are available yet.',missing:'Not supplied',zero:'Observed zero',caption:'Each column is a publication; works from the same year are shown separately. Results are not interpolated.',note:'Queries count occurrences according to an explicit definition. Neither the count nor its rate measures the theoretical importance of a concept.',select:'Select a cell to inspect the definition and denominator.',detail:'Selected observation',definition:'Query definition',denominator:'Denominator',error:'The tool could not load: the data did not pass structural checks.',noDocuments:'No publications were supplied.',source:'Data reference',observed:'Observation available'}};
export function mountTrajectoryExplorer(root,payload,{lang='es',publications=[],detailRoot=null}={}){
  const l=strings[lang]??strings.es;
  const make=(tag,content,cls)=>{const el=document.createElement(tag);if(content!==undefined)el.textContent=content;if(cls)el.className=cls;return el;};
  root.replaceChildren();if(detailRoot)detailRoot.replaceChildren();let model;
  try{model=trajectoryModel(payload,publications);}catch{const e=make('p',l.error);e.setAttribute('role','alert');root.append(e);return;}
  if(!model.queries.length||!model.order.length){root.append(make('p',!model.queries.length?l.empty:l.noDocuments));return;}
  const fmt=(n,d=0)=>new Intl.NumberFormat(lang,{maximumFractionDigits:d,minimumFractionDigits:d}).format(n);
  const fmtRate=n=>n>0&&n<0.01?'< '+fmt(0.01,2):fmt(n,2);
  const field=(title,choices,initial)=>{const label=make('label',undefined,'traj-field');label.append(make('span',title));const select=make('select');for(const [v,t] of choices){const option=make('option',t);option.value=v;select.append(option);}select.value=initial;label.append(select);return [label,select];};
  const controls=make('div',undefined,'traj-controls'),[sw,scenario]=field(l.scenario,trajectoryScenarios.map((s,i)=>[s,l.scenarios[i]]),'contenido'),[mw,measure]=field(l.measure,[['count',l.count],['rate',l.rate]],'rate');controls.append(sw,mw);root.append(controls);
  root.append(make('p',l.caption,'traj-note'));
  const scroll=make('div',undefined,'traj-scroll');scroll.setAttribute('role','region');scroll.setAttribute('aria-label',l.timeline);scroll.tabIndex=0;root.append(scroll);
  const table=make('table',undefined,'traj-table');scroll.append(table);table.append(make('caption',l.timeline));
  const head=make('thead'),header=make('tr'),corner=make('th',l.query);corner.scope='col';header.append(corner);
  for(const [i,d] of model.order.entries()){const th=make('th');th.scope='col';th.append(make('span',String(d.anio),'traj-year'),make('span',`${String(i+1).padStart(2,'0')} · ${d.titulo}`,'traj-doc'));header.append(th);}head.append(header);table.append(head);
  const tbody=make('tbody');table.append(tbody);const cells=[];
  let selectedQuery=model.queries[0].id, selectedDoc=model.order[0].id;
  for(const q of model.queries){const row=make('tr');const th=make('th',q.etiqueta);th.scope='row';row.append(th);for(const d of model.order){const td=make('td'),button=make('button');button.type='button';button.addEventListener('click',()=>{selectedQuery=q.id;selectedDoc=d.id;render();});td.append(button);row.append(td);cells.push({q,d,button});}tbody.append(row);}
  root.append(make('p',`— ${l.missing} · 0 ${l.zero.toLowerCase()}.`,'traj-note'),make('p',l.select,'traj-note'));
  const detail=detailRoot??root, panel=make('section',undefined,'traj-observation');panel.setAttribute('aria-live','polite');detail.append(panel);root.append(make('p',`${l.source}: ${model.source}`,'traj-note'));
  function render(){
    const rate=measure.value==='rate',s=scenario.value;
    for(const {q,d,button} of cells){const value=model.value(q.id,d.id,s),selected=q.id===selectedQuery&&d.id===selectedDoc;
      button.textContent=value===null?'—':(rate?fmtRate(value.perThousand):fmt(value.n));button.dataset.state=value===null?'missing':value.n===0?'zero':'observed';button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',`${q.etiqueta}; ${d.anio} ${d.titulo}; ${value===null?l.missing:value.n===0?l.zero:button.textContent+' · '+(rate?l.rate:l.count)}`);
    }
    const q=model.query(selectedQuery),d=model.document(selectedDoc),value=model.value(q.id,d.id,s);
    panel.replaceChildren(make('h3',l.detail),make('h4',q.etiqueta),make('p',`${d.anio} · ${d.titulo}`),make('p',l.scenarios[trajectoryScenarios.indexOf(s)],'traj-note'));
    const dl=make('dl');for(const [term,v] of [[l.count,value===null?l.missing:fmt(value.n)],[l.denominator,value===null?l.missing:fmt(value.denominador)],[l.rate,value===null?l.missing:fmtRate(value.perThousand)]])dl.append(make('dt',term),make('dd',v));panel.append(dl,make('h4',l.definition),make('p',q.definicion),make('p',l.note,'traj-note'));
  }
  scenario.addEventListener('change',render);measure.addEventListener('change',render);render();
}
