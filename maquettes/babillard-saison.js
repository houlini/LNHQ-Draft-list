/* =========================================================================
   Babillard LNHQ — module « saison » : calendrier mural (et 2e gardien),
   feuille de match officielle, mur des résultats, classement tapé à la machine.
   Remplace les sections simplifiées du noyau (calendrier, resultats, classement)
   et ajoute la section « match » (param num).
   Lecture seule : Sheet public (gviz). Préfixe CSS : .bbsa-
   ========================================================================= */
(function(){
  const B = window.BB, R = window.LNHQ_RESULTATS, G = window.LNHQ_GARDIENS;
  if(!B || !R || !G) return;
  const { el, logo, nomEq, slugEq, lien, iso, parse, cap } = B;
  const SHEET = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38', GID = '1528349633';   // onglet SCHEDULE
  const URL_RESULTAT = 'https://dg.lnhq.ca/resultat.html', URL_GARDIEN = 'https://dg.lnhq.ca/gardien.html';
  const PAR_PAGE = 60;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const auj = () => iso(new Date());
  const fCourt = B.fCourt, fLong = B.fLong;
  const fHeure = new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' });
  const fJourCourt = new Intl.DateTimeFormat('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' });
  const s = n => n > 1 ? 's' : '';
  const estIso = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const codeValide = v => { const c = String(v || '').toUpperCase(); return B.EQUIPES.has(c) ? c : ''; };
  // Surnom affiché dans les matchs (le nom complet ne tient pas à côté de l'adversaire).
  const SURNOMS = { ANA: 'Ducks', BOS: 'Bruins', BUF: 'Sabres', CGY: 'Flames', CAR: 'Hurricanes', CHI: 'Blackhawks', COL: 'Avalanche',
    CBJ: 'Blue Jackets', DAL: 'Stars', DET: 'Red Wings', EDM: 'Oilers', FLA: 'Panthers', LAK: 'Kings', MIN: 'Wild', MTL: 'Canadiens',
    NSH: 'Predators', NJD: 'Devils', NYI: 'Islanders', NYR: 'Rangers', OTT: 'Senators', PHI: 'Flyers', PIT: 'Penguins', SJS: 'Sharks',
    SEA: 'Kraken', STL: 'Blues', TBL: 'Lightning', TOR: 'Maple Leafs', UTA: 'Mammoth', VAN: 'Canucks', VGK: 'Golden Knights',
    WSH: 'Capitals', WPG: 'Jets' };

  /* ---------- Petits outils ---------- */
  function bouton(cls, texte, cle, fn){
    const b = el('button', cls || null, texte); b.type = 'button';
    if(cle) b.dataset.cle = cle;
    if(fn) b.addEventListener('click', fn);
    return b;
  }
  // Reconstruit une partie de la feuille sans perdre le focus clavier (éléments marqués data-cle).
  function garderFocus(racine, fn){
    const a = document.activeElement, cle = a && racine.contains(a) ? a.dataset.cle : null;
    fn();
    if(cle && !racine.contains(document.activeElement)){
      const n = racine.querySelector(`[data-cle="${CSS.escape(cle)}"]`);
      if(n && !n.disabled) n.focus({ preventScroll: true });
    }
  }
  // Lien vers la feuille d'une équipe (logo et nom dedans).
  function aEquipe(code, ...contenu){
    const slug = code ? slugEq(code) : '';
    const a = el(slug ? 'a' : 'span', 'bbsa-eq-lien');
    if(slug) a.href = lien('equipe', { team: slug });
    a.append(...contenu);
    return a;
  }
  function badge2eG(cls){ const b = el('span', cls || 'bbsa-2eg', '2e G'); b.title = '2e gardien'; return b; }
  function feuilleVide(texte, refaire){
    const g = B.grand('bbsa-vide');
    g.append(el('p', 'kz-vide', texte));
    if(refaire){
      const b = bouton('bbsa-ajd', 'Réessayer', null, async () => { b.disabled = true; const n = await refaire(); if(g.isConnected) B.remplacer(n); });
      g.append(b);
    }
    return g;
  }
  function lundi(d){ const x = parse(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); }
  function etiquetteSemaine(lun){ const f = parse(lun); f.setDate(f.getDate() + 6); return fCourt.format(parse(lun)) + ' au ' + fCourt.format(f); }
  // « 8:00 PM » → minutes, pour classer les matchs d'une journée par heure.
  function minutes(h){
    const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(h || '');
    if(!m) return 9999;
    let H = Number(m[1]) % 12;
    if(/pm/i.test(m[3] || '')) H += 12; else if(!m[3]) H = Number(m[1]);
    return H * 60 + Number(m[2]);
  }
  const parHeure = (x, y) => minutes(x.heure) - minutes(y.heure) || Number(x.num) - Number(y.num);
  const saisonDe = d => { const [a, m] = String(d).split('-').map(Number); if(!a) return B.saison(); const x = m >= 9 ? a : a - 1; return x + '-' + (x + 1); };
  const jouePar = r => r && r.soumisLe && !isNaN(new Date(r.soumisLe)) ? new Date(r.soumisLe) : null;

  /* =========================================================================
     Données (lecture seule)
     ========================================================================= */
  // Calendrier brut (onglet SCHEDULE, headers=0) : il faut les scores F / G et la note N,
  // absents de BB.donnees.calendrier. Cache localStorage (même clé que l'ancienne page).
  const CACHE_KEY = 'calCache_' + SHEET + '_' + GID;
  let horaire = null, pHoraire = null, horaireTs = 0, horaireCache = false, enCours = null;
  const abonnes = new Set();   // appelés quand des données fraîches arrivent
  const nettoyerLignes = rows => rows.map(r => (Array.isArray(r) ? r : []).map(x => String(x == null ? '' : x).trim()));
  function lireHoraire(rows){
    const games = [];
    let periode = 0;
    rows.forEach(r => {
      // Chaque ligne d'en-tête (« Time » en colonne C) ouvre une nouvelle période
      // (même règle que LNHQ_GARDIENS.lireCalendrier) ; elle n'a pas de date : pas un match.
      if((r[2] || '').toLowerCase() === 'time'){ periode++; return; }
      const date = (r[1] || '').slice(0, 10), away = r[3] || '';
      if(!estIso(date) || !away) return;
      games.push({ num: r[0] || '', date, heure: r[2] || '', away, home: r[8] || '', cv: G.code(away), cd: G.code(r[8]),
        sv: r[5] || '', sd: r[6] || '', note: r[13] || '', semaine: lundi(date), periode: Math.max(1, periode) });
    });
    // Périodes : { num, debut, fin } ; numéro de période d'un match et d'une journée.
    const periodeDe = new Map(), periodeJour = new Map();
    games.forEach(g => { periodeDe.set(String(g.num), g.periode); if(!periodeJour.has(g.date)) periodeJour.set(g.date, g.periode); });
    // 2e gardien : périodes (lignes « Time » du calendrier).
    return { games, matchsG: G.lireCalendrier(rows), periodes: G.periodes(games), periodeDe, periodeJour };
  }
  // Étiquette « P5 » (numéro de période ; texte complet pour les lecteurs d'écran).
  function etiqPer(n, cls){
    const t = el('span', 'bbsa-p' + (cls ? ' ' + cls : ''));
    t.title = 'Période ' + n + ' (2e gardien)';
    const v = el('span', null, 'P' + n); v.setAttribute('aria-hidden', 'true');
    t.append(v, el('span', 'bbsa-cache', 'Période ' + n));
    return t;
  }
  // « 10:32 » → secondes, « 62 % » → 62 ; sinon null.
  function valeurStat(x){
    const s = String(x == null ? '' : x).trim(), t = /^(\d+):(\d{2})$/.exec(s);
    if(t) return +t[1] * 60 + +t[2];
    if(s === '') return null;
    const f = parseFloat(s.replace('%', '').replace(',', '.'));
    return isNaN(f) ? null : f;
  }
  async function telechargerHoraire(){
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:json&gid=${GID}&headers=0&t=${Date.now()}`, { cache: 'no-store' });
    if(!r.ok) throw new Error('http_' + r.status);
    const m = (await r.text()).match(/setResponse\(([\s\S]*)\);\s*$/);
    if(!m) throw new Error('format_inattendu');
    const j = JSON.parse(m[1]);
    if(j.status === 'error') throw new Error('erreur_gviz');
    const rows = nettoyerLignes(j.table.rows.map(x => (x.c || []).map(c => c ? (c.f != null ? c.f : (c.v != null ? String(c.v) : '')) : '')));
    try{ localStorage.setItem(CACHE_KEY, JSON.stringify({ rows, ts: Date.now() })); }catch(e){}
    return rows;
  }
  function rafraichirHoraire(){
    if(enCours) return enCours;
    enCours = telechargerHoraire().then(rows => {
      horaire = lireHoraire(rows); horaireTs = Date.now(); horaireCache = false;
      pHoraire = Promise.resolve(horaire);
      abonnes.forEach(f => { try{ f(); }catch(e){ console.error(e); } });
      return horaire;
    }).finally(() => { enCours = null; });
    return enCours;
  }
  function chargerHoraire(){
    if(pHoraire){
      if(horaireTs && Date.now() - horaireTs > 5 * 60000) rafraichirHoraire().catch(() => {});
      return pHoraire;
    }
    let cache = null;
    try{ const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if(c && Array.isArray(c.rows)) cache = nettoyerLignes(c.rows); }catch(e){}
    if(cache){
      // Données enregistrées tout de suite, actualisation en arrière-plan (comme l'ancienne page).
      horaire = lireHoraire(cache); horaireCache = true;
      pHoraire = Promise.resolve(horaire);
      rafraichirHoraire().catch(() => {});
    }else pHoraire = rafraichirHoraire().catch(e => { pHoraire = null; throw e; });
    return pHoraire;
  }

  // Résultats soumis par photo (onglet RESULTATS) : dernier état connu.
  let derniersRes = null;
  async function chargerRes(force){
    if(force){
      let f = null;
      try{ f = await R.chargerResultats(); }catch(e){}
      // Une lecture vide (réseau) n'efface pas les résultats déjà connus.
      if(f && (Object.keys(f).length || !derniersRes)) derniersRes = f;
      return derniersRes || {};
    }
    if(!derniersRes) derniersRes = await B.donnees.resultats;
    return derniersRes || {};
  }
  // Déclarations du 2e gardien (onglet GARDIENS) : { 'TOR|3': { equipe, periode, match, date, adversaire } }.
  let pDecl = null;
  function chargerDecl(){ if(!pDecl) pDecl = G.chargerDeclarations().catch(() => ({})); return pDecl; }
  const declMatch = d => new Set(Object.values(d || {}).map(x => x.match + '|' + x.equipe));

  // Joué : résultat soumis par photo, ou score écrit dans SCHEDULE.
  function scoreDe(g, res){
    const r = res[g.num];
    const sv = r ? String(r.butsV) : g.sv, sd = r ? String(r.butsD) : g.sd;
    const a = Number(sv), d = Number(sd);
    return { r, sv, sd, a, d, joue: sv !== '' && sd !== '' && !isNaN(a) && !isNaN(d) };
  }
  const estJoue = (g, res) => scoreDe(g, res).joue;

  /* =========================================================================
     Une ligne de match (calendrier : vue mois et vue semaines)
     ========================================================================= */
  function ligneMatch(g, ctx){
    const sc = scoreDe(g, ctx.res);
    const li = el('li', 'bbsa-m' + (sc.joue ? ' joue a-fiche' : ''));
    let h;
    if(sc.joue){
      // « Final » mène à la feuille de match.
      h = el('a', 'bbsa-m-h', 'Final');
      h.href = lien('match', { num: g.num });
      h.title = 'Voir les stats du match';
      h.setAttribute('aria-label', `Final${sc.r && sc.r.fin ? ' (' + R.FINS[sc.r.fin] + ')' : ''} — feuille du match nº ${g.num}`);
      h.dataset.cle = 'm-' + g.num;
      if(sc.r && sc.r.fin) h.append(el('small', null, R.FINS[sc.r.fin]));
      li.addEventListener('click', e => { if(!e.target.closest('a, button')) B.ouvrir('match', { num: g.num }); });
    }else h = el('span', 'bbsa-m-h', B.heureTexte(g.heure));
    const cote = (nom, code, cls, gagne) => {
      const w = el('span', 'bbsa-m-eq ' + cls + (gagne ? ' gagne' : '') + (ctx.equipe && code === ctx.equipe ? ' choisie' : ''));
      const a = aEquipe(code, el('span', 'bbsa-long', (code && SURNOMS[code]) || nom), el('span', 'bbsa-court', code || nom));
      a.title = nom;
      if(code) w.append(logo(code));
      w.append(a);
      // Match déclaré pour le 2e gardien de cette équipe.
      if(code && ctx.deux.has(g.num + '|' + code)) w.append(badge2eG());
      return w;
    };
    li.append(h,
      cote(g.away, g.cv, 'v', sc.joue && sc.a > sc.d),
      el('span', 'bbsa-m-s', sc.joue ? sc.sv : ''),
      el('span', 'bbsa-m-at', '@'),
      el('span', 'bbsa-m-s', sc.joue ? sc.sd : ''),
      cote(g.home, g.cd, 'd', sc.joue && sc.d > sc.a));
    if(g.note) li.append(el('span', 'bbsa-m-note', g.note));
    return li;
  }

  /* =========================================================================
     2e gardien : chaque équipe fait jouer son 2e gardien au moins une fois par
     période de 2 semaines (déclarations sur dg.lnhq.ca/gardien.html).
     ========================================================================= */
  function domGardiens(h, res, decl, grandEcran){
    if(!h.matchsG.length) return null;
    const a = auj();
    const periodes = G.periodes(h.matchsG);
    const courante = periodes.find(p => p.fin >= a);
    const precedente = periodes.filter(p => p.fin < a).pop();
    const codes = B.CODES;
    const jours = (x, y) => Math.round((parse(y) - parse(x)) / 86400000);
    const dates = p => `${fCourt.format(parse(p.debut))} au ${fCourt.format(parse(p.fin))}`;
    const cartes = el('div', 'bbsa-gar-cartes');
    const carte = (cls, gauche, droite) => {
      const c = el('section', 'bbsa-gar-carte' + (cls ? ' ' + cls : ''));
      const t = el('h3', 'bbsa-gar-tete');
      t.append(el('span', null, gauche), el('small', null, droite));
      const corps = el('div', 'bbsa-gar-corps');
      c.append(t, corps);
      cartes.append(c);
      return corps;
    };
    const logos = (liste, details) => {
      const box = el('div', 'bbsa-gar-logos');
      liste.forEach(c => {
        const p = el('span');
        p.title = nomEq(c) + (details && details[c] ? ' : ' + details[c] : '');
        const i = logo(c); i.alt = nomEq(c);
        p.append(i);
        box.append(p);
      });
      return box;
    };
    const ligne = (cls, libelle, liste, details, vide) => {
      const l = el('div', 'bbsa-gar-ligne ' + cls);
      l.append(el('b', null, `${libelle} (${liste.length})`));
      l.append(liste.length ? logos(liste, details) : el('span', 'bbsa-gar-vide', vide));
      return l;
    };
    let sousTitre = '';
    if(courante){
      const reste = jours(a, courante.fin);
      const quand = courante.debut > a ? 'commence le ' + fCourt.format(parse(courante.debut))
        : reste === 0 ? 'se termine aujourd’hui' : `se termine dans ${reste} jour${s(reste)}`;
      sousTitre = 'Période ' + courante.num + ' · ' + quand;
      const corps = carte('', 'Période ' + courante.num, dates(courante));
      const dec = el('a', 'bbsa-gar-declarer', 'Déclarer mon match →');
      dec.href = URL_GARDIEN; dec.target = '_blank'; dec.rel = 'noopener';
      const faits = codes.filter(c => decl[c + '|' + courante.num]);
      const details = {};
      faits.forEach(c => { const d = decl[c + '|' + courante.num]; details[c] = B.dateCourte(d.date) + ' vs ' + d.adversaire; });
      corps.append(dec,
        ligne('fait', '✅ Fait', faits, details, 'Aucune équipe pour l’instant.'),
        ligne('a-faire', '⏳ À faire', codes.filter(c => !decl[c + '|' + courante.num]), null, 'Toutes les équipes ont déclaré leur match.'));
    }
    // Période terminée : affichée seulement s'il y a des équipes illégales ou en retard.
    // Seule une équipe qui a joué tous ses matchs de la période peut être illégale
    // (ex. DG parti en cours de période : matchs non joués → non comptée).
    let prec = null;
    if(precedente){
      const joues = new Set(h.games.filter(g => estJoue(g, res)).map(g => g.num));
      const incompletes = new Set();
      h.matchsG.filter(m => m.periode === precedente.num && !joues.has(m.num)).forEach(m => { incompletes.add(m.codeVisiteur); incompletes.add(m.codeDomicile); });
      const sansDecl = codes.filter(c => !decl[c + '|' + precedente.num]);
      prec = { illegales: sansDecl.filter(c => !incompletes.has(c)), sansMatch: sansDecl.filter(c => incompletes.has(c)) };
    }
    const montrerPrec = prec && (prec.illegales.length || prec.sansMatch.length);
    if(montrerPrec){
      const corps = carte(prec.illegales.length ? 'prec' : 'prec retard', 'Période ' + precedente.num + ' terminée', dates(precedente));
      if(prec.illegales.length) corps.append(ligne('illegal', '❌ Illégales', prec.illegales, null, ''));
      if(prec.sansMatch.length) corps.append(ligne('sans-match', 'Matchs en retard · peuvent encore déclarer', prec.sansMatch, null, ''));
    }
    if(!cartes.children.length) return null;
    // Téléphone et tablette : replié en une ligne de résumé ; grand écran : toujours déplié.
    const titre = el('h2', 'bbsa-gar-titre', '2e gardien');
    if(sousTitre) titre.append(el('span', 'bbsa-gar-sous', sousTitre));
    const morceaux = [];
    if(courante){
      const aFaire = codes.filter(c => !decl[c + '|' + courante.num]).length;
      const reste = jours(a, courante.fin);
      morceaux.push(el('span', null, 'Période ' + courante.num), el('span', null, aFaire ? `${aFaire} à faire` : 'Tous déclarés'));
      if(courante.debut <= a) morceaux.push(el('span', null, reste === 0 ? 'Dernier jour' : `${reste} j restant${s(reste)}`));
    }
    if(montrerPrec && prec.illegales.length) morceaux.push(el('span', 'ill', `${prec.illegales.length} illégale${s(prec.illegales.length)}`));
    const resume = el('span', 'bbsa-gar-resume');
    morceaux.forEach((m, i) => { if(i) resume.append(' · '); resume.append(m); });
    titre.append(resume);
    const som = el('summary', 'bbsa-gar-som');
    som.dataset.cle = 'gar-som';
    const chev = el('span', 'bbsa-gar-chevron', '▾'); chev.setAttribute('aria-hidden', 'true');
    som.append(titre, chev);
    som.addEventListener('click', e => { if(grandEcran.matches) e.preventDefault(); });
    const repli = el('details', 'bbsa-gar-repli');
    repli.open = grandEcran.matches;
    repli.append(som, cartes);
    const sec = el('section', 'bbsa-gar' + (courante && montrerPrec ? ' a-deux' : ''));
    sec.setAttribute('aria-label', '2e gardien');
    sec.append(el('i', 'bb-punaise tl'), el('i', 'bb-punaise tr'), repli);
    return sec;
  }

  /* =========================================================================
     CALENDRIER : calendrier mural à spirale (vue Semaines par défaut / Périodes / Mois),
     choix d'équipe, encadré du 2e gardien, soumission d'un résultat.
     Adresse : #calendrier?equipe=MTL&vue=semaines&semaine=2026-12-07 | &vue=periodes&periode=5
               | &vue=mois&mois=2026-12&jour=2026-12-05 (sans vue : periode → Périodes, mois/jour → Mois)
     ========================================================================= */
  let calNettoyer = null, calGen = 0;
  const MOIS = B.MOIS;
  function moisEntre(a, b){
    const l = [];
    if(!a || !b) return l;
    let [y, m] = a.split('-').map(Number);
    const fin = b.slice(0, 7);
    for(let k = 0; k < 60; k++){
      const c = y + '-' + String(m).padStart(2, '0');
      l.push(c);
      if(c >= fin) break;
      if(++m > 12){ m = 1; y++; }
    }
    return l;
  }
  function casesDuMois(mois){
    const [a, m] = mois.split('-').map(Number);
    const decal = (new Date(a, m - 1, 1).getDay() + 6) % 7, nb = new Date(a, m, 0).getDate();
    const cases = [];
    for(let k = 0; k < Math.ceil((decal + nb) / 7) * 7; k++){
      const j = k - decal + 1;
      cases.push(j >= 1 && j <= nb ? { date: mois + '-' + String(j).padStart(2, '0'), jour: j } : null);
    }
    return cases;
  }

  async function construireCalendrier(params){
    if(calNettoyer) calNettoyer();
    const gen = calGen;
    let h;
    try{ h = await chargerHoraire(); }
    catch(e){ console.error(e); return feuilleVide('Impossible de charger les données.', () => construireCalendrier(params)); }
    let [res, decl] = await Promise.all([chargerRes(), chargerDecl()]);
    // Feuille quittée pendant le chargement : on n'installe aucun écouteur.
    if(gen !== calGen) return el('div');
    let deux = declMatch(decl);
    const pv = params.get('vue');
    const etat = {
      equipe: codeValide(params.get('equipe')),
      // Vue par défaut : les semaines. Les liens explicites (periode=…, mois=…, jour=…) gardent leur vue.
      vue: ['semaines', 'periodes', 'mois'].includes(pv) ? pv
        : params.has('periode') ? 'periodes' : (params.has('mois') || params.has('jour')) ? 'mois' : 'semaines',
      periode: /^\d+$/.test(params.get('periode') || '') ? Number(params.get('periode')) : 0,
      semaine: params.get('semaine') || '',
      mois: /^\d{4}-\d{2}$/.test(params.get('mois') || '') ? params.get('mois') : '',
      jour: estIso(params.get('jour')) ? params.get('jour') : '',
    };
    if(etat.jour) etat.mois = etat.jour.slice(0, 7);
    const grandEcran = matchMedia('(min-width:1100px)');

    const racine = el('div', 'bbsa-cal');
    // Côté : soumettre un résultat + 2e gardien.
    const cote = el('div', 'bbsa-cal-cote');
    const soumettre = el('a', 'bbsa-soumettre');
    soumettre.href = URL_RESULTAT; soumettre.target = '_blank'; soumettre.rel = 'noopener';
    soumettre.append(el('i', 'bb-punaise haut'), el('span', null, '📷 Soumettre un résultat'));
    const garPlace = el('div', 'bbsa-gar-place');
    cote.append(soumettre, garPlace);

    // La feuille du calendrier.
    const g = B.grand('kz bbsa-kz');
    const tete = el('div', 'bbsa-kz-tete');
    const btnEq = bouton('bbsa-eq-btn', null, 'equipe', () => ouvrirChoix());
    btnEq.setAttribute('aria-haspopup', 'dialog');
    const vues = el('div', 'bbsa-vues');
    vues.setAttribute('role', 'group'); vues.setAttribute('aria-label', 'Affichage du calendrier');
    [['semaines', 'Semaines'], ['periodes', 'Périodes'], ['mois', 'Mois']].forEach(([k, l]) => vues.append(bouton('', l, 'vue-' + k, () => {
      if(etat.vue === k) return;
      etat.vue = k; maj();
    })));
    tete.append(btnEq, vues);
    const compte = el('p', 'bbsa-kz-compte'); compte.setAttribute('aria-live', 'polite');
    const nav = el('div', 'bbsa-kz-nav');
    const corps = el('div', 'bbsa-kz-corps');
    const majTxt = el('p', 'bbsa-kz-maj');
    let pied = el('div');
    g.append(tete, compte, nav, corps, majTxt, pied);

    // Choix de l'équipe : fenêtre avec les logos.
    const choix = el('dialog', 'bbsa-choix');
    const ctete = el('div', 'bbsa-choix-tete');
    const ctitre = el('h2', null, 'Choisir une équipe'); ctitre.id = 'bbsaChoixTitre';
    choix.setAttribute('aria-labelledby', ctitre.id);
    const fermerChoix = bouton('bbsa-choix-fermer', '✕', null, () => choix.close());
    fermerChoix.setAttribute('aria-label', 'Fermer');
    const cgrille = el('div', 'bbsa-choix-grille');
    ctete.append(ctitre, fermerChoix);
    choix.append(ctete, cgrille);
    choix.addEventListener('click', e => { if(e.target === choix) choix.close(); });

    racine.append(cote, g, choix);

    function derive(){
      const games = h.games;
      const noms = new Map();
      games.forEach(x => { if(x.cv && !noms.has(x.cv)) noms.set(x.cv, x.away); if(x.cd && !noms.has(x.cd)) noms.set(x.cd, x.home); });
      return {
        games, noms,
        semaines: [...new Set(games.map(x => x.semaine))].sort(),
        dates: [...new Set(games.map(x => x.date))].sort(),
        filtres: etat.equipe ? games.filter(x => x.cv === etat.equipe || x.cd === etat.equipe) : games,
      };
    }
    const nomComplet = (D, c) => D.noms.get(c) || nomEq(c);
    const ctx = () => ({ res, deux, equipe: etat.equipe });
    // Semaine affichée par défaut : celle d'aujourd'hui, sinon la prochaine qui a des matchs
    // (avant la saison : la première ; après : la dernière).
    const semaineCourante = semaines => { const l = lundi(auj()); return semaines.find(x => x >= l) || semaines[semaines.length - 1] || ''; };

    function ouvrirChoix(){
      const D = derive();
      const codes = (D.noms.size ? [...D.noms.keys()] : B.CODES.slice()).sort((x, y) => nomComplet(D, x).localeCompare(nomComplet(D, y), 'fr'));
      const opt = (code, texte) => {
        const b = bouton('', null, null, () => { etat.equipe = code; choix.close(); maj(); btnEq.focus(); });
        b.setAttribute('aria-pressed', String(etat.equipe === code));
        if(code) b.append(logo(code));
        else{ const i = el('img'); i.src = 'logo-lnhq.png'; i.alt = ''; b.append(i); }
        b.append(el('span', null, texte));
        return b;
      };
      cgrille.replaceChildren(opt('', 'Toutes les équipes'), ...codes.map(c => opt(c, nomComplet(D, c))));
      choix.showModal();
      const actif = cgrille.querySelector('[aria-pressed="true"]');
      if(actif) actif.focus();
    }

    function ecrire(){
      const p = { equipe: etat.equipe };
      if(etat.vue === 'semaines'){ p.vue = 'semaines'; p.semaine = etat.semaine; }
      else if(etat.vue === 'mois'){ p.vue = 'mois'; p.mois = etat.mois; p.jour = etat.jour; }
      else{ p.vue = 'periodes'; p.periode = etat.periode || ''; }
      B.majParams(p);
    }
    function maj(){ rendre(); ecrire(); }

    function rendreMois(D){
      const a = auj();
      const listeMois = moisEntre(D.dates[0], D.dates[D.dates.length - 1]);
      if(!listeMois.includes(etat.mois)){
        const ici = a.slice(0, 7);
        etat.mois = listeMois.includes(ici) ? ici : ((D.dates.find(d => d >= a) || D.dates[D.dates.length - 1] || a).slice(0, 7));
        etat.jour = '';
      }
      const jours = new Map();
      D.filtres.forEach(x => { if(!jours.has(x.date)) jours.set(x.date, []); jours.get(x.date).push(x); });
      const dansMois = [...jours.keys()].filter(d => d.startsWith(etat.mois)).sort();
      if(!etat.jour || !etat.jour.startsWith(etat.mois) || !jours.has(etat.jour))
        etat.jour = jours.has(a) && a.startsWith(etat.mois) ? a : (dansMois.find(d => d >= a) || dansMois[dansMois.length - 1] || '');
      const [an, m] = etat.mois.split('-').map(Number);
      const i = listeMois.indexOf(etat.mois);
      const aller = k => { etat.mois = listeMois[k]; etat.jour = ''; maj(); };
      const prec = bouton('kz-nav', '‹', 'mois-prec', () => aller(i - 1));
      prec.setAttribute('aria-label', 'Mois précédent'); prec.disabled = i <= 0;
      const suiv = bouton('kz-nav', '›', 'mois-suiv', () => aller(i + 1));
      suiv.setAttribute('aria-label', 'Mois suivant'); suiv.disabled = i < 0 || i >= listeMois.length - 1;
      const titre = el('h2', 'kz-mois', MOIS[m - 1] + ' ' + an);
      titre.setAttribute('aria-live', 'polite');
      const ajd = bouton('bbsa-ajd', 'Aujourd’hui', 'mois-auj', () => { etat.mois = a.slice(0, 7); etat.jour = ''; maj(); });
      const ligneNav = el('div', 'kz-tete bbsa-mois-nav');
      ligneNav.append(prec, titre, suiv);
      nav.replaceChildren(ligneNav, ajd);

      const js = el('div', 'kz-jours');
      js.setAttribute('aria-hidden', 'true');
      ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach(x => js.append(el('span', null, x)));
      const grille = el('div', 'kz-grille bbsa-grille');
      const debuts = new Set(h.periodes.map(p => p.debut));
      casesDuMois(etat.mois).forEach(c => {
        if(!c){ grille.append(el('span', 'kz-case hors')); return; }
        const liste = (jours.get(c.date) || []).slice().sort(parHeure);
        const joues = liste.filter(x => estJoue(x, res)).length;
        // Période de la journée (matchs de la ligue) ; 1er jour d'une période : trait en marge.
        const per = h.periodeJour.get(c.date);
        const b = bouton('kz-case' + (c.date < a ? ' passe' : '') + (c.date === a ? ' auj' : '') + (liste.length && joues === liste.length ? ' fini' : '')
          + (per && debuts.has(c.date) ? ' bbsa-p-debut' : ''),
          null, 'jour-' + c.date, () => { etat.jour = c.date; maj(); });
        b.disabled = !liste.length;
        b.setAttribute('aria-pressed', String(c.date === etat.jour));
        b.append(el('span', 'd', c.jour));
        if(per) b.append(etiqPer(per, 'bbsa-p-case'));
        let lab = cap(fLong.format(parse(c.date))) + (per ? ', période ' + per + (debuts.has(c.date) ? ' (début)' : '') : '');
        if(!liste.length) lab += ' : aucun match';
        else if(etat.equipe){
          // Équipe choisie : l'adversaire du jour (@ = à l'étranger) et le score.
          const morceaux = [];
          liste.forEach(x => {
            const dom = x.cd === etat.equipe, adv = dom ? x.cv : x.cd, sc = scoreDe(x, res);
            const n = el('span', 'bbsa-adv');
            n.append(el('small', null, dom ? 'vs' : '@'), logo(adv));
            let t = (dom ? 'contre ' : 'à ') + nomEq(adv);
            if(sc.joue){
              const pour = dom ? sc.d : sc.a, contre = dom ? sc.a : sc.d;
              n.append(el('b', pour > contre ? 'v' : 'p', pour + '-' + contre));
              t += `, ${pour > contre ? 'victoire' : 'défaite'} ${pour} à ${contre}`;
            }else{ n.append(el('i', null, B.heureTexte(x.heure))); t += ', ' + B.heureTexte(x.heure); }
            b.append(n);
            morceaux.push(t);
          });
          lab += ' : ' + morceaux.join(' ; ');
        }else{
          const ct = el('span', 'c');
          ct.append(joues === liste.length ? '✓ ' + liste.length : String(liste.length), el('small', null, joues === liste.length ? ' joués' : ` match${s(liste.length)}`));
          b.append(ct);
          lab += ` : ${liste.length} match${s(liste.length)}` + (joues ? `, ${joues} joué${s(joues)}` : '');
        }
        b.setAttribute('aria-label', lab);
        grille.append(b);
      });
      const bas = [];
      const duJour = jours.get(etat.jour);
      if(duJour){
        const hj = el('h3', 'kz-jour', fLong.format(parse(etat.jour)) + (etat.jour === a ? ' · aujourd’hui' : ''));
        const pj = h.periodeJour.get(etat.jour);
        if(pj) hj.append(' ', etiqPer(pj));
        bas.push(hj);
        const ul = el('ul', 'bbsa-ms');
        duJour.slice().sort(parHeure).forEach(x => ul.append(ligneMatch(x, ctx())));
        bas.push(ul);
      }else bas.push(el('p', 'kz-vide', etat.equipe ? 'Aucun match de cette équipe ce mois-ci.' : 'Aucun match ce mois-ci.'));
      corps.replaceChildren(js, grille, ...bas);
    }

    function rendreSemaines(D){
      const a = auj();
      if(etat.semaine !== 'tout' && !D.semaines.includes(etat.semaine)) etat.semaine = semaineCourante(D.semaines);
      const tout = etat.semaine === 'tout', k = D.semaines.indexOf(etat.semaine);
      const sel = el('select', 'bbsa-sem-choix');
      sel.dataset.cle = 'semaine'; sel.setAttribute('aria-label', 'Semaine');
      D.semaines.forEach((x, n) => sel.append(new Option(`Semaine ${n + 1} · ${etiquetteSemaine(x)}`, x)));
      sel.append(new Option('Toute la saison', 'tout'));
      sel.value = etat.semaine;
      sel.addEventListener('change', () => { etat.semaine = sel.value; maj(); });
      const deplacer = sens => {
        const n = tout ? D.semaines.indexOf(semaineCourante(D.semaines)) : k + sens;
        etat.semaine = D.semaines[Math.max(0, Math.min(D.semaines.length - 1, n))] || '';
        maj();
        const z = g.closest('.bb-zoom');
        if(z && g.getBoundingClientRect().top < 0) z.scrollTo({ top: 0, behavior: reduit.matches ? 'auto' : 'smooth' });
      };
      const prec = bouton('bbsa-fleche', '‹', 'sem-prec', () => deplacer(-1));
      prec.setAttribute('aria-label', 'Semaine précédente'); prec.disabled = !tout && k <= 0;
      const suiv = bouton('bbsa-fleche', '›', 'sem-suiv', () => deplacer(1));
      suiv.setAttribute('aria-label', 'Semaine suivante'); suiv.disabled = !tout && k >= D.semaines.length - 1;
      const cette = bouton('bbsa-ajd', 'Cette semaine', 'sem-auj', () => { etat.semaine = semaineCourante(D.semaines); maj(); });
      const ligneNav = el('div', 'bbsa-sem-nav');
      ligneNav.append(prec, sel, suiv, cette);
      nav.replaceChildren(ligneNav);

      // Semaine → journée → matchs (classés par heure).
      const choisis = D.filtres.filter(x => tout || x.semaine === etat.semaine);
      const parSem = new Map();
      choisis.forEach(x => {
        if(!parSem.has(x.semaine)) parSem.set(x.semaine, new Map());
        const j = parSem.get(x.semaine);
        if(!j.has(x.date)) j.set(x.date, []);
        j.get(x.date).push(x);
      });
      const blocs = [...parSem.entries()].sort((p, q) => p[0].localeCompare(q[0])).map(([sem, jours]) => {
        const liste = [...jours.values()].flat(), nb = liste.length;
        // Dès qu'un match de la semaine est joué : nombre de matchs restants.
        const restants = liste.filter(x => !estJoue(x, res)).length;
        const suivi = restants === nb ? '' : restants === 0 ? ' · tous joués' : ` · ${restants} restant${s(restants)}`;
        const sec = el('section', 'bbsa-sem');
        const t = el('h3', 'bbsa-sem-titre', 'Semaine ' + (D.semaines.indexOf(sem) + 1));
        // Période(s) de la semaine (une semaine peut chevaucher deux périodes).
        const ps = [...new Set(liste.map(x => x.periode))].sort((x, y) => x - y);
        const txtPer = ps.length > 1 ? ` · Périodes ${ps.slice(0, -1).join(', ')} et ${ps[ps.length - 1]}` : ps.length ? ` · Période ${ps[0]}` : '';
        t.append(el('span', null, `${etiquetteSemaine(sem)} · ${nb} match${s(nb)}${suivi}${txtPer}`));
        sec.append(t, grilleJours(jours, a));
        return sec;
      });
      if(!choisis.length) blocs.push(el('p', 'kz-vide', etat.equipe ? 'Aucun match de cette équipe cette semaine.' : 'Aucun match cette semaine.'));
      corps.replaceChildren(...blocs);
    }

    // Journées (Map date → matchs) : une carte par jour, matchs classés par heure (vues Semaines et Périodes).
    function grilleJours(jours, a){
      const grille = el('div', 'bbsa-jours');
      [...jours.entries()].sort((p, q) => p[0].localeCompare(q[0])).forEach(([date, l]) => {
        const j = el('div', 'bbsa-jour' + (date === a ? ' auj' : ''));
        const jt = el('h4', 'bbsa-jour-tete');
        const n = el('span', 'n', fLong.format(parse(date)) + (date === a ? ' · aujourd’hui' : ''));
        const per = h.periodeJour.get(date);
        if(per) n.append(' ', etiqPer(per));
        jt.append(n, el('span', 'c', l.length + ' match' + s(l.length)));
        const ul = el('ul', 'bbsa-ms');
        l.slice().sort(parHeure).forEach(x => ul.append(ligneMatch(x, ctx())));
        j.append(jt, ul);
        grille.append(j);
      });
      return grille;
    }

    // Vue Périodes : un bloc par période (celle choisie est ouverte ; par défaut la période courante).
    function rendrePeriodes(D){
      const a = auj(), pers = h.periodes;
      if(!pers.length){
        nav.replaceChildren();
        corps.replaceChildren(el('p', 'kz-vide', 'Aucune période au calendrier.'));
        return;
      }
      // Période courante : celle d'aujourd'hui, sinon la prochaine (après la saison : la dernière).
      const courante = pers.find(p => p.fin >= a) || pers[pers.length - 1];
      if(!pers.some(p => p.num === etat.periode)) etat.periode = courante.num;
      const dates = p => `${fCourt.format(parse(p.debut))} au ${fCourt.format(parse(p.fin))}`;
      const idx = () => pers.findIndex(p => p.num === etat.periode);

      // Navigation : ‹ période précédente · liste · période suivante › · Période courante
      const sel = el('select', 'bbsa-sem-choix bbsa-per-choix');
      sel.dataset.cle = 'periode'; sel.setAttribute('aria-label', 'Période');
      pers.forEach(p => sel.append(new Option(`Période ${p.num} · ${dates(p)}` + (p === courante ? (p.debut <= a ? ' (en cours)' : ' (prochaine)') : ''), String(p.num))));
      const prec = bouton('bbsa-fleche', '‹', 'per-prec', () => aller(pers[idx() - 1]));
      prec.setAttribute('aria-label', 'Période précédente');
      const suiv = bouton('bbsa-fleche', '›', 'per-suiv', () => aller(pers[idx() + 1]));
      suiv.setAttribute('aria-label', 'Période suivante');
      const cette = bouton('bbsa-ajd', 'Période courante', 'per-auj', () => aller(courante));
      const majNav = () => {
        const k = idx();
        sel.value = String(etat.periode);
        prec.disabled = k <= 0; suiv.disabled = k < 0 || k >= pers.length - 1;
      };
      sel.addEventListener('change', () => aller(pers.find(p => String(p.num) === sel.value)));
      const ligneNav = el('div', 'bbsa-sem-nav bbsa-per-nav');
      ligneNav.append(prec, sel, suiv, cette);
      nav.replaceChildren(ligneNav);
      majNav();
      function aller(p){
        if(!p) return;
        etat.periode = p.num;
        // Naviguer referme les autres blocs ouverts.
        corps.querySelectorAll('.bbsa-per[open]').forEach(d => { d.open = false; });
        maj();
        // La période choisie est ouverte : on la fait voir si elle est hors de l'écran.
        const blk = corps.querySelector('#bbsa-per-' + p.num);
        if(blk && blk.closest('.bbsa-per-passees')) blk.closest('.bbsa-per-passees').open = true;
        if(blk){
          const r = blk.getBoundingClientRect();
          if(r.top < 0 || r.top > innerHeight - 120) blk.scrollIntoView({ block: 'start', behavior: reduit.matches ? 'auto' : 'smooth' });
        }
      }

      // Matchs de chaque période (équipe choisie, le cas échéant).
      // Blocs déjà ouverts par le lecteur (redessin après des données fraîches) : restent ouverts.
      const ouverts = new Set([...corps.querySelectorAll('.bbsa-per[open]')].map(d => d.id));
      const parPer = new Map();
      D.filtres.forEach(x => { if(!parPer.has(x.periode)) parPer.set(x.periode, []); parPer.get(x.periode).push(x); });
      const blocs = pers.map(p => {
        const liste = parPer.get(p.num) || [], nb = liste.length;
        const joues = liste.filter(x => estJoue(x, res)).length;
        const det = el('details', 'bbsa-per' + (p === courante ? ' courante' : '') + (p.fin < a ? ' passee' : ''));
        det.id = 'bbsa-per-' + p.num;
        det.open = p.num === etat.periode || ouverts.has(det.id);
        const som = el('summary', 'bbsa-per-som');
        som.dataset.cle = 'per-' + p.num;
        const txt = el('div', 'bbsa-per-txt');
        const t = el('h3', 'bbsa-per-titre');
        t.append(el('span', 'bbsa-per-num', 'Période ' + p.num), el('span', 'bbsa-per-dates', 'du ' + dates(p)));
        if(p === courante) t.append(el('span', 'bbsa-per-badge', p.debut <= a ? 'En cours' : 'Prochaine'));
        else if(p.fin < a) t.append(el('span', 'bbsa-per-badge fini', 'Terminée'));
        const info = el('p', 'bbsa-per-info');
        if(!nb) info.textContent = etat.equipe ? 'Aucun match de cette équipe' : 'Aucun match';
        else{
          info.append(el('b', null, `${nb} match${s(nb)}`), ` · ${joues} joué${s(joues)} · ${nb - joues} à jouer`);
          if(joues === nb) info.append(el('span', 'bbsa-per-ok', ' ✓'));
        }
        txt.append(t, info);
        // 2e gardien de la période : l'équipe choisie (déclaré ou non), sinon le compte des déclarations.
        if(p.debut <= a){
          const g2 = el('p', 'bbsa-per-gar');
          if(etat.equipe){
            const d = decl[etat.equipe + '|' + p.num];
            g2.append(badge2eG(), ' ', d ? `déclaré · ${B.dateCourte(d.date)} vs ${d.adversaire}` : p.fin < a ? 'non déclaré' : 'à déclarer');
            if(!d) g2.classList.add(p.fin < a ? 'manque' : 'a-faire');
          }else{
            const n = B.CODES.filter(c => decl[c + '|' + p.num]).length;
            g2.append(badge2eG(), ` ${n} / ${B.CODES.length} équipes déclarées`);
          }
          txt.append(g2);
        }
        const chev = el('span', 'bbsa-per-chev', '▾'); chev.setAttribute('aria-hidden', 'true');
        som.append(txt, chev);
        det.append(som);
        // Contenu construit à la première ouverture (toute la saison serait trop lourde d'un coup).
        const remplir = () => {
          if(det.dataset.rempli) return;
          det.dataset.rempli = '1';
          const c = el('div', 'bbsa-per-corps');
          if(nb){
            const jours = new Map();
            liste.forEach(x => { if(!jours.has(x.date)) jours.set(x.date, []); jours.get(x.date).push(x); });
            c.append(grilleJours(jours, a));
          }else c.append(el('p', 'kz-vide', etat.equipe ? 'Aucun match de cette équipe dans cette période.' : 'Aucun match dans cette période.'));
          det.append(c);
        };
        if(det.open) remplir();
        // Ouvert par le lecteur (clic ou clavier sur le résumé) : ce bloc devient la période choisie.
        som.addEventListener('click', () => { if(!det.open) det.dataset.parLecteur = '1'; });
        det.addEventListener('toggle', () => {
          if(!det.open) return;
          remplir();
          if(!det.dataset.parLecteur) return;
          delete det.dataset.parLecteur;
          // Adresse et navigation à jour, sans tout redessiner.
          if(etat.periode !== p.num){ etat.periode = p.num; majNav(); ecrire(); }
        });
        return det;
      });
      // La période courante et les suivantes d'abord ; les périodes terminées sont rangées dessous, dans un bloc replié.
      const box = el('div', 'bbsa-pers');
      const finies = blocs.filter((b, i) => pers[i].fin < a && pers[i] !== courante), aVenir = blocs.filter(b => !finies.includes(b));
      box.append(...aVenir);
      if(finies.length){
        const arch = el('details', 'bbsa-per-passees');
        arch.open = finies.some(b => b.open);
        const s2 = el('summary', 'bbsa-per-passees-som', `Périodes terminées (${finies.length})`);
        arch.append(s2, ...finies);
        box.append(arch);
      }
      corps.replaceChildren(box);
    }

    function rendre(){
      const D = derive();
      garderFocus(racine, () => {
        btnEq.replaceChildren();
        if(etat.equipe) btnEq.append(logo(etat.equipe));
        const nomEqTxt = etat.equipe ? nomComplet(D, etat.equipe) : 'Toutes les équipes';
        btnEq.append(el('span', 'bbsa-eq-nom', nomEqTxt), el('span', 'bbsa-eq-fl', '▾'));
        btnEq.setAttribute('aria-label', 'Équipe : ' + nomEqTxt + ' — changer d’équipe');
        vues.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cle === 'vue-' + etat.vue)));
        // Matchs joués / à jouer de la saison (de l'équipe choisie, le cas échéant).
        const joues = D.filtres.filter(x => estJoue(x, res)).length, aJouer = D.filtres.length - joues;
        compte.textContent = `${joues} match${s(joues)} joué${s(joues)} · ${aJouer} à jouer`;
        if(etat.vue === 'semaines') rendreSemaines(D);
        else if(etat.vue === 'mois') rendreMois(D);
        else rendrePeriodes(D);
        const p = B.postits([['Résultats →', lien('resultats', { equipe: etat.equipe })], ['Classement →', lien('classement')]]);
        pied.replaceWith(p); pied = p;
      });
    }
    function placerGardiens(){
      const box = domGardiens(h, res, decl, grandEcran);
      garderFocus(racine, () => garPlace.replaceChildren(...(box ? [box] : [])));
    }
    function majTexte(){
      majTxt.textContent = horaireCache ? 'Dernières données enregistrées — actualisation en cours…'
        : 'Mis à jour à ' + fHeure.format(horaireTs ? new Date(horaireTs) : new Date());
    }

    // Données fraîches (calendrier actualisé en arrière-plan) : on redessine.
    const surFrais = async () => {
      if(!racine.isConnected){ nettoyer(); return; }
      h = horaire;
      res = await chargerRes();
      placerGardiens(); rendre(); majTexte();
    };
    const surEcran = e => {
      if(!racine.isConnected){ nettoyer(); return; }
      const r = racine.querySelector('.bbsa-gar-repli');
      if(r) r.open = e.matches;
    };
    function nettoyer(){
      abonnes.delete(surFrais);
      grandEcran.removeEventListener('change', surEcran);
      if(choix.open) choix.close();
      if(calNettoyer === nettoyer) calNettoyer = null;
    }
    abonnes.add(surFrais);
    grandEcran.addEventListener('change', surEcran);
    calNettoyer = nettoyer;

    placerGardiens(); rendre(); majTexte();
    // Déclarations arrivées entre-temps (première visite) : badges 2e G.
    chargerDecl().then(d => { if(d !== decl && racine.isConnected){ decl = d; deux = declMatch(d); placerGardiens(); rendre(); } });
    return racine;
  }

  B.section('calendrier', {
    titre: 'Calendrier',
    construire: construireCalendrier,
    quitter(){ calGen++; if(calNettoyer) calNettoyer(); },
  });

  /* =========================================================================
     FEUILLE DE MATCH officielle (#match?num=12) : logos, score, Final / Prol. / T.B.,
     date, les 9 stats de l'écran de fin de match, photo soumise, badges 2e G.
     ========================================================================= */
  async function construireMatch(params){
    const num = String(params.get('num') || '').trim();
    const [res0, decl] = await Promise.all([chargerRes(), chargerDecl()]);
    let h = null;
    try{ h = await chargerHoraire(); }catch(e){}
    let res = res0, r = res0[num];
    if(!r && num){ res = await chargerRes(true); r = res[num]; }
    const g = h ? h.games.find(x => x.num === num) : null;
    const date = (g && g.date) || (r && estIso(String(r.date).slice(0, 10)) ? String(r.date).slice(0, 10) : '');
    const liens = [['← Calendrier', lien('calendrier', date ? { jour: date } : null)], ['Tous les résultats →', lien('resultats')], ['Classement →', lien('classement')]];
    const f = B.grand('bbsa-fm');
    if(!num || (!r && !g)){
      f.append(el('p', 'kz-vide', num ? `Le match nº ${num} est introuvable.` : 'Aucun match choisi.'), B.postits(liens));
      return f;
    }
    const v = r ? r.visiteur : g.cv, d = r ? r.domicile : g.cd;
    const sc = g ? scoreDe(g, res) : { r, sv: String(r.butsV), sd: String(r.butsD), a: r.butsV, d: r.butsD, joue: true };
    const deux = declMatch(decl);
    const joue = jouePar(r);
    const mg = h && h.matchsG.find(m => m.num === num);

    // En-tête imprimé.
    const tete = el('header', 'bbsa-fm-tete');
    const lg = el('img', 'bbsa-fm-logo'); lg.src = 'logo-lnhq.png'; lg.alt = 'LNHQ';
    const tt = el('div', 'bbsa-fm-titres');
    tt.append(el('span', 'bbsa-fm-org', 'LNHQ · Saison ' + saisonDe(date)), el('h2', null, 'Feuille de match officielle'));
    const nb = el('div', 'bbsa-fm-num');
    nb.append(el('small', null, 'Match nº'), el('b', null, num));
    tete.append(lg, tt, nb);

    const champ = (lab, val, cls) => {
      const c = el('div', 'bbsa-fm-champ' + (cls ? ' ' + cls : ''));
      const vv = el('span', 'val');
      if(Array.isArray(val)) vv.append(...val); else vv.append(val || ' ');
      c.append(el('span', 'lab', lab), vv);
      return c;
    };
    const champs = el('div', 'bbsa-fm-champs');
    champs.append(
      champ('Date au calendrier', date ? cap(fLong.format(parse(date))) : ''),
      champ('Heure prévue', g ? B.heureTexte(g.heure) : ''),
      champ('Joué le', joue ? cap(fJourCourt.format(joue)) + ', ' + fHeure.format(joue) : ''),
      champ('Période (2e gardien)', mg ? [(() => {
        // Mène à cette période dans le calendrier.
        const a = el('a', 'bbsa-fm-per', 'Période ' + mg.periode);
        a.href = lien('calendrier', { vue: 'periodes', periode: mg.periode });
        a.title = 'Voir la période ' + mg.periode + ' au calendrier';
        return a;
      })()] : ''));

    // Les deux équipes et la fin du match.
    const nomDe = (code, plein) => plein || nomEq(code);
    const eqBox = (code, plein, role, buts, gagne) => {
      const b = el('div', 'bbsa-fm-eq' + (gagne ? ' gagne' : ''));
      b.append(el('div', 'bbsa-fm-role', role));
      const c = el('div', 'bbsa-fm-eq-corps');
      const i = logo(code); i.alt = '';
      c.append(aEquipe(code, i, el('span', 'bbsa-fm-nom', nomDe(code, plein))));
      if(deux.has(num + '|' + code)){ const t = badge2eG('bbsa-2eg bbsa-fm-2eg'); t.title = '2e gardien déclaré pour ce match'; c.append(t); }
      const bt = el('div', 'bbsa-fm-buts');
      bt.append(el('small', null, 'Buts'), el('b', null, sc.joue ? buts : ''));
      c.append(bt);
      b.append(c);
      return b;
    };
    const milieu = el('div', 'bbsa-fm-milieu');
    milieu.append(el('div', 'bbsa-fm-final', sc.joue ? 'Final' + (r && r.fin ? ' · ' + R.FINS[r.fin] : '') : 'À jouer'));
    const fin = el('div', 'bbsa-fm-fin');
    fin.append(el('span', 'lab', 'Fin du match'));
    [['', 'Temps réglementaire'], ['PROL', 'Prolongation'], ['TB', 'Tirs de barrage']].forEach(([k, l]) => {
      const coche = !!r && r.fin === k;
      const c = el('span', 'bbsa-fm-case' + (coche ? ' coche' : ''));
      const x = el('i', null, coche ? '✗' : ''); x.setAttribute('aria-hidden', 'true');
      c.append(x, l);
      if(coche) c.append(el('span', 'bbsa-cache', ' (coché)'));
      fin.append(c);
    });
    milieu.append(fin);
    const match = el('div', 'bbsa-fm-match');
    match.append(eqBox(v, g && g.away, 'Visiteur', sc.sv, sc.joue && sc.a > sc.d), milieu, eqBox(d, g && g.home, 'Domicile', sc.sd, sc.joue && sc.d > sc.a));

    // Les 9 stats de l'écran de fin de match.
    const t = el('table', 'bbsa-fm-stats');
    t.append(el('caption', null, 'Statistiques de l’écran de fin de match'));
    const th = el('thead'), trh = el('tr');
    const enTete = code => { const c = el('th'); c.scope = 'col'; c.append(logo(code), code); c.title = nomEq(code); return c; };
    const thMil = el('th', null, 'Statistique'); thMil.scope = 'col';
    trh.append(enTete(v), thMil, enTete(d));
    th.append(trh);
    const tb = el('tbody');
    R.STATS.forEach(st => {
      const [a, b] = r && r.stats ? (r.stats[st.cle] || ['', '']) : ['', ''];
      const tr = el('tr');
      const nm = el('th', null, st.nom); nm.scope = 'row';
      tr.append(el('td', null, a), nm, el('td', null, b));
      // Part du visiteur (0 à 1) pour les barres comparées de l'habillage écran.
      const x = valeurStat(a), y = valeurStat(b);
      if(x != null && y != null && x >= 0 && y >= 0 && x + y > 0) tr.style.setProperty('--part', (x / (x + y)).toFixed(3));
      tb.append(tr);
    });
    t.append(th, tb);
    const tableau = el('div', 'bbsa-fm-defile');
    tableau.append(t);

    const contenu = [tete, champs, match, tableau];
    if(sc.joue && r && !Object.values(r.stats || {}).some(p => p[0] !== '' || p[1] !== ''))
      contenu.push(el('p', 'bbsa-fm-note', 'Résultat inscrit sans les stats de l’écran de fin de match.'));
    else if(sc.joue && !r) contenu.push(el('p', 'bbsa-fm-note', 'Score inscrit au calendrier : aucune photo de fin de match soumise.'));
    // La photo soumise, agrafée : s'ouvre en grand dans un nouvel onglet.
    if(r && r.photo){
      const fig = el('figure', 'bbsa-fm-photo');
      const a = el('a'); a.href = r.photo; a.target = '_blank'; a.rel = 'noopener';
      a.title = 'Ouvrir la photo en grand (nouvel onglet)';
      const img = el('img'); img.src = r.photo; img.alt = 'Photo de l’écran de fin de match'; img.loading = 'lazy';
      img.onerror = () => { fig.classList.add('sans'); };
      a.append(img);
      fig.append(a, el('figcaption', null, 'Photo soumise · ouvrir en grand ↗'));
      contenu.push(fig);
    }
    const bas = el('div', 'bbsa-fm-bas');
    bas.append(champ('Remarques', g && g.note ? g.note : ''));
    if(r && r.soumisPar && B.EQUIPES.has(r.soumisPar)){ const i = logo(r.soumisPar); bas.append(champ('Soumis par', [i, nomEq(r.soumisPar)])); }
    else bas.append(champ('Soumis par', r && r.soumisPar ? r.soumisPar : ''));
    contenu.push(bas);
    const tampon = el('span', 'bbsa-fm-tampon' + (sc.joue ? '' : ' a-jouer'), sc.joue ? 'Officiel' : 'À jouer');
    tampon.setAttribute('aria-hidden', 'true');
    f.append(tampon, ...contenu, B.postits(liens));
    return f;
  }

  B.section('match', {
    titre: p => 'Match nº ' + (p.get('num') || ''),
    sommaire: 'resultats',
    construire: construireMatch,
  });

  /* =========================================================================
     RÉSULTATS : mur de fiches, dans l'ordre où les matchs ont été joués (heure de
     soumission), du plus récent au plus ancien. Regroupés par jour ; ?equipe=MTL
     filtre une équipe. 60 par page. Rafraîchi chaque minute (sauf onglet caché).
     ========================================================================= */
  let resNettoyer = null, resGen = 0;
  function trier(res){
    return Object.values(res).map(r => Object.assign({}, r, { joue: jouePar(r) }))
      .sort((a, b) => ((b.joue || parse(b.date)) - (a.joue || parse(a.date))) || Number(b.match) - Number(a.match));
  }
  function titreJour(cle){
    const a = new Date(), hier = new Date(Date.now() - 86400000);
    const texte = fLong.format(parse(cle));
    return cle === iso(a) ? ['Aujourd’hui', texte] : cle === iso(hier) ? ['Hier', texte] : [cap(texte), ''];
  }
  // Stats clés montrées sur la fiche (si les deux valeurs sont inscrites), avec un libellé court.
  const STATS_FICHE = [['tirs', 'Tirs'], ['mises', 'Mises en échec'], ['attaque', 'Temps d’attaque']];
  const FINS_LONG = { PROL: 'prolongation', TB: 'tirs de barrage' };
  // Fiche cartonnée d'un résultat : n° du match, période, photo, équipes (logo + nom court),
  // score (gagnant en gras), fin (prol. / T.B.), 2 ou 3 stats comparées, dates. Mène à la feuille de match.
  function ficheRes(r, deux, avecJour, periode){
    const a = el('a', 'bbsa-fiche');
    a.href = lien('match', { num: r.match });
    a.dataset.cle = 'fiche-' + r.match;
    const f = el('div', 'bbsa-fi' + (r.fin ? ' a-fin' : ''));
    // En-tête : MATCH 123 · P5 · 📷
    const tete = el('div', 'bbsa-fi-tete');
    tete.append(el('span', 'bbsa-fi-num', 'Match ' + r.match));
    const marques = el('span', 'bbsa-fi-marques');
    if(periode) marques.append(etiqPer(periode, 'bbsa-fi-per'));
    if(r.photo){
      const ph = el('span', 'bbsa-fi-photo', '📷');
      ph.title = 'Photo de l’écran de fin de match soumise';
      ph.setAttribute('aria-hidden', 'true');
      marques.append(ph);
    }
    tete.append(marques);
    f.append(tete);
    // Les deux équipes : logo, nom court, badge 2e G, buts.
    const gV = r.butsV > r.butsD, gD = r.butsD > r.butsV;
    [[r.visiteur, r.butsV, gV, 'v'], [r.domicile, r.butsD, gD, 'd']].forEach(([c, b, g, cote]) => {
      const l = el('div', 'bbsa-fi-ligne ' + cote + (g ? ' gagne' : ''));
      l.title = nomEq(c) || c;
      const i = logo(c); i.alt = '';
      l.append(i, el('span', 'bbsa-fi-nom', SURNOMS[c] || nomEq(c) || c));
      if(deux.has(r.match + '|' + c)) l.append(badge2eG('bbsa-fi-2eg'));
      l.append(el('span', 'bbsa-fi-score', String(b)));
      f.append(l);
    });
    // Fin du match : « Final », ou tampon « Final · prolongation / tirs de barrage ».
    f.append(el('div', 'bbsa-fi-final', 'Final' + (r.fin ? ' · ' + FINS_LONG[r.fin] : '')));
    // Stats clés comparées (la plus forte des deux en gras).
    const stats = STATS_FICHE.map(([cle, nom]) => {
      const p = (r.stats && r.stats[cle]) || ['', ''];
      return { cle, nom, v: String(p[0]).trim(), d: String(p[1]).trim() };
    }).filter(x => x.v !== '' && x.d !== '');
    if(stats.length){
      const box = el('div', 'bbsa-fi-stats');
      stats.forEach(x => {
        const nv = valeurStat(x.v), nd = valeurStat(x.d);
        const ligne = el('div', 'bbsa-fi-st');
        ligne.append(el('span', 'vv' + (nv != null && nd != null && nv > nd ? ' plus' : ''), x.v),
          el('span', 'nm', x.nom),
          el('span', 'vd' + (nv != null && nd != null && nd > nv ? ' plus' : ''), x.d));
        // Part du visiteur (barre comparée de l'habillage écran).
        if(nv != null && nd != null && nv >= 0 && nd >= 0 && nv + nd > 0) ligne.style.setProperty('--part', (nv / (nv + nd)).toFixed(3));
        box.append(ligne);
      });
      f.append(box);
    }
    // Pied : date du calendrier, et l'heure (et le jour, si une équipe est choisie) où il a été joué.
    const pied = el('div', 'bbsa-fi-pied');
    const cal = el('span', 'bbsa-fi-cal'); cal.append(el('small', null, 'Calendrier'), B.dateCourte(r.date));
    pied.append(cal);
    if(r.joue){ const j = el('span', 'bbsa-fi-joue'); j.append(el('small', null, avecJour ? fJourCourt.format(r.joue) : 'Joué'), fHeure.format(r.joue)); pied.append(j); }
    f.append(pied);
    const fin = r.fin ? ` (${FINS_LONG[r.fin]})` : '';
    a.setAttribute('aria-label', `Match nº ${r.match}${periode ? ', période ' + periode : ''} · calendrier : ${B.dateCourte(r.date)} — `
      + `${nomEq(r.visiteur) || r.visiteur} ${r.butsV}, ${nomEq(r.domicile) || r.domicile} ${r.butsD}, final${fin}`
      + [r.visiteur, r.domicile].filter(c => deux.has(r.match + '|' + c)).map(c => ` · 2e gardien ${c}`).join('')
      + (stats.length ? ' · ' + stats.map(x => `${x.nom.toLowerCase()} ${x.v} à ${x.d}`).join(', ') : '')
      + (r.photo ? ' · photo de fin de match' : '')
      + (r.joue ? ` · joué ${fJourCourt.format(r.joue)} à ${fHeure.format(r.joue)}` : '') + ' — voir la feuille de match');
    a.title = 'Voir les stats du match';
    a.append(f);
    return a;
  }

  async function construireResultats(params){
    if(resNettoyer) resNettoyer();
    const gen = resGen;
    const etat = { equipe: codeValide(params.get('equipe')), montres: PAR_PAGE };
    let [res, decl] = await Promise.all([chargerRes(), chargerDecl()]);
    // Feuille quittée pendant le chargement : pas de minuterie.
    if(gen !== resGen) return el('div');
    let liste = trier(res), deux = declMatch(decl);
    const signature = () => liste.map(r => r.match + ':' + r.butsV + '-' + r.butsD + r.fin + (r.joue ? +r.joue : '')).join(',') + '|' + [...deux].join(',');
    let sig = signature();

    const racine = el('div', 'bbsa-res');
    const bande = el('div', 'bbsa-res-bande');
    const lab = el('label', 'bbsa-res-lab');
    const sel = el('select', 'bbsa-res-equipe'); sel.dataset.cle = 'equipe';
    sel.append(new Option('Toutes les équipes', ''), ...[...B.EQUIPES.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(t => new Option(t.name, t.code)));
    sel.value = etat.equipe;
    lab.append(el('span', null, 'Équipe :'), sel);
    const compte = el('span', 'bbsa-res-compte'); compte.setAttribute('aria-live', 'polite');
    const majTxt = el('span', 'bbsa-res-maj', 'Mis à jour à ' + fHeure.format(new Date()));
    const soum = el('a', 'bbsa-res-soumettre', '📷 Soumettre un résultat');
    soum.href = URL_RESULTAT; soum.target = '_blank'; soum.rel = 'noopener';
    bande.append(el('i', 'bb-punaise haut'), lab, compte, majTxt, soum);
    const corps = el('div', 'bbsa-res-corps');
    let pied = el('div');
    racine.append(bande, corps, pied);

    // Période de chaque match : lue dans le calendrier (s'il est déjà chargé ; sinon redessin à son arrivée).
    const periodeDe = r => horaire ? horaire.periodeDe.get(String(r.match)) : undefined;
    const mur = (l, avecJour) => {
      const m = el('div', 'bb-mur fiches bbsa-mur');
      // Fiche cartonnée à hauteur libre (le contenu varie : stats présentes ou non).
      l.forEach((r, i) => m.append(B.epinglee('fiche', 150, 100, ficheRes(r, deux, avecJour, periodeDe(r)), i, true)));
      return m;
    };
    function rendre(focusDe){
      const choisis = liste.filter(r => !etat.equipe || r.visiteur === etat.equipe || r.domicile === etat.equipe);
      const visibles = choisis.slice(0, etat.montres);
      compte.textContent = `${choisis.length} match${s(choisis.length)} joué${s(choisis.length)}`;
      const blocs = [];
      if(!choisis.length){
        const v = el('div', 'bbsa-res-vide');
        v.append(el('i', 'bb-punaise haut'), el('p', null, etat.equipe ? `Aucun match joué par ${nomEq(etat.equipe)} pour l’instant.` : 'Aucun résultat pour l’instant.'));
        blocs.push(v);
      }else if(etat.equipe){
        // Équipe choisie (souvent un match par jour) : un seul mur, la date est sur la fiche.
        blocs.push(mur(visibles, true));
      }else{
        const jours = new Map();
        visibles.forEach(r => {
          const cle = r.joue ? iso(r.joue) : String(r.date).slice(0, 10);
          if(!jours.has(cle)) jours.set(cle, []);
          jours.get(cle).push(r);
        });
        jours.forEach((l, cle) => {
          const sec = el('section', 'bbsa-res-jour');
          const [titre, sous] = titreJour(cle);
          const hh = el('h2', 'bbsa-res-jour-titre', titre);
          hh.append(el('span', null, [sous, `${l.length} match${s(l.length)}`].filter(Boolean).join(' · ')));
          sec.append(hh, mur(l, false));
          blocs.push(sec);
        });
      }
      if(choisis.length > etat.montres){
        blocs.push(bouton('bbsa-plus', `Voir les ${Math.min(PAR_PAGE, choisis.length - etat.montres)} résultats précédents`, 'plus', () => {
          const k = etat.montres; etat.montres += PAR_PAGE; rendre(k);
        }));
      }
      garderFocus(racine, () => corps.replaceChildren(...blocs));
      if(focusDe != null){ const f = corps.querySelectorAll('.bbsa-fiche')[focusDe]; if(f) f.focus(); }
      const p = B.postits([['Calendrier →', lien('calendrier', { equipe: etat.equipe })], ['Classement →', lien('classement')]]);
      pied.replaceWith(p); pied = p;
    }
    sel.addEventListener('change', () => {
      etat.equipe = sel.value; etat.montres = PAR_PAGE;
      B.majParams({ equipe: etat.equipe });
      rendre();
    });
    rendre();
    // Calendrier pas encore chargé (première visite) : les numéros de période arrivent ensuite.
    if(!horaire) chargerHoraire().then(() => { if(gen === resGen && racine.isConnected) rendre(); }).catch(() => {});

    // Nouveaux résultats : rafraîchis chaque minute (sauf onglet caché).
    const tic = async () => {
      if(!racine.isConnected){ nettoyer(); return; }
      if(document.hidden) return;
      const [r2, d2] = await Promise.all([chargerRes(true), G.chargerDeclarations().catch(() => null)]);
      if(!racine.isConnected) return;
      liste = trier(r2);
      if(d2){ decl = d2; pDecl = Promise.resolve(d2); deux = declMatch(d2); }
      majTxt.textContent = 'Mis à jour à ' + fHeure.format(new Date());
      const n = signature();
      if(n !== sig){ sig = n; rendre(); }
    };
    const minuterie = setInterval(tic, 60000);
    function nettoyer(){ clearInterval(minuterie); if(resNettoyer === nettoyer) resNettoyer = null; }
    resNettoyer = nettoyer;
    return racine;
  }

  B.section('resultats', {
    titre: 'Résultats',
    construire: construireResultats,
    quitter(){ resGen++; if(resNettoyer) resNettoyer(); },
  });

  /* =========================================================================
     CLASSEMENT : feuille tapée à la machine. Vues Division / Conférence / Ligue
     (?vue=… pour un lien partagé, sinon la dernière utilisée : localStorage).
     ========================================================================= */
  const VUES_CL = [['division', 'Division'], ['conference', 'Conférence'], ['ligue', 'Ligue']];
  // Mêmes colonnes que le classement de la LNH (sans les fiches à domicile et à l'étranger).
  const fiche3 = l => l.join('-');
  const pctCl = v => v == null ? '–' : v.toFixed(3).replace(/^0/, '');
  const COLS_CL = [['#', 'rang', 'Rang'], ['Équipe', 'eq', ''], ['PJ', '', 'Parties jouées', e => e.pj], ['V', '', 'Victoires', e => e.v], ['D', '', 'Défaites', e => e.d],
    ['DP', '', 'Défaites en prolongation ou en tirs de barrage', e => e.dp], ['PTS', 'pts', 'Points', e => e.pts],
    ['P%', '', 'Pourcentage des points possibles', e => pctCl(e.pct)], ['VR', '', 'Victoires en temps réglementaire', e => e.vr],
    ['VRP', '', 'Victoires en temps réglementaire ou en prolongation (sans les tirs de barrage)', e => e.vrp],
    ['BP', '', 'Buts pour', e => e.bp], ['BC', '', 'Buts contre', e => e.bc],
    ['DIFF', 'diff', 'Différentiel', e => (e.diff > 0 ? '+' : '') + e.diff], ['TB', '', 'Tirs de barrage (victoires-défaites)', e => fiche3([e.tbv, e.tbd])],
    ['10 D', '', '10 derniers matchs (V-D-DP)', e => fiche3(e.dix)], ['SÉR', '', 'Série en cours', e => e.serie || '–']];
  function tableCl(titre, niveau, lignes){
    const sec = el('section', 'bbsa-cl-carte');
    if(titre) sec.append(el(niveau, 'bbsa-cl-titre', titre));
    const t = el('table', 'bbsa-cl-table');
    t.setAttribute('aria-label', 'Classement · ' + (titre || 'toute la ligue'));
    const thead = el('thead'), tr = el('tr');
    COLS_CL.forEach(([txt, cls, aide]) => {
      const th = el('th', cls ? 'bbsa-cl-' + cls : null, txt);
      th.scope = 'col';
      if(aide) th.title = aide;
      tr.append(th);
    });
    thead.append(tr);
    const tbody = el('tbody');
    lignes.forEach((e, i) => {
      const l = el('tr', i === 0 && e.pts > 0 ? 'tete' : '');
      const a = aEquipe(e.code, logo(e.code), el('span', 'bbsa-long', nomEq(e.code)), el('span', 'bbsa-court', e.code));
      a.title = nomEq(e.code);
      const td = el('td', 'bbsa-cl-eq'); td.append(a);
      l.append(el('td', 'bbsa-cl-rang', String(i + 1)), td);
      COLS_CL.slice(2).forEach(([, cls, , valeur]) => l.append(el('td',
        cls ? 'bbsa-cl-' + cls + (cls === 'diff' ? (e.diff > 0 ? ' pos' : e.diff < 0 ? ' neg' : '') : '') : null, String(valeur(e)))));
      tbody.append(l);
    });
    t.append(thead, tbody);
    const defile = el('div', 'bbsa-cl-defile');
    defile.append(t);
    sec.append(defile);
    return sec;
  }

  async function construireClassement(params){
    const p = params.get('vue');
    // L'ancienne vue Stats est devenue la feuille des stats d'équipe.
    if(p === 'stats'){
      setTimeout(() => location.replace(lien('stats-equipes', { vue: 'stats' })), 0);
      const g = B.grand('cz'); g.append(el('p', 'kz-vide', 'Les stats d’équipe ont leur propre feuille…'));
      return g;
    }
    const valide = v => VUES_CL.some(x => x[0] === v);
    let vue = valide(p) ? p : (() => { try{ const v = localStorage.getItem('lnhqClassementVue'); return valide(v) ? v : 'division'; }catch(e){ return 'division'; } })();
    const res = await chargerRes();
    const nb = Object.keys(res).length;
    const g = B.grand('cz bbsa-cl');
    g.append(el('h2', 'cz-titre', 'CLASSEMENT'),
      el('p', 'cz-sous', `Saison ${B.saison()} · ` + (nb ? `${nb} match${s(nb)} joué${s(nb)}` : 'aucun match joué pour l’instant')));
    const vues = el('div', 'bbsa-cl-vues');
    vues.setAttribute('role', 'group'); vues.setAttribute('aria-label', 'Vue du classement');
    VUES_CL.forEach(([k, l]) => vues.append(bouton('', l, 'vue-' + k, () => {
      vue = k;
      try{ localStorage.setItem('lnhqClassementVue', vue); }catch(e){}
      B.majParams({ vue });
      afficher();
    })));
    const grille = el('div', 'bbsa-cl-grille');
    const note = el('p', 'bbsa-cl-note', 'PJ parties jouées · V victoires · D défaites · DP défaites en prolongation ou en tirs de barrage · '
      + 'PTS points · P% pourcentage des points · VR victoires en réglementaire · VRP victoires en réglementaire ou en prolongation · '
      + 'BP buts pour · BC buts contre · TB tirs de barrage · 10 D dix derniers matchs · SÉR série en cours. Victoire = 2 points, DP = 1 point. '
      + 'Égalité (règles de la LNH) : moins de matchs joués, VR, VRP, victoires, points dans les matchs entre les équipes à égalité, différentiel, puis buts pour. '
      + 'Les résultats viennent des photos de fin de match soumises par les DGs.');
    g.append(vues, grille, note, B.postits([['Stats d’équipe →', lien('stats-equipes')], ['Résultats →', lien('resultats')], ['Calendrier →', lien('calendrier')]]));

    const classer = codes => R.classement(res, codes);
    function afficher(){
      garderFocus(g, () => {
        vues.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cle === 'vue-' + vue)));
        if(vue === 'ligue'){ grille.replaceChildren(tableCl('', 'h3', classer(B.CODES))); return; }
        // Un tableau par ligne (toutes les stats) : l'Est, puis l'Ouest.
        grille.replaceChildren(...R.CONFERENCES.map(conf => {
          const col = el('div', 'bbsa-cl-col');
          if(vue === 'conference') col.append(tableCl(conf.nom, 'h3', classer(conf.divisions.flatMap(d => d.equipes))));
          else col.append(el('h3', 'bbsa-cl-conf', conf.nom), ...conf.divisions.map(d => tableCl(d.nom, 'h4', classer(d.equipes))));
          return col;
        }));
      });
    }
    afficher();
    return g;
  }

  B.section('classement', { titre: 'Classement', construire: construireClassement });
})();
