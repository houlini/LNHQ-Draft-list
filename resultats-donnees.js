/* =========================================================================
   LNHQ — résultats des matchs : données partagées (Calendrier, Classement et
   page de soumission de dg.lnhq.ca). Un DG soumet la photo de l'écran de
   fin de match ; le script écrit une ligne dans l'onglet RESULTATS (une par
   match) et le score dans SCHEDULE (F = visiteur, G = domicile).
   ========================================================================= */
(function(){
  const SHEET_ID = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';

  // Les 9 lignes de l'écran « Home » de fin de match, dans l'ordre du jeu.
  const STATS = [
    { cle: 'tirs', nom: 'Tirs', jeu: 'TOTAL SHOTS' },
    { cle: 'mises', nom: 'Mises en échec', jeu: 'HITS' },
    { cle: 'attaque', nom: "Temps d'attaque", jeu: 'TIME ON ATTACK' },
    { cle: 'passes', nom: 'Passes réussies', jeu: 'PASSING' },
    { cle: 'engagements', nom: 'Mises au jeu gagnées', jeu: 'FACEOFFS WON' },
    { cle: 'penalites', nom: 'Minutes de pénalité', jeu: 'PENALTY MINUTES' },
    { cle: 'avantages', nom: 'Avantages numériques', jeu: 'POWERPLAYS' },
    { cle: 'minAvantage', nom: 'Minutes en avantage', jeu: 'POWERPLAY MINUTES' },
    { cle: 'inferiorite', nom: 'Buts en infériorité', jeu: 'SHORTHANDED GOALS' },
  ];
  const FINS = { '': '', PROL: 'Prol.', TB: 'T.B.' };

  // Alignement de la LNH : 2 conférences de 2 divisions de 8 équipes.
  const CONFERENCES = [
    { nom: 'Conférence de l’Est', divisions: [
      { nom: 'Division Atlantique', equipes: ['BOS', 'BUF', 'DET', 'FLA', 'MTL', 'OTT', 'TBL', 'TOR'] },
      { nom: 'Division Métropolitaine', equipes: ['CAR', 'CBJ', 'NJD', 'NYI', 'NYR', 'PHI', 'PIT', 'WSH'] },
    ] },
    { nom: 'Conférence de l’Ouest', divisions: [
      { nom: 'Division Centrale', equipes: ['CHI', 'COL', 'DAL', 'MIN', 'NSH', 'STL', 'UTA', 'WPG'] },
      { nom: 'Division Pacifique', equipes: ['ANA', 'CGY', 'EDM', 'LAK', 'SJS', 'SEA', 'VAN', 'VGK'] },
    ] },
  ];

  async function gviz(params){
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&${params}&t=${Date.now()}`, { cache: 'no-store' });
    if(!res.ok) throw new Error('http_' + res.status);
    const m = (await res.text()).match(/setResponse\(([\s\S]*)\);\s*$/);
    if(!m) throw new Error('format_inattendu');
    const json = JSON.parse(m[1]);
    if(json.status === 'error') throw new Error('erreur_gviz');
    const lignes = json.table.rows.map(r => (r.c || []).map(c => c ? String(c.f != null ? c.f : (c.v != null ? c.v : '')).trim() : ''));
    lignes.entetes = json.table.cols.map(c => (c.label || '').trim());
    return lignes;
  }

  // { '12': { match, date, visiteur, domicile, butsV, butsD, fin, stats: { tirs: ['31','25'], … }, photo } }
  async function chargerResultats(){
    let lignes;
    try{ lignes = await gviz('sheet=RESULTATS&headers=1'); }catch(e){ return {}; }
    // Onglet absent : l'API renvoie en silence le 1er onglet ; on vérifie l'en-tête.
    if(lignes.entetes[0] !== 'Match' || lignes.entetes[4] !== 'Buts V') return {};
    const res = {};
    lignes.forEach(l => {
      const butsV = Number(l[4]), butsD = Number(l[5]);
      if(!l[0] || l[4] === '' || l[5] === '' || isNaN(butsV) || isNaN(butsD)) return;
      const stats = {};
      STATS.forEach((s, i) => { stats[s.cle] = [l[7 + i * 2] || '', l[8 + i * 2] || '']; });
      // Après la photo : équipe qui a soumis, puis heure de soumission (ISO, UTC) = ordre où les matchs ont été joués.
      const apres = 7 + STATS.length * 2;
      res[l[0]] = { match: l[0], date: l[1], visiteur: (l[2] || '').toUpperCase(), domicile: (l[3] || '').toUpperCase(),
        butsV, butsD, fin: FINS[l[6]] != null ? l[6] : '', stats, photo: l[apres] || '',
        soumisPar: (l[apres + 1] || '').toUpperCase(), soumisLe: l[apres + 2] || '' };
    });
    return res;
  }

  // Classement (règles de la LNH) : victoire = 2 pts, défaite en prolongation ou
  // aux tirs de barrage = 1 pt. Bris d'égalité officiels, dans l'ordre :
  // 1. moins de matchs joués (meilleur %) ; 2. victoires en réglementaire (vr) ; 3. victoires en
  // réglementaire ou en prolongation (vrp) ; 4. victoires ; 5. points dans les matchs entre les équipes
  // à égalité ; 6. différentiel ; 7. buts pour. (https://www.nhl.com/info/standings-info/tie-breaking-procedure)
  // Le score final compte déjà un seul but pour une victoire en tirs de barrage, comme dans la LNH.
  function classement(resultats, codes){
    const t = {}, joues = Object.values(resultats).slice().sort(ordreJoue);
    const vide = c => ({ code: c, pj: 0, v: 0, d: 0, dp: 0, pts: 0, bp: 0, bc: 0, vr: 0, vrp: 0, tbv: 0, tbd: 0, suite: [] });
    (codes || []).forEach(c => { t[c] = vide(c); });
    joues.forEach(r => {
      [[r.visiteur, r.butsV, r.butsD], [r.domicile, r.butsD, r.butsV]].forEach(([c, pour, contre]) => {
        // Liste d'équipes donnée (une division, une conférence) : les autres sont ignorées.
        if(!c || (codes && !t[c])) return;
        const e = t[c] || (t[c] = vide(c));
        e.pj++; e.bp += pour; e.bc += contre;
        if(pour > contre){
          e.v++; e.pts += 2; e.suite.push('V');
          if(!r.fin) e.vr++;
          if(r.fin !== 'TB') e.vrp++; else e.tbv++;
        }
        else if(r.fin){ e.dp++; e.pts += 1; e.suite.push('DP'); if(r.fin === 'TB') e.tbd++; }
        else{ e.d++; e.suite.push('D'); }
      });
    });
    const liste = Object.values(t).map(({ suite, ...e }) => {
      const dix = suite.slice(-10), nb = x => dix.filter(y => y === x).length, dernier = suite[suite.length - 1];
      let n = 0; while(n < suite.length && suite[suite.length - 1 - n] === dernier) n++;
      return Object.assign(e, { diff: e.bp - e.bc, pct: e.pj ? e.pts / (2 * e.pj) : null,
        dix: [nb('V'), nb('D'), nb('DP')], serie: n ? dernier + n : '' });
    });
    // Critères 1 à 4, puis les groupes encore à égalité sont départagés par leurs matchs entre eux.
    const avant = (a, b) => b.pts - a.pts || a.pj - b.pj || b.vr - a.vr || b.vrp - a.vrp || b.v - a.v;
    const apres = (a, b) => b.diff - a.diff || b.bp - a.bp || a.code.localeCompare(b.code);
    liste.sort(avant);
    const ordre = [];
    for(let i = 0; i < liste.length;){
      let j = i + 1; while(j < liste.length && avant(liste[i], liste[j]) === 0) j++;
      const groupe = liste.slice(i, j), entre = groupe.length > 1 && groupe[0].pj ? pctEntre(joues, groupe.map(e => e.code)) : null;
      ordre.push(...groupe.sort((a, b) => (entre ? entre[b.code] - entre[a.code] : 0) || apres(a, b)));
      i = j;
    }
    return ordre;
  }

  // Ordre où les matchs ont été joués : heure de soumission, puis date au calendrier, puis numéro.
  const ordreJoue = (a, b) => (a.soumisLe || '').localeCompare(b.soumisLe || '') || (a.date || '').localeCompare(b.date || '') || Number(a.match) - Number(b.match);

  // % des points obtenus dans les matchs entre les équipes à égalité. Nombre impair de matchs entre deux
  // équipes : le premier match dans la ville qui en a reçu un de plus est exclu (règle de la LNH).
  // null si une des équipes n'a aucun match qui compte : le critère est alors sauté.
  function pctEntre(joues, codes){
    const pts = {}, pj = {};
    codes.forEach(c => { pts[c] = 0; pj[c] = 0; });
    codes.forEach((a, i) => codes.slice(i + 1).forEach(b => {
      let duels = joues.filter(r => (r.visiteur === a && r.domicile === b) || (r.visiteur === b && r.domicile === a));
      if(duels.length % 2){
        const chezA = duels.filter(r => r.domicile === a).length, ville = chezA * 2 > duels.length ? a : b;
        const exclu = duels.find(r => r.domicile === ville);
        duels = duels.filter(r => r !== exclu);
      }
      duels.forEach(r => {
        const gagnant = r.butsV > r.butsD ? r.visiteur : r.domicile, perdant = gagnant === a ? b : a;
        pj[a]++; pj[b]++; pts[gagnant] += 2; if(r.fin) pts[perdant] += 1;
      });
    }));
    if(codes.some(c => !pj[c])) return null;
    return Object.fromEntries(codes.map(c => [c, pts[c] / (2 * pj[c])]));
  }
  // Stats d'équipe tirées des écrans de fin de match : totaux, puis moyennes et pourcentages.
  const nombre = v => { const n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? null : n; };
  const secondes = v => { const m = /^(\d+):(\d{2})$/.exec(String(v || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const fraction = v => { const m = /^(\d+)\s*\/\s*(\d+)$/.exec(String(v || '').trim()); return m ? [Number(m[1]), Number(m[2])] : null; };

  // Une stat laissée vide (résultat entré à la main, sans photo) n'est pas comptée : chaque
  // moyenne se calcule seulement sur les matchs où la valeur a été entrée.
  function statsEquipes(resultats, codes){
    const t = {};
    const vide = c => ({ code: c, pj: 0, bp: 0, bc: 0, somme: {}, nb: {}, mjPour: 0, mjContre: 0,
      anButs: 0, anOcc: 0, dnButs: 0, dnOcc: 0, anNb: 0, dnNb: 0 });
    const ajouter = (e, cle, v) => { if(v == null) return; e.somme[cle] = (e.somme[cle] || 0) + v; e.nb[cle] = (e.nb[cle] || 0) + 1; };
    (codes || []).forEach(c => { t[c] = vide(c); });
    Object.values(resultats).forEach(r => {
      [[r.visiteur, 0, r.butsV, r.butsD], [r.domicile, 1, r.butsD, r.butsV]].forEach(([c, i, pour, contre]) => {
        if(!c || (codes && !t[c])) return;
        const e = t[c] || (t[c] = vide(c));
        const s = k => ((r.stats || {})[k] || [])[i], adv = k => ((r.stats || {})[k] || [])[1 - i];
        e.pj++; e.bp += pour; e.bc += contre;
        ajouter(e, 'tirs', nombre(s('tirs')));
        ajouter(e, 'tirsContre', nombre(adv('tirs')));
        ajouter(e, 'mises', nombre(s('mises')));
        ajouter(e, 'attaque', secondes(s('attaque')));
        ajouter(e, 'defense', secondes(adv('attaque')));   // temps en défensive = temps d'attaque adverse
        ajouter(e, 'passes', nombre(s('passes')));
        ajouter(e, 'penalites', secondes(s('penalites')));
        ajouter(e, 'minAvantage', secondes(s('minAvantage')));
        ajouter(e, 'inferiorite', nombre(s('inferiorite')));
        // Buts accordés pendant son propre avantage numérique = buts en infériorité de l'adversaire.
        ajouter(e, 'bcAvantage', nombre(adv('inferiorite')));
        // Mises au jeu : seulement si les deux équipes ont une valeur.
        const mjP = nombre(s('engagements')), mjC = nombre(adv('engagements'));
        if(mjP != null && mjC != null){ e.mjPour += mjP; e.mjContre += mjC; }
        const an = fraction(s('avantages')); if(an){ e.anButs += an[0]; e.anOcc += an[1]; e.anNb++; }
        const dn = fraction(adv('avantages')); if(dn){ e.dnButs += dn[0]; e.dnOcc += dn[1]; e.dnNb++; }
      });
    });
    const moy = (e, cle) => e.nb[cle] ? e.somme[cle] / e.nb[cle] : null;
    return Object.values(t).map(e => ({
      code: e.code, pj: e.pj,
      bpMoy: e.pj ? e.bp / e.pj : null, bcMoy: e.pj ? e.bc / e.pj : null,
      tirsMoy: moy(e, 'tirs'), tirsContreMoy: moy(e, 'tirsContre'),
      misesMoy: moy(e, 'mises'),
      attaqueMoy: moy(e, 'attaque'),                                       // secondes
      defenseMoy: moy(e, 'defense'),                                       // secondes
      passesMoy: moy(e, 'passes'),                                         // %
      mjPct: e.mjPour + e.mjContre ? 100 * e.mjPour / (e.mjPour + e.mjContre) : null,
      penalitesMoy: e.nb.penalites ? e.somme.penalites / 60 / e.nb.penalites : null,   // minutes
      // Cumuls de la saison (null si aucun match n'a la valeur) : buts en AN / occasions ;
      // désavantages écoulés sans but / désavantages (buts accordés = dnButs).
      anButs: e.anNb ? e.anButs : null, anOcc: e.anOcc, anPct: e.anOcc ? 100 * e.anButs / e.anOcc : null,
      dnArrets: e.dnNb ? e.dnOcc - e.dnButs : null, dnButs: e.dnNb ? e.dnButs : null, dnOcc: e.dnOcc,
      dnPct: e.dnOcc ? 100 * (1 - e.dnButs / e.dnOcc) : null,
      minAvantage: e.nb.minAvantage ? e.somme.minAvantage : null,          // secondes (total)
      inferiorite: e.nb.inferiorite ? e.somme.inferiorite : null,          // total
      bcAvantage: e.nb.bcAvantage ? e.somme.bcAvantage : null,             // total
    }));
  }

  window.LNHQ_RESULTATS = Object.freeze({ STATS, FINS, CONFERENCES, chargerResultats, classement, statsEquipes });
})();
