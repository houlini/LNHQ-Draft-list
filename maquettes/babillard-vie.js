/* =========================================================================
   LNHQ — Le babillard prend vie (voir babillard-vie.css). lnhq.ca seulement.
   Pose la lumière des lampes, la poussière et les classes d'animation. Rien ici n'est
   nécessaire pour lire la page : sans ce script, tout est affiché, immobile.
   ========================================================================= */
(function(){
  const scene = document.getElementById('scene'), zoom = document.getElementById('zoom'), app = document.getElementById('mApp');
  if(!scene || !zoom) return;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const div = (cls, vars) => { const d = document.createElement('i'); d.className = cls; Object.entries(vars || {}).forEach(([k, v]) => d.style.setProperty('--' + k, v)); return d; };

  /* ---------- Lumière (toujours) ---------- */
  const vie = div('bb-vie'), air = div('bb-air'), nuit = div('bb-nuit');
  [vie, air, nuit].forEach(x => x.setAttribute('aria-hidden', 'true'));
  const LAMPES = [18.6, 37.4, 55.8];   // centre des 3 lampes de la photo (% de la largeur)
  LAMPES.forEach((x, i) => vie.append(div('bb-lampe', { lx: x + '%', i })));
  scene.append(vie, air, nuit);
  if(reduit.matches) return;

  /* ---------- Poussière : 5 grains par lampe ---------- */
  const entre = (a, b) => a + Math.random() * (b - a);
  LAMPES.forEach(x => { for(let k = 0; k < 5; k++) air.append(div('bb-poussiere', {
    px: entre(x - 8, x + 8).toFixed(1) + '%', py: entre(27, 50).toFixed(1) + '%', pt: entre(.13, .28).toFixed(2) + 'cqw',
    dx: entre(-2.5, 2.5).toFixed(1) + 'cqw', po: entre(.35, .8).toFixed(2), pd: entre(11, 20).toFixed(1) + 's', pr: '-' + entre(0, 18).toFixed(1) + 's' })); });

  /* ---------- Arrivée ---------- */
  // Les lampes ne s'allument qu'une fois par session ; ensuite, seulement une courte arrivée des feuilles.
  let premiere = true;
  try{ premiere = !sessionStorage.getItem('lnhq-lampes'); }catch(e){}
  scene.querySelectorAll('.bb-zone').forEach((z, i) => z.style.setProperty('--i', i));
  scene.querySelectorAll('.bb-medaille').forEach((m, i) => m.style.setProperty('--i', i));
  function arriver(){
    scene.classList.add('anime');
    if(premiere){ scene.classList.add('premiere'); try{ sessionStorage.setItem('lnhq-lampes', '1'); }catch(e){} }
    premiere = false;
    if(app) app.classList.add('anime');
    // Les données arrivent en quelques secondes ; après, un rafraîchissement ne rejoue rien.
    setTimeout(() => { scene.classList.remove('anime', 'premiere'); if(app) app.classList.remove('anime'); }, 6000);
  }
  // Lien direct vers une section : le babillard est caché, l'arrivée se joue à la fermeture de la feuille.
  let arrive = zoom.hidden;
  if(arrive) arriver();
  new MutationObserver(() => {
    if(!zoom.hidden) return;
    if(!arrive){ arrive = true; arriver(); return; }
    // Retour au babillard : la pièce se rallume doucement au lieu de réapparaître d'un coup.
    nuit.animate([{ opacity: .5 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
    if(app) app.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }).observe(zoom, { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- Téléphone ---------- */
  if(!app || !('IntersectionObserver' in window)) return;
  const scores = app.querySelector('.bm-scores');
  const numeroter = () => [...scores.children].forEach((c, i) => c.style.setProperty('--i', i));
  if(scores){ numeroter(); new MutationObserver(numeroter).observe(scores, { childList: true }); }
  if(!matchMedia('(max-width:899px)').matches) return;
  // Seulement les sections plus bas que l'écran : rien de ce qu'on voit déjà ne disparaît.
  const vues = new IntersectionObserver(es => es.forEach(e => {
    if(e.isIntersecting || e.boundingClientRect.top < 0){ e.target.classList.remove('bm-attend'); vues.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  // On mesure une fois les données affichées : avant, les sections vides tiennent toutes dans l'écran.
  const D = (window.BB && BB.donnees) || {};
  const pret = Promise.allSettled([D.liste, D.fils, D.rumeurs, D.resultats]);
  Promise.race([pret, new Promise(r => setTimeout(r, 3000))]).then(() => {
    if(!zoom.hidden) return;
    app.querySelectorAll('.bm-sec').forEach(s => {
      if(s.getBoundingClientRect().top < innerHeight) return;
      s.classList.add('bm-attend'); vues.observe(s);
    });
  });
})();
