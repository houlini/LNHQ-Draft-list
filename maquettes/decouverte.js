/* =========================================================================
   LNHQ — halo de découverte (babillard et bureau des DG, sur ordinateur)
   Aux premières visites, les objets cliquables de la photo clignotent doucement à l'arrivée
   (~6 s, sans contour) pour montrer qu'on peut cliquer dessus. Le halo d'un objet
   s'éteint dès qu'on l'a ouvert ; après 3 objets ouverts, tous s'éteignent
   (le visiteur a compris). Gardé dans ce navigateur (localStorage).
   Usage : LNHQ_decouverte('babillard', '.bb-zone[data-zone], .bb-objet[data-objet]', el => el.dataset.zone || el.dataset.objet);
   ========================================================================= */
window.LNHQ_decouverte = function(page, selecteur, cleDe){
  const CLE = 'lnhq-decouverte-' + page, ASSEZ = 3;
  let vus;
  try{ vus = new Set(JSON.parse(localStorage.getItem(CLE) || '[]')); }catch(e){ vus = new Set(); }
  if(vus.has('*') || vus.size >= ASSEZ) return;
  // Seulement avec une souris : sur téléphone, la photo n'est pas affichée (colonne / écran d'accueil).
  if(!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const sauver = () => { try{ localStorage.setItem(CLE, JSON.stringify([...vus])); }catch(e){} };
  const eteindreTout = () => document.querySelectorAll('.is-a-decouvrir').forEach(e => e.classList.remove('is-a-decouvrir'));
  const allumer = () => document.querySelectorAll(selecteur).forEach((e, i) => {
    const cle = cleDe(e);
    if(!cle || vus.has(cle)) return;
    e.classList.add('is-a-decouvrir');
    e.style.setProperty('--decalage', (i % 5) * 0.45 + 's');   // pas tous en même temps
  });
  allumer();
  // Les objets ajoutés plus tard (aperçus chargés après coup) : on rallume une fois les données arrivées.
  setTimeout(allumer, 2500);
  document.addEventListener('click', ev => {
    const e = ev.target.closest && ev.target.closest(selecteur);
    if(!e) return;
    const cle = cleDe(e);
    if(!cle || vus.has(cle)) return;
    vus.add(cle); e.classList.remove('is-a-decouvrir');
    if(vus.size >= ASSEZ){ vus.add('*'); eteindreTout(); }
    sauver();
  }, true);
};
