// Load the approved module on demand; no fixtures, no external services.
const roots=document.querySelectorAll('[data-scientific-module]');
const modules={
  lexical:['universo-lexico.json',()=>import('./lexical-explorer.mjs'),'mountLexicalExplorer'],
  affinity:['afinidades.json',()=>import('./affinity-explorer.mjs'),'mountAffinityExplorer'],
  bibliography:['bibliografia.json',()=>import('./bibliography-explorer.mjs'),'mountBibliographyExplorer'],
  trajectory:['trayectorias.json',()=>import('./trajectory-explorer.mjs'),'mountTrajectoryExplorer'],
  methodology:['metodologia.json',()=>import('./methodology-explorer.mjs'),'mountMethodologyExplorer']
};
const get=async name=>{const r=await fetch(new URL(name,import.meta.url));if(!r.ok)throw Error('HTTP '+r.status);const v=await r.json();if(v.fuente_version!=='DMP-2c-d09fd3add4f5e1dc'||v.version!=='0.3.0-c01b'||v.estado!=='propuesta')throw Error('Invalid scientific envelope');return v;};
async function mountScientific(root){
  const lang=document.documentElement.lang==='en'?'en':'es';
  try{
    const id=root.dataset.scientificModule,[file,load,mount]=modules[id];
    const [payload,records,engine]=await Promise.all([get(file),get('publicaciones.json'),load()]);
    const publications=records.datos.publicaciones;
    const documents=Object.fromEntries(publications.map(p=>[p.id,p.titulo]));
    const detailRoot=document.getElementById(id+'-scientific-detail');
    engine[mount](root,payload,{lang,publications,documents,detailRoot,initialMode:'rel'});
  }catch{const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=lang==='en'?'The scientific data could not be loaded. Reload the page or consult the catalogue.':'No se han podido cargar los datos científicos. Recarga la página o consulta el catálogo.';root.replaceChildren(p);}
}

for(const root of roots){
  const disclosure=root.closest('details');
  if(disclosure&&!disclosure.open){
    const onToggle=()=>{if(disclosure.open){disclosure.removeEventListener('toggle',onToggle);mountScientific(root);}};
    disclosure.addEventListener('toggle',onToggle);
  }else mountScientific(root);
}
