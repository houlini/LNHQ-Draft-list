/* =========================================================================
   Babillard LNHQ — module « equipe » : le dossier d'une équipe.
   Une chemise cartonnée aux couleurs de l'équipe, épinglée au liège, avec deux
   onglets : Salaires (registre comptable : résumé, 4 tableaux par position,
   choix de repêchage) et Alignement (tableau tactique : 4 trios, 3 paires,
   2 gardiens, réservistes ; cartes de alignement.js).
   Reprend toutes les fonctions de l'ancienne page equipe.html.
   Adresse : #equipe?team=<slug>[&vue=alignement][&joueur=Nom, Prénom]
   ========================================================================= */
(function(){
  const B = window.BB;
  if(!B) return;
  const el = B.el;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Configuration (reprise de equipe.html) ---------- */
  const SHEET_ID = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';
  const DGS_GID = '82046881'; // onglet "DGS" : DG, gamertag, Discord par équipe
  const URL_ALIGNEMENT_DG = 'https://dg.lnhq.ca/alignement.html';

  // Équipe (slug de l'adresse) → gid de son onglet.
  const TEAM_GIDS = {
    'montreal': { name: 'Montréal Canadiens', gid: '1659712154', code: 'MTL' },
    'toronto': { name: 'Toronto Maple Leafs', gid: '1170343586', code: 'TOR' },
    'ottawa': { name: 'Ottawa Senators', gid: '1278633271', code: 'OTT' },
    'boston': { name: 'Boston Bruins', gid: '1044373152', code: 'BOS' },
    'buffalo': { name: 'Buffalo Sabres', gid: '807424961', code: 'BUF' },
    'detroit': { name: 'Detroit Red Wings', gid: '2108797472', code: 'DET' },
    'florida': { name: 'Florida Panthers', gid: '2131146317', code: 'FLA' },
    'tampa-bay': { name: 'Tampa Bay Lightning', gid: '1612306797', code: 'TBL' },
    'carolina': { name: 'Carolina Hurricanes', gid: '1919598722', code: 'CAR' },
    'columbus': { name: 'Columbus Blue Jackets', gid: '1874895112', code: 'CBJ' },
    'new-jersey': { name: 'New Jersey Devils', gid: '1923421187', code: 'NJD' },
    'ny-islanders': { name: 'New York Islanders', gid: '597333970', code: 'NYI' },
    'ny-rangers': { name: 'New York Rangers', gid: '978631121', code: 'NYR' },
    'philadelphia': { name: 'Philadelphia Flyers', gid: '805190508', code: 'PHI' },
    'pittsburgh': { name: 'Pittsburgh Penguins', gid: '954059850', code: 'PIT' },
    'washington': { name: 'Washington Capitals', gid: '1616951952', code: 'WSH' },
    'utah': { name: 'Utah Mammoth', gid: '1828953075', code: 'UTA' },
    'chicago': { name: 'Chicago Blackhawks', gid: '218518637', code: 'CHI' },
    'colorado': { name: 'Colorado Avalanche', gid: '183375770', code: 'COL' },
    'dallas': { name: 'Dallas Stars', gid: '1464526439', code: 'DAL' },
    'minnesota': { name: 'Minnesota Wild', gid: '1161473907', code: 'MIN' },
    'nashville': { name: 'Nashville Predators', gid: '1918447380', code: 'NSH' },
    'st-louis': { name: 'St. Louis Blues', gid: '849304283', code: 'STL' },
    'winnipeg': { name: 'Winnipeg Jets', gid: '79614139', code: 'WPG' },
    'anaheim': { name: 'Anaheim Ducks', gid: '219196397', code: 'ANA' },
    'calgary': { name: 'Calgary Flames', gid: '840133937', code: 'CGY' },
    'edmonton': { name: 'Edmonton Oilers', gid: '2014767334', code: 'EDM' },
    'los-angeles': { name: 'Los Angeles Kings', gid: '1516021951', code: 'LAK' },
    'san-jose': { name: 'San Jose Sharks', gid: '1186100424', code: 'SJS' },
    'seattle': { name: 'Seattle Kraken', gid: '868766828', code: 'SEA' },
    'vancouver': { name: 'Vancouver Canucks', gid: '1843924531', code: 'VAN' },
    'vegas': { name: 'Vegas Golden Knights', gid: '721738512', code: 'VGK' },
  };
  const SLUG_DE_CODE = Object.fromEntries(Object.entries(TEAM_GIDS).map(([slug, t]) => [t.code, slug]));
  // Ordre et noms courts du sélecteur (mêmes que le menu Équipes de l'ancien site).
  const LISTE = (window.LNHQ_TEAMS && window.LNHQ_TEAMS.length ? [...window.LNHQ_TEAMS]
    : Object.entries(TEAM_GIDS).map(([slug, t]) => ({ name: t.name, slug, code: t.code })))
    .filter(t => TEAM_GIDS[t.slug]);

  // Couleurs par équipe (primaire = accent, dark = bandeau) : celles de equipe.html.
  const TEAM_COLORS = {
    anaheim: { primary:'#F47A38', dark:'#0D0D0D' },
    boston: { primary:'#FFB81C', dark:'#000000' },
    buffalo: { primary:'#FCB514', dark:'#002654' },
    calgary: { primary:'#C8102E', dark:'#4B0009' },
    carolina: { primary:'#CC0000', dark:'#000000' },
    chicago: { primary:'#CF0A2C', dark:'#000000' },
    colorado: { primary:'#6F263D', dark:'#041E42' },
    columbus: { primary:'#CE1126', dark:'#002654' },
    dallas: { primary:'#006847', dark:'#111111' },
    detroit: { primary:'#CE1126', dark:'#000000' },
    edmonton: { primary:'#FF4C00', dark:'#041E42' },
    florida: { primary:'#C8102E', dark:'#041E42' },
    'los-angeles': { primary:'#8C9396', dark:'#000000' },
    minnesota: { primary:'#A6192E', dark:'#154734' },
    montreal: { primary:'#AF1E2D', dark:'#192168' },
    nashville: { primary:'#FFB81C', dark:'#041E42' },
    'new-jersey': { primary:'#CE1126', dark:'#000000' },
    'ny-islanders': { primary:'#F47D30', dark:'#00539B' },
    'ny-rangers': { primary:'#CE1126', dark:'#001E60' },
    ottawa: { primary:'#C52032', dark:'#000000' },
    philadelphia: { primary:'#F74902', dark:'#000000' },
    pittsburgh: { primary:'#FCB514', dark:'#000000' },
    'san-jose': { primary:'#006D75', dark:'#000000' },
    seattle: { primary:'#99D9D9', dark:'#001628' },
    'st-louis': { primary:'#FCB514', dark:'#002F87' },
    'tampa-bay': { primary:'#0057B8', dark:'#000000' },
    toronto: { primary:'#003E7E', dark:'#000000' },
    utah: { primary:'#69B3E7', dark:'#000000' },
    vancouver: { primary:'#00843D', dark:'#041C2C' },
    vegas: { primary:'#B4975A', dark:'#101820' },
    washington: { primary:'#C8102E', dark:'#041E42' },
    winnipeg: { primary:'#004C97', dark:'#041E42' },
  };
  const rgb = hex => { const c = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); };
  const hexDe = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  function idealTextColor(hex){
    const [r, g, b] = rgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#12181F' : '#FFFFFF';
  }
  const lightenHex = (hex, amt) => hexDe(rgb(hex).map(ch => ch + (255 - ch) * amt));
  const darkenHex = (hex, amt) => hexDe(rgb(hex).map(ch => ch * (1 - amt)));
  const melanger = (a, b, t) => { const x = rgb(a), y = rgb(b); return hexDe(x.map((v, i) => v + (y[i] - v) * t)); };
  const KRAFT = '#c9a36a';

  // Variables de couleur, limitées à la feuille de l'équipe.
  function couleurs(noeud, slug){
    const c = TEAM_COLORS[slug];
    if(!c) return;
    const carton = melanger(c.primary, KRAFT, 0.26);
    const v = {
      '--bbe-c': c.primary, '--bbe-c-ink': idealTextColor(c.primary), '--bbe-soft': lightenHex(c.primary, 0.82),
      '--bbe-s': c.dark, '--bbe-s-ink': idealTextColor(c.dark),
      '--bbe-carton': carton, '--bbe-carton-fonce': darkenHex(carton, 0.2), '--bbe-carton-clair': lightenHex(carton, 0.14),
      '--bbe-carton-ink': idealTextColor(carton),
      // Cartes de l'alignement (alignement.css : --al-couleur / --al-sombre, posées sur .bbe-tableau).
      '--bbe-al-sombre': darkenHex(c.dark, 0.35),
    };
    Object.entries(v).forEach(([k, x]) => noeud.style.setProperty(k, x));
  }

  /* ---------- Drapeaux (colonne NAT) ---------- */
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
  function drapeau(raw){
    const span = el('span', 'bbe-nat');
    const code = (raw || '').trim().toLowerCase();
    const iso2 = code.length === 2 ? code : NAT_TO_ISO2[code];
    if(iso2 && /^[a-z]{2}$/.test(iso2)){
      const img = el('img', 'bbe-drapeau');
      img.src = `https://flagcdn.com/24x18/${iso2}.png`;
      img.alt = raw.toUpperCase(); img.title = raw.toUpperCase();
      img.width = 20; img.height = 15; img.loading = 'lazy';
      img.onerror = () => { span.textContent = raw; };
      span.append(img);
    }else span.textContent = raw;
    return span;
  }

  /* =========================================================================
     Lecture et interprétation du rapport d'équipe (structure en sections)
     ========================================================================= */
  const SEASON_LABELS = ['2026-27','2027-28','2028-29','2029-30','2030-31','2031-32','2032-33','2033-34','2034-35','2035-36'];
  const SECTION_NAMES = ['ATTAQUANTS', 'DÉFENSEURS', 'GARDIENS', 'ESPOIRS'];
  const PLAYER_HEADERS = ['Joueur', 'OVR', 'Âge', 'NAT', 'PO', 'TIR', 'GR', 'Poids', 'Ans', ...SEASON_LABELS];
  // Index, dans une ligne brute de la feuille, de chaque colonne ci-dessus.
  const PLAYER_COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  const INFOBULLES = { OVR: 'Overall', 'Âge': 'Âge', NAT: 'Nationalité', PO: 'Position', TIR: 'Côté du tir', GR: 'Grandeur', Poids: 'Poids (lb)', Ans: 'Années de contrat restantes' };

  const cellsToRows = table => table.rows.map(r => (r.c || []).map(c => c ? (c.f != null ? c.f : (c.v != null ? String(c.v) : '')) : ''));

  function parseSheet(rows){
    const g = (r, i) => (rows[r] && rows[r][i] != null) ? rows[r][i] : '';
    const summary = { masse: g(1, 2), espace: g(2, 2), tot: g(2, 14), att: g(2, 15), def: g(2, 16), gar: g(2, 17), esp: g(2, 18), moyAge: g(2, 19), totalEquipe: null };
    const sections = [], picks = [];
    let i = 3;
    while(i < rows.length){
      const label = (rows[i][1] || '').trim();
      if(SECTION_NAMES.includes(label)){
        const players = [];
        let j = i + 1;
        while(j < rows.length){
          const l2 = (rows[j][1] || '').trim();
          if(l2 === ''){ j++; continue; }
          if(l2.startsWith('TOTAL') || SECTION_NAMES.includes(l2) || l2 === 'CHOIX') break;
          players.push(rows[j]);
          j++;
        }
        let totalRow = null;
        if(j < rows.length && (rows[j][1] || '').trim().startsWith('TOTAL')){ totalRow = rows[j].slice(); j++; }
        sections.push({ name: label, players, totalRow });
        i = j;
      }else if(label === 'CHOIX'){
        let j = i + 1;
        while(j < rows.length && (rows[j][1] || '').trim() !== ''){ picks.push(rows[j][1]); j++; }
        i = j;
      }else if(label.startsWith('TOTAL')){
        summary.totalEquipe = rows[i];
        i++;
      }else i++;
    }
    return { summary, sections, picks };
  }

  const average = nums => nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  function heightToInches(str){ const m = String(str || '').match(/(\d+)'\s*(\d+)/); return m ? parseInt(m[1], 10) * 12 + parseInt(m[2], 10) : null; }
  function inchesToHeight(inches){ const feet = Math.floor(inches / 12); return `${feet}'${Math.round(inches - feet * 12)}"`; }

  // Âge moyen du groupe LNH (espoirs exclus, comme TOT/ATT/DEF/GAR).
  function computeAvgAge(sections){
    const ages = [];
    sections.filter(s => s.name !== 'ESPOIRS').forEach(s => s.players.forEach(p => { const n = parseFloat(p[3]); if(!Number.isNaN(n)) ages.push(n); }));
    return ages.length ? average(ages).toFixed(2) : '';
  }
  function computeCounts(sections){
    const byName = name => (sections.find(s => s.name === name) || { players: [] }).players.length;
    const att = byName('ATTAQUANTS'), def = byName('DÉFENSEURS'), gar = byName('GARDIENS'), esp = byName('ESPOIRS');
    return { att, def, gar, esp, tot: att + def + gar };
  }
  // Moyennes (OVR, âge, grandeur, poids, années) d'une section, écrites dans sa ligne TOTAL :
  // elles n'existent pas dans la feuille.
  function applySectionAverages(section){
    if(!section.totalRow || !section.players.length) return;
    const ps = section.players;
    const nums = i => ps.map(p => parseFloat(p[i])).filter(n => !Number.isNaN(n));
    const ovrs = nums(2), ages = nums(3), weights = nums(8), years = nums(9);
    const heights = ps.map(p => heightToInches(p[7])).filter(n => n != null);
    if(ovrs.length) section.totalRow[2] = average(ovrs).toFixed(1);
    if(ages.length) section.totalRow[3] = average(ages).toFixed(2);
    if(heights.length) section.totalRow[7] = inchesToHeight(average(heights));
    if(weights.length) section.totalRow[8] = Math.round(average(weights)).toString();
    if(years.length) section.totalRow[9] = average(years).toFixed(1);
  }
  // Moyenne d'équipe (Att.+Déf.+Gard., espoirs exclus) d'une colonne brute.
  function computeTeamAverage(sections, rawCol, isHeight){
    const vals = [];
    sections.filter(s => s.name !== 'ESPOIRS').forEach(s => s.players.forEach(p => {
      if(isHeight){ const inches = heightToInches(p[rawCol]); if(inches != null) vals.push(inches); }
      else{ const n = parseFloat(p[rawCol]); if(!Number.isNaN(n)) vals.push(n); }
    }));
    return average(vals);
  }
  function analyser(rows){
    const parsed = parseSheet(rows);
    const s = parsed.summary;
    s.moyAge = computeAvgAge(parsed.sections);
    Object.assign(s, computeCounts(parsed.sections));
    const avgOvr = computeTeamAverage(parsed.sections, 2);
    s.moyOvr = avgOvr != null ? avgOvr.toFixed(1) : '';
    const avgWeight = computeTeamAverage(parsed.sections, 8);
    s.moyPoids = avgWeight != null ? Math.round(avgWeight).toString() : '';
    const avgHeight = computeTeamAverage(parsed.sections, 7, true);
    s.moyGrandeur = avgHeight != null ? inchesToHeight(avgHeight) : '';
    parsed.sections.forEach(applySectionAverages);
    return parsed;
  }

  /* ---------- Lecture du Sheet (headers=0, comme l'ancienne page) ---------- */
  async function gvizBrut(gid){
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&gid=${gid}&headers=0&t=${Date.now()}`, { cache: 'no-store' });
    if(!res.ok) throw new Error('http_' + res.status);
    const m = (await res.text()).match(/setResponse\(([\s\S]*)\);\s*$/);
    if(!m) throw new Error('format_inattendu');
    const json = JSON.parse(m[1]);
    if(json.status === 'error') throw new Error(json.errors && json.errors[0] && json.errors[0].reason || 'erreur_gviz');
    return cellsToRows(json.table);
  }
  // Cache local : même clé que l'ancienne page (affichage immédiat, puis actualisation).
  const cleCache = gid => 'teamCache_' + SHEET_ID + '_' + gid;
  function lireCache(gid){ try{ const raw = localStorage.getItem(cleCache(gid)); return raw ? JSON.parse(raw) : null; }catch(e){ return null; } }
  function ecrireCache(gid, rows){ try{ localStorage.setItem(cleCache(gid), JSON.stringify({ rows, ts: Date.now() })); }catch(e){} }

  /* ---------- Formats ---------- */
  const fArgent = new Intl.NumberFormat('fr-CA');
  function formatMoney(v){
    const n = parseFloat(String(v).replace(/[^\d.-]/g, ''));
    if(Number.isNaN(n) || v === '') return v || '';
    return fArgent.format(Math.round(n)) + ' $';
  }
  // Salaires par saison : reformatés si nombre ; texte (UFA, RFA…) tel quel ; 0 $ masqué.
  function formatSeasonValue(raw){
    const val = (raw || '').trim();
    if(val === '') return '';
    if(!/^-?[\d\s,.$]+$/.test(val)) return val;
    const n = parseFloat(val.replace(/[^\d.-]/g, ''));
    if(Number.isNaN(n) || n === 0) return '';
    return fArgent.format(Math.round(n)) + ' $';
  }
  const fHeure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const fModifie = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* =========================================================================
     Recherche d'un joueur dans toutes les équipes (PLAYERSDATABASE, colonne Z = équipe)
     Suggestions par nom, sans accents ; un choix ouvre le dossier de son équipe
     (joueur= surligne sa ligne), ou les agents libres (UFA).
     ========================================================================= */
  let joueursLigue = null, chargementLigue = null;
  function chargerLigue(){
    if(chargementLigue) return chargementLigue;
    const q = encodeURIComponent("select A, B, C, H, Z where Z <> '' and H <> 'CHOIX'");
    chargementLigue = B.gvizTable('sheet=PLAYERSDATABASE&tq=' + q).then(t => {
      joueursLigue = t.rows.map(r => (r.c || []).map(c => c ? String(c.f != null ? c.f : (c.v != null ? c.v : '')).trim() : ''))
        .map(l => {
          const code = (l[4] || '').toUpperCase();
          const v = (l[1] || '').indexOf(',');
          const nom = l[0] || (v > 0 ? l[1].slice(v + 1).trim() + ' ' + l[1].slice(0, v).trim() : l[1] || '');
          return { id: l[1] || '', nom, ov: Number(l[2]) || 0, po: l[3] || '', code, slug: SLUG_DE_CODE[code] || '', ufa: code === 'UFA', cle: sansAccents(nom + ' ' + (l[1] || '')) };
        })
        .filter(j => j.id && (j.slug || j.ufa));
    }).catch(() => { joueursLigue = []; chargementLigue = null; });
    return chargementLigue;
  }
  let nRecherche = 0;
  function recherche(ctx){
    const n = ++nRecherche, idListe = 'bbe-sg-' + n;
    const boite = el('div', 'bbe-recherche'); boite.setAttribute('role', 'search');
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'bbe-loupe'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/>';
    const champ = el('input', 'bbe-champ');
    Object.assign(champ, { type: 'search', placeholder: 'Trouver un joueur…', autocomplete: 'off', spellcheck: false });
    champ.id = 'bbe-recherche-' + n;
    [['aria-label', 'Rechercher un joueur'], ['aria-autocomplete', 'list'], ['aria-controls', idListe], ['aria-expanded', 'false'], ['role', 'combobox']]
      .forEach(([k, v]) => champ.setAttribute(k, v));
    const liste = el('ul', 'bbe-suggestions'); liste.id = idListe; liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-label', 'Joueurs trouvés'); liste.hidden = true;
    boite.append(svg, champ, liste);
    let choix = [], actif = -1, minuterie = 0;

    function surligner(texte, mots){
      const frag = document.createDocumentFragment();
      const base = sansAccents(texte);
      const premier = mots.map(m => base.indexOf(m)).filter(i => i >= 0).sort((a, b) => a - b)[0];
      if(premier == null){ frag.append(texte); return frag; }
      const mot = mots.find(m => base.indexOf(m) === premier);
      const mark = el('mark', null, texte.slice(premier, premier + mot.length));
      frag.append(texte.slice(0, premier), mark, texte.slice(premier + mot.length));
      return frag;
    }
    function fermer(){ liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); actif = -1; }
    function aller(j){
      fermer();
      if(j.ufa) B.ouvrir('agents', { q: j.nom });   // agent libre : la liste des agents, filtrée sur son nom
      else B.ouvrir('equipe', { team: j.slug, joueur: j.id });
    }
    async function chercher(){
      const mots = sansAccents(champ.value).split(/[\s,]+/).filter(Boolean);
      if(!mots.length){ fermer(); return; }
      if(!joueursLigue) await chargerLigue();
      if(sansAccents(champ.value).split(/[\s,]+/).filter(Boolean).join(' ') !== mots.join(' ')) return;   // tapé entre-temps
      // Tous les mots présents ; ceux dont le nom ou le prénom commence par le 1er mot d'abord.
      const debut = j => j.cle.split(/[\s,]+/).some(p => p.startsWith(mots[0])) ? 0 : 1;
      choix = (joueursLigue || []).filter(j => mots.every(m => j.cle.includes(m)))
        .sort((a, b) => debut(a) - debut(b) || b.ov - a.ov).slice(0, 8);
      actif = choix.length ? 0 : -1;
      afficher(mots);
    }
    function marquerActif(){
      [...liste.children].forEach((li, i) => li.setAttribute('aria-selected', i === actif ? 'true' : 'false'));
      if(actif >= 0) champ.setAttribute('aria-activedescendant', idListe + '-' + actif); else champ.removeAttribute('aria-activedescendant');
      const li = liste.children[actif];
      if(li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }
    function afficher(mots){
      liste.replaceChildren();
      if(!choix.length) liste.append(el('li', 'bbe-sg-vide', 'Aucun joueur trouvé dans une équipe.'));
      choix.forEach((j, i) => {
        const li = el('li', 'bbe-sg');
        li.id = idListe + '-' + i;
        li.setAttribute('role', 'option');
        const ov = el('span', 'bbe-sg-ov', j.ov || '–');
        const texte = el('span', 'bbe-sg-nom');
        const b = el('b'); b.append(surligner(j.nom, mots));
        texte.append(b, el('small', null, [j.po, j.ufa ? 'Agent libre' : TEAM_GIDS[j.slug].name].filter(Boolean).join(' · ')));
        li.append(ov, texte);
        if(!j.ufa){ const img = B.logo(j.code); img.className = 'bbe-sg-logo'; li.append(img); }
        li.addEventListener('mousedown', ev => { ev.preventDefault(); aller(j); });
        liste.append(li);
      });
      liste.hidden = false;
      champ.setAttribute('aria-expanded', 'true');
      marquerActif();
    }
    champ.addEventListener('focus', chargerLigue, { once: true });
    champ.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(chercher, 120); if(ctx) ctx.minuteries.push(minuterie); });
    champ.addEventListener('keydown', ev => {
      if(ev.key === 'Escape' && !liste.hidden){ ev.stopPropagation(); fermer(); return; }   // Échap ferme la liste, pas la feuille
      if(liste.hidden || !choix.length) return;
      if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
        ev.preventDefault();
        actif = (actif + (ev.key === 'ArrowDown' ? 1 : -1) + choix.length) % choix.length;
        marquerActif();
      }else if(ev.key === 'Enter'){
        ev.preventDefault();
        if(actif >= 0) aller(choix[actif]);
      }
    });
    champ.addEventListener('blur', () => { const t = setTimeout(fermer, 100); if(ctx) ctx.minuteries.push(t); });
    return boite;
  }

  /* =========================================================================
     Choix d'une équipe : médaillons sur une plaque de bois (fenêtre ou feuille entière)
     ========================================================================= */
  function grilleEquipes(slugCourant, vue){
    const g = el('div', 'bbe-grille-eq');
    LISTE.forEach(t => {
      const courant = t.slug === slugCourant;
      const a = el(courant ? 'span' : 'a', 'bbe-eq' + (courant ? ' is-courant' : ''));
      if(courant) a.setAttribute('aria-current', 'page');
      else a.href = B.lien('equipe', { team: t.slug, vue: vue === 'alignement' ? 'alignement' : null });
      const m = el('span', 'bb-medaille'); m.append(B.logo(t.code));
      a.append(m, el('span', 'bbe-eq-nom', t.name));
      g.append(a);
    });
    return g;
  }
  function dialogueEquipes(ctx){
    const d = el('dialog', 'bbe-dialogue');
    const idTitre = 'bbe-dlg-titre-' + (++nRecherche);
    d.setAttribute('aria-labelledby', idTitre);
    const tete = el('div', 'bbe-dialogue-tete');
    const h = el('h2', null, 'Choisir une équipe'); h.id = idTitre;
    const x = el('button', 'bbe-dialogue-fermer', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Fermer');
    x.addEventListener('click', () => d.close());
    tete.append(h, x);
    const corps = el('div', 'bbe-dialogue-corps');
    d.append(tete, corps);
    // Clic sur le fond (hors de la plaque) : ferme.
    d.addEventListener('click', e => {
      if(e.target === d) d.close();
      else if(e.target.closest && e.target.closest('a[href]')) d.close();
    });
    d.ouvrir = () => {
      // Changer d'équipe garde la vue Alignement.
      corps.replaceChildren(grilleEquipes(ctx.slug, ctx.vue));
      if(d.showModal) d.showModal(); else d.setAttribute('open', '');
      const cur = corps.querySelector('a');
      if(cur) cur.focus({ preventScroll: true });
    };
    return d;
  }
  function sansEquipe(){
    const racine = el('div', 'bbe bbe-sans');
    const note = el('div', 'bbe-note');
    note.append(el('i', 'bb-punaise haut'), el('p', null, 'Choisis une équipe ci-dessous pour afficher sa liste de joueurs.'), recherche(null));
    const plaque = el('section', 'bbe-plaque');
    plaque.setAttribute('aria-label', 'Choisir une équipe');
    plaque.append(el('h3', null, 'Choisir une équipe'), grilleEquipes('', 'salaires'));
    racine.append(note, plaque);
    return racine;
  }

  /* =========================================================================
     Le dossier
     ========================================================================= */
  let courant = null;
  function terminer(){
    if(!courant) return;
    courant.vivant = false;
    courant.minuteries.forEach(clearTimeout);
    if(courant.dialogue && courant.dialogue.open) try{ courant.dialogue.close(); }catch(e){}
    courant = null;
  }
  const vivant = ctx => ctx.vivant && courant === ctx;

  function construire(params){
    terminer();
    const slug = (params.get('team') || '').trim().toLowerCase();
    const team = TEAM_GIDS[slug] || null;
    if(!team) return sansEquipe();
    const ctx = {
      vivant: true, slug, team, joueur: (params.get('joueur') || '').trim(),
      vue: params.get('vue') === 'alignement' ? 'alignement' : 'salaires',
      donnees: null, sansContrat: null, joueurMontre: false, alignementCharge: false, minuteries: [],
    };
    courant = ctx;

    const racine = el('div', 'bbe');
    couleurs(racine, slug);
    ctx.racine = racine;

    const chemise = el('section', 'bbe-chemise');
    chemise.setAttribute('aria-label', 'Dossier : ' + team.name);
    // Onglets de la chemise : Salaires / Alignement.
    const onglets = el('div', 'bbe-onglets'); onglets.setAttribute('role', 'group'); onglets.setAttribute('aria-label', 'Vue de l’équipe');
    ctx.boutons = [['salaires', 'Salaires'], ['alignement', 'Alignement']].map(([v, t]) => {
      const b = el('button', 'bbe-onglet', t); b.type = 'button'; b.dataset.vue = v;
      b.setAttribute('aria-controls', 'bbe-panneau-' + v);
      b.addEventListener('click', () => changerVue(ctx, v));
      onglets.append(b);
      return b;
    });

    const dos = el('div', 'bbe-dos');
    dos.append(el('i', 'bb-punaise tl'), el('i', 'bb-punaise tr'));

    // En-tête : étiquette du dossier (logo, nom, DG) et outils (choix d'équipe, recherche).
    const entete = el('header', 'bbe-entete');
    const etiq = el('div', 'bbe-etiquette');
    const logo = B.logo(team.code); logo.className = 'bbe-etiquette-logo'; logo.loading = 'eager';
    const txt = el('div', 'bbe-etiquette-texte');
    txt.append(el('small', null, 'Dossier d’équipe · ' + team.code + ' · saison ' + B.saison()), el('h2', 'bbe-nom', team.name));
    ctx.dg = el('div', 'bbe-dg'); ctx.dg.hidden = true;
    txt.append(ctx.dg);
    etiq.append(logo, txt);

    const outils = el('div', 'bbe-outils');
    const dlg = dialogueEquipes(ctx);
    ctx.dialogue = dlg;
    const changer = el('button', 'bbe-changer'); changer.type = 'button'; changer.setAttribute('aria-haspopup', 'dialog');
    const lg = B.logo(team.code); lg.className = 'bbe-changer-logo';
    const ns = 'http://www.w3.org/2000/svg', car = document.createElementNS(ns, 'svg');
    car.setAttribute('viewBox', '0 0 24 24'); car.setAttribute('class', 'bbe-caret'); car.setAttribute('aria-hidden', 'true');
    car.innerHTML = '<polyline points="6 9 12 15 18 9"/>';
    changer.append(lg, el('span', null, 'Changer d’équipe'), car);
    changer.addEventListener('click', () => dlg.ouvrir());
    outils.append(changer, recherche(ctx));
    entete.append(etiq, outils);

    // Panneau Salaires : le registre comptable.
    const pSal = el('div', 'bbe-panneau bbe-panneau-salaires'); pSal.id = 'bbe-panneau-salaires';
    const pile = el('div', 'bbe-pile');
    const reg = el('div', 'bbe-registre');
    const svgT = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use');
    svgT.setAttribute('class', 'bbe-trombone'); svgT.setAttribute('viewBox', '0 0 24 60'); svgT.setAttribute('aria-hidden', 'true'); svgT.setAttribute('preserveAspectRatio', 'none');
    use.setAttribute('href', '#trombone'); svgT.append(use);
    const regTete = el('div', 'bbe-registre-tete');
    ctx.compte = el('span', 'bbe-compte');
    ctx.maj = el('span', 'bbe-maj');
    const meta = el('p', 'bbe-meta'); meta.append(ctx.compte, ctx.maj);
    regTete.append(el('h3', 'bbe-registre-titre', 'Registre des salaires'), meta);
    ctx.chargement = el('p', 'bbe-chargement', 'On sort les feuilles du dossier…');
    ctx.erreur = el('div', 'bbe-erreur'); ctx.erreur.hidden = true; ctx.erreur.setAttribute('role', 'alert');
    const reessayer = el('button', 'bbe-bouton', 'Réessayer'); reessayer.type = 'button';
    reessayer.addEventListener('click', () => chargerDonnees(ctx));
    ctx.erreur.append(el('p', null, 'Impossible de charger les données.'), reessayer);
    ctx.contenu = el('div', 'bbe-donnees'); ctx.contenu.hidden = true;
    reg.append(svgT, regTete, ctx.chargement, ctx.erreur, ctx.contenu);
    pile.append(reg);
    pSal.append(pile);

    // Panneau Alignement : le tableau tactique (modifiable par le DG sur dg.lnhq.ca).
    const pAl = el('div', 'bbe-panneau bbe-panneau-alignement'); pAl.id = 'bbe-panneau-alignement';
    const tableau = el('div', 'bbe-tableau al-zone');
    const tTete = el('div', 'bbe-tableau-tete');
    const tTitre = el('div', 'bbe-tableau-titre');
    ctx.alEtat = el('p', 'bbe-al-etat', 'Chargement de l’alignement…');
    ctx.alEtat.setAttribute('aria-live', 'polite');
    tTitre.append(el('h3', null, 'Feuille de match'), ctx.alEtat);
    const modif = el('a', 'bbe-al-modifier', 'Modifier l’alignement (DG) →');
    modif.href = URL_ALIGNEMENT_DG + '?equipe=' + team.code;
    tTete.append(tTitre, modif);
    ctx.alContenu = el('div', 'bbe-al-contenu');
    tableau.append(tTete, ctx.alContenu, el('span', 'bbe-auget'));
    pAl.append(tableau);

    dos.append(entete, pSal, pAl);
    chemise.append(onglets, dos);
    racine.append(chemise, dlg);
    ctx.panneaux = { salaires: pSal, alignement: pAl };

    changerVue(ctx, ctx.vue, true);
    chargerDg(ctx);
    window.LNHQ_SANS_CONTRAT.charger().then(sc => {
      if(!vivant(ctx)) return;
      ctx.sansContrat = sc;
      if(ctx.donnees) rendre(ctx);
    });
    const cache = lireCache(team.gid);
    if(cache && cache.rows){
      try{
        ctx.donnees = analyser(cache.rows);
        basculer(ctx, {});
        ctx.maj.textContent = 'Dernières données enregistrées — actualisation en cours…';
      }catch(e){ ctx.donnees = null; }
      chargerDonnees(ctx, { background: !!ctx.donnees });
    }else chargerDonnees(ctx);
    return racine;
  }

  async function chargerDonnees(ctx, { background = false } = {}){
    if(!background) basculer(ctx, { loading: true });
    try{
      const rows = await gvizBrut(ctx.team.gid);
      if(!vivant(ctx)) return;
      ctx.donnees = analyser(rows);
      ecrireCache(ctx.team.gid, rows);
      basculer(ctx, {});
      ctx.maj.textContent = 'Mis à jour à ' + fHeure.format(new Date());
    }catch(err){
      console.error(err);
      if(vivant(ctx) && !background) basculer(ctx, { error: true });
    }
  }
  function basculer(ctx, { loading = false, error = false }){
    ctx.chargement.hidden = !loading;
    ctx.erreur.hidden = !error;
    const voir = !loading && !error && !!ctx.donnees;
    ctx.contenu.hidden = !voir;
    if(voir) rendre(ctx);
  }

  /* ---------- Infos du DG (onglet DGS) : colonnes repérées par leur NOM d'en-tête ---------- */
  async function chargerDg(ctx){
    try{
      const rows = await gvizBrut(DGS_GID);
      if(!vivant(ctx) || !rows.length) return;
      const header = rows[0].map(h => (h || '').trim().toUpperCase());
      const findCol = (...names) => header.findIndex(h => names.includes(h));
      const colCode = 2; // abréviation d'équipe (ANA, BOS…) : pas d'en-tête dans la feuille
      const colDg = findCol('DG'), colGamertag = findCol('GAMERTAG'), colDiscord = findCol('DISCORD');
      const ligne = rows.slice(1).find(r => (r[colCode] || '').trim().toUpperCase() === ctx.team.code);
      if(!ligne) return;
      const items = [['DG', colDg], ['Gamertag', colGamertag], ['Discord', colDiscord]]
        .map(([label, c]) => ({ label, value: c >= 0 ? (ligne[c] || '').trim() : '' })).filter(it => it.value);
      if(!items.length) return;
      ctx.dg.replaceChildren(...items.map(it => {
        const d = el('div', 'bbe-dg-item');
        d.append(el('span', 'bbe-dg-label', it.label), el('span', 'bbe-dg-valeur', it.value));
        return d;
      }));
      ctx.dg.hidden = false;
    }catch(e){ console.error('Infos DG non chargées:', e); }
  }

  /* ---------- Vues ---------- */
  function changerVue(ctx, vue, initiale){
    ctx.vue = vue;
    ctx.racine.classList.toggle('is-alignement', vue === 'alignement');
    ctx.boutons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    Object.entries(ctx.panneaux).forEach(([v, p]) => { p.hidden = v !== vue; });
    if(!initiale) B.majParams({ team: ctx.slug, vue: vue === 'alignement' ? 'alignement' : null, joueur: ctx.joueur || null });
    if(vue === 'alignement' && !ctx.alignementCharge) chargerAlignement(ctx);
    if(vue === 'salaires' && !initiale) montrerJoueur(ctx);
  }
  async function chargerAlignement(ctx){
    ctx.alignementCharge = true;
    const A = window.LNHQ_ALIGNEMENT;
    ctx.alEtat.textContent = 'Chargement de l’alignement…';
    try{
      const [joueurs, sauvegarde] = await Promise.all([A.chargerJoueurs(ctx.team.code), A.chargerSauvegarde(ctx.team.code)]);
      if(!vivant(ctx)) return;
      A.rendre(ctx.alContenu, A.composer(joueurs, sauvegarde));
      if(ctx.joueur) ctx.alContenu.querySelectorAll('.al-carte[data-joueur]').forEach(c => { if(c.dataset.joueur === ctx.joueur) c.classList.add('bbe-carte-cherchee'); });
      const quand = sauvegarde && sauvegarde.modifie ? new Date(sauvegarde.modifie) : null;
      ctx.alEtat.textContent = quand && !isNaN(quand)
        ? 'Alignement du DG, mis à jour le ' + fModifie.format(quand) + '.'
        : 'Alignement automatique (par position et overall) : le DG ne l’a pas encore modifié.';
    }catch(e){
      ctx.alignementCharge = false;
      if(vivant(ctx)) ctx.alEtat.textContent = 'Impossible de charger l’alignement pour le moment.';
    }
  }

  /* ---------- Rendu des salaires ---------- */
  const estSansContrat = (ctx, nom) => !!(ctx.sansContrat && nom && ctx.sansContrat.cles.has(window.LNHQ_SANS_CONTRAT.cle(nom)));
  const joueursSansContrat = ctx => ctx.donnees.sections.flatMap(s => s.players).map(p => p[PLAYER_COLS[0]] || '').filter(n => estSansContrat(ctx, n));

  function rendre(ctx){
    const d = ctx.donnees;
    const sc = joueursSansContrat(ctx);
    ctx.contenu.replaceChildren(rendreResume(ctx, sc), rendreSections(ctx, sc), rendrePicks(ctx));
    const n = d.sections.reduce((t, s) => t + s.players.length, 0);
    ctx.compte.textContent = ctx.team.name + ' — ' + n + ' joueur' + (n > 1 ? 's' : '');
    montrerJoueur(ctx);
  }

  function rendreResume(ctx, sc){
    const s = ctx.donnees.summary;
    const box = el('div', 'bbe-resume');
    [
      { label: 'Masse', value: formatMoney(s.masse), cls: 'is-argent is-positif', titre: 'Masse salariale' },
      { label: 'Espace', value: formatMoney(s.espace), cls: 'is-argent is-negatif', titre: 'Espace sous le plafond' },
      { label: 'Total', value: s.tot, titre: 'Joueurs (attaquants, défenseurs, gardiens)' },
      { label: 'Att.', value: s.att, titre: 'Attaquants' },
      { label: 'Déf.', value: s.def, titre: 'Défenseurs' },
      { label: 'Gard.', value: s.gar, titre: 'Gardiens' },
      { label: 'Esp.', value: s.esp, titre: 'Espoirs' },
      { label: 'Âge', value: s.moyAge, titre: 'Âge moyen' },
      { label: 'OVR', value: s.moyOvr, titre: 'Overall moyen' },
      { label: 'Poids', value: s.moyPoids, titre: 'Poids moyen (lb)' },
      { label: 'Taille', value: s.moyGrandeur, titre: 'Grandeur moyenne' },
    ].forEach(st => {
      if(st.value === '' || st.value == null) return;
      // OVR moyen → ratings de l'équipe par position (stats d'équipe).
      const lien = st.label === 'OVR';
      const c = el(lien ? 'a' : 'div', 'bbe-carte' + (st.cls ? ' ' + st.cls : '') + (lien ? ' is-lien' : ''));
      if(lien){ c.href = B.lien('stats-equipes', { equipe: ctx.team.code }); c.title = 'Ratings de l’équipe par position'; }
      else if(st.titre) c.title = st.titre;
      const v = el('span', 'bbe-carte-valeur', st.value);
      // La masse comprend des contrats fictifs (joueurs sans contrat LNH) : « * ».
      if(st.label === 'Masse' && sc.length){
        v.textContent = '*' + v.textContent;
        v.classList.add('is-aide');
        v.title = `Comprend ${sc.length} joueur${sc.length > 1 ? 's' : ''} sans contrat LNH (contrat fictif LNHQ) : ${sc.join(', ')}`;
      }
      c.append(el('span', 'bbe-carte-label', st.label), v);
      box.append(c);
    });
    return box;
  }

  function cellules(ctx, tr, ligne){
    const sansContrat = estSansContrat(ctx, ligne[PLAYER_COLS[0]]);
    PLAYER_COLS.forEach((ci, idx) => {
      const td = el('td');
      const raw = ligne[ci] || '';
      const argent = idx >= 9; // colonnes de saison
      if(idx === 3) td.append(drapeau(raw));
      else if(argent){
        td.textContent = formatSeasonValue(raw);
        if(sansContrat && /\d/.test(td.textContent)) window.LNHQ_SANS_CONTRAT.marquer(td);
      }else td.textContent = raw;
      if(argent || idx === 1 || idx === 2) td.classList.add('is-num');
      if(argent) td.classList.add('is-saison');
      tr.append(td);
    });
  }

  function rendreSections(ctx, sc){
    const wrap = el('div', 'bbe-sections');
    ctx.donnees.sections.forEach(section => {
      const players = section.players;
      const bloc = el('section', 'bbe-bloc');
      const titre = el('h4', 'bbe-bloc-titre');
      titre.append(el('span', 'bbe-bloc-nom', section.name), el('span', 'bbe-bloc-compte', players.length + (players.length > 1 ? ' joueurs' : ' joueur')));
      bloc.append(titre);
      if(!players.length){ bloc.append(el('p', 'bbe-bloc-vide', 'Aucun joueur.')); wrap.append(bloc); return; }

      const defile = el('div', 'bbe-defile');
      defile.tabIndex = 0;
      defile.setAttribute('role', 'region');
      defile.setAttribute('aria-label', section.name + ' (tableau défilant)');
      const table = el('table', 'bbe-table');
      const thead = el('thead'), hr = el('tr');
      PLAYER_HEADERS.forEach((h, idx) => {
        const th = el('th', null, h);
        th.scope = 'col';
        if(idx >= 1) th.className = 'is-num';
        if(idx >= 9) th.classList.add('is-saison');
        if(INFOBULLES[h]) th.title = INFOBULLES[h];
        hr.append(th);
      });
      thead.append(hr);
      const tbody = el('tbody');
      players.forEach(p => {
        const tr = el('tr');
        const id = (p[1] || '').trim();
        if(ctx.joueur && id === ctx.joueur) tr.classList.add('bbe-cherche');
        cellules(ctx, tr, p);
        if(id.includes(',')){
          // Nom → ses stats ; carte de stats au survol.
          const td = tr.children[0];
          const a = el('a', 'bbe-lien-stats', td.textContent);
          a.href = B.lien('stats', { joueur: id });
          td.replaceChildren(a);
          td.dataset.joueur = id;
        }
        tr.children[0].classList.add('bbe-col-nom');
        tbody.append(tr);
      });
      if(section.totalRow){
        const tr = el('tr', 'bbe-total');
        cellules(ctx, tr, section.totalRow);
        tr.children[0].textContent = section.totalRow[1] || '';
        tr.children[0].classList.add('bbe-col-nom');
        tbody.append(tr);
      }
      table.append(thead, tbody);
      defile.append(table);
      bloc.append(defile);
      wrap.append(bloc);
    });
    if(sc.length){ const n = window.LNHQ_SANS_CONTRAT.note(sc); n.classList.add('bbe-note-sc'); wrap.append(n); }
    return wrap;
  }

  function rendrePicks(ctx){
    const picks = ctx.donnees.picks;
    const bloc = el('section', 'bbe-bloc bbe-picks');
    if(!picks.length){ bloc.hidden = true; return bloc; }
    const titre = el('h4', 'bbe-bloc-titre');
    titre.append(el('span', 'bbe-bloc-nom', 'Choix de repêchage'), el('span', 'bbe-bloc-compte', picks.length + ' choix'));
    const ul = el('ul', 'bbe-picks-liste');
    // « 1re ronde 2027 (MTL) » : logo de l'équipe d'origine, et « obtenu de … » si échangé.
    picks.forEach(p => {
      const li = el('li', 'bbe-pick');
      const m = /^(.*?)\s*\(([A-Z]{3})\)\s*$/.exec(p);
      if(m){
        const img = B.logo(m[2]); img.title = B.nomEq(m[2]);
        li.append(img, el('span', 'bbe-pick-texte', m[1]));
        if(m[2] !== ctx.team.code) li.append(el('span', 'bbe-pick-via', 'obtenu de ' + m[2]));
      }else li.textContent = p;
      ul.append(li);
    });
    bloc.append(titre, ul);
    return bloc;
  }

  // Arrivée par la recherche : on amène le joueur à l'écran (une seule fois).
  function montrerJoueur(ctx){
    if(!ctx.joueur || ctx.joueurMontre || ctx.vue !== 'salaires' || !ctx.racine.isConnected || !ctx.pret) return;
    const tr = ctx.contenu.querySelector('tr.bbe-cherche');
    if(!tr) return;
    ctx.joueurMontre = true;
    requestAnimationFrame(() => tr.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduit.matches ? 'auto' : 'smooth' }));
  }

  B.section('equipe', {
    titre: params => (TEAM_GIDS[(params.get('team') || '').trim().toLowerCase()] || {}).name || 'Équipe',
    sommaire: 'equipes',
    construire,
    apres(params, noeud){
      const ctx = courant;
      if(!ctx || ctx.racine !== noeud) return;
      // Après l'envol de la feuille (420 ms) : le défilement se mesure sur la feuille en place.
      const t = setTimeout(() => { ctx.pret = true; montrerJoueur(ctx); }, reduit.matches ? 0 : 450);
      ctx.minuteries.push(t);
    },
    quitter: terminer,
  });
})();
