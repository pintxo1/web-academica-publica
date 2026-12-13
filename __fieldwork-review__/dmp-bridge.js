// Local embedded edition protocol. No records or actor identifiers cross this bridge.
(() => {
  'use strict';
  const channel = 'dmp-fieldwork-1';
  const origin = location.origin;
  if (window.parent === window) return;
  const $ = id => document.getElementById(id);
  const modes = new Set(['panorama','temporal']);
  const explorations = new Set(['panorama','immediate','chain','subnet']);
  const actions = new Set(['temporal-start','temporal-prev-day','temporal-prev-event','temporal-play','temporal-next-event','temporal-next-day','temporal-end']);
  const ready = () => !!$('zoom-range') && !!$('temporal-slider') && !!$('mode-control');
  let previous = '', queued = false;
  const map = document.querySelector('main'), legend = $('dmp-map-key');
  let legendInitialized = false;
  const mapActions = new Set(['zoom-minus','zoom-plus','fit','reset','all','theme-light','pan-left','pan-up','pan-down','pan-right']);
  const countLabel = () => map?.querySelector('svg > text[x="1740"][y="49"]');
  function layoutLegend() {
    if (!map || !legend) return;
    if (!legendInitialized) {
      legendInitialized = true;
      legend.open = map.clientWidth >= 900;
    }
    // Resize only changes arrangement, never the reader's open/closed choice.
    const layout = !legend.open ? 'closed' : map.clientWidth >= 900 ? 'side' : 'stack';
    if (map.dataset.dmpKeyLayout !== layout) map.dataset.dmpKeyLayout = layout;
  }
  function fitAfterLegendToggle() {
    layoutLegend();
    // Refit through the original engine once the new grid has been laid out.
    requestAnimationFrame(() => { $('fit')?.click(); schedule(); });
  }
  function sync() {
    queued = false;
    if (!ready()) return;
    const exploration = document.querySelector('[data-exploration-choice][aria-pressed="true"]')?.dataset.explorationChoice || 'panorama';
    const wrapper = $('mode-control');
    const empty = exploration === 'panorama' || (exploration === 'immediate' && $('actor-exploration-hint').hidden && wrapper.querySelector('.presentation-filters').hidden);
    if (wrapper.dataset.dmpEmpty !== String(empty)) wrapper.dataset.dmpEmpty = String(empty);
    const header = document.querySelector('header');
    if (header.dataset.dmpEmpty !== String(empty)) header.dataset.dmpEmpty = String(empty);
    const slider = $('temporal-slider');
    if (legend) legend.querySelector('.dmp-map-key-temporal').hidden = $('display-mode').value !== 'temporal';
    layoutLegend();
    const counts = /^(\d+) nodos · (\d+) relaciones$/.exec(countLabel()?.textContent.trim() || '');
    const zoom = $('zoom-range');
    const state = {legendOpen:!!legend?.open, mapZoom:Number(zoom.value), zoomMin:Number(zoom.min), zoomMax:Number(zoom.max), zoomStep:Number(zoom.step), zoomText:$('zoom-percent').textContent.trim(), allLabels:$('all').textContent.trim()==='Etiquetas principales', light:$('theme-light').getAttribute('aria-checked')==='true', nodes:counts?Number(counts[1]):null, edges:counts?Number(counts[2]):null, mode:$('display-mode').value, exploration, playing:$('temporal-play').textContent.trim()==='Pausar', date:slider.getAttribute('aria-valuetext') || '', value:Number(slider.value), min:Number(slider.min), max:Number(slider.max), speed:$('temporal-speed').value, skip:$('temporal-skip-empty').checked};
    const serialized = JSON.stringify(state);
    if (serialized !== previous) {previous = serialized;parent.postMessage({channel,type:'state',state},origin);}
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(sync);}}
  function setValue(el,value,event){el.value=String(value);el.dispatchEvent(new Event(event,{bubbles:true}));}
  window.addEventListener('message', event => {
    if (event.origin !== origin || event.source !== parent || event.data?.channel !== channel || !ready()) return;
    const {type,value} = event.data;
    if (type === 'hello') {previous='';sync();return;}
    if (type === 'mode' && modes.has(value)) {
      // Temporal playback always starts with the whole field, not a hidden panorama filter.
      if (value === 'temporal' && $('display-mode').value !== 'temporal') document.querySelector('[data-exploration-choice="panorama"]')?.click();
      setValue($('display-mode'),value,'change');
    }
    else if (type === 'exploration' && explorations.has(value) && $('display-mode').value === 'panorama') document.querySelector(`[data-exploration-choice="${value}"]`)?.click();
    else if (type === 'action' && actions.has(value) && $('display-mode').value === 'temporal') $(value)?.click();
    else if (type === 'legend' && typeof value === 'boolean' && legend) legend.open = value;
    else if (type === 'map-action' && mapActions.has(value)) $(value)?.click();
    else if (type === 'map-zoom' && Number.isFinite(value) && value>=Number($('zoom-range').min) && value<=Number($('zoom-range').max)) setValue($('zoom-range'),value,'input');
    else if (type === 'speed' && ['1','2','4'].includes(value)) setValue($('temporal-speed'),value,'change');
    else if (type === 'skip' && typeof value === 'boolean') {$('temporal-skip-empty').checked=value;$('temporal-skip-empty').dispatchEvent(new Event('change',{bubbles:true}));}
    else if (type === 'date' && Number.isInteger(value) && value>=Number($('temporal-slider').min) && value<=Number($('temporal-slider').max) && $('display-mode').value === 'temporal') setValue($('temporal-slider'),value,'input');
    schedule();
  });
  // Observe only control DOM, not the hundreds of changing SVG elements.
  function attach(){
    if (!ready()) return;
    observer.disconnect();
    if (map && 'ResizeObserver' in window) new ResizeObserver(layoutLegend).observe(map);
    window.addEventListener('resize',layoutLegend);
    legend?.addEventListener('toggle',fitAfterLegendToggle);
    const controls = new MutationObserver(schedule);
    for (const element of [document.querySelector('header'),$('temporal-controls')]) controls.observe(element,{subtree:true,attributes:true,childList:true,characterData:true});
    if(countLabel()) controls.observe(countLabel(),{childList:true,characterData:true,subtree:true});
    controls.observe(document.body,{attributes:true,attributeFilter:['data-theme']});
    document.addEventListener('input',schedule);document.addEventListener('change',schedule);document.addEventListener('click',schedule);
    sync();
  }
  const observer = new MutationObserver(attach);
  if(ready()) attach();else observer.observe(document.body,{childList:true,subtree:true});
})();
