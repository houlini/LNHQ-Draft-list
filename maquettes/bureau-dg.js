/* =========================================================================
   BUREAU DES DG (maquettes/bureau-dg.html) — script de la page
   Sorti de la page le 2026-12-05 pour profiter du cache du navigateur.
   Chargé à la fin du <body> (après le HTML) : même ordre d'exécution qu'avant.
   ========================================================================= */
(function(){
  const $ = id => document.getElementById(id);
  const R = window.LNHQ_RESULTATS, G = window.LNHQ_GARDIENS;
  const EQUIPES = new Map((window.LNHQ_TEAMS || []).map(t => [t.code, t]));
  const nom = c => (EQUIPES.get(c) || {}).name || c;
  const logoSrc = c => 'Logos/' + c + '.png';
  const COULEURS = {
    ANA: ['#F47A38', '#0D0D0D'], BOS: ['#FFB81C', '#000000'], BUF: ['#FCB514', '#002654'], CGY: ['#C8102E', '#4B0009'],
    CAR: ['#CC0000', '#000000'], CHI: ['#CF0A2C', '#000000'], COL: ['#6F263D', '#041E42'], CBJ: ['#CE1126', '#002654'],
    DAL: ['#006847', '#111111'], DET: ['#CE1126', '#000000'], EDM: ['#FF4C00', '#041E42'], FLA: ['#C8102E', '#041E42'],
    LAK: ['#8C9396', '#000000'], MIN: ['#A6192E', '#154734'], MTL: ['#AF1E2D', '#192168'], NSH: ['#FFB81C', '#041E42'],
    NJD: ['#CE1126', '#000000'], NYI: ['#F47D30', '#00539B'], NYR: ['#CE1126', '#001E60'], OTT: ['#C52032', '#000000'],
    PHI: ['#F74902', '#000000'], PIT: ['#FCB514', '#000000'], SJS: ['#006D75', '#000000'], SEA: ['#99D9D9', '#001628'],
    STL: ['#FCB514', '#002F87'], TBL: ['#0057B8', '#000000'], TOR: ['#003E7E', '#000000'], UTA: ['#69B3E7', '#000000'],
    VAN: ['#00843D', '#041C2C'], VGK: ['#B4975A', '#101820'], WSH: ['#C8102E', '#041E42'], WPG: ['#004C97', '#041E42'],
  };
  const canaux = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const texteSur = hex => { const [r, g, b] = canaux(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#12181F' : '#FFFFFF'; };
  const melange = (hex, t, vers) => '#' + canaux(hex).map(v => Math.round(v + ((vers === 'blanc' ? 255 : 0) - v) * t).toString(16).padStart(2, '0')).join('');

  function el(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function logo(c, cls){ const i = el('img', cls); i.src = logoSrc(c); i.alt = ''; i.onerror = () => { i.style.visibility = 'hidden'; }; return i; }
  function masque(cls){ const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('class', cls); s.setAttribute('viewBox', '0 0 64 64'); const u = document.createElementNS(ns, 'use'); u.setAttribute('href', '#masque'); s.append(u); return s; }
  function toast(t){ const e = $('toast'); e.textContent = t; e.classList.add('is-visible'); clearTimeout(toast.m); toast.m = setTimeout(() => e.classList.remove('is-visible'), 3600); }

  /* ---------- Dates ---------- */
  const parse = s => { const [a, m, j] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const lundi = s => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
  const AUJ = iso(new Date());
  // La ligue : son bouclier et la saison en cours (elle commence en septembre : 2026-2027 de sept. 2026 à août 2027).
  const LOGO_LIGUE = 'logo-lnhq.png';
  const saisonLigue = () => { const [a, m] = AUJ.split('-').map(Number), d = m >= 9 ? a : a - 1; return d + '-' + (d + 1); };
  const fJour = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'short' });
  const fCourt = new Intl.DateTimeFormat('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' });
  const fMois = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' });
  const ecartJours = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  function heureTexte(h){ const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(h || ''); if(!m) return h || ''; let H = Number(m[1]) % 12; if(/pm/i.test(m[3] || '')) H += 12; else if(!m[3]) H = Number(m[1]); return H + ' h ' + m[2]; }

  /* ---------- État ---------- */
  let matchs = [], resultats = {}, decl = {}, periodes = [], classement = [];
  let equipe = (new URLSearchParams(location.search).get('equipe') || '').toUpperCase();
  try{ if(!EQUIPES.has(equipe)) equipe = localStorage.getItem('ce_equipe') || ''; }catch(e){}
  let vue = 'equipe', semaines = [], semaine = '';
  let theme = 'planchette';
  try{ theme = localStorage.getItem('ce_theme') || 'planchette'; }catch(e){}
  let mode = 'dg';       // toujours 'dg' : le bureau exige la connexion (plus de mode public)
  let onglet = 'apercu';
  // Équipe du DG connecté (/api/moi). Tout DG peut ouvrir le bureau des autres équipes, mais les notifications,
  // les outils et le chandail ne sont « à lui » que dans le bureau de SA équipe. En test local, l'équipe choisie compte.
  let monEquipe = '';
  let mesRemplacements = [];
  const ESSAI_LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const estDG = () => mode === 'dg' && !!equipe && (equipe === monEquipe || (ESSAI_LOCAL && !monEquipe && !mesRemplacements.length));
  const estRemplacant = () => mode === 'dg' && !!equipe && mesRemplacements.includes(equipe) && equipe !== monEquipe;
  const peutJouer = () => estDG() || estRemplacant();
  const avecEquipe = p => !estRemplacant() ? p : p + (p.includes('?') ? '&' : '?') + 'equipe=' + encodeURIComponent(equipe);
  // Écrans du bureau : les sections de la ligue (mêmes que le babillard), habillées en écrans. Jamais l'ancien site.
  const ECRAN = (id, p) => { const q = p ? new URLSearchParams(Object.entries(p).filter(([, v]) => v != null && v !== '')).toString() : ''; return 'maquettes/ecran.html#' + id + (q ? '?' + q : ''); };
  // Objets en papier (calendrier mural, cahier, cartable) : la feuille du babillard, posée sur le bureau.
  const PAPIER = (id, p) => ECRAN(id, p).replace('ecran.html#', 'ecran.html?style=papier#');
  // Téléphone (l'app des DG) : toutes les pages de la ligue dans le thème « app » commun (celui du Dépistage, en plus gros).
  const APP = (id, p) => ECRAN(id, p).replace('ecran.html#', 'ecran.html?style=app#');

  async function charger(){
    const url = 'https://docs.google.com/spreadsheets/d/1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38/gviz/tq?tqx=out:json&gid=1528349633&headers=0&t=' + Date.now();
    const [texte, res, d] = await Promise.all([fetch(url).then(r => r.text()), R.chargerResultats(), G.chargerDeclarations(), chargerChandails()]);
    const table = JSON.parse(texte.match(/setResponse\(([\s\S]*)\);\s*$/)[1]).table;
    const lignes = table.rows.map(r => (r.c || []).map(c => c ? (c.f != null ? c.f : (c.v != null ? String(c.v) : '')) : ''));
    resultats = res; decl = d;
    const mg = G.lireCalendrier(lignes);
    periodes = G.periodes(mg);
    matchs = mg.map(m => {
      const r = res[m.num];
      const ligne = lignes.find(l => String(l[0]).trim() === m.num) || [];
      const sv = r ? r.butsV : Number(ligne[5]), sd = r ? r.butsD : Number(ligne[6]);
      const joue = r ? true : (String(ligne[5]).trim() !== '' && String(ligne[6]).trim() !== '' && !isNaN(sv) && !isNaN(sd));
      return { num: m.num, date: m.date, heure: m.heure, v: m.codeVisiteur, d: m.codeDomicile, periode: m.periode, semaine: lundi(m.date),
        joue, bv: joue ? sv : null, bd: joue ? sd : null, fin: r ? r.fin : '' };
    }).filter(m => m.v && m.d);
    classement = R.classement(res, [...EQUIPES.keys()]);
    semaines = [...new Set(matchs.map(m => m.semaine))].sort();
  }

  /* ---------- Équipe ---------- */
  function appliquerCouleurs(){
    const [p, f] = COULEURS[equipe] || ['#E8590C', '#2D333B'];
    const r = document.documentElement.style;
    const sombre = matchMedia('(prefers-color-scheme: dark)').matches;
    r.setProperty('--accent', p); r.setProperty('--accent-ink', texteSur(p));
    r.setProperty('--accent-soft', sombre ? melange(p, 0.75, 'noir') : melange(p, 0.85, 'blanc'));
    r.setProperty('--nav-dark', f); r.setProperty('--nav-ink', texteSur(f));
    r.setProperty('--ce-couleur', p); r.setProperty('--ce-sombre', f);
    $('equipeLogo').src = logoSrc(equipe); $('equipeLogo').hidden = !equipe;
    $('equipeNom').textContent = equipe ? nom(equipe) + (estRemplacant() ? ' · rempl.' : '') : 'Choisir mon équipe';
    majBarreEquipes();
  }
  function majBarreEquipes(){
    const bande = document.querySelector('.ce-bande');
    if(!bande) return;
    let zone = $('mesEquipesBarre');
    const codes = [monEquipe, ...mesRemplacements].filter(Boolean);
    if(codes.length <= 1){ if(zone) zone.remove(); bande.classList.remove('has-rempl'); return; }
    bande.classList.add('has-rempl');
    if(!zone){ zone = el('div', 'ce-rempl-barre'); zone.id = 'mesEquipesBarre'; bande.append(zone); }
    zone.replaceChildren(...codes.map(c => {
      const b = el('button', 'ce-rempl-btn' + (c === equipe ? ' is-actif' : '')); b.type = 'button';
      b.append(logo(c), el('span', null, nom(c) + (c !== monEquipe ? ' · rempl.' : '')));
      b.addEventListener('click', () => choisirEquipe(c));
      return b;
    }));
  }
  function choisirEquipe(c){
    equipe = c;
    try{ localStorage.setItem('ce_equipe', c); }catch(e){}
    $('modal').close();
    // Choisir une équipe ouvre son centre (et non la vue « Toute la ligue »).
    vue = 'equipe';
    alignement = null;
    document.querySelectorAll('[data-vue]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.vue === 'equipe')));
    appliquerCouleurs();
    semaine = semaineCourante();
    rendreTout();
  }
  function ouvrirModal(){
    const g = $('grilleEquipes');
    g.replaceChildren(...[...EQUIPES.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((t, i) => {
      const b = el('button'); b.type = 'button'; b.style.setProperty('--i', i);
      b.append(logo(t.code), el('span', null, t.name));
      b.addEventListener('click', () => choisirEquipe(t.code));
      return b;
    }));
    $('modal').showModal();
  }

  /* ---------- Calculs ---------- */
  const mesMatchs = () => matchs.filter(m => m.v === equipe || m.d === equipe);
  const resultatPour = m => { const pour = m.v === equipe ? m.bv : m.bd, contre = m.v === equipe ? m.bd : m.bv; return pour > contre ? 'v' : m.fin ? 'p' : 'd'; };
  function semaineCourante(){
    const l = lundi(AUJ);
    const liste = vue === 'equipe' && equipe ? [...new Set(mesMatchs().map(m => m.semaine))].sort() : semaines;
    return liste.find(s => s >= l) || liste[liste.length - 1] || l;
  }
  function declaration(code, periode){
    return decl[code + '|' + periode] || null;
  }

  /* =========================================================================
     Rendu
     ========================================================================= */
  function rendreTout(){
    $('chargement').hidden = true;
    const avecEquipe = vue === 'equipe' && equipe;
    $('hero').hidden = !avecEquipe;
    $('onglets').hidden = !avecEquipe;
    if(!avecEquipe) onglet = 'apercu';
    document.querySelectorAll('[data-onglet]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.onglet === onglet));
      // Barre défilante sur téléphone : l'onglet actif reste visible.
      if(b.dataset.onglet === onglet){ const barre = $('onglets'); barre.scrollTo({ left: b.offsetLeft - (barre.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
    });
    $('grille').hidden = onglet !== 'apercu';
    ['alignement', 'affrontements', 'transactions', 'agents'].forEach(o => { $('p-' + o).hidden = onglet !== o; });
    $('droite').hidden = !avecEquipe;
    $('gauche').hidden = !avecEquipe;
    $('grille').classList.toggle('is-ligue', !avecEquipe);
    // Plus de gros « prochain match » : la semaine (et les matchs en retard) est au centre.
    $('hero').hidden = true;
    if(onglet === 'apercu'){
      if(avecEquipe) rendreDroite();
      rendreSemaine(null);
    }else{
      ({ alignement: rendreAlignement, affrontements: rendreAffrontements, transactions: rendreTransactions, agents: rendreAgents })[onglet]();
    }
  }

  /* =========================================================================
     Données supplémentaires (lecture seule) : chargées une fois, au besoin.
     ========================================================================= */
  const memo = {};
  const unefois = (cle, fn) => memo[cle] || (memo[cle] = fn().catch(e => { delete memo[cle]; throw e; }));
  async function gvizTable(params){
    const res = await fetch('https://docs.google.com/spreadsheets/d/1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38/gviz/tq?tqx=out:json&headers=1&' + params + '&t=' + Date.now());
    return JSON.parse((await res.text()).match(/setResponse\(([\s\S]*)\);\s*$/)[1]).table;
  }
  const cellules = t => t.rows.map(r => (r.c || []).map(c => c ? (c.f != null ? String(c.f) : c.v != null ? String(c.v) : '') : ''));
  const dateGviz = v => { const m = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+))?/.exec(v || ''); return m ? new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
  const millions = n => (n / 1e6).toLocaleString('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' M$';
  const prenomNom = b => { const v = b.indexOf(','); return v > 0 ? b.slice(v + 1).trim() + ' ' + b.slice(0, v).trim() : b; };
  // Tous les joueurs sous contrat d'une équipe (pour le marché et les offres fictives).
  const tousLesJoueurs = () => unefois('joueurs', async () => {
    const t = await gvizTable('sheet=PLAYERSDATABASE&tq=' + encodeURIComponent("select B, C, H, Z, AB, N where Z <> '' and Z <> 'UFA' and H <> 'CHOIX'"));
    return t.rows.map(r => (r.c || [])).map(c => ({ id: c[0] ? String(c[0].v) : '', ov: c[1] ? Number(c[1].v) || 0 : 0, po: c[2] ? String(c[2].v) : '',
      equipe: c[3] ? String(c[3].v).toUpperCase() : '', espoir: c[4] ? c[4].v === true : false, salaire: c[5] ? Number(c[5].v) || 0 : 0 }))
      .filter(j => j.id && EQUIPES.has(j.equipe));
  });
  // Tirage « au hasard » mais stable (exemple identifié de la Gazette tant que le marché est vide).
  const graine = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const miniJoueur = (j, droite) => {
    const r = el('div', 'ce-mini');
    const ov = el('span', 'ce-ov', String(j.ov || '–'));
    ov.style.setProperty('--c', (COULEURS[j.equipe] || ['#555'])[0]);
    const n = el('span', 'n'); n.append(el('b', null, prenomNom(j.id)), el('small', null, [j.po, j.espoir ? 'espoir' : j.salaire ? millions(j.salaire) : ''].filter(Boolean).join(' · ')));
    r.append(ov, n);
    if(droite) r.append(droite);
    return r;
  };

  /* ---------- Annonces de la ligue + dernière nouvelle (non lue) ---------- */
  async function carteAnnonces(){
    const [ann, nouv] = await unefois('fils', () => Promise.all(['ANNONCES', 'NOUVELLES'].map(async s => {
      const t = await gvizTable('sheet=' + s);
      return t.rows.map(r => r.c || []).map(c => ({ date: dateGviz(c[0] && c[0].v), titre: c[3] ? String(c[3].v) : '', texte: c[4] ? String(c[4].v) : '',
        photos: c[5] && c[5].v ? String(c[5].v).split(',').map(s => s.trim()).filter(id => /^[A-Za-z0-9_-]{20,}$/.test(id)) : [],
        visible: c[6] ? c[6].v === true : false, id: c[9] ? String(c[9].v) : '', equipe: c[1] ? String(c[1].v) : '', type: c[2] ? String(c[2].v) : '' }))
        .filter(x => x.visible && x.titre).sort((a, b) => (b.date || 0) - (a.date || 0));
    })));
    // Babillard de liège du vestiaire : feuilles punaisées (annonces) et un post-it (nouvelle non lue).
    const c = el('section', 'ce-babillard');
    c.append(el('h3', 'ce-babillard-titre', 'Babillard de la ligue'));
    const extrait = t => t.split('\n').filter(l => !/^\s*\|/.test(l)).join(' ').replace(/!\[[^\]]*\]\([^)]*\)|[#*_>`~\\]|<[^>]+>|\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 150);
    const punaises = ['#E03131', '#1C7ED6', '#2F9E44', '#E0A800'];
    const papier = (x, cls, i, etiquette) => {
      const l = el('a', 'ce-papier ' + cls); l.href = (cls.includes('nouvelle') ? '?fil=nouvelles' : '?fil=annonces') + '#n-' + x.id; l.target = '_blank';
      l.style.setProperty('--r', [-2.2, 1.6, -0.8, 2.4][i % 4] + 'deg');
      l.style.setProperty('--punaise', punaises[i % 4]);
      if(etiquette) l.append(etiquette);
      l.append(el('b', null, x.titre), el('small', null, [x.equipe, x.date ? fCourt.format(x.date) : ''].filter(Boolean).join(' · ')), el('p', null, extrait(x.texte)));
      return l;
    };
    const derniere = nouv[0];
    if(derniere){
      let lu = ''; try{ lu = localStorage.getItem('ce_nouvelle_lue') || ''; }catch(e){}
      const nonLu = lu !== derniere.id;
      const etiquette = el('span', 'ce-papier-tag', nonLu ? 'Nouveau · non lu' : 'Dernière nouvelle');
      const p = papier(derniere, 'is-nouvelle' + (nonLu ? ' is-nonlu' : ''), 1, etiquette);
      p.addEventListener('click', () => { try{ localStorage.setItem('ce_nouvelle_lue', derniere.id); }catch(e){} setTimeout(rendreDroite, 300); });
      c.append(p);
    }
    ann.slice(0, 2).forEach((a, i) => c.append(papier(a, 'is-annonce', i === 0 ? 0 : 2, i === 0 ? el('span', 'ce-papier-tag is-officiel', 'Annonce officielle') : null)));
    return c;
  }

  /* ---------- Alignement (Daily Faceoff) : lecture ; DG : échanger deux cartes ---------- */
  let alignement = null;   // { code, compo, choisie }
  async function rendreAlignement(){
    const p = $('p-alignement');
    const A = window.LNHQ_ALIGNEMENT;
    if(!alignement || alignement.code !== equipe){
      p.replaceChildren(el('p', 'ce-chargement', 'On place les joueurs sur la glace…'));
      const [joueurs, sauvegarde] = await Promise.all([A.chargerJoueurs(equipe), A.chargerSauvegarde(equipe)]);
      alignement = { code: equipe, compo: A.composer(joueurs, sauvegarde), choisie: '', modifie: sauvegarde ? sauvegarde.modifie : '' };
    }
    const titre = el('h2', 'ce-titre-sec', 'Alignement · ' + nom(equipe));
    titre.append(el('small', null, estDG() ? 'Touche un joueur puis un autre pour les échanger.' : (alignement.modifie ? 'Enregistré par le DG' : 'Alignement automatique (par position et overall)')));
    if(estDG()) titre.append(el('span', 'ce-dg-seul', '🔑 Mode DG'));
    const zone = el('div', 'al-zone' + (estDG() ? ' al-modifiable' : ''));
    zone.style.padding = '0';
    const [p1, f1] = COULEURS[equipe] || ['#E8590C', '#1b1f24'];
    zone.style.setProperty('--al-couleur', p1); zone.style.setProperty('--al-sombre', melange(f1, 0.35, 'noir'));
    const contenu = el('div');
    zone.append(contenu);
    const dessiner = () => A.rendre(contenu, alignement.compo, estDG() ? { surCarte: (cle, carte) => {
      carte.tabIndex = 0; carte.setAttribute('role', 'button');
      carte.classList.toggle('is-choisie', cle === alignement.choisie);
      carte.addEventListener('click', () => toucher(cle));
    } } : {});
    const joueurDe = cle => cle.startsWith('R:') ? alignement.compo.reservistes.find(j => 'R:' + j.id === cle) : alignement.compo.places[cle];
    function toucher(cle){
      const a = alignement.choisie;
      if(!a){ if(joueurDe(cle)) alignement.choisie = cle; dessiner(); return; }
      if(a === cle){ alignement.choisie = ''; dessiner(); return; }
      const ra = a.startsWith('R:'), rb = cle.startsWith('R:');
      const c = alignement.compo;
      if(ra && rb){ alignement.choisie = cle; dessiner(); return; }
      if(!ra && !rb){ [c.places[a], c.places[cle]] = [c.places[cle], c.places[a]]; }
      else{
        const place = ra ? cle : a, res = ra ? a : cle;
        const entrant = joueurDe(res), sortant = c.places[place];
        c.reservistes = c.reservistes.filter(j => j !== entrant);
        if(sortant) c.reservistes.push(sortant);
        c.places[place] = entrant;
        A.trierReservistes(c.reservistes);
      }
      alignement.choisie = '';
      dessiner();
      // Aperçu seulement : l'alignement s'enregistre dans l'outil Alignement de l'Espace DG.
      toast('Échange affiché ici seulement : enregistre-le dans l’outil Alignement.');
    }
    dessiner();
    p.replaceChildren(titre, zone);
  }

  /* ---------- Face-à-face : les 3 prochains adversaires ---------- */
  function rendreAffrontements(){
    const p = $('p-affrontements');
    const prochains = mesMatchs().filter(m => !m.joue).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num)).slice(0, 3);
    const titre = el('h2', 'ce-titre-sec', 'Face-à-face'); titre.append(el('small', null, 'Les prochains adversaires, la série et la comparaison de la saison'));
    const grille = el('div', 'ce-cartes2');
    const stats = R.statsEquipes(resultats, [...EQUIPES.keys()]);
    const st = c => stats.find(s => s.code === c) || {};
    const fiche = c => { const t = classement.find(x => x.code === c); return t ? `${t.v}-${t.d}-${t.dp} · ${t.pts} pts` : ''; };
    prochains.forEach((m, i) => {
      const adv = m.v === equipe ? m.d : m.v;
      const c = el('article', 'ce-duel');
      c.style.setProperty('--adv', (COULEURS[adv] || ['#555'])[0]);
      c.style.animation = `aimant-pose .5s ${i * 0.12}s cubic-bezier(.2,.9,.3,1.25) both`;
      const tete = el('div', 'ce-duel-tete');
      const cote = code => { const d = el('div', 'c'); d.append(logo(code), el('b', null, nom(code)), el('small', null, fiche(code))); return d; };
      const mil = el('div', 'm', m.v === equipe ? '@' : 'vs'); mil.append(el('span', null, fCourt.format(parse(m.date))), el('span', null, heureTexte(m.heure)));
      tete.append(cote(equipe), mil, cote(adv));
      const corps = el('div', 'ce-duel-corps');
      const entre = matchs.filter(x => x.joue && ((x.v === equipe && x.d === adv) || (x.d === equipe && x.v === adv)));
      const serie = el('div', 'ce-serie-liste');
      if(!entre.length) serie.append(el('span', null, 'Premier duel de la saison'));
      entre.forEach(x => { const r = resultatPour(x); const s = el('span'); s.append(el('span', 'ce-badge ' + r, r === 'v' ? 'V' : r === 'p' ? 'DP' : 'D'), document.createTextNode(` ${x.v === equipe ? x.bv : x.bd}-${x.v === equipe ? x.bd : x.bv} · ${fMois.format(parse(x.date))}`)); serie.append(s); });
      corps.append(serie);
      const a = st(equipe), b = st(adv);
      const ligne = (lib, va, vb, fmt, plusHautMieux = true) => {
        if(va == null || vb == null) return;
        const max = Math.max(va, vb) || 1;
        const r = el('div', 'ce-comp');
        const mieuxA = plusHautMieux ? va > vb : va < vb, mieuxB = plusHautMieux ? vb > va : vb < va;
        const g = el('div', 'bar g'), s1 = el('span'); s1.style.width = (100 * va / max) + '%'; g.append(s1);
        const d = el('div', 'bar d'), s2 = el('span'); s2.style.width = (100 * vb / max) + '%'; d.append(s2);
        r.append(el('b', mieuxA ? 'is-mieux' : '', fmt(va)), g, el('span', 'l', lib), d, el('b', mieuxB ? 'is-mieux' : '', fmt(vb)));
        corps.append(r);
      };
      const un = v => v.toFixed(1), pct = v => Math.round(v) + '%';
      ligne('Buts pour', a.bpMoy, b.bpMoy, un);
      ligne('Buts contre', a.bcMoy, b.bcMoy, un, false);
      ligne('Tirs', a.tirsMoy, b.tirsMoy, un);
      ligne('Avantage num.', a.anPct, b.anPct, pct);
      ligne('Désavantage', a.dnPct, b.dnPct, pct);
      ligne('Mises au jeu', a.mjPct, b.mjPct, pct);
      c.append(tete, corps);
      grille.append(c);
    });
    if(!prochains.length) grille.append(el('p', 'ce-vide', 'Plus de match à venir.'));
    p.replaceChildren(titre, grille);
  }

  /* ---------- Transactions : offres (DG), marché, historique ---------- */
  async function rendreTransactions(){
    const p = $('p-transactions');
    p.replaceChildren(el('p', 'ce-chargement', 'On consulte le marché…'));
    const [joueurs, fil] = await Promise.all([tousLesJoueurs(), unefois('filTx', () => gvizTable('sheet=TRANSACTIONS').catch(() => ({ rows: [] })))]);
    const blocs = [];
    // Offres (DG seulement, privées) : elles vivent dans l'outil Transactions de l'Espace DG.
    if(estDG()){
      const t = el('h2', 'ce-titre-sec', 'Offres'); t.append(el('span', 'ce-dg-seul', '🔑 Privé'));
      const c = el('section', 'ce-carte');
      c.append(el('p', null, 'Tes offres reçues et envoyées, et les nouvelles propositions, sont dans l’outil Transactions.'));
      const act = el('div', 'ce-actions');
      [['Offres reçues', 'is-principal', 'transactions.html?vue=recues'], ['Offres envoyées', '', 'transactions.html?vue=envoyees'], ['Nouvelle offre', '', 'transactions.html?vue=nouvelle']].forEach(([texte, cls, chemin]) => {
        const b = el('button', 'ce-bouton ' + cls, texte); b.type = 'button'; b.addEventListener('click', () => outilDG(b, 'Transactions', chemin)); act.append(b);
      });
      c.append(act);
      blocs.push(t, c);
    }
    // Le marché des échanges (vraies données : onglet MARCHE, rempli par chaque DG dans « Mon marché »).
    const M = window.LNHQ_MARCHE;
    const marche = await unefois('marcheBureau', () => M.chargerMarche().catch(() => new Map()));
    const parId = new Map(joueurs.map(j => [j.id, j]));
    const dispo = code => ((marche.get(code) || {}).disponibles || []).map(d => Object.assign({ note: d.n || '' }, parId.get(d.j))).filter(j => j.id && j.equipe === code);
    const t2 = el('h2', 'ce-titre-sec', 'Sur le marché · ' + nom(equipe));
    const carteMarche = el('section', 'ce-carte');
    const miens = dispo(equipe);
    if(!miens.length) carteMarche.append(el('p', 'ce-vide', 'Aucun joueur sur le marché.'));
    miens.forEach(j => carteMarche.append(miniJoueur(j, el('span', 'x', j.note))));
    if(estDG()){
      const maj = el('button', 'ce-bouton is-principal', 'Mettre à jour mon marché'); maj.type = 'button';
      maj.addEventListener('click', () => outilDG(maj, 'Mon marché', 'marche.html'));
      carteMarche.append(maj);
    }
    blocs.push(t2, carteMarche);
    const t3 = el('h2', 'ce-titre-sec', 'Marché de la ligue'); t3.append(el('small', null, 'Joueurs disponibles dans les autres équipes'));
    const carteLigue = el('section', 'ce-carte');
    const autres = [...marche.keys()].filter(c => c !== equipe).flatMap(dispo).sort((a, b) => b.ov - a.ov);
    if(!autres.length) carteLigue.append(el('p', 'ce-vide', 'Aucun joueur sur le marché pour l’instant.'));
    autres.forEach(j => {
      const droite = el('span', 'x');
      droite.append(document.createTextNode(j.note + ' '), logo(j.equipe));
      droite.style.cssText = 'display:flex;align-items:center;gap:8px;text-align:right';
      const r = miniJoueur(j, droite);
      if(estDG()){ r.style.cursor = 'pointer'; r.title = 'Proposer un échange à ' + nom(j.equipe); r.addEventListener('click', () => outilDG(r, 'Transactions', 'transactions.html?vue=nouvelle&avec=' + j.equipe)); }
      carteLigue.append(r);
    });
    blocs.push(t3, carteLigue);
    // Historique des transactions de l'équipe (fil public TRANSACTIONS).
    const t4 = el('h2', 'ce-titre-sec', 'Transactions de ' + nom(equipe));
    const hist = el('div', 'ce-liste');
    cellules(fil).map((l, i) => ({ date: dateGviz(fil.rows[i].c[0] && fil.rows[i].c[0].v), titre: l[3], details: (() => { try{ return JSON.parse(l[10] || '[]'); }catch(e){ return []; } })() }))
      .filter(x => x.details.some(m => m.de === equipe || m.vers === equipe)).forEach(x => {
        const c = el('section', 'ce-carte');
        const h = el('h3'); h.append(el('span', null, x.titre), el('small', null, x.date ? fCourt.format(x.date) : ''));
        const recu = x.details.filter(m => m.vers === equipe), cede = x.details.filter(m => m.de === equipe);
        const bloc = (lib, l) => { const d = el('div'); d.append(el('small', null, lib)); d.firstChild.style.cssText = 'font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-muted)'; l.forEach(m => d.append(miniJoueur({ id: m.joueur, ov: m.ov, po: m.po, salaire: m.salaire, espoir: m.type === 'espoir', equipe: m.vers }))); return d; };
        c.append(h, bloc('Reçu', recu), bloc('Cédé', cede));
        hist.append(c);
      });
    if(!hist.children.length) hist.append(el('p', 'ce-vide', 'Aucune transaction pour l’instant.'));
    blocs.push(t4, hist);
    p.replaceChildren(...blocs);
  }

  /* ---------- Agents libres : jetons, enchères de l'équipe, à surveiller ---------- */
  async function rendreAgents(){
    const p = $('p-agents');
    const E = window.LNHQ_ENCHERES;
    p.replaceChildren(el('p', 'ce-chargement', 'On compte les jetons…'));
    const [d, agents, espaces] = await unefois('encheres', () => Promise.all([E.charger(), E.agentsLibres(), E.espacesPlafond().catch(() => ({}))]));
    const eq = d.equipes.find(x => x.code === equipe) || { disponibles: 0 };
    const espace = espaces[equipe] != null ? espaces[equipe] - E.salairesEngages(equipe, d.encheres, agents) : null;
    const ouvertes = d.encheres.filter(e => e.statut === 'En cours' || e.statut === 'Tirage');
    const tete = ouvertes.filter(e => e.equipe === equipe && !e.egalite.length);
    const egal = ouvertes.filter(e => e.equipe === equipe ? e.egalite.length : e.egalite.includes(equipe));
    const gagnes = d.encheres.filter(e => e.statut === 'Terminée' && e.equipe === equipe);
    const misees = new Set(d.mises.filter(m => m.equipe === equipe).map(m => m.id));
    const battues = ouvertes.filter(e => misees.has(e.id) && e.equipe !== equipe && !e.egalite.includes(equipe));
    const titre = el('h2', 'ce-titre-sec', 'Agents libres · ' + nom(equipe)); titre.append(el('small', null, 'Enchères de la saison ' + (d.saison || '')));
    const tuiles = el('div', 'ce-tuiles');
    const tuile = (lib, val, accent) => { const t = el('div', 'ce-tuile' + (accent ? ' is-accent' : '')); t.append(el('small', null, lib), el('strong', null, val)); tuiles.append(t); };
    tuile('Jetons disponibles', String(eq.disponibles), true);
    tuile('Espace sous le plafond', espace == null ? '—' : millions(espace));
    tuile('En tête', String(tete.length + egal.length));
    tuile('Gagnés', String(gagnes.length));
    const ligne = (e, etat) => {
      const r = el('div', 'ce-enchere is-' + etat);
      const a = agents.find(x => x.nom === e.joueur && x.naissance === e.naissance) || {};
      const ov = el('span', 'ce-ov', String(e.ov || a.ov || '–')); ov.style.setProperty('--c', (COULEURS[e.equipe] || ['#555'])[0]);
      const n = el('div', 'n'); n.style.minWidth = '0';
      n.append(el('b', null, prenomNom(e.joueur)), el('small', null, [e.position, a.salaire ? millions(a.salaire) : '', e.statut === 'Tirage' ? 'tirage au sort' : etat === 'gagne' ? 'remporté' : 'fin dans ' + E.tempsRestant(e.fin)].filter(Boolean).join(' · ')));
      n.querySelector('b').style.cssText = 'display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      n.querySelector('small').style.cssText = 'color:var(--ink-muted);font-size:12px';
      const m = el('div', 'mise', String(e.mise)); m.append(el('small', null, etat === 'battu' ? nom(e.equipe) + ' mène' : 'jetons'));
      r.append(ov, n, m);
      if(estDG() && (etat === 'battu' || etat === 'autre')){
        const b = el('button', 'ce-bouton is-principal', 'Surenchérir'); b.type = 'button';
        b.style.gridColumn = '1 / -1';
        b.addEventListener('click', () => outilDG(b, 'Enchères', 'encheres.html'));
        r.append(b);
      }
      return r;
    };
    const section = (lib, liste, etat, vide) => { const s = el('section', 'ce-carte'); const h = el('h3'); h.append(el('span', null, lib), el('small', null, String(liste.length))); s.append(h); const l = el('div', 'ce-liste'); liste.forEach(e => l.append(ligne(e, etat))); if(!liste.length) l.append(el('p', 'ce-vide', vide)); s.append(l); return s; };
    const grille = el('div', 'ce-cartes2');
    grille.append(
      section('En tête', tete.concat(egal), 'tete', 'Aucune enchère en tête.'),
      section('Dépassé — à surveiller', battues, 'battu', 'Personne ne t’a dépassé.'),
      section('Remportés', gagnes, 'gagne', 'Aucun agent libre remporté pour l’instant.'));
    const blocs = [titre, tuiles, grille];
    if(estDG()){
      const autres = ouvertes.filter(e => e.equipe !== equipe && !misees.has(e.id) && !e.egalite.includes(equipe)).sort((a, b) => new Date(a.fin) - new Date(b.fin)).slice(0, 6);
      const s = section('Se terminent bientôt (ligue)', autres, 'autre', 'Aucune autre enchère en cours.');
      s.querySelector('h3').append(el('span', 'ce-dg-seul', '🔑 Mode DG'));
      const lancer = el('button', 'ce-bouton is-principal', '+ Lancer une enchère'); lancer.type = 'button';
      lancer.addEventListener('click', () => outilDG(lancer, 'Enchères', 'encheres.html'));
      s.append(lancer);
      blocs.push(s);
    }
    p.replaceChildren(...blocs);
  }

  function rendreHero(){
    const h = $('hero');
    const prochain = mesMatchs().filter(m => !m.joue).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num))[0];
    h.replaceChildren();
    if(!prochain){ h.append(el('div', 'ce-hero-etiquette', 'Saison terminée')); return; }
    const adv = prochain.v === equipe ? prochain.d : prochain.v;
    h.style.setProperty('--adv-couleur', (COULEURS[adv] || ['#555'])[0]);
    const fiche = c => { const t = classement.find(x => x.code === c); return t ? `${t.v}-${t.d}-${t.dp} · ${t.pts} pts` : ''; };
    const cote = (c, cls) => { const d = el('div', 'ce-cote ' + cls); d.append(logo(c), el('b', null, nom(c)), el('small', null, fiche(c))); return d; };
    const ecart = ecartJours(AUJ, prochain.date);
    const quand = el('div', 'ce-quand', ecart === 0 ? 'Ce soir' : ecart === 1 ? 'Demain' : ecart < 0 ? 'En retard' : 'Dans ' + ecart + ' jours');
    quand.append(el('small', null, fJour.format(parse(prochain.date)) + (prochain.heure ? ' · ' + heureTexte(prochain.heure) : '') + ' · ' + (prochain.v === equipe ? 'à l’étranger' : 'à domicile')));
    const milieu = el('div', 'ce-milieu');
    milieu.append(el('div', 'ce-rondelle'), quand);
    const corps = el('div', 'ce-hero-corps');
    corps.append(cote(equipe, 'is-gauche'), milieu, cote(adv, 'is-droite'));
    // Série entre les deux équipes cette saison.
    const entre = matchs.filter(m => m.joue && ((m.v === equipe && m.d === adv) || (m.d === equipe && m.v === adv)));
    const gagnes = entre.filter(m => resultatPour(m) === 'v').length;
    const pied = el('div', 'ce-hero-pied');
    pied.append(el('span', 'ce-serie', entre.length ? `Série cette saison : ${gagnes}-${entre.length - gagnes} ${gagnes >= entre.length - gagnes ? 'pour ' + nom(equipe) : 'pour ' + nom(adv)}` : 'Premier duel de la saison'));
    const soum = el('a', 'ce-btn is-principal', '📷 Soumettre le résultat');
    soum.href = '#'; soum.addEventListener('click', ev => { ev.preventDefault(); outilDG(soum, 'Feuille de match', 'resultat.html?feuille=1&match=' + encodeURIComponent(prochain.num)); });
    const tv = el('a', 'ce-btn', '📺 LNHQ TV'); tv.href = ECRAN('tv');
    if(estDG()) pied.append(soum);
    pied.append(tv);
    h.append(el('div', 'ce-hero-etiquette', 'Prochain match · nº ' + prochain.num), corps, pied);
  }

  // Semaine (ou toute la ligue) sur la planchette / le tableau, avec animation de page.
  function rendreSemaine(sens){
    const liste = vue === 'equipe' && equipe ? [...new Set(mesMatchs().map(m => m.semaine))].sort() : semaines;
    if(!liste.includes(semaine)) semaine = semaineCourante();
    const i = liste.indexOf(semaine);
    $('prec').disabled = i <= 0; $('suiv').disabled = i >= liste.length - 1;
    $('blocAuj').hidden = semaine === semaineCourante();
    const fin = parse(semaine); fin.setDate(fin.getDate() + 6);
    const titre = $('titreSemaine');
    titre.textContent = 'Semaine ' + (semaines.indexOf(semaine) + 1);
    titre.append(el('small', null, fMois.format(parse(semaine)) + ' au ' + fMois.format(fin) + (semaine === lundi(AUJ) ? ' · cette semaine' : '')));

    const feuille = el('div', 'ce-feuille');
    if(vue === 'equipe' && equipe) feuilleEquipe(feuille); else feuilleLigue(feuille);
    const pile = $('feuilles');
    const ancienne = pile.querySelector('.ce-feuille:not(.sort-suiv):not(.sort-prec)');
    if(!ancienne || !sens){ pile.replaceChildren(feuille); return; }
    // Planchette, semaine suivante : la feuille du dessus est arrachée sous la pince.
    if(theme === 'planchette' && sens > 0 && !reduit){
      arracher(ancienne);
      feuille.classList.add('entre-suiv');
      pile.replaceChildren(feuille);
      return;
    }
    if(sens < 0) document.querySelectorAll('.ce-reste').forEach(r => r.remove());   // la page revient : plus de bout déchiré
    if(theme === 'tableau'){
      const brosse = el('div', 'ce-brosse ' + (sens > 0 ? 'va-gauche' : 'va-droite'));
      $('support').append(brosse);
      brosse.addEventListener('animationend', () => brosse.remove());
    }
    ancienne.classList.add(sens > 0 ? 'sort-suiv' : 'sort-prec');
    feuille.classList.add(sens > 0 ? 'entre-suiv' : 'entre-prec');
    if(sens > 0) pile.prepend(feuille); else pile.append(feuille);
    setTimeout(() => ancienne.remove(), 700);
  }

  /* Arrachage : bord déchiré tiré au hasard sous la pince. La feuille (sans sa bande du haut)
     tombe en tournoyant ; la bande déchirée reste coincée dans la pince jusqu'au prochain
     changement. */
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasard = (a, b) => a + Math.random() * (b - a);
  function arracher(ancienne){
    const support = $('support');
    const s = support.getBoundingClientRect(), a = ancienne.getBoundingClientRect();
    // Ligne de déchirure : juste sous la pince, irrégulière, avec quelques accrocs.
    const base = hasard(40, 46), points = [];
    for(let x = 0; x < 100; x += hasard(1.2, 3.4)){
      let y = base + hasard(-3.5, 3.5) + Math.sin(x / hasard(5, 9)) * 2.2;
      if(Math.random() < 0.08) y += hasard(4, 9);   // accroc : la déchirure plonge
      points.push([x, y]);
    }
    points.push([100, base + hasard(-3, 3)]);
    const ligne = points.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}px`);
    // Bout resté dans la pince (remplace le précédent).
    support.querySelectorAll('.ce-reste').forEach(r => r.remove());
    const reste = el('div', 'ce-feuille ce-reste');
    const hReste = Math.max(...points.map(p => p[1])) + 2;
    Object.assign(reste.style, { left: (a.left - s.left) + 'px', top: (a.top - s.top) + 'px', width: a.width + 'px', height: hReste + 'px', padding: '0',
      clipPath: `polygon(0 0, 100% 0, ${ligne.slice().reverse().join(', ')})` });
    // La feuille arrachée : même place, sans la bande du haut, puis elle tombe.
    support.append(ancienne);
    ancienne.classList.add('ce-arrachee');
    Object.assign(ancienne.style, { left: (a.left - s.left) + 'px', top: (a.top - s.top) + 'px', width: a.width + 'px', height: a.height + 'px',
      clipPath: `polygon(${ligne.join(', ')}, 100% 100%, 0 100%)` });
    support.append(reste);
    const versDroite = Math.random() < 0.6 ? 1 : -1;
    const chute = ancienne.animate([
      { transform: 'translate(0, 0) rotate(0deg)', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.2))' },
      { transform: `translate(${2 * versDroite}px, 7px) rotate(${0.8 * versDroite}deg)`, offset: 0.1 },          // on tire
      { transform: `translate(${-2 * versDroite}px, 4px) rotate(${-0.5 * versDroite}deg)`, offset: 0.18 },      // ça résiste
      { transform: `translate(${22 * versDroite}px, 46px) rotate(${6 * versDroite}deg)`, offset: 0.36, filter: 'drop-shadow(0 18px 18px rgba(0,0,0,.35))' },
      { transform: `translate(${hasard(120, 220) * versDroite}px, ${a.height + 260}px) rotate(${hasard(22, 38) * versDroite}deg)`, opacity: 0, filter: 'drop-shadow(0 40px 30px rgba(0,0,0,.3))' },
    ], { duration: 1250 * (window.__ralenti || 1), easing: 'cubic-bezier(.4,0,.75,.55)', fill: 'forwards' });
    ancienne.style.transformOrigin = versDroite > 0 ? '15% 0' : '85% 0';
    chute.finished.then(() => ancienne.remove(), () => ancienne.remove());
  }

  // Série de la saison contre un adversaire (matchs joués).
  function serieContre(adv){
    const entre = matchs.filter(x => x.joue && ((x.v === equipe && x.d === adv) || (x.d === equipe && x.v === adv)));
    if(!entre.length) return '1er duel';
    const v = entre.filter(x => resultatPour(x) === 'v').length;
    return `Série ${v}-${entre.length - v}`;
  }

  function aimantMatch(m, i, per, dejaDecl){
    const adv = m.v === equipe ? m.d : m.v;
    const retard = !m.joue && m.date < AUJ;
    const a = el('article', 'ce-aimant' + (m.joue ? ' is-joue' : '') + (m.date === AUJ && !m.joue ? ' is-auj' : '') + (retard ? ' is-retard' : ''));
    a.style.setProperty('--i', i);
    a.style.setProperty('--r', ((i % 3) - 1) * 1.3 + 'deg');
    a.dataset.num = m.num;
    const advBloc = el('div', 'ce-adv');
    advBloc.append(el('small', null, m.v === equipe ? '@' : 'vs'), logo(adv));
    a.append(el('span', 'ce-jour', fCourt.format(parse(m.date))), advBloc, el('span', 'ce-adv-nom', nom(adv)));
    if(m.joue){
      const pour = m.v === equipe ? m.bv : m.bd, contre = m.v === equipe ? m.bd : m.bv, r = resultatPour(m);
      const s = el('div', 'ce-score');
      s.append(el('span', null, pour + '-' + contre), el('span', 'ce-badge ' + r, r === 'v' ? 'V' : r === 'p' ? 'DP' : 'D'));
      if(m.fin) s.append(el('span', 'ce-heure', R.FINS[m.fin]));
      a.append(s);
    }else{
      a.append(el('span', 'ce-heure', heureTexte(m.heure) || 'Heure à venir'));
      if(estDG()){
        const b = el('button', 'ce-action', retard ? 'Soumettre (en retard)' : 'Soumettre');
        b.type = 'button';
        b.addEventListener('click', () => outilDG(b, 'Feuille de match', 'resultat.html?feuille=1&match=' + encodeURIComponent(m.num)));
        a.append(b);
      }
    }
    a.append(el('span', 'ce-serie-mini', serieContre(adv)));
    if(retard) a.append(el('span', 'ce-tampon', 'En retard'));
    // 2e gardien : masque posé si ce match est déclaré ; sinon cible de dépôt possible (DG).
    const d = declaration(equipe, m.periode);
    if(d && String(d.match) === m.num) a.append(masque('ce-masque-pose'));
    if(estDG() && per && m.periode === per.num && !m.joue && !dejaDecl) a.classList.add('est-cible');
    return a;
  }

  /* Planchette : la semaine écrite au stylo sur les lignes du papier. Score au feutre rouge,
     résultat encerclé ; match à jouer = « ___ – ___ » au crayon ; retard noté dans la marge. */
  function ligneManuscrite(m, i, per, dejaDecl){
    const adv = m.v === equipe ? m.d : m.v;
    const retard = !m.joue && m.date < AUJ;
    const li = el('li', (m.date === AUJ && !m.joue ? 'is-auj' : '') + (retard ? ' is-retard' : ''));
    li.style.setProperty('--i', i);
    li.dataset.num = m.num;
    const jour = parse(m.date);
    li.append(el('span', 'j', ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][jour.getDay()] + ' ' + jour.getDate()),
      el('span', 'o', m.v === equipe ? '@' : 'vs'), logo(adv), el('span', 'n', nom(adv)), el('span', 'pt'));
    if(m.joue){
      const pour = m.v === equipe ? m.bv : m.bd, contre = m.v === equipe ? m.bd : m.bv, r = resultatPour(m);
      li.append(el('span', 'sc', pour + ' – ' + contre), el('span', 'res ' + r, r === 'v' ? 'V' : r === 'p' ? 'DP' : 'D'));
      li.append(el('span', 'x', m.fin ? R.FINS[m.fin] : serieContre(adv)));
    }else{
      li.append(el('span', 'sc a-faire', '___ – ___'));
      if(estDG()){
        const b = el('button', 'ecrire', '✎ inscrire'); b.type = 'button';
        b.addEventListener('click', () => outilDG(b, 'Feuille de match', 'resultat.html?feuille=1&match=' + encodeURIComponent(m.num)));
        li.append(b);
      }else li.append(el('span', 'x', heureTexte(m.heure)));
    }
    if(retard) li.append(el('span', 'note', 'en retard !'));
    const d = declaration(equipe, m.periode);
    if(d && String(d.match) === m.num){ const mq = masque('mq'); mq.setAttribute('aria-label', '2e gardien'); li.append(mq); }
    if(estDG() && per && m.periode === per.num && !m.joue && !dejaDecl) li.classList.add('est-cible');
    return li;
  }
  function feuilleManuscrite(f){
    const dimanche = parse(semaine); dimanche.setDate(dimanche.getDate() + 6);
    f.append(el('h3', 'ce-feuille-titre', 'Semaine du ' + parse(semaine).getDate() + ' au ' + fMois.format(dimanche)));
    const per = periodes.find(p => p.fin >= AUJ);
    const dejaDecl = per && declaration(equipe, per.num);
    let i = 0;
    if(semaine === lundi(AUJ)){
      const retards = mesMatchs().filter(m => !m.joue && m.date < semaine).sort((a, b) => a.date.localeCompare(b.date));
      if(retards.length){
        f.append(el('p', 'ce-sous-titre-main', '⚠ À rattraper (' + retards.length + ')'));
        const ol = el('ol', 'ce-lignes');
        retards.forEach(m => ol.append(ligneManuscrite(m, i++, per, dejaDecl)));
        f.append(ol, el('p', 'ce-sous-titre-main is-semaine', 'Cette semaine'));
      }
    }
    const liste = mesMatchs().filter(m => m.semaine === semaine).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num));
    if(!liste.length){ f.append(el('p', 'ce-repos', 'Pas de match cette semaine — repos !')); return; }
    const ol = el('ol', 'ce-lignes');
    liste.forEach(m => ol.append(ligneManuscrite(m, i++, per, dejaDecl)));
    f.append(ol);
  }

  function feuilleEquipe(f){
    if(theme === 'planchette') return feuilleManuscrite(f);
    const liste = mesMatchs().filter(m => m.semaine === semaine).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num));
    const dimanche = parse(semaine); dimanche.setDate(dimanche.getDate() + 6);
    f.append(el('h3', 'ce-feuille-titre', theme === 'tableau' ? 'Plan de match de la semaine'
      : 'Semaine du ' + parse(semaine).getDate() + ' au ' + fMois.format(dimanche)));
    const per = periodes.find(p => p.fin >= AUJ);
    const dejaDecl = per && declaration(equipe, per.num);
    // Matchs en retard des semaines passées : rappelés en haut de la semaine en cours.
    if(semaine === lundi(AUJ)){
      const retards = mesMatchs().filter(m => !m.joue && m.date < semaine).sort((a, b) => a.date.localeCompare(b.date));
      if(retards.length){
        const bloc = el('div', 'ce-retards');
        bloc.append(el('h4', null, `À rattraper (${retards.length})`));
        const g = el('div', 'ce-matchs');
        retards.forEach((m, i) => g.append(aimantMatch(m, i, per, dejaDecl)));
        bloc.append(g);
        f.append(bloc);
      }
    }
    if(!liste.length){ f.append(el('p', 'ce-vide', 'Pas de match cette semaine. Repos !')); return; }
    const grille = el('div', 'ce-matchs');
    liste.forEach((m, i) => grille.append(aimantMatch(m, i, per, dejaDecl)));
    f.append(grille);
  }

  function feuilleLigue(f){
    const liste = matchs.filter(m => m.semaine === semaine);
    const dimanche = parse(semaine); dimanche.setDate(dimanche.getDate() + 6);
    f.append(el('h3', 'ce-feuille-titre', theme === 'tableau' ? 'Toute la ligue'
      : 'La ligue — semaine du ' + parse(semaine).getDate() + ' au ' + fMois.format(dimanche)));
    const jours = new Map();
    liste.forEach(m => { if(!jours.has(m.date)) jours.set(m.date, []); jours.get(m.date).push(m); });
    const g = el('div', 'ce-jours');
    let k = 0;
    [...jours].sort().forEach(([date, ms]) => {
      const b = el('div', 'ce-jour-bloc');
      b.append(el('h3', null, fJour.format(parse(date)) + (date === AUJ ? ' · aujourd’hui' : '')));
      ms.forEach(m => {
        const l = el('div', 'ce-ligne-match' + (equipe && (m.v === equipe || m.d === equipe) ? ' is-mien' : ''));
        l.style.setProperty('--i', k++);
        const sv = el('span', 's' + (m.joue && m.bv > m.bd ? ' g' : ''), m.joue ? String(m.bv) : '');
        const sd = el('span', 's' + (m.joue && m.bd > m.bv ? ' g' : ''), m.joue ? String(m.bd) : '');
        const dv = declaration(m.v, m.periode), dd = declaration(m.d, m.periode);
        l.append(logo(m.v), el('span', 'n', nom(m.v)), sv, el('span', 'a', m.joue ? '' : '@'), sd, el('span', 'n r', nom(m.d)), logo(m.d));
        if((dv && String(dv.match) === m.num) || (dd && String(dd.match) === m.num)) l.title = '2e gardien : ' + [dv && String(dv.match) === m.num ? nom(m.v) : '', dd && String(dd.match) === m.num ? nom(m.d) : ''].filter(Boolean).join(', ');
        b.append(l);
      });
      g.append(b);
    });
    if(!liste.length) g.append(el('p', 'ce-vide', 'Aucun match cette semaine.'));
    f.append(g);
  }

  // Aperçu : à gauche le tableau indicateur et le 2e gardien ; à droite le babillard.
  function rendreDroite(){
    $('gauche').replaceChildren(carteForme(), carteGardien());
    const d = $('droite');
    const attente = el('div', 'ce-babillard'); attente.append(el('p', 'ce-vide', 'On punaise les annonces…'));
    d.replaceChildren(attente);
    carteAnnonces().then(c => attente.replaceWith(c)).catch(() => attente.remove());
  }

  /* ---------- 2e gardien : le demi-cercle du gardien, sur la glace ---------- */
  function carteGardien(){
    const c = el('section', 'ce-creuse');
    const per = periodes.find(p => p.fin >= AUJ) || periodes[periodes.length - 1];
    if(!per){ c.append(el('p', null, 'Aucune période.')); return c; }
    const total = Math.max(1, ecartJours(per.debut, per.fin) + 1), passe = Math.min(total, Math.max(0, ecartJours(per.debut, AUJ) + 1));
    const reste = Math.max(0, ecartJours(AUJ, per.fin));
    // Horloge de période (style tableau d'aréna).
    const tete = el('header', 'ce-creuse-tete');
    const titre = el('div'); titre.append(el('b', null, '2e gardien'), el('small', null, fMois.format(parse(per.debut)) + ' → ' + fMois.format(parse(per.fin))));
    const horloge = el('div', 'ce-horloge');
    horloge.append(el('span', 'p', 'PÉR. ' + per.num), el('span', 'j', String(reste).padStart(2, '0')), el('span', 'u', reste === 1 ? 'jour' : 'jours'));
    if(reste <= 3) horloge.classList.add('is-urgent');
    tete.append(titre, horloge);
    const jauge = el('div', 'ce-jauge'); const rempli = el('span'); rempli.style.width = (100 * passe / total) + '%'; jauge.append(rempli);
    // La glace : ligne des buts, demi-cercle bleu, filet ; le masque y est posé si c'est déclaré.
    const glace = el('div', 'ce-glace');
    glace.innerHTML = '<svg class="ce-patinoire" viewBox="0 0 300 120" aria-hidden="true" preserveAspectRatio="xMidYMax meet">'
      + '<line x1="0" y1="112" x2="300" y2="112" stroke="#E03131" stroke-width="3"/>'
      + '<path d="M95 112 A55 55 0 0 1 205 112 Z" fill="#a5d8ff" fill-opacity=".55" stroke="#E03131" stroke-width="2"/>'
      + '<path d="M128 112 V122 M172 112 V122" stroke="#E03131" stroke-width="3"/>'
      + '<rect x="128" y="112" width="44" height="10" fill="url(#filet)"/>'
      + '<defs><pattern id="filet" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0 L5 5 M5 0 L0 5" stroke="#868e96" stroke-width=".7"/></pattern></defs></svg>';
    const dcl = declaration(equipe, per.num);
    const statut = el('div', 'ce-creuse-statut');
    if(dcl){
      const m = matchs.find(x => x.num === String(dcl.match));
      const mq = masque('ce-masque ce-masque-glace'); glace.append(mq);
      statut.classList.add('is-fait');
      statut.append(el('b', null, 'Déclaré ✔'),
        el('small', null, m ? fCourt.format(parse(m.date)) + ' · ' + (m.v === equipe ? '@ ' + nom(m.d) : 'vs ' + nom(m.v)) : 'Match nº ' + dcl.match));
    }else if(estDG()){
      const mq = masque('ce-masque ce-masque-glace is-pret');
      mq.setAttribute('role', 'button'); mq.setAttribute('tabindex', '0'); mq.setAttribute('aria-label', 'Glisser le masque sur un match pour déclarer le 2e gardien');
      brancherGlisser(mq, per);
      glace.append(mq);
      statut.classList.toggle('is-urgent', reste <= 3);
      statut.append(el('b', null, 'À déclarer'), el('small', null, 'Glisse le masque sur un match encadré en vert.'));
    }else{
      statut.classList.toggle('is-urgent', reste <= 3);
      statut.append(el('b', null, 'Pas encore déclaré'), el('small', null, 'Le DG le déclare en mode DG.'));
    }
    const faites = [...EQUIPES.keys()].filter(code => declaration(code, per.num)).length;
    const ligue = el('p', 'ce-creuse-ligue'); ligue.append(el('b', null, faites + '/' + EQUIPES.size), document.createTextNode(' équipes ont déclaré'));
    c.append(tete, jauge, glace, statut, ligue);
    return c;
  }

  /* ---------- Fiche : le tableau indicateur de l'aréna ---------- */
  function carteForme(){
    const c = el('section', 'ce-indicateur');
    const t = classement.find(x => x.code === equipe) || { v: 0, d: 0, dp: 0, pts: 0, pj: 0, bp: 0, bc: 0 };
    const tete = el('header');
    tete.append(logo(equipe), el('span', null, nom(equipe).toUpperCase()));
    const div = R.CONFERENCES.flatMap(cf => cf.divisions).find(dv => dv.equipes.includes(equipe));
    const rang = div ? R.classement(resultats, div.equipes).findIndex(x => x.code === equipe) + 1 : 0;
    const joues = mesMatchs().filter(m => m.joue).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num));
    let serie = 0, type = '';
    for(let i = joues.length - 1; i >= 0; i--){ const r = resultatPour(joues[i]) === 'v' ? 'V' : 'D'; if(!type) type = r; if(r !== type) break; serie++; }
    const pj = Math.max(1, t.pj);
    const cases = el('div', 'ce-led-grille');
    const caseLed = (lib, val, cls) => { const d = el('div', 'ce-led-case' + (cls ? ' ' + cls : '')); d.append(el('span', 'ce-led', String(val)), el('small', null, lib)); cases.append(d); };
    caseLed('V', t.v, 'is-grand'); caseLed('D', t.d, 'is-grand'); caseLed('DP', t.dp, 'is-grand'); caseLed('PTS', t.pts, 'is-grand is-rouge');
    caseLed(div ? 'Rang div.' : 'Rang', rang ? rang + (rang === 1 ? 'er' : 'e') : '–');
    caseLed('Série', serie ? type + serie : '–');
    caseLed('BP / m', (t.bp / pj).toFixed(1));
    caseLed('BC / m', (t.bc / pj).toFixed(1));
    const lampes = el('div', 'ce-lampes');
    joues.slice(-10).forEach((m, i) => { const r = resultatPour(m); const l = el('i', r); l.style.setProperty('--i', i); l.title = fCourt.format(parse(m.date)) + ' · ' + (r === 'v' ? 'victoire' : r === 'p' ? 'défaite en prol.' : 'défaite'); lampes.append(l); });
    c.append(tete, cases, el('small', 'ce-lampes-titre', '10 derniers matchs'), lampes);
    return c;
  }

  /* ---------- Glisser le masque sur un match (2e gardien) ---------- */
  function brancherGlisser(m, per){
    let fantome = null, cible = null;
    const cibles = () => [...document.querySelectorAll('.est-cible')];
    m.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      if(!cibles().length){ toast('Aucun de tes matchs de la période ' + per.num + ' n’est dans cette semaine : change de semaine.'); return; }
      cibles().forEach(c => c.classList.add('is-cible'));
      fantome = masque('ce-masque is-glisse');
      document.body.append(fantome);
      bouger(ev);
      m.style.opacity = '0.25';
      window.addEventListener('pointermove', bouger);
      window.addEventListener('pointerup', lacher, { once: true });
    });
    m.addEventListener('keydown', ev => {
      if(ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      const c = cibles()[0];
      if(c) declarer(c.dataset.num, per); else toast('Aucun de tes matchs de la période dans cette semaine.');
    });
    function bouger(ev){
      fantome.style.left = (ev.clientX - 34) + 'px'; fantome.style.top = (ev.clientY - 34) + 'px';
      const sous = document.elementFromPoint(ev.clientX, ev.clientY);
      const c = sous && sous.closest('.est-cible');
      if(c !== cible){ if(cible) cible.classList.remove('is-survol'); cible = c; if(cible) cible.classList.add('is-survol'); }
    }
    function lacher(){
      window.removeEventListener('pointermove', bouger);
      m.style.opacity = '';
      document.querySelectorAll('.is-cible, .is-survol').forEach(c => c.classList.remove('is-cible', 'is-survol'));
      if(cible){
        // Le masque « vole » jusqu'au coin du match.
        const r = cible.getBoundingClientRect();
        fantome.animate([{ left: fantome.style.left, top: fantome.style.top }, { left: (r.left + 6) + 'px', top: (r.top + 6) + 'px', transform: 'scale(.6) rotate(0deg)' }], { duration: 280, easing: 'cubic-bezier(.3,1.4,.5,1)' })
          .finished.then(() => { fantome.remove(); declarer(cible.dataset.num, per); cible = null; });
      }else{ fantome.remove(); }
    }
  }


  /* ---------- Contrôles ---------- */
  function changerSemaine(sens){
    const liste = vue === 'equipe' && equipe ? [...new Set(mesMatchs().map(m => m.semaine))].sort() : semaines;
    const i = liste.indexOf(semaine) + sens;
    if(i < 0 || i >= liste.length) return;
    semaine = liste[i];
    rendreSemaine(sens);
  }
  // (Bureau : pas de navigation de semaine ; voir le module BUREAU plus bas.)

  document.querySelectorAll('[data-vue]').forEach(b => b.addEventListener('click', () => {
    vue = b.dataset.vue;
    document.querySelectorAll('[data-vue]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if(vue === 'equipe' && !equipe){ ouvrirModal(); return; }
    semaine = semaineCourante();
    rendreTout();
  }));
  function appliquerTheme(){
    $('ce').dataset.theme = theme;
    document.querySelectorAll('[data-theme]').forEach(x => { if(x.tagName === 'BUTTON') x.setAttribute('aria-pressed', String(x.dataset.theme === theme)); });
    $('chargement').textContent = theme === 'tableau' ? 'On sort les marqueurs…' : 'On sort la planchette du vestiaire…';
  }
  document.querySelectorAll('button[data-theme]').forEach(b => b.addEventListener('click', () => {
    theme = b.dataset.theme;
    try{ localStorage.setItem('ce_theme', theme); }catch(e){}
    document.querySelectorAll('.ce-reste, .ce-arrachee').forEach(r => r.remove());
    appliquerTheme();
    if(!$('grille').hidden) rendreTout();
  }));
  $('equipeBtn').addEventListener('click', ouvrirModal);
  // Public / Mode DG : simule ce que verrait le DG connecté de l'équipe affichée.
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if(mode === 'dg' && equipe) toast('Mode DG : les outils de ' + nom(equipe) + ' apparaissent.');
    rendreTout();
  }));
  document.querySelectorAll('[data-onglet]').forEach(b => b.addEventListener('click', () => {
    onglet = b.dataset.onglet;
    rendreTout();
  }));

  /* =========================================================================
     BUREAU DU DG : la scène (aperçus réels sur chaque objet) et le zoom.
     Les fonctions ci-dessous remplacent celles de la maquette du centre d'équipe
     (mêmes noms : la dernière déclaration l'emporte).
     ========================================================================= */
  let zoomActuel = '';
  let moisZoom = '';                 // 'AAAA-MM' du grand calendrier
  // Petit écran = vue « téléphone » : étroit, OU bas (téléphone tourné à l'horizontale : la photo du bureau serait coupée).
  const estPetit = () => matchMedia('(max-width: 899px), (max-height: 500px)').matches;
  const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const ETIQUETTES = { calendrier: 'Calendrier du mois · cliquer pour agrandir', tele: 'LNHQ TV · directs et fil de la ligue', console: 'Console · soumettre un résultat', reglements: 'Règlements · dates importantes',
    cartable: 'Alignement · effectif et contrats', ordinateur: 'Espace DG', postit: '2e gardien', retards: 'Matchs en retard · soumettre un résultat', cellulaire: 'Alertes · enchères et échanges', depistage: 'Dépistage · prochain adversaire',
    resultats: 'Résultats de la ligue', meneurs: 'Stats · ligue et équipe', effectif: 'Effectif · contrats · plafond', fiche: 'Fiche de l’équipe et du DG',
    enveloppe: 'Feuille de match · soumettre un résultat', journal: 'La Gazette LNHQ · rumeurs et marché des échanges' };
  const chargerDirect = () => unefois('direct', () => fetch('https://api.lnhq.ca/twitch').then(r => r.json()).catch(() => ({ chaines: [] })));
  const chargerFils = () => unefois('fils', () => Promise.all(['ANNONCES', 'NOUVELLES'].map(async s => {
    const t = await gvizTable('sheet=' + s);
    return t.rows.map(r => r.c || []).map(c => ({ date: dateGviz(c[0] && c[0].v), titre: c[3] ? String(c[3].v) : '', texte: c[4] ? String(c[4].v) : '',
      photos: c[5] && c[5].v ? String(c[5].v).split(',').map(s => s.trim()).filter(id => /^[A-Za-z0-9_-]{20,}$/.test(id)) : [],
      visible: c[6] ? c[6].v === true : false, id: c[9] ? String(c[9].v) : '', equipe: c[1] ? String(c[1].v) : '', type: c[2] ? String(c[2].v) : '' }))
      .filter(x => x.visible && x.titre).sort((a, b) => (b.date || 0) - (a.date || 0));
  })));
  const chargerEncheres = () => unefois('encheres', () => Promise.all([LNHQ_ENCHERES.charger(), LNHQ_ENCHERES.agentsLibres(), LNHQ_ENCHERES.espacesPlafond().catch(() => ({}))]));
  const prochainMatch = () => mesMatchs().filter(m => !m.joue && m.date >= AUJ).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num))[0];
  const retards = () => mesMatchs().filter(m => !m.joue && m.date < AUJ).sort((a, b) => a.date.localeCompare(b.date));
  const periodeCourante = () => periodes.find(p => p.fin >= AUJ) || periodes[periodes.length - 1];

  function rendreTout(){
    if(!equipe){
      $('chargement').textContent = 'Choisis ton équipe pour entrer dans son bureau.';
      $('chargement').hidden = false;
      $('scene').hidden = true; $('pile').hidden = true;
      if(!$('modal').open) ouvrirModal();
      return;
    }
    $('chargement').hidden = true;
    const petit = estPetit();
    $('scene').hidden = petit; $('pile').hidden = !petit;
    if(petit) rendrePile(); else rendreScene();
    if(zoomActuel && !pageOuverte) remplirZoom(zoomActuel);
  }
  let etaitPetit = null;
  window.addEventListener('resize', () => { if(estPetit() !== etaitPetit && equipe){ etaitPetit = estPetit(); rendreTout(); } });

  /* ---------- La scène ---------- */
  const sansErreur = p => Promise.resolve(p).catch(e => console.warn(e));
  function rendreScene(){
    document.querySelectorAll('.bu-objet[data-objet]').forEach(o => {
      if(!o.querySelector('.bu-etiquette')) o.append(el('span', 'bu-etiquette', ETIQUETTES[o.dataset.objet] || ''));
    });
    sansErreur(apercuDel($('o-del')));
    apercuCube($('o-cube'));
    sansErreur(peindreSurface('o-ecusson', equipe));
    sansErreur(apercuMeneurs($('o-meneurs')));
    sansErreur(apercuTele($('o-tele')));
    sansErreur(apercuCartable($('o-align-g'), $('o-align-d')));
    apercuCalendrier($('o-calendrier'));
    sansErreur(apercuReglements($('o-reglements')));
    sansErreur(apercuDepistage($('o-depistage')));
    apercuOrdinateur($('o-ordinateur'));
    apercuPostit($('o-postit'));
    sansErreur(apercuCellulaire($('o-cellulaire')));
    sansErreur(peindreSurface('o-tasse', equipe));
    apercuEnveloppe($('o-enveloppe'));
    apercuEcriteau($('o-ecriteau'));
    sansErreur(apercuJournal());
    ajusterPerspectives();
  }

  /* ---------- Chandail et tasse peints dans la photo ----------
     Le chandail noir et la tasse noire de la photo sont repeints pixel par pixel aux couleurs de l'équipe :
     la luminance de la photo garde les plis, les ombres et les reflets. Le logo, les numéros des manches
     et « LNHQ » épousent la surface (cylindre de la tasse, plis du tissu) et prennent l'éclairage de la photo.
     zone = rectangle du canevas en px de l'image. */
  // Chandail local de chaque équipe : [corps, bandes (les bandes blanches de la photo), ligne entre les bandes].
  // Le col prend la couleur des bandes. Montréal ajoute sa bande de poitrine (bleue bordée de blanc).
  const CHANDAILS = {
    ANA: ['#FC4C02', '#111111', '#FFFFFF'], BOS: ['#111111', '#FFB81C', '#FFFFFF'], BUF: ['#003087', '#FFFFFF', '#FFB81C'], CGY: ['#C8102E', '#F1BE48', '#FFFFFF'],
    CAR: ['#CC0000', '#111111', '#FFFFFF'], CHI: ['#CF0A2C', '#FFFFFF', '#111111'], COL: ['#6F263D', '#FFFFFF', '#236192'], CBJ: ['#002654', '#FFFFFF', '#CE1126'],
    DAL: ['#006847', '#FFFFFF', '#111111'], DET: ['#CE1126', '#FFFFFF', '#FFFFFF'], EDM: ['#041E42', '#FF4C00', '#FFFFFF'], FLA: ['#C8102E', '#FFFFFF', '#B9975B'],
    LAK: ['#111111', '#FFFFFF', '#A2AAAD'], MIN: ['#154734', '#DDCBA4', '#A6192E'], MTL: ['#AF1E2D', '#FFFFFF', '#192168'], NSH: ['#FFB81C', '#041E42', '#FFFFFF'],
    NJD: ['#CE1126', '#111111', '#FFFFFF'], NYI: ['#003087', '#FC4C02', '#FFFFFF'], NYR: ['#0038A8', '#FFFFFF', '#CE1126'], OTT: ['#111111', '#C52032', '#FFFFFF'],
    PHI: ['#F74902', '#FFFFFF', '#111111'], PIT: ['#111111', '#FCB514', '#FFFFFF'], SJS: ['#006D75', '#FFFFFF', '#111111'], SEA: ['#001628', '#99D9D9', '#E9072B'],
    STL: ['#002F87', '#FCB514', '#041E42'], TBL: ['#0057B8', '#FFFFFF', '#FFFFFF'], TOR: ['#00205B', '#FFFFFF', '#00205B'], UTA: ['#111111', '#69B3E7', '#FFFFFF'],
    VAN: ['#00205B', '#FFFFFF', '#00843D'], VGK: ['#B4975A', '#FFFFFF', '#333F48'], WSH: ['#C8102E', '#FFFFFF', '#041E42'], WPG: ['#041E42', '#FFFFFF', '#004C97'],
  };
  /* Motif du chandail local de chaque équipe, peint sur la forme de la photo (les plis et l'éclairage restent ceux de la photo).
     Couleurs : a = corps, b = bandes, c = ligne.
     m = bandes des manches, h = bandes du bas : « départ largeur… » en px de l'image, ex. « 300 b4 c10 b4 » = à partir de y 300,
     4 px de b, 10 px de c, 4 px de b (« _ » = le corps). Manches : y mesuré au bord extérieur (les bandes descendent vers le corps).
     col = couleur du col ; e = empiècement d'épaules (couleur) : son bord suit le haut du chandail (donc le repli des épaules),
     décalé de ey + ek·|dx| + ec·dx² (dx = écart à l'axe ; ey = hauteur au centre, 250 par défaut, 222 = mince bande ; ek < 0 = bord en
     pointe vers le bas, ex. Avalanche ; ek > 0 = bande qui s'élargit vers les épaules, ex. Penguins 1995) ; eb = liséré
     sous l'empiècement (couleur) ; v = chevron « pente départ largeur… » (bandes le long de
     y + pente·|x − axe| : pente positive = V qui descend des épaules, négative = pointe vers le haut) ;
     p = bande de poitrine [haut, bas, couleur, bordure] (à la hauteur des aisselles, l'écusson par-dessus).
     Sans motif : celui de la photo (deux bandes). */
  /* Les deux vues du chandail (px de l'image) : la photo source (dx, dy = décalage de son coin dans l'image), le col et,
     de face, l'ouverture du V (on y voit le col arrière, puis l'intérieur du dos). Le dos couvre toute la zone (opaque). */
  /* Photos des vrais chandails retirés, de dos (CODE-nom.webp) et de face (CODE-nom-face.webp) : images générées d'après des
     photos réelles, cadrées comme le chandail gris (240 × 300 px, coin à x 0, y 150 de l'image). Quand il y en a une, elle
     remplace le chandail peint. Clé : « CODE|Joueur ».
     Tous les joueurs de RETIRES en ont une ; un « autre joueur » saisi à la main garde le chandail peint. Les équipes sans
     numéro retiré ont leur chandail d'aujourd'hui sans nom ni numéro (joueur '', CODE-equipe.webp). */
  const PHOTOS_CHANDAILS = Object.fromEntries(Object.entries({
    ANA: { 'Paul Kariya': 'kariya', 'Teemu Selänne': 'selanne', 'Scott Niedermayer': 'niedermayer', 'Ryan Getzlaf': 'getzlaf' },
    BOS: { 'Bobby Orr': 'orr', 'Ray Bourque': 'bourque', 'Phil Esposito': 'esposito', 'Cam Neely': 'neely', 'Johnny Bucyk': 'bucyk',
      'Eddie Shore': 'shore', 'Dit Clapper': 'clapper', 'Milt Schmidt': 'schmidt', 'Rick Middleton': 'middleton', 'Willie O’Ree': 'oree',
      'Terry O’Reilly': 'oreilly', 'Zdeno Chara': 'chara', 'Lionel Hitchman': 'hitchman', 'Patrice Bergeron': 'bergeron' },
    BUF: { 'Gilbert Perreault': 'perreault', 'Dominik Hašek': 'hasek', 'Rick Martin': 'martin', 'René Robert': 'robert',
      'Pat LaFontaine': 'lafontaine', 'Danny Gare': 'gare', 'Tim Horton': 'horton', 'Ryan Miller': 'miller' },
    CAR: { 'Ron Francis': 'francis', 'Rod Brind’Amour': 'brindamour', 'Glen Wesley': 'wesley', 'Eric Staal': 'staal' },
    CBJ: { 'Rick Nash': 'nash' },
    CGY: { 'Jarome Iginla': 'iginla', 'Lanny McDonald': 'mcdonald', 'Mike Vernon': 'vernon', 'Miikka Kiprusoff': 'kiprusoff' },
    CHI: { 'Stan Mikita': 'mikita', 'Bobby Hull': 'hull', 'Tony Esposito': 'esposito', 'Denis Savard': 'savard', 'Glenn Hall': 'hall',
      'Pierre Pilote': 'pilote', 'Keith Magnuson': 'magnuson', 'Marián Hossa': 'hossa', 'Chris Chelios': 'chelios' },
    COL: { 'Joe Sakic': 'sakic', 'Patrick Roy': 'roy', 'Peter Forsberg': 'forsberg', 'Ray Bourque': 'bourque', 'Adam Foote': 'foote',
      'Milan Hejduk': 'hejduk' },
    DAL: { 'Mike Modano': 'modano', 'Neal Broten': 'broten', 'Bill Goldsworthy': 'goldsworthy', 'Jere Lehtinen': 'lehtinen', 'Sergei Zubov': 'zubov',
      'Bill Masterton': 'masterton' },
    DET: { 'Gordie Howe': 'howe', 'Steve Yzerman': 'yzerman', 'Ted Lindsay': 'lindsay', 'Alex Delvecchio': 'delvecchio', 'Sid Abel': 'abel',
      'Terry Sawchuk': 'sawchuk', 'Nicklas Lidström': 'lidstrom', 'Red Kelly': 'kelly', 'Sergei Fedorov': 'fedorov' },
    EDM: { 'Wayne Gretzky': 'gretzky', 'Mark Messier': 'messier', 'Jari Kurri': 'kurri', 'Paul Coffey': 'coffey', 'Grant Fuhr': 'fuhr',
      'Kevin Lowe': 'lowe', 'Al Hamilton': 'hamilton', 'Glenn Anderson': 'anderson' },
    FLA: { 'Roberto Luongo': 'luongo' },
    LAK: { 'Marcel Dionne': 'dionne', 'Luc Robitaille': 'robitaille', 'Dave Taylor': 'taylor', 'Rogie Vachon': 'vachon', 'Rob Blake': 'blake',
      'Dustin Brown': 'brown', 'Wayne Gretzky': 'gretzky', 'Anže Kopitar': 'kopitar' },
    MIN: { 'Mikko Koivu': 'koivu' },
    MTL: { 'Maurice Richard': 'richard-maurice', 'Jean Béliveau': 'beliveau', 'Guy Lafleur': 'lafleur', 'Jacques Plante': 'plante',
      'Doug Harvey': 'harvey', 'Émile Bouchard': 'bouchard', 'Bernard Geoffrion': 'geoffrion', 'Guy Lapointe': 'lapointe', 'Howie Morenz': 'morenz',
      'Yvan Cournoyer': 'cournoyer', 'Dickie Moore': 'moore', 'Henri Richard': 'richard-henri', 'Elmer Lach': 'lach', 'Serge Savard': 'savard',
      'Larry Robinson': 'robinson', 'Bob Gainey': 'gainey', 'Ken Dryden': 'dryden', 'Patrick Roy': 'roy' },
    NJD: { 'Martin Brodeur': 'brodeur', 'Scott Stevens': 'stevens', 'Scott Niedermayer': 'niedermayer', 'Ken Daneyko': 'daneyko',
      'Patrik Eliáš': 'elias' },
    NSH: { 'Pekka Rinne': 'rinne' },
    NYI: { 'Mike Bossy': 'bossy', 'Bryan Trottier': 'trottier', 'Denis Potvin': 'potvin', 'Billy Smith': 'smith', 'Clark Gillies': 'gillies',
      'Bob Nystrom': 'nystrom', 'John Tonelli': 'tonelli', 'Butch Goring': 'goring' },
    NYR: { 'Mark Messier': 'messier', 'Rod Gilbert': 'gilbert', 'Eddie Giacomin': 'giacomin', 'Brian Leetch': 'leetch', 'Mike Richter': 'richter',
      'Adam Graves': 'graves', 'Andy Bathgate': 'bathgate', 'Harry Howell': 'howell', 'Jean Ratelle': 'ratelle', 'Vic Hadfield': 'hadfield',
      'Henrik Lundqvist': 'lundqvist' },
    OTT: { 'Daniel Alfredsson': 'alfredsson', 'Chris Phillips': 'phillips', 'Frank Finnigan': 'finnigan', 'Chris Neil': 'neil' },
    PHI: { 'Bobby Clarke': 'clarke', 'Bernie Parent': 'parent', 'Bill Barber': 'barber', 'Mark Howe': 'howe', 'Barry Ashbee': 'ashbee',
      'Eric Lindros': 'lindros' },
    PIT: { 'Mario Lemieux': 'lemieux', 'Jaromír Jágr': 'jagr', 'Michel Brière': 'briere' },
    SJS: { 'Patrick Marleau': 'marleau', 'Joe Thornton': 'thornton', 'Owen Nolan': 'nolan' },
    STL: { 'Brett Hull': 'hull', 'Bernie Federko': 'federko', 'Brian Sutter': 'sutter', 'Al MacInnis': 'macinnis', 'Chris Pronger': 'pronger',
      'Bob Plager': 'plager-bob', 'Barclay Plager': 'plager-barclay', 'Bob Gassoff': 'gassoff' },
    SEA: { '': 'equipe' },
    TBL: { 'Martin St-Louis': 'st-louis', 'Vincent Lecavalier': 'lecavalier' },
    TOR: { 'Mats Sundin': 'sundin', 'Dave Keon': 'keon', 'Darryl Sittler': 'sittler', 'Doug Gilmour': 'gilmour', 'Börje Salming': 'salming',
      'Wendel Clark': 'clark', 'Syl Apps': 'apps', 'Ted Kennedy': 'kennedy', 'Tim Horton': 'horton', 'Johnny Bower': 'bower',
      'Bill Barilko': 'barilko', 'Frank Mahovlich': 'mahovlich', 'George Armstrong': 'armstrong', 'Turk Broda': 'broda', 'Hap Day': 'day',
      'Red Kelly': 'kelly', 'Ace Bailey': 'bailey', 'King Clancy': 'clancy', 'Charlie Conacher': 'conacher' },
    UTA: { '': 'equipe' },
    VAN: { 'Henrik Sedin': 'sedin-henrik', 'Daniel Sedin': 'sedin-daniel', 'Markus Näslund': 'naslund', 'Trevor Linden': 'linden', 'Stan Smyl': 'smyl',
      'Pavel Bure': 'bure', 'Roberto Luongo': 'luongo' },
    VGK: { '': 'equipe' },
    WPG: { 'Dale Hawerchuk': 'hawerchuk', 'Bobby Hull': 'hull', 'Teemu Selänne': 'selanne', 'Thomas Steen': 'steen', 'Teppo Numminen': 'numminen',
      'Lars-Erik Sjöberg': 'sjoberg', 'Randy Carlyle': 'carlyle', 'Ab McDonald': 'mcdonald', 'Ulf Nilsson': 'nilsson', 'Anders Hedberg': 'hedberg' },
    WSH: { 'Rod Langway': 'langway', 'Mike Gartner': 'gartner', 'Dale Hunter': 'hunter', 'Yvon Labre': 'labre' },
  }).flatMap(([code, l]) => Object.entries(l).map(([joueur, f]) => [code + '|' + joueur, 'maquettes/chandails/' + code + '-' + f])));
  const photoChandail = (code, joueur, dos) => PHOTOS_CHANDAILS[code + '|' + joueur] && PHOTOS_CHANDAILS[code + '|' + joueur] + (dos ? '' : '-face') + '.webp?v=2';
  const VUES_CHANDAIL = {
    face: { src: 'maquettes/bureau-dg-fond.webp?v=5', dx: 0, dy: 0, opaque: false,
      col: [[86, 206], [146, 206], [116, 248.5]], ouverture: [[95, 209], [138, 209], [116, 239.5]] },
    dos: { src: 'maquettes/bureau-dg-chandail-dos.webp?v=1', dx: 0, dy: 150, opaque: true,
      col: [[88, 205], [145, 205], [141, 211], [116, 214.5], [92, 211]], ouverture: null },
  };
  const MOTIF_PHOTO = { m: '300 b12 c5 b28', h: '366 b10 c5 b22', col: 'b' };
  const MOTIFS = {
    ANA: { m: '300 c2 b12 c2 b4', h: '366 c2 b12 c2 b4', col: 'b' }, BOS: { m: '300 b8 c3 _4 c3 b8', h: '364 b8 c3 _4 c3 b8', col: 'b' },
    BUF: { m: '300 b5 c10 b5', h: '368 b5 c12 b5', col: 'b' }, CGY: { m: '300 c3 b8 c3', h: '364 c3 b6 c3 b8', col: 'b' },
    CAR: { m: '300 b10 c4 b10', h: '368 b10 c4 b10', col: 'b' }, CHI: { m: '300 b3 c12 b3', h: '364 c3 b3 c14 b3 c3', col: 'b' },
    COL: { m: '300 b3 c12 b3', h: '368 b3 c14 b3', col: 'c', e: 'c', ey: 248, ek: -0.25, ec: 0 }, CBJ: { m: '', h: '', col: 'c' },
    DAL: { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'b' }, DET: { m: '302 b20', h: '370 b22', col: 'b' },
    EDM: { m: '300 c3 b14 c3', h: '368 c3 b16 c3', col: 'b', e: 'b', ey: 228 }, FLA: { m: '300 c2 b12 c2', h: '', col: 'c', p: [290, 312, 'b', 'c'] },
    LAK: { m: '304 c2 b12 c2', h: '366 c2 b10 c2', col: 'b' }, MIN: { m: '', h: '', col: 'b', p: [249, 259, 'b', 'c'] },
    MTL: { m: '302 b3 c14 b3', h: '368 b3 c16 b3', col: 'b', p: [283, 305, 'c', 'b'], num: 'b/c', nom: 'b/c' }, NSH: { m: '312 c2 b40', h: '372 c2 b40', col: 'b' },
    NJD: { m: '300 b6 c3 b6', h: '364 b6 c3 b6', col: 'b' }, NYI: { m: '300 c3 b10', h: '364 c3 b10', col: 'b' },
    NYR: { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'c' }, OTT: { m: '300 b8 c3 b8', h: '368 b8 c3 b8', col: 'b' },
    PHI: { m: '316 b2 c12', h: '396 c8', col: 'c' }, PIT: { m: '300 b6 c3 b6', h: '364 b6 c3 b6', col: 'b', e: 'b', ey: 232 },
    SJS: { m: '300 c3 b10 c3', h: '368 c3 b12 c3', col: 'b' }, SEA: { m: '300 b12 c3', h: '368 b14 c3', col: 'b' },
    STL: { m: '300 b3 c12 b3', h: '368 b3 c14 b3', col: 'c' }, TBL: { m: '302 b16', h: '370 b18', col: 'b' },
    TOR: { m: '302 b5 _6 b5', h: '368 b5 _8 b5', col: 'b' }, UTA: { m: '300 c3 b12 c3', h: '368 c3 b14 c3', col: 'b' },
    VAN: { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'b' }, VGK: { m: '300 c3 b12 c3', h: '', col: 'b' },
    WSH: { m: '300 b3 c10 b3', h: '368 b3 c12 b3', col: 'c' }, WPG: { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'b' },
  };
  // « 300 b4 c10 b4 » → [[300, 304, 'b'], [304, 314, 'c'], [314, 318, 'b']]
  const bandesMotif = t => {
    const [depart, ...morceaux] = String(t || '').trim().split(/\s+/);
    let y = Number(depart);
    return depart ? morceaux.map(m => { const debut = y; y += Number(m.slice(1)); return [debut, y, m[0]]; }).filter(b => b[2] !== '_') : [];
  };
  /* ---------- Chandails retirés : le vrai chandail de l'époque du joueur ----------
     Numéros retirés de chaque équipe : [joueur, numéro, 1re saison, dernière saison avec l'équipe] (le 1er = chandail par défaut).
     Le chandail affiché est celui du milieu de sa carrière : couleurs et motif de l'époque (EPOQUES), logo officiel de
     la saison (LOGOS_LNH). Les équipes sans numéro retiré gardent le chandail actuel (nom et numéro au choix du DG). */
  const RETIRES = {
    ANA: [['Paul Kariya', '9', 1994, 2003], ['Teemu Selänne', '8', 1996, 2014], ['Scott Niedermayer', '27', 2005, 2010], ['Ryan Getzlaf', '15', 2005, 2022]],
    BOS: [['Bobby Orr', '4', 1966, 1976], ['Ray Bourque', '77', 1979, 2000], ['Phil Esposito', '7', 1967, 1975], ['Cam Neely', '8', 1986, 1996], ['Johnny Bucyk', '9', 1957, 1978],
      ['Eddie Shore', '2', 1926, 1940], ['Dit Clapper', '5', 1927, 1947], ['Milt Schmidt', '15', 1936, 1955], ['Rick Middleton', '16', 1976, 1988], ['Willie O’Ree', '22', 1957, 1961],
      ['Terry O’Reilly', '24', 1971, 1985], ['Zdeno Chara', '33', 2006, 2020], ['Lionel Hitchman', '3', 1924, 1934], ['Patrice Bergeron', '37', 2003, 2023]],
    BUF: [['Gilbert Perreault', '11', 1970, 1987], ['Dominik Hašek', '39', 1992, 2001], ['Rick Martin', '7', 1971, 1981], ['René Robert', '14', 1971, 1979], ['Pat LaFontaine', '16', 1991, 1997],
      ['Danny Gare', '18', 1974, 1981], ['Tim Horton', '2', 1972, 1974], ['Ryan Miller', '30', 2002, 2014]],
    CGY: [['Jarome Iginla', '12', 1996, 2013], ['Lanny McDonald', '9', 1981, 1989], ['Mike Vernon', '30', 1982, 1994], ['Miikka Kiprusoff', '34', 2003, 2013]],
    CAR: [['Ron Francis', '10', 1981, 2004], ['Rod Brind’Amour', '17', 2000, 2010], ['Glen Wesley', '2', 1994, 2008], ['Eric Staal', '12', 2003, 2016]],
    CHI: [['Stan Mikita', '21', 1958, 1980], ['Bobby Hull', '9', 1957, 1972], ['Tony Esposito', '35', 1969, 1984], ['Denis Savard', '18', 1980, 1997], ['Glenn Hall', '1', 1957, 1967],
      ['Pierre Pilote', '3', 1955, 1968], ['Keith Magnuson', '3', 1969, 1980], ['Marián Hossa', '81', 2009, 2017], ['Chris Chelios', '7', 1990, 1999]],
    COL: [['Joe Sakic', '19', 1995, 2009], ['Patrick Roy', '33', 1995, 2003], ['Peter Forsberg', '21', 1995, 2008], ['Ray Bourque', '77', 2000, 2001], ['Adam Foote', '52', 1995, 2011], ['Milan Hejduk', '23', 1998, 2013]],
    CBJ: [['Rick Nash', '61', 2002, 2012]],
    DAL: [['Mike Modano', '9', 1989, 2010], ['Neal Broten', '7', 1980, 1997], ['Bill Goldsworthy', '8', 1967, 1977], ['Jere Lehtinen', '26', 1995, 2010], ['Sergei Zubov', '56', 1996, 2009], ['Bill Masterton', '19', 1967, 1968]],
    DET: [['Gordie Howe', '9', 1946, 1971], ['Steve Yzerman', '19', 1983, 2006], ['Ted Lindsay', '7', 1944, 1957], ['Alex Delvecchio', '10', 1950, 1973], ['Sid Abel', '12', 1938, 1952],
      ['Terry Sawchuk', '1', 1949, 1964], ['Nicklas Lidström', '5', 1991, 2012], ['Red Kelly', '4', 1947, 1960], ['Sergei Fedorov', '91', 1990, 2003]],
    EDM: [['Wayne Gretzky', '99', 1979, 1988], ['Mark Messier', '11', 1979, 1991], ['Jari Kurri', '17', 1980, 1990], ['Paul Coffey', '7', 1980, 1987], ['Grant Fuhr', '31', 1981, 1991],
      ['Kevin Lowe', '4', 1979, 1992], ['Al Hamilton', '3', 1979, 1980], ['Glenn Anderson', '9', 1980, 1991]],
    FLA: [['Roberto Luongo', '1', 2000, 2019]],
    LAK: [['Marcel Dionne', '16', 1975, 1987], ['Luc Robitaille', '20', 1986, 2006], ['Dave Taylor', '18', 1977, 1994], ['Rogie Vachon', '30', 1971, 1978], ['Rob Blake', '4', 1989, 2006], ['Dustin Brown', '23', 2003, 2022],
      ['Wayne Gretzky', '99', 1988, 1996], ['Anže Kopitar', '11', 2006, 2026]],
    MIN: [['Mikko Koivu', '9', 2005, 2020]],
    MTL: [['Maurice Richard', '9', 1942, 1960], ['Jean Béliveau', '4', 1950, 1971], ['Guy Lafleur', '10', 1971, 1985], ['Jacques Plante', '1', 1952, 1963], ['Doug Harvey', '2', 1947, 1961],
      ['Émile Bouchard', '3', 1941, 1956], ['Bernard Geoffrion', '5', 1950, 1964], ['Guy Lapointe', '5', 1968, 1982], ['Howie Morenz', '7', 1923, 1937], ['Yvan Cournoyer', '12', 1963, 1979],
      ['Dickie Moore', '12', 1951, 1963], ['Henri Richard', '16', 1955, 1975], ['Elmer Lach', '16', 1940, 1954], ['Serge Savard', '18', 1966, 1981], ['Larry Robinson', '19', 1972, 1989],
      ['Bob Gainey', '23', 1973, 1989], ['Ken Dryden', '29', 1970, 1979], ['Patrick Roy', '33', 1984, 1995]],
    NSH: [['Pekka Rinne', '35', 2005, 2021]],
    NJD: [['Martin Brodeur', '30', 1991, 2014], ['Scott Stevens', '4', 1991, 2004], ['Scott Niedermayer', '27', 1991, 2004], ['Ken Daneyko', '3', 1983, 2003], ['Patrik Eliáš', '26', 1995, 2016]],
    NYI: [['Mike Bossy', '22', 1977, 1987], ['Bryan Trottier', '19', 1975, 1990], ['Denis Potvin', '5', 1973, 1988], ['Billy Smith', '31', 1972, 1989], ['Clark Gillies', '9', 1974, 1986],
      ['Bob Nystrom', '23', 1972, 1986], ['John Tonelli', '27', 1978, 1986], ['Butch Goring', '91', 1980, 1985]],
    NYR: [['Mark Messier', '11', 1991, 2004], ['Rod Gilbert', '7', 1960, 1978], ['Eddie Giacomin', '1', 1965, 1975], ['Brian Leetch', '2', 1987, 2004], ['Mike Richter', '35', 1989, 2003],
      ['Adam Graves', '9', 1991, 2001], ['Andy Bathgate', '9', 1952, 1964], ['Harry Howell', '3', 1952, 1969], ['Jean Ratelle', '19', 1960, 1975], ['Vic Hadfield', '11', 1961, 1974], ['Henrik Lundqvist', '30', 2005, 2020]],
    OTT: [['Daniel Alfredsson', '11', 1995, 2013], ['Chris Phillips', '4', 1997, 2015], ['Frank Finnigan', '8', 1924, 1934], ['Chris Neil', '25', 2001, 2017]],
    PHI: [['Bobby Clarke', '16', 1969, 1984], ['Bernie Parent', '1', 1967, 1979], ['Bill Barber', '7', 1972, 1984], ['Mark Howe', '2', 1982, 1992], ['Barry Ashbee', '4', 1970, 1974], ['Eric Lindros', '88', 1992, 2000]],
    PIT: [['Mario Lemieux', '66', 1984, 2006], ['Jaromír Jágr', '68', 1990, 2001], ['Michel Brière', '21', 1969, 1970]],
    SJS: [['Patrick Marleau', '12', 1997, 2021], ['Joe Thornton', '19', 2005, 2020], ['Owen Nolan', '11', 1995, 2003]],
    STL: [['Brett Hull', '16', 1987, 1998], ['Bernie Federko', '24', 1976, 1989], ['Brian Sutter', '11', 1976, 1988], ['Al MacInnis', '2', 1994, 2004], ['Chris Pronger', '44', 1995, 2004],
      ['Bob Plager', '5', 1967, 1978], ['Barclay Plager', '8', 1967, 1977], ['Bob Gassoff', '3', 1973, 1977]],
    TBL: [['Martin St-Louis', '26', 2000, 2014], ['Vincent Lecavalier', '4', 1998, 2013]],
    TOR: [['Mats Sundin', '13', 1994, 2008], ['Dave Keon', '14', 1960, 1975], ['Darryl Sittler', '27', 1970, 1982], ['Doug Gilmour', '93', 1992, 1997], ['Börje Salming', '21', 1973, 1989],
      ['Wendel Clark', '17', 1985, 1998], ['Syl Apps', '10', 1936, 1948], ['Ted Kennedy', '9', 1943, 1957], ['Tim Horton', '7', 1949, 1970], ['Johnny Bower', '1', 1958, 1970],
      ['Bill Barilko', '5', 1946, 1951], ['Frank Mahovlich', '27', 1956, 1968], ['George Armstrong', '10', 1949, 1971],
      ['Turk Broda', '1', 1936, 1952], ['Hap Day', '4', 1924, 1937], ['Red Kelly', '4', 1959, 1967], ['Ace Bailey', '6', 1926, 1934], ['King Clancy', '7', 1930, 1937],
      ['Charlie Conacher', '9', 1929, 1938]],
    VAN: [['Henrik Sedin', '33', 2000, 2018], ['Daniel Sedin', '22', 2000, 2018], ['Markus Näslund', '19', 1996, 2008], ['Trevor Linden', '16', 1988, 2008], ['Stan Smyl', '12', 1978, 1991],
      ['Pavel Bure', '10', 1991, 1999], ['Roberto Luongo', '1', 2006, 2014]],
    WSH: [['Rod Langway', '5', 1982, 1993], ['Mike Gartner', '11', 1979, 1989], ['Dale Hunter', '32', 1987, 1999], ['Yvon Labre', '7', 1974, 1981]],
    WPG: [['Dale Hawerchuk', '10', 1981, 1990], ['Bobby Hull', '9', 1972, 1980], ['Teemu Selänne', '13', 1992, 1996], ['Thomas Steen', '25', 1981, 1995],
      ['Teppo Numminen', '27', 1988, 1996], ['Lars-Erik Sjöberg', '4', 1974, 1980], ['Randy Carlyle', '8', 1983, 1993], ['Ab McDonald', '14', 1972, 1974],
      ['Ulf Nilsson', '14', 1974, 1978], ['Anders Hedberg', '15', 1974, 1978]],
  };
  // Logos officiels de la LNH par époque (assets.nhle.com, copiés dans Logos/lnh/) : [fichier, 1re, dernière saison]
  // (année de la fin de saison). Au-delà de ces années : le logo actuel. Les concessions déménagées gardent ceux de leur
  // ancienne ville (Whalers, Nordiques, North Stars, Rockies, Flames d'Atlanta, Jets d'origine).
  const LOGOS_LNH = {
    ANA: [['ANA_19931994-19951996', 1994, 1996], ['ANA_19961997-20052006', 1997, 2006], ['ANA_20062007-20122013', 2007, 2013], ['ANA_20132014-20232024', 2014, 2024]],
    BOS: [['BOS_19261927-19311932', 1927, 1932], ['BOS_19321933-19331934', 1933, 1934], ['BOS_19341935-19391940', 1935, 1940], ['BOS_19401941-19471948', 1941, 1948], ['BOS_19481949', 1949, 1949],
      ['BOS_19491950-19941995', 1950, 1995], ['BOS_19951996-20062007', 1996, 2007], ['BOS_20072008', 2008, 2008], ['BOS_20082009-20222023', 2009, 2023], ['BOS_20232024', 2024, 2024]],
    BUF: [['BUF_19701971-19951996', 1971, 1996], ['BUF_19961997-19981999', 1997, 1999], ['BUF_19992000-20052006', 2000, 2006], ['BUF_20062007-20092010', 2007, 2010], ['BUF_20102011-20192020', 2011, 2020]],
    CGY: [['AFM_19721973-19791980', 1973, 1980], ['CGY_19801981-19931994', 1981, 1994], ['CGY_19941995-20192020', 1995, 2020]],
    CAR: [['HFD_19791980-19911992', 1980, 1992], ['HFD_19921993-19961997', 1993, 1997], ['CAR_19971998-19981999', 1998, 1999], ['CAR_19992000-20122013', 2000, 2013]],
    CHI: [['CHI_19261927-19561957', 1927, 1957], ['CHI_19571958-19611962', 1958, 1962], ['CHI_19621963-19641965', 1963, 1965], ['CHI_19651966-19881989', 1966, 1989], ['CHI_19891990-19951996', 1990, 1996],
      ['CHI_19961997-19981999', 1997, 1998]],
    COL: [['QUE_19791980-19941995', 1980, 1995], ['COL_19951996-19981999', 1996, 1999]],
    CBJ: [['CBJ_20002001-20062007', 2001, 2007]],
    DAL: [['MNS_19671968-19841985', 1968, 1985], ['MNS_19851986-19901991', 1986, 1991], ['MNS_19911992-19921993', 1992, 1993], ['DAL_19931994', 1994, 1994], ['DAL_19941995-20122013', 1995, 2012],
      ['DAL_20122013-20202021', 2013, 2021]],
    DET: [['DET_19321933-19471948', 1933, 1948]],
    EDM: [['EDM_19791980-19851986', 1980, 1986], ['EDM_19861987-19951996', 1987, 1996], ['EDM_19961997', 1997, 1997], ['EDM_19971998-20102011', 1998, 2011], ['EDM_20112012-20162017', 2012, 2017],
      ['EDM_20172018-20212022', 2018, 2022]],
    FLA: [['FLA_19931994-19981999', 1994, 1999], ['FLA_19992000-20152016', 2000, 2016]],
    LAK: [['LAK_19671968-19741975', 1968, 1975], ['LAK_19751976-19861987', 1976, 1987], ['LAK_19871988', 1988, 1988], ['LAK_19881989-19971998', 1989, 1998], ['LAK_19981999-20012002', 1999, 2002],
      ['LAK_20022003-20092010', 2003, 2010], ['LAK_20102011', 2011, 2011], ['LAK_20112012-20182019', 2012, 2019], ['LAK_20192020-20232024', 2020, 2024]],
    MIN: [['MIN_20002001-20122013', 2001, 2013]],
    MTL: [['MTL_19251926-19311932', 1924, 1932], ['MTL_19321933-19461947', 1933, 1947], ['MTL_19471948-19551956', 1948, 1956], ['MTL_19561957-19981999', 1957, 1999]],
    NSH: [['NSH_19981999-20102011', 1999, 2011]],
    NJD: [['KCS_19741975-19761977', 1975, 1976], ['CLR_19761977-19811982', 1977, 1982], ['NJD_19821983-19911992', 1983, 1992], ['NJD_19921993-19981999', 1993, 1999]],
    NYI: [['NYI_19721973-19941995', 1973, 1995], ['NYI_19951996-19961997', 1996, 1997], ['NYI_19971998-20092010', 1998, 2010], ['NYI_20102011-20162017', 2011, 2017]],
    NYR: [['NYR_19261927-19341935', 1927, 1935], ['NYR_19351936-19461947', 1936, 1947], ['NYR_19471948-19511952', 1948, 1952], ['NYR_19521953-19661967', 1953, 1967], ['NYR_19671968-19701971', 1968, 1971],
      ['NYR_19711972-19771978', 1972, 1978], ['NYR_19781979-19981999', 1979, 1999]],
    OTT: [['OTT_19921993-19961997', 1993, 1997], ['OTT_19971998-20062007', 1998, 2007], ['OTT_20072008-20192020', 2008, 2020]],
    PHI: [['PHI_19671968-19981999', 1968, 1999], ['PHI_19992000-20222023', 2000, 2023]],
    PIT: [['PIT_19671968', 1968, 1968], ['PIT_19681969-19711972', 1969, 1972], ['PIT_19721973-19911992', 1973, 1992], ['PIT_19921993-19981999', 1993, 1999], ['PIT_19992000-20012002', 2000, 2002],
      ['PIT_20022003-20052006', 2003, 2006], ['PIT_20062007-20152016', 2007, 2016]],
    SJS: [['SJS_19911992-19971998', 1992, 1998], ['SJS_19981999-20062007', 1999, 2007], ['SJS_20072008', 2008, 2008], ['SJS_20082009-20232024', 2009, 2024]],
    STL: [['STL_19671968-19771978', 1968, 1978], ['STL_19781979-19831984', 1979, 1984], ['STL_19841985-19861987', 1985, 1987], ['STL_19871988-19881989', 1988, 1989], ['STL_19891990-19971998', 1990, 1998],
      ['STL_19981999', 1999, 1999], ['STL_19992000', 2000, 2000], ['STL_20002001-20072008', 2001, 2008]],
    TBL: [['TBL_19921993-20002001', 1993, 2001], ['TBL_20012002-20062007', 2002, 2007], ['TBL_20072008-20102011', 2008, 2011]],
    TOR: [['TOR_19271928-19371938', 1928, 1938], ['TOR_19381939-19621963', 1939, 1963], ['TOR_19631964-19661967', 1964, 1967], ['TOR_19671968-19691970', 1968, 1970], ['TOR_19701971-19811982', 1971, 1982],
      ['TOR_19821983-19861987', 1983, 1987], ['TOR_19871988-20152016', 1988, 2016]],
    VAN: [['VAN_19701971-19771978', 1971, 1978], ['VAN_19781979-19911992', 1979, 1992], ['VAN_19921993-19961997', 1993, 1997], ['VAN_19971998-20062007', 1998, 2007], ['VAN_20072008-20182019', 2008, 2019]],
    WSH: [['WSH_19741975-19941995', 1975, 1995], ['WSH_19951996-20062007', 1996, 2007], ['WSH', 2008, 2022]],
    WPG: [['WIN_19791980-19891990', 1973, 1990], ['WIN_19901991-19951996', 1991, 1996]],
  };
  /* Chandails d'époque : [1re, dernière saison, corps, bandes, ligne, motif] ; hors de ces années, le chandail actuel
     (CHANDAILS, MOTIFS). Relevés sur les planches de nhluniforms.com : le chandail foncé de l'époque, ou le seul qui
     existait (Bruins 1934 blanc, brun et or ; Kings en or ; Sénateurs d'origine rayés). */
  const EPOQUES = {
    ANA: [[1994, 2006, '#4B2A52', '#00685E', '#FFFFFF', { m: '318 c2 b40', h: '360 c3 b50', col: 'b' }],
      [2007, 2024, '#111111', '#B9975B', '#FC4C02', { m: '302 b10 c3', h: '364 c2 b10 c2', col: 'b' }]],
    BOS: [[1924, 1935, '#FFFFFF', '#5C3A1E', '#FFB81C', { m: '300 b4 c4 b8 c4 b4', h: '364 b4 c4 b8 c4 b4', col: 'b' }],
      [1936, 1958, '#FFFFFF', '#FFB81C', '#111111', { m: '300 b5 c5 b5', h: '366 b6 c6 b6', col: 'c', e: 'c' }],
      [1959, 1966, '#FFB81C', '#111111', '#FFFFFF', { m: '300 b3 _3 b3 _3 b3', h: '364 b3 _3 b3 _3 b3', col: 'b' }],
      [1967, 1976, '#111111', '#FFB81C', '#FFFFFF', { m: '300 b6 c3 b6', h: '366 b6 c3 b6', col: 'b', e: 'b', ey: 229, num: 'b/c' }],
      [1977, 2007, '#111111', '#FFB81C', '#FFFFFF', { m: '300 b8 c3 _4 c3 b8', h: '364 b8 c3 _4 c3 b8', col: 'b' }],
      [2008, 2024, '#111111', '#FFB81C', '#FFFFFF', { m: '300 b5 _2 c4 _2 b5', h: '366 c3 _2 b6', col: 'b', e: 'b', ey: 222 }]],
    BUF: [[1971, 1978, '#0033A0', '#FFB81C', '#FFFFFF', { m: '300 b3 c2 b3 c2 b3', h: '366 b3 c2 b3 c2 b3', col: 'b', e: 'b', ey: 230, eb: 'c' }],
      [1979, 1987, '#0033A0', '#FFB81C', '#FFFFFF', { m: '300 b3 _3 b3 _3 b3', h: '366 b3 _3 b3 _3 b3', col: 'b' }],
      [1988, 1996, '#1A2A8C', '#FFB81C', '#FFFFFF', { m: '300 b3 _3 b3 _3 b3', h: '366 b3 _3 b3 _3 b3', col: 'b' }],
      [1997, 2006, '#111111', '#FFFFFF', '#C8102E', { m: '300 b4 c6', h: '364 b4 c6', col: 'b' }],
      [2007, 2020, '#002654', '#FFB81C', '#A2AAAD', { m: '302 b10 c3', h: '', col: 'b' }]],
    CGY: [[1981, 1994, '#C8102E', '#F1BE48', '#FFFFFF', { m: '300 c3 b8 c3', h: '364 c3 b6 c3 b8', col: 'b' }],
      [2001, 2007, '#C8102E', '#111111', '#F1BE48', { m: '318 c2 b40', h: '', v: '0.4 355 c3 b100', col: 'b' }],
      [2008, 2020, '#C8102E', '#111111', '#F1BE48', { m: '306 c3 b40', h: '400 c4', col: 'b' }]],
    CAR: [[1980, 1992, '#046A38', '#FFFFFF', '#00205B', { m: '300 b3 c12 b3', h: '368 b3 c14 b3', col: 'b' }],
      [1993, 1997, '#0B1F41', '#A2AAAD', '#00843D', { m: '300 b4 c4 b4', h: '364 b6 c5 b6', col: 'c' }],
      [1998, 2007, '#CC0000', '#111111', '#FFFFFF', { m: '300 c2 b10 c2', h: '362 c2 b10 c2 b6', col: 'b' }]],
    COL: [[1996, 2007, '#6F263D', '#236192', '#111111', { m: '', h: '', v: '-0.3 345 c2 b100', col: 'b', e: 'b', ey: 250, ek: -0.3, ec: 0, eb: 'c' }]],
    DAL: [[1968, 1993, '#007A33', '#FFB81C', '#111111', { m: '300 b5 c4', h: '364 b7 c4', col: 'b' }],
      [1994, 2013, '#111111', '#006847', '#B5985A', { m: '', h: '', col: 'c', e: 'b' }]],
    EDM: [[1980, 1980, '#003DA5', '#FF7900', '#FFFFFF', { m: '300 b4 c3 b4', h: '364 b4 c3 b4', col: 'b', e: 'b', ey: 232 }],
      // Relevé sur une photo du vrai chandail de Gretzky : mince empiècement orange bordé de blanc, bas des manches orange.
      [1981, 1996, '#0033A0', '#FF6319', '#FFFFFF', { m: '306 c3 b6 c3 _26 b60', h: '358 c5 _5 b6 c2', col: 'c', e: 'b', ey: 221, eb: 'c', num: 'b/c', nom: 'c' }],
      [1997, 2011, '#041E42', '#FF4C00', '#A2AAAD', { m: '300 c3 b14 c3', h: '368 c3 b16 c3', col: 'b' }]],
    FLA: [[2004, 2016, '#041E42', '#C8102E', '#B9975B', { m: '302 b6 c2', h: '', col: 'b', e: 'b', ey: 230, eb: 'c' }]],
    LAK: [[1968, 1979, '#FFC72C', '#5B2C83', '#FFFFFF', { m: '300 b10', h: '364 b10', col: 'b' }],
      [1980, 1988, '#FFC72C', '#5B2C83', '#FFFFFF', { m: '300 b4 c3 b4', h: '364 b4 c3 b4', col: 'b', e: 'b', ey: 238, ec: 0.002, eb: 'c', num: 'b/c', nom: 'b', fonte: 'tresEtroit' }],
      [1989, 2002, '#111111', '#A2AAAD', '#FFFFFF', { m: '300 b3 c6 b3', h: '364 c6 b3', col: 'c' }]],
    MIN: [[2008, 2017, '#A6192E', '#154734', '#DDCBA4', { m: '308 c2 b40', h: '', col: 'b' }]],
    NJD: [[1975, 1982, '#002F87', '#CE1126', '#FFD100', { m: '300 c3 b12 c3', h: '368 c3 b14 c3', col: 'b' }],
      [1983, 1992, '#CE1126', '#006341', '#FFFFFF', { m: '300 c3 b14 c3', h: '368 c3 b16 c3', col: 'b' }]],
    OTT: [[1918, 1934, '#C8102E', '#111111', '#FFFFFF', { m: '240 c7 b9 _7 c7 b9 _7 c7 b9 _7 c7 b9 _7 c7 b9 _7',
        h: '222 c8 b10 _8 c8 b10 _8 c8 b10 _8 c8 b10 _8 c8 b10 _8 c8 b10 _8 c8 b10', col: 'c' }],
      [1993, 2007, '#C52032', '#111111', '#FFFFFF', { m: '312 c2 b40', h: '', v: '-0.5 360 c2 b80', col: 'b', e: 'b', ey: 228, eb: 'c' }],
      [2008, 2020, '#111111', '#C52032', '#FFFFFF', { m: '300 b12 c3', h: '368 b14 c3', col: 'b' }]],
    PHI: [[1968, 1981, '#F74902', '#FFFFFF', '#111111', { m: '310 b10', h: '366 b10', col: 'c', e: 'c', ey: 224 }],
      [1982, 1997, '#F74902', '#FFFFFF', '#111111', { m: '316 c2 b8 c2', h: '396 c6', col: 'c', e: 'c', ey: 238, eb: 'b' }]],
    PIT: [[1968, 1972, '#6CACE4', '#FFFFFF', '#00205B', { m: '300 c2 b8 c2', h: '364 c2 b8 c2', col: 'b' }],
      [1973, 1980, '#003087', '#FFFFFF', '#00205B', { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'b' }],
      [1981, 1992, '#111111', '#FCB514', '#FFFFFF', { m: '300 b5 c4 b14', h: '368 b5 c4 b16', col: 'b' }],
      [1993, 2002, '#111111', '#FCB514', '#FFFFFF', { m: '', h: '364 c3 b8', col: 'b', e: 'b', ey: 222, ek: 0.4, ec: 0, eb: 'c' }],
      [2003, 2016, '#111111', '#CFC493', '#FFFFFF', { m: '300 b5 c4 b14', h: '368 b5 c4 b16', col: 'b' }]],
    SJS: [[1992, 2007, '#00788A', '#A2AAAD', '#111111', { m: '328 c10', h: '398 b8', col: 'b', e: 'b', ey: 244 }]],
    STL: [[1968, 1978, '#0046AD', '#FCB514', '#FFFFFF', { m: '300 b8 c3 b3', h: '364 b8 c3 b3', col: 'b' }],
      [1979, 1984, '#0046AD', '#FCB514', '#FFFFFF', { m: '300 b8 c3', h: '364 b8 c3 b3', col: 'b', e: 'b', ey: 228, eb: 'c' }],
      [1985, 1998, '#1B2A7A', '#FCB514', '#C8102E', { m: '300 c2 b10 c2', h: '364 c2 b10 c2', col: 'b' }],
      [1999, 2007, '#0046AD', '#041E42', '#FCB514', { m: '310 c2 b30', h: '364 c2 b14', col: 'b', e: 'b', ey: 228, eb: 'c' }]],
    TBL: [[1993, 2007, '#111111', '#FFFFFF', '#0057B8', { m: '300 b10 c3', h: '364 b10 c3', col: 'b' }],
      [2008, 2011, '#111111', '#0057B8', '#FFFFFF', { m: '305 c3 b40', h: '', col: 'b' }]],
    TOR: [[1971, 1991, '#00205B', '#FFFFFF', '#00205B', { m: '304 b8', h: '366 b10', col: 'b' }]],
    VAN: [[1971, 1978, '#003E7E', '#00843D', '#FFFFFF', { m: '300 b4 c10 b4', h: '368 b4 c12 b4', col: 'b' }],
      [1979, 1985, '#111111', '#F2A900', '#E03A3E', { m: '', h: '', v: '1.1 318 c5 b12', col: 'b' }],
      [1986, 1997, '#111111', '#F2A900', '#C8102E', { m: '300 b10 c3 b4', h: '364 b8 c3 b8', col: 'b' }],
      [1998, 2007, '#0A1D4D', '#A2AAAD', '#0A6CC4', { m: '322 b3 c3', h: '364 b5 c6 b5', col: 'b' }]],
    WSH: [[1975, 1995, '#C8102E', '#FFFFFF', '#041E42', { m: '300 c4 b3', h: '364 c8 b6', col: 'b', e: 'b', ey: 226 }],
      [1996, 2007, '#0B1F41', '#8B6F4E', '#111111', { m: '300 b10 c3', h: '368 b12 c3', col: 'b' }]],
    WPG: [[1973, 1990, '#0B3D91', '#FFFFFF', '#C8102E', { m: '300 c3 b6 c3', h: '364 c3 b6 c3', col: 'b', e: 'b', ey: 226, eb: 'c' }],
      [1991, 1996, '#0B3D91', '#FFFFFF', '#C8102E', { m: '300 b4 c3 b4', h: '364 b10 c2', col: 'c' }]],
  };
  const ANNEE_ACTUELLE = 2026;
  // Saison du milieu de la carrière d'un joueur avec l'équipe (année de fin de saison).
  const milieuCarriere = r => Math.round((r[2] + r[3]) / 2 + 0.5);
  // Sur un chandail foncé, la version du logo pour fond foncé (Logos/lnh/fonce/, ex. la feuille blanche des Leafs) ;
  // ces six logos n'en ont pas et gardent leur version normale.
  const SANS_FONCE = ['BOS_19341935-19391940', 'BOS_19401941-19471948', 'BOS_19481949', 'BOS_19491950-19941995', 'NYI_20102011-20162017', 'WSH_19951996-20062007'];
  const logoEpoque = (code, annee, fonce) => {
    const l = (LOGOS_LNH[code] || []).find(x => annee >= x[1] && annee <= x[2]);
    if(!l) return fonce ? 'Logos/lnh/fonce/' + code + '.svg' : logoSrc(code);
    return 'Logos/lnh/' + (fonce && !SANS_FONCE.includes(l[0]) ? 'fonce/' : '') + l[0] + '.svg';
  };
  function chandailEpoque(code, annee){
    const e = (EPOQUES[code] || []).find(x => annee >= x[0] && annee <= x[1]);
    const [corps, bandes, ligne] = e ? e.slice(2, 5) : CHANDAILS[code] || ['#1b1f24', '#FFFFFF', '#1b1f24'];
    const motif = e ? e[5] : MOTIFS[code] || MOTIF_PHOTO, teinte = { a: corps, b: bandes, c: ligne };
    return { corps, bandes, ligne, motif, logo: logoEpoque(code, annee, luminance(corps) < 150),
      poitrine: motif.p ? [motif.p[0], motif.p[1], teinte[motif.p[2]], teinte[motif.p[3]]] : null };
  }
  // Époques au choix (chandail personnalisé) : une par logo officiel, puis aujourd'hui. [année, libellé]
  const epoquesDe = code => [...(LOGOS_LNH[code] || []).map(l => [l[1], (l[1] - 1) + '-' + (l[2] === l[1] ? String(l[2]).slice(2) : l[2])]), [ANNEE_ACTUELLE, 'Aujourd’hui']];
  // Maquette : le choix du DG est gardé sur cet appareil (la vraie version l'enregistrera dans le Sheet).
  // { retire: n° dans RETIRES (-1 = personnalisé), joueur, numero, annee, vue: 'face' | 'dos' }. Les couleurs sont toujours celles du vrai
  // chandail de l'époque (celles d'anciennes sauvegardes sont ignorées).
  // Choix des DG : onglet CHANDAILS du Sheet (une ligne par équipe : Équipe | Choix JSON), visible par toute la ligue.
  let chandailsLigue = new Map();
  async function chargerChandails(){
    try{
      const t = await gvizTable('sheet=CHANDAILS');
      if(((t.cols || [])[0] || {}).label !== 'Équipe') return;   // onglet pas encore créé (gviz renvoie alors le 1er onglet)
      chandailsLigue = new Map(cellules(t).filter(l => /^[A-Z]{3}$/.test((l[0] || '').trim().toUpperCase())).map(l => {
        try{ return [l[0].trim().toUpperCase(), JSON.parse(l[1] || '{}') || {}]; }catch(e){ return [l[0].trim().toUpperCase(), {}]; }
      }));
    }catch(e){ /* pas de choix enregistrés : chandails par défaut */ }
  }
  function chandailDe(code){
    let perso = Object.assign({}, chandailsLigue.get(code) || {});
    if(perso.joueur != null && perso.retire == null) perso.retire = -1;   // ancien format : nom et numéro libres
    const liste = RETIRES[code] || [];
    // Un « autre joueur » saisi à la main qui est dans RETIRES (ajouté depuis) : rattaché à sa fiche, donc à sa vraie photo.
    const sansAccent = t => String(t).normalize('NFD').replace(/[̀-ͯ’'.\-\s]/g, '').toLowerCase();
    if(perso.retire === -1 && perso.joueur){ const i = liste.findIndex(x => sansAccent(x[0]) === sansAccent(perso.joueur)); if(i >= 0) perso.retire = i; }
    const r = perso.retire >= 0 ? liste[perso.retire] : perso.retire == null ? liste[0] : null;
    const annee = r ? milieuCarriere(r) : Number(perso.annee) || ANNEE_ACTUELLE;
    // Vue : de dos (nom et numéro) par défaut pour un joueur retiré, de face (logo) sinon.
    const vue = VUES_CHANDAIL[perso.vue] ? perso.vue : r ? 'dos' : 'face';
    return Object.assign(chandailEpoque(code, annee), { retire: r ? liste.indexOf(r) : -1, joueur: r ? r[0] : perso.joueur || '', numero: r ? r[1] : perso.numero || '', annee, vue });
  }
  const luminance = hex => { const [r, g, b] = canaux(hex); return r * 0.3 + g * 0.59 + b * 0.11; };
  // La tasse prend la couleur du chandail ; un chandail noir donne une tasse d'une couleur d'accent (pas le blanc).
  const couleurTasse = ch => luminance(ch.corps) >= 40 ? ch.corps : [ch.bandes, ch.ligne].find(c => luminance(c) >= 40 && luminance(c) < 225) || ch.corps;
  const SURFACES = {
    // Zone = l'intérieur du cadre (où la photo du dos remplace celle du fond).
    'o-ecusson': { sorte: 'tissu', zone: [12, 158, 208, 254],
      // Contour du chandail (manches comprises), relevé sur la photo ; en haut, le cintre en bois est exclu par sa teinte chaude.
      // Le chandail gris uni de la photo (face dans le fond, dos dans sa propre image) : son contour est détecté sur la
      // photo (tissu clair sur le casier sombre), dans cette enveloppe large qui écarte le crochet et les reflets du cadre.
      enveloppe: [[84, 203], [148, 203], [180, 222], [193, 248], [202, 300], [210, 350], [216, 396], [206, 404], [174, 414], [58, 414], [26, 404], [16, 396],
        [22, 350], [30, 300], [39, 248], [52, 222]],
      // Poitrine : axe x 116,5, sous la pointe du col en V (y 248), au-dessus de la bande de taille (y 366).
      logo: { cx: 116.5, cy: 294, larg: 60, haut: 60 },
      // Dos, aux proportions d'un chandail de la LNH, calées sur la largeur du dos (il pend, manches sur les côtés : 104 px
      // ≈ 76 cm) : chiffres de 25 cm (le minimum du règlement, ≈ 50 px), deux chiffres sur 60 % du dos ; lettres du nom
      // de 7 cm (≈ 13 px) en arc, à 4 cm sous le col (haut = y du haut des lettres) ; 5 px entre le nom et le numéro.
      dos: { nom: { cx: 116.5, haut: 225, cap: 15, larg: 96 }, numero: { cx: 116.5, cap: 50 }, ecart: 6 },
      // Numéros sur le haut des manches (vues de biais, donc écrasés).
      manches: [{ cx: 54, cy: 282, ecrase: 0.58 }, { cx: 181, cy: 282, ecrase: 0.58 }] },
    'o-tasse': { sorte: 'tasse', zone: [34, 672, 136, 96],
      // Corps x 73-166 (axe 119,5, rayon 46,5), y 680-764 ; l'anse, de profil à gauche, laisse voir le bois (exclu par sa clarté).
      // Haut et bas du corps : des ellipses vues d'en haut (y = base + creux · cos φ), plus basses au centre.
      haut: [676, 4], bas: [751, 13],
      anse: [[76, 683], [58, 686], [45, 696], [39, 712], [40, 733], [48, 747], [62, 753], [78, 753]],
      logo: { cx: 119.5, cy: 721, rayon: 46.5, larg: 60, haut: 46, texte: 'LNHQ' } },
  };
  const dansPoly = (p, x, y) => { let d = false; for(let i = 0, j = p.length - 1; i < p.length; j = i++){ if((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; } return d; };
  const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FOND = 'maquettes/bureau-dg-fond.webp?v=5';
  const chargerImage = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  const images = {};
  const imageDe = src => images[src] ||= chargerImage(src);
  const pixels = (img, x, y, w, h, W, H) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, x, y, w, h, 0, 0, W, H);
    return g.getImageData(0, 0, W, H);
  };
  // Échantillon bilinéaire (couleurs prémultipliées par l'alpha, pour éviter les franges sur les bords du logo).
  function echantillon(d, x, y){
    const { width: w, height: h, data } = d;
    if(x < 0 || y < 0 || x > w - 1 || y > h - 1) return [0, 0, 0, 0];
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1), fx = x - x0, fy = y - y0;
    const out = [0, 0, 0, 0];
    [[x0, y0, (1 - fx) * (1 - fy)], [x1, y0, fx * (1 - fy)], [x0, y1, (1 - fx) * fy], [x1, y1, fx * fy]].forEach(([u, v, p]) => {
      const i = (v * w + u) * 4, a = data[i + 3] / 255 * p;
      out[0] += data[i] * a; out[1] += data[i + 1] * a; out[2] += data[i + 2] * a; out[3] += a;
    });
    if(out[3] > 0){ out[0] /= out[3]; out[1] /= out[3]; out[2] /= out[3]; }
    return out;
  }
  // Flou rapide (boîte, deux passes) d'un tableau de luminance.
  function flou(L, w, h, r){
    const tmp = new Float32Array(L.length), out = new Float32Array(L.length);
    for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){ let s = 0, n = 0; for(let k = -r; k <= r; k++){ const u = x + k; if(u >= 0 && u < w){ s += L[y * w + u]; n++; } } tmp[y * w + x] = s / n; }
    for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){ let s = 0, n = 0; for(let k = -r; k <= r; k++){ const v = y + k; if(v >= 0 && v < h){ s += tmp[v * w + x]; n++; } } out[y * w + x] = s / n; }
    return out;
  }
  // Logo (et texte) à plat, à K fois la résolution de la photo, centré dans larg × haut (contain).
  // src : le logo (actuel, ou officiel d'une époque). Ses marges transparentes sont rognées (les logos d'époque de la LNH
  // sont centrés dans un cadre de 225 × 150) pour qu'il occupe toute la place prévue.
  async function logoAPlat(src, l, K, couleurTexte){
    const img = await chargerImage(src);
    const nw = img.naturalWidth || 300, nh = img.naturalHeight || 300;
    const t = Object.assign(document.createElement('canvas'), { width: nw * 2, height: nh * 2 }), tg = t.getContext('2d', { willReadFrequently: true });
    tg.drawImage(img, 0, 0, t.width, t.height);
    const a = tg.getImageData(0, 0, t.width, t.height).data;
    let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
    for(let y = 0; y < t.height; y++) for(let x = 0; x < t.width; x++) if(a[(y * t.width + x) * 4 + 3] > 8){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    if(x1 < 0){ x0 = 0; y0 = 0; x1 = t.width - 1; y1 = t.height - 1; }
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
    const W = Math.round(l.larg * K), H = Math.round(l.haut * K);
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    // Avec texte : le logo en haut (74 % de la hauteur), le mot en dessous.
    const hLogo = l.texte ? H * 0.74 : H;
    const ech = Math.min(W / sw, hLogo / sh), lw = sw * ech, lh = sh * ech;
    g.drawImage(t, x0, y0, sw, sh, (W - lw) / 2, (hLogo - lh) / 2, lw, lh);
    if(l.texte){
      await document.fonts.load('700 20px Oswald').catch(() => {});
      const taille = H * 0.22;
      g.font = `700 ${taille}px Oswald, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if('letterSpacing' in g) g.letterSpacing = (taille * 0.18) + 'px';
      g.fillStyle = couleurTexte;
      g.fillText(l.texte, W / 2, H - taille * 0.08);
    }
    return g.getImageData(0, 0, W, H);
  }
  /* Polices des numéros et des noms : la lettrage de la LNH est fait sur mesure (pas de police libre). Les plus proches :
     chiffres « bloc » à contre-formes carrées (Squada One), noms en capitales étroites (Saira Condensed) ; les Kings des
     années 1980 ont des chiffres et des lettres plus hauts et étroits (Saira Extra Condensed). */
  const POLICES = { bloc: ['Squada One', 400], etroit: ['Saira Condensed', 700], tresEtroit: ['Saira Extra Condensed', 700] };
  const police = (nom, taille) => { const [f, p] = POLICES[nom] || POLICES.bloc; return `${p} ${taille}px "${f}", Oswald, sans-serif`; };
  // Numéro à plat : chiffres de hauteur cap (px de l'image), avec liseré (contour, ou aucun si null).
  async function numeroAPlat(numero, cap, K, fond, contour, fonte = 'bloc'){
    await document.fonts.load(police(fonte, 40)).catch(() => {});
    const t = document.createElement('canvas').getContext('2d');
    t.font = police(fonte, 100); const m = t.measureText(numero), ratio = (m.actualBoundingBoxAscent || 72) / 100;
    const taille = cap * K / ratio, H = Math.round(cap * K * 1.3), trait = contour ? cap * K * 0.045 : 0;
    // Les chiffres « bloc » des chandails sont plus larges que la police : étirés de 25 % en largeur.
    const etire = fonte === 'bloc' ? 1.25 : 1;
    t.font = police(fonte, taille);
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(t.measureText(numero).width * etire + trait * 2 + 4), height: H }), g = c.getContext('2d', { willReadFrequently: true });
    g.scale(etire, 1);
    g.font = police(fonte, taille); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const y = (H + cap * K) / 2;
    if(contour){ g.lineJoin = 'round'; g.lineWidth = trait * 2 / etire; g.strokeStyle = contour; g.strokeText(numero, c.width / 2 / etire, y); }
    g.fillStyle = fond; g.fillText(numero, c.width / 2 / etire, y);
    return g.getImageData(0, 0, c.width, c.height);
  }
  // Nom du dos à plat : capitales en arc (bombé vers le haut), de hauteur cap (px de l'image), rapetissées pour tenir dans
  // larg, avec contour. Le canevas grandit pour les bouts de l'arc (plus bas que le milieu) : rien n'est coupé.
  // Rend { img, haut } : haut = du haut du canevas au haut des lettres du milieu (px de l'image).
  // arc : le nom est courbé (ex. Bruins d'aujourd'hui) ; sinon droit, comme sur la plupart des chandails d'époque.
  async function nomAPlat(nom, l, K, fond, contour, fonte = 'etroit', arc = false){
    await document.fonts.load(police(fonte, 40)).catch(() => {});
    const W = Math.round(l.larg * K), c = Object.assign(document.createElement('canvas'), { width: W, height: 10 });
    let g = c.getContext('2d', { willReadFrequently: true });
    g.font = police(fonte, 100);
    const ratio = (g.measureText('H').actualBoundingBoxAscent || 72) / 100;
    let taille = l.cap * K / ratio;
    const appliquer = () => { g.font = police(fonte, taille); };
    const largeurs = () => [...nom].map(x => g.measureText(x).width + taille * 0.06);
    appliquer();
    while(largeurs().reduce((s, x) => s + x, 0) > W * 0.92 && taille > l.cap * K / ratio * 0.55){ taille *= 0.95; appliquer(); }
    const lg = largeurs(), total = lg.reduce((s, x) => s + x, 0), R = arc ? W * 1.6 : W * 400;
    const marge = taille * 0.12, chute = R * (1 - Math.cos(total / 2 / R)), base = marge + taille * ratio;
    c.height = Math.ceil(base + chute + marge + taille * 0.05);
    g = c.getContext('2d', { willReadFrequently: true }); appliquer();
    const cy = base + R, H = c.height;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = taille * 0.07;
    // Deux passes : tous les contours, puis tous les pleins (une lettre ne mord pas sur la précédente).
    ['stroke', 'fill'].forEach(passe => {
      let a = -total / 2 / R;
      [...nom].forEach((x, k) => {
        const ang = a + lg[k] / 2 / R;
        g.save(); g.translate(W / 2 + R * Math.sin(ang), cy - R * Math.cos(ang)); g.rotate(ang);
        if(passe === 'stroke'){ if(contour){ g.strokeStyle = contour; g.strokeText(x, 0, 0); } } else { g.fillStyle = fond; g.fillText(x, 0, 0); }
        g.restore();
        a += lg[k] / R;
      });
    });
    return { img: g.getImageData(0, 0, W, H), haut: marge / K };
  }
  // cible : un autre élément où peindre (aperçu des 32 chandails), sans le placer dans la scène.
  async function peindreSurface(id, code, cible, chImpose){
    const box = cible || $(id), s = SURFACES[id], ch = chImpose || chandailDe(code);
    const cle = code + '|' + JSON.stringify(ch);
    if(box.dataset.cle === cle) return;
    box.dataset.cle = cle;
    const [zx, zy, zw, zh] = s.zone, K = 3, W = zw * K, H = zh * K;
    // Placé en cqw (1 px de l'image = 1/16,72 cqw), relatif à la zone parente quand elle a --x / --y.
    if(!cible) box.style.cssText = `left:calc(${zx / 16.72}cqw - var(--x, 0) * 1cqw); top:calc(${zy / 16.72}cqw - var(--y, 0) * 0.5628cqw); width:${zw / 16.72}cqw; height:${zh / 16.72}cqw;`;
    const tissu = s.sorte === 'tissu', tasse = couleurTasse(ch);
    const vue = tissu ? VUES_CHANDAIL[ch.vue] || VUES_CHANDAIL.face : null, dos = tissu && vue === VUES_CHANDAIL.dos;
    const source = vue || { src: FOND, dx: 0, dy: 0 };
    // Vraie photo du chandail retiré (de dos ou de face) : posée telle quelle dans le cadre, fondue sur 3 px aux bords.
    // Sans joueur : celle du chandail d'aujourd'hui, seulement sans numéro et à l'époque du logo actuel.
    const sansJoueur = !ch.joueur && !ch.numero && ch.logo === chandailEpoque(code, ANNEE_ACTUELLE).logo;
    const photoVraie = tissu && (ch.joueur || sansJoueur) && photoChandail(code, ch.joueur, dos);
    if(photoVraie){
      const img = await imageDe(photoVraie);
      if(box.dataset.cle !== cle) return;
      const p = pixels(img, zx, zy - 150, zw, zh, W, H), o = p.data;
      for(let py = 0; py < H; py++) for(let px = 0; px < W; px++){
        const iy = zy + py / K, ix = zx + px / K;
        o[(py * W + px) * 4 + 3] = 255 * lisse(0, 3, Math.min(ix - zx, zx + zw - ix, iy - zy, zy + zh - iy));
      }
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
      c.getContext('2d').putImageData(p, 0, 0);
      box.replaceChildren(c);
      if(!cible) plaqueRetire(ch);
      return;
    }
    /* Lettrage (numéros et nom) : couleurs relevées sur le vrai chandail de l'époque, dans le motif :
       num = « plein/liseré », nom = « plein » ou « plein/liseré » (a, b, c = couleurs du chandail, ou #hex ; liseré omis
       = aucun) ; fonte = clé de POLICES ; arc = nom courbé. Sans relevé : une couleur de l'équipe qui ressort sur le fond. */
    const mo = ch.motif || {}, ecart = (a, b) => Math.abs(luminance(a) - luminance(b));
    const teintes = { a: ch.corps, b: ch.bandes, c: ch.ligne };
    const lireCouleurs = t => t ? String(t).split('/').map(x => teintes[x] || (x.startsWith('#') ? x : null)) : null;
    const couleursSur = bg => {
      const plein = [ch.bandes, ch.corps, ch.ligne, '#FFFFFF', '#111111'].find(x => ecart(x, bg) > 70) || '#FFFFFF';
      return [plein, [ch.ligne, ch.bandes, ch.corps, '#FFFFFF', '#111111'].find(x => x !== plein && ecart(x, plein) > 45) || null];
    };
    const couleursNum = lireCouleurs(mo.num) || couleursSur(ch.corps), fonte = mo.fonte || 'bloc';
    // Avec une bande de poitrine à la hauteur des numéros, ils montent au-dessus d'elle.
    const manches = tissu ? s.manches.map(m => ch.poitrine && ch.poitrine[0] > m.cy - 12 ? Object.assign({}, m, { cy: Math.min(m.cy, ch.poitrine[0] - 12) }) : m) : [];
    // Dos : le nom (de famille) en arc et le numéro, à la place du logo. Les noms au dos ne sont obligatoires dans la LNH
    // que depuis 1977-1978 : avant, le numéro seul. Ni l'un ni l'autre ne chevauche le bas de l'empiècement.
    const nomDos = dos && ch.joueur && ch.annee >= 1978 ? (ch.joueur.split(' ').slice(1).join(' ') || ch.joueur).toLocaleUpperCase('fr-CA') : '';
    let posNom = null, posNumero = null, couleursNom = null;
    if(dos){
      // Bas de l'empiècement à l'écart dx de l'axe (il suit le haut du chandail, qui descend d'environ 0,24 px par px vers
      // les épaules) ; sur la largeur du nom (dx ≤ 50), il va de bas (plus haut) à lim (plus bas).
      const sd = s.dos, bord = dx => (mo.ey || 250) + 0.24 * dx + (mo.ek || 0) * dx + (mo.ec || 0) * dx * dx + (mo.eb ? 2.2 : 0);
      const bas = mo.e ? Math.min(bord(0), bord(50)) : 0, lim = mo.e ? Math.max(bord(0), bord(50)) : 0;
      const fondA = y => mo.e && y < bas ? teintes[mo.e] : ch.corps;
      let haut = sd.nom.haut;
      if(nomDos && mo.e && lim > haut - 2 && bas < haut + sd.nom.cap + 3) haut = lim + 5;
      posNom = { haut, cy: haut + sd.nom.cap / 2 };
      let hautN = nomDos ? haut + sd.nom.cap + sd.ecart : sd.nom.haut + 4;
      if(mo.e && lim > hautN - 3) hautN = Math.max(hautN, lim + 5);
      // Sans nom, avec une bande de poitrine (Canadiens), le numéro est centré sur la bande.
      if(!nomDos && ch.poitrine) hautN = (ch.poitrine[0] + ch.poitrine[1]) / 2 - sd.numero.cap / 2;
      posNumero = { cx: sd.numero.cx, cy: hautN + sd.numero.cap / 2, ecrase: 1 };
      couleursNom = lireCouleurs(mo.nom) || couleursSur(fondA(posNom.cy));
    }
    const [fond, plat, nomPlat, imgNumero, ...numeros] = await Promise.all([imageDe(source.src), logoAPlat(tissu ? ch.logo : logoSrc(code), s.logo, K, texteSur(tasse)),
      nomDos ? nomAPlat(nomDos, s.dos.nom, K, couleursNom[0], couleursNom[1] || null, mo.fonteNom || (fonte === 'tresEtroit' ? 'tresEtroit' : 'etroit'), !!mo.arc) : null,
      dos && ch.numero ? numeroAPlat(String(ch.numero), s.dos.numero.cap, K, couleursNum[0], couleursNum[1] || null, fonte) : null,
      ...(tissu && ch.numero ? manches.map(() => numeroAPlat(String(ch.numero), 13, K, couleursNum[0], couleursNum[1] || null, fonte)) : [])]);
    if(box.dataset.cle !== cle) return;
    // La photo : luminance brute (texture), fine (plis, reflets) et large (éclairage).
    const photo = pixels(fond, zx - source.dx, zy - source.dy, zw, zh, W, H), d = photo.data, L = new Float32Array(W * H);
    for(let i = 0; i < W * H; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const fin = flou(L, W, H, K), large = flou(L, W, H, 10 * K);
    const out = new ImageData(W, H), o = out.data;
    const corpsC = canaux(ch.corps), bandesC = canaux(ch.bandes), ligneC = canaux(ch.ligne), tasseC = canaux(tasse);
    // Teinte de la lumière : chaude sur la tasse (lampe du bureau) ; presque neutre sur le chandail, dont la photo grise porte
    // déjà l'éclairage (une teinte forte virerait les bleus au sarcelle et pousserait les orangés).
    const chaud = tissu ? [1, 1, 1] : [1, 0.93, 0.84];
    // Les couleurs du chandail restent celles du relevé (aucun ternissement : c'est l'éclairage de la photo qui les nuance).
    const terne = c => c;
    const poit = ch.poitrine, poitC = poit && canaux(poit[2]), bordC = poit && canaux(poit[3]);
    // Tissu : le chandail gris uni de la photo est repeint au motif de l'équipe ; ses plis et son éclairage viennent du
    // rapport entre chaque pixel et le gris moyen du tissu.
    let palette = null, motif = null, masque = null, encolure = null, gris = 1, hautCol = null, haut0 = 207;
    if(tissu){
      palette = { a: terne(corpsC), b: terne(bandesC), c: terne(ligneC) };
      // Contour : le tissu clair sur le casier sombre, dans l'enveloppe. Ouverture : une érosion (flou puis seuil haut)
      // efface les traits minces (fil du cintre, reflets), une dilatation (flou puis seuil bas) rend le bord un peu au-delà
      // du tissu gris (aucun liseré gris ne reste visible), puis le bord est adouci.
      const brut = new Float32Array(W * H);
      for(let py = 0; py < H; py++) for(let px = 0; px < W; px++){
        const i = py * W + px; brut[i] = dansPoly(s.enveloppe, zx + px / K, zy + py / K) ? lisse(45, 90, L[i]) : 0;
      }
      const erode = flou(brut, W, H, Math.round(K * 1.2));
      for(let i = 0; i < W * H; i++) erode[i] = lisse(0.6, 0.9, erode[i]);
      const dilate = flou(erode, W, H, Math.round(K * 1.6));
      for(let i = 0; i < W * H; i++) dilate[i] = lisse(0.03, 0.22, dilate[i]);
      masque = flou(dilate, W, H, Math.round(K * 0.4));
      // Haut du chandail, colonne par colonne (px de l'image) : l'empiècement le suit, donc il épouse le repli des épaules.
      // Au-delà des épaules (dx > 62), la manche pend : on prolonge la pente de l'épaule au lieu de suivre son bord.
      hautCol = new Float32Array(W).fill(NaN);
      for(let px = 0; px < W; px++) for(let py = 0; py < H; py++) if(masque[py * W + px] > 0.5){ hautCol[px] = zy + py / K; break; }
      // Le col et le crochet creusent le haut au centre : on y garde le haut des épaules (le plus haut sur ±32 px), puis on lisse.
      const xa = Math.round((116 - zx) * K), r32 = 32 * K;
      let plat = Infinity; for(let px = xa - r32; px <= xa + r32; px++) if(hautCol[px] < plat) plat = hautCol[px];
      for(let px = xa - r32; px <= xa + r32; px++) hautCol[px] = plat;
      const lisseCol = new Float32Array(W), r = 8 * K;
      for(let px = 0; px < W; px++){ let s = 0, n = 0; for(let k = -r; k <= r; k++){ const v = hautCol[px + k]; if(v === v && v !== undefined){ s += v; n++; } } lisseCol[px] = n ? s / n : NaN; }
      hautCol = lisseCol;
      haut0 = hautCol[xa];
      for(const sens of [-1, 1]){
        const xe = Math.round((116 + sens * 62 - zx) * K), xd = Math.round((116 + sens * 54 - zx) * K), pente = (hautCol[xe] - hautCol[xd]) / (8 * K);
        for(let px = xe + sens; px >= 0 && px < W; px += sens) hautCol[px] = hautCol[xe] + Math.abs(px - xe) * pente;
      }
      let somme = 0, n = 0;
      for(let i = 0; i < W * H; i++) if(masque[i] > 0.95){ somme += L[i]; n++; }
      gris = somme / (n || 1);
      if(vue.ouverture){
        const ouvert = new Float32Array(W * H);
        for(let py = 0; py < H; py++) for(let px = 0; px < W; px++) ouvert[py * W + px] = dansPoly(vue.ouverture, zx + px / K, zy + py / K) ? 1 : 0;
        encolure = flou(ouvert, W, H, Math.round(K * 0.5));
      }
      const mo = ch.motif;
      const [pente, ...chevron] = String(mo.v || '').trim().split(/\s+/);
      motif = { m: bandesMotif(mo.m), h: bandesMotif(mo.h), col: mo.col || 'b', e: mo.e || '', ey: mo.ey || 250, ek: mo.ek || 0, ec: mo.ec || 0, eb: mo.eb || '',
        v: mo.v ? { pente: Number(pente), b: bandesMotif(chevron.join(' ')) } : null };
    }
    // Couleur du motif au point (ix, iy) de l'image. Manches : à gauche de x 62 et à droite de x 169, sous l'épaule ;
    // leurs bandes descendent vers le corps (pente plus forte vers le poignet), mesurées au bord extérieur.
    const couleurMotif = (ix, iy) => {
      if(dansPoly(vue.col, ix, iy)) return palette[motif.col];                                 // col (en V de face, rond de dos)
      if(motif.e){                                                                             // empiècement : descend sur les épaules
        const dx = Math.abs(ix - 116), col = hautCol[Math.max(0, Math.min(W - 1, Math.round((ix - zx) * K)))];
        const lim = motif.ey + ((col || haut0) - haut0) + motif.ek * dx + motif.ec * dx * dx;
        if(iy < lim) return palette[motif.e];
        if(motif.eb && iy < lim + 2.2) return palette[motif.eb];                               // liséré sous l'empiècement
      }
      const gauche = ix < 62, droite = ix > 169;
      if((gauche || droite) && iy > 245){
        const k = 0.14 + 0.22 * Math.min(1, Math.max(0, (iy - 300) / 45));
        const v = gauche ? iy - k * (ix - 30) : iy - 3 - k * (205 - ix);
        const b = motif.m.find(([d, f]) => v >= d && v < f);
        return b ? palette[b[2]] : palette.a;
      }
      if(motif.v){
        const t = iy + motif.v.pente * Math.abs(ix - 116), bv = motif.v.b.find(([d, f]) => t >= d && t < f);
        if(bv) return palette[bv[2]];
      }
      if(poit && iy >= poit[0] && iy <= poit[1]) return iy < poit[0] + 2.2 || iy > poit[1] - 2.2 ? bordC : poitC;
      const b = motif.h.find(([d, f]) => iy >= d && iy < f);
      return b ? palette[b[2]] : palette.a;
    };
    // 1. Le support repeint (alpha = part repeinte ; le reste laisse voir la photo).
    for(let py = 0; py < H; py++) for(let px = 0; px < W; px++){
      const i = py * W + px, ix = zx + px / K, iy = zy + py / K;
      let w, rgb;
      if(tissu){
        // Dos : sa photo couvre toute la zone (fondue sur 3 px aux bords, dans le noir du cadre) ; de face, le fond suffit.
        const m = masque[i], bordZone = vue.opaque ? lisse(0, 3, Math.min(ix - zx, zx + zw - ix, iy - zy, zy + zh - iy)) : 0;
        w = Math.max(m, bordZone);
        if(w < 0.02) continue;
        // Plis et reflets : rapport au gris moyen du tissu ; un léger lustre sur les reflets (visible sur les tissus foncés).
        const r = Math.min(1.45, Math.max(0.12, L[i] / gris)), lustre = Math.max(0, r - 1.15) * 25;
        // Calibré : au gris moyen du tissu (r = 1), la couleur sort exacte ; plus sombre dans les plis, plus claire aux reflets.
        const ombre = Math.pow(r, 0.85);
        let tissuRgb = couleurMotif(ix, iy).map((c, k) => Math.min(255, c * ombre * chaud[k] + lustre));
        // Ouverture du V : le col arrière en haut, puis l'intérieur du dos, dans l'ombre.
        const ouvert = encolure ? encolure[i] : 0;
        if(ouvert > 0){
          const dedans = (iy < 213.5 ? palette[motif.col] : palette.a).map((c, k) => c * (iy < 213.5 ? 0.75 : 0.5 + 0.15 * lisse(214, 236, iy)) * ombre * chaud[k] + lustre * 0.5);
          tissuRgb = tissuRgb.map((c, k) => c * (1 - ouvert) + dedans[k] * ouvert);
        }
        rgb = m >= w ? tissuRgb : tissuRgb.map((c, k) => (c * m + d[i * 4 + k] * (w - m)) / w);
      }else{
        const sin = Math.max(-1, Math.min(1, (ix - s.logo.cx) / s.logo.rayon)), phi = Math.asin(sin), cosA = Math.cos(phi);
        const yH = s.haut[0] + s.haut[1] * cosA, yB = s.bas[0] + s.bas[1] * cosA;
        const corps = Math.abs((ix - s.logo.cx) / s.logo.rayon) < 1 && iy > yH && iy < yB;
        if(!corps && !dansPoly(s.anse, ix, iy)) continue;
        // Bords adoucis sur un pixel ; l'anse laisse voir le bois clair à travers (exclu par sa clarté).
        w = corps ? lisse(0, 1.2, iy - yH) * lisse(0, 1.2, yB - iy) * (1 - lisse(0.96, 1, Math.abs(sin))) : 1 - lisse(20, 38, L[i]);
        if(w < 0.02) continue;
        const diffus = corps ? (0.3 + 0.55 * Math.max(0, Math.cos(phi - 0.45))) * Math.pow(cosA, 0.3) : 0.5;
        const spec = Math.min(1, Math.max(0, L[i] - 8) / 75) * (corps ? 1 : 0.5);
        rgb = tasseC.map((c, k) => { const b = c * diffus * chaud[k]; return b + (255 - b) * spec; });
      }
      o[i * 4] = rgb[0]; o[i * 4 + 1] = rgb[1]; o[i * 4 + 2] = rgb[2]; o[i * 4 + 3] = w * 255;
    }
    // Pose une couleur (alpha a) par-dessus ce qui est déjà peint.
    const poser = (i, rgb, a) => {
      const fa = o[i * 4 + 3] / 255, na = a + fa * (1 - a);
      for(let k = 0; k < 3; k++) o[i * 4 + k] = (rgb[k] * a + o[i * 4 + k] * fa * (1 - a)) / (na || 1);
      o[i * 4 + 3] = na * 255;
    };
    const l = s.logo, x0 = Math.max(0, Math.floor((l.cx - l.larg / 2 - zx - 4) * K)), x1 = Math.min(W, Math.ceil((l.cx + l.larg / 2 - zx + 4) * K));
    const y0 = Math.max(0, Math.floor((l.cy - l.haut / 2 - zy - 6) * K)), y1 = Math.min(H, Math.ceil((l.cy + l.haut / 2 - zy + 6) * K));
    // Tissu : brodé (bord éclairé en haut, ombré en bas), ombre douce sur le tissu, trame ; les plis le décalent.
    const broder = (i, px, py, img, u, v, cx) => {
      const pli = Math.min(1.35, Math.max(0.7, fin[i] / (large[i] || 1)));
      const gx = px > 0 && px < W - 1 ? (fin[i + 1] - fin[i - 1]) / (large[i] || 1) : 0, gy = py > 0 && py < H - 1 ? (fin[i + W] - fin[i - W]) / (large[i] || 1) : 0;
      u += gx * 2.5 * K * cx; v += gy * 2.5 * K;
      const p = echantillon(img, u, v);
      // Même éclairage que le tissu (rapport au gris moyen) : les plis et les ombres passent sur l'écusson.
      let lum = Math.pow(Math.min(1.45, Math.max(0.3, L[i] / gris)), 0.85) * Math.pow(pli, 0.6);
      lum *= (1 - 0.15 * (echantillon(img, u, v - 0.8 * K)[3] - echantillon(img, u, v + 0.8 * K)[3])) * (1 + 0.04 * Math.sin((px + py) * 2.1));
      const ombre = echantillon(img, u - 0.4 * K, v - 1.2 * K)[3] * 0.25;
      if(p[3] < ombre) poser(i, [0, 0, 0], ombre - p[3]);
      if(p[3] > 0) poser(i, terne(p.slice(0, 3)).map((c, k) => Math.min(255, c * lum * chaud[k])), p[3]);
    };
    // 2. Le logo (et « LNHQ » sur la tasse) ; pas de logo au dos.
    if(!dos) for(let py = y0; py < y1; py++) for(let px = x0; px < x1; px++){
      const i = py * W + px, ix = zx + px / K, iy = zy + py / K;
      if(tissu){ broder(i, px, py, plat, (ix - l.cx + l.larg / 2) * K, (iy - l.cy + l.haut / 2) * K, 1); continue; }
      // Cylindre vu un peu de haut : x = axe + r·sin φ ; les lignes du logo s'arrondissent (b = 12 % du rayon).
      const sin = (ix - l.cx) / l.rayon;
      if(Math.abs(sin) > 0.97) continue;
      const phi = Math.asin(sin), cos = Math.cos(phi);
      const p = echantillon(plat, (phi * l.rayon + l.larg / 2) * K, (iy - l.cy + l.rayon * 0.12 * (1 - cos) + l.haut / 2) * K);
      if(p[3] <= 0) continue;
      // Lumière diffuse de l'avant-droite, bords assombris ; les reflets de la céramique passent par-dessus.
      const lum = (0.24 + 0.56 * Math.max(0, Math.cos(phi - 0.45))) * Math.pow(cos, 0.6), spec = Math.min(1, Math.max(0, fin[i] - 10) / 90);
      poser(i, p.slice(0, 3).map((c, k) => { const b = Math.min(255, c * lum * [1, 0.9, 0.76][k]); return b + (255 - b) * spec; }), p[3]);
    }
    // 3. Le numéro du chandail retiré sur les manches ; au dos, le nom et le grand numéro.
    const coudre = (img, m) => {
      const wN = img.width / K, hN = img.height / K;
      for(let py = Math.floor((m.cy - hN / 2 - zy - 2) * K); py < Math.ceil((m.cy + hN / 2 - zy + 2) * K); py++)
        for(let px = Math.floor((m.cx - wN * m.ecrase / 2 - zx - 2) * K); px < Math.ceil((m.cx + wN * m.ecrase / 2 - zx + 2) * K); px++){
          if(px < 0 || py < 0 || px >= W || py >= H) continue;
          const ix = zx + px / K, iy = zy + py / K;
          broder(py * W + px, px, py, img, ((ix - m.cx) / m.ecrase + wN / 2) * K, (iy - m.cy + hN / 2) * K, 1 / m.ecrase);
        }
    };
    numeros.forEach((img, n) => coudre(img, manches[n]));
    if(nomPlat) coudre(nomPlat.img, { cx: s.dos.nom.cx, cy: posNom.haut - nomPlat.haut + nomPlat.img.height / K / 2, ecrase: 1 });
    if(imgNumero) coudre(imgNumero, posNumero);
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    c.getContext('2d').putImageData(out, 0, 0);
    box.replaceChildren(c);
    if(tissu && !cible) plaqueRetire(ch);
  }
  // Aperçu des chandails pour valider couleurs, motifs et logos d'un coup d'œil : ?chandails=1 (le chandail affiché de chaque
  // équipe), ?chandails=actuels (les chandails d'aujourd'hui), ?chandails=tous (chaque joueur retiré, dans son chandail d'époque),
  // ?chandails=dos (les mêmes, de dos).
  async function apercuDesChandails(sorte){
    const fond = el('div', 'ch-apercu'), grille = el('div', 'ch-grille');
    fond.append(el('h2', null, sorte === 'tous' ? 'Tous les chandails retirés' : sorte === 'dos' ? 'Tous les chandails retirés, de dos' : sorte === 'actuels' ? 'Chandails actuels des 32 équipes' : 'Chandail du cadre de chaque équipe'), grille);
    const [zx, zy, zw, zh] = SURFACES['o-ecusson'].zone;
    const cartes = [];
    [...EQUIPES.keys()].sort().forEach(code => {
      const liste = sorte === 'tous' || sorte === 'dos' ? (RETIRES[code] || []).map(r => Object.assign(chandailEpoque(code, milieuCarriere(r)), { joueur: r[0], numero: r[1], annee: milieuCarriere(r), vue: sorte === 'dos' ? 'dos' : 'face' }))
        : sorte === 'actuels' ? [Object.assign(chandailEpoque(code, ANNEE_ACTUELLE), { joueur: '', numero: '', annee: ANNEE_ACTUELLE })] : [chandailDe(code)];
      liste.forEach(ch => cartes.push([code, ch]));
    });
    for(const [code, ch] of cartes){
      const carte = el('figure', 'ch-carte'), cadre = el('div', 'ch-cadre'), toile = el('div');
      cadre.style.aspectRatio = zw + ' / ' + zh;
      cadre.style.backgroundImage = `url("${FOND}")`;
      cadre.style.backgroundSize = (1672 / zw * 100) + '% auto';
      cadre.style.backgroundPosition = (zx / (1672 - zw) * 100) + '% ' + (zy / (941 - zh) * 100) + '%';
      cadre.append(toile);
      carte.append(cadre, el('figcaption', null, code + (ch.joueur ? ' · ' + ch.joueur + ' ' + ch.numero + ' · ' + (ch.annee - 1) + '-' + ch.annee : ' · ' + nom(code))));
      grille.append(carte);
    }
    document.body.append(fond);
    // Un à la fois : 150 chandails peints en même temps figeraient la page.
    for(let k = 0; k < cartes.length; k++) await sansErreur(peindreSurface('o-ecusson', cartes[k][0], grille.children[k].querySelector('.ch-cadre > div'), cartes[k][1]));
    fond.addEventListener('click', ev => { if(ev.target === fond) fond.remove(); });
  }
  // Plaque gravée au pied du cadre : le chandail retiré.
  function plaqueRetire(ch){
    const p = $('o-plaque');
    p.hidden = !ch.joueur && !ch.numero;
    p.replaceChildren(el('b', null, ch.numero ? 'Nº ' + ch.numero : ''), el('span', null, ch.joueur || ''));
  }

  /* ---------- Enveloppe : la feuille de match ---------- */
  // Le DG y trouve la vraie page de soumission (dg.lnhq.ca/resultat.html) en mode « feuille de match »,
  // avec le match en retard (ou celui de ce soir) déjà choisi.
  function feuilleMatch(){
    // Bureau d'une autre équipe : la feuille s'ouvre sans match choisi (l'outil propose les matchs du DG connecté).
    if(!peutJouer()) return ['Feuille de match', DG + 'resultat.html?feuille=1'];
    const m = retards()[0] || mesMatchs().find(x => !x.joue && x.date === AUJ);
    return ['Feuille de match', DG + avecEquipe('resultat.html?feuille=1' + (m ? '&match=' + encodeURIComponent(m.num) : ''))];
  }
  function apercuEnveloppe(box){
    const ret = peutJouer() ? retards() : [], pm = prochainMatch();
    box.closest('.bu-enveloppe').classList.toggle('retard', ret.length > 0);
    const versus = m => (m.v === equipe ? '@ ' : 'vs ') + adversaireDe(m);
    const sous = ret.length ? ret.length + ' match' + (ret.length > 1 ? 's' : '') + ' en retard · ' + versus(ret[0]) + ' (' + fMois.format(parse(ret[0].date)) + ')'
      : pm ? (pm.date === AUJ ? 'Ce soir' : fCourt.format(parse(pm.date))) + ' · ' + versus(pm) : '';
    const entete = el('span', 'env-entete');
    entete.append(Object.assign(el('img'), { src: LOGO_LIGUE, alt: '' }), el('span', null, 'LNHQ · Bureau de la ligue'));
    box.replaceChildren(entete, el('span', 'env-titre', peutJouer() ? 'Soumettre un résultat' : 'Feuille de match'), el('span', 'env-sous', sous));
    if(ret.length) box.append(el('span', 'env-tampon', 'En retard'));
  }
  // Public : la feuille du dernier match joué (les DG seuls soumettent).
  function zoomEnveloppe(){
    const dernier = mesMatchs().filter(x => x.joue).sort((a, b) => b.date.localeCompare(a.date) || Number(b.num) - Number(a.num))[0];
    if(dernier && resultats[dernier.num]){ matchZoom = dernier.num; return zoomMatch(); }
    return zoomConsole();
  }

  /* ---------- Écriteau : le nom du DG gravé dans le laiton ---------- */
  function apercuEcriteau(box){
    // La gravure rapetisse pour que le nom entier tienne sur la plaque (lettres capitales de Cinzel ≈ 0,72 em).
    const graver = dg => {
      const n = el('span', 'ecr-nom', dg || nom(equipe));
      n.style.fontSize = Math.min(0.86, 7.2 / (n.textContent.length * 0.72)).toFixed(3) + 'cqw';
      const blason = cote => Object.assign(el('img', 'ecr-blason ' + cote), { src: LOGO_LIGUE, alt: '' });
      box.replaceChildren(blason('g'), n, el('span', 'ecr-role', dg ? 'Directeur général · ' + nom(equipe) : 'Bureau du directeur général'), blason('d'));
    };
    graver('');
    unefois('dgs', () => gvizTable('sheet=DGs')).then(tab => {
      const c = cellules(tab).find(l => String(l[2] || '').trim().toUpperCase() === equipe) || [];
      graver(String(c[4] || '').trim());
    }).catch(() => {});
  }

  /* ---------- Journal : La Gazette LNHQ (rumeurs et marché des échanges) ----------
     Marché : onglet MARCHE (rempli par chaque DG sur dg.lnhq.ca/marche.html), lu par marche-donnees.js.
     Tant qu'aucune équipe n'a rien inscrit, la Gazette montre un exemple fictif (bien identifié). */
  const M = window.LNHQ_MARCHE;
  const RECHERCHES_EXEMPLE = [
    { pos: 'DD', role: 'top', ovMin: 80, n: '' }, { pos: 'C', style: 'fabricant', ageMax: 28, n: '' }, { pos: 'G', role: 'partant', ovMin: 82, n: 'Notre gardien se blesse trop souvent.' },
    { pos: 'AG', style: 'marqueur', contrat: 'expirant', n: '' }, { pos: 'CHOIX', n: 'Un choix de 1re ronde 2027' }, { pos: 'D', style: 'robuste', contrat: 'bas', n: '' },
    { pos: 'AD', role: 'top', tir: 'D', n: 'Pour compléter le 1er trio.' }, { pos: 'A', role: 'profondeur', contrat: 'bas', n: '' },
  ].map(r => Object.assign({ pos: '', role: '', style: '', tir: '', ovMin: 0, ageMax: 0, contrat: '', n: '' }, r));
  function exempleMarche(joueurs){
    const m = new Map(), rang = new Map(classement.map((t, i) => [t.code, i]));
    [...EQUIPES.keys()].filter(c => graine(c + 'gz') % 5 < 2).forEach(c => {
      const liste = joueurs.filter(j => j.equipe === c && !j.choix && !j.espoir).sort((a, b) => b.ov - a.ov);
      if(liste.length < 12) return;
      const g = graine(c + 'marche');
      const dispo = [liste[3 + g % 6], liste[9 + g % Math.max(1, liste.length - 10)]].filter(Boolean);
      const r = rang.get(c) ?? 16;
      m.set(c, { code: c, posture: r > 20 ? 'vendeur' : r < 8 ? 'acheteur' : 'neutre', note: '',
        disponibles: dispo.slice(0, 1 + g % 2).map((j, k) => ({ j: j.id, n: k ? '' : ['Ouvert à toute offre', 'Contre un choix de 1re ronde', 'Pour libérer de l’espace', ''][g % 4] })),
        recherches: [RECHERCHES_EXEMPLE[g % RECHERCHES_EXEMPLE.length]] });
    });
    return m;
  }
  const chargerGazette = () => unefois('gazette', async () => {
    const [marche, joueurs] = await Promise.all([M.chargerMarche(), M.chargerJoueurs()]);
    const parId = new Map(joueurs.filter(j => EQUIPES.has(j.equipe)).map(j => [j.id, j]));
    const exemple = !marche.size;
    return { marche: exemple ? exempleMarche([...parId.values()]) : marche, parId, exemple };
  });
  const rumeursDu = d => M.rumeurs(d.marche, d.parId, { nom, jour: AUJ, classement });
  const photoUne = async (j, cible, logoCode) => {
    const img = el('img');
    img.alt = '';
    if(j && !j.choix){
      const id = (await idsLnh([j.id])).get(j.id);
      if(id){ img.src = photoJoueur(id); img.onerror = () => { img.className = 'logo'; img.src = logoSrc(j.equipe); }; cible.replaceChildren(img); return; }
    }
    img.className = 'logo'; img.src = logoSrc(logoCode || equipe); cible.replaceChildren(img);
  };
  async function apercuJournal(){
    $('o-jr-titre').replaceChildren(document.createTextNode('La Gazette LNHQ'));
    const d = await chargerGazette(), r = rumeursDu(d)[0];
    $('o-jr-une').replaceChildren(el('span', null, r ? r.titre : 'Le marché est calme'));
    photoUne(r && r.joueur, $('o-jr-photo'), r ? r.equipes[0] : equipe);
  }

  function zoomJournal(){
    const page = el('article', 'gz');
    const tete = el('header', 'gz-tete');
    const jour = parse(AUJ).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    tete.append(el('div', 'gz-filet', 'Édition du ' + jour), el('h2', 'gz-titre', 'La Gazette LNHQ'), el('div', 'gz-filet', 'Rumeurs · Marché des échanges · Le journal des DG'));
    const corps = el('div', 'gz-corps');
    corps.append(el('p', 'ce-vide', 'Impression en cours…'));
    page.append(tete, corps);
    chargerGazette().then(d => remplirGazette(corps, d)).catch(e => { console.warn(e); corps.replaceChildren(el('p', 'ce-vide', 'La Gazette n’a pas été livrée ce matin. Réessaie plus tard.')); });
    return [page];
  }
  function remplirGazette(corps, d){
    const rum = rumeursDu(d), blocs = [];
    if(d.exemple) blocs.push(el('p', 'gz-fictif', 'Exemple fictif : aucune équipe n’a encore inscrit son marché. Chaque DG le remplit depuis son Espace DG, et les rumeurs s’écrivent toutes seules.'));
    // Le DG : son propre marché, et le bouton pour le mettre à jour.
    if(estDG()){
      const mien = d.exemple ? null : d.marche.get(equipe);
      const b = el('div', 'gz-mien');
      b.append(el('span', null, mien ? `Ton marché : ${mien.disponibles.length} joueur${mien.disponibles.length > 1 ? 's' : ''} disponible${mien.disponibles.length > 1 ? 's' : ''} · ${mien.recherches.length} recherché${mien.recherches.length > 1 ? 's' : ''}` : 'Tu n’as encore rien inscrit sur le marché.'));
      const maj = el('button', 'ce-bouton is-principal', 'Mettre à jour mon marché'); maj.type = 'button';
      maj.addEventListener('click', () => ouvrirZoom('ordinateur', maj, ['Marché des échanges', DG + 'marche.html']));
      b.append(maj);
      blocs.push(b);
    }
    // La une.
    if(rum[0]){
      const une = el('section', 'gz-une'), fig = el('figure', 'gz-photo'), txt = el('div');
      photoUne(rum[0].joueur, fig, rum[0].equipes[0]);
      const logos = el('div', 'gz-logos'); rum[0].equipes.forEach(c => logos.append(logo(c)));
      txt.append(el('span', 'gz-rubrique', 'Rumeur du jour'), el('h3', null, rum[0].titre), el('p', 'gz-chapeau', rum[0].texte), logos);
      une.append(fig, txt);
      blocs.push(une);
    }else blocs.push(el('p', 'ce-vide', 'Aucune rumeur pour l’instant : le marché est calme.'));
    // Les autres rumeurs, en colonnes de journal.
    if(rum.length > 1){
      const col = el('section', 'gz-rumeurs');
      col.append(el('h3', 'gz-section', 'Dans les coulisses'));
      rum.slice(1, 9).forEach(r => { const a = el('div', 'gz-breve'); a.append(el('h4', null, r.titre), el('p', null, r.texte)); col.append(a); });
      blocs.push(col);
    }
    // Mariages possibles : ce qu'une équipe cherche, une autre l'offre.
    const mar = M.mariages(d.marche, d.parId).slice(0, 6);
    if(mar.length){
      const s = el('section', 'gz-mariages');
      s.append(el('h3', 'gz-section', 'Mariages possibles'));
      mar.forEach(x => {
        const l = el('div', 'gz-mariage');
        l.append(logo(x.vendeur), el('span', 'gz-fleche', '→'), logo(x.acheteur));
        const t = el('span'); t.append(el('b', null, x.joueur.choix ? x.joueur.nom : x.joueur.nom + ' (' + M.poCourt(x.joueur.po) + ', ' + x.joueur.ov + ')'), document.createTextNode(` · ${nom(x.acheteur)} cherche : ${M.decrire(x.recherche, true)}`));
        l.append(t); s.append(l);
      });
      blocs.push(s);
    }
    // Le marché, équipe par équipe : disponibles et recherchés.
    const marche = el('section', 'gz-marche');
    marche.append(el('h3', 'gz-section', 'Le marché des échanges'));
    const grille = el('div', 'gz-equipes');
    [...d.marche.values()].sort((a, b) => nom(a.code).localeCompare(nom(b.code), 'fr')).forEach(e => {
      const c = el('div', 'gz-equipe' + (e.code === equipe ? ' mienne' : ''));
      const h = el('h4'); h.append(logo(e.code), el('span', null, nom(e.code)));
      if(e.posture) h.append(el('em', 'gz-posture ' + e.posture, M.libelle('posture', e.posture)));
      c.append(h);
      if(e.note) c.append(el('p', 'gz-note', '« ' + e.note + ' »'));
      if(e.disponibles.length){
        const ul = el('ul', 'gz-dispo');
        e.disponibles.forEach(x => {
          const j = d.parId.get(x.j), li = el('li');
          if(!j || j.equipe !== e.code) return;   // joueur parti depuis
          li.append(el('b', null, j.choix ? j.nom : j.nom), el('small', null, j.choix ? 'Choix de repêchage' : [M.poCourt(j.po), j.ov + ' OV', j.age + ' ans', M.millions(j.salaire), j.ans ? j.ans + ' an' + (j.ans > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')));
          if(x.n) li.append(el('i', null, x.n));
          ul.append(li);
        });
        c.append(el('span', 'gz-etiquette', 'Disponibles'), ul);
      }
      if(e.recherches.length){
        const ul = el('ul', 'gz-recherche');
        e.recherches.forEach(r => { const li = el('li'); li.append(el('b', null, M.decrire(r))); if(r.n) li.append(el('i', null, r.n)); ul.append(li); });
        c.append(el('span', 'gz-etiquette', 'Recherche'), ul);
      }
      grille.append(c);
    });
    if(!grille.children.length) grille.append(el('p', 'ce-vide', 'Aucune équipe sur le marché pour l’instant.'));
    marche.append(grille);
    blocs.push(marche);
    corps.replaceChildren(...blocs);
  }

  // Surfaces inclinées ou à plat dans l'image : leurs 4 coins (px de l'image, relatifs à leur zone),
  // dans l'ordre haut-gauche, haut-droite, bas-gauche, bas-droite.
  const PERSPECTIVES = {
    'o-depistage': [[2, 8], [201, 3], [20, 131], [229, 116]],     // tablette sur son support
    'o-cellulaire': [[0, 1], [72, 0], [18, 66], [110, 67]],       // téléphone à plat
    'o-align-g': [[163, 7], [346, 4], [42, 114], [315, 114]],     // cartable, page de gauche
    'o-align-d': [[367, 4], [559, 0], [330, 115], [563, 105]],    // cartable, page de droite
    'o-reglements': [[84, 32], [189, 28], [108, 56], [215, 52]],  // étiquette du cahier
    'o-enveloppe': [[2, 16], [207, 2], [20, 66], [240, 48]],      // enveloppe, devant le clavier
    'o-jr-titre': [[23, 16], [189, 12], [25, 30], [194, 25]],     // journal : bandeau du titre
    'o-jr-photo': [[33, 37], [102, 36], [53, 75], [124, 73]],     // journal : photo de la une
    'o-jr-une': [[108, 36], [201, 32], [114, 51], [210, 47]],     // journal : manchette
    'o-ecriteau': [[16, 9], [185, 8], [20, 48], [188, 46]],       // plaque de laiton de l'écriteau
    'o-cube': [[8, 8], [147, 8], [13, 76], [142, 76]],            // face du cube de pointage, par la fenêtre
  };
  function ajusterPerspectives(){
    const scene = $('scene');
    if(scene.hidden) return;
    const k = scene.clientWidth / 1672;
    Object.entries(PERSPECTIVES).forEach(([id, coins]) => {
      const n = $(id), w = n && n.offsetWidth, h = n && n.offsetHeight;
      if(!w || !h) return;
      const [[x0, y0], [x1, y1], [x3, y3], [x2, y2]] = coins.map(([x, y]) => [x * k, y * k]);
      // Homographie du carré unité vers le quadrilatère (0,0)→p0, (1,0)→p1, (1,1)→p2, (0,1)→p3.
      const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
      const den = dx1 * dy2 - dx2 * dy1;
      const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
      const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
      n.style.transform = `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
    });
  }
  new ResizeObserver(() => { ajusterPerspectives(); ajusterNoms(); }).observe($('scene'));
  // Filet de sécurité : certains navigateurs retardent l'observateur (onglet en arrière-plan) ; on recalcule aussi
  // au redimensionnement de la fenêtre et une fois les polices chargées.
  let attentePersp = 0;
  addEventListener('resize', () => { cancelAnimationFrame(attentePersp); attentePersp = requestAnimationFrame(() => { ajusterPerspectives(); ajusterNoms(); }); });
  document.fonts.ready.then(() => { ajusterPerspectives(); ajusterNoms(); });

  // Données de l'équipe : stats de la saison, joueurs sous contrat, espace sous le plafond.
  const chargerStats = () => unefois('stats', () => window.LNHQ_STATS_JOUEUR.charger());
  const chargerEspaces = () => unefois('espaces', () => LNHQ_ENCHERES.espacesPlafond().catch(() => ({})));
  const nombre = v => Number(String(v == null ? '' : v).replace(',', '.')) || 0;
  const nomCourt = n => { const v = n.indexOf(','); return v > 0 ? n.slice(v + 1).trim().charAt(0) + '. ' + n.slice(0, v).trim() : n; };
  const famille = n => { const v = n.indexOf(','); return v > 0 ? n.slice(0, v).trim() : n; };
  async function statsEquipe(){
    const { stats } = await chargerStats();
    const l = [...stats.values()].filter(j => j.equipe === equipe);
    return {
      patineurs: l.filter(j => !j.gardien).sort((a, b) => nombre(b.p) - nombre(a.p) || nombre(b.b) - nombre(a.b)),
      gardiens: l.filter(j => j.gardien).sort((a, b) => nombre(b.pj) - nombre(a.pj)),
    };
  }
  async function contratsEquipe(){
    const [joueurs, espaces] = await Promise.all([tousLesJoueurs(), chargerEspaces()]);
    const miens = joueurs.filter(j => j.equipe === equipe);
    const masse = miens.filter(j => !j.espoir).reduce((s, j) => s + j.salaire, 0);
    const espace = espaces[equipe] != null ? espaces[equipe] : null;
    return { miens, masse, espace, plafond: espace != null ? masse + espace : null };
  }

  // Règlements (onglet REGLEMENTS : A section, B titre, C texte, D visible). Les annexes A et B
  // donnent les paramètres et les dates importantes en lignes « **Libellé :** valeur ».
  const chargerReglements = () => unefois('reglements', async () => {
    const t = await gvizTable('sheet=REGLEMENTS');
    const articles = cellules(t).map(l => ({ section: l[0].trim(), titre: l[1].trim(), texte: l[2], visible: !/^(false|faux|non)$/i.test(l[3] || '') }))
      .filter(a => a.visible && a.section && (a.titre || a.texte));
    const annexe = lettre => {
      const a = articles.find(x => new RegExp('^ANNEXE ' + lettre + '\\b', 'i').test(x.section));
      return a ? [...a.texte.matchAll(/\*\*(.+?)\s*:\s*\*\*\s*(.+)/g)].map(m => ({ libelle: m[1].trim(), valeur: m[2].trim() })) : [];
    };
    return { articles: articles.filter(a => a.titre), parametres: annexe('A'), dates: annexe('B') };
  });
  // « 1er mars 2027 (22h) » → Date ; « À VENIR » → null.
  function dateFr(t){
    const m = /(\d{1,2})(?:er)?\s+([a-zéû]+)\s+(\d{4})/i.exec(t || '');
    const mois = m ? NOMS_MOIS.indexOf(m[2].toLowerCase()) : -1;
    return mois < 0 ? null : new Date(Number(m[3]), mois, Number(m[1]));
  }
  // Dates importantes (annexe B) et fin de la période de matchs en cours, avec le nombre de jours restants.
  async function datesImportantes(){
    const { dates } = await chargerReglements().catch(() => ({ dates: [] }));
    const l = dates.map(x => ({ libelle: x.libelle, valeur: x.valeur, date: dateFr(x.valeur) }));
    const per = periodeCourante();
    if(per) l.push({ libelle: 'Fin de la période ' + per.num, valeur: fJour.format(parse(per.fin)), date: parse(per.fin) });
    l.forEach(x => { x.jours = x.date ? ecartJours(AUJ, iso(x.date)) : null; });
    return l;
  }
  const dansJours = j => j === 0 ? 'aujourd’hui' : j === 1 ? 'demain' : 'dans ' + j + ' j';

  // Cube de pointage de l'aréna : le bouclier et la saison en cours.
  function apercuCube(box){
    const txt = el('span', 'cube-txt');
    txt.append(document.createTextNode('LNHQ'), el('small', null, 'Saison ' + saisonLigue()));
    box.replaceChildren(Object.assign(el('img', 'cube-logo'), { src: LOGO_LIGUE, alt: '' }), txt);
  }

  // Bandeau DEL : les 5 derniers résultats, ou tous ceux de la dernière soirée s'il y en a plus,
  // entrecoupés des annonces (décomptes, dernière annonce). Le contenu est doublé pour boucler sans saut.
  async function apercuDel(box){
    const tous = matchs.filter(m => m.joue).sort((a, b) => b.date.localeCompare(a.date) || Number(b.num) - Number(a.num));
    const soiree = tous.length ? tous.filter(m => m.date === tous[0].date).length : 0;
    const joues = tous.slice(0, Math.max(5, soiree)).reverse();
    const d = el('div', 'del-defile');
    const resultat = m => {
      const s = el('span', m.v === equipe || m.d === equipe ? 'mien' : '');
      const gv = m.bv > m.bd;
      const cote = (t, g) => g ? el('b', null, t) : document.createTextNode(t);
      const score = el('em'); score.append(cote(m.v + ' ' + m.bv, gv), document.createTextNode(' – '), cote(m.bd + ' ' + m.d, !gv));
      s.append(el('i', null, fMois.format(parse(m.date)).toUpperCase()), score);
      if(m.fin) s.append(el('i', null, R.FINS[m.fin] || m.fin));
      return s;
    };
    const dessiner = annonces => {
      const items = [];
      const pas = Math.max(2, Math.ceil(joues.length / Math.max(1, annonces.length)));
      joues.forEach((m, i) => { if(i % pas === 0 && annonces[i / pas]) items.push(annonces[i / pas]); items.push(m); });
      annonces.slice(Math.ceil(joues.length / pas)).forEach(a => items.push(a));
      if(!items.length) items.push('LNHQ · la saison commence bientôt');
      // Le bouclier de la ligue entre chaque nouvelle, comme sur le ruban d'un aréna.
      const rendu = () => items.flatMap(x => [Object.assign(el('img', 'del-logo'), { src: LOGO_LIGUE, alt: '' }), typeof x === 'string' ? el('span', 'annonce', x) : resultat(x)]);
      d.replaceChildren(...rendu(), ...rendu());
      d.style.setProperty('--duree', items.length * 4 + 's');
    };
    box.replaceChildren(d);
    dessiner([]);
    const [dates, [ann]] = await Promise.all([datesImportantes(), chargerFils().catch(() => [[]])]);
    const annonces = dates.filter(x => x.jours != null && x.jours >= 0).sort((a, b) => a.jours - b.jours)
      .map(x => '⏳ ' + x.libelle.toUpperCase() + ' ' + dansJours(x.jours).toUpperCase());
    if(ann[0]) annonces.push('📢 ' + ann[0].titre.toUpperCase());
    dessiner(annonces);
  }

  // Boucle de diapos : une minuterie par écran (remplacée à chaque rendu) ; elle s'arrête au survol.
  // Rend une fonction aller(sens) pour les boutons de page (qui relance la minuterie).
  const minuteries = {};
  function boucler(box, ms, auChangement){
    clearInterval(minuteries[box.id]);
    const diapos = [...box.querySelectorAll('.diapo')];
    if(!diapos.length) return () => {};
    let i = 0;
    const montrer = () => { diapos.forEach((d, k) => d.classList.toggle('actif', k === i)); if(auChangement) auChangement(i, diapos.length); };
    const demarrer = () => {
      clearInterval(minuteries[box.id]);
      if(diapos.length > 1) minuteries[box.id] = setInterval(() => {
        if(!box.isConnected){ clearInterval(minuteries[box.id]); return; }
        if(box.closest('.bu-objet:hover')) return;
        i = (i + 1) % diapos.length; montrer();
      }, ms);
    };
    montrer(); demarrer();
    return sens => { i = (i + sens + diapos.length) % diapos.length; montrer(); demarrer(); };
  }
  // Bouton de page dans un écran : ne doit pas ouvrir le zoom de l'objet.
  const boutonPage = (txt, etiquette, action) => {
    const b = el('button', 'ecr-nav', txt); b.type = 'button'; b.setAttribute('aria-label', etiquette);
    b.addEventListener('click', ev => { ev.stopPropagation(); action(); });
    return b;
  };
  const fiche = x => x ? `${x.v}-${x.d}-${x.dp}` : '0-0-0';
  const rangDe = (liste, code) => liste.findIndex(x => x.code === code) + 1;
  const ordinal = n => n === 1 ? '1er' : n + 'e';
  // Stats d'équipe de la ligue (écrans de fin de match), avec seulement les équipes qui ont joué.
  const dec = (v, n) => v.toFixed(n).replace('.', ',');
  const CATS_EQUIPE = [
    ['Attaque (B/PJ)', 'bpMoy', 1, v => dec(v, 2)],
    ['Défense (BC/PJ)', 'bcMoy', -1, v => dec(v, 2)],
    ['Avantage num.', 'anPct', 1, v => dec(v, 1) + '%'],
    ['Désavantage', 'dnPct', 1, v => dec(v, 1) + '%'],
    ['Tirs / match', 'tirsMoy', 1, v => dec(v, 1)],
    ['Mises au jeu', 'mjPct', 1, v => dec(v, 1) + '%'],
  ];
  const classerCat = (stats, cle, sens) => stats.filter(s => s.pj && s[cle] != null).sort((a, b) => sens * (b[cle] - a[cle]));
  // Les 5 derniers matchs de l'équipe (V, D, DP), du plus ancien au plus récent.
  const forme = () => {
    const f = el('div', 'forme');
    mesMatchs().filter(m => m.joue).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num)).slice(-5)
      .forEach(m => { const r = resultatPour(m); f.append(el('i', r, r === 'v' ? 'V' : r === 'p' ? 'DP' : 'D')); });
    return f;
  };

  // Écran vertical des stats : boucle sur meneurs de la ligue, meneurs de l'équipe, équipes de la ligue, mon équipe.
  async function apercuMeneurs(box){
    const tete = el('div', 'ecr-tete'), titre = el('span', null, 'Stats'), points = el('span', 'points');
    let aller = () => {};
    tete.append(titre, boutonPage('‹', 'Page précédente', () => aller(-1)), points, boutonPage('›', 'Page suivante', () => aller(1)));
    box.replaceChildren(tete);
    const { stats } = await chargerStats();
    const tous = [...stats.values()];
    const diapo = (nomDiapo, ...enfants) => { const d = el('div', 'diapo'); d.dataset.titre = nomDiapo; d.append(...enfants); return d; };
    const parPoints = (a, b) => nombre(b.p) - nombre(a.p) || nombre(b.b) - nombre(a.b);
    // Tableau compact : patineurs (B A PTS) puis gardiens (V MOY %ARR). Si une section est vide, pas d'en-tête orphelin.
    const tableauStats = (patineurs, gardiens, avecLogo) => {
      const wrap = el('div', 'men-corps');
      const nomJ = (j, rang) => {
        const td = el('td');
        td.append(el('span', 'men-rg' + (rang === 1 ? ' is-1' : ''), String(rang)));
        if(avecLogo) td.append(logo(j.equipe));
        td.append(el('span', 'men-nm', nomCourt(j.nom)));
        return td;
      };
      const t = el('table', 'men-table');
      if(patineurs.length){
        const th = el('tr', 'sep is-first');
        ['Patineurs', 'B', 'A', 'PTS'].forEach((c, k) => { const td = el('td', null, c); if(k) td.style.textAlign = 'right'; th.append(td); });
        t.append(th);
        patineurs.forEach((j, idx) => {
          const tr = el('tr', idx === 0 ? 'is-top' : '');
          tr.append(nomJ(j, idx + 1), el('td', null, j.b || '0'), el('td', null, j.a || '0'), el('td', 'pts', j.p || '0'));
          t.append(tr);
        });
      }
      if(gardiens.length){
        const sep = el('tr', 'sep' + (!patineurs.length ? ' is-first' : ''));
        ['Gardiens', 'V', 'MOY', '%ARR'].forEach((c, k) => { const td = el('td', null, c); if(k) td.style.textAlign = 'right'; sep.append(td); });
        t.append(sep);
        gardiens.forEach((j, idx) => {
          const tr = el('tr', idx === 0 ? 'is-top' : '');
          tr.append(nomJ(j, idx + 1), el('td', null, j.v || '0'), el('td', null, j.moy || '–'), el('td', 'pts', j.parr || '–'));
          t.append(tr);
        });
      }
      if(patineurs.length || gardiens.length) wrap.append(t);
      if(!patineurs.length){
        const note = el('div', 'men-vide-bloc');
        note.append(el('strong', null, 'Patineurs · en attente'), el('span', null, 'Aucune stat de patineur importée.'));
        wrap.append(note);
      }
      return wrap;
    };

    // 1. Ligue : meneurs (10 patineurs) et meilleurs gardiens (au moins 3 PJ)
    const glig = tous.filter(j => j.gardien && nombre(j.pj) >= 3).sort((a, b) => nombre(b.parr) - nombre(a.parr)).slice(0, 2);
    const d1 = diapo('Top Ligue', tableauStats(tous.filter(j => !j.gardien).sort(parPoints).slice(0, 10), glig, true));

    // 2. Équipe : meneurs et gardiens
    const { patineurs, gardiens } = await statsEquipe();
    const d2 = diapo(EQUIPES.get(equipe) ? 'Top ' + equipe : 'Meneurs', tableauStats(patineurs.slice(0, 10), gardiens.slice(0, 2), false));

    // 3. Ligue : équipes en tête de chaque catégorie
    const se = R.statsEquipes(resultats, [...EQUIPES.keys()]);
    const cats = el('ul', 'men-cats');
    const tetePts = classement[0];
    if(tetePts){ const li = el('li', 'is-top'); li.append(el('span', null, 'Points'), logo(tetePts.code), el('b', null, String(tetePts.pts))); cats.append(li); }
    CATS_EQUIPE.forEach(([lib, cle, sens, f]) => {
      const t = classerCat(se, cle, sens)[0];
      if(!t) return;
      const li = el('li'); li.append(el('span', null, lib), logo(t.code), el('b', null, f(t[cle]))); cats.append(li);
    });
    const d3 = diapo('Top Équipes', cats);

    // 4. Mon équipe : fiche, rang et rang dans chaque catégorie
    const moi = classement.find(x => x.code === equipe);
    const div = divisionDe(equipe), rangDiv = div ? rangDe(R.classement(resultats, div.equipes), equipe) : 0;
    const f = el('div', 'men-fiche');
    if(equipe) f.append(logo(equipe));
    f.append(el('b', null, fiche(moi)), el('small', null, (moi ? moi.pts : 0) + ' pts · ' + (rangDiv ? ordinal(rangDiv) + ' ' + div.nom.replace(/^Division\s+/i, '') : '') + ' · ' + ordinal(rangDe(classement, equipe) || classement.length) + ' ligue'), forme());
    const rangs = el('ul', 'men-cats rangs');
    const mes = se.find(s => s.code === equipe);
    CATS_EQUIPE.forEach(([lib, cle, sens, fmt]) => {
      if(!mes || mes[cle] == null) return;
      const rg = rangDe(classerCat(se, cle, sens), equipe);
      const li = el('li');
      const em = el('em', rg <= 5 ? 'is-haut' : rg >= 28 ? 'is-bas' : '', ordinal(rg));
      li.append(el('span', null, lib), el('b', null, fmt(mes[cle])), em);
      rangs.append(li);
    });
    const d4 = diapo(EQUIPES.get(equipe) ? 'Bilan ' + equipe : 'Équipe', f, rangs);

    box.append(d1, d2, d3, d4);
    aller = boucler(box, 10000, (i, n) => {
      titre.textContent = box.querySelectorAll('.diapo')[i].dataset.titre;
      points.replaceChildren(...Array.from({ length: n }, (_, k) => el('i', k === i ? 'actif' : '')));
    });
  }

  function divisionDe(code){ return R.CONFERENCES.flatMap(c => c.divisions).find(d => d.equipes.includes(code)); }

  // Fil de la ligue : annonces, nouvelles et transactions, du plus récent au plus ancien.
  const sansBalises = t => String(t || '').replace(/<[^>]+>/g, ' ').replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();
  const chargerFilTx = () => unefois('filTx', () => gvizTable('sheet=TRANSACTIONS').catch(() => ({ rows: [] })));
  async function filLigue(){
    const [[ann, nouv], tx] = await Promise.all([chargerFils(), chargerFilTx()]);
    const echanges = cellules(tx).map((l, i) => ({ type: 'transaction', date: dateGviz(tx.rows[i].c[0] && tx.rows[i].c[0].v), titre: l[3],
      details: (() => { try{ return JSON.parse(l[10] || '[]'); }catch(e){ return []; } })() })).filter(x => x.titre);
    return [...ann.map(x => Object.assign({}, x, { type: 'annonce' })), ...nouv.map(x => Object.assign({}, x, { type: 'nouvelle' })), ...echanges]
      .sort((a, b) => (b.date || 0) - (a.date || 0));
  }
  const CATS_FIL = { annonce: ['Annonce', '#e03131'], nouvelle: ['Nouvelle', '#1c7ed6'], transaction: ['Transaction', '#2b8a3e'] };
  // Numéros LNH (onglet IDS_LNH, « Nom, Prénom » → numéro) des joueurs demandés seulement, gardés en mémoire.
  const numerosLnh = new Map();
  async function idsLnh(noms){
    const manquants = [...new Set(noms)].filter(n => !numerosLnh.has(n) && !n.includes('"'));
    if(manquants.length){
      try{
        const t = await gvizTable('sheet=IDS_LNH&tq=' + encodeURIComponent('select A, B where ' + manquants.map(n => `A = "${n}"`).join(' or ')));
        cellules(t).forEach(l => { if(/^\d{6,8}$/.test(l[1])) numerosLnh.set(l[0], l[1]); });
      }catch(e){}
      manquants.forEach(n => { if(!numerosLnh.has(n)) numerosLnh.set(n, ''); });
    }
    return numerosLnh;
  }
  const photoJoueur = id => 'https://assets.nhle.com/mugs/nhl/latest/' + id + '.png';
  // Ce que chaque équipe reçoit dans une transaction.
  function recus(details){
    const parEquipe = new Map();
    details.forEach(m => { if(!m.vers) return; if(!parEquipe.has(m.vers)) parEquipe.set(m.vers, []); parEquipe.get(m.vers).push(m); });
    return [...parEquipe];
  }
  // Directs Twitch de la ligue. Test local seulement : ?direct=1 simule deux matchs en direct.
  async function directsLigue(){
    const d = await chargerDirect();
    let live = (d.chaines || []).filter(c => c.live && c.lnhq);
    if(!live.length && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('direct')){
      live = (d.chaines || []).slice(0, 2).map((c, i) => Object.assign({}, c, { live: true, lnhq: true, nom: c.chaine, titre: 'LNHQ · match de saison #' + (i + 1), spectateurs: 12 + i * 7,
        vignette: 'https://static-cdn.jtvnw.net/previews-ttv/live_user_' + c.chaine + '-640x360.jpg' }));
    }
    return live;
  }

  // Grand écran : LNHQ TV. Les matchs en direct sur Twitch ont priorité ; sinon le fil de la ligue en boucle.
  async function apercuTele(box){
    const tete = el('div', 'tv-bandeau');
    tete.append(Object.assign(el('img'), { src: 'logo-lnhq.png', alt: '' }), el('span', null, 'LNHQ TV'));
    box.replaceChildren(tete);
    const live = await directsLigue();
    if(live.length){
      clearInterval(minuteries[box.id]);
      tete.append(el('span', 'tv-direct', '● EN DIRECT'), el('small', null, live.length + ' match' + (live.length > 1 ? 's' : '')));
      const grille = el('div', 'tv-live'); grille.dataset.n = String(Math.min(4, live.length)); grille.style.setProperty('--n', Math.min(2, live.length));
      live.slice(0, 4).forEach(c => {
        const f = el('div', 'tv-flux');
        if(c.vignette) f.style.backgroundImage = `url("${c.vignette}${c.vignette.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 300000)}")`;
        const qui = el('div', 'tv-qui'); qui.append(logo(c.code), el('b', null, c.dg || c.nom || c.chaine), el('small', null, c.titre || ''));
        f.append(el('span', 'tv-direct', '● DIRECT'), el('span', 'tv-vues', '👁 ' + (c.spectateurs || 0)), qui);
        grille.append(f);
      });
      box.append(grille);
      return;
    }
    const fil = await filLigue();
    const txAffichees = fil.filter(x => x.type === 'transaction').slice(0, 8);
    const ids = await idsLnh(txAffichees.flatMap(x => x.details.map(m => m.joueur).filter(Boolean)));
    const diapoFil = x => {
      const [lib, coul] = CATS_FIL[x.type];
      const d = el('div', 'diapo tv-nouv');
      const cat = el('span', 'tv-cat', lib); cat.style.setProperty('--cat', coul);
      if(x.date) cat.append(el('small', null, fMois.format(x.date)));
      d.append(cat, el('h4', null, x.titre.replace(/^Transaction\s*:\s*/i, '')));
      if(x.type === 'transaction'){
        const ech = el('div', 'tv-echange'), equipes = recus(x.details).slice(0, 2);
        equipes.forEach(([code, l]) => {
          const c = el('div'), tetes = el('div', 'tv-tetes');
          l.filter(m => ids.get(m.joueur)).slice(0, 2).forEach(m => {
            const i = el('img'); i.src = photoJoueur(ids.get(m.joueur)); i.alt = ''; i.onerror = () => i.remove(); tetes.append(i);
          });
          c.append(logo(code), tetes, el('small', null, code + ' reçoit'), ...l.slice(0, 2).map(m => el('span', null, m.joueur ? prenomNom(m.joueur) + (m.po ? ' · ' + m.po : '') : (m.type || 'Choix'))));
          if(l.length > 2) c.append(el('span', null, '+ ' + (l.length - 2) + ' autre' + (l.length > 3 ? 's' : '')));
          ech.append(c);
        });
        const fili = el('div', 'tv-filigrane'); fili.append(...equipes.map(([code]) => logo(code)));
        d.append(ech, fili);
      }else{
        const t = sansBalises(x.texte);
        if(t) d.append(el('p', null, t.slice(0, 320)));
        if(x.photos && x.photos[0]){
          // Photo de l'article (Google Drive) en plein cadre ; introuvable, la diapo redevient texte seul.
          const ph = el('div', 'tv-photo'), i = el('img'); i.alt = '';
          i.onerror = () => { ph.remove(); d.classList.remove('a-photo'); };
          i.src = 'https://lh3.googleusercontent.com/d/' + x.photos[0] + '=w640';
          ph.append(i); d.prepend(ph); d.classList.add('a-photo');
        }
      }
      return d;
    };
    // Une colonne = son titre, ses boutons de page, sa boucle de diapos.
    const colonne = (id, titreCol, items, vide) => {
      const col = el('div', 'tv-col'); col.id = id;
      const pts = el('span', 'points'), tete = el('div', 'tv-col-tete');
      let aller = () => {};
      tete.append(el('span', null, titreCol), boutonPage('‹', 'Précédent', () => aller(-1)), pts, boutonPage('›', 'Suivant', () => aller(1)));
      tete.querySelector('.ecr-nav').style.marginLeft = 'auto';
      const diapos = el('div', 'tv-diapos');
      items.forEach(x => diapos.append(diapoFil(x)));
      if(!items.length){ const d = el('div', 'diapo tv-nouv'); d.append(el('h4', null, vide)); diapos.append(d); }
      col.append(tete, diapos);
      setTimeout(() => { aller = boucler(col, 9000, (i, n) => pts.replaceChildren(...Array.from({ length: n }, (_, k) => el('i', k === i ? 'actif' : '')))); });
      return col;
    };
    const cols = el('div', 'tv-colonnes');
    cols.append(colonne('tv-tx', '🔁 Transactions', txAffichees, 'Aucune transaction'),
      // Toujours les annonces d'abord (les plus récentes), puis les nouvelles.
      colonne('tv-ann', '📢 Annonces · nouvelles', [...fil.filter(x => x.type === 'annonce').slice(0, 4), ...fil.filter(x => x.type === 'nouvelle').slice(0, 5)], 'Rien de neuf'));
    clearInterval(minuteries[box.id]);
    box.append(cols);
  }

  // Tableau magnétique : trios, paires et gardien écrits au marqueur.
  async function chargerAlignement(){
    const A = window.LNHQ_ALIGNEMENT;
    if(!alignement || alignement.code !== equipe){
      const [joueurs, sauvegarde] = await Promise.all([A.chargerJoueurs(equipe), A.chargerSauvegarde(equipe)]);
      alignement = { code: equipe, compo: A.composer(joueurs, sauvegarde), choisie: '', modifie: sauvegarde ? sauvegarde.modifie : '' };
    }
    return alignement;
  }
  // Cartable : l'alignement au marqueur, les trios à gauche, la défense et les gardiens à droite.
  async function apercuCartable(gauche, droite){
    const { compo } = await chargerAlignement();
    const nomPlace = (id, cls) => { const j = compo.places[id]; return el('span', 'cart-nom' + (cls ? ' ' + cls : '') + (j ? '' : ' vide'), j ? j.famille : '—'); };
    const ligne = (n, ids, cls) => { const l = el('div', 'cart-ligne'); l.style.setProperty('--n', ids.length); l.append(el('i', null, n), ...ids.map(id => nomPlace(id, cls))); return l; };
    const titre = (t, s) => { const d = el('div', 'cart-titre'); d.append(el('span', null, t), el('small', null, s)); return d; };
    gauche.replaceChildren(titre('Attaquants', 'G · C · D'), ...[1, 2, 3, 4].map(n => ligne(String(n), ['A' + n + 'G', 'A' + n + 'C', 'A' + n + 'D'])));
    droite.replaceChildren(titre('Défense', 'G · D'), ...[1, 2, 3].map(n => ligne(String(n), ['D' + n + 'G', 'D' + n + 'D'], 'd')),
      titre('Gardiens', '1 · 2'), ligne('', ['G1', 'G2'], 'g'));
    document.fonts.ready.then(ajusterNoms);
  }
  // Même taille d'écriture pour tous les noms des deux pages : celle qui fait tenir la plupart des noms
  // (pas sous 0,7 cqw) ; un nom encore trop long à cette taille est écrit un peu plus petit, seul.
  // Recalculé quand la scène change de taille.
  function ajusterNoms(){
    const noms = [...document.querySelectorAll('.bu-page .cart-nom')];
    const besoin = n => {   // taille qui fait tenir ce nom dans sa case (largeur naturelle, 1 px de marge)
      n.style.fontSize = '';
      const dispo = n.clientWidth;
      if(!dispo) return 0.9;
      n.style.width = 'max-content';
      const t = Math.min(0.9, 0.9 * (dispo - 1) / n.offsetWidth);
      n.style.width = '';
      return t;
    };
    const tailles = noms.map(besoin);
    if(!tailles.length) return;
    const commune = Math.max(0.7, Math.min(...tailles));
    noms.forEach((n, k) => { n.style.fontSize = Math.min(commune, tailles[k]).toFixed(3) + 'cqw'; });
  }

  // Grand calendrier mural : le mois de l'équipe (scores, matchs à venir, retards) ; ‹ › change de mois en un clic.
  // Il partage son mois avec le calendrier en plein écran.
  function apercuCalendrier(box){
    if(!moisZoom) moisZoom = AUJ.slice(0, 7);
    const [a, m] = moisZoom.split('-').map(Number);
    const tete = el('div', 'gm-tete');
    const nav = (txt, sens, etiquette) => {
      const b = el('button', 'gm-nav', txt); b.type = 'button'; b.setAttribute('aria-label', etiquette);
      b.addEventListener('click', ev => { ev.stopPropagation(); const d = new Date(a, m - 1 + sens, 1); moisZoom = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); apercuCalendrier(box); });
      return b;
    };
    const duMois = mesMatchs().filter(x => x.date.startsWith(moisZoom));
    const joues = duMois.filter(x => x.joue);
    const v = joues.filter(x => resultatPour(x) === 'v').length, p = joues.filter(x => resultatPour(x) === 'p').length;
    // Bandeau vierge du calendrier : logo, ‹ mois ›, fiche du mois, puis les jours de la semaine.
    const ligneTitre = el('div', 'gm-titre');
    ligneTitre.append(logo(equipe), nav('‹', -1, 'Mois précédent'), el('b', null, NOM_MOIS_CAP(m - 1) + ' ' + a), nav('›', 1, 'Mois suivant'),
      el('small', null, joues.length ? `${v}-${joues.length - v - p}-${p} ce mois` : duMois.length + ' matchs'));
    const jours = el('div', 'gm-jours'); ['Sem.', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach(j => jours.append(el('span', null, j)));
    tete.append(ligneTitre, jours);
    const grille = el('div', 'gm-grille');
    // Chaque rangée commence par la semaine : fiche des matchs joués (V-D-DP), sinon nombre de matchs prévus.
    const cases = grilleMois(a, m - 1, true), premier = new Date(a, m - 1, 1);
    const debut = new Date(premier); debut.setDate(1 - (premier.getDay() + 6) % 7);
    cases.forEach((c, k) => {
      if(k % 7 === 0){
        const lun = new Date(debut); lun.setDate(debut.getDate() + k);
        const dim = new Date(lun); dim.setDate(lun.getDate() + 6);
        const sem = mesMatchs().filter(x => x.date >= iso(lun) && x.date <= iso(dim)), js = sem.filter(x => x.joue);
        const sv = js.filter(x => resultatPour(x) === 'v').length, sp = js.filter(x => resultatPour(x) === 'p').length;
        const s = el('div', 'gm-sem' + (AUJ >= iso(lun) && AUJ <= iso(dim) ? ' cours' : ''));
        s.append(el('small', null, fMois.format(lun)), el('b', null, js.length ? `${sv}-${js.length - sv - sp}-${sp}` : sem.length ? sem.length + ' m.' : '—'));
        grille.append(s);
      }
      c.classList.add('gm-case'); if(c.classList.contains('retard')) c.append(el('small', null, 'en retard')); grille.append(c);
    });
    const pied = el('div', 'gm-pied');
    pied.append(Object.assign(el('img'), { src: LOGO_LIGUE, alt: '' }), el('span', null, 'Calendrier officiel · Saison ' + saisonLigue()));
    box.replaceChildren(tete, grille, pied);
  }
  const NOM_MOIS_CAP = m => NOMS_MOIS[m].charAt(0).toUpperCase() + NOMS_MOIS[m].slice(1);

  // Calendrier du mois (zoom) : logo de l'adversaire et score au marqueur ; aujourd'hui encerclé ; retards surlignés.
  function grilleMois(annee, mois, grand){
    const premier = new Date(annee, mois, 1);
    const debut = new Date(premier); debut.setDate(1 - (premier.getDay() + 6) % 7);
    const parDate = new Map(mesMatchs().map(m => [m.date, m]));
    const cases = [];
    const nbSemaines = Math.ceil(((premier.getDay() + 6) % 7 + new Date(annee, mois + 1, 0).getDate()) / 7);
    for(let k = 0; k < nbSemaines * 7; k++){
      const d = new Date(debut); d.setDate(debut.getDate() + k);
      const cle = iso(d), m = parDate.get(cle);
      const c = el('div', grand ? '' : 'cal-case');
      if(d.getMonth() !== mois) c.classList.add('hors');
      if(cle === AUJ) c.classList.add('auj');
      c.append(el('i', null, String(d.getDate())));
      if(m){
        const adv = m.v === equipe ? m.d : m.v;
        c.append(logo(adv));
        if(m.joue){ const r = resultatPour(m); const pour = m.v === equipe ? m.bv : m.bd, contre = m.v === equipe ? m.bd : m.bv; c.append(el('b', r, pour + '-' + contre)); }
        else if(cle < AUJ) c.classList.add('retard');
        else if(grand) c.append(el('small', null, (m.v === equipe ? '@ ' : 'vs ') + heureTexte(m.heure)));
        c.title = fCourt.format(parse(m.date)) + ' · ' + (m.v === equipe ? '@ ' : 'vs ') + nom(adv) + (m.joue ? ' · voir le résultat' : ' · rapport de dépistage');
        c.dataset.num = m.num;
      }
      cases.push(c);
    }
    return cases;
  }

  // Cahier des règlements : étiquette de la couverture (règlement du jour). Les annonces et
  // nouvelles passent à la télé, les décomptes au bandeau.
  const reglementDuJour = articles => articles.length ? articles[Math.floor(parse(AUJ).getTime() / 864e5) % articles.length] : null;
  async function apercuReglements(box){
    box.replaceChildren(el('b', null, 'Règlements'));
    const { articles } = await chargerReglements();
    const r = reglementDuJour(articles);
    if(r) box.append(el('small', null, 'Du jour : ' + r.titre.charAt(0) + r.titre.slice(1).toLowerCase()));
    ajusterPerspectives();
  }

  // Dépistage : le prochain adversaire (ou celui d'un match en retard) comparé à nous.
  const adversaireDe = m => m.v === equipe ? m.d : m.v;
  const prochainsAdversaires = () => [...retards(), ...mesMatchs().filter(m => !m.joue && m.date >= AUJ).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num))];
  // Part (0-100) de la barre qui revient à « nous » : plus grande quand on est meilleur.
  const partNous = (nous, eux, sens) => { if(nous == null || eux == null || nous + eux === 0) return 50; return 100 * (sens > 0 ? nous : eux) / (nous + eux); };
  /* ---------- Dépistage : analyse de l'adversaire ----------
     Stats d'équipe des écrans de fin de match, plus des stats dérivées (% de tirs, % d'arrêts, PDO,
     part des tirs, possession) ; chaque catégorie est classée dans la ligue. */
  const signe = (v, n) => (v > 0 ? '+' : v < 0 ? '−' : '') + dec(Math.abs(v), n);
  const pct = v => dec(v, 1) + '%';
  const DEP_CATS = [
    // [libellé, clé, sens (1 = plus haut est mieux), format, nom court pour les forces et faiblesses]
    ['Différentiel / PJ', 'diffMoy', 1, v => signe(v, 2), 'Différentiel'],
    ['Buts pour / PJ', 'bpMoy', 1, v => dec(v, 2), 'Attaque'],
    ['Buts contre / PJ', 'bcMoy', -1, v => dec(v, 2), 'Défense'],
    ['% de tirs', 'tirPct', 1, pct, 'Finition'],
    ['% d’arrêts', 'arrPct', 1, pct, 'Gardiens'],
    ['PDO (chance)', 'pdo', 1, v => dec(v, 1), ''],
    ['Part des tirs', 'partTirs', 1, pct, 'Contrôle des tirs'],
    ['Tirs / PJ', 'tirsMoy', 1, v => dec(v, 1), 'Volume de tirs'],
    ['Tirs accordés / PJ', 'tirsContreMoy', -1, v => dec(v, 1), 'Tirs accordés'],
    ['Possession', 'possession', 1, pct, 'Possession'],
    ['Avantage numérique', 'anPct', 1, pct, 'Avantage num.'],
    ['Désavantage', 'dnPct', 1, pct, 'Désavantage'],
    ['Mises au jeu', 'mjPct', 1, pct, 'Mises au jeu'],
    ['Passes réussies', 'passesMoy', 1, pct, 'Passes'],
    ['Mises en échec / PJ', 'misesMoy', 1, v => dec(v, 1), 'Robustesse'],
    ['Pénalités (min/PJ)', 'penalitesMoy', -1, v => dec(v, 1), 'Discipline'],
  ];
  function statsLigue(){
    return R.statsEquipes(resultats, [...EQUIPES.keys()]).map(s => {
      const tirPct = s.tirsMoy ? 100 * s.bpMoy / s.tirsMoy : null, arrPct = s.tirsContreMoy ? 100 * (1 - s.bcMoy / s.tirsContreMoy) : null;
      return Object.assign(s, { diffMoy: s.pj ? s.bpMoy - s.bcMoy : null, tirPct, arrPct, pdo: tirPct != null && arrPct != null ? tirPct + arrPct : null,
        partTirs: s.tirsMoy && s.tirsContreMoy ? 100 * s.tirsMoy / (s.tirsMoy + s.tirsContreMoy) : null,
        possession: s.attaqueMoy && s.defenseMoy ? 100 * s.attaqueMoy / (s.attaqueMoy + s.defenseMoy) : null });
    });
  }
  // Rang d'une équipe dans une catégorie : { rang, n, val, p } (p = 1 pour le 1er, 0 pour le dernier).
  function rangCat(se, code, cle, sens){
    const liste = classerCat(se, cle, sens), rang = rangDe(liste, code);
    if(!rang) return null;
    return { rang, n: liste.length, val: liste[rang - 1][cle], p: liste.length > 1 ? (liste.length - rang) / (liste.length - 1) : 0.5 };
  }
  // Forces = premier quart de la ligue, faiblesses = dernier quart (le PDO, surtout de la chance, est exclu).
  function forcesFaiblesses(se, code){
    const l = DEP_CATS.filter(c => c[4]).map(([, cle, sens, f, court]) => { const r = rangCat(se, code, cle, sens); return r && Object.assign(r, { court, texte: f(r.val) }); }).filter(Boolean);
    const quart = x => Math.max(1, Math.ceil(x.n / 4));
    return { forces: l.filter(x => x.n > 3 && x.rang <= quart(x)).sort((a, b) => a.rang - b.rang).slice(0, 4),
      faiblesses: l.filter(x => x.n > 3 && x.rang > x.n - quart(x)).sort((a, b) => b.rang - a.rang).slice(0, 4) };
  }
  // Clés du match : notre point fort contre leur point faible, et l'inverse.
  const DUELS_DEP = [
    ['bpMoy', 1, 'Notre attaque', 'bcMoy', -1, 'leur défense'], ['bcMoy', -1, 'Notre défense', 'bpMoy', 1, 'leur attaque'],
    ['anPct', 1, 'Notre avantage num.', 'dnPct', 1, 'leur désavantage'], ['dnPct', 1, 'Notre désavantage', 'anPct', 1, 'leur avantage num.'],
    ['tirPct', 1, 'Notre finition', 'arrPct', 1, 'leurs gardiens'], ['arrPct', 1, 'Nos gardiens', 'tirPct', 1, 'leur finition'],
    ['tirsMoy', 1, 'Notre volume de tirs', 'tirsContreMoy', -1, 'leurs tirs accordés'], ['mjPct', 1, 'Nos mises au jeu', 'mjPct', 1, 'les leurs'],
    ['penalitesMoy', -1, 'Notre discipline', 'anPct', 1, 'leur avantage num.'],
  ];
  function clesDuMatch(se, adv){
    return DUELS_DEP.map(([cN, sN, libN, cE, sE, libE]) => {
      const a = rangCat(se, equipe, cN, sN), b = rangCat(se, adv, cE, sE);
      return a && b && a.n > 3 ? { ecart: a.p - b.p, texte: libN + ' (' + ordinal(a.rang) + ') contre ' + libE + ' (' + ordinal(b.rang) + ')' } : null;
    }).filter(Boolean).sort((x, y) => y.ecart - x.ecart);
  }
  // Matchs joués d'une équipe, du plus ancien au plus récent, de son point de vue.
  function matchsDe(code){
    return matchs.filter(x => x.joue && (x.v === code || x.d === code)).sort((a, b) => a.date.localeCompare(b.date) || Number(a.num) - Number(b.num)).map(x => {
      const i = x.v === code ? 0 : 1, pour = i ? x.bd : x.bv, contre = i ? x.bv : x.bd, st = (resultats[x.num] || {}).stats || {};
      const tirs = parseFloat((st.tirs || [])[i]), tirsC = parseFloat((st.tirs || [])[1 - i]);
      return { x, pour, contre, r: pour > contre ? 'v' : x.fin ? 'p' : 'd', adv: i ? x.v : x.d, dom: !!i, tirs: isNaN(tirs) ? null : tirs, tirsC: isNaN(tirsC) ? null : tirsC };
    });
  }
  const moyenne = (l, f) => { const v = l.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const fiche3 = l => l.filter(g => g.r === 'v').length + '-' + l.filter(g => g.r === 'd').length + '-' + l.filter(g => g.r === 'p').length;
  function serieEnCours(l){
    if(!l.length) return '';
    const gagne = l[l.length - 1].r === 'v';
    let n = 0; for(let k = l.length - 1; k >= 0 && (l[k].r === 'v') === gagne; k--) n++;
    return gagne ? (n > 1 ? n + ' victoires de suite' : '1 victoire') : (n > 1 ? n + ' matchs sans victoire' : '1 défaite');
  }

  async function apercuDepistage(box){
    const m = prochainsAdversaires()[0];
    const tete = el('div', 'dep-tete'); tete.append(el('span', null, 'Dépistage'), el('small', null, m ? (m.date < AUJ ? 'match en retard' : 'prochain adversaire') : ''));
    if(!m){ box.replaceChildren(tete, el('div', 'dep-adv', 'Plus de match à venir.')); return; }
    const adv = adversaireDe(m), t = classement.find(x => x.code === adv);
    const id = el('div', 'dep-adv'); const quand = m.date === AUJ ? 'ce soir' : fCourt.format(parse(m.date));
    // Leur forme : les 5 derniers matchs en pastilles.
    const forme5 = el('span', 'dep-forme'); matchsDe(adv).slice(-5).forEach(g => forme5.append(el('i', g.r)));
    const sous = el('small', null, fiche(t) + ' · ' + quand + (m.v === equipe ? ' @' : ' vs')); sous.append(forme5);
    id.append(logo(adv), el('b', null, nom(adv)), sous);
    const se = statsLigue();
    const nous = se.find(s => s.code === equipe) || {}, eux = se.find(s => s.code === adv) || {};
    const barres = el('div', 'dep-barres');
    [['Attaque', 'bpMoy', 1, v => dec(v, 2)], ['Défense', 'bcMoy', -1, v => dec(v, 2)], ['Part tirs', 'partTirs', 1, v => dec(v, 0) + '%'], ['Avantage', 'anPct', 1, v => dec(v, 1) + '%'], ['Désav.', 'dnPct', 1, v => dec(v, 1) + '%']].forEach(([lib, cle, sens, f]) => {
      const a = nous[cle], b = eux[cle];
      const r = el('div', 'dep-barre'), i = el('i'); i.style.setProperty('--p', partNous(a, b, sens).toFixed(0));
      const ecart = a != null && b != null ? sens * (a - b) : 0;
      r.append(el('span', null, lib), el('b', ecart > 0 ? 'mieux' : '', a != null ? f(a) : '–'), i, el('b', ecart < 0 ? 'mieux' : '', b != null ? f(b) : '–'));
      barres.append(r);
    });
    // Leur meilleure force et leur pire faiblesse.
    const ff = forcesFaiblesses(se, adv), pied = el('div', 'dep-pied');
    if(ff.forces[0]) pied.append(el('span', 'force', '▲ ' + ff.forces[0].court + ' ' + ordinal(ff.forces[0].rang)));
    if(ff.faiblesses[0]) pied.append(el('span', 'faible', '▼ ' + ff.faiblesses[0].court + ' ' + ordinal(ff.faiblesses[0].rang)));
    box.replaceChildren(tete, id, barres, pied);
  }

  // Courriels du DG (exemples tirés des vraies données).
  // Vraies offres reçues qui attendent la réponse du DG (outil Transactions, /api/transactions), lues une fois.
  let offresRecues = [];
  const chargerOffres = () => unefois('offres', () => fetch('/api/transactions', { cache: 'no-store' }).then(r => r.json())
    .then(r => (offresRecues = r && r.ok ? (r.transactions || []).filter(t => t.statut === 'En attente' && (t.equipes || []).includes(equipe) && t.par !== equipe && !(t.acceptees || []).includes(equipe)) : []))
    .catch(() => (offresRecues = [])));
  function courriels(){
    const l = [];
    offresRecues.forEach(t => l.push({ de: t.par, titre: 'Offre de transaction — ' + nom(t.par), apercu: 'Une offre t’attend : réponds-y dans l’outil Transactions.', type: 'offre', nonlu: true }));
    retards().forEach(m => l.push({ de: m.v === equipe ? m.d : m.v, titre: 'Match en retard — ' + fCourt.format(parse(m.date)), apercu: (m.v === equipe ? '@ ' : 'vs ') + nom(m.v === equipe ? m.d : m.v) + ' : résultat à soumettre.', type: 'retard', nonlu: true, num: m.num }));
    const per = periodeCourante();
    if(per && !declaration(equipe, per.num)) l.push({ de: 'LNHQ', titre: 'Rappel — 2e gardien, période ' + per.num, apercu: 'Aucun match déclaré pour la période (fin le ' + fMois.format(parse(per.fin)) + ').', type: 'gardien', nonlu: true });
    return l;
  }
  const APPS_REMPLACANT = [
    ['resultat.html', 'i:soumettre', 'Résultat'], ['gardien.html', 'i:gardien', '2e gardien'],
    ['alignement.html', 'i:alignement', 'Alignement'], ['ratings.html', 'i:ratings', 'Ratings'],
  ];
  function apercuOrdinateur(box){
    if(!peutJouer()){
      const v = el('div', 'verrou');
      const h = new Date();
      v.append(logo(equipe), el('b', null, String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0')), el('small', null, '🔒 Bureau de ' + nom(equipe) + ' · verrouillé'));
      box.replaceChildren(v);
      return;
    }
    // Le bureau de l'Espace DG : les boutons de dg.lnhq.ca, chacun ouvre sa page dans le panneau ;
    // en mode remplaçant, seuls les outils autorisés (Résultat, 2e gardien, Alignement, Ratings) apparaissent.
    const os = el('div', 'os');
    const barre = el('div', 'os-barre'), h = new Date();
    barre.append(Object.assign(el('img', 'os-ligue'), { src: LOGO_LIGUE, alt: 'LNHQ' }), logo(equipe),
      el('b', null, (estRemplacant() ? 'Remplaçant · ' : 'Espace DG · ') + nom(equipe)));
    if(estAdmin){
      const adm = el('button', 'os-admin'); adm.type = 'button'; adm.title = 'Administration'; adm.dataset.app = 'admin.html';
      adm.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L4.5 5.8v5.5c0 4.9 3.2 9.4 7.5 10.7 4.3-1.3 7.5-5.8 7.5-10.7V5.8L12 2.5z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Admin</span>';
      const pa = el('i', 'os-pastille'); pa.hidden = true; adm.append(pa);
      adm.addEventListener('click', ev => { ev.stopPropagation(); ouvrirZoom('ordinateur', adm, ['Administration', DG + 'admin.html']); });
      barre.append(adm);
    }
    barre.append(el('span', 'os-heure', String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0')));
    const grille = el('div', 'os-apps');
    const pastilles = {};
    (estRemplacant() ? APPS_REMPLACANT : APPS_DG).forEach(([page, icone, titre]) => {
      const b = el('button', 'os-app'); b.type = 'button'; b.title = titre; b.dataset.app = page;
      const p = el('i', 'os-pastille'); p.hidden = true; pastilles[page] = p;
      const ic = el('span', 'os-icone');
      if(String(icone).startsWith('i:')){
        const im = el('img'); im.src = 'maquettes/icones/' + icone.slice(2) + '.webp'; im.alt = ''; im.decoding = 'async';
        ic.classList.add('is-img'); ic.append(im);
      }else ic.textContent = icone;
      b.append(ic, el('b', null, titre), p);
      b.addEventListener('click', ev => { ev.stopPropagation(); page === 'profil.html' ? ouvrirZoom('fiche', b) : ouvrirZoom('ordinateur', b, [titre, DG + avecEquipe(page)]); });
      grille.append(b);
    });
    os.append(barre, grille);
    box.replaceChildren(os);
    majAdmin();
    alertesDG().then(l => {
      const parPage = { console: 'resultat.html', postit: 'gardien.html', agents: 'encheres.html', ordinateur: 'transactions.html' };
      l.forEach(a => { const p = pastilles[parPage[a.objet]]; if(p){ p.hidden = false; p.textContent = String((Number(p.textContent) || 0) + 1); } });
    });
  }
  // Boutons de l'accueil de dg.lnhq.ca (4 × 2 sur le moniteur, mêmes icônes illustrées que le mobile).
  const APPS_DG = [
    ['resultat.html', 'i:soumettre', 'Résultat'], ['gardien.html', 'i:gardien', '2e gardien'], ['alignement.html', 'i:alignement', 'Alignement'], ['encheres.html', 'i:encheres', 'Enchères'],
    ['transactions.html', 'i:transactions', 'Transactions'], ['ratings.html', 'i:ratings', 'Ratings'], ['profil.html', 'i:profil', 'Ma fiche DG'], ['publier.html', 'i:publier', 'Publier'],
  ];

  // Administration (admins seulement) : ajoutée par /api/moi ; en test local, ?admin pour la voir.
  let estAdmin = false;
  function ajouterAdmin(){
    if(estAdmin) return;
    estAdmin = true;
    if(!APPS_MOBILE_DG.some(a => a[0] === 'admin.html')) APPS_MOBILE_DG.push(['admin.html', '🛡️', 'Admin', '#c92a2a']);
    if($('o-ordinateur') && $('o-ordinateur').querySelector('.os')) apercuOrdinateur($('o-ordinateur'));
    // Ce qui attend un admin (demandes d'accès, transactions à approuver, tirages) : le bouton Admin clignote.
    const lire = () => fetch('/api/admin/resume', { cache: 'no-store' }).then(r => r.json()).then(r => {
      if(!r || !r.ok) return;
      attenteAdmin = (Number(r.demandes) || 0) + (Number(r.transactions) || 0) + (Number(r.tirages) || 0);
      majAdmin();
    }).catch(() => {});
    lire();
    setInterval(() => { if(!document.hidden) lire(); }, 120000);
  }
  let attenteAdmin = 0;
  function majAdmin(){
    document.querySelectorAll('[data-app="admin.html"]').forEach(b => {
      b.classList.toggle('admin-attente', attenteAdmin > 0);
      b.title = attenteAdmin ? attenteAdmin + ' en attente (demandes, transactions, tirages)' : 'Administration';
      if(b.pastille) b.pastille(attenteAdmin);   // tuile de l'app (téléphone)
      const p = b.querySelector('.os-pastille');  // ordinateur du bureau
      if(p){ p.hidden = !attenteAdmin; p.textContent = attenteAdmin ? String(attenteAdmin) : ''; }
    });
  }
  if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('admin')) setTimeout(ajouterAdmin);   // test local seulement

  // Paramètres de l'annexe A utiles au cartable : effectif min/max, limite d'espoirs, plancher salarial.
  async function limitesLigue(){
    const { parametres } = await chargerReglements().catch(() => ({ parametres: [] }));
    const val = re => { const p = parametres.find(x => re.test(x.libelle)); return p ? p.valeur : ''; };
    const entier = t => { const m = /\d[\d\s]*/.exec(t); return m ? Number(m[0].replace(/\s/g, '')) : null; };
    return { min: entier(val(/^Minimum de joueurs/i)), max: entier(val(/^Maximum de joueurs/i)), espoirs: entier(val(/^Espoirs/i)), plancher: entier(val(/^Plancher/i)) };
  }

  // Alertes du DG : offre reçue, match en retard, 2e gardien pas déclaré, enchère dépassée.
  // urgent = rouge ; les autres allument le cellulaire en orange.
  async function alertesDG(){
    if(!peutJouer()) return [];
    const l = [];
    if(estDG()){
      await chargerOffres();
      courriels().filter(c => c.type === 'offre' && c.nonlu).forEach(c => l.push({ icone: '🔁', titre: 'Offre de transaction', court: 'Offre', texte: nom(c.de) + ' · ' + c.apercu, objet: 'ordinateur', bouton: 'Voir l’offre', urgent: true }));
    }
    retards().forEach(m => l.push({ icone: '⏰', titre: 'Match en retard', court: 'Retard', texte: fCourt.format(parse(m.date)) + ' · ' + (m.v === equipe ? '@ ' : 'vs ') + nom(m.v === equipe ? m.d : m.v), objet: 'console', bouton: 'Soumettre', urgent: true }));
    const per = periodeCourante();
    if(per && !declaration(equipe, per.num)) l.push({ icone: '🥅', titre: '2e gardien pas déclaré', court: '2e gardien', texte: 'Période ' + per.num + ' · fin le ' + fMois.format(parse(per.fin)), objet: 'postit', bouton: 'Déclarer', urgent: false });
    if(estDG()){
      try{
        const [d] = await chargerEncheres();
        const misees = new Set(d.mises.filter(m => m.equipe === equipe).map(m => m.id));
        d.encheres.filter(e => e.statut === 'En cours' && misees.has(e.id) && e.equipe !== equipe && !e.egalite.includes(equipe))
          .forEach(e => l.push({ icone: '💰', titre: 'Enchère dépassée', court: 'Enchère', texte: prenomNom(e.joueur) + ' · ' + e.mise + ' par ' + e.equipe, objet: 'agents', bouton: 'Relancer', urgent: false }));
      }catch(e){ console.warn(e); }
    }
    return l;
  }
  // Post-it jaune sur le coin de l'écran : affiche les matchs en retard (au lieu du cellulaire).
  function apercuPostit(box){
    if(!box) return;
    const btn = box.closest('.bu-postit');
    if(!peutJouer()){
      if(btn) btn.classList.remove('has-retard');
      box.replaceChildren();
      return;
    }
    const r = retards();
    if(btn) btn.classList.toggle('has-retard', r.length > 0);
    if(!r.length){
      box.replaceChildren(el('span', 'pi-ok', '✓'), el('small', 'pi-ok-txt', 'À jour'));
      return;
    }
    const m = r[0], adv = m.v === equipe ? '@ ' + m.d : 'vs ' + m.v;
    box.replaceChildren(el('b', 'pi-nb', String(r.length)), el('span', 'pi-lbl', r.length > 1 ? 'Retards' : 'Retard'), el('small', 'pi-adv', adv));
  }
  // Cellulaire : réservé aux enchères, offres d'échange et rappels 2e gardien (les matchs en retard sont sur le post-it).
  let alerteCellulaire = null;
  async function apercuCellulaire(box){
    const cell = box.closest('.bu-cell');
    const heure = () => { const h = new Date(); return String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0'); };
    const alertes = (await alertesDG()).filter(a => a.objet !== 'console');
    alerteCellulaire = alertes[0] || null;
    cell.classList.toggle('allume', alertes.length > 0);
    cell.classList.toggle('calme', alertes.length > 0 && !alertes.some(a => a.urgent));
    const etiq = cell.querySelector('.bu-etiquette');
    if(etiq) etiq.textContent = alerteCellulaire ? alerteCellulaire.titre + ' · ' + alerteCellulaire.bouton : ETIQUETTES.cellulaire;
    if(!alertes.length){ box.replaceChildren(el('small', null, peutJouer() ? heure() : '🔒')); return; }
    box.replaceChildren(el('span', 'cell-nb', String(alertes.length)), el('span', 'cell-txt', alertes[0].icone + ' ' + alertes[0].court));
  }

  /* ---------- Téléphone : l'écran d'accueil ---------- */
  // Comme un téléphone : « Soumettre un résultat » toujours en haut, les notifications (ce qui attend une
  // action), des widgets pour le prochain match, l'équipe, le dernier match et l'annonce à la une, puis les
  // apps (outils du DG, pages de la ligue) et un dock fixe avec les 4 raccourcis les plus utiles.
  // [page, icône, nom court, couleur de l'icône]
  const APPS_MOBILE_DG = [
    // Alignement et Dépistage sont dans le dock : pas répétés ici (comme sur un iPhone).
    ['gardien.html', 'i:gardien', '2e gardien', '#0ca678'], ['encheres.html', 'i:encheres', 'Enchères', '#2f9e44'],
    ['transactions.html', 'i:transactions', 'Transactions', '#7048e8'], ['marche.html', 'i:marche', 'Mon marché', '#d6336c'], ['ratings.html?equipe=moi', 'i:ratings', 'Ratings', '#4263eb'], ['profil.html', 'i:profil', 'Ma fiche', '#4263eb'], ['publier.html', 'i:publier', 'Publier', '#f08c00'],
  ];
  const ALERTE_VERS = { console: ['resultat.html?feuille=1', '#e8590c'], postit: ['gardien.html', '#0ca678'], ordinateur: ['transactions.html', '#7048e8'], agents: ['encheres.html', '#2f9e44'] };
  function rendrePile(){
    const pile = $('pile');
    const t = classement.find(x => x.code === equipe), slug = (EQUIPES.get(equipe) || {}).slug || '';
    const page = (b, titre, url) => ouvrirZoom(url.startsWith(DG) ? 'ordinateur' : 'page', b, [titre, url]);
    const titre = texte => el('h2', 'mb-titre', texte);
    const blocs = [];
    // Une icône d'app (bouton) : icône colorée, nom dessous, pastille cachée tant qu'elle est vide.
    // icone : un nœud (calendrier du jour), 'i:<nom>' (image maquettes/icones/<nom>.webp) ou un émoji.
    const icoImg = nomI => { const x = el('i', 'mb-ico'), im = el('img'); im.src = 'maquettes/icones/' + nomI + '.webp?v=2'; im.alt = ''; im.decoding = 'async'; x.append(im); return x; };
    const app = (icone, nomApp, couleur, action) => {
      const b = el('button', 'mb-app'); b.type = 'button';
      const i = icone instanceof Node ? icone : String(icone).startsWith('i:') ? icoImg(icone.slice(2)) : el('i', null, icone);
      if(couleur) i.style.setProperty('--c', couleur);
      const p = el('i', 'mb-pastille'); p.hidden = true; i.append(p);
      b.append(i, el('span', null, nomApp)); b.addEventListener('click', () => action(b));
      b.pastille = n => { p.hidden = !n; p.textContent = n ? String(n) : ''; };
      return b;
    };
    const iconeCalendrier = () => { const i = el('i', 'mb-cal'), d = new Date(); i.append(el('small', null, d.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '')), el('b', null, String(d.getDate()))); return i; };
    const depister = (b, adv) => { advDepistage = adv || ''; ouvrirZoom('depistage', b); };

    // 0. Fond mobile : chandail de légende détouré sans cadrage, centré dans l'écran (jamais coupé, même en visiteur).
    const fondCh = el('div', 'mb-fond-chandail'); fondCh.id = 'mbChandail'; fondCh.setAttribute('aria-hidden', 'true');
    blocs.push(fondCh);

    // 0b. Bascule rapide en 1 touche si le DG dépanne temporairement une 2e équipe.
    const mesCodes = [monEquipe, ...mesRemplacements].filter(Boolean);
    if(mesCodes.length > 1){
      const barreR = el('div', 'mb-rempl-barre');
      mesCodes.forEach(c => {
        const b = el('button', 'mb-rempl-btn' + (c === equipe ? ' is-actif' : '')); b.type = 'button';
        b.append(logo(c), el('span', null, nom(c) + (c !== monEquipe ? ' · rempl.' : '')));
        b.addEventListener('click', () => choisirEquipe(c));
        barreR.append(b);
      });
      blocs.push(barreR);
    }

    // 1. Alerte urgente en tête seulement s'il y a au moins un match en retard (sinon le bouton central du dock suffit).
    const ret = peutJouer() ? retards() : [];
    if(peutJouer() && ret.length){
      const sb = el('button', 'mb-soumettre urgent'); sb.type = 'button';
      const st = el('span');
      st.append(el('b', null, ret.length + ' match' + (ret.length > 1 ? 's' : '') + ' en retard'),
        el('small', null, 'Soumettre · ' + (ret[0].v === equipe ? '@ ' : 'vs ') + adversaireDe(ret[0]) + ' (' + fMois.format(parse(ret[0].date)) + ')'));
      sb.append(icoImg('soumettre'), st, el('i', 'mb-fleche', '›'));
      sb.addEventListener('click', () => page(sb, ...feuilleMatch()));
      blocs.push(sb);
    }

    // 2. Notifications : ce qui attend le DG (cachées tant qu'il n'y a aucune alerte, zéro flash « On vérifie… ») ; en public, la connexion.
    const notifs = el('div', 'mb-notifs');
    let titreNotifs = null;
    const notif = (icone, couleur, titreN, texte, quand, action, urgent) => {
      const b = el('button', 'mb-notif' + (urgent ? ' urgent' : '')); b.type = 'button';
      const i = el('i', null, icone); i.style.setProperty('--c', couleur);
      b.append(i, el('b', null, titreN), el('time', null, quand), el('small', null, texte)); b.addEventListener('click', () => action(b));
      return b;
    };
    // Alerte compacte : petite tuile carrée (icône, libellé court, une ligne de détail) ; le détail complet en info-bulle.
    const notifCarre = (icone, couleur, court, titreN, texte, action, urgent) => {
      const b = el('button', 'mb-notif-carre' + (urgent ? ' urgent' : '')); b.type = 'button';
      b.title = titreN + ' · ' + texte; b.setAttribute('aria-label', titreN + ' : ' + texte);
      const i = el('i', null, icone); i.style.setProperty('--c', couleur);
      b.append(i, el('b', null, court), el('small', null, texte.split(' · ').sort((x, y) => x.length - y.length)[0]));   // la partie la plus courte (équipe, adversaire, date)
      b.addEventListener('click', () => action(b));
      return b;
    };
    if(peutJouer()){ titreNotifs = titre('Notifications'); titreNotifs.hidden = true; notifs.hidden = true; blocs.push(titreNotifs, notifs); }
    else if(!monEquipe && !mesRemplacements.length){ notifs.append(notif('🔒', '#495057', 'Connexion des DG', 'Alignement, transactions, enchères, 2e gardien…', '', () => { location.href = DG; })); blocs.push(notifs); }

    // 3. Widgets.
    const widgets = el('div', 'mb-widgets');
    const pm = prochainsAdversaires()[0];
    if(pm){
      const adv = adversaireDe(pm), w = el('button', 'mb-widget large mb-match'); w.type = 'button';
      w.style.setProperty('--adv', (COULEURS[adv] || ['#495057'])[0]);
      const duel = el('div', 'mb-match-duel'), cote = c => { const d = el('div'); d.append(logo(c), el('b', null, c)); return d; };
      duel.append(cote(equipe), el('span', null, pm.v === equipe ? '@' : 'vs'), cote(adv));
      const quand = el('div', 'mb-match-quand'), q = el('span');
      q.append(el('b', null, pm.date === AUJ ? 'Ce soir' : fCourt.format(parse(pm.date))), document.createTextNode(' · ' + serieContre(adv)));
      const depBtn = el('em');
      depBtn.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/></svg>Dépistage';
      quand.append(q, depBtn);
      w.append(el('small', null, pm.date < AUJ ? '⚠ Match en retard' : 'Prochain match'), duel, quand);
      w.addEventListener('click', () => depister(w, adv));
      widgets.append(w);
    }
    // Mon équipe : fiche, rang de division, forme.
    const div = divisionDe(equipe), rangDiv = div ? rangDe(R.classement(resultats, div.equipes), equipe) : 0;
    const we = el('button', 'mb-widget'); we.type = 'button';
    we.append(el('small', null, 'Mon équipe'), logo(equipe, 'mb-widget-logo'), el('span', 'mb-grand', fiche(t)),
      el('span', 'mb-widget-sous', (t ? t.pts : 0) + ' pts' + (rangDiv ? ' · ' + ordinal(rangDiv) + ' ' + div.nom.replace('Division ', '') : '')), forme());
    we.addEventListener('click', () => page(we, nom(equipe), APP('equipe', { team: slug })));
    widgets.append(we);
    // Dernier match : résultat en gros, l'adversaire en filigrane, et raccourci direct vers tous les résultats de l'équipe.
    const dernier = mesMatchs().filter(x => x.joue).sort((a, b) => b.date.localeCompare(a.date) || Number(b.num) - Number(a.num))[0];
    if(dernier){
      const r = resultatPour(dernier), pour = dernier.v === equipe ? dernier.bv : dernier.bd, contre = dernier.v === equipe ? dernier.bd : dernier.bv, adv = adversaireDe(dernier);
      const wd = el('div', 'mb-widget mb-dernier');
      const wdMatch = el('button', 'mb-dernier-corps'); wdMatch.type = 'button';
      wdMatch.append(el('small', null, 'Dernier match'), logo(adv, 'mb-widget-logo'), el('span', 'mb-grand ' + r, (r === 'v' ? 'V ' : r === 'p' ? 'DP ' : 'D ') + pour + '-' + contre),
        el('span', 'mb-widget-sous', (dernier.v === equipe ? '@ ' : 'vs ') + nom(adv) + ' · ' + fMois.format(parse(dernier.date))));
      wdMatch.addEventListener('click', () => ouvrirMatch(dernier.num, wd));
      const wdTous = el('button', 'mb-dernier-tous'); wdTous.type = 'button';
      wdTous.append(el('span', null, estDG() ? 'Tous nos résultats' : 'Résultats · ' + equipe), el('i', null, '›'));
      wdTous.addEventListener('click', () => page(wdTous, 'Résultats · ' + nom(equipe), APP('resultats', { equipe })));
      wd.append(wdMatch, wdTous);
      widgets.append(wd);
    }
    // À la une : la dernière annonce, avec sa photo (remplie quand le fil arrive).
    const une = el('button', 'mb-widget large mb-une'); une.type = 'button'; une.hidden = true;
    une.addEventListener('click', () => page(une, 'Annonces', APP('annonces')));
    widgets.append(une);
    blocs.push(titre('En bref'), widgets);

    // 4. Les apps : outils du DG (8 icônes : 2×4), puis la ligue (8 icônes : 2×4).
    const pastilles = {};
    const zoneApps = el('div', 'mb-zone-apps');
    if(estDG()){
      const g = el('div', 'mb-apps');
      g.append(app('i:mon-equipe', 'Mon équipe', '#2f9e44', bt => page(bt, nom(equipe), APP('equipe', { team: slug }))));
      APPS_MOBILE_DG.forEach(([p, icone, nomApp, couleur]) => {
        const b = app(icone, nomApp, couleur, bt => p === 'profil.html' ? ouvrirZoom('fiche', bt) : page(bt, nomApp, DG + p));
        b.dataset.app = p; pastilles[p] = b; g.append(b);
      });
      requestAnimationFrame(majAdmin);
      zoneApps.append(titre('Mes outils'), g);
    }else if(estRemplacant()){
      const g = el('div', 'mb-apps');
      g.append(app('i:mon-equipe', 'Mon équipe', '#2f9e44', bt => page(bt, nom(equipe), APP('equipe', { team: slug }))));
      g.append(app('i:alignement', 'Alignement', '#f85000', bt => page(bt, 'Alignement', DG + avecEquipe('alignement.html'))));
      const bGar = app('i:gardien', '2e gardien', '#0ca678', bt => page(bt, '2e gardien', DG + avecEquipe('gardien.html')));
      bGar.dataset.app = 'gardien.html'; pastilles['gardien.html'] = bGar; g.append(bGar);
      g.append(app('i:ratings', 'Ratings', '#4263eb', bt => page(bt, 'Ratings', DG + 'ratings.html?equipe=' + encodeURIComponent(equipe))));
      if(estAdmin){
        const bAdm = app('🛡️', 'Admin', '#c92a2a', bt => page(bt, 'Admin', DG + 'admin.html'));
        bAdm.dataset.app = 'admin.html'; pastilles['admin.html'] = bAdm; g.append(bAdm);
        requestAnimationFrame(majAdmin);
      }
      zoneApps.append(titre('Mes outils · remplaçant'), g);
    }
    const ligue = el('div', 'mb-apps');
    // Calendrier (avec ses résultats) et Classement sont dans le dock : pas répétés ici.
    [['i:stats', 'Stats', '#4263eb', APP('stats')], ['i:annonces', 'Annonces', '#fa5252', APP('annonces')], ['i:nouvelles', 'Nouvelles', '#339af0', APP('journal', { fil: 'nouvelles' })],
      ['i:echanges', 'Mur des échanges', '#845ef7', APP('transactions')], ['i:gazette', 'Rumeurs', '#8a5a2b', 'journal'],
      ...(peutJouer() ? [] : [['i:mon-equipe', 'Mon équipe', '#2f9e44', APP('equipe', { team: slug })]]),
      ...(estDG() ? [] : [['i:encheres', 'Enchères', '#2f9e44', APP('encheres')]]),
      ['i:masse', 'Masse', '#37b24d', APP('masse')], ['i:reglements', 'Règlements', '#a0522d', APP('reglements')], ['i:tv', 'LNHQ TV', '#4263eb', APP('tv')],
    ].forEach(([icone, nomApp, couleur, url]) => ligue.append(app(icone, nomApp, couleur, b => url === 'journal' ? ouvrirZoom('journal', b) : page(b, nomApp, url))));
    zoneApps.append(titre('La ligue'), ligue);
    blocs.push(zoneApps);
    sansErreur(peindreChandailMobile(equipe, fondCh));

    // 5. Dock : Soumettre un résultat au centre, entouré de Calendrier, Dépistage, Résultats et Classement.
    const dock = el('nav', 'mb-dock'); dock.setAttribute('aria-label', 'Raccourcis');
    const res = app('i:soumettre', 'Soumettre', '#f85000', b => page(b, ...feuilleMatch()));
    res.classList.add('resultat'); if(ret.length){ res.classList.add('urgent'); res.pastille(ret.length); }
    dock.append(
      app(iconeCalendrier(), 'Calendrier', '', b => page(b, 'Calendrier', APP('calendrier'))),
      app('i:depistage', 'Dépistage', '#f85000', b => depister(b)),
      res,
      app('i:resultats', 'Résultats', '#f85000', b => page(b, 'Résultats', APP('resultats'))),
      app('i:classement', 'Classement', '#f85000', b => page(b, 'Classement', APP('classement'))),
    );
    blocs.push(dock);

    // Les alertes : notifications et pastilles des apps.
    if(peutJouer()) alertesDG().then(l => {
      notifs.replaceChildren(); notifs.classList.add('is-carres');
      // Les matchs en retard sont déjà annoncés par la barre rouge en haut et la pastille du dock.
      const autres = l.filter(a => a.objet !== 'console');
      notifs.hidden = !autres.length; if(titreNotifs) titreNotifs.hidden = !autres.length;
      const compte = {};
      autres.forEach(a => {
        const [p, couleur] = ALERTE_VERS[a.objet] || ['', '#495057'];
        notifs.append(notifCarre(a.icone, couleur, a.court || a.titre, a.titre, a.texte, b => p ? page(b, a.titre, DG + avecEquipe(p)) : null, a.urgent));
        compte[p] = (compte[p] || 0) + 1;
      });
      Object.entries(compte).forEach(([p, n]) => pastilles[p] && pastilles[p].pastille(n));
    });
    filLigue().then(fil => {
      const x = fil.find(y => y.type === 'annonce') || fil.find(y => y.type === 'nouvelle');
      if(!x) return;
      une.classList.remove('a-photo'); une.style.backgroundImage = '';
      une.replaceChildren(el('small', null, x.type === 'annonce' ? 'Annonce' : 'Nouvelle'), el('b', null, x.titre), el('span', 'mb-widget-sous', x.date ? fMois.format(x.date) : ''));
      if(x.photos && x.photos[0]){
        const i = new Image();
        i.onload = () => { une.style.backgroundImage = `url("${i.src}")`; une.classList.add('a-photo'); };
        i.src = 'https://lh3.googleusercontent.com/d/' + x.photos[0] + '=w800';
      }
      une.hidden = false;
    }).catch(() => {});

    pile.replaceChildren(...blocs);
  }

  /* ---------- Contenus des nouveaux objets (zoom) ---------- */
  const tableau = (entetes, lignes) => {
    const t = el('table', 'z-table');
    const th = el('tr'); entetes.forEach(x => th.append(el('th', null, x))); t.append(th);
    lignes.forEach(l => t.append(l));
    const w = el('div', 'z-defile'); w.append(t);
    return w;
  };
  const rangee = (cellules, cls) => {
    const tr = el('tr', cls || '');
    cellules.forEach(([v, c]) => { const td = el('td', c || ''); if(v instanceof Node) td.append(v); else td.textContent = v; tr.append(td); });
    return tr;
  };
  const avecLogo = (code, texte) => { const f = document.createDocumentFragment(); f.append(logo(code), document.createTextNode(texte)); return f; };

  function zoomResultats(){
    const blocs = [titreZoom('Résultats', 'les derniers matchs de la ligue')];
    const joues = matchs.filter(m => m.joue).sort((a, b) => b.date.localeCompare(a.date) || Number(b.num) - Number(a.num)).slice(0, 40);
    if(!joues.length){ blocs.push(el('p', 'ce-vide', 'Aucun match joué pour l’instant.')); return blocs; }
    let jour = '', lignes = [];
    const vider = () => { if(lignes.length){ blocs.push(el('h3', 'z-jour', fJour.format(parse(jour))), tableau(['Match', 'Score', ''], lignes)); lignes = []; } };
    joues.forEach(m => {
      if(m.date !== jour){ vider(); jour = m.date; }
      const nomM = el('span'); nomM.append(avecLogo(m.v, nom(m.v) + ' @ '), avecLogo(m.d, nom(m.d)));
      lignes.push(rangee([[nomM], [m.bv + ' – ' + m.bd, 'fort'], [R.FINS[m.fin] || '']], m.v === equipe || m.d === equipe ? 'moi' : ''));
    });
    vider();
    return blocs;
  }

  function zoomMeneurs(){
    const blocs = [titreZoom('Statistiques', nom(equipe))];
    const zone = el('div', 'ce-cartes2'); zone.append(el('p', 'ce-vide', 'On compile les feuilles de match…'));
    const ligue = el('div', 'ce-cartes2'); ligue.style.marginTop = '16px';
    blocs.push(zone, ligue);
    Promise.all([statsEquipe(), chargerStats()]).then(([{ patineurs, gardiens }, { stats }]) => {
      const p = el('section', 'ce-carte'); p.append(el('h3', null, 'Patineurs'));
      p.append(patineurs.length ? tableau(['Joueur', 'PJ', 'B', 'A', 'PTS', '+/-'], patineurs.map(j => rangee([[prenomNom(j.nom)], [j.pj || '0'], [j.b || '0'], [j.a || '0'], [j.p || '0', 'fort'], [j.pm || '0']]))) : el('p', 'ce-vide', 'Pas encore de stats.'));
      const g = el('section', 'ce-carte'); g.append(el('h3', null, 'Gardiens'));
      g.append(gardiens.length ? tableau(['Gardien', 'PJ', 'V', 'D', '%ARR', 'MOY'], gardiens.map(j => rangee([[prenomNom(j.nom)], [j.pj || '0'], [j.v || '0'], [j.d || '0'], [j.parr || '–', 'fort'], [j.moy || '–']]))) : el('p', 'ce-vide', 'Pas encore de stats.'));
      zone.replaceChildren(p, g);
      // Meneurs de la ligue et stats de l'équipe comparées au reste de la ligue.
      const m = el('section', 'ce-carte'); m.append(el('h3', null, 'Meneurs de la ligue'));
      const top = [...stats.values()].filter(j => !j.gardien).sort((a, b) => nombre(b.p) - nombre(a.p) || nombre(b.b) - nombre(a.b)).slice(0, 10);
      m.append(tableau(['Joueur', 'PJ', 'B', 'A', 'PTS'], top.map(j => rangee([[avecLogo(j.equipe, prenomNom(j.nom))], [j.pj || '0'], [j.b || '0'], [j.a || '0'], [j.p || '0', 'fort']], j.equipe === equipe ? 'moi' : ''))));
      const se = R.statsEquipes(resultats, [...EQUIPES.keys()]), mes = se.find(s => s.code === equipe);
      const e = el('section', 'ce-carte'); e.append(el('h3', null, 'Stats d’équipe'));
      e.append(tableau(['Catégorie', nom(equipe), 'Rang', 'Meneur'], CATS_EQUIPE.map(([lib, cle, sens, f]) => {
        const l = classerCat(se, cle, sens);
        return rangee([[lib], [mes && mes[cle] != null ? f(mes[cle]) : '–', 'fort'], [mes && mes[cle] != null ? ordinal(rangDe(l, equipe)) : '–'], [l[0] ? avecLogo(l[0].code, f(l[0][cle])) : '–']]);
      })));
      ligue.replaceChildren(m, e);
      // Classement de la conférence (était sur la télé).
      const conf = R.CONFERENCES.find(c => c.divisions.some(d => d.equipes.includes(equipe))) || R.CONFERENCES[0];
      const cl = el('div', 'ce-cartes2'); cl.style.marginTop = '16px';
      conf.divisions.forEach(dv => {
        const c = el('section', 'ce-carte'); c.append(el('h3', null, dv.nom));
        c.append(tableau(['Équipe', 'PJ', 'V', 'D', 'DP', 'PTS'], R.classement(resultats, dv.equipes).map(x => rangee([[avecLogo(x.code, nom(x.code))], [String(x.pj)], [String(x.v)], [String(x.d)], [String(x.dp)], [String(x.pts), 'fort']], x.code === equipe ? 'moi' : ''))));
        cl.append(c);
      });
      ligue.after(cl, Object.assign(el('a', 'z-lien', 'Toutes les stats de la ligue →'), { href: ECRAN('stats') }));
    }).catch(() => zone.replaceChildren(el('p', 'ce-vide', 'Stats indisponibles pour le moment.')));
    return blocs;
  }

  // Cartable (zoom) : plafond salarial et limites de la ligue, puis l'effectif par position et les contrats.
  function zoomEffectif(){
    const blocs = [titreZoom('Effectif', nom(equipe))];
    const resume = el('div', 'ce-carte');
    resume.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:24px;font-size:14px;margin-bottom:16px;container-type:inline-size';
    const zone = el('div', 'ce-cartes2'); zone.append(el('p', 'ce-vide', 'On ouvre le cartable…'));
    blocs.push(resume, zone);
    Promise.all([contratsEquipe(), limitesLigue()]).then(([{ miens, masse, espace, plafond }, lim]) => {
      const anneau = el('div', 'pla-anneau'); anneau.style.cssText = 'width:140px;height:140px;color:#fff';
      anneau.style.setProperty('--p', plafond ? Math.min(100, 100 * masse / plafond).toFixed(1) : 0);
      if(espace != null && espace < 0) anneau.style.setProperty('--c', '#ff6b6b');
      const centre = el('span', null, millions(masse)); centre.style.fontSize = '20px';
      if(plafond){ const s = el('small', null, '/ ' + millions(plafond)); s.style.fontSize = '12px'; centre.append(s); }
      anneau.append(centre);
      const pros = miens.filter(j => !j.espoir), espoirs = miens.filter(j => j.espoir);
      const infos = el('dl', 'fiche-infos'); infos.style.margin = '0';
      [['Masse (hors espoirs)', millions(masse)], ['Espace disponible', espace != null ? millions(espace) : 'inconnu'],
        ['Plancher', lim.plancher ? millions(lim.plancher) + (masse < lim.plancher ? ' ⚠ sous le plancher' : '') : '—'],
        ['Joueurs', pros.length + (lim.min && lim.max ? ' (permis : ' + lim.min + ' à ' + lim.max + ')' : '')],
        ['Espoirs', espoirs.length + (lim.espoirs ? ' / ' + lim.espoirs : '')]].forEach(([k, v]) => infos.append(el('dt', null, k), el('dd', null, v)));
      resume.replaceChildren(anneau, infos);
      const contrats = miens.filter(j => j.salaire).sort((a, b) => b.salaire - a.salaire);
      const liste = el('section', 'ce-carte'); liste.style.marginTop = '16px';
      liste.append(el('h3', null, 'Contrats'), tableau(['Joueur', 'PO', 'GÉN', 'Salaire'], contrats.map(j => rangee([[prenomNom(j.id) + (j.espoir ? ' (espoir)' : '')], [j.po], [String(j.ov)], [millions(j.salaire)]]))));
      zone.after(liste);
    }).catch(() => resume.replaceChildren(el('p', 'ce-vide', 'Contrats indisponibles pour le moment.')));
    contratsEquipe().then(({ miens }) => {
      const groupes = [['Attaquants', j => !j.espoir && /C|LW|RW/.test(j.po)], ['Défenseurs', j => !j.espoir && /D/.test(j.po)], ['Gardiens', j => !j.espoir && j.po === 'G'], ['Espoirs', j => j.espoir]];
      zone.replaceChildren(...groupes.map(([titre, f]) => {
        const c = el('section', 'ce-carte');
        const l = miens.filter(f).sort((a, b) => b.ov - a.ov);
        c.append(el('h3', null, titre + ' (' + l.length + ')'), ...l.map(j => miniJoueur(j)));
        return c;
      }));
      if(estDG()) zone.after(Object.assign(el('a', 'z-lien', 'Fiches complètes : Ratings NHL 27 →'), { href: 'https://dg.lnhq.ca/ratings.html' }));
    }).catch(() => zone.replaceChildren(el('p', 'ce-vide', 'Effectif indisponible pour le moment.')));
    return blocs;
  }

  // Tablette (zoom) : rapport de dépistage complet sur n'importe quelle équipe. Les 5 prochains adversaires
  // sont en raccourcis ; la liste donne toutes les autres. Sans match à venir contre elle, le rapport reste
  // valable (sans domicile ni date).
  let advDepistage = '';
  function zoomDepistage(){
    const prochains = prochainsAdversaires(), avenir = [];
    prochains.forEach(m => { if(avenir.length < 5 && !avenir.some(x => adversaireDe(x) === adversaireDe(m))) avenir.push(m); });
    const adv = EQUIPES.has(advDepistage) && advDepistage !== equipe ? advDepistage : avenir[0] ? adversaireDe(avenir[0]) : [...EQUIPES.keys()].find(c => c !== equipe);
    advDepistage = adv;
    // Le prochain match contre elle, sinon un match fictif sans date (ni domicile).
    const m = prochains.find(x => adversaireDe(x) === adv) || { v: equipe, d: adv, date: '' };
    const choix = el('div', 'dep-choix');
    avenir.forEach(x => {
      const a = adversaireDe(x), b = el('button', a === adv ? 'actif' : ''); b.type = 'button';
      b.append(logo(a), document.createTextNode((x.date < AUJ ? '⚠ ' : '') + a + ' · ' + (x.date === AUJ ? 'ce soir' : fMois.format(parse(x.date)))));
      b.addEventListener('click', () => { advDepistage = a; remplirZoom('depistage'); });
      choix.append(b);
    });
    const liste = el('select', 'dep-autre' + (avenir.some(x => adversaireDe(x) === adv) ? '' : ' actif')); liste.setAttribute('aria-label', 'Dépister une autre équipe');
    liste.append(Object.assign(el('option', null, 'Autre équipe…'), { value: '' }));
    [...EQUIPES.keys()].filter(c => c !== equipe).sort((a, b) => nom(a).localeCompare(nom(b), 'fr')).forEach(c => {
      const p = prochains.find(x => adversaireDe(x) === c);
      liste.append(Object.assign(el('option', null, nom(c) + (p ? ' · ' + fMois.format(parse(p.date)) : ' · aucun match à venir')), { value: c, selected: c === adv && !avenir.some(x => adversaireDe(x) === adv) }));
    });
    liste.addEventListener('change', () => { if(liste.value){ advDepistage = liste.value; remplirZoom('depistage'); } });
    choix.append(liste);
    // Duel : fiches, rangs et série de la saison.
    const cote = c => { const d = el('div', 'dep-duel-nom'), t = classement.find(x => x.code === c); d.append(el('b', null, nom(c)), el('small', null, fiche(t) + ' · ' + (t ? t.pts : 0) + ' pts · ' + ordinal(rangDe(classement, c) || classement.length) + ' ligue')); return d; };
    const duel = el('div', 'dep-duel');
    const quand = !m.date ? 'aucun match à venir' : (m.v === equipe ? '@ ' : 'vs ') + (m.date === AUJ ? 'ce soir' : fCourt.format(parse(m.date)));
    duel.append(logo(equipe), cote(equipe), el('span', null, quand + ' · ' + serieContre(adv)), cote(adv), logo(adv));
    const se = statsLigue();
    const carte = (titre, cls, aide) => { const c = el('section', 'ce-carte dz-carte' + (cls ? ' ' + cls : '')), h = el('h3', null, titre); if(aide) h.append(el('small', null, aide)); c.append(h); return c; };

    // Stats avancées : valeur et rang de chaque équipe ; la barre montre le rang dans la ligue (pleine = 1re).
    const stats = carte('Stats avancées', 'dz-stats', 'barre = rang dans la ligue');
    const entete = el('div', 'dz-ligne dz-entete'); entete.append(logo(equipe), el('span'), el('span', null, 'Catégorie'), el('span'), logo(adv)); stats.append(entete);
    DEP_CATS.forEach(([lib, cle, sens, f]) => {
      const a = rangCat(se, equipe, cle, sens), b = rangCat(se, adv, cle, sens);
      if(!a && !b) return;
      const barre = (r, gauche) => { const i = el('i', gauche ? 'gauche' : ''); i.style.setProperty('--p', r ? (8 + 92 * r.p).toFixed(0) : 0); return i; };
      const val = (r, mieux) => { const x = el('b', mieux ? 'mieux' : '', r ? f(r.val) : '–'); if(r) x.append(el('small', null, ordinal(r.rang))); return x; };
      const r = el('div', 'dz-ligne');
      r.append(val(a, a && b && a.rang < b.rang), barre(a, true), el('span', null, lib), barre(b, false), val(b, a && b && b.rang < a.rang));
      stats.append(r);
    });

    // Leurs forces et faiblesses, puis les clés du match (nos forces contre leurs faiblesses).
    const ff = forcesFaiblesses(se, adv);
    const forces = carte('Forces et faiblesses', 'dz-ff', nom(adv));
    const puce = (x, cls) => { const p = el('li', cls); p.append(el('span', null, x.court), el('b', null, x.texte), el('small', null, ordinal(x.rang))); return p; };
    const lf = el('ul', 'dz-puces'); ff.forces.forEach(x => lf.append(puce(x, 'force'))); ff.faiblesses.forEach(x => lf.append(puce(x, 'faible')));
    forces.append(lf.children.length ? lf : el('p', 'ce-vide', 'Pas assez de matchs pour les classer.'));
    const cles = clesDuMatch(se, adv), clesC = carte('Clés du match');
    const lc = el('ul', 'dz-cles');
    cles.filter(c => c.ecart >= 0.25).slice(0, 2).forEach(c => lc.append(el('li', 'force', '✅ ' + c.texte)));
    cles.filter(c => c.ecart <= -0.25).slice(-2).reverse().forEach(c => lc.append(el('li', 'faible', '⚠ ' + c.texte)));
    clesC.append(lc.children.length ? lc : el('p', 'ce-vide', 'Duel équilibré sur papier.'));

    // Tendance : leurs 5 derniers matchs, récents contre saison, série et fiche au lieu du match.
    const leurs = matchsDe(adv), cinq = leurs.slice(-5);
    const tend = carte('Tendance', 'dz-tend', cinq.length ? cinq.length + ' derniers matchs' : '');
    if(cinq.length){
      const chips = el('div', 'dz-forme');
      cinq.forEach(g => { const c = el('div', g.r); c.append(el('b', null, g.r === 'v' ? 'V' : g.r === 'p' ? 'DP' : 'D'), logo(g.adv), el('small', null, (g.dom ? 'vs ' : '@ ') + g.pour + '-' + g.contre)); chips.append(c); });
      const comp = el('div', 'dz-recent');
      [['Buts pour / PJ', g => g.pour, 1, 2], ['Buts contre / PJ', g => g.contre, -1, 2], ['Tirs / PJ', g => g.tirs, 1, 1], ['Tirs accordés', g => g.tirsC, -1, 1]].forEach(([lib, f, sens, n]) => {
        const r = moyenne(cinq, f), s = moyenne(leurs, f);
        if(r == null || s == null) return;
        const mieux = sens * (r - s), fl = Math.abs(r - s) < (n === 2 ? 0.2 : 1) ? '→' : r > s ? '▲' : '▼';
        const l = el('div'); l.append(el('span', null, lib), el('b', mieux > 0 && fl !== '→' ? 'mieux' : mieux < 0 && fl !== '→' ? 'pire' : '', fl + ' ' + dec(r, n)), el('small', null, 'saison ' + dec(s, n)));
        comp.append(l);
      });
      const fLieu = dom => (dom ? 'à domicile ' : 'sur la route ') + fiche3(leurs.filter(g => g.dom === dom));
      tend.append(chips, comp, el('p', 'dz-note', serieEnCours(leurs) + ' · ' + (m.date ? fLieu(m.d === adv) : fLieu(true) + ' · ' + fLieu(false)) + (leurs.length >= 10 ? ' · 10 derniers ' + fiche3(leurs.slice(-10)) : '')));
    }else tend.append(el('p', 'ce-vide', 'Aucun match joué.'));
    const cote2 = el('div', 'dz-cote'); cote2.append(forces, clesC, tend);
    const haut = el('div', 'dz-grille'); haut.append(stats, cote2);

    // Matchups (ratings des alignements) et plan de match : remplis quand les alignements arrivent.
    const matchups = carte('Matchups', 'dz-matchups', 'overall moyen des alignements');
    const plan = carte('Plan de match', 'dz-plan', 'suggestions');
    matchups.append(el('p', 'ce-vide', 'On compare les alignements…'));
    const milieu = el('div', 'dz-grille dz-grille-2'); milieu.append(matchups, plan);
    Promise.all([alignementDe(equipe), alignementDe(adv)]).then(([cN, cE]) => {
      const lignesN = lignesOv(cN), lignesE = lignesOv(cE);
      const t = el('div', 'dz-mu');
      const tete = el('div', 'dz-mu-ligne dz-entete'); tete.append(el('span'), logo(equipe), el('span'), logo(adv)); t.append(tete);
      lignesN.forEach((n, k) => {
        const e = lignesE[k], ecart = n.ov != null && e.ov != null ? n.ov - e.ov : 0;
        const l = el('div', 'dz-mu-ligne' + (k === 4 || k === 7 ? ' sep' : ''));
        const cell = (x, mieux) => { const c = el('div', mieux ? 'mieux' : ''); c.append(el('b', null, x.ov != null ? dec(x.ov, 1) : '–'), el('small', null, x.noms)); return c; };
        l.append(el('span', null, n.lib), cell(n, ecart >= 1), el('i', ecart >= 1 ? 'mieux' : ecart <= -1 ? 'pire' : '', ecart ? signe(ecart, 1) : '='), cell(e, ecart <= -1));
        t.append(l);
      });
      matchups.lastChild.replaceWith(t);
      remplirPlan(plan, se, adv, m, lignesN, lignesE);
    }).catch(() => { matchups.lastChild.replaceWith(el('p', 'ce-vide', 'Alignements indisponibles.')); remplirPlan(plan, se, adv, m, null, null); });

    // Leurs joueurs à surveiller, leurs gardiens, et nos matchs contre eux.
    const joueurs = carte('À surveiller'), gardiens = carte('Leurs gardiens'), h2h = carte('Face-à-face');
    joueurs.append(el('p', 'ce-vide', 'On visionne les vidéos…'));
    chargerStats().then(({ stats: st }) => {
      const l = [...st.values()].filter(j => j.equipe === adv);
      joueurs.lastChild.replaceWith(tableau(['Joueur', 'PJ', 'B', 'A', 'PTS', '+/-'], l.filter(j => !j.gardien).sort((a, b) => nombre(b.p) - nombre(a.p)).slice(0, 5)
        .map(j => rangee([[nomCourt(j.nom)], [j.pj || '0'], [j.b || '0'], [j.a || '0'], [j.p || '0', 'fort'], [j.pm || '0']]))));
      gardiens.append(tableau(['Gardien', 'PJ', 'V', '%ARR', 'MOY'], l.filter(j => j.gardien).sort((a, b) => nombre(b.pj) - nombre(a.pj))
        .map(j => rangee([[nomCourt(j.nom)], [j.pj || '0'], [j.v || '0'], [j.parr || '–', 'fort'], [j.moy || '–']]))));
    }).catch(() => joueurs.lastChild.replaceWith(el('p', 'ce-vide', 'Stats indisponibles.')));
    const entre = matchs.filter(x => x.joue && ((x.v === equipe && x.d === adv) || (x.d === equipe && x.v === adv))).sort((a, b) => a.date.localeCompare(b.date));
    h2h.append(entre.length ? tableau(['Date', 'Match', 'Score'], entre.map(x => rangee([[fCourt.format(parse(x.date))], [x.v + ' @ ' + x.d], [x.bv + ' – ' + x.bd + (x.fin ? ' ' + (R.FINS[x.fin] || '') : ''), 'fort']]))) : el('p', 'ce-vide', 'Premier duel de la saison.'));
    const bas = el('div', 'dz-grille dz-grille-3'); bas.append(joueurs, gardiens, h2h);
    const eq = EQUIPES.get(adv) || {};
    const lien = Object.assign(el('a', 'z-lien', 'Page de ' + nom(adv) + ' →'), { href: ECRAN('equipe', { team: eq.slug || '' }) });
    return [titreZoom('Dépistage', 'rapport sur l’adversaire'), choix, duel, haut, milieu, bas, lien];
  }

  // Alignement (auto ou enregistré) d'une équipe quelconque, gardé en mémoire.
  const alignements = new Map();
  function alignementDe(code){
    if(!alignements.has(code)){
      const A = window.LNHQ_ALIGNEMENT;
      alignements.set(code, Promise.all([A.chargerJoueurs(code), A.chargerSauvegarde(code)]).then(([j, s]) => A.composer(j, s))
        .catch(e => { alignements.delete(code); throw e; }));
    }
    return alignements.get(code);
  }
  // Trios, paires et gardien partant : overall moyen et noms de famille.
  function lignesOv(compo){
    const groupe = (lib, ids) => {
      const j = ids.map(id => compo.places[id]).filter(Boolean);
      return { lib, ov: j.length ? j.reduce((s, x) => s + x.ov, 0) / j.length : null, noms: j.map(x => x.famille).join(' · '), joueurs: j };
    };
    return [1, 2, 3, 4].map(n => groupe('Trio ' + n, ['A' + n + 'G', 'A' + n + 'C', 'A' + n + 'D']))
      .concat([1, 2, 3].map(n => groupe('Paire ' + n, ['D' + n + 'G', 'D' + n + 'D'])), [groupe('Gardien', ['G1'])]);
  }
  // Plan de match : suggestions de matchups (ratings) et de tactique (stats), les plus marquantes d'abord.
  function remplirPlan(box, se, adv, m, N, E){
    const idees = [];   // [poids, icône, texte]
    const r = (code, cle, sens) => rangCat(se, code, cle, sens);
    const pjE = (se.find(s => s.code === adv) || {}).pj || 0, haut = x => x && x.n > 3 && x.rang <= Math.ceil(x.n / 4), bas = x => x && x.n > 3 && x.rang > x.n - Math.ceil(x.n / 4);
    const domicile = m.d === equipe;
    if(N && E){
      const best = l => l.filter(x => x.ov != null).sort((a, b) => b.ov - a.ov)[0], pire = l => l.filter(x => x.ov != null).sort((a, b) => a.ov - b.ov)[0];
      const triosE = E.slice(0, 4), pairesE = E.slice(4, 7), triosN = N.slice(0, 4), pairesN = N.slice(4, 7);
      const tE = best(triosE), pN = best(pairesN), pE = pire(pairesE), tN = best(triosN);
      if(tE && pN) idees.push([3, '🛡️', `Leur ${tE.lib.toLowerCase()} (${tE.noms}, ${dec(tE.ov, 1)}) est leur menace : opposez-lui votre ${pN.lib.toLowerCase()} (${pN.noms}, ${dec(pN.ov, 1)}).`]);
      if(pE && tN) idees.push([3, '🎯', `Ciblez leur ${pE.lib.toLowerCase()} (${pE.noms}, ${dec(pE.ov, 1)}) avec votre ${tN.lib.toLowerCase()} (${dec(tN.ov, 1)})` + (!m.date ? '.' : domicile ? ' : à domicile, vous avez le dernier changement.' : ' : sur la route, sautez sur la glace après leurs changements.')]);
      const prof = (l, a, b) => moyenne(l.slice(a, b), x => x.ov);
      const fond = (prof(N, 2, 4) || 0) - (prof(E, 2, 4) || 0);
      if(fond >= 1.5) idees.push([2, '🔄', `Votre profondeur est meilleure (trios 3-4 : ${signe(fond, 1)} d'overall) : roulez 4 trios et usez-les.`]);
      else if(fond <= -1.5) idees.push([2, '⏱️', `Leur profondeur est meilleure (trios 3-4 : ${signe(-fond, 1)}) : raccourcissez le banc en fin de match.`]);
      const gN = N[7], gE = E[7];
      if(gN.ov != null && gE.ov != null && Math.abs(gN.ov - gE.ov) >= 2) idees.push([2, '🥅', gN.ov > gE.ov ? `Avantage devant le filet : ${gN.noms} (${gN.ov}) contre ${gE.noms} (${gE.ov}).` : `Leur gardien ${gE.noms} (${gE.ov}) est meilleur que le vôtre (${gN.ov}) : générez du trafic et des rebonds.`]);
    }
    const eux = k => r(adv, ...k), nous = k => r(equipe, ...k);
    const AN = ['anPct', 1], DN = ['dnPct', 1], PEN = ['penalitesMoy', -1], MJ = ['mjPct', 1], ARR = ['arrPct', 1], TIR = ['tirPct', 1], PT = ['partTirs', 1], POS = ['possession', 1], MEE = ['misesMoy', 1], TC = ['tirsContreMoy', -1];
    if(bas(eux(PEN))) idees.push([2.5, '🚨', `Ils sont indisciplinés (${dec(eux(PEN).val, 1)} min/PJ, ${ordinal(eux(PEN).rang)}) : jouez vite vers le filet pour provoquer des pénalités` + (haut(nous(AN)) ? ` ; votre avantage numérique (${ordinal(nous(AN).rang)}) en profitera.` : '.')]);
    if(haut(eux(AN))) idees.push([2.5, '🧊', `Leur avantage numérique frappe (${pct(eux(AN).val)}, ${ordinal(eux(AN).rang)}) : discipline avant tout` + (bas(nous(PEN)) ? `, vous êtes ${ordinal(nous(PEN).rang)} en pénalités.` : '.')]);
    if(bas(eux(DN))) idees.push([2, '⚡', `Leur désavantage est fragile (${pct(eux(DN).val)}, ${ordinal(eux(DN).rang)}) : chaque pénalité obtenue vaut cher.`]);
    if(bas(eux(ARR))) idees.push([2, '🏒', `Leurs gardiens arrêtent ${pct(eux(ARR).val)} des tirs (${ordinal(eux(ARR).rang)}) : tirez de partout, le volume paiera.`]);
    if(haut(eux(ARR))) idees.push([1.5, '🏒', `Leurs gardiens sont solides (${pct(eux(ARR).val)}, ${ordinal(eux(ARR).rang)}) : cherchez les tirs de l'enclave et les rebonds, pas la quantité.`]);
    if(bas(eux(PT)) || bas(eux(POS))) idees.push([2, '🔥', `Ils subissent le jeu (part des tirs ${eux(PT) ? pct(eux(PT).val) : '–'}, possession ${eux(POS) ? pct(eux(POS).val) : '–'}) : échec avant agressif pour les garder dans leur zone.`]);
    if(haut(eux(PT)) && haut(eux(POS))) idees.push([2, '🧱', `Ils contrôlent la rondelle (possession ${pct(eux(POS).val)}, ${ordinal(eux(POS).rang)}) : bloc défensif compact et contre-attaques rapides.`]);
    if(haut(eux(TIR)) && !haut(eux(['tirsMoy', 1]))) idees.push([1.5, '🎯', `Opportunistes : peu de tirs mais ${pct(eux(TIR).val)} de réussite (${ordinal(eux(TIR).rang)}) : protégez l'enclave, bloquez les lancers.`]);
    if(haut(eux(MJ))) idees.push([1.5, '⚪', `Forts aux mises au jeu (${pct(eux(MJ).val)}, ${ordinal(eux(MJ).rang)}) : vos meilleurs centres en zone défensive.`]);
    else if(bas(eux(MJ)) && haut(nous(MJ))) idees.push([1.5, '⚪', `Mises au jeu : avantage net (vous ${ordinal(nous(MJ).rang)}, eux ${ordinal(eux(MJ).rang)}) : jeux préparés en zone offensive.`]);
    if(haut(eux(MEE))) idees.push([1, '💥', `Équipe physique (${dec(eux(MEE).val, 1)} mises en échec/PJ) : sortez la rondelle vite, passes courtes.`]);
    if(bas(eux(TC))) idees.push([1.5, '📈', `Ils accordent ${dec(eux(TC).val, 1)} tirs par match (${ordinal(eux(TC).rang)}) : soyez patients en zone, les occasions viendront.`]);
    const pdo = eux(['pdo', 1]);
    if(pdo && pdo.n > 3 && pdo.val >= 102) idees.push([1.5, '🍀', `PDO de ${dec(pdo.val, 1)} : leur fiche est gonflée par la chance (% de tirs + % d'arrêts) ; ne vous fiez pas au classement.`]);
    if(pdo && pdo.n > 3 && pdo.val <= 98) idees.push([1.5, '🍀', `PDO de ${dec(pdo.val, 1)} : ils jouent mieux que leur fiche (malchance) ; méfiez-vous du réveil.`]);
    const leurs = matchsDe(adv), recents = leurs.slice(-5);
    if(recents.length >= 3 && leurs.length >= 6){
      const dR = moyenne(recents, g => g.pour - g.contre), dS = moyenne(leurs, g => g.pour - g.contre);
      if(dR - dS >= 1) idees.push([1.5, '📈', `En forme : différentiel de ${signe(dR, 1)} par match sur leurs ${recents.length} derniers (saison ${signe(dS, 1)}).`]);
      if(dR - dS <= -1) idees.push([1.5, '📉', `En chute : différentiel de ${signe(dR, 1)} par match sur leurs ${recents.length} derniers (saison ${signe(dS, 1)}) ; frappez tôt.`]);
    }
    const l = el('ol', 'dz-plan-liste');
    idees.sort((a, b) => b[0] - a[0]).slice(0, 7).forEach(([, ic, t]) => { const li = el('li'); li.append(el('span', null, ic), el('p', null, t)); l.append(li); });
    box.append(l.children.length ? l : el('p', 'ce-vide', 'Pas assez de données pour un plan de match.'));
    if(pjE < 10) box.append(el('p', 'dz-note', 'Début de saison (' + pjE + ' matchs) : les rangs bougeront encore.'));
  }

  // Cartable (zoom) : deux onglets, l'alignement et l'effectif (contrats, plafond).
  let ongletCartable = 'alignement';
  function zoomCartable(){
    const onglets = el('div', 'bu-zoom-onglets');
    [['alignement', '🏒 Alignement'], ['effectif', '🗂️ Effectif et contrats']].forEach(([o, txt]) => {
      const b = el('button', o === ongletCartable ? 'actif' : '', txt); b.type = 'button';
      b.addEventListener('click', () => { ongletCartable = o; remplirZoom('cartable'); });
      onglets.append(b);
    });
    if(ongletCartable === 'effectif'){ const [titre, ...reste] = zoomEffectif(); return [titre, onglets, ...reste]; }
    return [titreZoom('Cartable', nom(equipe)), onglets, panneau('p-alignement', rendreAlignement)];
  }

  // Cahier des règlements (zoom) : dates importantes, règlement du jour, paramètres de la ligue, lien vers les règlements.
  function zoomReglements(){
    const papier = (titre, rot, ...enfants) => { const p = el('section', 'ce-carte'); p.append(el('h3', null, titre), ...enfants); return p; };
    const grille = el('div', 'ce-cartes2'); grille.append(el('p', 'ce-vide', 'On ouvre le cahier…'));
    Promise.all([datesImportantes(), chargerReglements()]).then(([dates, { articles, parametres }]) => {
      const ul = el('ul', 'z-dates');
      dates.sort((a, b) => (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity)).forEach(x => {
        const li = el('li', x.jours != null && x.jours < 0 ? 'passe' : '');
        const g = el('span'); g.append(el('b', null, x.libelle), document.createTextNode(' · ' + x.valeur));
        li.append(g, el('em', null, x.jours == null ? 'à venir' : x.jours < 0 ? 'passé' : dansJours(x.jours)));
        ul.append(li);
      });
      const r = reglementDuJour(articles);
      const regl = r ? [el('p', null, r.titre), el('p', null, sansBalises(r.texte))] : [el('p', 'ce-vide', '—')];
      const params = el('dl', 'fiche-infos'); params.style.margin = '0';
      parametres.forEach(x => params.append(el('dt', null, x.libelle), el('dd', null, x.valeur)));
      const lien = Object.assign(el('a', 'z-lien', 'Tous les règlements →'), { href: PAPIER('reglements') });
      grille.replaceChildren(papier('📅 Dates importantes', -1, ul), papier('📖 Règlement du jour', 1.2, ...regl, lien), papier('⚙️ Paramètres de la ligue', 0.6, params));
      grille.lastChild.style.gridColumn = '1 / -1';
    }).catch(() => grille.replaceChildren(el('p', 'ce-vide', 'Règlements indisponibles pour le moment.')));
    return [titreZoom('Règlements', 'dates importantes et paramètres de la ligue'), grille];
  }

  const ERREURS_PROFIL = {
    acces: 'Ta session n’est plus valide. Recharge la page.',
    inconnu: 'Ton compte n’est pas dans la liste d’accès de la ligue.',
    pas_ton_equipe: 'Seul le DG de l’équipe peut modifier cette fiche.',
    equipe: 'Choisis une équipe.',
    introuvable: 'Cette équipe n’est pas dans l’onglet DGs du classeur.',
    nom: 'Le nom est obligatoire.',
    champ: 'Un champ est trop long ou commence par =, + ou -.',
    twitch: 'Nom de chaîne Twitch invalide (3 à 25 lettres, chiffres ou _).',
  };
  function zoomFiche(){
    const t = classement.find(x => x.code === equipe) || { v: 0, d: 0, dp: 0, pts: 0 };
    const eq = EQUIPES.get(equipe) || {};
    const tete = el('div', 'fiche-tete'); const txt = el('div');
    txt.append(el('b', null, nom(equipe)), el('small', null, `${t.v}-${t.d}-${t.dp} · ${t.pts} pts`));
    tete.append(logo(equipe), txt);
    const lienEquipe = Object.assign(el('a', 'ce-bouton', 'Page de l’équipe'), { href: ECRAN('equipe', { team: eq.slug || '' }) });

    // Bureau d'une autre équipe : lecture seule (infos du DG + chandail retiré).
    if(!estDG()){
      const infos = el('dl', 'fiche-infos'); infos.append(el('dd', null, 'Chargement…'));
      unefois('dgs', () => gvizTable('sheet=DGs')).then(tab => {
        const c = cellules(tab).find(l => String(l[2] || '').trim().toUpperCase() === equipe) || [];
        infos.replaceChildren();
        [['DG', c[4]], ['Gamertag', c[6]], ['Discord', c[7]], ['Twitch', c[8]]].forEach(([k, v]) => infos.append(el('dt', null, k), el('dd', null, v || '—')));
      }).catch(() => infos.replaceChildren(el('dd', null, 'Fiche indisponible pour le moment.')));
      const ch = chandailDe(equipe), cardCh = el('section', 'ce-carte fiche-chandail');
      cardCh.append(el('h3', null, 'Chandail retiré'), apercuChandailEl(ch));
      const liens = el('div', 'ce-actions'); liens.append(lienEquipe);
      return [titreZoom('Fiche', 'l’équipe et son DG'), tete, infos, cardCh, liens];
    }

    // Ton bureau : une seule fenêtre unifiée pour modifier les infos du DG ET le chandail retiré.
    const carte = el('section', 'ce-carte fiche-unifiee');
    const form = el('form', 'fiche-form'); form.noValidate = true;
    const champ = (lib, input, cls) => { const l = el('label', cls || ''); l.append(el('span', null, lib), input); return l; };

    // 1. Infos du DG
    const secDG = el('div', 'fiche-sec');
    secDG.append(el('h3', null, 'Infos du DG'));
    const grilleDG = el('div', 'fiche-dg-grille');
    const inNom = Object.assign(el('input'), { type: 'text', maxLength: 60, autocomplete: 'name', required: true, placeholder: 'Ton nom' });
    const inGamertag = Object.assign(el('input'), { type: 'text', maxLength: 40, autocomplete: 'off', spellcheck: false, placeholder: 'PSN / Xbox' });
    const inTwitch = Object.assign(el('input'), { type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false, placeholder: '@ma_chaine' });
    const valDiscord = el('span', 'fiche-discord-val', 'Chargement…');
    const rowDiscord = el('div', 'fiche-discord');
    rowDiscord.append(el('small', null, 'Discord · géré par la ligue'), valDiscord);
    grilleDG.append(
      champ('Nom', inNom, 'fiche-plein'),
      champ('Gamertag', inGamertag),
      champ('Twitch', inTwitch),
      rowDiscord,
    );
    secDG.append(grilleDG);

    // 2. Chandail retiré (dans la même fenêtre)
    const secCh = el('div', 'fiche-sec');
    secCh.append(el('h3', null, 'Chandail retiré'));
    const ch = chandailDe(equipe);
    const boxApercu = el('div', 'fc-apercu-wrap');
    boxApercu.append(apercuChandailEl(ch));
    const grilleCh = el('div', 'fc-form');
    const liste = RETIRES[equipe] || [];
    const choix = el('select');
    liste.forEach((r, k) => { const o = el('option', null, `${r[0]} · nº ${r[1]} · ${r[2]}-${r[3]}`); o.value = k; choix.append(o); });
    const autre = el('option', null, 'Autre joueur…'); autre.value = -1; choix.append(autre);
    choix.value = String(ch.retire);
    const joueur = Object.assign(el('input'), { type: 'text', value: ch.retire >= 0 ? '' : ch.joueur, maxLength: 28, placeholder: 'Nom du joueur' });
    const numero = Object.assign(el('input'), { type: 'text', value: ch.retire >= 0 ? '' : ch.numero, maxLength: 2, inputMode: 'numeric', pattern: '[0-9]{0,2}', placeholder: '9' });
    const epoque = el('select');
    epoquesDe(equipe).forEach(([a, lib]) => { const o = el('option', null, lib); o.value = a; epoque.append(o); });
    epoque.value = String(ch.retire >= 0 ? ANNEE_ACTUELLE : [...epoque.options].map(o => Number(o.value)).filter(a => a <= ch.annee).pop() || ANNEE_ACTUELLE);
    const libres = [champ('Joueur', joueur, 'fc-libre'), champ('Numéro', numero, 'fc-libre'), champ('Époque du chandail', epoque, 'fc-libre')];
    const vue = el('select');
    [['dos', 'De dos : nom et numéro'], ['face', 'De face : logo']].forEach(([v, lib]) => { const o = el('option', null, lib); o.value = v; vue.append(o); });
    vue.value = ch.vue;
    grilleCh.append(champ('Chandail retiré', choix, 'fc-choix'), ...libres, champ('Vue dans le cadre', vue, 'fc-choix'));
    secCh.append(boxApercu, grilleCh);

    const lireChandail = () => {
      const retire = Number(choix.value), n = numero.value.replace(/\D/g, '').slice(0, 2);
      const v = retire >= 0 ? { retire } : { retire, joueur: joueur.value.trim(), numero: n, annee: Number(epoque.value) };
      v.vue = vue.value;
      return v;
    };
    const majApercuLive = () => {
      const v = lireChandail(), r = v.retire >= 0 ? liste[v.retire] : null;
      const annee = r ? milieuCarriere(r) : Number(v.annee) || ANNEE_ACTUELLE;
      const chLive = Object.assign(chandailEpoque(equipe, annee), { joueur: r ? r[0] : v.joueur || '', numero: r ? r[1] : v.numero || '', annee });
      boxApercu.replaceChildren(apercuChandailEl(chLive));
    };
    const majChoix = () => { libres.forEach(l => { l.hidden = choix.value !== '-1'; }); majApercuLive(); };
    choix.addEventListener('change', majChoix);
    [joueur, numero, epoque].forEach(elI => elI.addEventListener('input', majApercuLive));
    epoque.addEventListener('change', majApercuLive);
    majChoix();

    // 3. Un seul bouton Enregistrer pour toute la fiche + Par défaut (chandail) + Page de l'équipe.
    const pied = el('div', 'fiche-pied');
    const enr = Object.assign(el('button', 'ce-bouton is-principal', 'Enregistrer'), { type: 'submit' });
    const defaut = Object.assign(el('button', 'ce-bouton', 'Chandail par défaut'), { type: 'button' });
    pied.append(enr, defaut, lienEquipe);
    form.append(secDG, el('hr', 'fiche-sep'), secCh, pied);
    carte.append(form);

    // Chargement des valeurs du profil DG (/api/profil en priorité, repli sur l'onglet DGs).
    let profilInitial = null;
    let chandailInitial = JSON.stringify(lireChandail());
    const lireProfil = () => JSON.stringify([inNom.value.trim(), inGamertag.value.trim(), inTwitch.value.trim()]);
    const remplirProfil = (dg, gt, tw, dc) => {
      inNom.value = dg || ''; inGamertag.value = gt || ''; inTwitch.value = tw || '';
      valDiscord.textContent = dc || '—';
      profilInitial = lireProfil();
    };
    fetch('/api/profil?equipe=' + encodeURIComponent(equipe), { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(r => {
        if(r && r.ok){ remplirProfil(r.dg, r.gamertag, r.twitch, r.discord); return; }
        return unefois('dgs', () => gvizTable('sheet=DGs')).then(tab => {
          const c = cellules(tab).find(l => String(l[2] || '').trim().toUpperCase() === equipe) || [];
          remplirProfil(c[4], c[6], c[8], c[7]);
        });
      })
      .catch(() => unefois('dgs', () => gvizTable('sheet=DGs')).then(tab => {
        const c = cellules(tab).find(l => String(l[2] || '').trim().toUpperCase() === equipe) || [];
        remplirProfil(c[4], c[6], c[8], c[7]);
      }).catch(() => { valDiscord.textContent = '—'; profilInitial = lireProfil(); }));

    const repeindreChandail = () => {
      ['o-ecusson', 'o-tasse'].forEach(id => sansErreur(peindreSurface(id, equipe)));
      if($('mbChandail')) sansErreur(peindreChandailMobile(equipe, $('mbChandail')));
    };

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const pMod = profilInitial !== null && lireProfil() !== profilInitial;
      const vCh = lireChandail(), cMod = JSON.stringify(vCh) !== chandailInitial;
      if(!pMod && !cMod){ toast('Aucun changement à enregistrer.'); return; }
      if(pMod && !inNom.value.trim()){ toast(ERREURS_PROFIL.nom); inNom.focus(); return; }
      enr.disabled = defaut.disabled = true;
      const reqs = [];
      if(pMod) reqs.push(fetch('/api/profil', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: equipe, dg: inNom.value, gamertag: inGamertag.value, twitch: inTwitch.value }) })
        .then(r => r.json()).catch(() => ({ ok: false })).then(r => ['profil', r]));
      if(cMod) reqs.push(fetch('/api/chandail/sauver', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ equipe, choix: vCh }) })
        .then(r => r.json()).catch(() => ({ ok: false })).then(r => ['chandail', r]));
      const res = await Promise.all(reqs);
      enr.disabled = defaut.disabled = false;
      const errs = [];
      let okP = false, okC = false;
      for(const [quoi, r] of res){
        if(!r || !r.ok){ errs.push(ERREURS_PROFIL[r && r.erreur] || (quoi === 'profil' ? 'Impossible d’enregistrer les infos du DG.' : 'Impossible d’enregistrer le chandail.')); continue; }
        if(quoi === 'profil'){ okP = true; profilInitial = lireProfil(); delete memo.dgs; if($('o-ecriteau')) apercuEcriteau($('o-ecriteau')); }
        if(quoi === 'chandail'){ okC = true; chandailsLigue.set(equipe, vCh); chandailInitial = JSON.stringify(vCh); repeindreChandail(); }
      }
      if(errs.length){ toast(errs[0]); return; }
      toast(okP && okC ? 'Fiche DG et chandail enregistrés !' : okP ? 'Infos du DG enregistrées !' : 'Chandail retiré enregistré : toute la ligue le voit.');
    });

    defaut.addEventListener('click', async () => {
      enr.disabled = defaut.disabled = true;
      let r;
      try{ r = await (await fetch('/api/chandail/sauver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ equipe, choix: null }) })).json(); }
      catch(e){ r = { ok: false }; }
      enr.disabled = defaut.disabled = false;
      if(!r || !r.ok){ toast(ERREURS_PROFIL[r && r.erreur] || 'Enregistrement impossible pour le moment : réessaie.'); return; }
      chandailsLigue.delete(equipe);
      repeindreChandail();
      toast('Chandail par défaut remis.');
      remplirZoom('fiche');
    });

    return [titreZoom('Ma fiche DG', `${nom(equipe)} · ${t.v}-${t.d}-${t.dp} (${t.pts} pts)`), carte];
  }
  // Fond mobile : isole uniquement le chandail (sans cadrage, cintre ni spot) avec un fondu doux sur la silhouette.
  async function peindreChandailMobile(code, box){
    if(!box) return;
    const tmp = el('div');
    await peindreSurface('o-ecusson', code, tmp);
    const src = tmp.querySelector('canvas');
    if(!src) return;
    const s = SURFACES['o-ecusson'], [zx, zy] = s.zone, K = 3;
    const cx = 20, cy = 196, cw = 196, ch = 218, W = cw * K, H = ch * K;
    const out = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = out.getContext('2d');
    g.drawImage(src, (cx - zx) * K, (cy - zy) * K, W, H, 0, 0, W, H);
    // Masque sur la silhouette exacte du chandail (enveloppe floutée, légèrement rentrée pour éliminer tout reflet du cadre).
    const m = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const mg = m.getContext('2d');
    mg.filter = 'blur(18px)';
    mg.fillStyle = '#fff';
    mg.beginPath();
    s.enveloppe.forEach(([x, y], i) => {
      const px = (x - cx) * K, py = (y - cy) * K;
      const sx = W / 2 + (px - W / 2) * 0.93, sy = H / 2 + (py - H / 2) * 0.93;
      if(i) mg.lineTo(sx, sy); else mg.moveTo(sx, sy);
    });
    mg.closePath();
    mg.fill();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(m, 0, 0);
    // Fondu radial doux sur le pourtour (manches et ourlet) pour se fondre dans le fond sombre.
    const rad = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.22, W * 0.5, H * 0.48, H * 0.54);
    rad.addColorStop(0, 'rgba(0,0,0,1)');
    rad.addColorStop(0.62, 'rgba(0,0,0,0.84)');
    rad.addColorStop(0.88, 'rgba(0,0,0,0.28)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, W, H);
    box.replaceChildren(out);
  }
  function apercuChandailEl(ch){
    const apercu = el('div', 'fc-apercu');
    apercu.style.setProperty('--corps', ch.corps); apercu.style.setProperty('--bandes', ch.bandes); apercu.style.setProperty('--ligne', ch.ligne);
    const etiquette = el('span'); etiquette.append(document.createTextNode(ch.joueur || 'Aucun chandail retiré'));
    if(ch.joueur) etiquette.append(el('small', null, ch.annee >= ANNEE_ACTUELLE ? 'Chandail actuel' : 'Chandail de ' + (ch.annee - 1) + '-' + ch.annee));
    const logoEp = Object.assign(el('img', 'fc-logo'), { src: logoEpoque(equipe, ch.annee, false), alt: '' });
    apercu.append(el('b', null, ch.numero || '–'), etiquette, logoEp);
    return apercu;
  }

  /* ---------- Zoom : l'objet ouvert en plein écran ---------- */
  const reduitZoom = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let origineZoom = null;
  let generationZoom = 0;   // une fermeture en cours ne doit pas refermer un objet ouvert entre-temps
  let pageOuverte = false;  // le panneau montre une vraie page du site (iframe) plutôt qu'un zoom maison

  // Vraie page du site pour chaque objet : [titre, adresse]. La télé dépend de la colonne cliquée.
  const DG = 'https://dg.lnhq.ca/';
  function pageObjet(type, cible){
    const slug = code => (EQUIPES.get(code) || {}).slug || '';
    if(type === 'tele'){
      if($('o-tele').querySelector('.tv-live')) return ['LNHQ TV', ECRAN('tv')];
      if(cible && cible.closest('#tv-tx')) return ['Transactions', ECRAN('transactions')];
      return ['Annonces et nouvelles', ECRAN('annonces')];
    }
    if(type === 'cellulaire'){
      // Ouvre directement la page correspondant à la notification affichée sur le cellulaire (2e gardien, offre, enchère).
      if(alerteCellulaire){
        if(alerteCellulaire.objet === 'postit') return ['2e gardien', DG + avecEquipe('gardien.html')];
        if(alerteCellulaire.objet === 'ordinateur') return ['Transactions', DG + 'transactions.html'];
        if(alerteCellulaire.objet === 'agents') return ['Enchères', estDG() ? DG + 'encheres.html' : ECRAN('encheres')];
      }
      return ['Enchères', ECRAN('encheres')];
    }
    return ({
      resultats: ['Résultats', ECRAN('resultats', { equipe })],
      meneurs: ['Stats des joueurs', ECRAN('stats')],
      calendrier: ['Calendrier', PAPIER('calendrier')],
      cartable: peutJouer() ? ['Alignement', DG + avecEquipe('alignement.html')] : ['Alignement', PAPIER('equipe', { team: slug(equipe), vue: 'alignement' })],
      effectif: ['Masse salariale', PAPIER('masse')],
      reglements: ['Règlements', PAPIER('reglements')],
      console: feuilleMatch(),
      retards: peutJouer() ? feuilleMatch() : null,
      enveloppe: peutJouer() ? feuilleMatch() : null,
      postit: ['2e gardien', DG + avecEquipe('gardien.html')],
    })[type] || null;
  }
  // Un match du calendrier : joué → sa fiche (score, stats, photo) ; à venir → le rapport de dépistage complet.
  let matchZoom = '';
  function ouvrirMatch(num, depuis){
    const m = matchs.find(x => x.num === num);
    if(!m) return;
    if(m.joue){ matchZoom = num; ouvrirZoom('match', depuis); }
    else{ advDepistage = adversaireDe(m); ouvrirZoom('depistage', depuis); }
  }
  function zoomMatch(){
    const m = matchs.find(x => x.num === matchZoom), r = resultats[matchZoom];
    if(!m || !r) return [titreZoom('Match', ''), el('p', 'ce-vide', 'Résultat introuvable.')];
    const cote = (code, buts, gagnant) => { const d = el('div', 'zm-equipe' + (gagnant ? ' gagnant' : '')); d.append(logo(code), el('span', null, nom(code)), el('b', null, String(buts))); return d; };
    const tete = el('div', 'zm-tete'), milieu = el('div', 'zm-milieu', 'Final' + (r.fin ? ' · ' + (R.FINS[r.fin] || r.fin) : ''));
    milieu.append(el('small', null, fJour.format(parse(m.date)) + ' · match nº ' + m.num));
    tete.append(cote(r.visiteur, r.butsV, r.butsV > r.butsD), milieu, cote(r.domicile, r.butsD, r.butsD > r.butsV));
    const blocs = [titreZoom('Résultat', serieContre(adversaireDe(m))), tete];
    const corps = el('tbody');
    R.STATS.forEach(s => {
      const [v, d] = (r.stats || {})[s.cle] || ['', ''];
      if(v === '' && d === '') return;
      const tr = el('tr'); tr.append(el('td', null, v), el('th', null, s.nom), el('td', null, d)); corps.append(tr);
    });
    if(corps.children.length){ const t = el('table', 'zm-stats'); t.append(corps); blocs.push(t); }
    if(r.photo){
      const lien = Object.assign(el('a', 'zm-photo'), { href: r.photo, target: '_blank', rel: 'noopener' });
      lien.append(Object.assign(el('img'), { src: r.photo, alt: 'Photo de l’écran de fin de match', loading: 'lazy' }));
      blocs.push(lien);
    }else blocs.push(el('p', 'ce-vide', 'Pas de photo soumise pour ce match.'));
    return blocs;
  }
  // Panneau « page » : la page du site dans un cadre ; sur le même site, son en-tête est caché (le bureau
  // reste derrière, ✕ ou Échap pour y revenir).
  function remplirPage([titre, url]){
    const barre = el('div', 'bu-page-barre');
    barre.append(el('b', null, titre), Object.assign(el('a', null, 'Ouvrir la page ↗'), { href: url, target: '_blank', rel: 'noopener' }));
    const cadre = el('iframe', 'bu-page-cadre'); cadre.title = titre; cadre.src = url;
    cadre.addEventListener('load', () => {
      try{
        const d = cadre.contentDocument;
        const st = d.createElement('style');
        st.textContent = 'site-header, .app-header, .ce-maquette{ display:none !important; }';
        d.head.append(st);
        d.addEventListener('keydown', ev => { if(ev.key === 'Escape') fermerParBouton(); });
      }catch(e){ /* autre domaine (dg.lnhq.ca) : la page garde son en-tête */ }
    });
    // Écrans et feuilles du bureau (ecran.html) : ils ont déjà leur titre, et « Ouvrir la page » rouvrirait la même chose.
    if(/maquettes\/ecran\.html/.test(url)){ cadre.classList.add('is-ecran'); $('zoomCorps').replaceChildren(cadre); }
    else $('zoomCorps').replaceChildren(barre, cadre);
  }
  // Ouvre un outil de l'Espace DG (dg.lnhq.ca) dans le panneau, comme l'ordinateur du bureau.
  function outilDG(depuis, titre, chemin){ ouvrirZoom('ordinateur', depuis || null, [titre, DG + chemin]); }
  function ouvrirZoom(type, depuis, page){
    // Pages DG (dg.lnhq.ca) sans être connecté : ouvertes dans l'onglet, pas dans le panneau — la
    // connexion Discord refuse de s'afficher dans un cadre. Le bouton Retour ramène au bureau.
    // En mode DG (déjà connecté), elles s'ouvrent dans le panneau comme les autres.
    if(page && page[1].startsWith(DG) && !peutJouer() && !monEquipe){ location.href = page[1]; return; }
    generationZoom++;
    // Bouton « retour » du téléphone (ou du navigateur) : il ferme le panneau au lieu de quitter le site.
    if(!zoomActuel && !(history.state && history.state.bureauZoom)) history.pushState({ bureauZoom: true }, '');
    zoomActuel = type;
    pageOuverte = !!page;
    origineZoom = depuis || null;
    const z = $('zoom'), o = $('zoomObjet');
    o.className = 'bu-zoom-objet ' + (page ? 'is-page' : 'is-' + type);
    z.hidden = false;
    $('reserve').append(...$('zoomCorps').querySelectorAll('.ce-panneau'));
    if(page) remplirPage(page); else remplirZoom(type);
    if(depuis && !reduitZoom){
      const a = depuis.getBoundingClientRect(), b = o.getBoundingClientRect();
      o.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
        { duration: 450, easing: 'cubic-bezier(.2,.85,.25,1)' });
    }
    $('zoomFermer').focus();
  }
  function fermerZoom(){
    if(!zoomActuel) return;
    const z = $('zoom'), o = $('zoomObjet');
    const gen = generationZoom;
    const fin = () => {
      if(gen !== generationZoom) return;
      z.hidden = true; zoomActuel = '';
      $('reserve').append(...$('zoomCorps').querySelectorAll('.ce-panneau'));
      if(pageOuverte){ $('zoomCorps').replaceChildren(); pageOuverte = false; }   // décharge la page
      if(origineZoom) origineZoom.focus();
    };
    if(origineZoom && !reduitZoom && origineZoom.offsetParent){
      const a = origineZoom.getBoundingClientRect(), b = o.getBoundingClientRect();
      o.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: 0.2 }],
        { duration: 320, easing: 'cubic-bezier(.5,0,.75,0)' }).finished.then(fin, fin);
    }else fin();
  }
  function titreZoom(texte, sous){
    const h = el('h2', 'bu-zoom-titre'); h.append(logo(equipe), el('span', null, texte));
    if(sous) h.append(el('small', null, sous));
    return h;
  }
  function panneau(id, rendre){
    const p = $(id); p.hidden = false;
    rendre();
    return p;
  }
  function remplirZoom(type){
    const corps = $('zoomCorps');
    $('reserve').append(...corps.querySelectorAll('.ce-panneau'));
    corps.scrollTop = 0;
    const contenu = ({
      calendrier: zoomCalendrier,
      tele: zoomTele,
      reglements: zoomReglements,
      cartable: zoomCartable,
      ordinateur: zoomOrdinateur,
      postit: zoomPostit,
      cellulaire: zoomCellulaire,
      depistage: zoomDepistage,
      match: zoomMatch,
      console: zoomConsole,
      enveloppe: zoomEnveloppe,
      journal: zoomJournal,
      resultats: zoomResultats,
      meneurs: zoomMeneurs,
      effectif: zoomEffectif,
      fiche: zoomFiche,
    })[type]();
    corps.replaceChildren(...contenu);
  }

  function zoomCalendrier(){
    if(!moisZoom) moisZoom = AUJ.slice(0, 7);
    const [a, m] = moisZoom.split('-').map(Number);
    const nav = el('div', 'gcal-nav');
    const bouton = (txt, sens) => { const b = el('button', null, txt); b.type = 'button'; b.addEventListener('click', () => { const d = new Date(a, m - 1 + sens, 1); moisZoom = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); remplirZoom('calendrier'); if(!$('scene').hidden) apercuCalendrier($('o-calendrier')); }); return b; };
    nav.append(bouton('‹', -1), el('b', null, NOM_MOIS_CAP(m - 1) + ' ' + a), bouton('›', 1));
    const g = el('div', 'gcal');
    ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach(j => g.append(el('div', 'js', j)));
    grilleMois(a, m - 1, true).forEach(c => g.append(c));
    const r = retards();
    const blocs = [titreZoom('Calendrier', nom(equipe)), nav, g];
    if(r.length){ const p = el('p', 'ce-note', '⚠ En retard : ' + r.map(x => fCourt.format(parse(x.date)) + ' ' + (x.v === equipe ? '@ ' : 'vs ') + nom(x.v === equipe ? x.d : x.v)).join(' · ')); blocs.push(p); }
    return blocs;
  }

  // Télé (zoom) : les directs de la ligue, puis tout le fil (annonces, nouvelles, transactions).
  function zoomTele(){
    const tv = el('section', 'ce-carte');
    tv.append(el('h3', null, '📺 En direct'), el('p', 'ce-vide', 'On syntonise…'));
    directsLigue().then(live => {
      tv.lastChild.remove();
      if(!live.length){ tv.append(el('p', 'ce-vide', 'Aucun match en direct pour l’instant.')); return; }
      const g = el('div', 'tv-live'); g.dataset.n = String(Math.min(4, live.length)); g.style.cssText = `--n:${Math.min(2, live.length)};font-size:16px;container-type:inline-size;aspect-ratio:16/9`;
      live.slice(0, 4).forEach(c => {
        const a = el('a', 'tv-flux'); a.href = ECRAN('tv', { chaine: c.chaine }); a.style.color = '#fff';
        if(c.vignette) a.style.backgroundImage = `url("${c.vignette}")`;
        const qui = el('div', 'tv-qui'); qui.append(logo(c.code), el('b', null, c.dg || c.nom || c.chaine), el('small', null, c.titre || ''));
        a.append(el('span', 'tv-direct', '● DIRECT'), el('span', 'tv-vues', '👁 ' + (c.spectateurs || 0)), qui);
        g.append(a);
      });
      tv.append(g);
    });
    const fil = el('div', 'ce-liste'); fil.style.marginTop = '16px';
    fil.append(el('p', 'ce-vide', 'On imprime le fil…'));
    filLigue().then(l => {
      fil.replaceChildren(...l.slice(0, 25).map(x => {
        const [lib, coul] = CATS_FIL[x.type];
        const c = el('section', 'ce-carte');
        const cat = el('span', 'tv-cat', lib); cat.style.cssText = `--cat:${coul};font-size:11px;padding:2px 8px;display:inline-block;color:#fff`;
        const h = el('h3'); h.append(el('span', null, x.titre), el('small', null, x.date ? fCourt.format(x.date) : ''));
        c.append(cat, h);
        if(x.type === 'transaction') recus(x.details).forEach(([code, m]) => { const p = el('p'); p.append(avecLogo(code, ' ' + nom(code) + ' reçoit : ' + m.map(y => y.joueur ? prenomNom(y.joueur) : (y.type || 'choix')).join(', '))); c.append(p); });
        else if(sansBalises(x.texte)) c.append(el('p', null, sansBalises(x.texte).slice(0, 400)));
        return c;
      }));
      if(!l.length) fil.replaceChildren(el('p', 'ce-vide', 'Rien de neuf dans la ligue.'));
    }).catch(() => fil.replaceChildren(el('p', 'ce-vide', 'Fil indisponible pour le moment.')));
    return [titreZoom('LNHQ TV', 'directs et fil de la ligue'), tv, fil];
  }

  // Cellulaire (zoom) : les alertes avec leur action, puis les enchères des agents libres.
  function zoomCellulaire(){
    const zone = el('div', 'z-alertes');
    zone.append(el('p', 'ce-vide', estDG() ? 'On vérifie les notifications…' : '🔒 Les alertes sont réservées au DG.'));
    if(estDG()) alertesDG().then(l => {
      if(!l.length){ zone.replaceChildren(el('p', 'ce-vide', 'Aucune alerte. Tout est à jour ✔')); return; }
      zone.replaceChildren(...l.map(a => {
        const c = el('div', 'z-alerte'); c.style.setProperty('--a', a.urgent ? '#e03131' : '#e8590c');
        const t = el('div'); t.append(el('b', null, a.titre), el('small', null, a.texte));
        const b = el('button', 'ce-bouton is-principal', a.bouton); b.type = 'button';
        b.addEventListener('click', () => {
          if(a.objet === 'postit') outilDG(b, '2e gardien', 'gardien.html');
          else if(a.objet === 'ordinateur') outilDG(b, 'Transactions', 'transactions.html');
          else if(a.objet === 'console') ouvrirZoom('ordinateur', b, feuilleMatch());
          else if(a.objet === 'agents') estDG() ? outilDG(b, 'Enchères', 'encheres.html') : $('p-agents').scrollIntoView({ behavior: 'smooth' });
          else ouvrirZoom(a.objet);
        });
        c.append(el('i', null, a.icone), t, b);
        return c;
      }));
    });
    return [titreZoom('Alertes', estDG() ? 'cellulaire du DG' : ''), zone, panneau('p-agents', rendreAgents)];
  }

  function zoomOrdinateur(){
    const blocs = [];
    const onglets = el('div', 'bmail-onglets');
    const zone = el('div');
    const montrer = quoi => {
      onglets.querySelectorAll('button').forEach(b => b.classList.toggle('actif', b.dataset.o === quoi));
      $('reserve').append(...zone.querySelectorAll('.ce-panneau'));
      if(quoi === 'marche'){ zone.replaceChildren(panneau('p-transactions', rendreTransactions)); return; }
      const liste = el('div', 'bmail-liste'), lecture = el('div', 'bmail-lecture');
      const ouvrir = (c, bouton) => {
        liste.querySelectorAll('button').forEach(b => b.classList.toggle('actif', b === bouton));
        const h = el('h3', 'ce-titre-sec', c.titre); h.style.fontSize = '20px';
        const p = el('p', null, c.apercu);
        const act = el('div', 'ce-actions');
        const action = (texte, cls, titreO, chemin) => { const b = el('button', 'ce-bouton ' + cls, texte); b.type = 'button'; b.addEventListener('click', () => outilDG(b, titreO, chemin)); act.append(b); };
        if(c.type === 'offre') action('Ouvrir l’offre', 'is-principal', 'Transactions', 'transactions.html?vue=recues');
        if(c.type === 'retard') action('Soumettre le résultat', 'is-principal', 'Feuille de match', 'resultat.html?feuille=1&match=' + encodeURIComponent(c.num));
        if(c.type === 'gardien') action('Déclarer mon 2e gardien', 'is-principal', '2e gardien', 'gardien.html');
        lecture.replaceChildren(h, p, act);
      };
      courriels().forEach((c, i) => {
        const b = el('button', c.nonlu ? 'nonlu' : ''); b.type = 'button';
        const t = el('span'); t.append(el('b', null, c.titre), el('small', null, c.apercu));
        b.append(c.de === 'LNHQ' ? Object.assign(el('img'), { src: 'logo-lnhq.png', alt: '' }) : logo(c.de), t);
        b.addEventListener('click', () => ouvrir(c, b));
        liste.append(b);
        if(!i) setTimeout(() => ouvrir(c, b));
      });
      const boite = el('div', 'bmail'); boite.append(liste, lecture);
      zone.replaceChildren(boite);
    };
    if(estDG()){
      const b1 = el('button', null, '📧 Courriel'); b1.type = 'button'; b1.dataset.o = 'courriel'; b1.addEventListener('click', () => montrer('courriel'));
      const b2 = el('button', null, '🔁 Marché et transactions'); b2.type = 'button'; b2.dataset.o = 'marche'; b2.addEventListener('click', () => montrer('marche'));
      onglets.append(b1, b2);
      blocs.push(titreZoom('Ordinateur', 'mode DG'), onglets, zone);
      montrer('courriel');
    }else{
      blocs.push(titreZoom('Transactions', 'marché et historique (public)'), zone);
      montrer('marche');
    }
    return blocs;
  }

  function zoomPostit(){
    const per = periodeCourante();
    const blocs = [titreZoom('2e gardien', per ? 'période ' + per.num + ' · ' + fMois.format(parse(per.debut)) + ' → ' + fMois.format(parse(per.fin)) : '')];
    if(!per) return blocs;
    blocs.push(carteGardien());
    const ol = el('ol', 'ce-lignes'); ol.style.marginTop = '14px';
    const dcl = declaration(equipe, per.num);
    mesMatchs().filter(m => m.periode === per.num).sort((a, b) => a.date.localeCompare(b.date)).forEach((m, i) => {
      const li = el('li'); li.style.setProperty('--i', i);
      const adv = m.v === equipe ? m.d : m.v;
      li.append(el('span', 'j', (dcl && String(dcl.match) === m.num ? '☑ ' : '☐ ') + fCourt.format(parse(m.date))), el('span', 'o', m.v === equipe ? '@' : 'vs'), logo(adv), el('span', 'n', nom(adv)), el('span', 'pt'));
      if(estDG() && !dcl && !m.joue){
        const b = el('button', 'ecrire', 'déclarer celui-ci'); b.type = 'button';
        b.addEventListener('click', () => declarer(m.num, per));
        li.append(b);
      }
      ol.append(li);
    });
    blocs.push(ol);
    return blocs;
  }

  function zoomConsole(){
    const blocs = [titreZoom('Console', estDG() ? 'Soumettre un résultat' : 'Derniers résultats')];
    const tuiles = el('div', 'jeu-tuiles');
    const tuile = (m, etat) => {
      const adv = m.v === equipe ? m.d : m.v;
      const b = el('button', 'jeu-tuile'); b.type = 'button';
      const lg = el('div', 'logos'); lg.append(logo(m.v), el('span', null, '@'), logo(m.d));
      b.append(lg, el('b', null, nom(m.v) + ' @ ' + nom(m.d)), el('small', null, fCourt.format(parse(m.date)) + (m.joue ? ' · ' + m.bv + '-' + m.bd : ' · ' + heureTexte(m.heure))));
      if(etat) b.append(el('span', 'etat' + (etat === 'Joué' ? ' ok' : ''), etat));
      b.addEventListener('click', () => { if(m.joue) ouvrirMatch(m.num, b); else if(estDG()) outilDG(b, 'Feuille de match', 'resultat.html?feuille=1&match=' + encodeURIComponent(m.num)); else toast('Seul le DG peut soumettre un résultat.'); });
      tuiles.append(b);
    };
    if(estDG()){ retards().forEach(m => tuile(m, 'En retard')); mesMatchs().filter(m => !m.joue && m.date >= AUJ).slice(0, 3).forEach(m => tuile(m, m.date === AUJ ? 'Ce soir' : '')); }
    mesMatchs().filter(m => m.joue).slice(-4).reverse().forEach(m => tuile(m, 'Joué'));
    blocs.push(tuiles);
    return blocs;
  }

  // 2e gardien : le masque déposé sur un match ouvre le vrai outil de déclaration (Espace DG), rien n'est simulé ici.
  function declarer(num, per){
    outilDG(null, '2e gardien', 'gardien.html');
  }

  // Ouvrir un objet (scène ou pile), fermer le zoom.
  document.addEventListener('click', ev => {
    // Un match du calendrier (mural ou agrandi) : sa fiche ou le rapport de dépistage.
    const caseMatch = ev.target.closest('.bu-calendrier [data-num], .gcal [data-num]');
    if(caseMatch){ ouvrirMatch(caseMatch.dataset.num, caseMatch); return; }
    const o = ev.target.closest('[data-objet]');
    // L'ordinateur ouvre chaque outil par ses propres boutons : un clic dans son fond noir ne doit pas rouvrir le bureau en double.
    if(o && o.dataset.objet !== 'fenetre' && o.dataset.objet !== 'ordinateur' && !ev.target.closest('#zoom')){
      if(o.dataset.objet === 'depistage') advDepistage = '';   // la tablette ouvre toujours sur le prochain adversaire
      ouvrirZoom(o.dataset.objet, o, pageObjet(o.dataset.objet, ev.target));
    }
  });
  // Fermer par un bouton (✕ du haut, ✕ du bas, l'écran ouvert) : on retire aussi l'entrée d'historique ajoutée à
  // l'ouverture, pour que le prochain « retour » ne tombe pas dans le vide.
  let ignorerRetour = false;
  function fermerParBouton(){
    fermerZoom();
    if(history.state && history.state.bureauZoom){ ignorerRetour = true; history.back(); }
  }
  window.addEventListener('popstate', () => {
    if(ignorerRetour){ ignorerRetour = false; return; }
    if(zoomActuel) fermerZoom();
  });
  $('zoomFermer').addEventListener('click', fermerParBouton);
  // L'écran ouvert (maquettes/ecran.html, dans le panneau) demande à revenir au bureau : ✕, ← Bureau ou Échap.
  window.addEventListener('message', ev => { if(ev.origin === location.origin && ev.data && ev.data.lnhq === 'fermer') fermerParBouton(); });
  // Un lien vers un écran (stats, règlements, page d'équipe…) s'ouvre dans le panneau, le bureau reste derrière.
  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('a[href*="maquettes/ecran.html"]');
    if(!a || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    ouvrirZoom('page', a, [a.textContent.replace(/[→›]/g, '').trim() || 'LNHQ', a.getAttribute('href')]);
  });
  $('zoomFond').addEventListener('click', fermerZoom);
  document.addEventListener('keydown', ev => {
    if(ev.key === 'Escape' && zoomActuel) fermerParBouton();
    // Le calendrier mural et l'écran vertical sont des divs (boutons internes) : Entrée les ouvre comme les autres objets (pas le fond de l'ordinateur).
    if(ev.key === 'Enter' && ev.target.matches('div[data-objet]') && ev.target.dataset.objet !== 'ordinateur') ouvrirZoom(ev.target.dataset.objet, ev.target, pageObjet(ev.target.dataset.objet, ev.target));
  });

  // Fichier ouvert directement (aperçu, double-clic) : les scripts du site ne peuvent pas se charger.
  if(!/^https?:$/.test(location.protocol) || !window.LNHQ_TEAMS){
    $('chargement').textContent = 'Ouvre la maquette par le serveur : http://localhost:8766/maquettes/bureau-dg.html';
    return;
  }
  const titreSite = document.getElementById('sheetTitle');
  if(titreSite) titreSite.textContent = 'LNHQ';
  document.title = 'Bureau des DG — LNHQ';
  appliquerTheme();
  appliquerCouleurs();
  // DG connecté (dg.lnhq.ca, session Discord) : le bureau s'ouvre sur SON équipe, sans le choix d'équipe.
  // Même source que l'accueil de l'Espace DG (/api/moi). Ailleurs (maquette locale, visiteur) : rien, on garde le choix.
  async function equipeConnectee(){
    try{
      const r = await fetch('/api/moi', { cache: 'no-store', credentials: 'same-origin' });
      if(!r.ok) return '';
      const m = await r.json();
      // Admin (case « Annonces » de l'onglet ACCES, comme l'accueil de l'Espace DG) : la page Administration
      // apparaît dans l'ordinateur et dans les apps du téléphone.
      if(m && m.ok && m.annonces) ajouterAdmin();
      const code = String((m && m.ok && m.code) || '').toUpperCase();
      mesRemplacements = (m && m.ok && Array.isArray(m.remplacements))
        ? m.remplacements.map(c => String(c || '').toUpperCase()).filter(c => EQUIPES.has(c) && c !== code)
        : [];
      return EQUIPES.has(code) ? code : (mesRemplacements[0] || '');
    }catch(e){ return ''; }
  }
  Promise.all([charger(), equipeConnectee()]).then(([, codeDG]) => {
    if(codeDG){
      monEquipe = codeDG;
      equipe = codeDG; mode = 'dg'; vue = 'equipe';
      try{ localStorage.setItem('ce_equipe', codeDG); }catch(e){}
      document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'dg')));
      document.querySelectorAll('[data-vue]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.vue === 'equipe')));
      appliquerCouleurs();
    }
    if(!equipe){ vue = 'ligue'; document.querySelectorAll('[data-vue]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.vue === 'ligue'))); ouvrirModal(); }
    semaine = semaineCourante();
    rendreTout();
    if(new URLSearchParams(location.search).has('chandails')) apercuDesChandails(new URLSearchParams(location.search).get('chandails'));
  }).catch(err => { console.error(err); $('chargement').textContent = 'Impossible de lire le calendrier pour le moment.'; });
})();
