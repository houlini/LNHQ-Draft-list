/* =========================================================================
   Babillard LNHQ — module « marché » : quatre feuilles du babillard.
   · agents     : petites annonces « Joueurs disponibles » (ancienne joueurs.html)
   · encheres   : fiches de mise épinglées, jetons, historique, tirage au sort (ancienne encheres.html)
   · repechage  : feuilles de sélection, ronde par ronde (ancienne ordre.html)
   · masse      : grand livre des masses salariales (ancienne masse.html)
   Lecture seule (Sheet public). Toutes les minuteries s'arrêtent quand la feuille se ferme.
   ========================================================================= */
(function(){
  'use strict';
  const B = window.BB;
  if(!B) return;
  const el = B.el;
  const E = window.LNHQ_ENCHERES;
  const SC = window.LNHQ_SANS_CONTRAT || {
    TEXTE: 'Sans contrat LNH (contrat fictif LNHQ)', cle: s => String(s || ''),
    charger: () => Promise.resolve({ cles: new Set(), parEquipe: {} }), marquer(){}, note: () => el('p'),
  };

  const SHEET_ID = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';
  const DG_ENCHERES = 'https://dg.lnhq.ca/encheres.html';
  const DG_RATINGS = 'https://dg.lnhq.ca/ratings.html';
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fHeure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const heureMaj = () => 'Mis à jour à ' + fHeure.format(new Date());
  const DEJA_EN_CACHE = 'Dernières données enregistrées — actualisation en cours…';
  const formatMoney = n => new Intl.NumberFormat('fr-CA').format(Math.round(n)) + ' $';
  const nombreCellule = raw => {
    if(raw === '' || raw == null) return null;
    const n = parseFloat(String(raw).replace(/[^\d.-]/g, ''));
    return Number.isNaN(n) ? null : n;
  };
  const sel = v => (window.CSS && CSS.escape) ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&');

  /* ---------- Lecture du Sheet (mêmes adresses que les anciennes pages) ---------- */
  async function gviz(params){
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&${params}&t=${Date.now()}`);
    if(!res.ok) throw new Error('http_' + res.status);
    const m = (await res.text()).match(/setResponse\(([\s\S]*)\);\s*$/);
    if(!m) throw new Error('format_inattendu');
    const json = JSON.parse(m[1]);
    if(json.status === 'error') throw new Error((json.errors && json.errors[0] && json.errors[0].reason) || 'erreur_gviz');
    return json.table;
  }
  // Cache local (mêmes clés que les anciennes pages) : affichage instantané au chargement suivant.
  const cache = {
    lire(cle){ try{ const r = localStorage.getItem(cle); return r ? JSON.parse(r) : null; }catch(e){ return null; } },
    ecrire(cle, obj){ try{ localStorage.setItem(cle, JSON.stringify(Object.assign(obj, { ts: Date.now() }))); }catch(e){ /* stockage plein : on ignore */ } },
  };

  /* =========================================================================
     Une « instance » par feuille ouverte : ses minuteries s'arrêtent dans quitter(),
     ou d'elles-mêmes si une autre feuille du babillard a pris sa place.
     ========================================================================= */
  const instances = new Map();
  function nouvelleInstance(id){
    arreterTout();
    const ids = new Set(), fins = [];
    const inst = {
      id, actif: true,
      vivant(){ return inst.actif && B.ouvert === id; },
      chaque(ms, fn){
        const t = setInterval(() => { if(!inst.vivant()){ inst.fin(); return; } fn(); }, ms);
        ids.add(t); return t;
      },
      apres(ms, fn){
        const t = setTimeout(() => { ids.delete(t); if(inst.vivant()) fn(); }, ms);
        ids.add(t); return t;
      },
      annuler(t){ clearTimeout(t); clearInterval(t); ids.delete(t); },
      aLaFin(fn){ fins.push(fn); },
      fin(){
        if(!inst.actif) return;
        inst.actif = false;
        ids.forEach(t => { clearInterval(t); clearTimeout(t); });
        ids.clear();
        fins.splice(0).forEach(f => { try{ f(); }catch(e){ /* rien */ } });
        if(instances.get(id) === inst) instances.delete(id);
      },
    };
    instances.set(id, inst);
    return inst;
  }
  function arreter(id){ const i = instances.get(id); if(i) i.fin(); }
  function arreterTout(){ [...instances.values()].forEach(i => i.fin()); }

  /* =========================================================================
     Petits éléments communs
     ========================================================================= */
  // Champ de recherche « écrit au stylo » (200 ms après la dernière touche).
  function champRecherche(inst, placeholder, aria, quandChange, initial){
    const lab = el('label', 'bbm-cherche');
    const mot = el('span', 'bbm-cherche-mot', 'Chercher');
    mot.setAttribute('aria-hidden', 'true');
    const input = el('input', 'bbm-cherche-champ');
    input.type = 'search'; input.placeholder = placeholder; input.autocomplete = 'off'; input.spellcheck = false;
    if(initial) input.value = initial;
    input.setAttribute('aria-label', aria);
    let attente = null;
    input.addEventListener('input', () => {
      if(attente) inst.annuler(attente);
      attente = inst.apres(200, () => { attente = null; quandChange(input.value); });
    });
    lab.append(mot, input);
    return lab;
  }
  // Chargement (lignes au crayon) et erreur avec « Réessayer ».
  function etats(texteErreur, reessayer){
    const charge = el('div', 'bbm-charge');
    charge.setAttribute('role', 'status');
    charge.append(el('span', null, 'Chargement…'), el('i'), el('i'), el('i'));
    const erreur = el('div', 'bbm-erreur');
    erreur.setAttribute('role', 'alert');
    erreur.hidden = true;
    const b = el('button', 'bbm-bouton', 'Réessayer');
    b.type = 'button';
    b.addEventListener('click', reessayer);
    erreur.append(el('p', null, texteErreur), b);
    return { charge, erreur, montrer(etat){ charge.hidden = etat !== 'chargement'; erreur.hidden = etat !== 'erreur'; } };
  }
  function boutonActualiser(action){
    const b = el('button', 'bbm-actualiser');
    b.type = 'button'; b.title = 'Actualiser les données';
    const ic = el('span', 'bbm-actualiser-icone', '↻'); ic.setAttribute('aria-hidden', 'true');
    b.append(ic, el('span', null, 'Actualiser'));
    b.addEventListener('click', () => {
      if(b.classList.contains('is-loading')) return;
      b.classList.add('is-loading'); b.setAttribute('aria-busy', 'true');
      Promise.resolve(action()).finally(() => { b.classList.remove('is-loading'); b.removeAttribute('aria-busy'); });
    });
    return b;
  }
  // Ligne « N résultats … · Mis à jour à … ».
  function ligneCompte(){
    const ligne = el('div', 'bbm-ligne-compte');
    const compte = el('span', 'bbm-compte'); compte.setAttribute('aria-live', 'polite');
    const maj = el('span', 'bbm-maj');
    ligne.append(compte, maj);
    return { ligne, compte, maj };
  }
  // En-têtes triables (clic : croissant, re-clic : décroissant).
  function enTeteTriable(rangee, colonnes, st, rerendre, classe){
    rangee.replaceChildren(...colonnes.map((col, i) => {
      const th = el('th', classe ? classe(col, i) : null);
      th.scope = 'col';
      const b = el('button', 'bbm-tri', col.label);
      b.type = 'button';
      b.title = 'Trier par ' + col.label;
      if(st.sortCol === i){
        th.setAttribute('aria-sort', st.sortDir === 1 ? 'ascending' : 'descending');
        const m = el('span', 'bbm-tri-marque', st.sortDir === 1 ? '↑' : '↓'); m.setAttribute('aria-hidden', 'true');
        b.append(m);
      }
      b.addEventListener('click', () => {
        st.sortDir = st.sortCol === i ? -st.sortDir : 1;
        st.sortCol = i;
        rerendre();
        const nb = rangee.children[i] && rangee.children[i].querySelector('button');
        if(nb) nb.focus({ preventScroll: true });
      });
      th.append(b);
      return th;
    }));
  }
  const correspondColonne = (liste, labels) => {
    const indices = new Set((liste || []).filter(v => typeof v === 'number'));
    const noms = new Set((liste || []).filter(v => typeof v === 'string').map(v => v.trim().toLowerCase()));
    return i => indices.has(i) || noms.has(String(labels[i] || '').trim().toLowerCase());
  };
  // Tri commun : nombres (vides à la fin) ou texte.
  function trier(lignes, st){
    if(st.sortCol < 0) return lignes;
    const col = st.sortCol, numerique = st.columns[col] && st.columns[col].isNumeric;
    return lignes.sort((a, b) => {
      const av = a.display[col] || '', bv = b.display[col] || '';
      if(numerique){
        const an = nombreCellule(av), bn = nombreCellule(bv);
        if(an === null || bn === null) return (an === null) - (bn === null);
        return (an - bn) * st.sortDir;
      }
      return av.localeCompare(bv, 'fr-FR') * st.sortDir;
    });
  }

  // Drapeaux : codes CIO/IIHF à 3 lettres → ISO à 2 lettres.
  const NAT_TO_ISO2 = {
    can:'ca', usa:'us', swe:'se', fin:'fi', rus:'ru', cze:'cz', svk:'sk', ger:'de', sui:'ch',
    fra:'fr', den:'dk', nor:'no', lat:'lv', blr:'by', kaz:'kz', aut:'at', ita:'it', svn:'si',
    hun:'hu', pol:'pl', jpn:'jp', kor:'kr', chn:'cn', gbr:'gb', ned:'nl', ukr:'ua', est:'ee',
    ltu:'lt', rou:'ro', cro:'hr', srb:'rs', bul:'bg', esp:'es', aus:'au', nzl:'nz', rsa:'za',
    mex:'mx', bra:'br', arg:'ar', chi:'cl', isl:'is', irl:'ie', bel:'be', por:'pt', gre:'gr',
    tur:'tr', isr:'il', ind:'in', tha:'th', hkg:'hk', tpe:'tw', sgp:'sg', mas:'my', phi:'ph',
    ina:'id', mgl:'mn', geo:'ge', arm:'am', aze:'az', uzb:'uz', kgz:'kg', tkm:'tm', tjk:'tj',
    mda:'md', lux:'lu', mlt:'mt', cyp:'cy', and:'ad', mon:'mc', lie:'li', smr:'sm', bih:'ba',
    mkd:'mk', mne:'me', alb:'al',
  };
  function ajouterDrapeau(td, raw){
    const code = (raw || '').trim().toLowerCase();
    const iso2 = code.length === 2 ? code : NAT_TO_ISO2[code];
    if(iso2 && /^[a-z]{2}$/.test(iso2)){
      const img = el('img', 'bbm-drapeau');
      img.src = `https://flagcdn.com/24x18/${iso2}.png`;
      img.alt = raw.toUpperCase(); img.title = raw.toUpperCase();
      img.width = 24; img.height = 18; img.loading = 'lazy';
      img.onerror = () => { td.textContent = raw; };
      td.append(img);
    }else td.textContent = raw;
  }

  // Décompte avant l'ouverture des enchères (disparaît à l'heure, puis appelle quandOuvert).
  function decompte(inst, quandOuvert){
    if(!E || E.ouvert()) return null;
    const quand = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto' });
    const bloc = el('section', 'bbm-decompte');
    bloc.setAttribute('aria-live', 'off');
    const cases = el('div', 'bbm-decompte-cases');
    const unites = [['j', 'jours'], ['h', 'heures'], ['m', 'minutes'], ['s', 'secondes']].map(([cle, nom]) => {
      const c = el('div', 'bbm-decompte-case'), n = el('strong');
      c.append(n, el('span', null, nom));
      cases.append(c);
      return [cle, n];
    });
    bloc.append(el('p', 'bbm-decompte-titre', 'Ouverture des enchères des agents libres'), cases,
      el('p', 'bbm-decompte-date', quand.format(E.REGLES.ouverture).replace(/^./, c => c.toUpperCase()) + ' (heure de l’Est)'));
    let t = null;
    const maj = () => {
      const ms = E.REGLES.ouverture.getTime() - Date.now();
      if(ms <= 0){ if(t) inst.annuler(t); bloc.remove(); if(quandOuvert) quandOuvert(); return; }
      const s = Math.floor(ms / 1000);
      const v = { j: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
      unites.forEach(([cle, n]) => { n.textContent = String(v[cle]).padStart(2, '0'); });
    };
    t = inst.chaque(1000, maj);
    maj();
    return bloc;
  }

  // Dates du Sheet « 2026-11-11 02:45:00 » : lues comme heure locale partout.
  const isoLocal = s => /^\d{4}-\d{2}-\d{2} \d/.test(s || '') ? String(s).replace(' ', 'T') : (s || '');
  const dateDe = s => new Date(isoLocal(s));
  const tempsRestant = fin => E ? E.tempsRestant(isoLocal(fin)) : '';

  /* =========================================================================
     1. AGENTS LIBRES — petites annonces « Joueurs disponibles »
     ========================================================================= */
  const AG = {
    SHEET: 'PLAYERSDATABASE',
    // Agents libres : joueurs de PLAYERSDATABASE dont LNHQ TM (colonne Z) = UFA.
    QUERY: "select B, C, D, G, H, J, K, L, M, N, O, P, Q, R, S, T, U, V, W where Z = 'UFA' order by C desc",
    LABELS: ['JOUEUR', 'OV', 'Âge', 'NAT', 'PO', 'SH', 'Taille', 'Poids', 'Ans',
      '2026-27', '2027-28', '2028-29', '2029-30', '2030-31', '2031-32', '2032-33', '2033-34', '2034-35', '2035-36'],
    PREMIERE_SAISON: 9,
    FLAG_COLUMNS: ['NAT'],
    HIGHLIGHT_COLUMNS: ['OV'],
    FILTER_COLUMNS: ['PO', 'SH'],
    POSITION_COLUMN: 'PO',
    POSITION_OPTIONS: [['A', 'Attaquants'], ['C', 'C'], ['LW', 'LW'], ['RW', 'RW'], ['D', 'Défenseurs'], ['LD', 'LD'], ['RD', 'RD'], ['G', 'Gardiens']],
    FILTER_LABELS: { PO: 'Position', SH: 'Shoot' },
    MAX_FILTER_COLUMNS: [{ column: '2026-27', label: 'Salaire maximum' }],
    CACHE: 'sheetCache_' + SHEET_ID + '_ufa3',
  };
  // « C/RW » → ['C', 'RW'] ; anciennes valeurs : L → LW, R → RW, D → LD et RD.
  const positionsDe = raw => String(raw || '').toUpperCase().split(/[\/,\s]+/).filter(Boolean)
    .flatMap(p => p === 'L' ? ['LW'] : p === 'R' ? ['RW'] : p === 'D' ? ['LD', 'RD'] : [p]);
  function jouePosition(raw, filtre){
    const pos = positionsDe(raw);
    if(filtre === 'A') return pos.some(p => ['C', 'LW', 'RW'].includes(p));
    if(filtre === 'D') return pos.some(p => ['LD', 'RD'].includes(p));
    return pos.includes(filtre);
  }

  function construireAgents(params){
    const inst = nouvelleInstance('agents');
    // q=<texte> : recherche préremplie (loupe de recherche globale, liens partagés).
    const qInitial = ((params && params.get('q')) || '').trim();
    const st = {
      columns: [], rows: [], filtered: [], rawLabels: [], sortCol: -1, sortDir: 1, query: qInitial,
      activeFilters: new Map(), activeMaxFilters: new Map(), encheres: new Map(), sansContrat: null, seulementEncheres: false,
    };

    const g = B.grand('bbm-pa');
    const tete = el('header', 'bbm-pa-tete');
    tete.append(el('p', 'bbm-pa-rubrique', 'Petites annonces · Le marché'), el('h2', 'bbm-pa-titre', 'Joueurs disponibles'),
      el('p', 'bbm-pa-sous', 'Agents libres offerts aux enchères des DG — nom du joueur : ses ratings NHL 27'));
    const outils = el('div', 'bbm-outils');
    const filtres = el('div', 'bbm-filtres');
    filtres.hidden = true;
    outils.append(champRecherche(inst, 'Rechercher…', 'Rechercher dans les données', v => {
      st.query = v;
      if(B.ouvert === 'agents') B.majParams({ q: v.trim() });
      render();
    }, qInitial), filtres);
    const lc = ligneCompte();
    const et = etats('Impossible de charger les données.', () => charger());
    const defile = el('div', 'bbm-defile');
    defile.hidden = true; defile.tabIndex = 0;
    defile.setAttribute('role', 'region'); defile.setAttribute('aria-label', 'Liste des agents libres (défile horizontalement)');
    const table = el('table', 'bbm-tab bbm-tab-pa'), thead = el('thead'), rangeeTete = el('tr'), tbody = el('tbody');
    thead.append(rangeeTete); table.append(thead, tbody); defile.append(table);
    const note = el('div', 'bbm-note');
    const vide = el('p', 'bbm-vide'); vide.hidden = true;
    const zoneDecompte = el('div', 'bbm-zone-decompte');
    g.append(tete, zoneDecompte, outils, lc.ligne, et.charge, et.erreur, defile, note, vide,
      B.postits([['Enchères en cours →', B.lien('encheres')], ['Masse salariale →', B.lien('masse')], ['Transactions →', B.lien('transactions')]]));

    function parseTable(table){
      if(table.cols.length !== AG.LABELS.length) throw new Error('colonnes_inattendues');
      const rawLabels = AG.LABELS.slice();
      st.rawLabels = rawLabels;
      const estSaison = i => i >= AG.PREMIERE_SAISON;
      const lignes = table.rows.map(r => {
        const raw = AG.LABELS.map((_, i) => {
          const cell = (r.c || [])[i];
          if(!cell) return '';
          // Salaires : on reformate la valeur brute (format de la feuille parfois incohérent).
          if(estSaison(i) && typeof cell.v === 'number') return cell.v > 0 ? formatMoney(cell.v) : '';
          return String(cell.f != null ? cell.f : (cell.v != null ? cell.v : '')).trim();
        });
        // « Nom, Prénom » → « Prénom Nom » (l'original sert à repérer l'enchère) ; âge décimal → années complètes.
        raw.b = raw[0];
        const v = raw[0].indexOf(',');
        if(v > 0) raw[0] = raw[0].slice(v + 1).trim() + ' ' + raw[0].slice(0, v).trim();
        const age = parseFloat(raw[2]);
        raw[2] = Number.isNaN(age) ? '' : String(Math.floor(age));
        return raw;
      }).filter(raw => raw[0] && raw[0].toUpperCase() !== 'JOUEUR');
      // Saisons sans aucun contrat : colonne masquée.
      const saisonsVides = new Set(rawLabels.map((_, i) => i).filter(i => estSaison(i) && lignes.every(raw => !raw[i])));
      const isHidden = i => saisonsVides.has(i);
      const isFlag = correspondColonne(AG.FLAG_COLUMNS, rawLabels), isHighlight = correspondColonne(AG.HIGHLIGHT_COLUMNS, rawLabels);
      st.columns = rawLabels.map((label, i) => ({ rawLabel: label, label, isNumeric: table.cols[i].type === 'number', isFlag: isFlag(i), isHighlight: isHighlight(i) }))
        .filter((_, i) => !isHidden(i));
      st.rows = lignes.map(raw => ({ raw, b: raw.b, display: raw.filter((_, i) => !isHidden(i)) }));
      renderFiltres();
    }

    function controle(etiquette, champ, classe){
      const w = el('div', 'bbm-filtre' + (classe ? ' ' + classe : ''));
      const l = el('label', 'bbm-filtre-etiquette', etiquette);
      l.htmlFor = champ.id;
      w.append(l, champ);
      return w;
    }
    function renderFiltres(){
      filtres.replaceChildren();
      let any = false;
      AG.FILTER_COLUMNS.forEach(name => {
        const ci = st.rawLabels.findIndex(l => l.trim().toLowerCase() === name.toLowerCase());
        if(ci === -1) return;
        any = true;
        const estPosition = name === AG.POSITION_COLUMN;
        const valeurs = estPosition ? AG.POSITION_OPTIONS.map(o => o[0])
          : [...new Set(st.rows.map(r => r.raw[ci]).filter(v => v !== ''))].sort((a, b) => a.localeCompare(b, 'fr-FR'));
        const s = el('select', 'bbm-select');
        s.id = 'bbm-filtre-' + ci;
        s.append(new Option('Tous', ''));
        valeurs.forEach(v => {
          const o = new Option(estPosition ? AG.POSITION_OPTIONS.find(x => x[0] === v)[1] : v, v);
          if(st.activeFilters.get(ci) === v) o.selected = true;
          s.append(o);
        });
        s.addEventListener('change', () => {
          if(s.value === '') st.activeFilters.delete(ci); else st.activeFilters.set(ci, s.value);
          render();
        });
        filtres.append(controle(AG.FILTER_LABELS[name] || st.rawLabels[ci], s));
      });
      AG.MAX_FILTER_COLUMNS.forEach(entry => {
        const ci = st.rawLabels.findIndex(l => l.trim().toLowerCase() === entry.column.toLowerCase());
        if(ci === -1) return;
        const nombres = st.rows.map(r => nombreCellule(r.raw[ci])).filter(n => n !== null);
        if(!nombres.length) return;
        const min = Math.min(...nombres), max = Math.max(...nombres);
        if(min === max) return;
        any = true;
        const courant = st.activeMaxFilters.has(ci) ? st.activeMaxFilters.get(ci) : max;
        const input = el('input', 'bbm-curseur');
        input.type = 'range'; input.id = 'bbm-max-' + ci;
        input.min = min; input.max = max; input.step = Math.max(1, Math.round((max - min) / 100)); input.value = courant;
        const valeur = el('output', 'bbm-curseur-valeur', formatMoney(courant));
        valeur.setAttribute('for', input.id);
        input.setAttribute('aria-valuetext', formatMoney(courant));
        input.addEventListener('input', () => { valeur.textContent = formatMoney(Number(input.value)); input.setAttribute('aria-valuetext', valeur.textContent); });
        input.addEventListener('change', () => {
          const v = Number(input.value);
          if(v >= max) st.activeMaxFilters.delete(ci); else st.activeMaxFilters.set(ci, v);
          render();
        });
        const w = controle(entry.label, input, 'is-curseur');
        w.append(valeur);
        filtres.append(w);
      });
      // Case « Enchères en cours (N) » : seulement les joueurs mis aux enchères en ce moment.
      if(st.encheres.size){
        any = true;
        const w = el('label', 'bbm-filtre bbm-case');
        const box = el('input');
        box.type = 'checkbox'; box.checked = st.seulementEncheres;
        box.addEventListener('change', () => { st.seulementEncheres = box.checked; render(); });
        w.append(box, el('span', null, `Enchères en cours (${st.encheres.size})`));
        filtres.append(w);
      }
      filtres.hidden = !any;
    }

    function appliquer(){
      const q = st.query.trim().toLocaleLowerCase('fr-FR');
      const lignes = st.rows.filter(r => {
        for(const [ci, val] of st.activeFilters){
          if(st.rawLabels[ci] === AG.POSITION_COLUMN){ if(!jouePosition(r.raw[ci], val)) return false; }
          else if((r.raw[ci] || '') !== val) return false;
        }
        for(const [ci, maxVal] of st.activeMaxFilters){
          const v = nombreCellule(r.raw[ci]);
          if(v !== null && v > maxVal) return false;
        }
        if(q && !r.display.some(v => v.toLocaleLowerCase('fr-FR').includes(q))) return false;
        if(st.seulementEncheres && !st.encheres.has(r.b)) return false;
        return true;
      });
      st.filtered = trier(lignes, st);
    }

    // Pastille sous le nom : logo(s) en tête, mise, temps restant ; mène à la fiche de l'enchère.
    function pastille(e){
      const a = el('a', 'bbm-pastille');
      a.href = B.lien('encheres', { e: e.id });
      const equipes = [e.equipe, ...e.egalite];
      a.title = e.statut === 'Tirage' ? `Tirage au sort à venir entre ${equipes.join(', ')} (${e.mise} jetons)`
        : e.egalite.length ? `Égalité à ${e.mise} jetons : ${equipes.join(', ')}` : `Enchère en cours : ${e.equipe} en tête à ${e.mise} jetons`;
      equipes.forEach(code => {
        const i = el('img');
        i.src = 'Logos/' + code + '.png'; i.alt = code; i.width = 16; i.height = 16;
        i.onerror = () => i.replaceWith(document.createTextNode(code));
        a.append(i);
      });
      if(e.statut === 'Tirage'){
        a.append(` ${e.mise} · tirage au sort à venir`);
        a.classList.add('is-tirage');
        return a;
      }
      const t = el('span', 'bbm-pastille-temps', tempsRestant(e.fin));
      t.dataset.fin = e.fin;
      a.append(` ${e.mise} jetons${e.egalite.length ? ' · égalité' : ''} · `, t);
      return a;
    }

    function renderCorps(){
      const estSalaire = col => /^\d{4}-\d{2}$/.test(col.rawLabel);
      tbody.replaceChildren(...st.filtered.map(row => {
        const tr = el('tr');
        const sansContrat = !!(st.sansContrat && st.sansContrat.cles.has(SC.cle(row.b)));
        const aSalaire = row.display.some((v, i) => estSalaire(st.columns[i]) && /\d/.test(v));
        row.display.forEach((val, i) => {
          const col = st.columns[i];
          const td = el('td', i === 0 ? 'bbm-col-nom' : null);
          if(i === 0 && row.b){
            // Nom → fiche de ratings NHL 27 du joueur (espace des DG) ; carte au survol.
            const a = el('a', 'bbm-nom', val);
            a.href = DG_RATINGS + '?joueur=' + encodeURIComponent(row.b) + '&equipe=UFA';
            a.target = '_blank'; a.rel = 'noopener'; a.title = 'Ses ratings NHL 27';
            td.append(a);
            if(row.b.includes(',')) td.dataset.joueur = row.b;
          }else if(col.isFlag) ajouterDrapeau(td, val);
          else{
            td.textContent = val;
            if(col.isNumeric) td.classList.add('is-num');
          }
          if(col.isHighlight) td.classList.add('bbm-surligne');
          if(estSalaire(col)) td.classList.add('is-salaire');
          // Contrat fictif LNHQ : salaires en rouge avec « * » (le nom s'il n'a aucun salaire).
          if(sansContrat && (estSalaire(col) ? /\d/.test(val) : i === 0 && !aSalaire)){
            SC.marquer(i === 0 ? (td.firstChild && td.firstChild.nodeType === 1 ? td.firstChild : td) : td);
          }
          if(i === 0 && st.encheres.has(row.b)){
            td.append(pastille(st.encheres.get(row.b)));
            tr.classList.add('a-enchere');
          }
          tr.append(td);
        });
        return tr;
      }));
    }

    function render(){
      appliquer();
      enTeteTriable(rangeeTete, st.columns, st, render, (col, i) => [i === 0 ? 'bbm-col-nom' : '', col.isHighlight ? 'bbm-surligne' : ''].filter(Boolean).join(' ') || null);
      renderCorps();
      const total = st.rows.length, n = st.filtered.length;
      lc.compte.textContent = st.query ? `${n} résultat${n > 1 ? 's' : ''} sur ${total}` : `${total} agent${total > 1 ? 's' : ''} libre${total > 1 ? 's' : ''}`;
      vide.hidden = n !== 0;
      if(n === 0) vide.textContent = st.query ? `Aucun résultat pour « ${st.query} ».` : 'Aucune donnée à afficher.';
    }

    function montrer(etat){
      et.montrer(etat);
      defile.hidden = etat !== 'data';
      if(etat === 'data') render(); else vide.hidden = true;
    }

    async function charger({ background = false } = {}){
      if(!background) montrer('chargement');
      try{
        const t = await gviz(`sheet=${encodeURIComponent(AG.SHEET)}&headers=1&tq=${encodeURIComponent(AG.QUERY)}`);
        if(!inst.actif) return;
        parseTable(t);
        cache.ecrire(AG.CACHE, { table: t });
        montrer('data');
        lc.maj.textContent = heureMaj();
      }catch(err){
        console.error(err);
        // En arrière-plan : on garde les données déjà affichées (cache).
        if(!background && inst.actif) montrer('erreur');
      }
    }

    // Légende sous le tableau : agents libres « Sans contrat LNH ».
    SC.charger().then(sc => {
      if(!inst.actif) return;
      st.sansContrat = sc;
      const noms = ((sc.parEquipe || {}).UFA || []).map(B.prenomNom);
      note.replaceChildren(...(noms.length ? [SC.note(noms)] : []));
      if(st.rows.length && !defile.hidden) render();
    });

    // Enchères en cours (onglet ENCHERES) : relues chaque minute.
    async function chargerEncheres(){
      if(!E) return;
      try{
        const d = await E.charger();
        if(!inst.actif) return;
        const avant = [...st.encheres.keys()].join('|');
        st.encheres = new Map(d.encheres.filter(e => (e.statut === 'En cours' && dateDe(e.fin) > new Date()) || e.statut === 'Tirage').map(e => [e.joueur, e]));
        if(!st.encheres.size) st.seulementEncheres = false;
        if(!st.rows.length) return;
        if([...st.encheres.keys()].join('|') !== avant) renderFiltres();
        if(!defile.hidden) render();
      }catch(e){ /* enchères indisponibles : la liste s'affiche quand même */ }
    }
    chargerEncheres();
    inst.chaque(60000, chargerEncheres);
    // Avant l'ouverture des enchères : décompte au-dessus de la liste.
    const dc = decompte(inst, chargerEncheres);
    if(dc) zoneDecompte.append(dc);
    // Temps restant des pastilles, aux 15 secondes.
    inst.chaque(15000, () => g.querySelectorAll('.bbm-pastille-temps').forEach(t => { t.textContent = tempsRestant(t.dataset.fin); }));

    const enCache = cache.lire(AG.CACHE);
    let depuisCache = false;
    if(enCache && enCache.table){
      try{ parseTable(enCache.table); depuisCache = true; }catch(e){ depuisCache = false; }
    }
    if(depuisCache){
      montrer('data');
      lc.maj.textContent = DEJA_EN_CACHE;
      charger({ background: true });
    }else charger();
    return g;
  }

  /* =========================================================================
     2. ENCHÈRES — fiches de mise épinglées, jetons, historique, tirage au sort
     ========================================================================= */
  const POSITIONS_ENCH = [['', 'Toutes les positions'], ['A', 'Attaquants'], ['C', 'C'], ['LW', 'LW'], ['RW', 'RW'],
    ['D', 'Défenseurs'], ['LD', 'LD'], ['RD', 'RD'], ['G', 'Gardiens']];
  const HISTORIQUE_MAX = 60;
  const blocsOuverts = new Map();   // état ouvert / fermé des blocs d'historique (gardé d'une mise à jour à l'autre)
  const tiragesVus = new Set();     // tirages déjà lancés automatiquement

  function logoEq(code, cls){
    const i = B.logo(code);
    i.className = 'bbm-logo' + (cls ? ' ' + cls : '');
    return i;
  }

  function construireEncheres(params){
    const inst = nouvelleInstance('encheres');
    const cible = (params && params.get('e')) || '';
    let ancreSuivie = !cible;
    let donnees = null;
    const noms = new Map();
    const nomEquipe = code => noms.get(code) || B.nomEq(code);
    const quand = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const fQuand = s => { const d = dateDe(s); return Number.isNaN(d.getTime()) ? String(s || '') : quand.format(d); };
    let sansContrat = { cles: new Set() };
    // Nom du joueur, en rouge avec « * » s'il est sans contrat LNH (contrat fictif LNHQ).
    const nomJoueur = (nom, survol) => {
      const s = el('strong', 'bbm-joueur', nom);
      if(sansContrat.cles.has(SC.cle(nom))) SC.marquer(s);
      if(survol && nom.includes(',')) s.dataset.joueur = nom;
      return s;
    };

    const racine = el('div', 'bbm-ench');
    /* --- L'avis tapé à la machine : règles, lancer une enchère, filtres --- */
    const avis = B.grand('cz bbm-avis');
    const lancer = el('a', 'bbm-lancer');
    lancer.href = DG_ENCHERES;
    const plus = el('span', 'bbm-lancer-plus', '+'); plus.setAttribute('aria-hidden', 'true');
    lancer.append(plus, ' Lancer une enchère');
    const filtresEtat = { position: '', equipe: '' };
    const filtres = el('div', 'bbm-filtres');
    const menu = (cle, etiquette, options) => {
      const w = el('div', 'bbm-filtre'), s = el('select', 'bbm-select');
      s.id = 'bbm-ench-' + cle;
      const l = el('label', 'bbm-filtre-etiquette', etiquette); l.htmlFor = s.id;
      options.forEach(([v, t]) => s.append(new Option(t, v)));
      s.addEventListener('change', () => { filtresEtat[cle] = s.value; if(donnees) render(); });
      w.append(l, s); filtres.append(w);
      return s;
    };
    menu('position', 'Position', POSITIONS_ENCH);
    const selEquipe = menu('equipe', 'Équipe', [['', 'Toutes les équipes']]);
    const lc = ligneCompte();
    avis.append(el('p', 'bbm-avis-sur', 'Avis aux directeurs généraux'), el('h2', 'bbm-avis-titre', 'Enchères des agents libres'),
      el('p', 'bbm-regles', 'Départ min. 50 jetons · surenchère +20 · maximum 1000 (égalité → tirage au sort) · 24 h, relancé à 12 h à chaque mise'));
    const barre = el('div', 'bbm-avis-barre');
    barre.append(lancer, filtres);
    avis.append(barre, lc.ligne);

    const zoneDecompte = el('div', 'bbm-zone-decompte');
    const et = etats('Impossible de charger les enchères.', () => load());
    et.charge.classList.add('bbm-sur-liege'); et.erreur.classList.add('bbm-sur-liege');

    const page = el('div', 'bbm-ench-page');
    page.hidden = true;
    // Historique : carnet à spirale (colonne de gauche à l'ordinateur, en dessous au téléphone).
    const histo = el('aside', 'bbm-carnet');
    histo.setAttribute('aria-label', 'Historique des enchères');
    const listeHisto = el('ol', 'bbm-fil');
    const aucunHisto = el('p', 'bbm-vide', 'Aucune mise pour l’instant.');
    aucunHisto.hidden = true;
    histo.append(el('h2', 'bbm-carnet-titre', 'Historique'), listeHisto, aucunHisto);
    const principal = el('div', 'bbm-ench-principal');
    const secEnCours = el('section', 'bbm-bloc');
    const compteEnCours = el('span', 'bbm-h-compte');
    const hEnCours = el('h2', 'bb-ruban bbm-h', 'Enchères en cours ');
    hEnCours.append(compteEnCours);
    const fiches = el('div', 'bbm-fiches');
    const aucuneEnCours = el('p', 'bbm-vide bbm-sur-liege');
    aucuneEnCours.hidden = true;
    secEnCours.append(hEnCours, fiches, aucuneEnCours);
    const secJetons = el('section', 'bbm-bloc');
    const saison = el('span', 'bbm-h-compte');
    const hJetons = el('h2', 'bb-ruban bbm-h', 'Jetons des équipes ');
    hJetons.append(saison);
    const feuilleJetons = B.grand('is-quadrille bbm-jetons-feuille');
    const jetons = el('div', 'bbm-jetons');
    feuilleJetons.append(jetons);
    secJetons.append(hJetons, feuilleJetons);
    principal.append(secEnCours, secJetons);
    page.append(histo, principal);
    racine.append(avis, zoneDecompte, et.charge, et.erreur, page,
      B.postits([['Agents libres →', B.lien('agents')], ['Masse salariale →', B.lien('masse')], ['Transactions →', B.lien('transactions')]]));

    if(!E){ et.montrer('erreur'); return racine; }
    const spectacle = creerSpectacle(inst, nomEquipe, nomJoueur, () => load({ background: true }));

    SC.charger().then(sc => { sansContrat = sc; if(donnees && inst.actif) render(); });

    function majEquipes(encheres){
      const compte = new Map();
      encheres.forEach(e => [e.equipe, ...(e.egalite || [])].forEach(c => { if(c) compte.set(c, (compte.get(c) || 0) + 1); }));
      const codes = [...compte.keys()].sort((a, b) => nomEquipe(a).localeCompare(nomEquipe(b), 'fr'));
      if(filtresEtat.equipe && !compte.has(filtresEtat.equipe)) codes.push(filtresEtat.equipe);
      selEquipe.replaceChildren(new Option('Toutes les équipes', ''), ...codes.map(c => new Option(`${nomEquipe(c)} (${compte.get(c) || 0})`, c)));
      selEquipe.value = filtresEtat.equipe;
    }

    const ligneJoueur = e => {
      const tete = el('div', 'bbm-fiche-joueur');
      tete.append(nomJoueur(e.joueur, true), el('span', null, [e.position, e.ov && e.ov + ' OV'].filter(Boolean).join(' · ')));
      return tete;
    };
    // Équipes à égalité à 1000 (en plus de la première à y être arrivée).
    function ligneEgalite(e){
      const ligne = el('div', 'bbm-egalite');
      ligne.append(el('span', 'bbm-etiq', 'Aussi à ' + E.REGLES.miseMaximale));
      e.egalite.forEach(code => { const t = el('span', 'bbm-egalite-eq'); t.append(logoEq(code), nomEquipe(code)); ligne.append(t); });
      return ligne;
    }
    function punaise(){ return el('i', 'bb-punaise haut'); }

    function carteEnCours(e){
      const carte = el('article', 'bbm-fiche');
      carte.dataset.e = e.id;
      const meneur = el('div', 'bbm-meneur');
      const qui = el('div', 'bbm-qui');
      qui.append(el('span', 'bbm-etiq', e.egalite.length ? 'À égalité' : 'En tête'), el('strong', null, nomEquipe(e.equipe)));
      const montant = el('div', 'bbm-montant');
      montant.append(el('strong', null, e.mise), el('span', null, 'jetons'));
      meneur.append(logoEq(e.equipe), qui, montant);

      const chrono = el('div', 'bbm-chrono');
      const reste = el('strong', 'bbm-reste', tempsRestant(e.fin));
      reste.dataset.fin = e.fin;
      chrono.append(el('span', null, 'Fin dans'), reste, el('span', 'bbm-fin', fQuand(e.fin)));

      const auMax = e.mise >= E.REGLES.miseMaximale;
      const pied = el('div', 'bbm-pied');
      pied.append(el('span', null, `${e.nb} mise${e.nb > 1 ? 's' : ''} · ` + (auMax
        ? `maximum atteint : on peut égaler à ${E.REGLES.miseMaximale}` + (e.egalite.length ? ' · à la fin, tirage au sort en direct (heure annoncée par la ligue)' : '')
        : `prochaine : ${E.minimum(e)} jetons min.`)));
      const bouton = el('a', 'bbm-bouton', auMax ? `Égaler (${E.REGLES.miseMaximale})` : 'Surenchérir');
      bouton.href = DG_ENCHERES + '?id=' + encodeURIComponent(e.id);
      pied.append(bouton);

      // Les 4 dernières mises de cette enchère.
      const liste = el('ol', 'bbm-mises');
      donnees.mises.filter(m => m.id === e.id).slice(-4).reverse().forEach(m => {
        const li = el('li');
        li.append(el('span', null, nomEquipe(m.equipe)), el('span', null, m.mise + ' jetons'), el('time', null, fQuand(m.date)));
        liste.append(li);
      });

      carte.append(punaise(), ligneJoueur(e), meneur);
      if(e.egalite.length) carte.append(ligneEgalite(e));
      carte.append(chrono);
      // Égalité avec un tirage déjà programmé (pour après la fin du chrono).
      if(e.egalite.length && e.tiragePrevu) carte.append(el('div', 'bbm-tirage-titre', `🎲 Tirage en direct : ${fQuand(e.tiragePrevu)}`));
      carte.append(liste, pied);
      return carte;
    }

    // Enchère terminée à égalité : en attente du tirage au sort par la ligue.
    function carteTirage(e){
      const carte = el('article', 'bbm-fiche is-tirage');
      carte.dataset.e = e.id;
      const equipes = el('div', 'bbm-egalite');
      [e.equipe, ...e.egalite].forEach(code => { const t = el('span', 'bbm-egalite-eq'); t.append(logoEq(code), nomEquipe(code)); equipes.append(t); });
      const quandTirage = el('div', 'bbm-chrono');
      if(e.tiragePrevu){
        const reste = el('strong', 'bbm-reste', tempsRestant(e.tiragePrevu));
        reste.dataset.fin = e.tiragePrevu;
        quandTirage.append(el('span', null, 'En direct dans'), reste, el('span', 'bbm-fin', fQuand(e.tiragePrevu)));
      }else quandTirage.append(el('span', null, 'Heure du tirage à venir'));
      const pied = el('div', 'bbm-pied');
      pied.append(el('span', null, 'Les jetons des équipes à égalité restent bloqués jusqu’au tirage.'));
      if(e.tiragePrevu && dateDe(e.tiragePrevu) <= new Date()){
        const voir = el('button', 'bbm-bouton', '🎲 Regarder le tirage');
        voir.type = 'button';
        voir.addEventListener('click', () => spectacle.lancer(e));
        pied.append(voir);
      }
      carte.append(punaise(), ligneJoueur(e), el('div', 'bbm-tirage-titre', `🎲 Tirage au sort à venir · ${e.mise} jetons`), equipes, quandTirage, pied);
      return carte;
    }

    function cibler(n, temporaire){
      n.classList.add('is-ciblee');
      if(temporaire) inst.apres(1500, () => n.classList.remove('is-ciblee'));
    }

    function render(){
      noms.clear();
      donnees.equipes.forEach(eq => noms.set(eq.code, eq.nom));
      const enCours = donnees.encheres.filter(e => e.statut === 'En cours').sort((a, b) => dateDe(a.fin) - dateDe(b.fin));
      const tirages = donnees.encheres.filter(e => e.statut === 'Tirage');
      // Filtres position / équipe : seulement les fiches ; l'historique reste complet.
      majEquipes([...enCours, ...tirages]);
      const garde = e => E.correspond(e, filtresEtat);
      const enCoursVus = enCours.filter(garde), tiragesVus2 = tirages.filter(garde);
      const filtre = !!(filtresEtat.position || filtresEtat.equipe);
      fiches.replaceChildren(...tiragesVus2.map(carteTirage), ...enCoursVus.map(carteEnCours));
      aucuneEnCours.hidden = !!(enCoursVus.length || tiragesVus2.length);
      aucuneEnCours.textContent = filtre && (enCours.length || tirages.length) ? 'Aucune enchère pour ces filtres.'
        : E.ouvert() ? 'Aucune enchère en cours. Lance la première !' : 'Les enchères ne sont pas encore ouvertes.';
      compteEnCours.textContent = !enCours.length ? '' : filtre ? `(${enCoursVus.length} sur ${enCours.length})` : '(' + enCours.length + ')';

      // Jetons : une tuile par équipe, dans l'ordre alphabétique ; engagés et dépensés s'il y en a.
      saison.textContent = donnees.saison ? '· Saison ' + donnees.saison : '';
      jetons.replaceChildren(...donnees.equipes.slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(eq => {
        const tuile = el('div', 'bbm-tuile' + (eq.disponibles < eq.depart ? ' is-active' : ''));
        tuile.title = `${eq.nom} : ${eq.disponibles} disponibles · ${eq.engages} engagés · ${eq.depenses} dépensés`;
        const texte = el('div', 'bbm-tuile-texte');
        texte.append(el('span', 'bbm-tuile-nom', eq.nom), el('strong', 'bbm-dispo', eq.disponibles));
        const detail = [eq.engages && eq.engages + ' engagés', eq.depenses && eq.depenses + ' dépensés'].filter(Boolean).join(' · ');
        if(detail) texte.append(el('span', 'bbm-tuile-detail', detail));
        tuile.append(logoEq(eq.code), texte);
        return tuile;
      }));

      renderHistorique();
      spectacle.surveiller(donnees.encheres);
      lc.compte.textContent = `${enCours.length} enchère${enCours.length > 1 ? 's' : ''} en cours`;

      // Lien partagé (e=<id>, anciennes ancres #e-<id>) : la fiche, ou le bloc d'historique si l'enchère est finie.
      if(!ancreSuivie){
        let n = fiches.querySelector(`[data-e="${sel(cible)}"]`);
        if(!n){
          n = listeHisto.querySelector(`[data-h="${sel(cible)}"]`);
          const d = n && n.querySelector('details');
          if(d){ d.open = true; blocsOuverts.set(cible, true); }
        }
        if(n){
          ancreSuivie = true;
          cibler(n, false);
          requestAnimationFrame(() => n.scrollIntoView({ block: 'start' }));
        }
      }
    }

    // Historique groupé par enchère : un bloc par joueur, mises de la plus récente à la plus ancienne ;
    // blocs triés par dernière activité ; en cours ouverts, terminés repliés (choix du lecteur gardé).
    function renderHistorique(){
      const encheres = new Map(donnees.encheres.map(e => [e.id, e]));
      const parEnchere = new Map();
      donnees.mises.forEach(m => { if(!parEnchere.has(m.id)) parEnchere.set(m.id, []); parEnchere.get(m.id).push(m); });
      // Une enchère sans mise enregistrée (ligne ajoutée à la main) a aussi son bloc.
      encheres.forEach((e, id) => { if(!parEnchere.has(id)) parEnchere.set(id, []); });
      const t = s => dateDe(s).getTime() || 0;
      const blocs = [...parEnchere.entries()].map(([id, mises]) => {
        mises.sort((a, b) => t(b.date) - t(a.date));
        const e = encheres.get(id) || { id, joueur: (mises[0] || {}).joueur || '?', statut: '', equipe: (mises[0] || {}).equipe, mise: (mises[0] || {}).mise, egalite: [] };
        const derniere = Math.max(...mises.map(m => t(m.date)), e.statut === 'En cours' ? 0 : t(e.fin));
        return { id, e, mises, derniere };
      }).sort((a, b) => b.derniere - a.derniere).slice(0, HISTORIQUE_MAX);

      listeHisto.replaceChildren(...blocs.map(({ id, e, mises }) => {
        const enCours = e.statut === 'En cours';
        const egalite = e.egalite || [];
        const bloc = el('li', 'bbm-groupe' + (enCours ? ' is-en-cours' : e.statut === 'Annulée' ? ' is-annulee' : ' is-terminee'));
        bloc.dataset.h = id;
        const details = el('details');
        details.open = blocsOuverts.has(id) ? blocsOuverts.get(id) : enCours;
        details.addEventListener('toggle', () => blocsOuverts.set(id, details.open));
        const resume = el('summary', 'bbm-groupe-tete');
        const titre = el('div', 'bbm-groupe-titre');
        const etat = enCours ? (egalite.length ? `Égalité : ${[e.equipe, ...egalite].map(nomEquipe).join(', ')}` : `En tête : ${nomEquipe(e.equipe)}`)
          : e.statut === 'Annulée' ? 'Annulée'
          : e.statut === 'Tirage' ? `🎲 Tirage à venir : ${[e.equipe, ...egalite].map(nomEquipe).join(', ')}`
          : `🏁 ${nomEquipe(e.equipe)}` + (egalite.length ? ' (tirage au sort)' : '');
        titre.append(nomJoueur(e.joueur, false), el('span', null, `${etat} · ${mises.length} mise${mises.length > 1 ? 's' : ''}`));
        resume.append(logoEq(e.equipe), titre);
        if(e.statut !== 'Annulée') resume.append(el('span', 'bbm-montant-petit', e.mise));
        details.append(resume);

        const liste = el('ol', 'bbm-fil-mises');
        mises.forEach((m, i) => {
          const li = el('li', 'bbm-evt');
          const corps = el('div', 'bbm-evt-corps');
          const phrase = el('span', 'bbm-evt-texte');
          // Une 2e mise (ou plus) à 1000 rejoint l'égalité au lieu de surenchérir.
          const egale = i < mises.length - 1 && m.mise >= E.REGLES.miseMaximale && mises[i + 1].mise >= E.REGLES.miseMaximale;
          phrase.append(el('strong', null, nomEquipe(m.equipe)), i === mises.length - 1 ? ' lance l’enchère' : egale ? ' égale à ' + m.mise : ' surenchérit');
          corps.append(phrase, el('time', null, fQuand(m.date)));
          li.append(logoEq(m.equipe), corps, el('span', 'bbm-montant-petit', m.mise));
          liste.append(li);
        });
        details.append(liste);
        // Enchère gagnée au tirage au sort : on peut revoir l'animation.
        if(e.statut === 'Terminée' && egalite.length){
          const revoir = el('button', 'bbm-lien-carnet', '🎲 Revoir le tirage');
          revoir.type = 'button';
          revoir.addEventListener('click', () => spectacle.revoir(e));
          details.append(revoir);
        }
        if(enCours){
          const aller = el('button', 'bbm-lien-carnet', 'Voir l’enchère');
          aller.type = 'button';
          aller.addEventListener('click', () => {
            const carte = fiches.querySelector(`[data-e="${sel(id)}"]`);
            if(carte){ carte.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'center' }); cibler(carte, true); }
          });
          details.append(aller);
        }
        bloc.append(details);
        return bloc;
      }));
      aucunHisto.hidden = !!blocs.length;
    }

    function montrer(etat){ et.montrer(etat); page.hidden = etat !== 'data'; }
    async function load({ background = false } = {}){
      if(!background) montrer('chargement');
      try{
        const d = await E.charger();
        if(!inst.actif) return;
        donnees = d;
        montrer('data');
        render();
        lc.maj.textContent = heureMaj();
      }catch(err){
        console.error(err);
        if(!background && inst.actif) montrer('erreur');
      }
    }

    load();
    // Avant l'ouverture : décompte en haut de la feuille (disparaît à l'heure).
    const dc = decompte(inst, () => load({ background: true }));
    if(dc) zoneDecompte.append(dc);
    // Comptes à rebours chaque seconde ; données fraîches chaque minute.
    inst.chaque(1000, () => racine.querySelectorAll('.bbm-reste').forEach(s => { s.textContent = tempsRestant(s.dataset.fin); }));
    inst.chaque(60000, () => { if(!document.hidden) load({ background: true }); });
    return racine;
  }

  /* ---------- Tirage au sort en direct ----------
     À l'heure programmée par la ligue (colonne « Tirage prévu »), le Worker fait le tirage
     (au plus une minute plus tard). Ici, un rouleau de logos défile, ralentit et s'arrête sur
     le gagnant dès que le résultat arrive dans le classeur. « Revoir le tirage » rejoue l'animation. */
  function creerSpectacle(inst, nomEquipe, nomJoueur, recharger){
    const LARGEUR = 132;           // largeur d'une case du rouleau (px) — même valeur dans le CSS
    const CROISIERE = 0.9;         // px/ms (~7 cases par seconde)
    const DEFILEMENT_MIN = 12000;  // ms de défilement minimum en direct
    const RALENTI = 11000;         // ms de ralentissement (environ)
    const PAUSE = 700;             // ms d'arrêt sur la case avant l'annonce
    let actif = null, sondage = null;
    const minuteurs = new Map();
    const melange = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

    function construire(joueur, candidats){
      const scene = el('dialog', 'bbm-tirage');
      scene.setAttribute('aria-label', 'Tirage au sort');
      const boite = el('div', 'bbm-tirage-boite');
      const fenetre = el('div', 'bbm-tirage-fenetre');
      const ruban = el('div', 'bbm-tirage-ruban');
      // Assez de répétitions pour défiler plusieurs tours avant de s'arrêter.
      const tours = Math.max(14, Math.ceil(60 / candidats.length));
      for(let t = 0; t < tours; t++) candidats.forEach(code => {
        const c = el('div', 'bbm-tirage-case');
        const i = logoEq(code); i.loading = 'eager';
        c.append(i, el('span', null, nomEquipe(code)));
        ruban.append(c);
      });
      fenetre.append(ruban, el('div', 'bbm-tirage-repere'));
      const etat = el('p', 'bbm-tirage-etat', 'Le sort est lancé…');
      etat.setAttribute('aria-live', 'polite');
      const fermer = el('button', 'bbm-tirage-fermer', 'Fermer');
      fermer.type = 'button';
      fermer.addEventListener('click', arreter);
      boite.append(el('p', 'bbm-tirage-sur', '🎲 Tirage au sort'), nomJoueur(joueur, false), fenetre, etat, fermer);
      scene.append(boite);
      // Échap : ferme le tirage seulement (la feuille des enchères reste ouverte).
      scene.addEventListener('cancel', ev => { ev.preventDefault(); arreter(); });
      document.body.append(scene);
      try{ scene.showModal(); }catch(e){ scene.setAttribute('open', ''); }
      fermer.focus({ preventScroll: true });
      return { scene, fenetre, ruban, etat };
    }

    // Position « pos » (px le long du rouleau) placée au centre de la fenêtre ; la case sous le repère est grossie.
    function placer(){
      const centre = actif.fenetre.clientWidth / 2;
      actif.ruban.style.transform = `translateX(${centre - actif.pos}px)`;
      const i = Math.floor(actif.pos / LARGEUR);
      if(i !== actif.sous){
        const avant = actif.ruban.children[actif.sous], apres = actif.ruban.children[i];
        if(avant) avant.classList.remove('is-sous');
        if(apres) apres.classList.add('is-sous');
        actif.sous = i;
      }
    }

    function demarrer(id, joueur, candidats, minimum){
      if(actif) arreter();
      if(!inst.vivant()) return;
      const r = reduit();
      actif = Object.assign({ id, joueur, candidats, pos: candidats.length * LARGEUR + LARGEUR / 2, vitesse: CROISIERE,
        gagnant: null, debut: performance.now(), minimum, sous: -1, reduit: r }, construire(joueur, candidats));
      actif.cycle = candidats.length * LARGEUR;
      let avant = performance.now();
      const moi = actif;
      const boucle = maintenant => {
        if(actif !== moi || moi.gagnant) return;
        moi.pos += moi.vitesse * Math.max(0, maintenant - avant);
        avant = maintenant;
        // Rouleau répété : on revient d'un tour en arrière sans que ça se voie.
        if(moi.pos > 3 * moi.cycle) moi.pos -= moi.cycle;
        placer();
        moi.raf = requestAnimationFrame(boucle);
      };
      if(r){ moi.etat.textContent = 'Tirage en cours…'; placer(); }
      else moi.raf = requestAnimationFrame(boucle);
    }

    // Ralentit et s'arrête sur une case du gagnant ; attend d'abord le défilement minimum.
    function atterrir(gagnant){
      if(!actif || actif.gagnant || actif.attente) return;
      const moi = actif;
      const reste = moi.reduit ? 0 : moi.minimum - (performance.now() - moi.debut);
      if(reste > 0){
        moi.attente = setTimeout(() => { if(actif === moi){ moi.attente = null; atterrir(gagnant); } }, reste);
        return;
      }
      moi.gagnant = gagnant;
      cancelAnimationFrame(moi.raf);
      const n = moi.candidats.length;
      // Recule d'un nombre entier de tours (invisible) pour garder de la marge sur le rouleau.
      while(moi.pos > 2 * moi.cycle) moi.pos -= moi.cycle;
      const depart = moi.pos;
      // Ralentissement « quintique » : vitesse de départ = 5 × distance / durée (raccord sans à-coup).
      let j = Math.ceil((depart + CROISIERE * RALENTI / 5) / LARGEUR);
      while(moi.candidats[j % n] !== gagnant && j < moi.ruban.children.length - 1) j++;
      // Arrêt un peu décalé dans la case : on ne sait pas d'avance de quel côté ça tombe.
      const cible = j * LARGEUR + LARGEUR * (0.3 + Math.random() * 0.4);
      const duree = moi.reduit ? 0 : Math.min(15000, 5 * (cible - depart) / CROISIERE);
      const t0 = performance.now();
      const ease = t => 1 - Math.pow(1 - t, 5);
      moi.etat.textContent = 'Ça ralentit…';
      const fin = () => {
        if(actif !== moi) return;
        moi.pos = cible; placer();
        if(moi.ruban.children[j]) moi.ruban.children[j].classList.add('is-gagnant');
        moi.etat.replaceChildren(el('strong', null, `🏆 ${nomEquipe(gagnant)} remporte ${B.prenomNom(moi.joueur)} !`));
        moi.scene.classList.add('is-fini');
        if(!moi.reduit) confettis(moi.scene);
      };
      if(!duree){ fin(); return; }
      const pas = maintenant => {
        if(actif !== moi) return;
        const t = Math.min(1, (maintenant - t0) / duree);
        moi.pos = depart + (cible - depart) * ease(t);
        placer();
        if(t < 1) moi.raf = requestAnimationFrame(pas);
        else{ moi.etat.textContent = '…'; moi.pause = setTimeout(fin, PAUSE); }
      };
      moi.raf = requestAnimationFrame(pas);
    }

    function confettis(scene){
      const couleurs = ['#FF8A3D', '#FFD43B', '#69DB7C', '#4DABF7', '#F783AC', '#ffffff'];
      for(let i = 0; i < 90; i++){
        const c = el('span', 'bbm-confetti');
        c.style.left = Math.random() * 100 + '%';
        c.style.background = couleurs[i % couleurs.length];
        c.style.animationDelay = Math.random() * 0.6 + 's';
        c.style.animationDuration = 2.4 + Math.random() * 1.8 + 's';
        c.style.transform = `rotate(${Math.random() * 360}deg)`;
        scene.append(c);
      }
    }

    function arreter(){
      if(!actif) return;
      const a = actif;
      actif = null;
      cancelAnimationFrame(a.raf);
      clearTimeout(a.attente);
      clearTimeout(a.pause);
      try{ if(a.scene.open && a.scene.close) a.scene.close(); }catch(e){ /* rien */ }
      a.scene.remove();
    }

    // En direct : défile jusqu'à ce que le résultat arrive (voir surveiller).
    function lancer(e){ demarrer(e.id, e.joueur, melange([e.equipe, ...e.egalite]), DEFILEMENT_MIN); }
    // Après coup : même animation, plus courte avant le ralentissement.
    function revoir(e){
      demarrer(e.id, e.joueur, melange([e.equipe, ...e.egalite]), 4000);
      atterrir(e.equipe);
    }

    // À chaque mise à jour : lance le direct à l'heure, pose l'arrivée quand le résultat est
    // dans le classeur, et sonde le classeur aux 4 s autour du tirage.
    function surveiller(encheres){
      const maintenant = Date.now();
      let imminent = false;
      encheres.forEach(e => {
        // Tirage en attente, ou programmé d'avance sur une enchère à égalité encore en cours.
        const attend = e.statut === 'Tirage' || (e.statut === 'En cours' && e.egalite.length);
        if(!attend || !e.tiragePrevu) return;
        const ms = dateDe(e.tiragePrevu).getTime() - maintenant;
        if(ms <= 0){
          // Heure passée depuis moins de 10 min : direct lancé une seule fois automatiquement.
          if(!tiragesVus.has(e.id) && ms > -10 * 60000){ tiragesVus.add(e.id); lancer(e); }
        }else if(ms < 3 * 60000){
          imminent = true;
          if(!minuteurs.has(e.id)) minuteurs.set(e.id, inst.apres(ms, () => { tiragesVus.add(e.id); lancer(e); recharger(); }));
        }
      });
      if(actif && !actif.gagnant){
        const e = encheres.find(x => x.id === actif.id);
        if(e && e.statut === 'Terminée') atterrir(e.equipe);
        else if(e && e.statut === 'Tirage') actif.etat.textContent = 'Le sort est lancé… résultat dans un instant';
      }
      const rapide = imminent || (actif && !actif.gagnant);
      if(rapide && !sondage) sondage = inst.chaque(4000, () => recharger());
      if(!rapide && sondage){ inst.annuler(sondage); sondage = null; }
    }

    inst.aLaFin(arreter);
    return { lancer, revoir, surveiller, arreter };
  }

  /* =========================================================================
     3. REPÊCHAGE — Draft 2026 : une feuille de sélections par ronde
     ========================================================================= */
  const RP = { GID: '1234530076', CACHE: 'draftCache_' + SHEET_ID + '_1234530076' };

  function lienEquipe(code, texte, cls){
    const slug = B.slugEq(code);
    if(!slug) return el('span', cls, texte);
    const a = el('a', cls, texte);
    a.href = B.lien('equipe', { team: slug });
    a.title = B.nomEq(code);
    return a;
  }

  function construireRepechage(){
    const inst = nouvelleInstance('repechage');
    const st = { rounds: [], totalPicks: 0, query: '' };

    const racine = el('div', 'bbm-rep');
    const tete = B.grand('bbm-rep-tete');
    const outils = el('div', 'bbm-outils');
    outils.append(champRecherche(inst, 'Rechercher un joueur ou une équipe…', 'Rechercher un joueur ou une équipe', v => { st.query = v; render(); }),
      boutonActualiser(() => charger({ background: true })));
    const lc = ligneCompte();
    const et = etats('Impossible de charger les données.', () => charger());
    tete.append(el('p', 'bbm-rep-sur', 'Ligue LNHQ · Bureau du repêchage'), el('h2', 'bbm-rep-titre', 'Draft 2026'),
      el('p', 'bbm-rep-sous', 'Ordre de sélection, ronde par ronde'), outils, lc.ligne, et.charge, et.erreur);
    const rondes = el('div', 'bb-mur bbm-rondes');
    rondes.hidden = true;
    const vide = el('p', 'bbm-vide bbm-sur-liege');
    vide.hidden = true;
    racine.append(tete, rondes, vide, B.postits([['Équipes →', B.lien('equipes')], ['Agents libres →', B.lien('agents')]]));

    const cellsToRows = table => table.rows.map(r => (r.c || []).map(c => c ? (c.f != null ? c.f : (c.v != null ? String(c.v) : '')) : ''));
    function appliquer(rows){
      const picks = [];
      rows.forEach(r => {
        const player = (r[5] || '').trim();
        if(player === '') return;   // choix pas encore fait
        picks.push({ overall: parseInt(r[0], 10) || 0, round: parseInt(r[1], 10) || 0, team: (r[4] || '').trim(), player, pos: (r[6] || '').trim(), ovr: (r[7] || '').trim() });
      });
      const parRonde = new Map();
      picks.forEach(p => { if(!parRonde.has(p.round)) parRonde.set(p.round, []); parRonde.get(p.round).push(p); });
      st.rounds = [...parRonde.keys()].sort((a, b) => a - b).map(r => ({ round: r, picks: parRonde.get(r).sort((a, b) => a.overall - b.overall) }));
      st.totalPicks = picks.length;
    }

    const correspond = (p, q) => !q || (p.player + ' ' + p.team + ' ' + p.pos).toLocaleLowerCase('fr-FR').includes(q);
    function render(){
      const q = st.query.trim().toLocaleLowerCase('fr-FR');
      let shown = 0, i = 0;
      const feuilles = [];
      st.rounds.forEach(({ round, picks }) => {
        const vus = picks.filter(p => correspond(p, q));
        if(q && !vus.length) return;
        shown += vus.length;
        const f = el('div', 'bbm-ronde');
        const t = el('div', 'bbm-ronde-tete');
        t.append(el('h3', 'bbm-ronde-nom', 'Ronde ' + round), el('span', 'bbm-ronde-compte', vus.length + (vus.length > 1 ? ' sélections' : ' sélection')));
        const table = el('table', 'bbm-tab-rep'), thead = el('thead'), hr = el('tr'), tbody = el('tbody');
        ['#', 'Équipe', 'Joueur', 'Pos', 'OVR'].forEach((h, k) => { const th = el('th', k === 0 || k === 4 ? 'is-num' : null, h); th.scope = 'col'; hr.append(th); });
        thead.append(hr);
        vus.forEach(p => {
          const tr = el('tr');
          const tdNum = el('td', 'is-num'); tdNum.append(el('span', 'bbm-choix', p.overall));
          const tdEq = el('td'), cel = el('span', 'bbm-eq');
          const lg = B.logo(p.team); lg.onerror = () => { lg.style.display = 'none'; };
          cel.append(lg, lienEquipe(p.team, p.team, 'bbm-eq-lien'));
          tdEq.append(cel);
          const tdJ = el('td', 'bbm-rep-joueur', p.player);
          if(p.player.includes(',')) tdJ.dataset.joueur = p.player;
          tdJ.title = p.player;
          tr.append(tdNum, tdEq, tdJ, el('td', 'bbm-rep-pos', p.pos), el('td', 'is-num bbm-rep-ovr', p.ovr));
          tbody.append(tr);
        });
        table.append(thead, tbody);
        f.append(t, table);
        feuilles.push(B.epinglee('', 440, 600, f, i++, true));
      });
      rondes.replaceChildren(...feuilles);
      lc.compte.textContent = q ? `${shown} résultat${shown > 1 ? 's' : ''}`
        : `${st.totalPicks} sélection${st.totalPicks > 1 ? 's' : ''} effectuée${st.totalPicks > 1 ? 's' : ''} jusqu'à maintenant`;
      const rien = shown === 0 && !!q;
      vide.hidden = !rien;
      if(rien) vide.textContent = `Aucun résultat pour « ${st.query} ».`;
    }

    function montrer(etat){
      et.montrer(etat);
      rondes.hidden = etat !== 'data';
      if(etat === 'data') render(); else vide.hidden = true;
    }
    async function charger({ background = false } = {}){
      if(!background) montrer('chargement');
      try{
        const rows = cellsToRows(await gviz(`gid=${RP.GID}&headers=0`));
        if(!inst.actif) return;
        appliquer(rows);
        cache.ecrire(RP.CACHE, { rows });
        montrer('data');
        lc.maj.textContent = heureMaj();
      }catch(err){
        console.error(err);
        if(!background && inst.actif) montrer('erreur');
      }
    }

    const enCache = cache.lire(RP.CACHE);
    if(enCache && enCache.rows){
      appliquer(enCache.rows);
      montrer('data');
      lc.maj.textContent = DEJA_EN_CACHE;
      charger({ background: true });
    }else charger();
    return racine;
  }

  /* =========================================================================
     4. MASSE SALARIALE — le grand livre
     ========================================================================= */
  const MS = {
    GID: '900003016',
    // Cachées : VILLE, TM, LG (toujours vide), colonnes R et suivantes, « MOY. DISPO ».
    HIDDEN_COLUMNS: [1, 2, 3, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 'MOY. DISPO'],
    HIGHLIGHT_COLUMNS: [10],   // MASSE
    COLUMN_TEXT_COLOR: { PLAFOND: 'positive', PLANCHER: 'negative' },
    CACHE: 'sheetCache_' + SHEET_ID + '_900003016',
  };
  // Ville (colonne VILLE, en anglais) → slug de la page équipe.
  const TEAM_SLUG_BY_CITY = {
    'anaheim':'anaheim', 'boston':'boston', 'buffalo':'buffalo', 'calgary':'calgary',
    'carolina':'carolina', 'chicago':'chicago', 'colorado':'colorado', 'columbus':'columbus',
    'dallas':'dallas', 'detroit':'detroit', 'edmonton':'edmonton', 'florida':'florida',
    'los angeles':'los-angeles', 'minnesota':'minnesota', 'montréal':'montreal', 'montreal':'montreal',
    'nashville':'nashville', 'new jersey':'new-jersey', 'ny islanders':'ny-islanders',
    'ny rangers':'ny-rangers', 'ottawa':'ottawa', 'philadelphia':'philadelphia',
    'pittsburgh':'pittsburgh', 'san jose':'san-jose', 'seattle':'seattle', 'st. louis':'st-louis',
    'tampa bay':'tampa-bay', 'toronto':'toronto', 'utah':'utah', 'vancouver':'vancouver',
    'vegas':'vegas', 'washington':'washington', 'winnipeg':'winnipeg',
  };

  function construireMasse(){
    const inst = nouvelleInstance('masse');
    const st = { columns: [], rows: [], filtered: [], rawLabels: [], sortCol: -1, sortDir: 1, query: '' };
    let sansContrat = { cles: new Set(), parEquipe: {} };

    const g = B.grand('bbm-livre');
    const tete = el('header', 'bbm-livre-tete');
    tete.append(el('p', 'bbm-livre-sur', 'Ligue LNHQ · Comptabilité'), el('h2', 'bbm-livre-titre', 'Grand livre — Masse salariale'),
      el('p', 'bbm-livre-sous', 'Effectifs, masse, espace sous le plafond et au-dessus du plancher, équipe par équipe'));
    const outils = el('div', 'bbm-outils');
    outils.append(champRecherche(inst, 'Rechercher…', 'Rechercher dans les données', v => { st.query = v; render(); }),
      boutonActualiser(() => charger({ background: true })));
    const lc = ligneCompte();
    const et = etats('Impossible de charger les données.', () => charger());
    const defile = el('div', 'bbm-defile bbm-defile-livre');
    defile.hidden = true; defile.tabIndex = 0;
    defile.setAttribute('role', 'region'); defile.setAttribute('aria-label', 'Masse salariale des équipes (défile horizontalement)');
    const table = el('table', 'bbm-tab bbm-tab-livre'), thead = el('thead'), rangeeTete = el('tr'), tbody = el('tbody');
    thead.append(rangeeTete); table.append(thead, tbody); defile.append(table);
    const note = el('div', 'bbm-note');
    const vide = el('p', 'bbm-vide'); vide.hidden = true;
    g.append(tete, outils, lc.ligne, et.charge, et.erreur, defile, note, vide,
      B.postits([['Agents libres →', B.lien('agents')], ['Transactions →', B.lien('transactions')], ['Équipes →', B.lien('equipes')]]));

    function lienDe(row){
      const ville = String(row.raw[1] || '').trim().toLowerCase();
      const slug = TEAM_SLUG_BY_CITY[ville] || B.slugEq(String(row.raw[2] || '').trim().toUpperCase());
      return slug ? B.lien('equipe', { team: slug }) : null;
    }

    function parseTable(table){
      const rawLabels = table.cols.map((c, i) => c.label || c.id || ('Colonne ' + (i + 1)));
      st.rawLabels = rawLabels;
      const isHidden = correspondColonne(MS.HIDDEN_COLUMNS, rawLabels), isHighlight = correspondColonne(MS.HIGHLIGHT_COLUMNS, rawLabels);
      const couleur = {};
      Object.entries(MS.COLUMN_TEXT_COLOR).forEach(([nom, k]) => {
        const i = rawLabels.findIndex(l => l.trim().toLowerCase() === nom.toLowerCase());
        if(i !== -1) couleur[i] = k;
      });
      st.columns = rawLabels.map((label, i) => ({ rawLabel: label, label, isNumeric: table.cols[i].type === 'number', isHighlight: isHighlight(i), textColor: couleur[i] || null }))
        .filter((_, i) => !isHidden(i));
      st.rows = table.rows.map(r => {
        const raw = (r.c || []).map(cell => cell ? (cell.f != null ? cell.f : (cell.v != null ? String(cell.v) : '')) : '');
        return { raw, display: raw.filter((_, i) => !isHidden(i)) };
      });
    }

    function appliquer(){
      const q = st.query.trim().toLocaleLowerCase('fr-FR');
      st.filtered = trier(st.rows.filter(r => !q || r.display.some(v => String(v).toLocaleLowerCase('fr-FR').includes(q))), st);
    }

    function renderCorps(){
      const iCode = st.rawLabels.findIndex(l => l.trim().toUpperCase() === 'TM');
      const iMasse = st.rawLabels.findIndex(l => l.trim().toUpperCase() === 'MASSE');
      const argent = v => { const n = Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/[,\s]/g, '')); return isNaN(n) ? 0 : n; };
      const touchees = [];
      tbody.replaceChildren(...st.filtered.map(row => {
        const code = iCode >= 0 ? String(row.raw[iCode] || '').toUpperCase() : '';
        const noms = code ? (sansContrat.parEquipe[code] || []) : [];
        if(noms.length) touchees.push(`${row.raw[iCode]} (${noms.join(', ')})`);
        const tr = el('tr');
        row.display.forEach((val, i) => {
          const col = st.columns[i];
          const td = el('td', i === 0 ? 'bbm-col-nom' : null);
          const lien = i === 0 ? lienDe(row) : null;
          if(lien){
            const a = el('a', 'bbm-eq-lien', val);
            a.href = lien;
            const lg = code ? B.logo(code) : null;
            if(lg){ lg.className = 'bbm-livre-logo'; td.append(lg); }
            td.append(a);
          }else{
            td.textContent = val;
            if(col.isNumeric) td.classList.add('is-num');
          }
          if(col.isHighlight) td.classList.add('bbm-masse');
          if(col.textColor) td.classList.add(col.textColor === 'positive' ? 'bbm-vert' : 'bbm-rouge');
          // Jauge du plafond (habillage écran) : part du plafond utilisée = masse ÷ (masse + espace sous le plafond).
          if(col.rawLabel.trim().toUpperCase() === 'PLAFOND' && iMasse >= 0){
            const masse = argent(row.raw[iMasse]), espace = argent(val);
            if(masse > 0 && masse + espace > 0){
              const pct = Math.max(0, Math.min(100, 100 * masse / (masse + espace)));
              td.style.setProperty('--bbm-pct', pct.toFixed(1));
              td.title = Math.round(pct) + ' % du plafond utilisé';
            }
          }
          // Masse avec des joueurs sans contrat LNH : astérisque et explication au survol.
          if(noms.length && col.rawLabel.trim().toUpperCase() === 'MASSE'){
            td.textContent = '*' + td.textContent;
            td.classList.add('bbm-etoile');
            td.title = `Comprend ${noms.length} joueur${noms.length > 1 ? 's' : ''} sans contrat LNH (contrat fictif LNHQ) : ${noms.join(', ')}`;
          }
          tr.append(td);
        });
        return tr;
      }));
      // Note sous le tableau : quelles équipes ont des joueurs sans contrat LNH.
      if(touchees.length){
        const p = SC.note([]);
        if(p.lastChild) p.lastChild.textContent = ' Masse avec des joueurs sans contrat LNH (contrat fictif LNHQ) : ' + touchees.join(' · ') + '.';
        note.replaceChildren(p);
      }else note.replaceChildren();
    }

    function render(){
      appliquer();
      enTeteTriable(rangeeTete, st.columns, st, render, (col, i) => [i === 0 ? 'bbm-col-nom' : '', col.isHighlight ? 'bbm-masse' : ''].filter(Boolean).join(' ') || null);
      renderCorps();
      const total = st.rows.length, n = st.filtered.length;
      lc.compte.textContent = st.query ? `${n} résultat${n > 1 ? 's' : ''} sur ${total}` : `${total} ligne${total > 1 ? 's' : ''}`;
      vide.hidden = n !== 0;
      if(n === 0) vide.textContent = st.query ? `Aucun résultat pour « ${st.query} ».` : 'Aucune donnée à afficher.';
    }

    function montrer(etat){
      et.montrer(etat);
      defile.hidden = etat !== 'data';
      if(etat === 'data') render(); else{ vide.hidden = true; note.replaceChildren(); }
    }
    async function charger({ background = false } = {}){
      if(!background) montrer('chargement');
      try{
        const t = await gviz(`gid=${MS.GID}`);
        if(!inst.actif) return;
        parseTable(t);
        cache.ecrire(MS.CACHE, { table: t });
        montrer('data');
        lc.maj.textContent = heureMaj();
      }catch(err){
        console.error(err);
        if(!background && inst.actif) montrer('erreur');
      }
    }

    SC.charger().then(sc => { sansContrat = sc; if(inst.actif && !defile.hidden) renderCorps(); });

    const enCache = cache.lire(MS.CACHE);
    let depuisCache = false;
    if(enCache && enCache.table){ try{ parseTable(enCache.table); depuisCache = true; }catch(e){ depuisCache = false; } }
    if(depuisCache){
      montrer('data');
      lc.maj.textContent = DEJA_EN_CACHE;
      charger({ background: true });
    }else charger();
    return g;
  }

  /* =========================================================================
     Enregistrement des feuilles
     ========================================================================= */
  B.section('agents', { titre: 'Agents libres', construire: p => construireAgents(p), quitter: () => arreter('agents') });
  B.section('encheres', { titre: 'Enchères des agents libres', construire: p => construireEncheres(p), quitter: () => arreter('encheres') });
  B.section('repechage', { titre: 'Repêchage — Draft 2026', construire: () => construireRepechage(), quitter: () => arreter('repechage') });
  B.section('masse', { titre: 'Masse salariale', construire: () => construireMasse(), quitter: () => arreter('masse') });
})();
