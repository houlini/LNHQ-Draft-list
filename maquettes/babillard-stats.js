/* =========================================================================
   Babillard LNHQ — module « stats »
   - stats          : stats des joueurs (ancienne page stats.html). Accueil des meneurs sur
                      une feuille de cahier quadrillée écrite à la main ; tableaux complets
                      (patineurs, gardiens) sur un listing imprimé à bandes vertes.
   - stats-equipes  : stats d'équipe (ancienne page stats-equipes.html). Vue Statistiques
                      sur une page de registre ; vue Ratings sur un rapport de dépistage tapé,
                      avec la fiche cartonnée de l'équipe dépliée sous sa ligne.
   Lecture seule : onglets publics du Sheet (STATS_JOUEURS, STATS_GARDIENS, IDS_LNH, RESULTATS)
   et api.lnhq.ca/ratings-equipes.
   ========================================================================= */
(function(){
  const B = window.BB;
  if(!B) return;
  const { el, logo } = B;
  const R = window.LNHQ_RESULTATS;
  const EQUIPES = B.EQUIPES;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const defilerVers = n => { if(n && n.scrollIntoView) n.scrollIntoView({ behavior: reduit.matches ? 'auto' : 'smooth', block: 'start' }); };

  /* =========================================================================
     1. STATS DES JOUEURS
     ========================================================================= */
  const PAR_PAGE = 50;
  // Colonnes des tableaux. asc : plus bas = meilleur (tri croissant au 1er clic) ; calc : colonne calculée.
  const COLS_P = [
    { cle: 'pj', titre: 'PJ', aide: 'Parties jouées' },
    { cle: 'b', titre: 'B', aide: 'Buts' },
    { cle: 'a', titre: 'A', aide: 'Passes' },
    { cle: 'p', titre: 'PTS', aide: 'Points' },
    { cle: 'pm', titre: '+/-', aide: 'Différentiel' },
    { cle: 'pun', titre: 'PUN', aide: 'Minutes de pénalité' },
    { cle: 'ppj', titre: 'P/PJ', aide: 'Points par match', calc: j => (num(j.pj) > 0 && j.p !== '') ? (num(j.p) / num(j.pj)).toFixed(2) : '' },
    { cle: 'ban', titre: 'BAN', aide: 'Buts en avantage numérique' },
    { cle: 'pan', titre: 'PAN', aide: 'Points en avantage numérique' },
    { cle: 'bin', titre: 'BIN', aide: 'Buts en infériorité numérique' },
    { cle: 'pin', titre: 'PIN', aide: 'Points en infériorité numérique' },
    { cle: 'bg', titre: 'BG', aide: 'Buts gagnants' },
    { cle: 't', titre: 'T', aide: 'Tirs' },
    { cle: 'pct', titre: '%T', aide: '% de tirs convertis' },
    { cle: 'tgm', titre: 'TG/M', aide: 'Temps de glace moyen par match' },
    { cle: 'mjg', titre: 'MJG', aide: 'Mises au jeu gagnées' },
    { cle: 'mjt', titre: 'MJ', aide: 'Mises au jeu prises' },
    { cle: 'pmj', titre: '%MJ', aide: '% de mises au jeu gagnées' },
    { cle: 'me', titre: 'MÉ', aide: 'Mises en échec' },
    { cle: 'tbl', titre: 'TBL', aide: 'Tirs bloqués' },
    { cle: 'rev', titre: 'REV', aide: 'Revirements (rondelles perdues)', asc: true },
    { cle: 'rec', titre: 'REC', aide: 'Récupérations (rondelles volées)' },
  ];
  const COLS_G = [
    { cle: 'pj', titre: 'PJ', aide: 'Parties jouées' },
    { cle: 'v', titre: 'V', aide: 'Victoires' },
    { cle: 'd', titre: 'D', aide: 'Défaites', asc: true },
    { cle: 'dp', titre: 'DP', aide: 'Défaites en prolongation ou en fusillade', asc: true },
    { cle: 'bl', titre: 'BL', aide: 'Blanchissages' },
    { cle: 'parr', titre: '%ARR', aide: 'Pourcentage d’arrêts' },
    { cle: 'moy', titre: 'MOY', aide: 'Moyenne de buts accordés par match', asc: true },
    { cle: 'arr', titre: 'ARR', aide: 'Arrêts' },
    { cle: 'tc', titre: 'TC', aide: 'Tirs contre' },
    { cle: 'bc', titre: 'BC', aide: 'Buts contre', asc: true },
    { cle: 'min', titre: 'MIN', aide: 'Minutes jouées' },
    { cle: 'pun', titre: 'PUN', aide: 'Minutes de pénalité' },
    { cle: 'b', titre: 'B', aide: 'Buts' },
    { cle: 'a', titre: 'A', aide: 'Passes' },
    { cle: 'p', titre: 'PTS', aide: 'Points' },
  ];
  // Entête de l'onglet → clé (lues par leur nom : l'ordre de l'onglet peut changer).
  const entetes = cols => Object.assign({ 'Joueur': 'joueur', 'Nom': 'nom', 'Équipe': 'equipe', 'PO': 'po', 'P': 'p', 'Importé le': 'importe' },
    Object.fromEntries(cols.filter(c => c.cle !== 'p' && !c.calc).map(c => [c.titre, c.cle])));

  // Blocs de l'accueil (comme les blocs « Skaters / Goalies / Defensemen » de la LNH).
  const BLOCS = [
    { titre: 'Patineurs', lot: 'P', stats: [['p', 'Points'], ['b', 'Buts'], ['a', 'Passes']] },
    { titre: 'Gardiens', lot: 'G', qualif: true, stats: [['moy', 'Moyenne', { asc: true }], ['parr', '% d’arrêts'], ['bl', 'Blanchissages'], ['v', 'Victoires']] },
    { titre: 'Défenseurs', lot: 'P', po: 'D', stats: [['p', 'Points'], ['b', 'Buts'], ['a', 'Passes']] },
    { titre: 'Jeu physique', lot: 'P', stats: [['me', 'Mises en échec'], ['tbl', 'Tirs bloqués'], ['rec', 'Récupérations']] },
  ];

  const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const groupe = po => { const p = String(po || '').split('/')[0].toUpperCase(); return /^(LD|RD|D)$/.test(p) ? 'D' : p === 'G' ? 'G' : 'A'; };
  // « McDavid, Connor » → { prenom: 'Connor', famille: 'McDavid' } ; sinon le nom abrégé de l'export (« C. McDavid »).
  const parties = j => {
    const n = j.nom || '', v = n.indexOf(',');
    if(v > 0) return { prenom: n.slice(v + 1).trim(), famille: n.slice(0, v).trim() };
    const p = j.joueur.indexOf(' ');
    return p > 0 ? { prenom: j.joueur.slice(0, p), famille: j.joueur.slice(p + 1) } : { prenom: '', famille: j.joueur };
  };
  const nomAffiche = j => { const x = parties(j); return (x.prenom + ' ' + x.famille).trim(); };
  const num = v => {
    const s = String(v), t = /^(\d+):(\d{2})$/.exec(s);   // « 21:12 » (temps de glace) → minutes
    if(t) return +t[1] + t[2] / 60;
    const n = parseFloat(s.replace('%', '').replace(',', '.')); return isNaN(n) ? null : n;
  };
  const valeur = (j, c) => c.calc ? c.calc(j) : j[c.cle];
  const affiche = (k, v) => k === 'pm' && num(v) > 0 ? '+' + v : v;

  // Données : rechargées au plus toutes les 5 minutes (la feuille peut être rouverte souvent).
  let cache = null, cacheT = 0;
  function chargerStats(){
    if(cache && Date.now() - cacheT < 5 * 60e3) return cache;
    cacheT = Date.now();
    cache = Promise.all([
      B.gvizTable('sheet=STATS_JOUEURS'),
      B.gvizTable('sheet=STATS_GARDIENS').catch(() => null),
      B.gvizTable('sheet=IDS_LNH').catch(() => null),
    ]).then(([t, tg, idsT]) => {
      const v = (c, i) => c[i] && c[i].v != null ? String(c[i].v).trim() : '';
      let importe = '';
      const lire = (tab, cols) => {
        const lab = tab ? tab.cols.map(c => (c.label || '').trim()) : [];
        if(lab[0] !== 'Joueur' || lab[1] !== 'Nom') return [];   // onglet absent : l'API renvoie le 1er onglet
        const ent = entetes(cols), cles = lab.map(l => ent[l]);
        return tab.rows.map(r => {
          const c = r.c || [], j = {};
          cols.forEach(x => { j[x.cle] = ''; });
          cles.forEach((k, i) => { if(k) j[k] = v(c, i); });
          importe = importe || j.importe;
          return j;
        }).filter(j => j.joueur && j.pj !== '0' && j.pj !== '');   // aucun match joué : rien à montrer
      };
      const P = lire(t, COLS_P), G = lire(tg, COLS_G), ids = new Map();
      if(idsT && (idsT.cols[0] || {}).label === 'Joueur') idsT.rows.forEach(r => {
        const c = r.c || []; const n = c[0] && c[0].v, i = c[1] && c[1].v;
        if(n && /^\d{6,8}$/.test(String(i))) ids.set(String(n), String(i));
      });
      return { P, G, ids, importe };
    });
    cache.catch(() => { cache = null; });
    return cache;
  }

  // État de la feuille ouverte (remis à zéro à chaque ouverture, comme un chargement de l'ancienne page).
  let lots = { P: [], G: [] }, ids = new Map(), note = '', codesEq = [];
  const etat = { onglet: 'accueil', tri: { cle: 'p', sens: -1 }, page: 0, texte: '', equipe: '', po: '' };
  let choixBloc = BLOCS.map(() => 0);   // sous-onglet actif de chaque bloc
  let S = {};                            // nœuds de la feuille affichée
  let jetonStats = 0;

  // Gardiens qualifiés (meneurs %ARR / MOY) : au moins 40 % des matchs du plus utilisé.
  const seuilGardiens = () => Math.max(1, Math.round(0.4 * Math.max(0, ...lots.G.map(j => num(j.pj) || 0))));
  const photoDe = j => { const id = ids.get(j.nom); return id ? `https://assets.nhle.com/mugs/nhl/latest/${id}.png` : j.equipe ? 'Logos/' + j.equipe + '.png' : 'logo-lnhq.png'; };
  const triDefaut = onglet => onglet === 'gardiens' ? { cle: 'v', sens: -1 } : { cle: 'p', sens: -1 };

  function message(texte){
    const g = B.grand('is-quadrille bbs-cahier');
    g.append(el('p', 'bbs-etat', texte));
    return g;
  }

  // Adresse : #stats?onglet=patineurs&tri=b&po=D (et ?joueur=Nom, Prénom).
  function lireParams(p){
    const onglet = p.get('onglet'), joueur = p.get('joueur');
    if(['patineurs', 'gardiens'].includes(onglet)) etat.onglet = onglet;
    // Arrivée depuis la carte d'un joueur (joueur=Nom, Prénom) : son tableau, recherche préremplie.
    if(joueur){ etat.texte = joueur; if(etat.onglet === 'accueil') etat.onglet = lots.G.some(j => j.nom === joueur) ? 'gardiens' : 'patineurs'; }
    const cols = etat.onglet === 'gardiens' ? COLS_G : COLS_P, tri = cols.find(c => c.cle === p.get('tri'));
    etat.tri = tri ? { cle: tri.cle, sens: tri.asc ? 1 : -1 } : triDefaut(etat.onglet);
    if(['A', 'D'].includes(p.get('po'))) etat.po = p.get('po');
  }

  /* ---------- Accueil : blocs de meneurs ---------- */
  function classement(bloc, k, o = {}){
    const seuil = seuilGardiens();
    const second = bloc.lot === 'G' ? 'pj' : 'p';
    const liste = lots[bloc.lot].filter(j => num(j[k]) != null && (!bloc.po || groupe(j.po) === bloc.po)
      && (!bloc.qualif || ['v', 'bl'].includes(k) || num(j.pj) >= seuil));
    liste.sort((a, b) => (num(a[k]) - num(b[k])) * (o.asc ? 1 : -1) || num(b[second]) - num(a[second]));
    // Rangs avec égalités : « T3 » quand plusieurs joueurs ont la même valeur.
    return liste.slice(0, 10).map(j => {
      const premier = liste.findIndex(x => num(x[k]) === num(j[k]));
      const egal = liste.filter(x => num(x[k]) === num(j[k])).length > 1;
      return { j, rang: (egal ? 'T' : '') + (premier + 1) };
    });
  }

  function rendreBloc(bloc, b){
    if(!lots[bloc.lot].length) return null;
    const art = el('section', 'bbs-bloc');
    const [k, titreStat, o = {}] = bloc.stats[choixBloc[b]];
    const tete = el('div', 'bbs-bloc-tete'), h = el('h3'), lien = el('button', 'bbs-bloc-titre', bloc.titre);
    lien.type = 'button'; lien.title = 'Tous les meneurs : ' + titreStat.toLowerCase();
    lien.addEventListener('click', () => allerTableau(bloc, k, o));
    h.append(lien); tete.append(h);
    if(bloc.qualif) tete.append(el('small', null, `(au moins ${seuilGardiens()} matchs)`));
    const sous = el('div', 'bbs-sous'); sous.setAttribute('role', 'tablist'); sous.setAttribute('aria-label', bloc.titre + ' : statistique');
    bloc.stats.forEach(([, t], i) => {
      const bt = el('button', null, t); bt.type = 'button'; bt.setAttribute('role', 'tab'); bt.setAttribute('aria-selected', String(i === choixBloc[b]));
      bt.addEventListener('click', () => {
        choixBloc[b] = i;
        const nouveau = rendreBloc(bloc, b);
        art.replaceWith(nouveau);
        const f = nouveau.querySelectorAll('.bbs-sous button')[i]; if(f) f.focus({ preventScroll: true });
      });
      sous.append(bt);
    });
    const rangs = classement(bloc, k, o);
    if(!rangs.length){ art.append(tete, sous, el('p', 'bbs-vide-bloc', 'Aucun joueur pour l’instant.')); return art; }
    const corps = el('div', 'bbs-corps');
    const vedette = el('div', 'bbs-vedette');
    const liste = el('ol', 'bbs-liste');
    // Vedette : le premier ; survoler un nom de la liste la change (comme sur nhl.com).
    const montrer = ({ j }, li) => {
      const x = parties(j);
      const pol = el('figure', 'bbs-polaroid'), ph = el('img', 'bbs-photo');
      ph.alt = ''; ph.src = photoDe(j); ph.onerror = () => { ph.onerror = null; ph.src = 'logo-lnhq.png'; };
      const cap = el('figcaption');
      cap.append(el('span', 'bbs-prenom', x.prenom), el('span', 'bbs-famille', x.famille));
      if((j.nom || '').includes(',')) cap.dataset.joueur = j.nom;
      pol.append(ph, cap);
      const eq = el('span', 'bbs-vequipe');
      if(j.equipe) eq.append(logo(j.equipe));
      eq.append(document.createTextNode([j.equipe, j.po].filter(Boolean).join(' • ')));
      const info = el('div', 'bbs-vinfo');
      info.append(eq, el('span', 'bbs-lib', titreStat), el('strong', 'bbs-val', affiche(k, j[k])));
      vedette.replaceChildren(pol, info);
      liste.querySelectorAll('li').forEach(l => l.classList.toggle('is-actif', l === li));
    };
    rangs.forEach(r => {
      const li = el('li'); li.tabIndex = 0;
      li.append(el('span', 'bbs-r', r.rang + '.'), r.j.equipe ? logo(r.j.equipe) : el('span'), el('span', 'bbs-nom', nomAffiche(r.j)), el('span', 'bbs-v', affiche(k, r.j[k])));
      li.addEventListener('pointerenter', () => montrer(r, li));
      li.addEventListener('focus', () => montrer(r, li));
      liste.append(li);
    });
    corps.append(vedette, liste);
    const tous = el('button', 'bbs-tous', 'Tous les meneurs ›'); tous.type = 'button';
    tous.addEventListener('click', () => allerTableau(bloc, k, o));
    art.append(tete, sous, corps, tous);
    montrer(rangs[0], liste.firstChild);
    liste.addEventListener('pointerleave', () => montrer(rangs[0], liste.firstChild));
    return art;
  }

  function allerTableau(bloc, k, o){
    etat.onglet = bloc.lot === 'G' ? 'gardiens' : 'patineurs';
    etat.tri = { cle: k, sens: o.asc ? 1 : -1 };
    etat.po = bloc.po || ''; etat.page = 0;
    rendre();
    defilerVers(S.racine);
  }

  function feuilleAccueil(){
    const g = B.grand('is-quadrille bbs-cahier');
    g.append(el('h2', 'bbs-titre', 'Meneurs de la ligue'), el('p', 'bbs-saison', 'Saison ' + B.saison()));
    S.blocs = el('div', 'bbs-blocs');
    g.append(S.blocs, el('p', 'bbs-note', note));
    return g;
  }

  /* ---------- Tableaux complets (listing imprimé) ---------- */
  function feuilleTableau(){
    const g = B.grand('bbs-listing');
    const ent = el('div', 'bbs-entete');
    S.titreListe = el('b');
    ent.append(S.titreListe, el('span', null, 'LNHQ · Saison ' + B.saison()));
    const filtres = el('div', 'bbs-filtres');
    const champ = el('label', 'bbs-champ');
    const ic = el('span', 'bbs-stylo', '✎'); ic.setAttribute('aria-hidden', 'true');
    const recherche = el('input', 'bbs-recherche');
    Object.assign(recherche, { type: 'search', placeholder: 'Rechercher un joueur…', autocomplete: 'off', value: etat.texte });
    recherche.setAttribute('aria-label', 'Rechercher un joueur');
    recherche.addEventListener('input', () => { etat.texte = recherche.value; etat.page = 0; rendre(); });
    champ.append(ic, recherche);
    const choix = el('select', 'bbs-select');
    choix.setAttribute('aria-label', 'Équipe');
    choix.append(new Option('Toutes les équipes', ''));
    codesEq.forEach(c => choix.append(new Option(B.nomEq(c), c)));
    choix.value = etat.equipe;
    choix.addEventListener('change', () => { etat.equipe = choix.value; etat.page = 0; rendre(); });
    S.seg = el('div', 'bbs-seg'); S.seg.setAttribute('role', 'group'); S.seg.setAttribute('aria-label', 'Position');
    [['', 'Tous'], ['A', 'Attaquants'], ['D', 'Défenseurs']].forEach(([po, t]) => {
      const b = el('button', null, t); b.type = 'button'; b.dataset.po = po;
      b.addEventListener('click', () => { etat.po = po; etat.page = 0; rendre(); });
      S.seg.append(b);
    });
    filtres.append(champ, choix, S.seg);
    S.wrap = el('div', 'bbs-table-wrap');
    S.wrap.tabIndex = 0; S.wrap.setAttribute('role', 'region');
    S.table = el('table', 'bbs-table');
    S.wrap.append(S.table);
    S.pages = el('div', 'bbs-pages');
    g.append(ent, filtres, S.wrap, S.pages, el('p', 'bbs-note', note));
    return g;
  }

  function filtrer(lot){
    const q = sansAccents(etat.texte);
    return lots[lot].filter(j => (!etat.equipe || j.equipe === etat.equipe) && (lot === 'G' || !etat.po || groupe(j.po) === etat.po)
      && (!q || sansAccents(j.joueur + ' ' + j.nom).includes(q)));
  }

  function rendreTableau(focusCle){
    const lot = etat.onglet === 'gardiens' ? 'G' : 'P', COLS = lot === 'G' ? COLS_G : COLS_P;
    const nomLot = lot === 'G' ? 'gardiens' : 'patineurs';
    S.titreListe.textContent = 'Statistiques des ' + nomLot;
    S.wrap.setAttribute('aria-label', 'Stats des ' + nomLot);
    S.table.setAttribute('aria-label', 'Stats des ' + nomLot);
    S.seg.hidden = lot === 'G';
    S.seg.querySelectorAll('[data-po]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.po === etat.po)));
    // Colonnes entièrement vides (selon l'export) : masquées.
    const cols = COLS.filter(c => lots[lot].some(j => valeur(j, c) !== ''));
    const col = COLS.find(c => c.cle === etat.tri.cle) || COLS[1];
    const second = lot === 'G' ? 'pj' : 'p';
    const tries = filtrer(lot).sort((a, b) => {
      const x = num(valeur(a, col)), y = num(valeur(b, col));
      if(x == null && y == null) return 0; if(x == null) return 1; if(y == null) return -1;
      return (x - y) * etat.tri.sens || (num(b[second]) || 0) - (num(a[second]) || 0);
    });
    const pages = Math.max(1, Math.ceil(tries.length / PAR_PAGE));
    etat.page = Math.min(etat.page, pages - 1);
    const debut = etat.page * PAR_PAGE, morceau = tries.slice(debut, debut + PAR_PAGE);
    const thead = el('thead'), tr = el('tr');
    [['g', '#'], ['g fixe', 'Joueur'], ['g', 'Équipe'], ['g', 'PO']].forEach(([c, t]) => { const th = el('th', c, t); th.scope = 'col'; tr.append(th); });
    cols.forEach(c => {
      const th = el('th'); th.scope = 'col';
      if(col.cle === c.cle) th.setAttribute('aria-sort', etat.tri.sens < 0 ? 'descending' : 'ascending');
      const b = el('button', 'bbs-tri', c.titre); b.type = 'button'; b.title = c.aide; b.dataset.cle = c.cle;
      b.addEventListener('click', () => {
        etat.tri = etat.tri.cle === c.cle ? { cle: c.cle, sens: -etat.tri.sens } : { cle: c.cle, sens: c.asc ? 1 : -1 };
        etat.page = 0; rendre(c.cle);
      });
      th.append(b);
      tr.append(th);
    });
    thead.append(tr);
    const tbody = el('tbody');
    morceau.forEach((j, i) => {
      const r = el('tr');
      const td = el('td', 'g fixe bbs-joueur'), t = EQUIPES.get(j.equipe);
      const lien = el(t ? 'a' : 'span', null, nomAffiche(j));
      if(t) lien.href = B.lien('equipe', { team: t.slug, joueur: j.nom || '' });
      td.append(lien);
      if((j.nom || '').includes(',')) td.dataset.joueur = j.nom;   // carte au survol : stats et notes NHL 27
      const eq = el('td', 'g'), sp = el('span', 'bbs-eqc');
      if(j.equipe) sp.append(logo(j.equipe), document.createTextNode(j.equipe)); else sp.textContent = '—';
      eq.append(sp);
      r.append(el('td', 'bbs-num', String(debut + i + 1)), td, eq, el('td', 'g', j.po));
      cols.forEach(c => {
        const v = valeur(j, c), cell = el('td', col.cle === c.cle ? 'tri' : '', affiche(c.cle, v));
        if(c.cle === 'pm' && num(v)) cell.classList.add(num(v) > 0 ? 'bbs-pm-pos' : 'bbs-pm-neg');
        r.append(cell);
      });
      tbody.append(r);
    });
    // Arrivé par un lien vers un joueur (page Équipe) qui n'a pas encore joué cette saison.
    const seul = etat.texte.includes(',') && !etat.equipe && !etat.po;
    if(!morceau.length){
      const r = el('tr'), td = el('td', 'g bbs-vide-ligne', seul ? 'Aucune statistique pour ' + etat.texte.split(',').reverse().join(' ').trim() + ' cette saison.' : 'Aucun joueur pour ces filtres.');
      td.colSpan = cols.length + 4; r.append(td); tbody.append(r);
    }
    S.table.replaceChildren(thead, tbody);
    if(focusCle){ const f = S.table.querySelector(`[data-cle="${focusCle}"]`); if(f) f.focus({ preventScroll: true }); }
    // Pagination
    const nav = el('div');
    const bouton = (txt, p, actif, aria) => {
      const b = el('button', null, txt); b.type = 'button'; b.disabled = p < 0 || p >= pages;
      if(aria) b.setAttribute('aria-label', aria);
      if(actif) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => { etat.page = p; rendre(); S.wrap.scrollTo({ top: 0 }); });
      return b;
    };
    nav.append(bouton('‹', etat.page - 1, false, 'Page précédente'));
    for(let p = 0; p < pages; p++){
      if(p === 0 || p === pages - 1 || Math.abs(p - etat.page) <= 1) nav.append(bouton(String(p + 1), p, p === etat.page, 'Page ' + (p + 1)));
      else if(Math.abs(p - etat.page) === 2) nav.append(el('span', null, '…'));
    }
    nav.append(bouton('›', etat.page + 1, false, 'Page suivante'));
    S.pages.replaceChildren(el('span', null, tries.length ? `${debut + 1}–${debut + morceau.length} sur ${tries.length}` : ''), pages > 1 ? nav : el('span'));
  }

  /* ---------- Onglets et adresse ---------- */
  function rendre(focusCle){
    S.onglets.forEach(b => b.setAttribute('aria-selected', String(b.dataset.onglet === etat.onglet)));
    const accueil = etat.onglet === 'accueil', type = accueil ? 'accueil' : 'table';
    if(S.type !== type){
      const f = accueil ? feuilleAccueil() : feuilleTableau();
      if(S.feuille) S.feuille.replaceWith(f); else S.racine.append(f);
      S.feuille = f; S.type = type;
      S.racine.classList.toggle('is-large', !accueil);
    }
    if(accueil) S.blocs.replaceChildren(...BLOCS.map(rendreBloc).filter(Boolean));
    else rendreTableau(focusCle);
    const p = {};
    if(!accueil){ p.onglet = etat.onglet; p.tri = etat.tri.cle; if(etat.po) p.po = etat.po; }
    if(etat.texte) p.joueur = etat.texte;
    if(B.ouvert === 'stats') B.majParams(p);
  }

  function construireStats(){
    S = { racine: el('div', 'bbs') };
    const barre = el('div', 'bbs-onglets');
    const groupeOng = el('div', 'bbs-ong-groupe');
    groupeOng.setAttribute('role', 'tablist'); groupeOng.setAttribute('aria-label', 'Sections');
    S.onglets = [['accueil', 'Accueil'], ['patineurs', 'Patineurs'], ['gardiens', 'Gardiens']].map(([o, t]) => {
      const b = el('button', 'bbs-onglet', t); b.type = 'button'; b.dataset.onglet = o; b.setAttribute('role', 'tab');
      if(o === 'gardiens') b.hidden = !lots.G.length;
      b.addEventListener('click', () => {
        if(o === etat.onglet) return;
        etat.onglet = o; etat.page = 0; etat.po = '';
        etat.tri = triDefaut(o);
        rendre();
      });
      groupeOng.append(b);
      return b;
    });
    const eq = el('a', 'bbs-onglet is-lien', 'Équipes'); eq.href = B.lien('stats-equipes');
    barre.append(groupeOng, eq);
    S.racine.append(barre);
    rendre();
    return S.racine;
  }

  B.section('stats', {
    titre: 'Stats des joueurs',
    async construire(params){
      const moi = ++jetonStats;
      let d;
      try{ d = await chargerStats(); }
      catch(e){ console.error(e); return message('Impossible de charger les stats pour le moment.'); }
      // Feuille rouverte (autres paramètres) pendant le chargement : seule la dernière ouverture compte.
      if(moi !== jetonStats) return el('div');
      lots = { P: d.P, G: d.G }; ids = d.ids;
      if(!lots.P.length && !lots.G.length) return message('Aucune statistique importée pour l’instant.');
      Object.assign(etat, { onglet: 'accueil', tri: { cle: 'p', sens: -1 }, page: 0, texte: '', equipe: '', po: '' });
      choixBloc = BLOCS.map(() => 0);
      codesEq = [...new Set(lots.P.concat(lots.G).map(j => j.equipe).filter(Boolean))].sort((a, b) => B.nomEq(a).localeCompare(B.nomEq(b), 'fr'));
      const dt = d.importe ? new Date(d.importe) : null;
      note = (dt && !isNaN(dt) ? 'Stats importées le ' + new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(dt) + '. ' : '')
        + 'Les buts de fusillade ne sont pas comptés.';
      lireParams(params);
      return construireStats();
    },
    quitter(){ S = {}; },
  });

  /* =========================================================================
     2. STATS D'ÉQUIPE (Statistiques / Ratings)
     ========================================================================= */
  const VUES = ['stats', 'ratings'];
  const un = v => v.toFixed(1);
  const pct = v => v.toFixed(1) + ' %';
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  // [clé, en-tête, description, format, plus bas = mieux]
  const COLONNES_STATS = [
    ['pj', 'PJ', 'Parties jouées', String],
    ['bpMoy', 'BP/M', 'Buts pour par match', un],
    ['bcMoy', 'BC/M', 'Buts contre par match', un, true],
    ['tirsMoy', 'Tirs/M', 'Tirs par match', un],
    ['tirsContreMoy', 'TC/M', 'Tirs contre par match', un, true],
    ['anButs', 'AN', 'Avantage numérique, cumul de la saison : buts / occasions', (v, s) => v + '/' + s.anOcc],
    ['anPct', 'AN %', 'Avantage numérique : buts / occasions', pct],
    ['bcAvantage', 'BC AN', 'Buts contre pendant son avantage numérique (buts en infériorité de l’adversaire, cumul)', String, true],
    ['dnArrets', 'DN', 'Désavantage numérique, cumul de la saison : pénalités écoulées sans but / désavantages', (v, s) => v + '/' + s.dnOcc],
    ['dnPct', 'DN %', 'Désavantage numérique : pénalités écoulées sans but', pct],
    ['mjPct', 'MAJ %', 'Mises au jeu gagnées', pct],
    ['passesMoy', 'Passes %', 'Passes réussies (moyenne)', pct],
    ['attaqueMoy', 'Attaque', 'Temps d’attaque moyen par match', mmss],
    ['defenseMoy', 'Défense', 'Temps en défensive moyen par match (temps d’attaque de l’adversaire)', mmss, true],
    ['misesMoy', 'MEE/M', 'Mises en échec par match', un],
    ['penalitesMoy', 'PUN/M', 'Minutes de pénalité par match', un, true],
    ['minAvantage', 'Min AN', 'Minutes en avantage numérique (total)', mmss],
    ['inferiorite', 'BI', 'Buts en infériorité (total)', String],
  ];
  // Ratings NHL 27 : moyenne d'overall par position (api.lnhq.ca/ratings-equipes).
  const COLONNES_RATINGS = [
    ['TOUS', 'Global', 'Moyenne de tous les joueurs'],
    ['ATT', 'Attaque', 'Moyenne des attaquants (C, AG, AD)'],
    ['C', 'C', 'Moyenne des centres'],
    ['LW', 'AG', 'Moyenne des ailiers gauches'],
    ['RW', 'AD', 'Moyenne des ailiers droits'],
    ['D', 'D', 'Moyenne des défenseurs'],
    ['G', 'G', 'Moyenne des gardiens'],
  ];
  const GROUPES = { P: ['Patinage', 'Tir', 'Maniement', 'Défense', 'Physique', 'Intelligence'], G: ['Arrêts', 'Jeu', 'Physique'] };

  let ratingsP = null;
  function chargerRatings(){
    ratingsP ??= fetch('https://api.lnhq.ca/ratings-equipes?v=alignement').then(r => r.json())
      .then(d => { if(!d.ok) throw new Error(d.erreur); return d.equipes; });
    ratingsP.catch(() => { ratingsP = null; });   // nouvelle tentative à la prochaine ouverture
    return ratingsP;
  }

  let SE = {};

  function celluleEquipe(code){
    const eq = EQUIPES.get(code) || { name: code, slug: '' };
    const lien = el('a');
    if(eq.slug) lien.href = B.lien('equipe', { team: eq.slug });
    lien.title = eq.name;
    lien.append(logo(code), el('span', 'bbs-nom-long', eq.name), el('span', 'bbs-nom-court', code));
    const td = el('td', 'bbs-eq'); td.append(lien);
    return td;
  }
  // En-tête triable. 1er clic : le meilleur en haut ; 2e : l'inverse ; 3e : ordre par défaut.
  function entete(t, cle, titre, desc, basMieux, defaut, cls){
    const th = el('th', ['bbs-th-tri', cls, t.cle === cle ? 'is-trie' + (t.asc ? ' is-asc' : '') : ''].filter(Boolean).join(' '));
    th.scope = 'col';
    if(t.cle === cle) th.setAttribute('aria-sort', t.asc ? 'ascending' : 'descending');
    const b = el('button', 'bbs-tri', titre); b.type = 'button'; b.dataset.cle = cle;
    b.title = desc + ' — cliquer pour trier';
    b.addEventListener('click', e => {
      e.stopPropagation();
      const meilleur = !!basMieux;
      if(t.cle !== cle){ t.cle = cle; t.asc = meilleur; }
      else if(t.asc === meilleur) t.asc = !meilleur;
      else { t.cle = defaut; t.asc = false; }
      afficherSE({ cle });
    });
    th.append(b);
    return th;
  }
  function enteteFixe(){
    const r = el('th', 'bbs-rang', '#'), e = el('th', 'bbs-eq', 'Équipe');
    r.scope = e.scope = 'col';
    return [r, e];
  }

  function vueStats(){
    const g = B.grand('bbs-registre');
    const nb = Object.keys(SE.resultats).length;
    const tete = el('div', 'bbs-reg-tete');
    tete.append(el('h2', null, 'Stats d’équipe'), el('span', null, nb ? `${nb} match${nb > 1 ? 's' : ''} joué${nb > 1 ? 's' : ''}` : 'aucun match joué pour l’instant'));
    g.append(el('div', 'bbs-reg-etiquette', 'Registre de la ligue · saison ' + B.saison()), tete);
    const t = SE.tris.stats, codes = B.CODES;
    const ordre = R.classement(SE.resultats, codes).map(e => e.code);
    const parStats = Object.fromEntries(R.statsEquipes(SE.resultats, codes).map(s => [s.code, s]));
    let lignes = ordre.map(c => parStats[c]).filter(Boolean);
    if(t.cle){
      // Équipes sans match toujours en bas, quel que soit le sens.
      lignes = lignes.slice().sort((a, b) => {
        const va = a.pj ? a[t.cle] : null, vb = b.pj ? b[t.cle] : null;
        if(va == null || vb == null) return (va == null) - (vb == null);
        return t.asc ? va - vb : vb - va;
      });
    }
    const defile = el('div', 'bbs-defile'), table = el('table', 'bbs-se-table');
    defile.tabIndex = 0; defile.setAttribute('role', 'region'); defile.setAttribute('aria-label', 'Stats d’équipe');
    const tr0 = el('tr');
    tr0.append(...enteteFixe());
    COLONNES_STATS.forEach(([cle, titre, desc, , basMieux]) => tr0.append(entete(t, cle, titre, desc, basMieux, null)));
    const thead = el('thead'); thead.append(tr0);
    const tbody = el('tbody');
    lignes.forEach((s, i) => {
      const tr = el('tr');
      tr.append(el('td', 'bbs-rang', String(i + 1)), celluleEquipe(s.code));
      COLONNES_STATS.forEach(([cle, , , format]) => {
        const v = s[cle], vide = !s.pj || v == null;
        const td = el('td', [vide ? 'is-vide' : '', t.cle === cle ? 'is-trie' : ''].filter(Boolean).join(' ') || null, vide ? '—' : format(v, s));
        if((cle === 'anPct' || cle === 'anButs') && !vide) td.title = `${s.anButs} but${s.anButs > 1 ? 's' : ''} en ${s.anOcc} occasion${s.anOcc > 1 ? 's' : ''}`;
        if((cle === 'dnPct' || cle === 'dnArrets') && !vide) td.title = `${s.dnButs} but${s.dnButs > 1 ? 's' : ''} accordé${s.dnButs > 1 ? 's' : ''} en ${s.dnOcc} désavantage${s.dnOcc > 1 ? 's' : ''}`;
        tr.append(td);
      });
      tbody.append(tr);
    });
    table.append(thead, tbody); defile.append(table);
    const legende = el('div', 'bbs-legende');
    COLONNES_STATS.forEach(([, titre, desc]) => { const p = el('div'); p.append(el('b', null, titre), ' ' + desc); legende.append(p); });
    g.append(defile, legende);
    return g;
  }

  function vueRatings(){
    const g = B.grand('cz bbs-rapport');
    const tete = el('div', 'bbs-rap-tete');
    tete.append(el('h2', null, 'Rapport de dépistage'), el('span', null, 'Saison ' + B.saison()));
    const objet = el('dl', 'bbs-rap-objet');
    [['Objet', 'Ratings par équipe'], ['Sujet', 'moyennes NHL 27 de l’alignement']].forEach(([a, b]) => { const d = el('div'); d.append(el('dt', null, a + ' :'), el('dd', null, b)); objet.append(d); });
    g.append(tete, objet);
    if(SE.erreurRatings){ g.append(el('p', 'bbs-etat', 'Impossible de charger les ratings pour le moment.')); return g; }
    if(!SE.ratings){ g.append(el('p', 'bbs-etat', 'Chargement…')); return g; }
    const ratings = SE.ratings, t = SE.tris.ratings;
    const v = (code, cle) => (ratings[code] && ratings[code][cle]) || null;
    const lignes = B.CODES.filter(c => ratings[c]).sort((a, b) => {
      const va = v(a, t.cle), vb = v(b, t.cle);
      if(!va || !vb) return !va - !vb;
      return (t.asc ? va[0] - vb[0] : vb[0] - va[0]) || a.localeCompare(b);
    });
    // Rangs par colonne pour colorer le top 5 et les 5 derniers.
    const rangs = {};
    COLONNES_RATINGS.forEach(([cle]) => {
      const tri = lignes.filter(c => v(c, cle)).sort((a, b) => v(b, cle)[0] - v(a, cle)[0]);
      rangs[cle] = { haut: new Set(tri.slice(0, 5)), bas: new Set(tri.slice(-5)) };
    });
    const defile = el('div', 'bbs-defile'), table = el('table', 'bbs-se-table bbs-r');
    defile.tabIndex = 0; defile.setAttribute('role', 'region'); defile.setAttribute('aria-label', 'Ratings par équipe');
    const tr0 = el('tr');
    tr0.append(...enteteFixe());
    COLONNES_RATINGS.forEach(([cle, titre, desc], i) => tr0.append(entete(t, cle, titre, desc, false, 'TOUS', i === 2 || i === 5 ? 'bbs-sep' : '')));
    const thead = el('thead'); thead.append(tr0);
    const tbody = el('tbody');
    // Rang d'une équipe dans la ligue pour une valeur (1 = meilleure).
    const rangDe = (code, lire) => { const x = lire(code); if(x == null) return null; return lignes.filter(c => { const y = lire(c); return y != null && y > x; }).length + 1; };
    lignes.forEach((code, i) => {
      const tr = el('tr', 'bbs-ligne' + (code === SE.ouverte ? ' is-ouverte' : ''));
      tr.tabIndex = 0; tr.dataset.code = code;
      tr.setAttribute('aria-expanded', String(code === SE.ouverte));
      tr.setAttribute('aria-label', B.nomEq(code) + ' : afficher sa fiche');
      const basculer = e => {
        if(e.target.closest('.bbs-fiche')) return;
        e.preventDefault();   // le nom de l'équipe ouvre sa fiche ici ; la fiche a le lien vers sa page
        SE.ouverte = SE.ouverte === code ? '' : code;
        SE.p.equipe = SE.ouverte;
        B.majParams(SE.p);
        afficherSE({ code });
      };
      tr.addEventListener('click', basculer);
      tr.addEventListener('keydown', e => { if(e.target === tr && (e.key === 'Enter' || e.key === ' ')) basculer(e); });
      tr.append(el('td', 'bbs-rang', String(i + 1)), celluleEquipe(code));
      COLONNES_RATINGS.forEach(([cle], j) => {
        const x = v(code, cle);
        const cls = [j === 2 || j === 5 ? 'bbs-sep' : '', t.cle === cle ? 'is-trie' : '',
          x && rangs[cle].haut.has(code) ? 'is-haut' : x && rangs[cle].bas.has(code) ? 'is-bas' : '', x ? '' : 'is-vide'].filter(Boolean).join(' ');
        const td = el('td', cls || null);
        td.append(el('span', 'bbs-cote', x ? x[0].toFixed(1) : '—'));
        if(x) td.title = x[1] + ' joueur' + (x[1] > 1 ? 's' : '') + ' de l’alignement';
        tr.append(td);
      });
      tbody.append(tr);
      if(code === SE.ouverte) tbody.append(ficheEquipe(code, rangDe, COLONNES_RATINGS.length + 2));
    });
    table.append(thead, tbody); defile.append(table);
    g.append(defile, el('p', 'bbs-rap-note',
      'Moyenne de l’overall NHL 27 des 20 joueurs de l’alignement de chaque équipe (4 trios, 3 paires, 2 gardiens), tel qu’affiché sur sa page : '
      + 'la position est la place occupée dans l’alignement. En vert, les 5 meilleures équipes de la colonne ; en rouge, les 5 dernières.'));
    return g;
  }

  // Fiche d'une équipe (sous sa ligne) : moyennes par position et notes par groupe, avec le rang dans la ligue.
  function ficheEquipe(code, rangDe, colonnes){
    const ratings = SE.ratings, r = ratings[code], eq = EQUIPES.get(code) || { name: code, slug: '' };
    const tr = el('tr', 'bbs-fiche-ligne'), td = el('td', 'bbs-fiche');
    td.colSpan = colonnes;
    const carte = el('div', 'bbs-fiche-int');
    const tete = el('div', 'bbs-fiche-tete');
    tete.append(logo(code), el('h3', null, eq.name));
    // Vers l'alignement de l'équipe : les 20 joueurs sur lesquels portent ces moyennes.
    if(eq.slug){ const a = el('a', null, 'Voir son alignement →'); a.href = B.lien('equipe', { team: eq.slug, vue: 'alignement' }); tete.append(a); }
    const lignesTotal = Object.keys(ratings).length;
    const suffixe = n => n === 1 ? '1re' : n + 'e';
    const tuile = (titre, valeur, rang, sous) => {
      const t = el('div', 'bbs-tuile' + (rang && rang <= 5 ? ' is-haut' : rang && rang > lignesTotal - 5 ? ' is-bas' : ''));
      t.append(el('span', null, titre), el('b', null, valeur == null ? '—' : valeur.toFixed(1)));
      t.append(el('small', null, [rang ? suffixe(rang) + ' / ' + lignesTotal : '', sous].filter(Boolean).join(' · ')));
      return t;
    };
    const positions = el('div', 'bbs-tuiles');
    COLONNES_RATINGS.forEach(([cle, titre]) => {
      const x = r[cle];
      positions.append(tuile(cle === 'TOUS' ? 'Global' : titre, x && x[0], rangDe(code, c => ratings[c][cle] && ratings[c][cle][0]), x ? x[1] + ' joueur' + (x[1] > 1 ? 's' : '') : ''));
    });
    carte.append(tete, el('h4', null, 'Overall moyen de l’alignement, par position'), positions);
    if(r.sansRating) carte.append(el('p', 'bbs-fiche-note', `${r.sansRating} joueur${r.sansRating > 1 ? 's' : ''} de l’alignement sans rating NHL 27 : non compté${r.sansRating > 1 ? 's' : ''}.`));
    ['P', 'G'].forEach(type => {
      const notes = (r.groupes && r.groupes[type]) || [];
      if(!notes.some(n => n != null)) return;
      const bloc = el('div', 'bbs-tuiles');
      GROUPES[type].forEach((nom, i) => bloc.append(tuile(nom, notes[i], rangDe(code, c => ratings[c].groupes && ratings[c].groupes[type] ? ratings[c].groupes[type][i] : null))));
      carte.append(el('h4', null, type === 'P' ? 'Notes moyennes des 18 patineurs' : 'Notes moyennes des 2 gardiens'), bloc);
    });
    td.append(carte);
    tr.append(td);
    return tr;
  }

  // La fiche garde la largeur de la partie visible du tableau : lisible même si le tableau défile.
  function ajusterFiche(){
    if(!SE.zone) return;
    const d = SE.zone.querySelector('.bbs-defile'), f = SE.zone.querySelector('.bbs-fiche-int');
    if(d && f) f.style.width = d.clientWidth + 'px';
  }
  function apresRendu(){
    if(!SE.racine || !SE.racine.isConnected) return;
    ajusterFiche();
    // Arrivé par un lien ?equipe= : on amène sa fiche à l'écran une fois les données là.
    const f = SE.zone.querySelector('.bbs-ligne.is-ouverte');
    if(f && SE.defiler){ SE.defiler = false; f.scrollIntoView({ block: 'start' }); }
  }

  function afficherSE(focus){
    if(!SE.zone) return;
    SE.boutons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === SE.vue)));
    SE.racine.classList.toggle('is-large', SE.vue === 'stats');
    let n;
    if(SE.vue === 'ratings') n = vueRatings();
    else if(SE.resultats) n = vueStats();
    else{ n = B.grand('bbs-registre'); n.append(el('p', 'bbs-etat', 'Chargement…')); }
    SE.zone.replaceChildren(n);
    if(focus){
      const f = focus.cle ? SE.zone.querySelector(`.bbs-tri[data-cle="${focus.cle}"]`) : SE.zone.querySelector(`.bbs-ligne[data-code="${focus.code}"]`);
      if(f) f.focus({ preventScroll: true });
    }
    apresRendu();
  }

  B.section('stats-equipes', {
    titre: 'Stats d’équipe',
    sommaire: 'stats',
    async construire(params){
      const moi = {};
      // Équipe ouverte dans la vue Ratings (equipe=MTL : lien depuis la page Équipe).
      const ouverte = (params.get('equipe') || '').toUpperCase();
      let vue = ouverte ? 'ratings' : params.get('vue');
      if(!VUES.includes(vue)){ vue = 'stats'; try{ const v = localStorage.getItem('lnhqStatsEquipesVue'); if(VUES.includes(v)) vue = v; }catch(e){} }
      SE = { moi, vue, ouverte, defiler: !!ouverte, resultats: null, ratings: null, erreurRatings: false,
        p: { vue: params.get('vue') || '', equipe: params.get('equipe') || '' },
        tris: { stats: { cle: null, asc: false }, ratings: { cle: 'TOUS', asc: false } } };
      const racine = SE.racine = el('div', 'bbs bbs-se');
      const barre = el('div', 'bbs-onglets');
      const grp = el('div', 'bbs-ong-groupe'); grp.setAttribute('role', 'group'); grp.setAttribute('aria-label', 'Vue');
      SE.boutons = [['stats', 'Statistiques'], ['ratings', 'Ratings']].map(([v, t]) => {
        const b = el('button', 'bbs-onglet', t); b.type = 'button'; b.dataset.vue = v;
        b.addEventListener('click', () => {
          SE.vue = v;
          try{ localStorage.setItem('lnhqStatsEquipesVue', v); }catch(e){}
          SE.p.vue = v;
          B.majParams(SE.p);
          afficherSE();
        });
        grp.append(b);
        return b;
      });
      const joueurs = el('a', 'bbs-onglet is-lien', 'Joueurs'); joueurs.href = B.lien('stats');
      barre.append(grp, joueurs);
      SE.zone = el('div', 'bbs-zone');
      SE.racine.append(barre, SE.zone);
      chargerRatings().then(d => { if(SE.moi !== moi) return; SE.ratings = d; afficherSE(); },
        () => { if(SE.moi !== moi) return; SE.erreurRatings = true; if(SE.vue === 'ratings') afficherSE(); });
      afficherSE();
      const res = await B.donnees.resultats;
      if(SE.moi === moi){ SE.resultats = res; afficherSE(); }
      return racine;
    },
    apres(){ addEventListener('resize', ajusterFiche); apresRendu(); },
    quitter(){ removeEventListener('resize', ajusterFiche); SE = {}; },
  });
})();
