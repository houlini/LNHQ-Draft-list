/* =========================================================================
   LNHQ — App publique mobile (lnhq.ca sur téléphone < 900 px).
   Réutilise directement BB.donnees (zéro requête supplémentaire) pour afficher
   une vraie interface mobile sombre + orange LNHQ centrée sur les résultats,
   les annonces/nouvelles, le classement, les statistiques et le calendrier.
   ========================================================================= */
(function(){
  if(!window.BB || document.body.dataset.hote === 'bureau') return;
  const B = window.BB, R = window.LNHQ_RESULTATS;
  const { el, logo, lien, nomEq, slugEq, nombre, famille, prenomNom, photoUrl, fCourt, AUJ, EQUIPES, CODES } = B;
  const mob = document.querySelector('.bb-mobile');
  if(!mob) return;

  const estDef = (j, infos) => {
    const po = String((infos && infos.get(j.nom) && infos.get(j.nom).po) || j.po || '').split('/')[0].trim();
    return /^(LD|RD|D)$/i.test(po);
  };
  const parPoints = (a, b) => nombre(b.p) - nombre(a.p) || nombre(b.b) - nombre(a.b);
  const parVictoires = (a, b) => nombre(b.v) - nombre(a.v) || nombre(b.parr) - nombre(a.parr);

  const racine = el('div', 'bm-app');
  racine.id = 'mApp';

  /* ---------- 1. En-tête ---------- */
  const tete = el('header', 'bm-tete');
  const marque = el('a', 'bm-marque'); marque.href = '#';
  const lg = el('img'); lg.src = 'logo-lnhq.png'; lg.alt = 'LNHQ'; lg.width = 34; lg.height = 34;
  const mt = el('span', 'bm-marque-txt');
  mt.append(el('b', null, 'LNHQ'), el('small', null, 'Saison ' + B.saison()));
  marque.append(lg, mt);
  const dgBtn = el('a', 'bm-dg-btn', 'Espace DG ›'); dgBtn.href = 'https://dg.lnhq.ca/';
  tete.append(marque, dgBtn);
  racine.append(tete);

  /* ---------- 2. Alertes actives (En direct / On recrute) ---------- */
  const alertes = el('div', 'bm-alertes');
  const aLive = el('a', 'bm-alerte is-live'); aLive.href = lien('tv'); aLive.hidden = true;
  const liveC = el('span', 'bm-alerte-corps');
  const liveQui = el('span');
  liveC.append(el('b', null, 'En direct · LNHQ TV'), liveQui);
  aLive.append(el('span', 'bm-alerte-point'), liveC, el('span', 'bm-alerte-fl', '›'));

  const aRecrute = el('a', 'bm-alerte is-recrute'); aRecrute.href = lien('inscription'); aRecrute.hidden = true;
  const recC = el('span', 'bm-alerte-corps');
  const recTxt = el('span');
  recC.append(el('b', null, 'On recrute · DG'), recTxt);
  const recLogos = el('span', 'bm-alerte-logos');
  aRecrute.append(recC, recLogos, el('span', 'bm-alerte-fl', '›'));

  alertes.append(aLive, aRecrute);
  racine.append(alertes);

  // Miroir des alertes déjà vérifiées par babillard.js (zéro appel réseau en double).
  function syncAlertes(){
    const srcLive = document.querySelector('.bb-m-live');
    if(srcLive){
      aLive.hidden = srcLive.hidden;
      aLive.href = srcLive.href;
      const q = srcLive.querySelector('.bb-m-live-qui');
      liveQui.textContent = q ? q.textContent : '';
    }
    const srcRec = document.querySelector('.bb-m-recrute');
    if(srcRec){
      aRecrute.hidden = srcRec.hidden;
      const nb = srcRec.querySelector('.bb-m-recrute-nb');
      recTxt.textContent = nb ? nb.textContent : '';
      const imgs = [...srcRec.querySelectorAll('.bb-m-recrute-eqs img')].slice(0, 5);
      recLogos.replaceChildren(...imgs.map(im => im.cloneNode(true)));
    }
  }
  const srcAlertes = document.querySelector('.bb-m-alertes');
  if(srcAlertes){
    syncAlertes();
    new MutationObserver(syncAlertes).observe(srcAlertes, { subtree: true, childList: true, attributes: true, characterData: true });
  }

  /* ---------- Helper section ---------- */
  function section(titre, lienTxt, lienHref, extra){
    const s = el('section', 'bm-sec');
    const h = el('div', 'bm-sec-tete');
    h.append(el('h2', 'bm-sec-titre', titre));
    if(extra) h.append(extra);
    if(lienTxt && lienHref){
      const a = el('a', 'bm-sec-lien', lienTxt + ' ›'); a.href = lienHref;
      h.append(a);
    }
    s.append(h);
    return s;
  }

  /* ---------- 3. Derniers résultats (cartes horizontales) ---------- */
  const secRes = section('Derniers résultats', 'Tous', lien('resultats'));
  const scores = el('div', 'bm-scores');
  scores.append(el('p', 'bm-vide', 'Chargement des résultats…'));
  secRes.append(scores);
  racine.append(secRes);

  B.donnees.liste.then(liste => {
    const recents = (liste || []).slice(0, 12);
    if(!recents.length){ scores.replaceChildren(el('p', 'bm-vide', 'Aucun résultat pour l’instant.')); return; }
    scores.replaceChildren(...recents.map(r => {
      const a = el('a', 'bm-sc'); a.href = lien('match', { num: r.match });
      const vG = Number(r.butsV) > Number(r.butsD);
      const haut = el('div', 'bm-sc-haut');
      const finTxt = r.fin ? (R.FINS[r.fin] || r.fin).replace('Prolongation', 'PROL').replace('Tirs de barrage', 'TB') : 'Final';
      haut.append(el('span', r.fin ? 'bm-sc-fin' : '', finTxt), el('span', null, r.date ? fCourt.format(B.parse(r.date)) : ''));
      const ligne = (code, buts, gagne) => {
        const l = el('div', 'bm-sc-ligne' + (gagne ? ' is-gagne' : ''));
        l.append(logo(code), el('span', null, code), el('b', null, String(buts)));
        return l;
      };
      a.append(haut, ligne(r.visiteur, r.butsV, vG), ligne(r.domicile, r.butsD, !vG));
      return a;
    }));
  });

  /* ---------- 4. Annonces & Nouvelles ---------- */
  const secNews = section('Annonces & Nouvelles', 'La Gazette', lien('journal'));
  const carteNews = el('div', 'bm-carte');
  const zoneNews = el('div'); zoneNews.append(el('p', 'bm-vide', 'Chargement des nouvelles…'));
  const piedNews = el('div', 'bm-pied-liens');
  [['Annonces', lien('annonces')], ['Nouvelles', lien('journal', { fil: 'nouvelles' })], ['Rumeurs', lien('journal', { fil: 'rumeurs' })]]
    .forEach(([txt, href]) => { const a = el('a', null, txt + ' ›'); a.href = href; piedNews.append(a); });
  carteNews.append(zoneNews, piedNews);
  secNews.append(carteNews);
  racine.append(secNews);

  Promise.all([B.donnees.fils, B.donnees.rumeurs]).then(([f, rum]) => {
    const ann = f.annonces || [], nouv = f.articles || [], rums = (rum && rum.rumeurs) || [];
    // À la une : la plus récente entre la dernière annonce et la dernière nouvelle.
    const a0 = ann[0], n0 = nouv[0];
    const une = a0 && n0 ? ((a0.date || 0) >= (n0.date || 0) ? a0 : n0) : (a0 || n0);
    const blocs = [];
    if(une){
      const estAnn = une.fil === 'annonce';
      const hero = el('a', 'bm-une');
      hero.href = estAnn ? lien('annonces', { n: une.id || null }) : lien('journal', { fil: 'nouvelles', n: une.id || null });
      if(une.photos && une.photos.length){
        hero.classList.add('a-photo');
        const eq = [...EQUIPES.values()].find(t => t.name === une.equipe || t.code === une.equipe);
        hero.style.backgroundImage = `url("${photoUrl(une.photos[0], 640)}"), url("${eq ? 'Logos/' + eq.code + '.png' : 'logo-lnhq.png'}")`;
      }
      const bdg = el('span', 'bm-badge' + (estAnn ? ' is-annonce' : ''), estAnn ? 'Annonce' : (une.type && une.type !== 'Général' ? une.type : 'Nouvelle'));
      const meta = [une.equipe && une.equipe !== 'Ligue' ? une.equipe : '', une.date ? fCourt.format(une.date) : ''].filter(Boolean).join(' · ');
      hero.append(bdg, el('b', null, une.titre), el('small', null, meta));
      blocs.push(hero);
    }
    const listeBr = el('div', 'bm-breves');
    const items = [];
    // Autre annonce/nouvelle récente + 1 rumeur en vedette.
    const autresAnn = ann.filter(x => x !== une).slice(0, 1);
    const autresNouv = nouv.filter(x => x !== une).slice(0, 2 - autresAnn.length);
    autresAnn.forEach(x => items.push({ tag: 'Annonce', cls: 'is-annonce', date: x.date ? fCourt.format(x.date) : '', titre: x.titre, href: lien('annonces', { n: x.id || null }) }));
    autresNouv.forEach(x => items.push({ tag: x.equipe || 'Nouvelle', cls: '', date: x.date ? fCourt.format(x.date) : '', titre: x.titre, href: lien('journal', { fil: 'nouvelles', n: x.id || null }) }));
    if(rums.length) items.push({ tag: 'Rumeur', cls: '', date: 'Marché', titre: rums[0].titre, href: lien('journal', { fil: 'rumeurs' }) });
    items.forEach(it => {
      const a = el('a', 'bm-breve'); a.href = it.href;
      const m = el('div', 'bm-breve-meta' + (it.cls ? ' ' + it.cls : ''));
      m.append(document.createTextNode(it.tag), it.date ? el('span', null, '· ' + it.date) : '');
      a.append(m, el('b', null, it.titre), el('span', 'bm-breve-fl', '›'));
      listeBr.append(a);
    });
    if(listeBr.children.length) blocs.push(listeBr);
    if(!blocs.length) blocs.push(el('p', 'bm-vide', 'Aucune nouvelle pour l’instant.'));
    zoneNews.replaceChildren(...blocs);
  });

  /* ---------- 5. Classement (Est / Ouest interactif) ---------- */
  let confActive = 0;
  const segCl = el('div', 'bm-seg'); segCl.setAttribute('role', 'group'); segCl.setAttribute('aria-label', 'Conférence');
  const bEst = el('button', null, 'Est'); bEst.type = 'button'; bEst.setAttribute('aria-pressed', 'true');
  const bOuest = el('button', null, 'Ouest'); bOuest.type = 'button'; bOuest.setAttribute('aria-pressed', 'false');
  segCl.append(bEst, bOuest);
  const secCl = section('Classement', 'Complet', lien('classement'), segCl);
  const carteCl = el('div', 'bm-carte');
  const zoneCl = el('div'); zoneCl.append(el('p', 'bm-vide', 'Chargement du classement…'));
  const piedCl = el('div', 'bm-carte-pied');
  const lCl1 = el('a', null, 'Classement complet ›'); lCl1.href = lien('classement');
  const lCl2 = el('a', null, 'Stats d’équipe ›'); lCl2.href = lien('stats-equipes');
  piedCl.append(lCl1, lCl2);
  carteCl.append(zoneCl, piedCl);
  secCl.append(carteCl);
  racine.append(secCl);

  let resCache = null;
  function rendreCl(){
    if(!resCache) return;
    const conf = (R.CONFERENCES || [])[confActive];
    const codes = conf ? conf.divisions.flatMap(d => d.equipes) : CODES;
    const rows = R.classement(resCache, codes).slice(0, 5);
    const t = el('table', 'bm-tab');
    const th = el('thead'), trH = el('tr');
    [['#', ''], ['Équipe', 'is-g'], ['PJ', ''], ['Fiche', ''], ['DIFF', ''], ['PTS', '']].forEach(([l, c]) => trH.append(el('th', c, l)));
    th.append(trH);
    const tb = el('tbody');
    rows.forEach((e, i) => {
      const tr = el('tr', i === 0 && e.pts > 0 ? 'is-top' : '');
      const eq = el('td', 'bm-nom');
      const a = el('a', 'bm-eq-lien'); a.href = lien('equipe', { team: slugEq(e.code) });
      a.append(logo(e.code), el('span', null, nomEq(e.code)));
      eq.append(a);
      const diff = (e.bp || 0) - (e.bc || 0);
      const tdDiff = el('td', 'bm-diff ' + (diff > 0 ? 'is-pos' : diff < 0 ? 'is-neg' : ''), (diff > 0 ? '+' : '') + diff);
      tr.append(el('td', 'bm-rg', String(i + 1)), eq, el('td', null, String(e.pj)), el('td', null, `${e.v}-${e.d}-${e.dp}`), tdDiff, el('td', 'bm-pts', String(e.pts)));
      tb.append(tr);
    });
    t.append(th, tb);
    zoneCl.replaceChildren(t);
  }
  bEst.addEventListener('click', () => { confActive = 0; bEst.setAttribute('aria-pressed', 'true'); bOuest.setAttribute('aria-pressed', 'false'); rendreCl(); });
  bOuest.addEventListener('click', () => { confActive = 1; bEst.setAttribute('aria-pressed', 'false'); bOuest.setAttribute('aria-pressed', 'true'); rendreCl(); });
  B.donnees.resultats.then(res => { resCache = res; rendreCl(); });

  /* ---------- 6. Statistiques — Meneurs (ATT / DÉF / GAR) ---------- */
  let catStats = 'att';
  const segSt = el('div', 'bm-seg'); segSt.setAttribute('role', 'group'); segSt.setAttribute('aria-label', 'Catégorie de meneurs');
  const btnsSt = [['att', 'ATT'], ['def', 'DÉF'], ['gar', 'GAR']].map(([k, l], i) => {
    const b = el('button', null, l); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', String(i === 0));
    b.addEventListener('click', () => {
      catStats = k;
      btnsSt.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === k)));
      rendreStats();
    });
    segSt.append(b);
    return b;
  });
  const secSt = section('Statistiques', 'Meneurs', lien('stats'), segSt);
  const carteSt = el('div', 'bm-carte');
  const zoneSt = el('div'); zoneSt.append(el('p', 'bm-vide', 'Chargement des statistiques…'));
  const piedSt = el('div', 'bm-carte-pied');
  const lSt1 = el('a', null, 'Tous les patineurs ›'); lSt1.href = lien('stats', { onglet: 'patineurs' });
  const lSt2 = el('a', null, 'Gardiens ›'); lSt2.href = lien('stats', { onglet: 'gardiens' });
  piedSt.append(lSt1, lSt2);
  carteSt.append(zoneSt, piedSt);
  secSt.append(carteSt);
  racine.append(secSt);

  let packCache = null;
  function rendreStats(){
    if(!packCache || !packCache.stats){ zoneSt.replaceChildren(el('p', 'bm-vide', 'Statistiques indisponibles.')); return; }
    const tous = [...packCache.stats.values()].filter(j => nombre(j.pj) > 0);
    const infos = packCache.infos;
    let liste = [];
    if(catStats === 'gar') liste = tous.filter(j => j.gardien).sort(parVictoires).slice(0, 5);
    else if(catStats === 'def') liste = tous.filter(j => !j.gardien && estDef(j, infos)).sort(parPoints).slice(0, 5);
    else liste = tous.filter(j => !j.gardien && !estDef(j, infos)).sort(parPoints).slice(0, 5);
    if(!liste.length){ zoneSt.replaceChildren(el('p', 'bm-vide', 'Pas encore de stats dans cette catégorie.')); return; }

    const t = el('table', 'bm-tab');
    const th = el('thead'), trH = el('tr');
    const cols = catStats === 'gar'
      ? [['#', ''], ['Gardien', 'is-g'], ['PJ', ''], ['%ARR', ''], ['V', '']]
      : [['#', ''], ['Joueur', 'is-g'], ['PJ', ''], ['B-A', ''], ['PTS', '']];
    cols.forEach(([l, c]) => trH.append(el('th', c, l)));
    th.append(trH);
    const tb = el('tbody');
    liste.forEach((j, i) => {
      const tr = el('tr', i === 0 ? 'is-top' : '');
      const tdNom = el('td', 'bm-nom');
      const a = el('a', 'bm-eq-lien'); a.href = lien('stats', { joueur: j.nom });
      a.append(logo(j.equipe), el('span', null, prenomNom(j.nom)));
      tdNom.append(a);
      if(catStats === 'gar'){
        tr.append(el('td', 'bm-rg', String(i + 1)), tdNom, el('td', null, String(j.pj || 0)), el('td', null, j.parr || '–'), el('td', 'bm-pts', String(j.v || 0)));
      }else{
        tr.append(el('td', 'bm-rg', String(i + 1)), tdNom, el('td', null, String(j.pj || 0)), el('td', null, `${j.b || 0}-${j.a || 0}`), el('td', 'bm-pts', String(j.p || 0)));
      }
      tb.append(tr);
    });
    t.append(th, tb);
    zoneSt.replaceChildren(t);
  }
  B.donnees.statsPack.then(pack => { packCache = pack; rendreStats(); });

  /* ---------- 7. Calendrier (prochains matchs / aujourd'hui) ---------- */
  const secCal = section('Calendrier', 'Semaines', lien('calendrier'));
  const carteCal = el('div', 'bm-carte');
  const zoneCal = el('div'); zoneCal.append(el('p', 'bm-vide', 'Chargement du calendrier…'));
  const piedCal = el('div', 'bm-carte-pied');
  const lCal = el('a', null, 'Voir le calendrier de la semaine ›'); lCal.href = lien('calendrier');
  piedCal.append(lCal);
  carteCal.append(zoneCal, piedCal);
  secCal.append(carteCal);
  racine.append(secCal);

  B.donnees.jours.then(jours => {
    const dates = [...jours.keys()].sort();
    const cible = dates.includes(AUJ) ? AUJ : (dates.find(d => d >= AUJ) || dates[dates.length - 1]);
    const jour = cible && jours.get(cible);
    if(!jour || !jour.matchs.length){ zoneCal.replaceChildren(el('p', 'bm-vide', 'Aucun match au calendrier.')); return; }
    const teteJ = el('div', 'bm-cal-jour');
    teteJ.append(document.createTextNode(cible === AUJ ? 'Aujourd’hui · ' + fCourt.format(B.parse(cible)) : fCourt.format(B.parse(cible))),
      el('span', null, `${jour.matchs.length} match${jour.matchs.length > 1 ? 's' : ''}`));
    const items = jour.matchs.slice(0, 5).map(m => {
      const a = el('a', 'bm-cal-match');
      a.href = m.r ? lien('match', { num: m.num }) : lien('calendrier');
      const eqV = el('span', 'bm-cal-eq'); eqV.append(logo(m.codeVisiteur), el('span', null, nomEq(m.codeVisiteur)));
      const eqD = el('span', 'bm-cal-eq is-d'); eqD.append(el('span', null, nomEq(m.codeDomicile)), logo(m.codeDomicile));
      const mid = m.r ? el('span', 'bm-cal-mid is-score', `${m.r.butsV} - ${m.r.butsD}`) : el('span', 'bm-cal-mid', '@');
      a.append(eqV, mid, eqD);
      return a;
    });
    zoneCal.replaceChildren(teteJ, ...items);
  });

  /* ---------- 8. Les 32 équipes ---------- */
  const secEq = section('Les 32 équipes', 'Répertoire DG', lien('dgs'));
  const carteEq = el('div', 'bm-carte');
  const grilleEq = el('div', 'bm-eqs');
  [...CODES].sort((a, b) => nomEq(a).localeCompare(nomEq(b), 'fr')).forEach(c => {
    const a = el('a'); a.href = lien('equipe', { team: slugEq(c) }); a.setAttribute('aria-label', nomEq(c));
    a.append(logo(c));
    grilleEq.append(a);
  });
  carteEq.append(grilleEq);
  secEq.append(carteEq);
  racine.append(secEq);

  /* ---------- 9. Plus dans la ligue (Repêchage, Règlements, Enchères, Masse) ---------- */
  const secPlus = section('Plus dans la ligue');
  const outils = el('div', 'bm-outils');
  [
    ['Repêchage', 'repechage', lien('repechage')],
    ['Règlements', 'reglements', lien('reglements')],
    ['Enchères', 'encheres', lien('encheres')],
    ['Masse', 'masse', lien('masse')],
  ].forEach(([txt, ico, href]) => {
    const a = el('a', 'bm-outil'); a.href = href;
    const im = el('img'); im.src = 'maquettes/icones/' + ico + '.webp?v=2'; im.alt = ''; im.decoding = 'async';
    a.append(im, el('span', null, txt));
    outils.append(a);
  });
  secPlus.append(outils);
  racine.append(secPlus);

  /* ---------- 10. Dock fixe en bas ---------- */
  const dock = el('nav', 'bm-dock'); dock.setAttribute('aria-label', 'Navigation rapide');
  const d = new Date();
  const calBtn = el('a', 'bm-dock-btn'); calBtn.href = lien('calendrier');
  const calIco = el('span', 'bm-dock-cal');
  calIco.append(el('small', null, d.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '')), el('b', null, String(d.getDate())));
  calBtn.append(calIco, el('span', null, 'Calendrier'));

  const btnIco = (txt, src, href, cls) => {
    const a = el('a', 'bm-dock-btn' + (cls ? ' ' + cls : '')); a.href = href;
    const i = el('span', 'bm-dock-ico');
    const im = el('img'); im.src = src; im.alt = ''; im.decoding = 'async';
    i.append(im);
    a.append(i, el('span', null, txt));
    return a;
  };
  dock.append(
    calBtn,
    btnIco('Résultats', 'maquettes/icones/resultats.webp?v=2', lien('resultats')),
    btnIco('Espace DG', 'logo-lnhq.png', 'https://dg.lnhq.ca/', 'is-centre'),
    btnIco('Classement', 'maquettes/icones/classement.webp?v=2', lien('classement')),
    btnIco('Stats', 'maquettes/icones/stats.webp?v=2', lien('stats')),
  );

  mob.append(racine, dock);
})();
