/* Reuse the approved catalogue, without a second bibliography to maintain. */
(() => {
 const en=document.documentElement.lang==='en', t=(es,english)=>en?english:es, local=path=>en?'/en'+path:path;

  const target = document.getElementById('cv-publications');
  if (target && Array.isArray(window.DMP_PUBLICACIONES)) {
    const list = document.createElement('ul');
    list.className = 'cv-list';
    for (const pub of window.DMP_PUBLICACIONES) {
      const li = document.createElement('li');
      const title=document.createElement('span'); title.lang='es'; title.textContent=pub.title;
      li.append(document.createTextNode(`${pub.year}. `),title,document.createTextNode('. '));
      const journal = document.createElement('em'); journal.textContent = pub.journal;
      li.append(journal, document.createTextNode([pub.volume, pub.pages].filter(Boolean).map(v => ', ' + v).join('') + '. '));
      const a = document.createElement('a'); a.href = pub.publisher || pub.handle; a.textContent = t("Publicación ↗","Publication ↗");
      if (/^https?:/i.test(a.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = t("Se abre en una pestaña nueva","Opens in a new tab"); }
      li.append(a); list.append(li);
    }
    target.append(list);
  }
  const print = document.querySelector('.cv-print');
  if (print) { print.hidden = false; print.addEventListener('click', () => window.print()); }
})();
