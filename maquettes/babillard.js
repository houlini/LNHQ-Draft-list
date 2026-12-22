(function(){
  const $ = id => document.getElementById(id);
  const R = window.LNHQ_RESULTATS, G = window.LNHQ_GARDIENS;
  const SHEET = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';
  const PORTE = 'https://dg.lnhq.ca/';   // le bureau des DG est l'accueil de dg.lnhq.ca
  // Hôte : '' = le babillard ; 'bureau' = les écrans du bureau des DG (maquettes/ecran.html, mêmes sections).
  const HOTE = document.body.dataset.hote || '';
  // Écran ouvert dans le panneau du bureau : le bureau a déjà son ✕ (ecran.css masque le nôtre).
  if(HOTE === 'bureau' && window.parent !== window) document.body.classList.add('dans-cadre');
  const EQUIPES = new Map((window.LNHQ_TEAMS || []).map(t => [t.code, t]));
  const CODES = [...EQUIPES.keys()];
  const nomEq = c => (EQUIPES.get(c) || {}).name || c;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function logo(c){ const i = el('img'); i.src = 'Logos/' + c + '.png'; i.alt = ''; i.loading = 'lazy'; i.onerror = () => { i.style.visibility = 'hidden'; }; return i; }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const nombre = v => Number(String(v == null ? '' : v).replace(',', '.')) || 0;
  const nomCourt = n => { const v = n.indexOf(','); return v > 0 ? n.slice(v + 1).trim().charAt(0) + '. ' + n.slice(0, v).trim() : n; };
  const prenomNom = n => { const v = n.indexOf(','); return v > 0 ? n.slice(v + 1).trim() + ' ' + n.slice(0, v).trim() : n; };
  const famille = n => { const v = n.indexOf(','); return v > 0 ? n.slice(0, v).trim() : n; };

  /* ---------- Dates ---------- */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = s => { const [a, m, j] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
  const AUJ = iso(new Date());
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const fCourt = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' });
  const fLong = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
  const fEdition = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dateCourte = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? fCourt.format(parse(s)) : (s || '');
  const dateGviz = v => { const m = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+))?/.exec(v || ''); return m ? new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
  const saison = () => { const [a, m] = AUJ.split('-').map(Number), d = m >= 9 ? a : a - 1; return d + '-' + (d + 1); };
  function heureTexte(h){ const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(h || ''); if(!m) return h || ''; let H = Number(m[1]) % 12; if(/pm/i.test(m[3] || '')) H += 12; else if(!m[3]) H = Number(m[1]); return H + ' h ' + m[2]; }

  /* ---------- Texte des publications (Markdown simplifié en texte) ---------- */
  const texteSimple = t => String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '').replace(/\*\*|__|\*|`/g, '').replace(/^\s*[-+]\s+/gm, '• ').replace(/<[^>]+>/g, '').trim();
  const paragraphes = t => texteSimple(t).split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => el('p', null, p));
  const extrait = (t, n) => { const s = texteSimple(t).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, s.lastIndexOf(' ', n)) + '…' : s; };
  const photoUrl = (id, w) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
  function photo(a, w, cls){
    const box = el('span', cls);
    // Sans photo (ou photo qui ne se charge pas) : le logo de l'équipe qui publie, sinon celui de la ligue.
    const eq = a && (window.LNHQ_TEAMS || []).find(t => t.name === a.equipe || t.code === a.equipe);
    const sans = () => { box.classList.add('sans'); if(eq) box.style.backgroundImage = `url("Logos/${eq.code}.png")`; };
    if(a && a.photos.length){
      const i = el('img'); i.src = photoUrl(a.photos[0], w); i.alt = ''; i.loading = 'lazy';
      i.onerror = () => { i.remove(); sans(); };
      box.append(i);
    }else sans();
    return box;
  }

  /* =========================================================================
     Données (lecture seule, Sheet public)
     ========================================================================= */
  async function gvizTable(params){
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:json&headers=1&${params}&t=${Date.now()}`, { cache: 'no-store' });
    const m = (await r.text()).match(/setResponse\(([\s\S]*)\);\s*$/);
    if(!m) throw new Error('format_inattendu');
    const j = JSON.parse(m[1]);
    if(j.status === 'error') throw new Error('erreur_gviz');
    return j.table;
  }
  // ANNONCES / NOUVELLES / TRANSACTIONS : Date, Équipe, Type, Titre, Texte, Photos, Visible, Épinglé, …, Détails (K).
  function lireFil(t, fil){
    const labels = t.cols.map(c => (c.label || '').trim());
    if(labels[0] !== 'Date' || labels[3] !== 'Titre') return [];   // onglet absent : l'API renvoie le 1er onglet
    return t.rows.map(r => {
      const c = r.c || [];
      const s = i => c[i] && c[i].v != null ? String(c[i].v).trim() : '';
      let details = [];
      try{ const d = JSON.parse(s(10) || '[]'); if(Array.isArray(d)) details = d.filter(m => m && m.joueur && m.vers); }catch(e){}
      return { fil, date: dateGviz(s(0)), equipe: s(1), type: s(2), titre: s(3), texte: s(4),
        photos: s(5).split(',').map(x => x.trim()).filter(x => /^[A-Za-z0-9_-]{20,}$/.test(x)),
        visible: c[6] ? c[6].v === true : false, epingle: c[7] ? c[7].v === true : false, id: s(9).replace(/[^A-Za-z0-9_-]/g, ''), details };
    }).filter(x => x.visible && x.titre).sort((a, b) => (b.epingle - a.epingle) || ((b.date || 0) - (a.date || 0)));   // épinglées d'abord, comme dans les sections
  }

  const pRes = R.chargerResultats().catch(() => ({}));
  const pCal = G.chargerCalendrier().catch(() => []);
  const pFils = Promise.all([['ANNONCES', 'annonce'], ['NOUVELLES', 'nouvelle'], ['TRANSACTIONS', 'transaction']]
    .map(([s, f]) => gvizTable('sheet=' + s).then(t => lireFil(t, f)).catch(() => [])))
    .then(([annonces, nouvelles, transactions]) => ({ articles: nouvelles, annonces, transactions }));
  const pStatsPack = Promise.resolve().then(() => window.LNHQ_STATS_JOUEUR.charger()).catch(() => null);
  const pStats = pStatsPack.then(d => d ? d.stats : null);

  // Résultats, du plus récent au plus ancien (heure de soumission = ordre où les matchs ont été joués).
  const pListe = pRes.then(res => Object.values(res).sort((a, b) =>
    (b.soumisLe || '').localeCompare(a.soumisLe || '') || (b.date || '').localeCompare(a.date || '') || Number(b.match) - Number(a.match)));
  // Calendrier : matchs par jour, avec le score s'il est connu.
  const pJours = Promise.all([pCal, pRes]).then(([cal, res]) => {
    const jours = new Map();
    cal.forEach(m => {
      if(!m.codeVisiteur || !m.codeDomicile) return;
      const r = res[m.num];
      const j = jours.get(m.date) || { n: 0, joues: 0, matchs: [] };
      j.n++; if(r || m.joue) j.joues++;
      j.matchs.push(Object.assign({}, m, { r }));
      jours.set(m.date, j);
    });
    return jours;
  });

  /* =========================================================================
     Zones du babillard (pixels de l'image 1536 × 864) et couleurs du papier
     mesurées sur la photo (le haut est plus éclairé par les lampes).
     ========================================================================= */
  const ZONES = [
    { id: 'journal', boite: [134, 261, 313, 196], epingles: '4', titre: 'Nouvelles', etiquette: 'La Gazette · toutes les nouvelles',
      aria: 'Journal : nouvelles et annonces de la ligue', feuilles: [[134, 261, 313, 196, '#f1dcc8', '#e0c9b8']] },
    { id: 'classement', boite: [476, 263, 245, 188], epingles: '4', titre: 'Classement', etiquette: 'Classement complet',
      aria: 'Classement de la ligue', feuilles: [[476, 263, 245, 188, '#f8e4ce', '#e5cdbd']] },
    { id: 'calendrier', boite: [748, 268, 223, 183], epingles: '4', titre: 'Calendrier', etiquette: 'Calendrier · matchs du jour',
      aria: 'Calendrier du mois', feuilles: [[748, 268, 223, 183, '#fae5cf', '#e2cbbd']] },
    // Le marché : une fiche par section, sur les 4 feuilles du bas (les résultats défilent sur le panneau DEL du haut).
    { id: 'agents', boite: [134, 486, 92, 131], epingles: 'haut', titre: 'Agents libres', etiquette: 'Agents libres', type: 'fiche',
      aria: 'Agents libres', feuilles: [[134, 486, 92, 131, '#dcbea5', '#d8bfac']] },
    { id: 'encheres', boite: [236, 485, 90, 132], epingles: 'haut', titre: 'Enchères', etiquette: 'Enchères en cours', type: 'fiche',
      aria: 'Enchères des agents libres', feuilles: [[236, 485, 90, 132, '#e0c2a6', '#dcc2ac']] },
    { id: 'repechage', boite: [338, 485, 90, 132], epingles: 'haut', titre: 'Repêchage', etiquette: 'Repêchage', type: 'fiche',
      aria: 'Repêchage', feuilles: [[338, 485, 90, 132, '#e5c6a9', '#e1c5ad']] },
    { id: 'masse', boite: [439, 485, 90, 132], epingles: 'haut', titre: 'Masse salariale', etiquette: 'Masse salariale', type: 'fiche',
      aria: 'Masse salariale', feuilles: [[439, 485, 90, 132, '#ebcaaa', '#e6c8ad']] },
    { id: 'meneurs', section: 'stats', boite: [565, 469, 196, 153], epingles: '4', titre: 'Meneurs', etiquette: 'Meneurs de la ligue', type: 'quadrille',
      aria: 'Meneurs de la ligue', feuilles: [[565, 469, 196, 153, '#ead1c2', '#dcc6b9']] },
    { id: 'transactions', boite: [812, 462, 123, 160], epingles: 'pile', titre: 'Dernière transaction', etiquette: 'Toutes les transactions',
      aria: 'Transactions de la ligue', feuilles: [[818, 470, 116, 146, '#ebcab0', '#e7cdb9']] },
  ];
  const TITRES = { journal: 'La Gazette LNHQ', classement: 'Classement', calendrier: 'Calendrier', resultats: 'Derniers résultats', meneurs: 'Meneurs de la ligue', transactions: 'Transactions' };

  function epingler(f, type){
    if(type === '4') ['tl', 'tr', 'bl', 'br'].forEach(p => f.append(el('i', 'bb-punaise ' + p)));
    else if(type === 'haut') f.append(el('i', 'bb-punaise haut'));
    else if(type === 'pile'){
      const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
      s.setAttribute('class', 'bb-trombone'); s.setAttribute('viewBox', '0 0 24 60'); s.setAttribute('preserveAspectRatio', 'none');
      u.setAttribute('href', '#trombone'); s.append(u);
      f.append(s, el('i', 'bb-signet'));
    }
  }
  function feuille(z, f, scene){
    const s = el('span', 'bb-feuille' + (z.type ? ' is-' + z.type : ''));
    s.style.setProperty('--w', f[2]); s.style.setProperty('--h', f[3]);
    if(scene){
      const [x, y, w, h] = z.boite;
      Object.assign(s.style, { left: (f[0] - x) / w * 100 + '%', top: (f[1] - y) / h * 100 + '%', width: f[2] / w * 100 + '%', height: f[3] / h * 100 + '%' });
      s.style.setProperty('--pt', f[4]); s.style.setProperty('--pb', f[5]);
    }
    const c = el('span', 'bb-contenu');
    c.append(el('span', 'bb-attente', '…'));
    s.append(c);
    epingler(s, z.epingles);
    return s;
  }
  // Scène : bouton placé sur l'image.
  ZONES.forEach(z => {
    const b = el('button', 'bb-zone bb-pos'); b.type = 'button'; b.dataset.zone = z.id; b.setAttribute('aria-label', z.aria);
    ['x', 'y', 'w', 'h'].forEach((k, i) => b.style.setProperty('--' + k, z.boite[i]));
    z.feuilles.forEach(f => b.append(feuille(z, f, true)));
    b.append(el('span', 'bb-etiquette', z.etiquette));
    b.addEventListener('click', () => ouvrir(z.section || z.id, null, b));
    $('scene').append(b);
  });
  // Téléphone : carte empilée, avec son ruban.
  ZONES.forEach(z => {
    const b = el('button', 'bb-carte'); b.type = 'button'; b.dataset.zone = z.id; b.setAttribute('aria-label', z.aria);
    const fs = el('span', 'bb-feuilles');
    z.feuilles.forEach(f => fs.append(feuille(z, f, false)));
    b.append(el('span', 'bb-ruban', z.titre), fs);
    b.addEventListener('click', () => ouvrir(z.section || z.id, null, b.querySelector('.bb-feuilles')));
    $('colonne').append(b);
  });
  // Remplit chaque feuille d'une zone (scène et téléphone) ; fn(i) donne le contenu de la i-ème feuille.
  function remplir(id, fn){
    document.querySelectorAll(`[data-zone="${id}"]`).forEach(z => z.querySelectorAll('.bb-contenu').forEach((c, i) => {
      let d = null;
      try{ d = fn(i); }catch(e){ console.error(e); d = el('span', 'bb-attente', 'Indisponible'); }
      c.replaceChildren(...(d ? [d] : []));
    }));
  }

  /* =========================================================================
     Aperçus (une feuille du babillard)
     ========================================================================= */
  const typeArticle = a => a.fil === 'annonce' ? 'Annonce' : (a.type && a.type !== 'Général' ? a.type : 'Nouvelle');
  function domJournal(arts, rums){
    const j = el('div', 'jr');
    const ed = el('div', 'jr-edition');
    ed.append(el('span', null, cap(fEdition.format(new Date()))), el('span', null, 'Saison ' + saison()));
    j.append(el('div', 'jr-tete', 'La Gazette LNHQ'), ed);
    const corps = el('div', 'jr-corps');
    if(!arts.length && !(rums && rums.length)){ corps.append(el('p', 'jr-breve', 'Aucune nouvelle pour l’instant.')); j.append(corps); return j; }
    const une = el('div', 'jr-une');
    if(arts.length) une.append(photo(arts[0], 640, 'jr-photo'), el('h3', null, arts[0].titre));
    else une.append(logo(rums[0].equipes[0]), el('h3', null, rums[0].titre));
    const br = el('div', 'jr-breves');
    // Si des rumeurs du marché sont actives, la rumeur du jour apparaît en tête des brèves de la Gazette.
    const aRumeur = rums && rums.length > 0;
    if(aRumeur){
      const d = el('div', 'jr-breve is-rumeur');
      d.append(el('small', null, 'Rumeur'), el('b', null, rums[0].titre));
      br.append(d);
    }
    arts.slice(1, aRumeur ? 3 : 4).forEach(a => { const d = el('div', 'jr-breve'); d.append(el('small', null, typeArticle(a)), el('b', null, a.titre)); br.append(d); });
    corps.append(une, br);
    j.append(corps);
    return j;
  }

  function domClassement(res, n){
    const d = el('div', 'cl');
    d.append(el('div', 'cl-titre', 'CLASSEMENT'), el('div', 'cl-sous', n ? `Est vs Ouest · ${n} match${n > 1 ? 's' : ''}` : 'Est vs Ouest · ' + saison()));
    const grille = el('div', 'cl-confs');
    const confs = (R.CONFERENCES || []).map((c, idx) => [idx === 0 ? 'EST' : 'OUEST', c.divisions.flatMap(dv => dv.equipes)]);
    confs.forEach(([label, codes]) => {
      const col = el('div', 'cl-conf');
      col.append(el('div', 'cl-conf-tete', label));
      const t = el('table', 'cl-table');
      R.classement(res, codes).slice(0, 8).forEach((e, i) => {
        const tr = el('tr', i === 0 && e.pts > 0 ? 'tete' : '');
        const eq = el('td', 'eq'); eq.append(logo(e.code), e.code);
        tr.append(el('td', 'rg', i + 1), eq, el('td', 'pts', e.pts));
        t.append(tr);
      });
      col.append(t);
      grille.append(col);
    });
    d.append(grille);
    return d;
  }

  function moisDe(jours){
    const mois = AUJ.slice(0, 7), dates = [...jours.keys()].sort();
    if(!dates.length || dates.some(d => d.startsWith(mois))) return mois;
    return (dates.find(d => d >= AUJ) || dates[dates.length - 1]).slice(0, 7);
  }
  // Cases du mois : [{ date, jour }] précédées des cases vides (la semaine commence lundi).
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
  function domCalendrier(jours){
    const mois = moisDe(jours), [a, m] = mois.split('-').map(Number);
    const d = el('div', 'ca'), tete = el('div', 'ca-tete');
    tete.append(el('span', 'ca-mois', MOIS[m - 1]), el('span', 'ca-annee', a));
    const js = el('div', 'ca-jours');
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach(x => js.append(el('span', null, x)));
    const g = el('div', 'ca-grille');
    casesDuMois(mois).forEach(c => {
      if(!c){ g.append(el('span', 'ca-case hors')); return; }
      const info = jours.get(c.date);
      const s = el('span', 'ca-case' + (c.date < AUJ ? ' passe' : '') + (c.date === AUJ ? ' auj' : '') + (info && info.joues === info.n ? ' fini' : ''));
      s.append(el('b', null, c.jour));
      if(info) s.append(el('i', 'n', info.joues === info.n ? '✓' + info.n : String(info.n)));
      g.append(s);
    });
    d.append(tete, js, g);
    return d;
  }

  function domFiche(r){
    if(!r) return null;
    const f = el('div', 'fi');
    f.append(el('div', 'fi-num', 'MATCH ' + r.match));
    const gV = r.butsV > r.butsD;
    [[r.visiteur, r.butsV, gV], [r.domicile, r.butsD, !gV]].forEach(([c, b, g]) => {
      const l = el('div', 'fi-ligne' + (g ? ' gagne' : ''));
      l.title = nomEq(c);
      l.append(logo(c), el('span', 'fi-score', b));
      f.append(l);
    });
    if(r.fin) f.append(el('span', 'fi-tampon', r.fin === 'PROL' ? 'PROL.' : 'T.B.'));
    f.append(el('div', 'fi-date', dateCourte(r.date)));
    return f;
  }

  const parPoints = (a, b) => nombre(b.p) - nombre(a.p) || nombre(b.b) - nombre(a.b);
  const patineurs = stats => [...stats.values()].filter(j => !j.gardien && nombre(j.pj) > 0);
  const estDefenseur = (j, infos) => {
    const po = String((infos && infos.get(j.nom) && infos.get(j.nom).po) || j.po || '').split('/')[0].trim();
    return /^(LD|RD|D)$/i.test(po);
  };
  function domMeneurs(pack){
    const stats = pack && pack.stats, infos = pack && pack.infos;
    const d = el('div', 'me');
    d.append(el('div', 'me-titre', 'Meneurs · Att vs Déf'));
    const tous = stats ? patineurs(stats) : [];
    if(!tous.length){ d.append(el('div', 'me-vide', stats ? 'Pas encore de stats cette saison.' : 'Stats indisponibles.')); return d; }
    const cols = el('div', 'me-cols');
    const att = tous.filter(j => !estDefenseur(j, infos)).sort(parPoints).slice(0, 6);
    const def = tous.filter(j => estDefenseur(j, infos)).sort(parPoints).slice(0, 6);
    [['Attaquants', att], ['Défenseurs', def]].forEach(([lib, liste]) => {
      const col = el('div', 'me-col');
      col.append(el('div', 'me-col-tete', lib));
      const ul = el('ol', 'me-liste');
      liste.forEach((j, i) => {
        const li = el('li');
        li.append(el('span', 'r', i + 1), logo(j.equipe), el('span', 'nm', famille(j.nom)), el('span', 'p', j.p || '0'));
        ul.append(li);
      });
      col.append(ul);
      cols.append(col);
    });
    d.append(cols);
    return d;
  }

  const equipesTx = tx => [...new Set(tx.details.flatMap(m => [m.de, m.vers]))].filter(Boolean);
  const elementCourt = m => m.type === 'choix' ? 'Choix ' + m.joueur.replace(/\s*\(.*\)\s*$/, '').replace(/\s*ronde\s*/i, ' r. ') : famille(m.joueur);
  function domMemo(tx){
    const d = el('div', 'mo');
    d.append(el('div', 'mo-entete', 'NOTE DE SERVICE'), el('div', 'mo-date', tx.date ? fCourt.format(tx.date) : ''));
    const eqs = equipesTx(tx);
    if(eqs.length){
      const e = el('div', 'mo-equipes');
      eqs.forEach((c, i) => { if(i) e.append(el('span', 'fl', '⇄')); e.append(logo(c)); });
      d.append(e);
    }else d.append(el('div', 'mo-titre', tx.titre));
    const ul = el('ul', 'mo-items'), max = 3;
    tx.details.slice(0, max).forEach(m => { const li = el('li'); li.append(elementCourt(m), el('small', null, ' → ' + m.vers)); ul.append(li); });
    if(tx.details.length > max) ul.append(el('li', 'plus', `+ ${tx.details.length - max} autre${tx.details.length - max > 1 ? 's' : ''}`));
    d.append(ul, el('span', 'mo-tampon', 'APPROUVÉ'));
    return d;
  }

  /* ---------- Rumeurs du marché (partagées entre la une du babillard et le cahier Rumeurs de la Gazette) ---------- */
  const pRumeurs = (window.LNHQ_MARCHE ? Promise.all([LNHQ_MARCHE.chargerMarche(), LNHQ_MARCHE.chargerJoueurs(), pRes.catch(() => ({}))]).then(([marche, joueurs, res]) => {
    const parId = new Map(joueurs.filter(j => EQUIPES.has(j.equipe)).map(j => [j.id, j]));
    const cl = R.classement(res, CODES);
    const rumeurs = marche.size ? LNHQ_MARCHE.rumeurs(marche, parId, { nom: nomEq, jour: AUJ, classement: cl }) : [];
    const mariages = marche.size ? LNHQ_MARCHE.mariages(marche, parId) : [];
    return { marche, parId, rumeurs, mariages };
  }) : Promise.resolve({ marche: new Map(), parId: new Map(), rumeurs: [], mariages: [] })).catch(() => ({ marche: new Map(), parId: new Map(), rumeurs: [], mariages: [] }));

  /* ---------- Remplissage au fil des chargements ---------- */
  let artsJournal = null, rumsJournal = null;
  const majApercuJournal = () => { if(artsJournal) remplir('journal', () => domJournal(artsJournal, rumsJournal)); };
  pRumeurs.then(d => { rumsJournal = d.rumeurs; majApercuJournal(); });
  pFils.then(f => {
    artsJournal = f.articles;
    majApercuJournal();
    remplir('transactions', () => f.transactions[0] ? domMemo(f.transactions[0]) : el('span', 'bb-attente', 'Aucune transaction.'));
    // Avis papier collé sur la brique du pilier : le titre et la date de la dernière annonce.
    const a = f.annonces[0];
    document.querySelectorAll('.bb-o-avis').forEach(o => {
      o.querySelector('.bb-avis-titre').textContent = a ? a.titre : 'Aucun avis pour l’instant.';
      o.querySelector('.bb-avis-date').textContent = a && a.date ? fCourt.format(a.date) : '';
    });
    // Téléphone : feuille « Avis de la ligue » (les 3 dernières annonces).
    const m = document.querySelector('.bb-m-avis-liste');
    if(m){
      m.replaceChildren(...(f.annonces.length ? f.annonces.slice(0, 3).map(x => {
        const l = el('a', 'bb-m-avis-item'); l.href = lien('annonces', { n: x.id || null });
        l.append(el('small', null, x.date ? fCourt.format(x.date) : 'Annonce'), el('b', null, x.titre)); return l;
      }) : [el('span', 'bb-m-avis-vide', 'Aucun avis pour l’instant.')]));
    }
  });
  pRes.then(res => remplir('classement', () => domClassement(res, Object.keys(res).length)));
  pJours.then(jours => remplir('calendrier', () => domCalendrier(jours)));
  // Fiches du marché : en-tête, tampon encre SVG discret (au lieu d'émojis), ce qu'on y trouve.
  const MARCHE_SVG = {
    // Bâtons croisés + rondelle
    agents: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 5l14 19c1.2 1.6 3.5 1.8 5 .6"/><path d="M25 5L11 24c-1.2 1.6-3.5 1.8-5 .6"/><ellipse cx="16" cy="25.5" rx="3.4" ry="1.5" fill="currentColor" stroke="none"/></svg>',
    // Marteau d'enchère + bloc
    encheres: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6l7 7-3.5 3.5-7-7z"/><path d="M15.5 16.5L8 24"/><path d="M18 24h9"/><path d="M16 27h11"/></svg>',
    // Planchette / liste de repêchage numérotée
    repechage: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="6" width="18" height="22" rx="2"/><path d="M12 6V4.5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 20 4.5V6"/><path d="M11 13h10M11 18h10M11 23h6"/></svg>',
    // Symbole monétaire encerclé (tampon masse salariale)
    masse: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="11"/><path d="M16 9v14"/><path d="M19.5 12.5c0-1.4-1.5-2.3-3.5-2.3s-3.5.9-3.5 2.3 1.4 2.1 3.5 2.5 3.5 1.1 3.5 2.6-1.5 2.4-3.5 2.4-3.5-.9-3.5-2.3"/></svg>',
  };
  const MARCHE = {
    agents: ['Agents libres', 'Joueurs autonomes et leurs demandes'],
    encheres: ['Enchères', 'Mises en cours et historique'],
    repechage: ['Repêchage', 'L’ordre, ronde par ronde'],
    masse: ['Masse salariale', 'Plafond, plancher, espace'],
  };
  Object.entries(MARCHE).forEach(([id, [titre, texte]]) => remplir(id, () => {
    const d = el('span', 'mc'), ic = el('span', 'mc-ico');
    ic.innerHTML = MARCHE_SVG[id] || '';
    d.append(el('span', 'mc-surtitre', 'Le marché'), ic, el('b', 'mc-titre', titre), el('span', 'mc-texte', texte));
    return d;
  }));
  pStatsPack.then(pack => remplir('meneurs', () => domMeneurs(pack)));

  async function zoomJournal(){
    const { articles } = await pFils;
    const g = grand('jz');
    const ed = el('div', 'jz-edition');
    ed.append(el('span', null, cap(fEdition.format(new Date()))), el('span', null, 'Nouvelles et annonces de la ligue'), el('span', null, 'Prix : une rondelle'));
    g.append(el('div', 'jz-tete', 'La Gazette LNHQ'), ed);
    if(!articles.length){ g.append(el('p', 'kz-vide', 'Aucune nouvelle pour l’instant.')); return g; }
    const meta = a => [a.date ? fLong.format(a.date) : '', a.equipe].filter(Boolean).join(' · ');
    const [une, ...autres] = articles;
    const u = el('div', 'jz-une'), col = el('div'), tx = el('div', 'jz-texte');
    tx.append(...paragraphes(une.texte));
    col.append(el('div', 'jz-tag', typeArticle(une)), el('h2', null, une.titre), el('div', 'jz-meta', meta(une)), tx);
    u.append(photo(une, 1200, 'jz-photo'), col);
    g.append(u);
    if(autres.length){
      g.append(el('h3', 'jz-section', 'Aussi dans la Gazette'));
      const cols = el('div', 'jz-colonnes');
      autres.slice(0, 12).forEach(a => {
        const art = el('article', 'jz-art');
        art.append(el('div', 'jz-tag', typeArticle(a)), el('h4', null, a.titre), el('div', 'jz-meta', meta(a)));
        if(a.photos.length) art.append(photo(a, 700, 'jz-photo'));
        art.append(el('p', null, extrait(a.texte, 420)));
        cols.append(art);
      });
      g.append(cols);
    }
    g.append(postits([['Annonces →', lien('journal', { fil: 'annonces' })], ['Nouvelles →', lien('journal', { fil: 'nouvelles' })], ['Transactions →', lien('transactions')]]));
    return g;
  }

  let vueCl = 'ligue';
  async function zoomClassement(){
    const res = await pRes, n = Object.keys(res).length;
    const g = grand('cz');
    g.append(el('div', 'cz-titre', 'CLASSEMENT DE LA LIGUE'), el('div', 'cz-sous', `Saison ${saison()} · ${n} match${n > 1 ? 's' : ''} joué${n > 1 ? 's' : ''}`));
    const ong = el('div', 'cz-onglets');
    [['ligue', 'Ligue'], ['conferences', 'Conférences'], ['divisions', 'Divisions']].forEach(([k, l]) => {
      const b = el('button', null, l); b.type = 'button'; b.setAttribute('aria-pressed', String(vueCl === k));
      b.addEventListener('click', async () => { vueCl = k; remplacer(await zoomClassement()); });
      ong.append(b);
    });
    const tables = el('div', 'cz-tables');
    const bloc = (titre, codes) => {
      const b = el('section', 'cz-bloc'), t = el('table', 'cz-table'), th = el('tr');
      [['Rg', ''], ['Équipe', 'eq'], ['PJ', ''], ['V', ''], ['D', ''], ['DP', ''], ['PTS', ''], ['BP', 'sec'], ['BC', 'sec'], ['DIFF', 'sec']].forEach(([x, c]) => th.append(el('th', c, x)));
      t.append(th);
      R.classement(res, codes).forEach((e, i) => {
        const tr = el('tr', i === 0 && e.pts > 0 ? 'tete' : ''), eq = el('td', 'eq');
        eq.append(logo(e.code), nomEq(e.code));
        tr.append(el('td', null, i + 1), eq, el('td', null, e.pj), el('td', null, e.v), el('td', null, e.d), el('td', null, e.dp), el('td', 'pts', e.pts),
          el('td', 'sec', e.bp), el('td', 'sec', e.bc), el('td', 'sec', (e.diff > 0 ? '+' : '') + e.diff));
        t.append(tr);
      });
      b.append(el('h3', null, titre), t);
      return b;
    };
    if(vueCl === 'ligue') tables.append(bloc('Toute la ligue', CODES));
    else if(vueCl === 'conferences') R.CONFERENCES.forEach(c => tables.append(bloc(c.nom, c.divisions.flatMap(d => d.equipes))));
    else R.CONFERENCES.forEach(c => c.divisions.forEach(d => tables.append(bloc(d.nom, d.equipes))));
    g.append(ong, tables, postits([['Stats d’équipe →', lien('stats-equipes')], ['Calendrier →', lien('calendrier')]]));
    return g;
  }

  let moisZ = '', jourZ = '';
  async function zoomCalendrier(){
    const jours = await pJours, dates = [...jours.keys()].sort();
    if(!moisZ) moisZ = moisDe(jours);
    const dansMois = dates.filter(d => d.startsWith(moisZ));
    if(!jourZ || !jourZ.startsWith(moisZ)) jourZ = jours.has(AUJ) && AUJ.startsWith(moisZ) ? AUJ : (dansMois.find(d => d >= AUJ) || dansMois[dansMois.length - 1] || '');
    const [a, m] = moisZ.split('-').map(Number);
    const g = grand('kz');
    const tete = el('div', 'kz-tete');
    const nav = (txt, lab, delta) => {
      const b = el('button', 'kz-nav', txt); b.type = 'button'; b.setAttribute('aria-label', lab);
      const cible = iso(new Date(a, m - 1 + delta, 1)).slice(0, 7);
      b.disabled = !dates.length || (delta < 0 ? cible < dates[0].slice(0, 7) : cible > dates[dates.length - 1].slice(0, 7));
      b.addEventListener('click', async () => { moisZ = cible; jourZ = ''; remplacer(await zoomCalendrier()); });
      return b;
    };
    tete.append(nav('‹', 'Mois précédent', -1), el('span', 'kz-mois', MOIS[m - 1] + ' ' + a), nav('›', 'Mois suivant', 1));
    const js = el('div', 'kz-jours');
    ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach(x => js.append(el('span', null, x)));
    const grille = el('div', 'kz-grille');
    casesDuMois(moisZ).forEach(c => {
      if(!c){ grille.append(el('span', 'kz-case hors')); return; }
      const info = jours.get(c.date);
      const b = el('button', 'kz-case' + (c.date < AUJ ? ' passe' : '') + (c.date === AUJ ? ' auj' : '') + (info && info.joues === info.n ? ' fini' : ''));
      b.type = 'button'; b.disabled = !info; b.setAttribute('aria-pressed', String(c.date === jourZ));
      b.setAttribute('aria-label', cap(fLong.format(parse(c.date))) + (info ? ` : ${info.n} match${info.n > 1 ? 's' : ''}` : ' : aucun match'));
      b.append(el('span', 'd', c.jour));
      if(info){
        const ct = el('span', 'c');
        ct.append(info.joues === info.n ? '✓ ' + info.n : String(info.n), el('small', null, info.joues === info.n ? ' joués' : ` match${info.n > 1 ? 's' : ''}`));
        b.append(ct);
      }
      b.addEventListener('click', async () => { jourZ = c.date; remplacer(await zoomCalendrier()); });
      grille.append(b);
    });
    g.append(tete, js, grille);
    const info = jours.get(jourZ);
    if(info){
      g.append(el('h3', 'kz-jour', fLong.format(parse(jourZ))));
      const ul = el('ul', 'kz-liste');
      info.matchs.sort((x, y) => Number(x.num) - Number(y.num)).forEach(mt => {
        const r = mt.r, li = el('li');
        const gV = r && r.butsV > r.butsD;
        const eq = (code, cls, perd) => { const e = el('span', 'eq ' + cls + (perd ? ' perd' : '')); const nm = el('span'); nm.append(el('span', 'nom-long', nomEq(code)), el('span', 'code', code)); if(cls === 'v') e.append(nm, logo(code)); else e.append(logo(code), nm); return e; };
        li.append(el('span', 'h', heureTexte(mt.heure)), eq(mt.codeVisiteur, 'v', r && !gV), el('span', 'sc', r ? r.butsV + ' – ' + r.butsD : (mt.joue ? 'joué' : '@')), eq(mt.codeDomicile, 'd', r && gV),
          el('span', 'fin', r && r.fin ? (r.fin === 'PROL' ? 'Prol.' : 'T.B.') : ''));
        ul.append(li);
      });
      g.append(ul);
    }else g.append(el('p', 'kz-vide', 'Aucun match ce mois-ci.'));
    g.append(postits([['Résultats →', lien('resultats')], ['Classement →', lien('classement')]]));
    return g;
  }

  async function zoomResultats(){
    const liste = await pListe;
    const box = el('div');
    if(!liste.length){ const g = grand(''); g.append(el('p', 'kz-vide', 'Aucun résultat pour l’instant.')); box.append(g); return box; }
    const mur = el('div', 'bb-mur fiches');
    liste.slice(0, 36).forEach((r, i) => mur.append(epinglee('fiche', 91, 131, domFiche(r), i)));
    box.append(mur, postits([['Calendrier →', lien('calendrier')], ['Classement →', lien('classement')]]));
    return box;
  }

  async function zoomMeneurs(){
    const stats = await pStats;
    const g = grand('is-quadrille mz');
    g.append(el('h2', 'mz-titre', 'Meneurs de la ligue · ' + saison()));
    if(!stats){ g.append(el('p', 'kz-vide', 'Stats indisponibles pour le moment.')); return g; }
    const pats = patineurs(stats);
    const bloc = (titre, liste, valeur) => {
      const b = el('section', 'mz-bloc'), ol = el('ol');
      liste.forEach((j, i) => {
        const li = el('li'), nm = el('span', 'nm', prenomNom(j.nom));
        nm.dataset.joueur = j.nom;
        const v = el('span', 'v'); valeur(j, v);
        li.append(el('span', 'r', i + 1), logo(j.equipe), nm, v);
        ol.append(li);
      });
      if(!liste.length) ol.append(el('li', 'kz-vide', 'Pas encore de stats.'));
      b.append(el('h3', null, titre), ol);
      return b;
    };
    const blocs = el('div', 'mz-blocs');
    blocs.append(
      bloc('Points', pats.sort(parPoints).slice(0, 15), (j, v) => v.append(j.p || '0', el('small', null, `${j.b || 0} B · ${j.a || 0} A`))),
      bloc('Buts', [...pats].sort((a, b) => nombre(b.b) - nombre(a.b) || parPoints(a, b)).slice(0, 10), (j, v) => v.append(j.b || '0')),
      bloc('Passes', [...pats].sort((a, b) => nombre(b.a) - nombre(a.a) || parPoints(a, b)).slice(0, 10), (j, v) => v.append(j.a || '0')),
      bloc('Gardiens · % d’arrêts', [...stats.values()].filter(j => j.gardien && nombre(j.pj) >= 3).sort((a, b) => nombre(b.parr) - nombre(a.parr)).slice(0, 8),
        (j, v) => v.append(j.parr || '–', el('small', null, `${j.v || 0} V · ${j.moy || '–'} MOY`))),
    );
    g.append(blocs, postits([['Stats d’équipe →', lien('stats-equipes')]]));
    return g;
  }

  function domMemoComplet(tx){
    const d = el('div', 'mo complet');
    d.append(el('div', 'mo-entete', 'NOTE DE SERVICE'), el('div', 'mo-date', tx.date ? fLong.format(tx.date) : ''));
    const eqs = equipesTx(tx);
    if(eqs.length){
      const e = el('div', 'mo-equipes');
      eqs.forEach((c, i) => { if(i) e.append(el('span', 'fl', '⇄')); e.append(logo(c)); });
      d.append(e);
      eqs.forEach(c => {
        const recu = tx.details.filter(m => m.vers === c);
        if(!recu.length) return;
        const ul = el('ul', 'mo-items');
        recu.forEach(m => {
          const li = el('li');
          if(m.type === 'choix') li.append(m.joueur);
          else{
            const nm = el('span', null, prenomNom(m.joueur)); nm.dataset.joueur = m.joueur;
            li.append(nm, el('small', null, [m.po, m.ov ? m.ov + ' OV' : '', m.type === 'espoir' ? 'espoir' : ''].filter(Boolean).map(x => ' · ' + x).join('')));
          }
          ul.append(li);
        });
        d.append(el('div', 'mo-recoit', nomEq(c) + ' reçoit'), ul);
      });
    }else{
      d.append(el('div', 'mo-titre', tx.titre));
      const p = el('div', 'mo-items'); p.append(...paragraphes(tx.texte)); d.append(p);
    }
    d.append(el('span', 'mo-tampon', 'APPROUVÉ'));
    return d;
  }
  async function zoomTransactions(){
    const { transactions } = await pFils;
    const box = el('div');
    if(!transactions.length){ const g = grand(''); g.append(el('p', 'kz-vide', 'Aucune transaction pour l’instant.')); box.append(g); return box; }
    const mur = el('div', 'bb-mur memos');
    transactions.slice(0, 24).forEach((tx, i) => mur.append(epinglee('', 250, 300, domMemoComplet(tx), i, true)));
    box.append(mur, postits([['Masse salariale →', lien('masse')], ['Agents libres →', lien('agents')]]));
    return box;
  }

  /* =========================================================================
     Plein écran : la feuille décrochée, et la navigation entre les feuilles.
     Chaque section a son adresse : babillard.html#calendrier, #equipe?team=montreal, …
     (retour arrière du navigateur, liens partageables). Les modules (babillard-*.js)
     ajoutent leurs sections avec BB.section(id, { titre, construire(params) }).
     ========================================================================= */
  function grand(cls){
    const g = el('article', 'bb-grand ' + (cls || ''));
    g.append(el('i', 'bb-punaise tl'), el('i', 'bb-punaise tr'));
    return g;
  }
  // Chemin de la page, et son adresse complète : on garde ?style=… (écrans du bureau, app des DG) d'une section à l'autre.
  const CHEMIN = location.pathname, ADRESSE = location.pathname + location.search;
  // Adresse d'une section : à utiliser pour TOUS les liens internes (jamais les anciennes pages).
  function lien(id, params){
    const q = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString() : '';
    return ADRESSE + '#' + id + (q ? '?' + q : '');
  }
  // Post-its de bas de feuille : [[texte, adresse], …] (adresse = BB.lien(...) ou une page dg.lnhq.ca).
  function postits(liens){
    const p = el('div', 'bb-postits');
    liens.forEach(([t, href]) => { const a = el('a', 'bb-postit', t); a.href = href; if(/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } p.append(a); });
    return p;
  }
  // Feuille libre (épinglée sur le liège du plein écran) : même rendu que sur le babillard.
  function epinglee(type, w, h, contenu, i, auto){
    const e = el('div', 'bb-epingle');
    e.style.rotate = [-1.2, .8, -.4, 1.4, -.9, .3][i % 6] + 'deg';
    const f = el('span', 'bb-feuille' + (type ? ' is-' + type : '') + (auto ? ' is-auto' : ''));
    f.style.setProperty('--w', w); f.style.setProperty('--h', h);
    const c = el('span', 'bb-contenu'); c.append(contenu); f.append(c);
    f.append(el('i', 'bb-punaise haut'));
    e.append(f);
    return e;
  }

  const SECTIONS = new Map();
  function section(id, def){ SECTIONS.set(id, def); }
  // Sommaire du plein écran (onglets sous les lampes).
  const SOMMAIRE = [['journal', 'Nouvelles'], ['annonces', 'Annonces'], ['calendrier', 'Calendrier'], ['resultats', 'Résultats'], ['classement', 'Classement'],
    ['stats', 'Stats'], ['equipes', 'Équipes'], ['transactions', 'Transactions'], ['agents', 'Agents libres'], ['encheres', 'Enchères'],
    ['repechage', 'Repêchage'], ['masse', 'Masse salariale'], ['dgs', 'DGs'], ['reglements', 'Règlements'], ['tv', 'TV']];
  const sommaire = $('zoomSommaire');
  // Sections : chaque objet du babillard (ou du bureau) ouvre UNE section, regroupant des pages voisines.
  // Le sommaire n'affiche que les onglets de la section ouverte ; pour changer de section, on revient
  // au babillard. [id de page, onglet] ; sans onglet : page de la section ouverte par un lien (fiche de match…).
  const GROUPES = HOTE === 'bureau' ? [
    ['La Gazette', [['journal', 'La Gazette'], ['transactions', 'Transactions']]],
    ['Les annonces', [['annonces', 'Avis de la ligue']]],
    ['Le calendrier', [['calendrier', 'Calendrier'], ['resultats', 'Résultats'], ['match']]],
    ['Statistiques', [['classement', 'Classement'], ['stats-equipes', 'Stats d’équipe'], ['stats', 'Stats des joueurs']]],
    ['Les équipes', [['equipes', 'Les équipes'], ['equipe']]],
    ['Le marché', [['encheres', 'Enchères'], ['agents', 'Agents libres'], ['repechage', 'Repêchage'], ['masse', 'Masse salariale']]],
    ['La ligue', [['reglements', 'Règlements'], ['dgs', 'Répertoire des DG'], ['inscription', 'Inscription']]],
    ['LNHQ TV', [['tv', 'LNHQ TV']]],
  ] : [
    ['La Gazette', [['journal', 'La Gazette'], ['transactions', 'Transactions']]],
    ['Le calendrier', [['calendrier', 'Calendrier'], ['resultats', 'Résultats'], ['match']]],
    ['Le classement', [['classement', 'Classement'], ['stats-equipes', 'Stats d’équipe']]],
    ['Les stats des joueurs', [['stats', 'Stats des joueurs']]],
    ['Les équipes', [['equipes', 'Les équipes'], ['equipe']]],
    ['Le marché', [['agents', 'Agents libres'], ['encheres', 'Enchères'], ['repechage', 'Repêchage'], ['masse', 'Masse salariale']]],
    ['La ligue', [['dgs', 'Répertoire des DG'], ['reglements', 'Règlements'], ['inscription', 'Inscription']]],
    ['LNHQ TV', [['tv', 'LNHQ TV']]],
  ];
  // Babillard : le plein écran est un gros plan de l'endroit de la photo. Plus de menu : seules les pages d'un
  // même objet ont des onglets (feuille du classement), et des flèches mènent à l'objet voisin sur la photo.
  if(HOTE !== 'bureau') GROUPES.splice(0, GROUPES.length,
    ['Le classement', [['classement', 'Classement'], ['stats-equipes', 'Stats d’équipe']]],
    ['Les résultats', [['resultats'], ['match']]],
    ['Les équipes', [['equipes', 'Les équipes'], ['dgs', 'Les DG'], ['equipe']]]);
  const groupeDe = id => GROUPES.find(([, pages]) => pages.some(([p]) => p === id)) || null;

  /* ---------- Plan de la photo : où est chaque objet, ses bords visibles, ses voisins ---------- */
  const NOMS_PLAN = { journal: 'La Gazette', classement: 'Classement', calendrier: 'Calendrier', resultats: 'Résultats', stats: 'Stats des joueurs',
    transactions: 'Transactions', agents: 'Agents libres', encheres: 'Enchères', repechage: 'Repêchage', masse: 'Masse salariale',
    tv: 'LNHQ TV', annonces: 'Avis de la ligue', dgs: 'Répertoire des DG', reglements: 'Règlements', inscription: 'Inscription', equipes: 'Les équipes' };
  // lieu : babillard (liège, avec les bords du cadre visibles), pilier (brique), porte (vitre givrée), lambris (bois).
  const PLAN = {
    resultats: { lieu: 'lambris', bas: 'classement' },   // le panneau DEL au-dessus du babillard
    journal: { lieu: 'babillard', bords: 'haut gauche', haut: 'resultats', droite: 'classement', bas: 'agents' },
    classement: { lieu: 'babillard', bords: 'haut', haut: 'resultats', gauche: 'journal', droite: 'calendrier', bas: 'stats' },
    calendrier: { lieu: 'babillard', bords: 'haut droite', haut: 'resultats', gauche: 'classement', droite: 'tv', bas: 'transactions' },
    agents: { lieu: 'babillard', bords: 'bas gauche', haut: 'journal', droite: 'encheres', bas: 'equipes' },
    encheres: { lieu: 'babillard', bords: 'bas', haut: 'journal', gauche: 'agents', droite: 'repechage', bas: 'equipes' },
    repechage: { lieu: 'babillard', bords: 'bas', haut: 'journal', gauche: 'encheres', droite: 'masse', bas: 'equipes' },
    masse: { lieu: 'babillard', bords: 'bas', haut: 'classement', gauche: 'repechage', droite: 'stats', bas: 'equipes' },
    stats: { lieu: 'babillard', bords: 'bas', haut: 'classement', gauche: 'masse', droite: 'transactions', bas: 'equipes' },
    transactions: { lieu: 'babillard', bords: 'bas droite', haut: 'calendrier', gauche: 'stats', droite: 'annonces', bas: 'equipes' },
    tv: { lieu: 'pilier', gauche: 'calendrier', droite: 'inscription', bas: 'annonces' },
    annonces: { lieu: 'pilier', haut: 'tv', gauche: 'transactions', droite: 'inscription', bas: 'reglements' },
    reglements: { lieu: 'pilier', haut: 'annonces', gauche: 'transactions', droite: 'inscription', bas: 'equipes' },
    inscription: { lieu: 'porte', gauche: 'annonces' },
    equipes: { lieu: 'lambris', haut: 'stats', droite: 'reglements' },
  };
  const ALIAS_PLAN = { 'stats-equipes': 'classement', match: 'resultats', equipe: 'equipes', dgs: 'equipes' };
  const DIRS = [['gauche', '←', 'ArrowLeft'], ['haut', '↑', 'ArrowUp'], ['droite', '→', 'ArrowRight'], ['bas', '↓', 'ArrowDown']];
  let glisse = '';   // direction du dernier déplacement (animation de la feuille)
  const fleches = el('nav', 'bb-fleches'); fleches.setAttribute('aria-label', 'Objets voisins sur le babillard');
  DIRS.forEach(([d, sym]) => {
    const a = el('a', 'bb-fleche is-' + d); a.dataset.dir = d;
    a.append(el('span', 'bb-fleche-sym', sym), el('span', 'bb-fleche-nom'));
    a.addEventListener('click', e => { if(e.button || e.ctrlKey || e.metaKey) return; glisse = d; });
    fleches.append(a);
  });
  if(HOTE !== 'bureau') $('zoom').append(fleches);
  function majPlan(id){
    const z = $('zoom');
    ['z-haut', 'z-bas', 'z-gauche', 'z-droite', 'z-babillard', 'z-pilier', 'z-porte', 'z-lambris'].forEach(c => z.classList.remove(c));
    const p = HOTE === 'bureau' ? null : PLAN[ALIAS_PLAN[id] || id];
    z.classList.toggle('a-plan', !!p);
    if(!p){ fleches.hidden = true; return; }
    fleches.hidden = false;
    z.classList.add('z-' + p.lieu);
    (p.bords || '').split(' ').filter(Boolean).forEach(b => z.classList.add('z-' + b));
    fleches.querySelectorAll('a').forEach(a => {
      const cible = p[a.dataset.dir];
      a.hidden = !cible;
      if(!cible) return;
      a.href = lien(cible);
      a.querySelector('.bb-fleche-nom').textContent = NOMS_PLAN[cible];
      a.setAttribute('aria-label', 'Aller à : ' + NOMS_PLAN[cible] + ' (Alt + flèche)');
      a.title = NOMS_PLAN[cible] + ' (Alt + flèche)';
    });
  }
  // Alt + flèche : se tasser vers l'objet voisin.
  document.addEventListener('keydown', e => {
    if(!e.altKey || $('zoom').hidden || fleches.hidden || fen.open) return;
    const d = DIRS.find(x => x[2] === e.key);
    const a = d && fleches.querySelector('.is-' + d[0]);
    if(a && !a.hidden){ e.preventDefault(); glisse = d[0]; a.click(); }
  });
  // Onglets de la section de la page id (aucun si la section n'a qu'une page).
  // Libellés courts des onglets sur téléphone (les trois doivent tenir sur une rangée).
  const COURTS = { 'Stats d’équipe': 'Équipes', 'Stats des joueurs': 'Joueurs', 'Masse salariale': 'Masse', 'Répertoire des DG': 'DG', 'Agents libres': 'Agents' };
  function majSommaire(id, actif){
    const g = groupeDe(id);
    const onglets = g ? g[1].filter(([, t]) => t) : [];
    sommaire.replaceChildren(...(onglets.length > 1 ? onglets.map(([p, t]) => {
      // Téléphone : libellé court (Équipes, Joueurs…) pour que tous les onglets tiennent, dans tous les styles.
      const court = COURTS[t] && matchMedia('(max-width: 600px)').matches;
      const a = el('a', null, court ? COURTS[t] : t); a.href = lien(p); a.dataset.section = p;
      if(court) a.title = t;
      if(p === actif) a.setAttribute('aria-current', 'page');
      return a;
    }) : []));
    sommaire.hidden = onglets.length < 2;
    sommaire.setAttribute('aria-label', g ? 'Onglets : ' + g[0] : 'Onglets');
  }

  // Adresse courante → { id, params }. Anciennes ancres Discord : #n-<id> (publication), #e-<id> (enchère).
  function lireAdresse(hash = location.hash){
    const h = hash.slice(1);
    if(!h) return null;
    let m;
    if((m = /^n-([A-Za-z0-9_-]+)$/.exec(h))) return { id: 'journal', params: new URLSearchParams({ n: m[1] }) };
    if((m = /^e-([A-Za-z0-9_-]+)$/.exec(h))) return { id: 'encheres', params: new URLSearchParams({ e: m[1] }) };
    const i = h.indexOf('?');
    return { id: decodeURIComponent(i < 0 ? h : h.slice(0, i)), params: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) };
  }
  let ouvert = null, source = null, retour = null, cleAffichee = '', jeton = 0;
  const profondeur = () => (history.state && history.state.bb) || 0;

  // Ouvre une section (ajoute une page à l'historique). src : élément d'où la feuille s'envole.
  function ouvrir(id, params, src){
    const url = lien(id, params), etat = { bb: profondeur() + 1 };
    if(id === 'match') etat.fond = cleAffichee;   // la page qui reste derrière la fenêtre
    else{ source = src || null; if(!ouvert) retour = document.activeElement; }
    if(location.pathname + location.search + location.hash !== url) history.pushState(etat, '', url);
    route();
  }

  /* ---------- Feuille de match : fenêtre posée par-dessus la page ouverte (calendrier, résultats, babillard…) ----------
     La page derrière n'est pas reconstruite : en fermant, on la retrouve au même endroit. */
  const fen = el('dialog', 'bb-fenetre'); fen.id = 'fenMatch'; fen.tabIndex = -1; fen.setAttribute('autofocus', '');
  const fenBarre = el('div', 'bb-fenetre-barre'), fenFermer = el('button', 'bb-fenetre-fermer', '✕ Fermer'), fenCorps = el('div', 'bb-zoom bb-fenetre-corps');
  fenFermer.type = 'button';
  fenBarre.append(fenFermer); fen.append(fenBarre, fenCorps); document.body.append(fen);
  let fenCle = '', fenJeton = 0, titreAvant = '', demarre = false, fenRecule = false;
  async function ouvrirFenetre(params){
    // Page derrière : celle d'où l'on vient ; lien direct vers un match : le calendrier.
    const etat = history.state || {};
    const fond = etat.fond != null ? etat.fond : demarre ? cleAffichee : '#calendrier';
    if(etat.fond == null) history.replaceState(Object.assign({}, etat, { fond }), '', location.href);
    if(fond !== cleAffichee){
      const f = lireAdresse(fond);
      if(f){ cleAffichee = fond; afficher(f.id, f.params); } else cacher();
    }
    if(fen.open && fenCle === location.hash) return;
    fenCle = location.hash; fenRecule = false;
    const moi = ++fenJeton, def = SECTIONS.get('match');
    if(!fen.open) titreAvant = document.title;
    const titre = def ? (typeof def.titre === 'function' ? def.titre(params) : def.titre) : 'Match';
    document.title = titre + (HOTE === 'bureau' ? ' — Bureau des DG' : ' — Babillard LNHQ');
    fen.setAttribute('aria-label', titre);
    fenCorps.replaceChildren(el('p', 'bb-attente', 'On sort la feuille de match…'));
    document.body.classList.add('fenetre-ouverte');
    if(!fen.open) fen.showModal();
    fenCorps.scrollTop = 0;
    let n;
    try{ n = await def.construire(params); }
    catch(e){ console.error(e); n = el('p', 'bb-attente', 'Impossible de lire les données pour le moment.'); }
    if(moi !== fenJeton) return;
    n.querySelectorAll('.bb-postits').forEach(p => p.remove());
    fenCorps.replaceChildren(n);
  }
  function rangerFenetre(){
    if(!fenCle) return;
    fenCle = ''; fenJeton++; fenRecule = false;
    document.title = titreAvant;
    document.body.classList.remove('fenetre-ouverte');
    if(fen.open) fen.close();
    fenCorps.replaceChildren();
  }
  // Fermer = revenir en arrière (même effet que le bouton Précédent du téléphone).
  function fermerFenetre(){
    if(!fenCle) return;
    if(profondeur() > 0){ if(!fenRecule){ fenRecule = true; history.back(); } return; }   // double clic : un seul retour
    history.replaceState(null, '', ADRESSE + ((history.state || {}).fond || ''));
    route();
  }
  fenFermer.addEventListener('click', fermerFenetre);
  fen.addEventListener('cancel', e => { e.preventDefault(); fermerFenetre(); });
  fen.addEventListener('close', fermerFenetre);
  fen.addEventListener('click', e => { if([fen, fenBarre, fenCorps].includes(e.target)) fermerFenetre(); });

  // Met à jour les paramètres de la section affichée sans recharger (filtres, onglets…).
  function majParams(params){
    if(!ouvert || fenCle) return;
    history.replaceState(history.state, '', lien(ouvert, params));
    cleAffichee = location.hash;
  }
  function route(){
    const a = lireAdresse();
    if(a && a.id === 'match'){ ouvrirFenetre(a.params); return; }
    rangerFenetre();
    if(!a){ cacher(); return; }
    if(location.hash === cleAffichee && !$('zoom').hidden) return;
    cleAffichee = location.hash;
    afficher(a.id, a.params);
  }
  async function afficher(id, params){
    const def = SECTIONS.get(id);
    const moi = ++jeton;
    // La feuille précédente s'arrête (minuteries, écouteurs) avant d'être remplacée.
    const avant = ouvert && SECTIONS.get(ouvert);
    if(avant && avant.quitter) try{ avant.quitter(); }catch(e){ console.error(e); }
    ouvert = id;
    const titre = def ? (typeof def.titre === 'function' ? def.titre(params) : def.titre) : 'Section';
    $('zoomTitre').textContent = titre;
    document.title = titre + (HOTE === 'bureau' ? ' — Bureau des DG' : ' — Babillard LNHQ');
    const g = groupeDe(id);
    majSommaire(id, g && g[1].some(([p, o]) => p === id && o) ? id : (def && def.sommaire || id));
    majPlan(id);
    const dir = glisse; glisse = '';
    const dejaOuvert = !$('zoom').hidden;
    remplacer(el('p', 'bb-attente', 'On décroche la feuille…'));
    $('zoom').hidden = false; $('zoom').scrollTop = 0;
    document.body.classList.add('zoom-ouvert');
    if(!dejaOuvert){
      $('zoomRetour').focus({ preventScroll: true });
      if(!reduit.matches) $('zoom').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    let n;
    try{
      n = def ? await def.construire(params) : (() => { const g = grand(''); g.append(el('p', 'kz-vide', 'Cette feuille n’est pas encore épinglée au babillard.')); return g; })();
    }catch(e){ console.error(e); n = el('p', 'bb-attente', 'Impossible de lire les données pour le moment.'); }
    if(moi !== jeton) return;
    remplacer(n);
    const src = source; source = null;
    if(def && def.apres) try{ def.apres(params, n); }catch(e){ console.error(e); }
    sansDoublon();
    // Déplacement vers un objet voisin : la nouvelle feuille arrive du côté où l'on s'est tassé.
    if(dir && !reduit.matches && n.animate){
      const dx = dir === 'droite' ? 1 : dir === 'gauche' ? -1 : 0, dy = dir === 'bas' ? 1 : dir === 'haut' ? -1 : 0;
      n.animate([{ transform: `translate(${dx * 18}vw, ${dy * 14}vh)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      return;
    }
    // La feuille part de sa place sur le babillard et vient au centre.
    if(reduit.matches || !src || !n.getBoundingClientRect) return;
    const a = src.getBoundingClientRect(), b = n.getBoundingClientRect();
    if(!a.width || !b.width) return;
    n.animate([
      { transformOrigin: 'top center', transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top - b.top}px) scale(${Math.min(1, a.width / b.width)})`, opacity: .35 },
      { transformOrigin: 'top center', transform: 'none', opacity: 1 },
    ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  // Pas de titre en double : le ruban du haut disparaît si un onglet ou la feuille elle-même porte déjà ce titre
  // (« Classement » écrit trois fois, « Répertoire des DG » deux fois…). Il reste quand il apporte quelque chose.
  function sansDoublon(){
    const ruban = $('zoomTitre'), cle = s => sansAccents(s).replace(/[^a-z0-9]+/g, ' ').trim();
    const r = cle(ruban.textContent);
    const onglet = $('zoomSommaire').querySelector('[aria-current]');
    const titres = [...$('zoomCorps').querySelectorAll('h1, h2, h3, [class*="titre"], [class*="tete"]')].slice(0, 8).map(x => cle(x.textContent)).filter(x => x && x.length < 80);
    const aSonTitre = !!$('zoomCorps').querySelector('.bbs-onglets, .bbs-entete, .bbs-titre, .bbe-entete, .bbn-gazette');
    const double = !!r && (aSonTitre || (onglet && (cle(onglet.textContent) === r || cle(onglet.title || '') === r)) ||   // title = nom complet quand l'onglet a un libellé court
       titres.some(x => x.includes(r) || (x.length > 4 && r.includes(x))));
    ruban.hidden = double;
  }
  function remplacer(n){ $('zoomLiens').replaceChildren(); $('zoomCorps').replaceChildren(n); }
  // Les post-its de liens montent toujours en haut de la feuille, sous le titre (jamais au bas d'une longue liste).
  // Un observateur les attrape même quand une section reconstruit son contenu après coup (filtres, rafraîchissement).
  new MutationObserver(() => {
    const p = $('zoomCorps').querySelectorAll('.bb-postits');
    if(!p.length) return;
    const dernier = p[p.length - 1];
    p.forEach(x => { if(x !== dernier) x.remove(); });
    // Sections : les pages voisines sont dans les onglets, les autres sections se rejoignent par le babillard.
    // On ne garde donc que les liens qui sortent du babillard (espace DG…).
    dernier.querySelectorAll('a.bb-postit').forEach(a => {
      const u = new URL(a.href, location.href);
      if(u.origin === location.origin && u.pathname === CHEMIN) a.remove();
    });
    if(!dernier.querySelector('a')){ dernier.remove(); $('zoomLiens').replaceChildren(); return; }
    $('zoomLiens').replaceChildren(dernier);
  }).observe($('zoomCorps'), { childList: true, subtree: true });
  function cacher(){
    jeton++;
    cleAffichee = '';
    if(!ouvert && $('zoom').hidden) return;
    const id = ouvert;
    ouvert = null;
    const def = SECTIONS.get(id);
    if(def && def.quitter) try{ def.quitter(); }catch(e){}
    $('zoom').hidden = true;
    $('zoomCorps').replaceChildren();
    document.body.classList.remove('zoom-ouvert');
    document.title = 'LNHQ — Babillard de la ligue';
    if(retour && retour.isConnected && retour.focus) retour.focus({ preventScroll: true });
  }
  // Retour au babillard : on remonte l'historique jusqu'au babillard (le bouton Précédent reste cohérent).
  function fermer(){
    // Page « écran » ouverte dans le bureau des DG : c'est le bureau qui referme son gros plan.
    if(HOTE === 'bureau'){
      if(window.parent !== window) window.parent.postMessage({ lnhq: 'fermer' }, location.origin);
      // Ouvert depuis une page de l'Espace DG : on y retourne (jamais vers le babillard).
      else if(document.referrer && !/babillard\.html/.test(document.referrer)) history.go(-(profondeur() + 1));
      else location.href = PORTE;
      return;
    }
    const p = profondeur();
    if(p > 0) history.go(-p);
    else{ history.replaceState(null, '', ADRESSE); cacher(); }
  }
  $('zoomFermer').addEventListener('click', fermer);
  $('zoomRetour').addEventListener('click', fermer);
  $('zoom').addEventListener('click', e => { if(e.target === $('zoom') || e.target === $('zoomCorps') || e.target.classList.contains('bb-mur')) fermer(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('zoom').hidden && !document.querySelector('dialog[open]')) fermer(); });
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
  // Anciennes pages du site (liens écrits dans les publications, les règlements…) → feuille du babillard.
  const ANCIENNES = { '': 'journal', 'index': 'journal', 'accueil': 'journal', 'nouvelles-test': 'journal', 'calendrier': 'calendrier', 'resultats': 'resultats',
    'classement': 'classement', 'stats': 'stats', 'stats-equipes': 'stats-equipes', 'equipe': 'equipe', 'joueurs': 'agents', 'encheres': 'encheres',
    'ordre': 'repechage', 'masse': 'masse', 'dgs': 'dgs', 'reglements': 'reglements', 'inscription': 'inscription', 'tv': 'tv' };
  // Ancien Google Sites (sites.lnhq.ca) : on reconnaît la section par un mot de l'adresse.
  const MOTS_SITES = [['repechage', 'repechage'], ['draft', 'repechage'], ['reglement', 'reglements'], ['calendrier', 'calendrier'], ['classement', 'classement'],
    ['resultat', 'resultats'], ['statist', 'stats'], ['stats', 'stats'], ['agent', 'agents'], ['enchere', 'encheres'], ['masse', 'masse'], ['dg', 'dgs'], ['equipe', 'equipes']];
  function versBabillard(u){
    if(u.hostname === 'sites.lnhq.ca'){
      const chemin = sansAccents(decodeURIComponent(u.pathname));
      const t = MOTS_SITES.find(([mot]) => chemin.includes(mot));
      return t ? { id: t[1], params: {} } : null;
    }
    if(!/^(www\.)?lnhq\.ca$/.test(u.hostname) && u.origin !== location.origin) return null;
    const m = /^\/(?:([a-z-]+)\.html)?$/.exec(u.pathname);
    if(!m || !((m[1] || '') in ANCIENNES)) return null;
    const id = ANCIENNES[m[1] || ''];
    const p = Object.fromEntries(u.searchParams);
    const h = u.hash.slice(1);
    if(id === 'journal' && /^n-/.test(h)) p.n = h.slice(2);
    if(id === 'encheres' && /^e-/.test(h)) p.e = h.slice(2);
    if(id === 'reglements' && /^(art|sec|annexe)-/.test(h)){ const [k, ...r] = h.split('-'); p[k === 'annexe' ? 'sec' : k] = r.join('-'); }
    return { id, params: p };
  }
  // Liens internes (#section) : on passe par ouvrir() pour garder l'historique propre.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if(!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const u = new URL(a.href, location.href);
    const ancien = u.pathname !== CHEMIN && versBabillard(u);
    if(ancien){ e.preventDefault(); ouvrir(ancien.id, ancien.params, null); return; }
    if(a.target === '_blank') return;
    if(u.origin !== location.origin || u.pathname !== CHEMIN || !u.hash) return;
    e.preventDefault();
    const h = u.hash.slice(1), i = h.indexOf('?');
    const src = a.closest('.bb-zone, .bb-objet, .bb-medaille, .bb-carte, .bb-m-postit, .bb-m-note, .bb-m-enseigne, .bb-m-lettres, .bb-m-livret');
    ouvrir(decodeURIComponent(i < 0 ? h : h.slice(0, i)), Object.fromEntries(new URLSearchParams(i < 0 ? '' : h.slice(i + 1))), src);
  });

  // Cartes joueur (stats-joueur.js) : leurs liens restent dans le babillard.
  window.LNHQ_LIENS = {
    stats: nom => lien('stats', { joueur: nom }),
    equipe: (slug, nom) => lien('equipe', { team: slug, joueur: nom }),
  };

  /* ---------- Sections de base (les modules peuvent les remplacer par une version complète) ---------- */
  section('journal', { titre: 'La Gazette LNHQ', sommaire: 'journal', construire: zoomJournal });
  section('classement', { titre: 'Classement', construire: zoomClassement });
  section('calendrier', { titre: 'Calendrier', construire: zoomCalendrier });
  section('resultats', { titre: 'Derniers résultats', construire: zoomResultats });
  section('stats', { titre: 'Meneurs de la ligue', construire: zoomMeneurs });
  section('transactions', { titre: 'Transactions', construire: zoomTransactions });

  // API commune des modules.
  window.BB = {
    el, logo, cap, nombre, nomCourt, prenomNom, famille, iso, parse, AUJ, MOIS, fCourt, fLong, fEdition, dateCourte, dateGviz, saison, heureTexte,
    texteSimple, paragraphes, extrait, photoUrl, photo, gvizTable, lireFil,
    EQUIPES, CODES, nomEq, slugEq: c => (EQUIPES.get(c) || {}).slug || '', codeDeSlug: s => ([...EQUIPES.values()].find(t => t.slug === s) || {}).code || '',
    donnees: { resultats: pRes, calendrier: pCal, fils: pFils, stats: pStats, statsPack: pStatsPack, liste: pListe, jours: pJours, rumeurs: pRumeurs },
    grand, postits, epinglee, domFiche, domMemo, typeArticle,
    section, lien, ouvrir, majParams, remplacer, fermer,
    get ouvert(){ return ouvert; },
    // Appelé après le chargement des modules : ouvre la feuille demandée par l'adresse (lien partagé).
    demarrer(){
      if(history.state && history.state.bb == null) history.replaceState(null, '', location.href);
      // Écrans du bureau : sans section demandée, on ouvre la Gazette.
      if(HOTE === 'bureau' && !location.hash) history.replaceState(null, '', lien('journal'));
      route();
      demarre = true;
    },
  };

  /* =========================================================================
     Recherche globale (loupe, touche « / ») : sections, équipes, joueurs, publications.
     ========================================================================= */
  const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const SECTIONS_CHERCHABLES = [...SOMMAIRE, ['stats-equipes', 'Stats d’équipe'], ['inscription', 'Inscription DG'], ['equipes', 'Les équipes']];
  let indexRecherche = null;
  function construireIndex(){
    return indexRecherche || (indexRecherche = Promise.all([
      Promise.resolve().then(() => window.LNHQ_STATS_JOUEUR.charger()).catch(() => null),
      pFils.catch(() => ({ articles: [], transactions: [] })),
    ]).then(([sj, fils]) => {
      const joueurs = [];
      ((sj && sj.infos) || new Map()).forEach((info, nom) => {
        const code = (info.equipe || '').toUpperCase();
        joueurs.push({ nom, cle: sansAccents(prenomNom(nom) + ' ' + nom), ov: Number(info.ov) || 0, po: info.po || '', code: EQUIPES.has(code) ? code : '' });
      });
      const pubs = [...fils.articles, ...fils.transactions].map(a => ({ a, cle: sansAccents(a.titre) }));
      return { joueurs, pubs };
    }));
  }
  function resultat(href, titre, detail, image){
    const a = el('a', 'bb-ch-res'); a.href = href;
    if(image) a.append(image);
    const t = el('span', 'bb-ch-t'); t.append(el('b', null, titre)); if(detail) t.append(el('small', null, detail));
    a.append(t);
    return a;
  }
  async function chercher(q){
    const liste = $('chercheRes');
    const mots = sansAccents(q).split(/\s+/).filter(Boolean);
    if(!mots.length){ liste.replaceChildren(el('p', 'bb-ch-aide', 'Un joueur, une équipe, une section ou une publication.')); return; }
    const ok = cle => mots.every(m => cle.includes(m));
    const groupes = [];
    const secs = SECTIONS_CHERCHABLES.filter(([, t]) => ok(sansAccents(t))).map(([id, t]) => resultat(lien(id), t, 'Section du babillard'));
    if(secs.length) groupes.push(['Sections', secs]);
    const eqs = [...EQUIPES.values()].filter(t => ok(sansAccents(t.name + ' ' + t.code + ' ' + t.slug)))
      .map(t => resultat(lien('equipe', { team: t.slug }), t.name, t.code, logo(t.code)));
    if(eqs.length) groupes.push(['Équipes', eqs]);
    liste.replaceChildren(...rendreGroupes(groupes), el('p', 'bb-ch-aide', 'Recherche des joueurs…'));
    const { joueurs, pubs } = await construireIndex();
    if($('chercheQ').value !== q) return;   // la recherche a changé entre-temps
    const js = joueurs.filter(j => ok(j.cle)).sort((a, b) => b.ov - a.ov).slice(0, 8)
      .map(j => resultat(j.code ? lien('equipe', { team: slugEq(j.code), joueur: j.nom }) : lien('agents', { q: prenomNom(j.nom) }),
        prenomNom(j.nom), [j.ov ? j.ov + ' OV' : '', j.po, j.code ? nomEq(j.code) : 'Agent libre'].filter(Boolean).join(' · '), j.code ? logo(j.code) : null));
    if(js.length) groupes.push(['Joueurs', js]);
    const ps = pubs.filter(p => ok(p.cle)).slice(0, 6).map(({ a }) => resultat(
      a.fil === 'transaction' ? lien('transactions') : a.fil === 'annonce' ? lien('annonces', { n: a.id || null }) : lien('journal', { fil: 'nouvelles', n: a.id || null }),
      a.titre, [a.fil === 'annonce' ? 'Annonce' : a.fil === 'transaction' ? 'Transaction' : 'Nouvelle', a.date ? fCourt.format(a.date) : ''].filter(Boolean).join(' · ')));
    if(ps.length) groupes.push(['Publications', ps]);
    liste.replaceChildren(...(groupes.length ? rendreGroupes(groupes) : [el('p', 'bb-ch-aide', 'Aucun résultat pour « ' + q + ' ».')]));
  }
  function rendreGroupes(groupes){
    return groupes.map(([titre, items]) => { const s = el('section', 'bb-ch-groupe'); s.append(el('h3', null, titre), ...items); return s; });
  }
  function ouvrirRecherche(){
    const d = $('cherche');
    if(d.open) return;
    d.showModal();
    $('chercheQ').select();
    chercher($('chercheQ').value);
    construireIndex();
  }
  let minuterieRecherche = 0;
  $('chercheQ').addEventListener('input', () => { clearTimeout(minuterieRecherche); minuterieRecherche = setTimeout(() => chercher($('chercheQ').value), 140); });
  $('chercheQ').addEventListener('keydown', e => {
    if(e.key === 'Enter'){ const a = $('chercheRes').querySelector('a'); if(a){ e.preventDefault(); a.click(); } }
    else if(e.key === 'ArrowDown'){ const a = $('chercheRes').querySelector('a'); if(a){ e.preventDefault(); a.focus(); } }
  });
  $('chercheRes').addEventListener('keydown', e => {
    if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const liens = [...$('chercheRes').querySelectorAll('a')], i = liens.indexOf(document.activeElement);
    e.preventDefault();
    if(e.key === 'ArrowUp' && i <= 0) $('chercheQ').focus();
    else (liens[i + (e.key === 'ArrowDown' ? 1 : -1)] || liens[i]).focus();
  });
  // Un résultat choisi : on ferme la fiche de recherche, le lien ouvre la feuille.
  $('chercheRes').addEventListener('click', e => { if(e.target.closest('a')) $('cherche').close(); });
  $('cherche').addEventListener('click', e => { if(e.target === $('cherche')) $('cherche').close(); });
  $('chercheFermer').addEventListener('click', () => $('cherche').close());
  $('loupe').addEventListener('click', ouvrirRecherche);
  document.addEventListener('keydown', e => {
    const champ = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || (document.activeElement || {}).isContentEditable;
    if((e.key === '/' && !champ) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))){ e.preventDefault(); ouvrirRecherche(); }
  });

  // Les 32 équipes : médaillons sur une plaque de bois (chacun ouvre la page de l'équipe).
  section('equipes', { titre: 'Les équipes de la ligue', construire(){
    const g = el('div', 'bb-equipes-mur');
    R.CONFERENCES.forEach(c => c.divisions.forEach(d => {
      const b = el('section', 'bb-equipes-div');
      b.append(el('h3', null, d.nom));
      const grille = el('div', 'bb-equipes-grille');
      d.equipes.forEach(code => {
        const a = el('a', 'bb-equipes-eq'); a.href = lien('equipe', { team: (EQUIPES.get(code) || {}).slug || '' });
        const m = el('span', 'bb-medaille'); m.append(logo(code));
        a.append(m, el('span', null, nomEq(code)));
        grille.append(a);
      });
      b.append(grille);
      g.append(b);
    }));
    return g;
  } });

  /* =========================================================================
     Objets ajoutés sur la photo : marché (post-its), enseigne « En direct », répertoire des DG,
     livret des règlements, note et fente à lettres sur la porte, médaillons des 32 équipes.
     Chaque objet ouvre sa feuille du babillard (aucun lien vers les anciennes pages).
     ========================================================================= */
  const URL_RESULTAT = 'https://dg.lnhq.ca/resultat.html';
  const OBJETS = [
    { id: 'tv', type: 'enseigne', boite: [1056, 203, 88, 34], href: lien('tv'), etiquette: 'LNHQ TV · les directs' },
    { id: 'annonces', type: 'avis', boite: [1052, 440, 96, 120], href: lien('annonces'), etiquette: 'Avis de la ligue · annonces officielles' },
    { id: 'reglements', type: 'livret', boite: [1063, 576, 76, 98], href: lien('reglements'), etiquette: 'Règlements de la ligue' },
    { id: 'inscription', type: 'note', boite: [1334, 286, 66, 78], href: lien('inscription'), etiquette: 'Inscription DG' },
    { id: 'resultat', type: 'fente', boite: [1314, 567, 108, 23], href: URL_RESULTAT, etiquette: 'Soumettre un résultat (DG)' },
  ];
  const slugEq = c => (EQUIPES.get(c) || {}).slug || '';
  const lienEquipe = c => lien('equipe', { team: slugEq(c) });

  function contenuObjet(o){
    const f = document.createDocumentFragment();
    if(o.type === 'postit') o.texte.forEach(t => f.append(el('span', null, t)));
    else if(o.type === 'enseigne') f.append(el('span', 'bb-enseigne-texte', 'EN DIRECT'), el('span', 'bb-enseigne-qui'));
    else if(o.type === 'avis') f.append(el('i', 'bb-avis-ruban g'), el('i', 'bb-avis-ruban d'), el('b', 'bb-avis-tete', 'AVIS'), el('small', 'bb-avis-sous', 'de la ligue'), el('span', 'bb-avis-titre'), el('small', 'bb-avis-date'));
    else if(o.type === 'livret') f.append(el('i', 'bb-livret-clou'), el('b', null, 'RÈGLEMENTS'), el('span', null, 'LNHQ'), el('small', null, saison()));
    else if(o.type === 'note') f.append(el('b', null, 'On recrute !'), el('span', null, 'DG recherchés'), el('span', 'fl', 'Inscription →'));
    else if(o.type === 'fente') f.append(el('i', 'bb-fente-trou'), el('small', null, 'FEUILLES DE MATCH'));
    return f;
  }
  OBJETS.forEach(o => {
    const a = el('a', `bb-objet bb-pos bb-o-${o.type}` + (o.couleur ? ' is-' + o.couleur : ''));
    a.href = o.href; a.dataset.objet = o.id;
    a.setAttribute('aria-label', o.etiquette);
    ['x', 'y', 'w', 'h'].forEach((k, i) => a.style.setProperty('--' + k, o.boite[i]));
    a.append(contenuObjet(o), el('span', 'bb-etiquette', o.etiquette));
    $('scene').append(a);
  });

  // Médaillons des équipes sur les 3 panneaux du lambris (11 + 11 + 10).
  const PANNEAUX = [[78, 706, 294, 88], [408, 706, 294, 88], [738, 706, 270, 88]];
  const codesTries = [...EQUIPES.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(t => t.code);
  [codesTries.slice(0, 11), codesTries.slice(11, 22), codesTries.slice(22)].forEach((codes, p) => {
    const box = el('div', 'bb-medailles bb-pos');
    ['x', 'y', 'w', 'h'].forEach((k, i) => box.style.setProperty('--' + k, PANNEAUX[p][i]));
    box.style.gridTemplateColumns = `repeat(${Math.ceil(codes.length / 2)}, 1fr)`;
    codes.forEach(c => {
      const a = el('a', 'bb-medaille'); a.href = lienEquipe(c); a.setAttribute('aria-label', nomEq(c));
      a.append(logo(c), el('span', 'bb-etiquette', nomEq(c)));
      box.append(a);
    });
    $('scene').append(box);
  });
  const plaqueEq = el('span', 'bb-plaque-equipes bb-pos', 'LES ÉQUIPES DE LA LIGUE');
  [['x', 455], ['y', 668], ['w', 196], ['h', 22]].forEach(([k, v]) => plaqueEq.style.setProperty('--' + k, v));
  $('scene').append(plaqueEq);

  // Téléphone : les mêmes objets, regroupés.
  (function objetsMobile(){
    const col = $('colonne');
    // Plus de porte sur téléphone : l'Espace DG et « Soumettre un résultat » sont dans la barre du bas (.bb-dock).
    // Le marché : 4 post-its.
    const marche = el('section', 'bb-m-groupe');
    const pis = el('div', 'bb-m-postits');
    OBJETS.filter(o => o.type === 'postit').forEach(o => {
      const a = el('a', `bb-m-postit is-${o.couleur}`); a.href = o.href; a.append(contenuObjet(o)); pis.append(a);
    });
    marche.append(el('span', 'bb-ruban', 'Le marché'), pis);
    // En haut, seulement quand c'est vrai : « En direct » (un match LNHQ diffusé) et « On recrute ! » (équipes disponibles).
    const alertes = el('div', 'bb-m-alertes');
    const live = el('a', 'bb-m-live'); live.href = lien('tv'); live.hidden = true;
    live.append(el('span', 'bb-m-live-point'), el('b', null, 'EN DIRECT'), el('span', 'bb-m-live-qui'), el('span', 'bb-m-live-fl', 'Regarder →'));
    const recrute = el('a', 'bb-m-recrute'); recrute.href = lien('inscription'); recrute.hidden = true;
    recrute.append(el('b', null, 'On recrute !'), el('span', 'bb-m-recrute-eqs'), el('span', 'bb-m-recrute-fl', 'Devenir DG →'));
    alertes.append(live, recrute);
    const titreM = col.querySelector('.bb-titre-mobile');
    if(titreM) titreM.after(alertes); else col.prepend(alertes);
    // Les avis de la ligue (annonces officielles), à part de la Gazette (nouvelles).
    const avis = el('section', 'bb-m-avis');
    const avisTete = el('a', 'bb-m-avis-tete'); avisTete.href = lien('annonces');
    avisTete.append(el('b', null, 'AVIS DE LA LIGUE'), el('span', null, 'Tous les avis →'));
    avis.append(el('i', 'bb-punaise haut'), avisTete, el('div', 'bb-m-avis-liste'));
    alertes.after(avis);
    // Les règlements : leur propre feuille (le répertoire des DG est retiré : les équipes y mènent déjà).
    const regl = el('a', 'bb-m-reglements'); regl.href = lien('reglements');
    const txt = el('span', 'bb-m-reg-txt');
    txt.append(el('b', null, 'Le livre officiel'), el('span', null, 'Saison ' + saison()), el('span', 'bb-m-reg-fl', 'Ouvrir →'));
    const regImg = el('img', 'bb-m-reg-img'); regImg.src = 'maquettes/reglements-livre.webp?v=3'; regImg.alt = ''; regImg.decoding = 'async';
    regl.append(el('i', 'bb-punaise haut'), regImg, txt);
    // Les équipes : médaillons sur bois.
    const eqs = el('section', 'bb-m-groupe bb-m-equipes');
    const bois = el('div', 'bb-m-bois');
    codesTries.forEach(c => { const a = el('a', 'bb-medaille'); a.href = lienEquipe(c); a.setAttribute('aria-label', nomEq(c)); a.append(logo(c)); bois.append(a); });
    eqs.append(el('span', 'bb-m-plaque-eq', 'Les équipes de la ligue'), bois);
    // Le marché a maintenant ses 4 fiches (zones) : plus de groupe de post-its.
    // Règlements : une demi-feuille à la place des transactions (retirées du téléphone), à côté des meneurs.
    const reglCarte = el('section', 'bb-m-regl-carte');
    reglCarte.append(el('span', 'bb-ruban', 'Règlements'), regl);
    const tx = col.querySelector('.bb-carte[data-zone="transactions"]');
    if(tx) tx.after(reglCarte); else col.append(reglCarte);
    col.append(eqs);
  })();

  // Enseigne « En direct » : allumée quand un DG est en direct avec #LNHQ (vérifié chaque minute).
  async function verifierDirect(){
    if(document.hidden) return;
    let live = [];
    try{ const r = await (await fetch('https://api.lnhq.ca/twitch', { cache: 'no-store' })).json(); live = (r.chaines || []).filter(c => c.live && c.lnhq).sort((a, b) => (b.spectateurs || 0) - (a.spectateurs || 0)); }catch(e){}
    document.querySelectorAll('.bb-m-live').forEach(a => {
      a.hidden = !live.length;
      a.href = live.length ? lien('tv', { chaine: live[0].chaine }) : lien('tv');
      a.querySelector('.bb-m-live-qui').textContent = live.length ? (live[0].nom || live[0].chaine) + (live.length > 1 ? ' +' + (live.length - 1) : '') : '';
    });
    document.querySelectorAll('[data-objet="tv"]').forEach(a => {
      a.classList.toggle('is-allume', live.length > 0);
      a.href = live.length ? lien('tv', { chaine: live[0].chaine }) : lien('tv');
      const qui = a.querySelector('.bb-enseigne-qui');
      if(qui) qui.textContent = live.length ? (live[0].nom || live[0].chaine) + (live.length > 1 ? ' +' + (live.length - 1) : '') : 'LNHQ TV';
      const et = a.querySelector('.bb-etiquette');
      if(et) et.textContent = live.length ? 'En direct : ' + live.map(c => c.nom || c.chaine).join(', ') : 'LNHQ TV · personne en direct';
    });
  }
  /* ---------- Panneau DEL au-dessus du babillard (à la place des fenêtres de la photo) ----------
     Fait défiler les équipes disponibles, puis les 12 derniers résultats, avec les logos. Un clic ouvre les résultats. */
  const URL_FONDS = { x: 0, y: 0, w: 1536, h: 152 };   // couvre la bande des fenêtres de la photo (le bureau est derrière ce mur)
  async function remplirRuban(){
    // Équipes sans DG (inscription ouverte), puis les 12 derniers résultats.
    const [liste, dispo] = await Promise.all([pListe, fetch('https://api.lnhq.ca/inscription/equipes', { cache: 'no-store' }).then(r => r.json()).catch(() => null)]);
    // Éléments du panneau : chacun est un lien (un match → sa fiche ; les équipes disponibles → l'inscription).
    const noms = new Map((window.LNHQ_TEAMS || []).map(t => [t.name, t.code]));
    const libres = dispo && dispo.ok && Array.isArray(dispo.equipes) ? dispo.equipes.filter(e => !e.approuves).map(e => e.code || noms.get(e.equipe) || e.equipe) : [];
    document.querySelectorAll('.bb-m-recrute').forEach(a => {
      a.hidden = !libres.length;
      const eqs = a.querySelector('.bb-m-recrute-eqs');
      eqs.replaceChildren(el('span', 'bb-m-recrute-nb', libres.length + (libres.length > 1 ? ' équipes disponibles' : ' équipe disponible')), ...libres.map(c => { const lg = logo(c); lg.title = nomEq(c); lg.alt = nomEq(c); return lg; }));
    });
    const matchs = liste.slice(0, 24);
    if(!libres.length && !matchs.length) return;
    const eqDel = (code, cls) => { const q = el('span', 'bb-ruban-eq' + (cls ? ' ' + cls : '')); const lg = logo(code); lg.alt = ''; q.append(lg, code); return q; };
    const piste = el('span', 'bb-ruban-piste');
    const remplirPiste = () => {
      if(libres.length){
        const a = el('a', 'bb-ruban-item is-dispo'); a.href = lien('inscription'); a.title = 'Équipes disponibles : devenir DG';
        a.append(el('b', null, 'DISPONIBLES'));
        libres.forEach(c => a.append(eqDel(c)));
        piste.append(a);
      }
      matchs.forEach(r => {
        const vGagne = Number(r.butsV) > Number(r.butsD);
        const a = el('a', 'bb-ruban-item is-match'); a.href = lien('match', { num: r.match });
        a.title = `Match nº ${r.match} : ${nomEq(r.visiteur)} ${r.butsV}, ${nomEq(r.domicile)} ${r.butsD}` + (r.fin ? ' (' + (R.FINS[r.fin] || r.fin) + ')' : '');
        const cote = (code, buts, gagne) => { const s = el('span', 'bb-ruban-cote' + (gagne ? ' is-gagnant' : '')); s.append(eqDel(code), el('span', 'bb-ruban-buts', String(buts))); return s; };
        a.append(cote(r.visiteur, r.butsV, vGagne), cote(r.domicile, r.butsD, !vGagne));
        if(r.fin) a.append(el('span', 'bb-ruban-fin', /tir/i.test(R.FINS[r.fin] || r.fin) ? 'TB' : 'PR'));
        piste.append(a);
      });
    };    remplirPiste(); remplirPiste();   // deux fois : la boucle du défilement est continue
    piste.style.setProperty('--duree', Math.max(60, matchs.length * 4.5 + libres.length * 1.5) + 's');
    document.querySelectorAll('.bb-ruban-del').forEach(r => {
      if(r.classList.contains('is-mur') || r.classList.contains('is-mobile')){
        const tous = el('a', 'bb-ruban-tous', 'RÉSULTATS'); tous.href = lien('resultats'); tous.title = 'Tous les résultats';
        const e = el('span', 'bb-ruban-ecran'); e.append(piste.cloneNode(true)); r.replaceChildren(tous, e);
      }
      else r.replaceChildren(piste.cloneNode(true));
    });
  }
  (function(){
    const b = el('div', 'bb-ruban-del is-mur bb-pos'); b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Panneau : équipes disponibles et derniers résultats (chaque match ouvre sa fiche)');
    Object.entries(URL_FONDS).forEach(([k, v]) => b.style.setProperty('--' + k, v));
    // Mur derrière le panneau : le lambris de la photo (voir babillard-vie.css).
    const mur = el('div', 'bb-mur-haut bb-pos'); mur.append(el('i'), el('i')); mur.setAttribute('aria-hidden', 'true');
    Object.entries(URL_FONDS).forEach(([k, v]) => mur.style.setProperty('--' + k, v));
    $('scene').append(mur, b);
    const m = el('div', 'bb-ruban-del is-mobile'); m.setAttribute('role', 'region'); m.setAttribute('aria-label', b.getAttribute('aria-label'));
    $('colonne').prepend(m);
    remplirRuban().catch(() => {});
  })();

  verifierDirect();
  setInterval(verifierDirect, 60000);
  document.addEventListener('visibilitychange', verifierDirect);

  /* ---------- La porte : on entre dans le bureau des DG ---------- */
  function entrer(e){
    if(e.button || e.ctrlKey || e.metaKey || e.shiftKey || reduit.matches) return;   // nouvel onglet : lien normal
    e.preventDefault();
    $('scene').classList.add('entree'); $('salle').classList.add('entree');
    setTimeout(() => { location.href = PORTE; }, 900);
  }
  $('porte').addEventListener('click', entrer);
  $('plaque').addEventListener('click', entrer);
  // Retour arrière (page gardée en mémoire) : on ressort du bureau.
  window.addEventListener('pageshow', e => { if(e.persisted){ $('scene').classList.remove('entree'); $('salle').classList.remove('entree'); } });
})();
