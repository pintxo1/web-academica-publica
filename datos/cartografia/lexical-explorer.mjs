// Presentation adapter. Accepts only an already validated, authorised payload
// from the future import layer (or a synthetic fixture in a local test).
// Does not fetch, import, authorise, recalculate or persist scientific data.
const metricCodes=['frecuencia','por_mil','df','dp','especificidad_log2'];
const scenarioCodes=['completo','sin_funcionales','contenido','contenido_sin_pan'];
const key=(...x)=>JSON.stringify(x);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function requireThat(ok,msg){if(!ok) throw new Error(msg);}
export function lexicalModel(payload){
  requireThat(payload && payload.version==='0.3.0-c01b' && payload.estado==='propuesta' && typeof payload.fuente_version==='string','Invalid lexical envelope');
  const {terminos,indicadores,redes,expresiones=[]}=payload.datos??{};
  requireThat([terminos,indicadores,redes,expresiones].every(Array.isArray) && !expresiones.length,'Invalid or unsupported lexical data');
  const terms=new Map(), measures=new Map(), seen=new Set(), networks=new Map(), inNetwork=new Set();
  for(const t of terminos){requireThat(typeof t.id==='string' && typeof t.etiqueta==='string' && !terms.has(t.id),'Invalid or duplicate term');terms.set(t.id,t);measures.set(t.id,[]);}
  for(const i of indicadores){
    const k=key(i.termino,i.documento,i.escenario,i.metrica);
    requireThat(terms.has(i.termino) && !seen.has(k) && metricCodes.includes(i.metrica) && scenarioCodes.includes(i.escenario) && Number.isFinite(i.valor) && Number.isInteger(i.denominador) && i.denominador>0,'Invalid or duplicate indicator');
    seen.add(k);measures.get(i.termino).push(i);
  }
  for(const r of redes){
    requireThat(typeof r.red_id==='string' && !networks.has(r.red_id) && Array.isArray(r.nodos) && Array.isArray(r.aristas) && [5,10].includes(r.ventana) && scenarioCodes.includes(r.escenario) && ['transversal','documental'].includes(r.ambito) && (r.ambito==='transversal'?r.documento===null:typeof r.documento==='string'),'Invalid network');
    const adjacency=new Map();
    for(const n of r.nodos){requireThat(terms.has(n.id) && !adjacency.has(n.id),'Invalid network node');adjacency.set(n.id,[]);inNetwork.add(n.id);}
    for(const e of r.aristas){requireThat(adjacency.has(e.origen) && adjacency.has(e.destino) && Number.isInteger(e.n) && e.n>=r.minimo_pares && Number.isFinite(e.pmi_bits) && Number.isInteger(e.documentos) && e.documentos>=r.minimo_documentos,'Invalid network edge');adjacency.get(e.origen).push({...e,other:e.destino});if(e.origen!==e.destino)adjacency.get(e.destino).push({...e,other:e.origen});}
    networks.set(r.red_id,{...r,adjacency});
  }
  const list=[...terms.values()];
  return {source:payload.fuente_version,terms,measures,networks,inNetwork,search(query='',coverage='all'){
    const q=fold(query.trim());return list.filter(t=>fold(t.etiqueta).includes(q) && (coverage==='all'||(coverage==='measures'&&measures.get(t.id).length>0)||(coverage==='network'&&inNetwork.has(t.id))));
  },neighbors(term,network,min=0,sort='n'){
    return (networks.get(network)?.adjacency.get(term)??[]).filter(e=>e.n>=min).sort((a,b)=>b[sort]-a[sort]||b.n-a.n||a.other.localeCompare(b.other));
  }};
}
// The displayed set is a selection of the editorial graph, not a new scientific calculation.
export function graphSelection(network, term, minimum, whole=false, order='n') {
  const edges=(network?.aristas??[]).filter(e=>e.n>=minimum && (whole||e.origen===term||e.destino===term));
  const ids=new Set(edges.flatMap(e=>[e.origen,e.destino]));
  if(network?.adjacency.has(term)) ids.add(term);
  return {ids:[...ids].sort(),edges:edges.slice().sort((a,b)=>b[order]-a[order]||b.n-a.n||a.origen.localeCompare(b.origen)||a.destino.localeCompare(b.destino))};
}
// Static deterministic spring layout; coordinates have no scientific meaning.
export function graphLayout(ids,edges,{width=800,height=460,iterations=65}={}) {
  const ordered=[...ids].sort(), n=ordered.length, cx=width/2,cy=height/2;
  if(n===0)return new Map();if(n===1)return new Map([[ordered[0],{x:cx,y:cy}]]);
  const nodes=ordered.map((id,i)=>{const a=i*2.399963229728653,r=.75*Math.sqrt((i+.5)/n);return {id,x:cx+Math.cos(a)*r*width/2,y:cy+Math.sin(a)*r*height/2,dx:0,dy:0};});
  const byId=new Map(nodes.map(n=>[n.id,n])),links=edges.map(e=>[byId.get(e.origen),byId.get(e.destino)]).filter(([a,b])=>a&&b&&a!==b),k=Math.sqrt(width*height/n)*.82,margin=36;
  for(let t=0;t<iterations;t++){
    for(const a of nodes){a.dx=(cx-a.x)*.075;a.dy=(cy-a.y)*.075;}
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=nodes[i],b=nodes[j],x=a.x-b.x,y=a.y-b.y,d2=Math.max(.01,x*x+y*y),f=k*k/d2;a.dx+=x*f;a.dy+=y*f;b.dx-=x*f;b.dy-=y*f;}
    for(const [a,b] of links){const x=a.x-b.x,y=a.y-b.y,d=Math.max(.1,Math.hypot(x,y)),f=d/k*.65;a.dx-=x*f;a.dy-=y*f;b.dx+=x*f;b.dy+=y*f;}
    const temp=20*(1-t/iterations)+.4;
    for(const a of nodes){const d=Math.max(1,Math.hypot(a.dx,a.dy)),step=Math.min(temp,d);a.x=Math.max(margin,Math.min(width-margin,a.x+a.dx/d*step));a.y=Math.max(margin,Math.min(height-margin,a.y+a.dy/d*step));}
  }
  return new Map(nodes.map(({id,x,y})=>[id,{x,y}]));
}
export function neighborhoodLayout(ids,term,width=800,height=460){
  const out=new Map(),rest=ids.filter(id=>id!==term).sort();if(ids.includes(term))out.set(term,{x:width/2,y:height/2});
  const rings=Math.max(1,Math.ceil(rest.length/18));
  for(let i=0;i<rest.length;i++){const ring=Math.floor(i/18)+1,j=i%18,count=Math.min(18,rest.length-(ring-1)*18),a=j/count*Math.PI*2-Math.PI/2,r=ring/rings;out.set(rest[i],{x:width/2+Math.cos(a)*(width/2-70)*r,y:height/2+Math.sin(a)*(height/2-48)*r});}
  return out;
}
const strings={es:{all:'Todos',any:'Todos los escenarios',title:'Explorar términos',search:'Buscar palabra',coverage:'Cobertura',allTerms:'Todas las etiquetas',withMeasures:'Con indicadores',withNetwork:'En alguna red',select:'Selecciona una etiqueta',results:'etiquetas encontradas',prev:'Anterior',next:'Siguiente',page:'Página',ind:'Indicadores léxicos',rel:'Palabras próximas',scenario:'Escenario',scope:'Ámbito',metric:'Medida',value:'Valor',denominator:'Denominador original',noMeasures:'No hay indicadores suministrados para esta selección. No equivale a cero.',noNeighbors:'No hay relaciones visibles para esta selección. No demuestra ausencia de coocurrencia.',corpus:'Corpus completo',network:'Red de origen',window:'posiciones',min:'Mínimo de pares visibles',sort:'Ordenar por',other:'Etiqueta relacionada',pairs:'Pares',pmi:'PMI (bits)',support:'Documentos de soporte',selection:'Selección visible',original:'Red científica original',editorial:'Subgrafo editorial',nodes:'nodos',edges:'aristas',networkInfo:'El umbral visual oculta relaciones; no recalcula pesos, PMI ni denominadores. La ventana cuenta posiciones léxicas originales, también las ocupadas por funcionales. Los decimales se muestran con un máximo de seis cifras; se conservan los valores originales.',frequencyInfo:'Las tasas por mil ayudan a comparar textos de distinta extensión. El valor cero observado se muestra como 0; la ausencia de datos no se convierte en cero.',source:'Referencia de los datos',measureCount:'indicadores',inNet:'presente en alguna red',notNet:'sin presencia en las redes distribuidas',pmiInfo:'PMI expresa cuánto más (o menos) frecuentemente se observa un par respecto a lo esperado bajo independencia. No demuestra afinidad conceptual.',details:'Cómo leer las medidas',noTerms:'No hay etiquetas que coincidan.',networkUnavailable:'No hay redes disponibles.',specificity:'Parámetros de especificidad',observed:'Pares observados (origen)',scopeAll:'Todos los ámbitos',graph:'Red gráfica',table:'Tabla de relaciones',neighborhood:'Vecindad seleccionada',whole:'Red completa filtrada',graphScope:'Alcance visual',from:'Origen',to:'Destino',zoomIn:'Acercar',zoomOut:'Alejar',reset:'Restablecer vista',graphHelp:'Selecciona un nodo para explorar sus relaciones. Con teclado: Tab entra en la red; las flechas recorren nodos y Enter o Espacio seleccionan. La tabla ofrece los mismos pares. Las posiciones no expresan distancia conceptual. El grosor relativo indica pares dentro de esta selección; la línea discontinua identifica PMI negativo.',noGraph:'No hay nodos visibles en este ámbito.',graphDesc:'Red de coocurrencias. Selección visual, no nuevos cálculos.',negative:'PMI negativo',selectedNode:'Término seleccionado'},en:{all:'All',any:'All scenarios',title:'Explore terms',search:'Search for a word',coverage:'Coverage',allTerms:'All labels',withMeasures:'With indicators',withNetwork:'In a network',select:'Select a label',results:'matching labels',prev:'Previous',next:'Next',page:'Page',ind:'Lexical indicators',rel:'Nearby words',scenario:'Scenario',scope:'Scope',metric:'Measure',value:'Value',denominator:'Original denominator',noMeasures:'No indicators were supplied for this selection. This does not mean zero.',noNeighbors:'No visible relationships for this selection. This does not establish absence of co-occurrence.',corpus:'Whole corpus',network:'Source network',window:'positions',min:'Minimum visible pair count',sort:'Sort by',other:'Related label',pairs:'Pairs',pmi:'PMI (bits)',support:'Supporting documents',selection:'Visible selection',original:'Original scientific network',editorial:'Editorial subgraph',nodes:'nodes',edges:'edges',networkInfo:'The display threshold hides relationships; it does not recalculate weights, PMI or denominators. Windows count original lexical positions, including function words. Displayed decimals are rounded to at most six places; original values are preserved.',frequencyInfo:'Rates per thousand help compare texts of different lengths. Observed zero is displayed as 0; absent data are not treated as zero.',source:'Data reference',measureCount:'indicators',inNet:'present in a network',notNet:'not present in distributed networks',pmiInfo:'PMI measures how much more (or less) frequently a pair occurs than expected under independence. It does not establish conceptual affinity.',details:'How to read the measures',noTerms:'No matching labels.',networkUnavailable:'No networks available.',specificity:'Specificity parameters',observed:'Observed pairs (source)',scopeAll:'All scopes',graph:'Graph view',table:'Relationship table',neighborhood:'Selected neighbourhood',whole:'Whole filtered network',graphScope:'Display scope',from:'Source',to:'Target',zoomIn:'Zoom in',zoomOut:'Zoom out',reset:'Reset view',graphHelp:'Select a node to explore its relationships. Keyboard: Tab enters the graph; arrow keys move between nodes and Enter or Space selects. The table offers the same pairs. Positions do not represent conceptual distance. Relative width indicates pair counts within this selection; dashed lines indicate negative PMI.',noGraph:'No visible nodes in this scope.',graphDesc:'Co-occurrence network. Display selection, not new calculations.',negative:'Negative PMI',selectedNode:'Selected term'}};
const metrics={frecuencia:['Frecuencia absoluta','Absolute frequency'],por_mil:['Frecuencia por mil','Frequency per thousand'],df:['Frecuencia documental (DF)','Document frequency (DF)'],dp:['Dispersión (DP)','Dispersion (DP)'],especificidad_log2:['Especificidad (log₂)','Specificity (log₂)']};
const scenarios={completo:['Vocabulario completo','Full vocabulary'],sin_funcionales:['Sin funcionales','Without function words'],contenido:['Vocabulario de contenido','Content vocabulary'],contenido_sin_pan:['Contenido sin «pan»','Content without “pan”']};
// All values are written through textContent; no HTML from labels or data.
export function mountLexicalExplorer(root,payload,{lang='es',documents={},initialMode='ind'}={}){
  const m=lexicalModel(payload), en=lang==='en', ix=en?1:0, s=strings[en?'en':'es'];
  const doc=id=>id===null?s.corpus:(documents[id]??id);
  const number=n=>new Intl.NumberFormat(en?'en-GB':'es-ES',{maximumFractionDigits:6}).format(n);
  const el=(tag,text,cls)=>{const a=root.ownerDocument.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const add=(parent,...children)=>{parent.append(...children);return parent;};
  function select(label,opts){const wrap=el('label',undefined,'lex-field'), field=el('select');for(const [v,t] of opts){const o=el('option',t);o.value=v;field.append(o);}add(wrap,el('span',label),field);return [wrap,field];}
  function table(headers,caption){const wrap=el('div',undefined,'lex-table-wrap'),tbl=el('table');const cap=el('caption',caption),head=el('thead'),row=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';row.append(th);}head.append(row);const body=el('tbody');add(tbl,cap,head,body);wrap.append(tbl);return [wrap,body];}
  function line(body,cells){const tr=el('tr');for(const c of cells){const td=el('td');if(typeof c==='string')td.textContent=c;else td.append(c);tr.append(td);}body.append(tr);}
  function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
  const announce=el('p',undefined,'lex-status');announce.setAttribute('role','status');
  const search=el('input');search.type='search';search.placeholder=en?'e.g. memory':'p. ej., memoria';
  const searchLabel=add(el('label',undefined,'lex-field'),el('span',s.search),search);
  const [coverageWrap,coverage]=select(s.coverage,[['all',s.allTerms],['measures',s.withMeasures],['network',s.withNetwork]]);
  const list=el('select',undefined,'lex-terms');list.size=9;list.setAttribute('aria-label',s.select);
  const listLabel=add(el('label',undefined,'lex-field'),el('span',s.select),list);
  const pageText=el('span');let page=0,selected=null;
  const back=button(s.prev,()=>{page--;renderList();});const forward=button(s.next,()=>{page++;renderList();});
  const pagination=add(el('div',undefined,'lex-pagination'),back,pageText,forward);
  const pane=add(el('section',undefined,'lex-index'),el('h3',s.title),searchLabel,coverageWrap,announce,listLabel,pagination);
  const heading=el('h3',s.select,'lex-selected');heading.tabIndex=-1;
  const summary=el('p',undefined,'lex-status');
  const [scenarioWrap,scenario]=select(s.scenario,[['all',s.any],...scenarioCodes.map(x=>[x,scenarios[x][ix]])]);
  const scopes=[...new Set([...m.measures.values()].flat().map(x=>x.documento))];
  const [scopeWrap,scope]=select(s.scope,[['all',s.scopeAll],...scopes.map(x=>[x??'corpus',doc(x)])]);
  const [metricWrap,metric]=select(s.metric,[['all',s.all],...metricCodes.map(x=>[x,metrics[x][ix]])]);
  const [indicatorTable,indicatorBody]=table([s.metric,s.scope,s.scenario,s.value,s.denominator],s.ind);
  const noMeasures=el('p',s.noMeasures,'lex-status');
  const networkScenarios=new Set([...m.networks.values()].map(r=>r.escenario));
  const [networkWrap,network]=select(s.network,[...m.networks.values()].map(r=>[r.red_id,`${doc(r.documento)} · ${r.ventana} ${s.window}${networkScenarios.size>1?' · '+scenarios[r.escenario][ix]:''}`]));
  const minimum=el('input');minimum.type='number';minimum.step='1';minimum.min='1';
  const minimumWrap=add(el('label',undefined,'lex-field'),el('span',s.min),minimum);
  const [orderWrap,order]=select(s.sort,[['n',s.pairs],['pmi_bits',s.pmi]]);
  const dimensions=el('p',undefined,'lex-status');
  const [relationsTable,relationsBody]=table([s.from,s.to,s.pairs,s.pmi,s.support],s.table);
  const [graphScopeWrap,graphScope]=select(s.graphScope,[['near',s.neighborhood],['whole',s.whole]]);
  const graphPane=el('div',undefined,'lex-graph-pane'),graphFrame=el('div',undefined,'lex-graph-frame');
  const graphHelp=add(el('details'),el('summary',en?'How to explore the graph':'Cómo explorar la red'),el('p',s.graphHelp,'lex-status')),graphLegend=el('p',`● ${s.selectedNode} · – – ${s.negative}`,'lex-status'),graphEmpty=el('p',s.noGraph,'lex-status');
  const layoutCache=new Map();let view='graph',zoom=1,centerX=400,centerY=230,relationPage=0,currentSVG=null;
  function viewport(){if(currentSVG){const w=800/zoom,h=460/zoom;centerX=Math.max(w/2,Math.min(800-w/2,centerX));centerY=Math.max(h/2,Math.min(460-h/2,centerY));currentSVG.setAttribute('viewBox',`${centerX-w/2} ${centerY-h/2} ${w} ${h}`);}}
  const zoomIn=button(s.zoomIn,()=>{zoom=Math.min(4,zoom*1.35);viewport();}),zoomOut=button(s.zoomOut,()=>{zoom=Math.max(1,zoom/1.35);viewport();}),reset=button(s.reset,()=>{zoom=1;centerX=400;centerY=230;viewport();});
  const zoomControls=add(el('div',undefined,'lex-graph-controls'),zoomIn,zoomOut,reset);
  add(graphPane,graphFrame,zoomControls,graphEmpty,graphLegend,graphHelp);
  const graphButton=button(s.graph,()=>{view='graph';renderRelations();}),tableButton=button(s.table,()=>{view='table';renderRelations();});
  const views=add(el('div',undefined,'lex-modes'),graphButton,tableButton);views.setAttribute('role','group');views.setAttribute('aria-label',s.rel);
  const relationPageText=el('span'),relationPrev=button(s.prev,()=>{relationPage--;renderRelations();}),relationNext=button(s.next,()=>{relationPage++;renderRelations();});
  const relationPagination=add(el('div',undefined,'lex-pagination'),relationPrev,relationPageText,relationNext),tablePane=add(el('div'),relationsTable,relationPagination);
  const noNeighbors=el('p',s.noNeighbors,'lex-status');
  const details=el('details');add(details,el('summary',s.details),el('p',s.frequencyInfo),el('p',s.pmiInfo),el('p',s.networkInfo));
  const controls=(...c)=>add(el('div',undefined,'lex-controls'),...c);
  const spec=el('div',undefined,'lex-spec');
  const ind=add(el('section',undefined,'lex-panel'),controls(metricWrap,scopeWrap,scenarioWrap),noMeasures,indicatorTable,spec);ind.setAttribute('aria-label',s.ind);
  const rel=add(el('section',undefined,'lex-panel'),controls(networkWrap,minimumWrap,orderWrap,graphScopeWrap),views,noNeighbors,graphPane,tablePane,dimensions);rel.setAttribute('aria-label',s.rel);
  let mode=initialMode==='rel'?'rel':'ind';
  const showInd=button(s.ind,()=>{mode='ind';renderSelected();});const showRel=button(s.rel,()=>{mode='rel';renderSelected();});
  const modes=add(el('div',undefined,'lex-modes'),showInd,showRel);modes.setAttribute('role','group');modes.setAttribute('aria-label',en?'Exploration mode':'Modo de exploración');
  const content=add(el('div',undefined,'lex-content'),heading,summary,modes,ind,rel,details,el('p',`${s.source}: ${m.source}`,'lex-status'));
  root.replaceChildren(add(el('div',undefined,'lex-workspace'),pane,content));
  function renderIndicators(){
    const rows=(m.measures.get(selected)??[]).filter(x=>(metric.value==='all'||x.metrica===metric.value)&&(scenario.value==='all'||x.escenario===scenario.value)&&(scope.value==='all'||(x.documento??'corpus')===scope.value));
    indicatorBody.replaceChildren();spec.replaceChildren();indicatorTable.hidden=!rows.length;noMeasures.hidden=!!rows.length;
    for(const i of rows){line(indicatorBody,[metrics[i.metrica][ix],doc(i.documento),scenarios[i.escenario][ix],number(i.valor),number(i.denominador)]);if(i.especificidad){const d=el('details');const p=i.especificidad;add(d,el('summary',`${s.specificity} · ${doc(i.documento)}`),el('p',`n (doc.) = ${number(p.n_articulo)}; n (rest) = ${number(p.n_resto)}; N (doc.) = ${number(p.N_articulo)}; N (rest) = ${number(p.N_resto)}; α = ${number(p.seudoconteo_evento)}; β = ${number(p.seudoconteo_complemento)}; log = ${number(p.base_logaritmo)}; min. = ${number(p.minimo_apariciones)}`));spec.append(d);}}
  }
  function chooseTerm(id,focusGraph=false){if(graphScope.value==='near'){zoom=1;centerX=400;centerY=230;}search.value='';coverage.value='all';selected=id;page=0;relationPage=0;renderList(true);if(focusGraph){const target=[...graphFrame.querySelectorAll('[data-term]')].find(x=>x.getAttribute('data-term')===id);(target??heading).focus();}else heading.focus();}
  const svgEl=(tag,attrs={})=>{const node=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node;};
  function drawGraph(r,selection,whole){
    graphFrame.replaceChildren();currentSVG=null;graphEmpty.hidden=!!selection.ids.length;zoomControls.hidden=!selection.ids.length;graphLegend.hidden=!selection.ids.length;graphFrame.hidden=!selection.ids.length;
    if(!selection.ids.length)return;
    const svg=svgEl('svg',{viewBox:'0 0 800 460',role:'group','aria-label':s.graphDesc,class:'lex-graph'});currentSVG=svg;
    let positions;if(whole){if(!layoutCache.has(r.red_id))layoutCache.set(r.red_id,graphLayout(r.nodos.map(n=>n.id),r.aristas));positions=layoutCache.get(r.red_id);}else positions=neighborhoodLayout(selection.ids,selected);
    const edges=svgEl('g',{'aria-hidden':'true'}),nodes=svgEl('g'),counts=new Map(selection.ids.map(id=>[id,0]));
    for(const e of selection.edges){counts.set(e.origen,(counts.get(e.origen)??0)+1);if(e.destino!==e.origen)counts.set(e.destino,(counts.get(e.destino)??0)+1);}
    const max=Math.max(1,...selection.edges.map(e=>e.n));
    for(const e of selection.edges){const a=positions.get(e.origen),b=positions.get(e.destino);if(!a||!b)continue;const focus=e.origen===selected||e.destino===selected;
      const style={class:`lex-edge${focus?' is-incident':''}${e.pmi_bits<0?' is-negative':''}`,'stroke-width':.8+2.6*Math.sqrt(e.n/max)};
      const edge=e.origen===e.destino?svgEl('circle',{...style,cx:a.x+7,cy:a.y-7,r:9,fill:'none'}):svgEl('line',{...style,x1:a.x,y1:a.y,x2:b.x,y2:b.y});
      const title=svgEl('title');title.textContent=`${m.terms.get(e.origen).etiqueta} — ${m.terms.get(e.destino).etiqueta}: ${s.pairs} ${number(e.n)} · ${s.pmi} ${number(e.pmi_bits)}`;edge.append(title);edges.append(edge);
    }
    const top=new Set([...selection.ids].sort((a,b)=>counts.get(b)-counts.get(a)||a.localeCompare(b)).slice(0,whole?8:18)),visibleIds=selection.ids,focusId=visibleIds.includes(selected)?selected:visibleIds[0],elements=[];
    for(const id of visibleIds){const p=positions.get(id);if(!p)continue;const active=id===selected,label=m.terms.get(id).etiqueta;
      const g=svgEl('g',{class:`lex-node${active?' is-selected':''}${top.has(id)||active?' has-label':''}`,transform:`translate(${p.x} ${p.y})`,role:'button',tabindex:id===focusId?0:-1,'aria-label':label+(active?' · '+s.selectedNode:''),'aria-pressed':active?'true':'false','data-term':id});
      const title=svgEl('title');title.textContent=label;const hit=svgEl('circle',{r:14,class:'lex-node-hit'}),circle=svgEl('circle',{r:active?9:Math.min(7,3.8+Math.sqrt(counts.get(id)??0)*.7),class:'lex-node-dot'}),text=svgEl('text',{x:0,y:active?-16:-11,'text-anchor':'middle',class:'lex-node-label'});text.textContent=label;
      g.append(title,hit,circle,text);g.addEventListener('focus',()=>{if(zoom>1){centerX=p.x;centerY=p.y;viewport();}});g.addEventListener('click',()=>chooseTerm(id,true));
      g.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();chooseTerm(id,true);}else if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const i=elements.indexOf(g),next=event.key==='Home'?0:event.key==='End'?elements.length-1:(i+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+elements.length)%elements.length;for(const x of elements)x.setAttribute('tabindex','-1');elements[next].setAttribute('tabindex','0');elements[next].focus();}});
      elements.push(g);nodes.append(g);
    }
    const chosen=elements.find(x=>x.getAttribute('data-term')===selected);if(chosen)nodes.append(chosen);
    svg.append(edges,nodes);graphFrame.append(svg);viewport();
    let drag=null;svg.addEventListener('pointerdown',event=>{if(zoom<=1||event.target.closest('.lex-node')||event.button!==0)return;drag={x:event.clientX,y:event.clientY,cx:centerX,cy:centerY};svg.setPointerCapture(event.pointerId);});svg.addEventListener('pointermove',event=>{if(!drag)return;const rect=svg.getBoundingClientRect(),scale=Math.min(rect.width/(800/zoom),rect.height/(460/zoom));if(scale>0){centerX=drag.cx-(event.clientX-drag.x)/scale;centerY=drag.cy-(event.clientY-drag.y)/scale;viewport();}});for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,()=>drag=null);
  }
  function renderRelations(){
    const r=m.networks.get(network.value);relationsBody.replaceChildren();
    graphButton.setAttribute('aria-pressed',String(view==='graph'));tableButton.setAttribute('aria-pressed',String(view==='table'));graphPane.hidden=view!=='graph';tablePane.hidden=view!=='table';
    if(!r){dimensions.textContent=s.networkUnavailable;graphPane.hidden=true;tablePane.hidden=true;noNeighbors.hidden=true;return;}
    const threshold=Math.max(r.minimo_pares,Math.ceil(Number(minimum.value)||r.minimo_pares)),whole=graphScope.value==='whole',selection=graphSelection(r,selected,threshold,whole,order.value),rows=selection.edges;
    relationsTable.hidden=!rows.length;noNeighbors.hidden=!!rows.length;
    const dim=x=>`${number(x.nodos)} ${s.nodes} / ${number(x.aristas)} ${s.edges}`;
    dimensions.textContent=`${s.scenario}: ${scenarios[r.escenario][ix]}. ${s.original}: ${dim(r.dimensiones_originales)}. ${s.editorial}: ${dim(r.dimensiones_subgrafo)}. ${s.observed}: ${number(r.pares_observados)}. ${s.selection}: ${dim({nodos:selection.ids.length,aristas:rows.length})}.`;
    if(view==='graph'){drawGraph(r,selection,whole);return;}
    const size=30,pages=Math.max(1,Math.ceil(rows.length/size));relationPage=Math.max(0,Math.min(relationPage,pages-1));relationPagination.hidden=pages<=1;relationPrev.disabled=relationPage===0;relationNext.disabled=relationPage===pages-1;relationPageText.textContent=`${s.page} ${relationPage+1}/${pages}`;
    for(const e of rows.slice(relationPage*size,(relationPage+1)*size)){const term=id=>button(m.terms.get(id).etiqueta,()=>chooseTerm(id));line(relationsBody,[term(e.origen),term(e.destino),number(e.n),number(e.pmi_bits),number(e.documentos)]);}
  }
  function renderSelected(){const t=m.terms.get(selected);heading.textContent=t?.etiqueta??s.select;summary.textContent=t?`${m.measures.get(selected).length} ${s.measureCount} · ${m.inNetwork.has(selected)?s.inNet:s.notNet}`:'';modes.hidden=!t;details.hidden=!t;showInd.setAttribute('aria-pressed',String(mode==='ind'));showRel.setAttribute('aria-pressed',String(mode==='rel'));ind.hidden=!t||mode!=='ind';rel.hidden=!t||mode!=='rel';if(t){if(mode==='ind')renderIndicators();else renderRelations();}}
  const PAGE=30;
  function renderList(reveal=false){
    const found=m.search(search.value,coverage.value).sort((a,b)=>a.etiqueta.localeCompare(b.etiqueta,lang));
    const pages=Math.max(1,Math.ceil(found.length/PAGE));
    if(!found.some(t=>t.id===selected))selected=found[0]?.id??null;
    if(reveal&&selected)page=Math.floor(found.findIndex(t=>t.id===selected)/PAGE);
    page=Math.max(0,Math.min(page,pages-1));
    if(!found.slice(page*PAGE,(page+1)*PAGE).some(t=>t.id===selected))selected=found[page*PAGE]?.id??null;
    list.replaceChildren();list.size=Math.max(2,Math.min(8,found.slice(page*PAGE,(page+1)*PAGE).length));pagination.hidden=pages===1;for(const t of found.slice(page*PAGE,(page+1)*PAGE)){const o=el('option',t.etiqueta);o.value=t.id;list.append(o);}if(selected)list.value=selected;
    announce.textContent=found.length?`${number(found.length)} ${found.length===1?(en?'matching label':'etiqueta encontrada'):s.results}`:s.noTerms;list.disabled=!found.length;
    pageText.textContent=`${s.page} ${page+1}/${pages}`;back.disabled=page===0;forward.disabled=page>=pages-1;renderSelected();
  }
  search.addEventListener('input',()=>{page=0;renderList();});coverage.addEventListener('change',()=>{page=0;renderList();});list.addEventListener('change',()=>{selected=list.value;renderSelected();});
  for(const field of [metric,scope,scenario])field.addEventListener('change',renderIndicators);
  function resetGraph(){zoom=1;centerX=400;centerY=230;relationPage=0;}
  function networkChanged(){resetGraph();const r=m.networks.get(network.value);minimum.disabled=!r;order.disabled=!r;if(r){minimum.min=String(r.minimo_pares);minimum.value=String(r.minimo_pares);}renderRelations();}
  network.addEventListener('change',networkChanged);minimum.addEventListener('input',()=>{relationPage=0;renderRelations();});order.addEventListener('change',()=>{relationPage=0;renderRelations();});graphScope.addEventListener('change',()=>{resetGraph();renderRelations();});
  networkChanged();renderList();return m;
}
