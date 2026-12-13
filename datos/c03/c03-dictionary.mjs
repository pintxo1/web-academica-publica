// C-03 dictionary, verified local and static review. The full candidate dictionary is fetched only on demand.
const details=document.querySelector('[data-c03-dictionary]');
if(details){
  const root=details.querySelector('[data-c03-dictionary-root]');
  const en=document.documentElement.lang==='en', t=(es,english)=>en?english:es;
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const fmt=(n,d=2)=>Number(n).toLocaleString(en?'en-GB':'es-ES',{maximumFractionDigits:d});
  const norm=s=>s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu,'');
  const first=s=>s.toLocaleUpperCase('es').startsWith('Ñ')?'Ñ':norm(s).charAt(0).toUpperCase();
  const labels={'cuando-pan':'Cuando el pan','dato-construido':'Del dato construido','ishi':'Releyendo Ishi','nuevas-formas':'Nuevas formas','pan-ateneo':'Pan · Ateneo','reinvencion-pan':'Reinvención del pan','traducir-mundos':'Traducir mundos'};
  let loading=false,loaded=false;
  async function start(){
    if(!details.open||loaded||loading)return;
    loading=true;root.replaceChildren(make('p',t('Cargando diccionario…','Loading dictionary…')));
    try{
      const response=await fetch(new URL('diccionario.json',import.meta.url));if(!response.ok)throw Error('HTTP '+response.status);
      const envelope=await response.json();if(envelope.version!=='1.0.0-c03'||envelope.estado!=='candidato'||envelope.referencia_cientifica!=='DMP-2c-d09fd3add4f5e1dc')throw Error('Invalid candidate');
      mount(envelope.datos);loaded=true;
    }catch{const p=make('p',t('No se ha podido cargar el diccionario. Cierra y vuelve a abrir este apartado para reintentar.','Unable to load the dictionary. Close and reopen this section to retry.'));p.setAttribute('role','alert');root.replaceChildren(p);}finally{loading=false;}
  }
  details.addEventListener('toggle',start);start();
  function mount(data){
    const terms=[...data.terminos].sort((a,b)=>a.lema.localeCompare(b.lema,'es'));
    const byId=new Map(terms.map(x=>[x.id,x]));const incident=new Map(terms.map(x=>[x.id,[]]));
    for(const a of data.asociaciones){incident.get(a.origen).push(a);incident.get(a.destino).push(a);}
    let letter='M', selected=terms.find(x=>x.lema==='memoria')??terms[0], page=0, query='', windowSize=10, scope='all';const batch=80;
    const searchLabel=make('label',t('Buscar palabra o variante','Search for a word or variant'),'c03-dict-search');const input=make('input');input.type='search';input.placeholder=t('Por ejemplo, memoria','For example, memoria');searchLabel.append(input);
    const alphabet=make('div',undefined,'c03-alphabet');alphabet.setAttribute('role','group');alphabet.setAttribute('aria-label',t('Índice alfabético','Alphabetical index'));
    const result=make('p',undefined,'c03-caption');result.setAttribute('role','status');
    const layout=make('div',undefined,'c03-dict-layout'), left=make('div'), words=make('div',undefined,'c03-dict-words'), pagination=make('div',undefined,'c03-dict-pagination'), panel=make('section',undefined,'c03-dict-panel');
    panel.setAttribute('aria-label',t('Ficha de la palabra seleccionada','Selected word record'));left.append(result,words,pagination);layout.append(left,panel);root.replaceChildren(searchLabel,alphabet,layout);
    function updateAlphabet(){for(const b of alphabet.querySelectorAll('button'))b.setAttribute('aria-pressed',String(!query&&b.dataset.letter===letter));}
    for(const a of ['Todas',...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ']){const b=make('button',a==='Todas'?t('Todas','All'):a);b.type='button';b.dataset.letter=a;b.disabled=a!=='Todas'&&!terms.some(x=>first(x.lema)===a);b.addEventListener('click',()=>{letter=a;query='';input.value='';page=0;updateList(true);});alphabet.append(b);}
    input.addEventListener('input',()=>{query=input.value.trim();page=0;updateList(true);});
    function filtered(){const q=norm(query);return terms.filter(x=>q?norm(x.lema).includes(q)||x.variantes.some(v=>norm(v).includes(q)):letter==='Todas'||first(x.lema)===letter);}
    function updateList(reset){
      const matches=filtered();if(reset&&!matches.some(x=>x.id===selected?.id)){selected=matches[0]??null;scope='all';}
      if(reset&&query){const exact=matches.find(x=>norm(x.lema)===norm(query));if(exact&&selected?.id!==exact.id){selected=exact;scope='all';}}
      if(reset&&selected){const idx=matches.findIndex(x=>x.id===selected.id);if(idx>=0)page=Math.floor(idx/batch);}
      updateAlphabet();words.replaceChildren();pagination.replaceChildren();result.textContent=`${fmt(matches.length,0)} ${t('resultados','results')}`;
      for(const x of matches.slice(page*batch,(page+1)*batch)){const b=make('button',`${x.lema} · ${fmt(x.n,0)}`);b.type='button';b.lang='es';b.setAttribute('aria-pressed',String(selected?.id===x.id));b.addEventListener('click',()=>{selected=x;scope='all';for(const el of words.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===b));renderPanel();});words.append(b);}
      const prev=make('button',t('Anterior','Previous')),next=make('button',t('Siguiente','Next'));prev.type=next.type='button';prev.disabled=page===0;next.disabled=(page+1)*batch>=matches.length;prev.addEventListener('click',()=>{page--;updateList(false);});next.addEventListener('click',()=>{page++;updateList(false);});pagination.append(prev,make('span',`${matches.length?page+1:0}/${Math.ceil(matches.length/batch)}`),next);
      if(reset)renderPanel();
    }
    function table(headers,rows){const wrap=make('div',undefined,'c03-table-wrap');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',headers.join(' · '));const tab=make('table',undefined,'c03-table'),head=make('thead'),tr=make('tr'),body=make('tbody');for(const h of headers){const th=make('th',h);th.scope='col';tr.append(th);}head.append(tr);for(const row of rows){const line=make('tr');for(const [i,v] of row.entries()){const cell=make(i===0?'th':'td',v);if(!i)cell.scope='row';line.append(cell);}body.append(line);}tab.append(head,body);wrap.append(tab);return wrap;}
    function renderPanel(){
      panel.replaceChildren();if(!selected){panel.append(make('p',t('No hay coincidencias en el diccionario. Esto no demuestra ausencia en el texto original.','No dictionary matches. This does not establish absence from the original text.')));return;}
      const word=make('h3',selected.lema);word.lang='es';panel.append(word,make('p',`${fmt(selected.n,0)} ${t('apariciones','occurrences')} · ${fmt(selected.por_mil)} ${t('por mil palabras de contenido','per thousand content words')} · ${selected.df}/7 ${t('artículos','articles')}`));
      if(selected.variantes.length)panel.append(make('p',`${t('Formas agrupadas:','Grouped forms:')} ${selected.variantes.join(', ')}`,'c03-caption'));
      panel.append(table([t('Artículo','Article'),t('Apariciones','Count'),t('Por mil','Per thousand')],selected.distribucion.map(d=>[labels[d.documento],fmt(d.n,0),fmt(d.por_mil)])));
      const rels=incident.get(selected.id), sub=make('h4',t('Palabras próximas','Nearby words'));panel.append(sub);
      if(!rels.length){panel.append(make('p',t('Esta palabra no tiene asociaciones en las redes conservadas. Sus frecuencias sí están disponibles.','This word has no associations in the retained networks. Its frequencies are available.')));return;}
      const controls=make('div',undefined,'c03-dict-controls'),scopeLabel=make('label',t('Ámbito','Scope')),scopeSelect=make('select'),windowLabel=make('label',t('Distancia máxima','Maximum distance')),windowSelect=make('select'),network=make('div');
      const scopes=[...new Set(rels.map(a=>a.documento??'all'))];if(!scopes.includes(scope))scope=scopes.includes('all')?'all':scopes[0];
      for(const s of scopes){const o=make('option',s==='all'?t('Corpus completo','Whole corpus'):labels[s]);o.value=s;scopeSelect.append(o);}scopeSelect.value=scope;
      for(const v of [5,10]){const o=make('option',`${v} ${t('posiciones','positions')}`);o.value=String(v);windowSelect.append(o);}windowSelect.value=String(windowSize);scopeLabel.append(scopeSelect);windowLabel.append(windowSelect);controls.append(scopeLabel,windowLabel);panel.append(controls,network);
      function renderNetwork(){scope=scopeSelect.value;windowSize=Number(windowSelect.value);const rows=rels.filter(a=>(a.documento??'all')===scope&&a.ventana===windowSize).sort((a,b)=>b.n-a.n||b.pmi_bits-a.pmi_bits);network.replaceChildren();if(!rows.length){network.append(make('p',t('No hay asociaciones conservadas en esta selección. Prueba otra distancia o ámbito.','No retained associations for this selection. Try another distance or scope.')));return;}network.append(make('p',`${fmt(rows.length,0)} ${t('asociaciones conservadas, ordenadas por apariciones conjuntas','retained associations, ordered by joint occurrences')}`,'c03-caption'),table([t('Palabra','Word'),t('Apariciones conjuntas','Joint occurrences'),'PMI (bits)'],rows.map(a=>[byId.get(a.origen===selected.id?a.destino:a.origen).lema,fmt(a.n,0),fmt(a.pmi_bits)])));}
      scopeSelect.addEventListener('change',renderNetwork);windowSelect.addEventListener('change',renderNetwork);renderNetwork();
    }
    updateList(true);
  }
}
