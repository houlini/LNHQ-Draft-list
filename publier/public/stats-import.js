/* LNHQ — import des stats de joueurs (publier.lnhq.ca/stats-import.html, dirigeants).
   Bientôt une section de la page « Gestion Admin ». Le CSV (export du jeu, lu par Google)
   est vérifié ici avant l'import :
     - arithmétique : P = B + A, %T = B / T, BAN + BIN ≤ B, BG ≤ B, BAN ≤ PAN, BIN ≤ PIN,
       %MJ = MJG / MJ, TG/M × PJ ≈ MIN ; la colonne A_VERIFIER de l'export devient une remarque ;
     - noms : « Z. Werenski » doit exister dans PLAYERSDATABASE (nom + initiale) ; sinon,
       suggestions par nom de famille ;
     - équipes : PJ ≤ matchs de l'équipe ; totaux du CSV ≤ résultats réels (onglet RESULTATS),
       en retirant le but de fusillade (TB) : il n'est attribué à personne et ne fait pas de BG.
   Une colonne incohérente est décochée d'office. Le script revérifie la forme et remplace
   l'onglet public STATS_JOUEURS. */
(function(){
  const $ = id => document.getElementById(id);
  const SHEET_ID = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';

  // Colonnes : clé interne, entêtes acceptées (export du jeu ou français), libellé.
  // Deux types d'export : patineurs (onglet STATS_JOUEURS) et gardiens (STATS_GARDIENS),
  // reconnus par leurs entêtes (SV% / GAA = gardiens).
  const FIXES = [
    { cle: 'joueur', entetes: ['PLAYER', 'JOUEUR'], nom: 'Joueur', fixe: true },
    { cle: 'po', entetes: ['POS', 'PO', 'POSITION'], nom: 'PO', fixe: true },
  ];
  const TYPES = {
    patineurs: { nom: 'patineurs', onglet: 'STATS_JOUEURS', colonnes: null, nombres: null, pourcents: ['pct', 'pmj'] },
    gardiens: { nom: 'gardiens', onglet: 'STATS_GARDIENS', pourcents: [],
      colonnes: FIXES.concat([
        { cle: 'pj', entetes: ['GP', 'PJ'], nom: 'PJ' },
        { cle: 'v', entetes: ['W', 'V'], nom: 'V' },
        { cle: 'd', entetes: ['L', 'D'], nom: 'D' },
        { cle: 'dp', entetes: ['OTL', 'DP'], nom: 'DP' },
        { cle: 'bl', entetes: ['SO', 'BL'], nom: 'BL' },
        { cle: 'parr', entetes: ['SV%', '%ARR'], nom: '%ARR' },
        { cle: 'moy', entetes: ['GAA', 'MOY'], nom: 'MOY' },
        { cle: 'arr', entetes: ['S', 'SV', 'ARR'], nom: 'ARR' },
        { cle: 'tc', entetes: ['SA', 'TC'], nom: 'TC' },
        { cle: 'bc', entetes: ['GA', 'BC'], nom: 'BC' },
        { cle: 'min', entetes: ['MIN'], nom: 'MIN' },
        { cle: 'pun', entetes: ['PIM', 'PUN'], nom: 'PUN' },
        { cle: 'b', entetes: ['G', 'B'], nom: 'B' },
        { cle: 'a', entetes: ['A'], nom: 'A' },
        { cle: 'p', entetes: ['P', 'PTS'], nom: 'P' },
      ]),
      nombres: ['pj', 'v', 'd', 'dp', 'bl', 'parr', 'moy', 'arr', 'tc', 'bc', 'min', 'pun', 'b', 'a', 'p'] },
  };
  TYPES.patineurs.colonnes = FIXES.concat([
    { cle: 'pj', entetes: ['GP', 'PJ'], nom: 'PJ' },
    { cle: 'b', entetes: ['G', 'B', 'BUTS'], nom: 'B' },
    { cle: 'a', entetes: ['A', 'PASSES'], nom: 'A' },
    { cle: 'p', entetes: ['P', 'PTS', 'POINTS'], nom: 'P' },
    { cle: 'pm', entetes: ['+/-', 'PM', 'DIFF'], nom: '+/-' },
    { cle: 'pun', entetes: ['PIM', 'PUN'], nom: 'PUN' },
    { cle: 't', entetes: ['S', 'SOG', 'T', 'TIRS'], nom: 'T' },
    { cle: 'pct', entetes: ['S%', '%T', 'SH%'], nom: '%T' },
    { cle: 'bg', entetes: ['GWG', 'BG'], nom: 'BG' },
    { cle: 'ban', entetes: ['PPG', 'BAN'], nom: 'BAN' },
    { cle: 'pan', entetes: ['PPP', 'PAN'], nom: 'PAN' },
    { cle: 'bin', entetes: ['SHG', 'BIN'], nom: 'BIN' },
    { cle: 'pin', entetes: ['SHP', 'PIN'], nom: 'PIN' },
    { cle: 'tgm', entetes: ['TOI/G', 'TOI/GP', 'TG/M'], nom: 'TG/M' },
    { cle: 'mjg', entetes: ['FOW', 'MJG'], nom: 'MJG' },
    { cle: 'mjt', entetes: ['FOT', 'MJ'], nom: 'MJ' },
    { cle: 'pmj', entetes: ['FO%', '%MJ'], nom: '%MJ' },
    { cle: 'me', entetes: ['HITS', 'HIT', 'MÉ', 'ME'], nom: 'MÉ' },
    { cle: 'tbl', entetes: ['BKS', 'BLK', 'TBL'], nom: 'TBL' },
    { cle: 'rev', entetes: ['GV', 'GIVEAWAYS', 'REV'], nom: 'REV' },
    { cle: 'rec', entetes: ['TK', 'TAKEAWAYS', 'REC'], nom: 'REC' },
    // MIN (minutes totales) n'est pas publiée : elle sert seulement à vérifier TG/M.
    // Une colonne absente ou décochée garde la valeur déjà publiée.
  ]);
  TYPES.patineurs.nombres = ['pj', 'b', 'a', 'p', 'pm', 'pun', 't', 'bg', 'ban', 'pan', 'bin', 'pin', 'mjg', 'mjt', 'me', 'tbl', 'rev', 'rec'];
  let type = TYPES.patineurs, COLONNES, NOMBRES, POURCENTS;
  const choisirType = t => { type = t; COLONNES = t.colonnes; NOMBRES = t.nombres; POURCENTS = t.pourcents; };
  choisirType(TYPES.patineurs);

  let roster = [];            // { b: 'Nom, Prénom', po, equipe }
  let equipes = {};           // code → { pj, bp, v, ban, binf, tb, retard }
  let echanges = new Map();   // « Nom, Prénom » → équipes du joueur cette saison (fil TRANSACTIONS)
  let joueurs = [];           // lignes du CSV (+ correspondance)
  let inclure = {};           // cle → bool (colonne importée)
  let envoi = false;

  function el(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function afficher(texte, type){ const m = $('message'); m.className = 'si-message ' + (type || ''); m.textContent = texte; m.hidden = !texte; }
  const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const logo = c => { const i = el('img', 'si-logo'); i.src = 'https://lnhq.ca/Logos/' + c + '.png'; i.alt = ''; i.onerror = () => i.remove(); return i; };

  async function gviz(params){
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&${params}&t=${Date.now()}`);
    return JSON.parse((await res.text()).match(/setResponse\(([\s\S]*)\);\s*$/)[1]).table;
  }
  const val = c => c && c.v != null ? String(c.v) : '';

  async function chargerReferences(){
    const [pdb, res, cal, tx] = await Promise.all([
      gviz('sheet=PLAYERSDATABASE&tq=' + encodeURIComponent("select B, H, Z where Z <> '' and H <> 'CHOIX'")),
      gviz('sheet=RESULTATS'),
      fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=0&gid=1528349633&t=${Date.now()}`).then(r => r.text()).then(t => JSON.parse(t.match(/setResponse\(([\s\S]*)\);\s*$/)[1]).table),
      gviz('sheet=TRANSACTIONS').catch(() => null),
    ]);
    roster = pdb.rows.map(r => ({ b: val(r.c[0]).trim(), po: val(r.c[1]), equipe: val(r.c[2]).toUpperCase() })).filter(x => x.b && x.b.includes(','));
    const lab = res.cols.map(c => c.label);
    const iAN = lab.indexOf('Avantages num. V'), iBin = lab.indexOf('Buts inf. V');
    equipes = {};
    const ajout = (c, k, n) => { (equipes[c] ??= { pj: 0, bp: 0, bc: 0, bl: 0, v: 0, ban: 0, binf: 0, tb: 0 })[k] += n; };
    const an = s => { const m = /^(\d+)\s*\/\s*\d+/.exec(s || ''); return m ? +m[1] : 0; };
    res.rows.forEach(r => {
      const c = r.c || [];
      const V = val(c[2]).toUpperCase(), D = val(c[3]).toUpperCase(), bv = Number(val(c[4])), bd = Number(val(c[5]));
      if(!V || !D || isNaN(bv) || isNaN(bd)) return;
      const tb = val(c[6]).toUpperCase() === 'TB', g = bv > bd ? V : D;
      ajout(V, 'pj', 1); ajout(D, 'pj', 1);
      // Le « but » de fusillade du gagnant n'est attribué à aucun joueur.
      const bpV = bv - (tb && g === V ? 1 : 0), bpD = bd - (tb && g === D ? 1 : 0);
      ajout(V, 'bp', bpV); ajout(D, 'bp', bpD);
      ajout(V, 'bc', bpD); ajout(D, 'bc', bpV);
      if(!bpD) ajout(V, 'bl', 1); if(!bpV) ajout(D, 'bl', 1);
      ajout(g, tb ? 'tb' : 'v', 1);
      if(iAN >= 0){ ajout(V, 'ban', an(val(c[iAN]))); ajout(D, 'ban', an(val(c[iAN + 1]))); }
      if(iBin >= 0){ ajout(V, 'binf', Number(val(c[iBin])) || 0); ajout(D, 'binf', Number(val(c[iBin + 1])) || 0); }
    });
    // Matchs en retard (date passée, pas de score) : peuvent avoir été joués sans être soumis.
    const auj = new Date(); const jour = auj.getFullYear() + '-' + String(auj.getMonth() + 1).padStart(2, '0') + '-' + String(auj.getDate()).padStart(2, '0');
    const brut = c => c ? String(c.f != null ? c.f : c.v != null ? c.v : '').trim() : '';
    cal.rows.forEach(r => {
      const c = r.c || [], d = brut(c[1]).slice(0, 10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(d) || d >= jour || (brut(c[5]) !== '' && brut(c[6]) !== '')) return;
      [CODES_NOMS[brut(c[3]).toLowerCase()], CODES_NOMS[brut(c[8]).toLowerCase()]].forEach(x => { if(x) ajout(x, 'retard', 1); });
    });
    Object.values(equipes).forEach(e => { e.retard ??= 0; });
    // Joueurs échangés cette saison : toutes leurs équipes (leurs stats sont réparties).
    echanges = new Map();
    if(tx && ((tx.cols[0] || {}).label || '') === 'Date') tx.rows.forEach(r => {
      let d = []; try{ d = JSON.parse(val((r.c || [])[10]) || '[]'); }catch(e){}
      d.forEach(m => { if(!m.joueur || m.type === 'choix') return; const s = echanges.get(m.joueur) || new Set(); s.add(m.de); s.add(m.vers); echanges.set(m.joueur, s); });
    });
  }
  const CODES_NOMS = {
    'anaheim ducks':'ANA', 'boston bruins':'BOS', 'buffalo sabres':'BUF', 'calgary flames':'CGY', 'carolina hurricanes':'CAR', 'chicago blackhawks':'CHI',
    'colorado avalanche':'COL', 'columbus blue jackets':'CBJ', 'dallas stars':'DAL', 'detroit red wings':'DET', 'edmonton oilers':'EDM', 'florida panthers':'FLA',
    'los angeles kings':'LAK', 'minnesota wild':'MIN', 'montréal canadiens':'MTL', 'montreal canadiens':'MTL', 'nashville predators':'NSH', 'new jersey devils':'NJD',
    'new york islanders':'NYI', 'new york rangers':'NYR', 'ottawa senators':'OTT', 'philadelphia flyers':'PHI', 'pittsburgh penguins':'PIT', 'san jose sharks':'SJS',
    'seattle kraken':'SEA', 'st. louis blues':'STL', 'st louis blues':'STL', 'tampa bay lightning':'TBL', 'toronto maple leafs':'TOR', 'utah mammoth':'UTA',
    'utah hockey club':'UTA', 'vancouver canucks':'VAN', 'vegas golden knights':'VGK', 'washington capitals':'WSH', 'winnipeg jets':'WPG',
  };

  // CSV simple (virgules, guillemets possibles).
  function lireCsv(texte){
    const lignes = [];
    texte.replace(/^﻿/, '').split(/\r?\n/).forEach(l => {
      if(!l.trim()) return;
      const v = []; let cur = '', q = false;
      for(let i = 0; i < l.length; i++){
        const ch = l[i];
        if(q){ if(ch === '"' && l[i + 1] === '"'){ cur += '"'; i++; } else if(ch === '"') q = false; else cur += ch; }
        else if(ch === '"') q = true; else if(ch === ',' || ch === ';'){ v.push(cur); cur = ''; } else cur += ch;
      }
      v.push(cur);
      lignes.push(v.map(x => x.trim()));
    });
    return lignes;
  }

  // Nom du CSV (« Z. Werenski ») → PLAYERSDATABASE (nom de famille + initiale du prénom).
  function rattacher(j){
    const point = j.joueur.indexOf('.');
    const ini = point > 0 ? sansAccents(j.joueur.slice(0, point)) : '';
    // Espaces, traits d'union et apostrophes ignorés : « Mc Tavish » = McTavish, « Sandin-Pellikka » = Sandin Pellikka.
    const compact = s => sansAccents(s).replace(/[^a-z]/g, '');
    const famille = compact(point > 0 ? j.joueur.slice(point + 1) : j.joueur);
    const memeNom = roster.filter(r => compact(r.b.split(',')[0]) === famille);
    let exacts = memeNom.filter(r => !ini || sansAccents(r.b.split(',')[1]).startsWith(ini));
    // Homonymes (deux « E. Pettersson ») : départagés par la position (C ≠ D).
    const groupe = po => { const p = String(po || '').split('/')[0].toUpperCase(); return /^(LD|RD|D)$/.test(p) ? 'D' : p === 'G' ? 'G' : 'A'; };
    if(exacts.length > 1){ const memePo = exacts.filter(r => groupe(r.po) === groupe(j.po)); if(memePo.length === 1) exacts = memePo; }
    // Un joueur du classeur ne peut être choisi qu'une fois d'office.
    if(exacts.length === 1 && joueurs.some(x => x !== j && x.choix === exacts[0])) exacts = [];
    j.suggestions = exacts.length === 1 ? exacts : memeNom;
    j.choix = exacts.length === 1 ? exacts[0] : null;
  }
  let modeCorrection = false;   // true : on corrige la liste déjà publiée
  const libelleBouton = () => modeCorrection ? `Enregistrer les corrections (${joueurs.length} ${type.nom})` : `Importer ${joueurs.length} ${type.nom}`;

  /* ---------- Vérification ---------- */
  function analyser(texte){
    const lignes = lireCsv(texte);
    if(lignes.length < 2) throw new Error('Le CSV est vide ou n’a qu’une ligne d’entêtes.');
    const entetes = lignes[0].map(h => h.toUpperCase());
    choisirType(entetes.includes('SV%') || entetes.includes('GAA') ? TYPES.gardiens : TYPES.patineurs);
    const index = {};
    COLONNES.forEach(c => { const i = entetes.findIndex(h => c.entetes.includes(h)); if(i >= 0) index[c.cle] = i; });
    if(index.joueur == null) throw new Error('Colonne PLAYER (joueur) introuvable dans les entêtes.');
    const absentes = COLONNES.filter(c => index[c.cle] == null).map(c => c.nom);
    // Colonnes utiles à la vérification seulement (non publiées).
    const iMin = entetes.indexOf('MIN'), iRem = entetes.findIndex(h => /^(A_VERIFIER|À_VÉRIFIER|REMARQUES?)$/.test(h));
    joueurs = lignes.slice(1).map((v, n) => {
      const j = { ligne: n + 2, erreurs: [] };
      COLONNES.forEach(c => { j[c.cle] = index[c.cle] != null ? (v[index[c.cle]] || '') : ''; });
      POURCENTS.forEach(k => { j[k] = j[k].replace(',', '.'); });
      j.min = iMin >= 0 ? (v[iMin] || '') : '';
      j.remarque = iRem >= 0 ? (v[iRem] || '').replace(/^"|"$/g, '').trim() : '';
      NOMBRES.forEach(k => { if(j[k] !== '' && isNaN(Number(j[k]))) j.erreurs.push(`${k.toUpperCase()} « ${j[k]} » n’est pas un nombre`); });
      if(j.tgm && !/^\d{1,2}:\d{2}$/.test(j.tgm)) j.erreurs.push(`TGM « ${j.tgm} » n’est pas un temps (mm:ss)`);
      return j;
    }).filter(j => j.joueur);
    joueurs.forEach(rattacher);
    // Même nom abrégé ET même position : vrai doublon (deux homonymes C et D, c'est normal).
    const doublons = joueurs.map(j => sansAccents(j.joueur) + ' (' + j.po + ')').filter((n, i, a) => a.indexOf(n) !== i);
    // Colonnes incohérentes : décochées d'office.
    inclure = {};
    COLONNES.forEach(c => { inclure[c.cle] = index[c.cle] != null; });
    return { absentes, doublons };
  }

  // Problèmes par ligne et par équipe (recalculés quand on rattache un joueur).
  function verifier(){
    const pb = { ligne: [], equipe: [], colonnes: {} };
    const note = (cle, txt) => { (pb.colonnes[cle] ??= []).push(txt); };
    // Une colonne décochée n'est pas publiée : on note son problème (pour l'étiquette « incohérente »)
    // sans en faire une alerte de joueur ou d'équipe.
    const alerte = (j, cle, txt) => { note(cle, j.joueur); if(inclure[cle] !== false) j.alertes.push(txt); };
    joueurs.forEach(j => {
      j.alertes = [...j.erreurs];
      j.notes = j.remarque ? ['Remarque de l’export : ' + j.remarque] : [];
      const n = k => Number(j[k]) || 0;
      if(j.b !== '' && j.a !== '' && j.p !== '' && n('b') + n('a') !== n('p')) alerte(j, 'p', `B ${j.b} + A ${j.a} ≠ P ${j.p}`);
      if(type === TYPES.gardiens){
        if(j.tc !== '' && j.bc !== '' && j.arr !== '' && n('tc') - n('bc') !== n('arr')) alerte(j, 'arr', `TC ${j.tc} − BC ${j.bc} ≠ ARR ${j.arr}`);
        if(n('tc') > 0 && j.parr !== '' && Math.abs(n('arr') / n('tc') - n('parr')) > 0.0015) alerte(j, 'parr', `%ARR ${j.parr} ≠ ${j.arr}/${j.tc} = ${(n('arr') / n('tc')).toFixed(3)}`);
        // MOY = BC × 60 / minutes ; les minutes affichées sont arrondies (secondes) : petite marge.
        if(n('min') > 0 && j.moy !== ''){ const haut = n('bc') * 60 / n('min'), bas = n('bc') * 60 / (n('min') + 1); if(n('moy') > haut + 0.01 || n('moy') < bas - 0.01) alerte(j, 'moy', `MOY ${j.moy} ≠ ${j.bc} × 60 / ${j.min} min = ${haut.toFixed(2)}`); }
        if(n('v') + n('d') + n('dp') > n('pj')) alerte(j, 'v', `V ${j.v} + D ${j.d} + DP ${j.dp} > PJ ${j.pj}`);
        if(n('bl') > n('v') + n('d') + n('dp')) alerte(j, 'bl', `BL ${j.bl} > décisions`);
        if(n('min') > n('pj') * 65 + 1) alerte(j, 'min', `MIN ${j.min} > ${j.pj} matchs × 65`);
      }else{
      if(j.t !== '' && j.pct !== '' && n('t') > 0){ const calc = Math.round(1000 * n('b') / n('t')) / 10; if(Math.abs(calc - parseFloat(j.pct)) > 0.15) alerte(j, 'pct', `%T ${j.pct} ≠ ${j.b}/${j.t} = ${calc}%`); }
      if(n('ban') + n('bin') > n('b')) alerte(j, n('bin') ? 'bin' : 'ban', `BAN ${j.ban || 0} + BIN ${j.bin || 0} > B ${j.b}`);
      if(n('bg') > n('b')) alerte(j, 'bg', `BG ${j.bg} > B ${j.b}`);
      if(j.pan !== '' && n('ban') > n('pan')) alerte(j, 'pan', `BAN ${j.ban} > PAN ${j.pan}`);
      if(j.pin !== '' && n('bin') > n('pin')) alerte(j, 'pin', `BIN ${j.bin} > PIN ${j.pin}`);
      if(n('pan') + n('pin') > n('p')) alerte(j, 'pan', `PAN ${j.pan} + PIN ${j.pin || 0} > P ${j.p}`);
      if(n('b') > n('t') && j.t !== '') alerte(j, 't', `B ${j.b} > T ${j.t}`);
      if(n('mjg') > n('mjt')) alerte(j, 'mjg', `MJG ${j.mjg} > MJ ${j.mjt}`);
      if(n('mjt') > 0 && j.pmj !== ''){ const calc = Math.round(1000 * n('mjg') / n('mjt')) / 10; if(Math.abs(calc - parseFloat(j.pmj)) > 0.15) alerte(j, 'pmj', `%MJ ${j.pmj} ≠ ${j.mjg}/${j.mjt} = ${calc}%`); }
      // TG/M × PJ ≈ minutes totales (à une minute par match près : secondes arrondies).
      if(j.tgm !== '' && j.min !== '' && n('pj') > 0){
        const [m, s] = j.tgm.split(':').map(Number), total = (m + s / 60) * n('pj');
        if(Math.abs(total - Number(j.min)) > n('pj')) alerte(j, 'tgm', `TG/M ${j.tgm} × ${j.pj} PJ = ${Math.round(total)} min ≠ ${j.min} min`);
      }
      }
      // Matchs joués : au plus les matchs de ses équipes (toutes, s'il a été échangé),
      // en comptant les matchs en retard (joués dans le jeu, pas encore soumis).
      if(j.choix && j.pj !== ''){
        const siennes = [...(echanges.get(j.choix.b) || new Set([j.choix.equipe]))].filter(c => equipes[c]);
        const joues = siennes.reduce((t, c) => t + equipes[c].pj, 0), retard = siennes.reduce((t, c) => t + equipes[c].retard, 0);
        j.echange = siennes.length > 1;
        const ou = siennes.join(' + ');
        if(n('pj') > joues + retard) j.alertes.push(`PJ ${j.pj} > ${joues + retard} possibles (${ou} : ${joues} joués + ${retard} en retard)`);
        else if(n('pj') > joues) j.notes.push(`PJ ${j.pj} : ${n('pj') - joues} match(s) en retard pas encore soumis (${ou})`);
        if(j.echange) j.notes.push('Échangé cette saison (' + ou + ') : exclu des totaux d’équipe');
      }
      if(!j.choix) j.alertes.push(j.suggestions.length ? 'Nom à rattacher' : 'Introuvable dans PLAYERSDATABASE');
    });
    // Totaux d'équipe : sans les joueurs échangés (leurs stats sont réparties entre leurs équipes).
    const parEquipe = {};
    joueurs.forEach(j => { if(j.choix && !j.echange && equipes[j.choix.equipe]) (parEquipe[j.choix.equipe] ??= []).push(j); });
    Object.entries(parEquipe).sort().forEach(([c, js]) => {
      const s = k => js.reduce((t, j) => t + (Number(j[k]) || 0), 0), r = equipes[c];
      const ajout = (cle, txt) => { note(cle, c); if(inclure[cle] !== false) pb.equipe.push(c + ' : ' + txt); };
      const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
      if(type === TYPES.gardiens){
        // Victoires des gardiens (fusillades comprises) et buts contre (sans le but de fusillade).
        if(s('v') > r.v + r.tb) ajout('v', `${pl(s('v'), 'victoire')} des gardiens > ${pl(r.v + r.tb, 'victoire')} de l’équipe`);
        if(s('bc') > r.bc) ajout('bc', `${pl(s('bc'), 'but')} contre au CSV > ${r.bc} accordés (hors fusillade)`);
        if(s('bl') > r.bl) ajout('bl', `${pl(s('bl'), 'blanchissage')} > ${pl(r.bl, 'match')} sans but accordé`);
        return;
      }
      if(s('b') > r.bp) ajout('b', `${pl(s('b'), 'but')} au CSV > ${pl(r.bp, 'but')} de l’équipe (hors fusillade)`);
      if(s('ban') > r.ban) ajout('ban', `${pl(s('ban'), 'but')} en avantage > ${r.ban}`);
      if(s('bin') > r.binf) ajout('bin', `${pl(s('bin'), 'but')} en infériorité > ${r.binf}`);
      if(s('bg') > r.v) ajout('bg', `${pl(s('bg'), 'but')} gagnant${s('bg') > 1 ? 's' : ''} > ${pl(r.v, 'victoire')} hors TB`);
    });
    // Une colonne est « incohérente » si elle échoue pour plus de 10 % des joueurs ou pour au moins
    // 3 équipes (un petit écart isolé peut venir d'un match pas encore soumis).
    const equipesEnEchec = k => (pb.colonnes[k] || []).filter(x => /^[A-Z]{3}$/.test(x)).length;
    pb.incoherentes = Object.keys(pb.colonnes).filter(k => (pb.colonnes[k].length - equipesEnEchec(k)) > Math.max(2, joueurs.length * 0.1) || equipesEnEchec(k) >= 3);
    return pb;
  }

  /* ---------- Rendu du rapport ---------- */
  let dernierPb = null;
  function rendre(premiereFois){
    const pb = verifier();
    dernierPb = pb;
    if(premiereFois) pb.incoherentes.forEach(k => { if(inclure[k]) inclure[k] = false; });
    const nbAlertes = joueurs.filter(j => j.alertes.length).length;
    const aRattacher = joueurs.filter(j => !j.choix).length;
    const tuile = (lib, val, cls) => { const t = el('div', 'si-tuile ' + (cls || '')); t.append(el('small', null, lib), el('strong', null, String(val))); return t; };
    $('tuiles').replaceChildren(tuile(type.nom[0].toUpperCase() + type.nom.slice(1), joueurs.length), tuile('Lignes avec alerte', nbAlertes, nbAlertes ? 'is-alerte' : 'is-ok'),
      tuile('À rattacher', aRattacher, aRattacher ? 'is-alerte' : 'is-ok'), tuile('Colonnes incohérentes', pb.incoherentes.length, pb.incoherentes.length ? 'is-erreur' : 'is-ok'));
    // Colonnes
    $('colonnes').replaceChildren(...COLONNES.filter(c => !c.fixe).map(c => {
      const l = el('label', 'si-colonne' + (pb.incoherentes.includes(c.cle) ? ' is-incoherente' : ''));
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!inclure[c.cle]; cb.disabled = !joueurs.some(j => j[c.cle] !== '');
      cb.addEventListener('change', () => { inclure[c.cle] = cb.checked; rendre(false); });
      const n = (pb.colonnes[c.cle] || []).length;
      l.append(cb, el('b', null, c.nom), el('small', null, cb.disabled ? 'absente' : pb.incoherentes.includes(c.cle) ? `⚠ incohérente (${n})` : n ? `${n} alerte(s)` : '✓'));
      return l;
    }));
    // Noms à rattacher
    const aFaire = joueurs.filter(j => !j.choix || j.choixManuel);
    $('blocNoms').hidden = !aFaire.length;
    $('noms').replaceChildren(...aFaire.map(j => {
      const r = el('div', 'si-nom');
      r.append(el('b', null, j.joueur), el('span', null, j.po));
      const sel = el('select');
      sel.append(new Option('— garder sans équipe —', ''));
      const cands = j.suggestions.length ? j.suggestions : [];
      cands.forEach((c, i) => sel.append(new Option(`${c.b.split(',').reverse().join(' ').trim()} · ${c.po} · ${c.equipe || '—'}`, String(i))));
      if(j.choix) sel.value = String(cands.indexOf(j.choix));
      if(!cands.length) sel.append(new Option('(aucun joueur de ce nom au classeur)', '', false, false));
      sel.addEventListener('change', () => { j.choix = sel.value === '' ? null : cands[Number(sel.value)]; j.choixManuel = true; rendre(false); });
      r.append(sel);
      if(cands.length === 1 && !j.choix) r.append(el('small', null, 'Suggestion : ' + cands[0].b.split(',').reverse().join(' ').trim() + ' (initiale différente)'));
      return r;
    }));
    // Incohérences
    const blocs = [];
    if(pb.equipe.length){ const d = el('div', 'si-groupe'); d.append(el('h4', null, 'Totaux d’équipe impossibles (comparés aux résultats)')); const ul = el('ul'); pb.equipe.forEach(t => ul.append(el('li', null, t))); d.append(ul); blocs.push(d); }
    const lignesPb = joueurs.filter(j => j.alertes.some(a => a !== 'Nom à rattacher' && a !== 'Introuvable dans PLAYERSDATABASE'));
    if(lignesPb.length){ const d = el('div', 'si-groupe'); d.append(el('h4', null, `Joueurs avec une alerte (${lignesPb.length})`)); const ul = el('ul'); lignesPb.forEach(j => ul.append(el('li', null, `L${j.ligne} ${j.joueur} : ${j.alertes.filter(a => !/rattacher|Introuvable/.test(a)).join(' · ')}`))); d.append(ul); blocs.push(d); }
    const expliques = joueurs.filter(j => (j.notes || []).length);
    if(expliques.length){ const d = el('div', 'si-groupe'); d.append(el('h4', null, `Explications (${expliques.length}) : pas une erreur`)); const ul = el('ul'); expliques.forEach(j => ul.append(el('li', null, `L${j.ligne} ${j.joueur} : ${j.notes.join(' · ')}`))); d.append(ul); blocs.push(d); }
    $('blocProblemes').hidden = !blocs.length;
    $('problemes').replaceChildren(...blocs);
    // Aperçu
    const cols = COLONNES.filter(c => c.fixe || inclure[c.cle]);
    const thead = el('thead'), tr = el('tr');
    tr.append(el('th', null, ''), el('th', null, 'Équipe'), ...cols.map(c => el('th', null, c.nom)));
    thead.append(tr);
    const tbody = el('tbody');
    joueurs.forEach(j => {
      const r = el('tr', j.alertes.length ? 'is-alerte' : '');
      const infos = j.notes || [];
      const etat = el('td', 'etat', j.alertes.length ? '⚠' : infos.length ? 'ℹ' : '✓'); etat.title = j.alertes.concat(infos).join('\n') || 'Aucune alerte';
      const eqTd = el('td'); if(j.choix && j.choix.equipe && j.choix.equipe !== 'UFA') eqTd.append(logo(j.choix.equipe), document.createTextNode(j.choix.equipe)); else eqTd.textContent = j.choix ? 'UFA' : '—';
      r.append(etat, eqTd, ...cols.map(c => {
        const td = el('td', (NOMBRES.includes(c.cle) ? 'num' : '') + (j.corriges && j.corriges[c.cle] != null ? ' is-corrige' : ''), j[c.cle]);
        // Correction à la main (sauf le nom du CSV) : revérifiée dès qu'on quitte la cellule.
        if(c.cle !== 'joueur'){
          td.contentEditable = 'plaintext-only';
          if(j.corriges && j.corriges[c.cle] != null) td.title = 'Valeur d’origine : ' + (j.corriges[c.cle] || '(vide)');
          td.addEventListener('keydown', ev => { if(ev.key === 'Enter'){ ev.preventDefault(); td.blur(); } if(ev.key === 'Escape'){ td.textContent = j[c.cle]; td.blur(); } });
          td.addEventListener('blur', () => {
            const v = td.textContent.trim().replace(',', '.');
            if(v === j[c.cle]) return;
            j.corriges ??= {};
            if(j.corriges[c.cle] == null) j.corriges[c.cle] = j[c.cle];
            if(j.corriges[c.cle] === v) delete j.corriges[c.cle];
            j[c.cle] = v;
            j.erreurs = j.erreurs.filter(e => !e.startsWith(c.cle.toUpperCase() + ' '));
            if(NOMBRES.includes(c.cle) && v !== '' && isNaN(Number(v))) j.erreurs.push(`${c.cle.toUpperCase()} « ${v} » n’est pas un nombre`);
            if(c.cle === 'tgm' && v !== '' && !/^\d{1,2}:\d{2}$/.test(v)) j.erreurs.push(`TGM « ${v} » n’est pas un temps (mm:ss)`);
            const zone = $('apercu').parentElement, haut = zone.scrollTop, gauche = zone.scrollLeft;
            rendre(false);
            zone.scrollTop = haut; zone.scrollLeft = gauche;
          });
        }
        return td;
      }));
      tbody.append(r);
    });
    $('apercu').replaceChildren(thead, tbody);
    $('compteApercu').textContent = `${joueurs.length} joueurs · ${cols.length - 2} colonnes de stats`;
    $('importer').textContent = libelleBouton();
    $('aideImporter').textContent = (pb.incoherentes.some(k => inclure[k]) ? '⚠ Une colonne incohérente est cochée. ' : '') + 'L’import remplace la liste publiée sur le babillard (Stats des joueurs).';
    $('rapport').hidden = false;
  }

  async function traiter(texte){
    afficher('Vérification en cours…', '');
    try{
      if(!roster.length) await chargerReferences();
      const info = analyser(texte);
      modeCorrection = false;
      rendre(true);
      const msgs = [];
      if(info.absentes.length) msgs.push('Colonnes absentes : ' + info.absentes.join(', '));
      if(info.doublons.length) msgs.push('Homonymes à rattacher à la main (même nom, même position) : ' + [...new Set(info.doublons)].join(', '));
      afficher(msgs.join(' · ') || `${joueurs.length} ${type.nom} lus. Vérifie le rapport, puis importe.`, msgs.length ? 'is-alerte' : 'is-ok');
    }catch(err){
      $('rapport').hidden = true;
      afficher(err.message || 'Impossible de lire ce fichier.', 'is-erreur');
    }
  }

  // Corriger après coup : la liste publiée (onglet STATS_JOUEURS) revient dans l'éditeur.
  async function chargerPublie(quel){
    afficher('Chargement des stats publiées…', '');
    try{
      if(!roster.length) await chargerReferences();
      choisirType(quel);
      const t = await gviz('sheet=' + type.onglet);
      if(((t.cols[0] || {}).label || '') !== 'Joueur'){ afficher('Aucune stat publiée pour l’instant : importe d’abord un CSV.', 'is-alerte'); return; }
      // Colonnes repérées par leur entête (l'ordre de l'onglet peut changer).
      const parEntete = { 'Joueur': 'joueur', 'Nom': 'nom', 'Équipe': 'equipe' };
      COLONNES.forEach(c => { parEntete[c.nom] ??= c.cle; });
      const ordre = t.cols.map(c => parEntete[(c.label || '').trim()]);
      joueurs = t.rows.map((r, n) => {
        const j = { ligne: n + 2, erreurs: [] };
        COLONNES.forEach(c => { j[c.cle] = ''; });
        ordre.forEach((k, i) => { if(k) j[k] = val((r.c || [])[i]).trim(); });
        const publie = j.nom ? roster.find(x => x.b === j.nom) : null;
        if(publie){ j.choix = publie; j.suggestions = [publie]; } else rattacher(j);
        return j;
      }).filter(j => j.joueur);
      inclure = {};
      COLONNES.forEach(c => { inclure[c.cle] = c.fixe || joueurs.some(j => j[c.cle] !== ''); });
      modeCorrection = true;
      rendre(false);
      afficher(`${joueurs.length} ${type.nom} publiés chargés. Corrige les valeurs, puis enregistre.`, 'is-ok');
    }catch(err){
      afficher('Impossible de charger les stats publiées.', 'is-erreur');
    }
  }

  // Rapport en texte (à coller dans Discord ou ailleurs).
  function rapportTexte(){
    const pb = dernierPb || verifier();
    const l = [`Rapport d’import des stats (${type.nom}) — ${new Date().toLocaleString('fr-CA')}`, `${joueurs.length} ${type.nom}`];
    const exclues = COLONNES.filter(c => !c.fixe && !inclure[c.cle] && joueurs.some(j => j[c.cle] !== '')).map(c => c.nom);
    if(exclues.length) l.push('Colonnes non publiées : ' + exclues.join(', ') + (pb.incoherentes.length ? ' (incohérentes : ' + pb.incoherentes.map(k => COLONNES.find(c => c.cle === k).nom).join(', ') + ')' : ''));
    const rattaches = joueurs.filter(j => j.choixManuel && j.choix);
    if(rattaches.length) l.push('Rattachés à la main : ' + rattaches.map(j => `${j.joueur} → ${j.choix.b.split(',').reverse().join(' ').trim()} (${j.choix.equipe})`).join(' ; '));
    const sansEq = joueurs.filter(j => !j.choix);
    if(sansEq.length) l.push('Sans équipe : ' + sansEq.map(j => j.joueur).join(', '));
    const corr = joueurs.filter(j => j.corriges && Object.keys(j.corriges).length);
    if(corr.length) l.push('Corrigés à la main : ' + corr.map(j => j.joueur + ' (' + Object.entries(j.corriges).map(([k, v]) => `${COLONNES.find(c => c.cle === k).nom} ${v || '∅'} → ${j[k] || '∅'}`).join(', ') + ')').join(' ; '));
    if(pb.equipe.length){ l.push('', 'Totaux d’équipe impossibles :'); pb.equipe.forEach(t => l.push('- ' + t)); }
    const alertes = joueurs.filter(j => j.alertes.some(a => !/rattacher|Introuvable/.test(a)));
    if(alertes.length){ l.push('', 'Alertes par joueur :'); alertes.forEach(j => l.push(`- ${j.joueur} : ${j.alertes.filter(a => !/rattacher|Introuvable/.test(a)).join(' · ')}`)); }
    const expliques = joueurs.filter(j => (j.notes || []).length);
    if(expliques.length){ l.push('', 'Explications (pas des erreurs) :'); expliques.forEach(j => l.push(`- ${j.joueur} : ${j.notes.join(' · ')}`)); }
    return l.join('\n');
  }

  async function importer(){
    if(envoi || !joueurs.length) return;
    if(dernierPb && dernierPb.incoherentes.some(k => inclure[k]) && !confirm('Une colonne incohérente est cochée. Importer quand même ?')) return;
    if(!confirm(`Remplacer les stats publiées par ces ${joueurs.length} joueurs ?`)) return;
    envoi = true;
    const b = $('importer'); b.disabled = true; b.textContent = 'Import…';
    const lignes = joueurs.map(j => {
      const o = { joueur: j.joueur, nom: j.choix ? j.choix.b : '', equipe: j.choix && j.choix.equipe !== 'UFA' ? j.choix.equipe : '', po: j.po };
      // Colonne décochée ou absente : non envoyée, le serveur garde la valeur déjà publiée
      // (l'autre type d'export, ou un import précédent).
      COLONNES.filter(c => !c.fixe && inclure[c.cle]).forEach(c => { o[c.cle] = j[c.cle]; });
      return o;
    });
    let r;
    try{ r = await (await fetch('/api/stats/importer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: type === TYPES.gardiens ? 'gardiens' : 'patineurs', lignes }) })).json(); }
    catch(e){ r = { ok: false, erreur: 'session' }; }
    envoi = false; b.disabled = false; b.textContent = libelleBouton();
    if(r.ok) afficher(`✓ ${r.joueurs} ${type.nom} importés. Ils sont sur le babillard, Stats des joueurs (une minute peut être nécessaire).`, 'is-ok');
    else afficher({ admin: 'Seul un dirigeant peut importer les stats.', nombre: `Valeur non numérique pour ${r.joueur} (${r.colonne}).`, session: 'Ta session a peut-être expiré : recharge la page.' }[r.erreur] || 'L’import a échoué. Réessaie dans un instant.', 'is-erreur');
  }

  async function demarrer(){
    let moi;
    try{ moi = await (await fetch('/api/moi')).json(); }catch(e){ moi = { ok: false }; }
    if(!moi.ok || !moi.annonces){
      $('qui').textContent = '';
      $('refusTexte').textContent = moi.ok ? 'Cette page est réservée aux dirigeants de la ligue.' : 'Accès impossible : recharge la page pour te reconnecter.';
      $('refus').hidden = false;
      return;
    }
    $('qui').textContent = 'Gestion admin · ' + (moi.equipe || 'Ligue');
    $('contenu').hidden = false;
    const lireFichier = f => { const lecteur = new FileReader(); lecteur.onload = () => traiter(String(lecteur.result)); lecteur.readAsText(f, 'utf-8'); };
    $('fichier').addEventListener('change', () => { if($('fichier').files[0]) lireFichier($('fichier').files[0]); });
    const depot = $('depot');
    ['dragenter', 'dragover'].forEach(t => depot.addEventListener(t, ev => { ev.preventDefault(); depot.classList.add('is-survol'); }));
    ['dragleave', 'drop'].forEach(t => depot.addEventListener(t, ev => { ev.preventDefault(); depot.classList.remove('is-survol'); }));
    depot.addEventListener('drop', ev => { const f = ev.dataTransfer.files[0]; if(f) lireFichier(f); });
    $('verifierTexte').addEventListener('click', () => traiter($('texte').value));
    $('importer').addEventListener('click', importer);
    $('chargerPublie').addEventListener('click', () => chargerPublie(TYPES.patineurs));
    $('chargerGardiens').addEventListener('click', () => chargerPublie(TYPES.gardiens));
    $('copierRapport').addEventListener('click', async () => {
      try{ await navigator.clipboard.writeText(rapportTexte()); afficher('Rapport copié : colle-le où tu veux (Discord, courriel…).', 'is-ok'); }
      catch(e){ afficher('Copie impossible : ' + rapportTexte(), 'is-alerte'); }
    });
  }
  demarrer();
})();
