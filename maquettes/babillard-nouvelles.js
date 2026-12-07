/* =========================================================================
   Babillard LNHQ — module « nouvelles ».
   - journal : La Gazette LNHQ (papier journal), les 3 fils de l'ancien accueil
     (Annonces / Nouvelles / Transactions) en cahiers, comme nouvelles.js :
     tri épinglé puis date, badges de type et d'équipe, photo de couverture et
     galerie, Markdown nettoyé (marked + DOMPurify), « Lire la suite », lien
     profond n=<id>, cache localStorage, cartes joueur des transactions.
   - transactions : le mur des notes de service (copies carbone) avec les
     cartes joueur par équipe.
   Paramètres d'adresse : #journal?fil=annonces|nouvelles|transactions&n=<id>.
   ========================================================================= */
(function(){
  if(!window.BB) return;
  const { el } = BB;

  const PUBLIER = 'https://dg.lnhq.ca/publier.html';
  const HEADERS = ['Date', 'Équipe', 'Type', 'Titre', 'Texte', 'Photos', 'Visible', 'Épinglé'];
  const TYPES = {
    'Transaction': 'transaction', 'Résultat': 'resultat', 'Blessure': 'blessure', 'Général': 'general',
    'Chronique': 'chronique', 'Règlement': 'reglement', 'Calendrier': 'calendrier', 'Événement': 'evenement',
  };
  const FILS = {
    annonces: { onglet: 'ANNONCES', nom: 'annonce', titre: 'Annonces', cahier: 'A', vide: "Aucune annonce pour l'instant." },
    nouvelles: { onglet: 'NOUVELLES', nom: 'nouvelle', titre: 'Nouvelles', cahier: 'A', vide: "Aucune nouvelle pour l'instant." },
    rumeurs: { onglet: null, nom: 'rumeur', titre: 'Rumeurs', cahier: 'B', vide: 'Aucune rumeur pour l’instant : le marché des échanges est calme.' },
    transactions: { onglet: 'TRANSACTIONS', nom: 'transaction', titre: 'Transactions', cahier: 'C', vide: "Aucune transaction pour l'instant." },
  };
  const ORDRE_FILS = ['annonces', 'nouvelles', 'transactions'];
  // Au-delà de cette hauteur (px), le texte est replié derrière « Lire la suite ».
  const HAUTEUR_REPLI = 420;
  const BOUTON_SUITE = 46;      // bouton « Lire la suite » + sa marge
  const PHOTO_MAX = 480;        // hauteur de la couverture repliée (grand écran)
  const DRIVE_ID = /^[A-Za-z0-9_-]{20,}$/;
  // Couleurs de texte permises (même palette que l'éditeur de dg.lnhq.ca).
  const COULEURS = ['#e8590c', '#e03131', '#2f9e44', '#1c7ed6', '#e0a800', '#868e96'];
  const dateFmt = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
  const heureFmt = new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' });
  const equipesParNom = new Map((window.LNHQ_TEAMS || []).map(t => [t.name.toLowerCase(), t]));
  const idPropre = s => String(s || '').replace(/[^A-Za-z0-9_-]/g, '');

  /* =========================================================================
     Données : onglets ANNONCES / NOUVELLES / TRANSACTIONS (lecture seule)
     ========================================================================= */
  function dateGviz(v){
    const m = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/.exec(v || '');
    return m ? new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
  }
  function lireDetails(v){
    if(!v) return null;
    try{ const d = JSON.parse(v); return Array.isArray(d) ? d.filter(m => m && m.joueur && m.vers) : null; }catch(e){ return null; }
  }
  // null si l'onglet n'existe pas (l'API renvoie alors en silence le 1er onglet du classeur).
  function lireTable(table){
    const labels = (table.cols || []).map(c => (c.label || '').trim());
    if(!HEADERS.every((h, i) => labels[i] === h)) return null;
    return (table.rows || []).map(r => {
      const c = r.c || [];
      const val = i => (c[i] ? c[i].v : null);
      const str = i => (c[i] && c[i].v != null ? String(c[i].v).trim() : '');
      return {
        date: dateGviz(val(0)), equipe: str(1), type: str(2), titre: str(3), texte: str(4),
        photos: str(5).split(',').map(s => s.trim()).filter(id => DRIVE_ID.test(id)),
        visible: val(6) === true, epingle: val(7) === true,
        id: idPropre(str(9)), details: lireDetails(str(10)),
      };
    }).filter(n => n.visible && n.titre);
  }
  const trier = (a, b) => (b.epingle - a.epingle) || ((b.date || 0) - (a.date || 0));
  const publications = table => (lireTable(table) || []).sort(trier);

  // Copie gardée dans le navigateur (même clé et même format que l'ancien accueil).
  const cle = onglet => 'feedCache_' + onglet;
  function lireCache(onglet){ try{ const c = JSON.parse(localStorage.getItem(cle(onglet))); return c && c.table ? c : null; }catch(e){ return null; } }
  function ecrireCache(onglet, table){ try{ localStorage.setItem(cle(onglet), JSON.stringify({ table, ts: Date.now() })); }catch(e){} }

  /* Affiche un fil : d'abord la copie gardée, puis les données fraîches.
     rappel({ etat: 'chargement' | 'cache' | 'frais' | 'erreur' | 'erreur-fond', items, pareil }) */
  async function suivreFil(onglet, rappel){
    const cache = lireCache(onglet);
    if(cache) rappel({ etat: 'cache', items: publications(cache.table) });
    else rappel({ etat: 'chargement' });
    try{
      const table = await BB.gvizTable('sheet=' + encodeURIComponent(onglet));
      const pareil = !!cache && JSON.stringify(cache.table) === JSON.stringify(table);
      ecrireCache(onglet, table);
      rappel({ etat: 'frais', items: publications(table), pareil });
    }catch(e){
      console.error(e);
      rappel({ etat: cache ? 'erreur-fond' : 'erreur' });
    }
  }

  // Lien profond sans fil (ancienne ancre Discord #n-<id>) : on cherche le fil qui contient la publication.
  async function trouverFil(id){
    const contient = table => (lireTable(table) || []).some(n => n.id === id);
    for(const f of ORDRE_FILS){ const c = lireCache(FILS[f].onglet); if(c && contient(c.table)) return f; }
    const tables = await Promise.all(ORDRE_FILS.map(f => BB.gvizTable('sheet=' + FILS[f].onglet).then(t => { ecrireCache(FILS[f].onglet, t); return t; }).catch(() => null)));
    const i = tables.findIndex(t => t && contient(t));
    return i >= 0 ? ORDRE_FILS[i] : '';
  }

  /* =========================================================================
     Rendu d'une publication
     ========================================================================= */
  const photoUrl = (id, w) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
  // Photo cliquable : la grande version (w2400) s'ouvre dans un nouvel onglet.
  function photoLien(id, cls, largeur){
    const a = el('a', cls);
    a.href = photoUrl(id, 2400); a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', 'Voir la photo en grand (nouvel onglet)');
    const img = el('img');
    img.src = photoUrl(id, largeur); img.alt = ''; img.loading = 'lazy';
    img.onerror = () => a.remove();
    a.append(img);
    return a;
  }

  // Équipe de la ligue → lien vers sa feuille ; sinon logo de la ligue et le nom inscrit (ou « Ligue »).
  function badgeEquipe(nom){
    const t = equipesParNom.get(String(nom || '').toLowerCase()) || BB.EQUIPES.get(String(nom || '').toUpperCase());
    const b = el(t ? 'a' : 'span', 'bbn-equipe');
    if(t){ b.href = BB.lien('equipe', { team: t.slug }); b.title = 'Voir la page de l’équipe'; }
    const img = el('img');
    img.src = t ? 'Logos/' + t.code + '.png' : 'logo-lnhq.png'; img.alt = '';
    img.onerror = () => img.remove();
    b.append(img, el('span', null, t ? t.name : (nom || 'Ligue')));
    return b;
  }

  // Le texte vient de membres de la ligue : le HTML du Markdown est nettoyé par DOMPurify.
  // Sans les deux bibliothèques (CDN inaccessible), on affiche le texte brut.
  function rendreTexte(texte){
    const box = el('div', 'bbn-texte');
    if(window.marked && window.DOMPurify){
      box.innerHTML = DOMPurify.sanitize(marked.parse(texte || '', { breaks: true, gfm: true }));
      box.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
      // Seul style accepté : une couleur de la palette sur un <span>.
      box.querySelectorAll('[style]').forEach(n => {
        const couleur = /^\s*color:\s*(#[0-9a-f]{6})\s*;?\s*$/i.exec(n.getAttribute('style') || '');
        n.removeAttribute('style');
        if(n.tagName === 'SPAN' && couleur && COULEURS.includes(couleur[1].toLowerCase())) n.style.color = couleur[1];
      });
    }else{
      box.classList.add('is-brut');
      box.textContent = texte || '';
    }
    return box;
  }

  function etiquettes(n){
    const meta = el('div', 'bbn-meta');
    meta.append(badgeEquipe(n.equipe), el('span', 'bbn-type', n.type || 'Général'));
    if(n.epingle) meta.append(el('span', 'bbn-epingle', 'Épinglé'));
    if(n.date){
      const t = el('time', 'bbn-date', dateFmt.format(n.date));
      t.dateTime = n.date.toISOString();
      meta.append(t);
    }
    return meta;
  }
  const classeType = n => 'bbn-t-' + (TYPES[n.type] || 'general');

  function galerie(ids){
    const g = el('div', 'bbn-galerie');
    ids.forEach(id => g.append(photoLien(id, null, 400)));
    return g;
  }

  /* ---------- Transactions : cartes des joueurs (comme l'alignement de la page Équipe) ----------
     Colonne K « Détails » : [{ joueur: 'Nom, Prénom', de, vers, type, po, ov, salaire }].
     Les cartes s'affichent d'abord avec ces détails, puis sont complétées (photo, drapeau,
     tir, taille) avec PLAYERSDATABASE et IDS_LNH. */
  const COULEURS_EQUIPES = {
    ANA: ['#F47A38', '#0D0D0D'], BOS: ['#FFB81C', '#000000'], BUF: ['#FCB514', '#002654'], CGY: ['#C8102E', '#4B0009'],
    CAR: ['#CC0000', '#000000'], CHI: ['#CF0A2C', '#000000'], COL: ['#6F263D', '#041E42'], CBJ: ['#CE1126', '#002654'],
    DAL: ['#006847', '#111111'], DET: ['#CE1126', '#000000'], EDM: ['#FF4C00', '#041E42'], FLA: ['#C8102E', '#041E42'],
    LAK: ['#8C9396', '#000000'], MIN: ['#A6192E', '#154734'], MTL: ['#AF1E2D', '#192168'], NSH: ['#FFB81C', '#041E42'],
    NJD: ['#CE1126', '#000000'], NYI: ['#F47D30', '#00539B'], NYR: ['#CE1126', '#001E60'], OTT: ['#C52032', '#000000'],
    PHI: ['#F74902', '#000000'], PIT: ['#FCB514', '#000000'], SJS: ['#006D75', '#000000'], SEA: ['#99D9D9', '#001628'],
    STL: ['#FCB514', '#002F87'], TBL: ['#0057B8', '#000000'], TOR: ['#003E7E', '#000000'], UTA: ['#69B3E7', '#000000'],
    VAN: ['#00843D', '#041C2C'], VGK: ['#B4975A', '#101820'], WSH: ['#C8102E', '#041E42'], WPG: ['#004C97', '#041E42'],
  };
  const ETIQUETTES_PO = { C: 'C', LW: 'AG', RW: 'AD', LD: 'DG', RD: 'DD', D: 'D', G: 'G', L: 'AG', R: 'AD' };
  const infosJoueurs = new Map();   // « Nom, Prénom » → infos complètes (chargées une fois)
  let chargementIds = null;         // IDS_LNH (photos), lu une fois

  // Retire du texte les listes « ## X reçoit » (remplacées par les cartes).
  const sansListes = t => String(t || '').replace(/^#{1,3}\s+.+\sreçoit\s*\n(?:[ \t]*\n)*(?:[ \t]*[-*]\s.*(?:\n|$))*/gim, '').trim();
  const millions = n => (n / 1e6).toLocaleString('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' M$';
  const nomEquipe = code => BB.nomEq(code);

  function joueurDeDetails(m){
    const info = infosJoueurs.get(m.joueur);
    if(info) return info;
    const v = m.joueur.indexOf(',');
    const pos = String(m.po || '').toUpperCase().split(/[\/,\s]+/).filter(Boolean);
    return { id: m.joueur, prenom: v > 0 ? m.joueur.slice(v + 1).trim() : '', famille: v > 0 ? m.joueur.slice(0, v).trim() : m.joueur,
      nom: m.joueur, ov: Number(m.ov) || 0, poTexte: pos.map(p => ETIQUETTES_PO[p] || p).join('/'), espoir: m.type === 'espoir',
      sh: '', ht: '', wt: '', pays: '', idLnh: '' };
  }

  // Choix de repêchage : « 1re ronde 2027 (MTL) ».
  function carteChoix(m){
    const r = /^(\S+)\s+ronde\s+(\d{4})\s*\((\w+)\)/i.exec(m.joueur) || [];
    const c = el('div', 'al-carte bbn-choix a-photo');
    const haut = el('div', 'al-haut');
    haut.append(el('span', 'al-ov', r[1] || '?'), el('span', 'al-place', 'Choix'));
    const logo = el('img', 'al-photo bbn-choix-logo');
    logo.src = 'Logos/' + (r[3] || m.de) + '.png'; logo.alt = '';
    logo.onerror = () => logo.remove();
    const nom = el('div', 'al-nom');
    nom.append(el('span', 'al-prenom', 'Ronde · repêchage'), el('span', 'al-famille', r[2] || ''));
    const infos = el('div', 'al-infos');
    infos.append(el('span', null, r[3] ? 'Choix de ' + r[3] : m.joueur));
    c.append(haut, logo, nom, infos);
    c.title = m.joueur;
    return c;
  }

  function carteEchange(m, plusieurs){
    let c;
    if(m.type === 'choix') c = carteChoix(m);
    else if(window.LNHQ_ALIGNEMENT){
      const j = joueurDeDetails(m);
      c = LNHQ_ALIGNEMENT.carte(j, j.poTexte);
      const infos = c.querySelector('.al-infos') || c;
      infos.prepend(el('span', 'bbn-salaire' + (m.type === 'espoir' ? ' is-espoir' : ''), m.type === 'espoir' ? 'Hors masse' : m.salaire ? millions(m.salaire) : '—'));
    }else{
      c = el('div', 'al-carte', BB.prenomNom(m.joueur));
      c.dataset.joueur = m.joueur;
    }
    // 3 équipes : d'où vient l'élément.
    if(plusieurs){
      const de = el('span', 'bbn-de');
      const img = el('img'); img.src = 'Logos/' + m.de + '.png'; img.alt = '';
      de.append(el('span', null, 'de'), img);
      de.title = 'de ' + nomEquipe(m.de);
      c.append(de);
    }
    return c;
  }

  function equipesDe(details){
    const eqs = [];
    details.forEach(m => [m.de, m.vers].forEach(c => { if(c && !eqs.includes(c)) eqs.push(c); }));
    return eqs;
  }

  function rendreEchange(details){
    const equipes = equipesDe(details);
    const box = el('div', 'bbn-ech');
    box.dataset.details = JSON.stringify(details);
    equipes.forEach(code => {
      const recus = details.filter(m => m.vers === code);
      const bloc = el('section', 'bbn-ech-equipe');
      const [primaire, foncee] = COULEURS_EQUIPES[code] || ['#E8590C', '#1b1f24'];
      bloc.style.setProperty('--al-couleur', primaire);
      bloc.style.setProperty('--al-sombre', foncee);
      const h = el('h3', 'bbn-ech-titre');
      const logo = el('img'); logo.src = 'Logos/' + code + '.png'; logo.alt = '';
      logo.onerror = () => { logo.style.visibility = 'hidden'; };
      h.append(logo, el('span', null, nomEquipe(code) + ' reçoit'));
      const grille = el('div', 'al-cartes bbn-ech-cartes');
      recus.forEach(m => grille.append(carteEchange(m, equipes.length > 2)));
      if(!recus.length) grille.append(el('p', 'bbn-rien', 'Rien'));
      bloc.append(h, grille);
      box.append(bloc);
    });
    return box;
  }

  const lignesDe = table => (table.rows || []).map(r => (r.c || []).map(c => c ? String(c.f != null ? c.f : (c.v != null ? c.v : '')).trim() : ''));
  function idsLnh(){
    if(!chargementIds) chargementIds = BB.gvizTable('sheet=IDS_LNH').then(t => {
      const labels = t.cols.map(c => (c.label || '').trim());
      return labels[0] === 'Joueur' ? new Map(lignesDe(t).filter(l => /^\d{6,8}$/.test(l[1])).map(l => [l[0], l[1]])) : new Map();
    }).catch(e => { chargementIds = null; throw e; });
    return chargementIds;
  }

  // Photo, drapeau, tir et taille des joueurs échangés, puis cartes redessinées.
  async function completerCartes(racine){
    const boites = [...racine.querySelectorAll('.bbn-ech')];
    if(!boites.length || !window.LNHQ_ALIGNEMENT) return;
    const noms = new Set();
    boites.forEach(b => JSON.parse(b.dataset.details).forEach(m => {
      if(m.type !== 'choix' && !infosJoueurs.has(m.joueur) && !m.joueur.includes('"')) noms.add(m.joueur);
    }));
    if(!noms.size) return;   // déjà complètes (dessinées avec les infos connues)
    try{
      const liste = [...noms], paquets = [];
      for(let i = 0; i < liste.length; i += 25) paquets.push(liste.slice(i, i + 25));
      const [numeros, ...tables] = await Promise.all([idsLnh().catch(() => new Map()),
        ...paquets.map(p => BB.gvizTable('sheet=PLAYERSDATABASE&tq=' + encodeURIComponent('select A, B, C, H, J, K, L, AB, G where ' + p.map(n => `B = "${n}"`).join(' or '))))]);
      tables.forEach(t => lignesDe(t).forEach(l => {
        if(!l[1] || infosJoueurs.has(l[1])) return;
        const v = l[1].indexOf(',');
        const pos = LNHQ_ALIGNEMENT.positions(l[3]);
        infosJoueurs.set(l[1], {
          id: l[1], prenom: v > 0 ? l[1].slice(v + 1).trim() : '', famille: v > 0 ? l[1].slice(0, v).trim() : l[1],
          nom: l[0] || l[1], ov: Number(l[2]) || 0, poTexte: pos.map(p => ETIQUETTES_PO[p] || p).join('/'),
          sh: (l[4] || '').toUpperCase(), ht: l[5] || '', wt: l[6] || '', espoir: /^(true|vrai|x|oui)$/i.test(l[7] || ''),
          pays: (l[8] || '').toUpperCase(), idLnh: numeros.get(l[1]) || '',
        });
      }));
    }catch(e){ console.error(e); return; }   // cartes simples, sans photo
    boites.forEach(b => { if(b.parentNode) b.replaceWith(rendreEchange(JSON.parse(b.dataset.details))); });
  }

  /* =========================================================================
     La Gazette LNHQ (section « journal »)
     ========================================================================= */
  let J = null;   // état de la Gazette ouverte
  let jetonJ = 0;

  function nettoyerJournal(){
    if(!J) return;
    window.removeEventListener('resize', J.surResize);
    clearTimeout(J.attente);
    J = null;
  }

  // Hauteur du texte replié. Grand format avec le Polaroid épinglé à gauche : le texte s'arrête
  // pour que « Lire la suite » tombe au bas de la photo (hauteur identique avant ouverture et après « Réduire »).
  function hauteurRepli(art, texte){
    const couv = art.querySelector(':scope > .bbn-couverture');
    if(!couv) return HAUTEUR_REPLI;
    const c = couv.getBoundingClientRect(), t = texte.getBoundingClientRect();
    const aCote = getComputedStyle(couv).float === 'left' || c.right <= t.left + 1;
    if(!aCote) return HAUTEUR_REPLI;   // photo au-dessus (téléphone ou écran sombre)
    const basPhoto = c.top + Math.min(c.height, PHOTO_MAX);
    return Math.max(120, Math.round(basPhoto - BOUTON_SUITE - t.top));
  }

  // Replie les textes trop longs ; l'article visé par le lien (n=) est ouvert.
  // Refait quand une image finit de charger, sans changer le choix du lecteur.
  function replier(art){
    if(!J) return;
    const texte = art.querySelector('.bbn-texte'), suite = art.querySelector('.bbn-suite');
    if(!texte || !suite) return;
    const id = art.dataset.id || '';
    const deplie = J.choix.has(id) ? J.choix.get(id) : (!!id && id === J.cible);
    const max = hauteurRepli(art, texte);
    const long = texte.scrollHeight > max + 60;
    const replie = long && !deplie;
    texte.dataset.repli = long ? max + 'px' : '';
    texte.style.maxHeight = replie ? texte.dataset.repli : '';
    texte.classList.toggle('is-replie', replie);
    art.classList.toggle('is-deplie', long && !replie);
    suite.hidden = !long;
    suite.textContent = replie ? 'Lire la suite' : 'Réduire';
    suite.setAttribute('aria-expanded', String(!replie));
  }

  function preparerReplis(){
    if(!J || !J.els.liste.isConnected) return;
    J.els.liste.querySelectorAll('.bbn-art').forEach(art => {
      replier(art);
      if(art.dataset.prep) return;
      art.dataset.prep = '1';
      // Une photo introuvable est retirée (photoLien) : on recalcule aussi dans ce cas.
      art.querySelectorAll('.bbn-texte img, :scope > .bbn-couverture img').forEach(img => {
        img.addEventListener('load', () => replier(art));
        img.addEventListener('error', () => replier(art));
      });
    });
  }

  // Le contenu arrive après l'ouverture : on fait défiler vers la publication visée (une fois).
  function viser(){
    if(!J || J.vise || !J.cible) return;
    const art = J.els.liste.querySelector(`.bbn-art[data-id="${J.cible}"]`);
    if(art && art.isConnected){ art.scrollIntoView({ block: 'start' }); J.vise = true; }
  }

  function carteArticle(n, une){
    const art = el('article', 'bbn-art ' + classeType(n) + (n.epingle ? ' is-epingle' : '') + (une ? ' is-une' : ''));
    if(n.id){ art.id = 'n-' + n.id; art.dataset.id = n.id; }
    if(n.epingle) art.append(el('i', 'bb-punaise bbn-art-punaise'));
    if(n.photos.length) art.append(photoLien(n.photos[0], 'bbn-couverture', 1400));
    const corps = el('div', 'bbn-corps');
    // Transaction : les listes « X reçoit » du texte deviennent des cartes.
    const echange = n.details && n.details.length ? rendreEchange(n.details) : null;
    const texte = rendreTexte(echange ? sansListes(n.texte) : n.texte);
    const suite = el('button', 'bbn-suite', 'Lire la suite');
    suite.type = 'button'; suite.hidden = true;
    suite.addEventListener('click', () => {
      if(!J) return;
      const ouvrir = texte.classList.contains('is-replie');
      J.choix.set(art.dataset.id || '', ouvrir);
      replier(art);
      if(!ouvrir) art.scrollIntoView({ block: 'nearest' });
    });
    const titre = el('h2', 'bbn-titre', n.titre);
    corps.append(etiquettes(n), titre, texte, suite);
    if(echange) corps.append(echange);
    if(n.photos.length > 1) corps.append(galerie(n.photos.slice(1)));
    art.append(corps);
    return art;
  }

  function afficherListe(items){
    const E = J.els, f = FILS[J.fil];
    E.liste.replaceChildren(...items.map((n, i) => carteArticle(n, i === 0)));
    E.liste.hidden = !items.length;
    E.vide.hidden = !!items.length;
    E.charge.hidden = true; E.erreur.hidden = true;
    E.compte.textContent = items.length + ' ' + f.nom + (items.length > 1 ? 's' : '');
    preparerReplis();
    viser();
    completerCartes(E.liste);
  }

  function afficherRumeurs(d){
    const E = J.els, M = window.LNHQ_MARCHE;
    const rum = (d && d.rumeurs) || [], mar = (d && d.mariages) || [], marche = (d && d.marche) || new Map(), parId = (d && d.parId) || new Map();
    const box = el('div', 'bbn-rum');
    const lienLogo = c => {
      const a = el('a', 'bbn-rum-logo'); a.href = BB.lien('equipe', { team: BB.slugEq(c) }); a.title = BB.nomEq(c); a.setAttribute('aria-label', BB.nomEq(c));
      a.append(BB.logo(c)); return a;
    };
    if(rum[0]){
      const une = el('section', 'bbn-rum-une'), fig = el('figure', 'bbn-rum-photo'), txt = el('div', 'bbn-rum-corps');
      const img = el('img', 'is-logo'); img.src = 'Logos/' + rum[0].equipes[0] + '.png'; img.alt = '';
      fig.append(img);
      if(rum[0].joueur && !rum[0].joueur.choix){
        idsLnh().then(ids => {
          const id = ids.get(rum[0].joueur.id);
          if(!id || !img.isConnected) return;
          const p = el('img'); p.src = `https://assets.nhle.com/mugs/nhl/latest/${id}.png`; p.alt = '';
          p.onload = () => fig.replaceChildren(p);
        }).catch(() => {});
      }
      const logos = el('div', 'bbn-rum-logos'); rum[0].equipes.forEach(c => logos.append(lienLogo(c)));
      txt.append(el('span', 'bbn-rum-kicker', 'Rumeur du jour'), el('h2', null, rum[0].titre), el('p', 'bbn-rum-chapeau', rum[0].texte), logos);
      une.append(fig, txt);
      box.append(une);
    }
    if(rum.length > 1){
      const col = el('section', 'bbn-rum-coulisses');
      col.append(el('h3', 'bbn-rum-sec', 'Dans les coulisses'));
      const g = el('div', 'bbn-rum-cols');
      rum.slice(1, 9).forEach(r => { const a = el('article', 'bbn-rum-breve'); a.append(el('h4', null, r.titre), el('p', null, r.texte)); g.append(a); });
      col.append(g);
      box.append(col);
    }
    if(mar.length && M){
      const s = el('section', 'bbn-rum-mariages');
      s.append(el('h3', 'bbn-rum-sec', 'Mariages possibles'));
      mar.slice(0, 6).forEach(x => {
        const l = el('div', 'bbn-rum-mariage');
        l.append(lienLogo(x.vendeur), el('span', 'bbn-rum-fl', '→'), lienLogo(x.acheteur));
        const t = el('span');
        t.append(el('b', null, x.joueur.choix ? x.joueur.nom : x.joueur.nom + ' (' + M.poCourt(x.joueur.po) + ', ' + x.joueur.ov + ')'),
          document.createTextNode(` · ${BB.nomEq(x.acheteur)} cherche : ${M.decrire(x.recherche, true)}`));
        l.append(t); s.append(l);
      });
      box.append(s);
    }
    if(marche.size && M){
      const sec = el('section', 'bbn-rum-marche');
      sec.append(el('h3', 'bbn-rum-sec', 'Le marché des échanges'));
      const grille = el('div', 'bbn-rum-equipes');
      [...marche.values()].sort((a, b) => BB.nomEq(a.code).localeCompare(BB.nomEq(b.code), 'fr')).forEach(e => {
        const c = el('div', 'bbn-rum-eq');
        const h = el('h4');
        const eqLien = el('a', 'bbn-rum-eq-lien'); eqLien.href = BB.lien('equipe', { team: BB.slugEq(e.code) });
        eqLien.append(BB.logo(e.code), el('span', null, BB.nomEq(e.code)));
        h.append(eqLien);
        if(e.posture) h.append(el('em', 'bbn-rum-posture is-' + e.posture, M.libelle('posture', e.posture)));
        c.append(h);
        if(e.note) c.append(el('p', 'bbn-rum-note', '« ' + e.note + ' »'));
        if(e.disponibles.length){
          const ul = el('ul');
          e.disponibles.forEach(x => {
            const j = parId.get(x.j);
            if(!j || j.equipe !== e.code) return;
            const li = el('li');
            li.append(el('b', null, j.nom), el('small', null, j.choix ? 'Choix de repêchage' : [M.poCourt(j.po), j.ov + ' OV', j.age + ' ans', M.millions(j.salaire), j.ans ? j.ans + ' an' + (j.ans > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')));
            if(x.n) li.append(el('i', null, x.n));
            ul.append(li);
          });
          if(ul.children.length) c.append(el('span', 'bbn-rum-etq', 'Disponibles'), ul);
        }
        if(e.recherches.length){
          const ul = el('ul');
          e.recherches.forEach(r => { const li = el('li'); li.append(el('b', null, M.decrire(r))); if(r.n) li.append(el('i', null, r.n)); ul.append(li); });
          c.append(el('span', 'bbn-rum-etq', 'Recherche'), ul);
        }
        grille.append(c);
      });
      sec.append(grille);
      box.append(sec);
    }
    const aContenu = rum.length > 0 || marche.size > 0;
    E.liste.replaceChildren(box);
    E.liste.hidden = !aContenu;
    E.vide.hidden = aContenu;
    E.charge.hidden = true; E.erreur.hidden = true;
    E.compte.textContent = rum.length ? rum.length + ' rumeur' + (rum.length > 1 ? 's' : '') : '';
    E.maj.textContent = 'Mis à jour à ' + heureFmt.format(new Date());
  }

  function ouvrirFil(){
    const etat = J, E = etat.els, f = FILS[etat.fil], moi = ++etat.charge;
    E.onglets.forEach(b => {
      const actif = b.dataset.fil === etat.fil;
      b.setAttribute('aria-selected', String(actif));
      b.tabIndex = actif ? 0 : -1;
    });
    E.zone.setAttribute('aria-labelledby', 'bbn-onglet-' + etat.fil);
    E.vide.textContent = f.vide;
    if(etat.fil === 'rumeurs'){
      E.charge.hidden = false; E.erreur.hidden = true; E.liste.hidden = true; E.vide.hidden = true;
      E.compte.textContent = ''; E.maj.textContent = '';
      Promise.resolve(BB.donnees && BB.donnees.rumeurs).then(d => {
        if(J !== etat || etat.charge !== moi) return;
        afficherRumeurs(d);
      }).catch(() => {
        if(J !== etat || etat.charge !== moi) return;
        E.charge.hidden = true; E.erreur.hidden = false; E.liste.hidden = true; E.vide.hidden = true;
      });
      return;
    }
    suivreFil(f.onglet, r => {
      if(J !== etat || etat.charge !== moi) return;   // fil quitté entre-temps
      if(r.etat === 'chargement'){
        E.charge.hidden = false; E.erreur.hidden = true; E.liste.hidden = true; E.vide.hidden = true;
        E.compte.textContent = ''; E.maj.textContent = '';
      }else if(r.etat === 'cache'){
        afficherListe(r.items);
        E.maj.textContent = 'Dernières données enregistrées — actualisation en cours…';
      }else if(r.etat === 'frais'){
        if(!r.pareil) afficherListe(r.items);
        E.maj.textContent = 'Mis à jour à ' + heureFmt.format(new Date());
      }else if(r.etat === 'erreur'){
        E.charge.hidden = true; E.erreur.hidden = false; E.liste.hidden = true; E.vide.hidden = true;
        E.maj.textContent = '';
      }else E.maj.textContent = 'Dernières données enregistrées';
    });
  }

  function choisirFil(fil, focus){
    if(!J || !FILS[fil]) return;
    if(focus) J.els.onglets.find(b => b.dataset.fil === fil).focus();
    if(fil === J.fil) return;
    J.fil = fil; J.cible = ''; J.vise = true; J.choix.clear();
    BB.majParams({ fil });
    ouvrirFil();
  }

  // Les annonces sont à part et les transactions ont déjà leur propre section : la Gazette rassemble Nouvelles et Rumeurs.
  const FILS_GAZETTE = ['nouvelles', 'rumeurs'];
  function construireGazette(){
    const solo = J.fil === 'annonces';
    const FILS_VUS = solo ? [] : FILS_GAZETTE;
    const g = BB.grand('jz bbn-gazette' + (solo ? ' bbn-avis' : ''));
    const ed = el('div', 'jz-edition bbn-edition');
    const compte = el('span', 'bbn-compte'), maj = el('span', 'bbn-maj');
    maj.setAttribute('aria-live', 'polite');
    ed.append(el('span', null, BB.cap(BB.fEdition.format(new Date()))), compte, maj, el('span', null, 'Saison ' + BB.saison()));
    g.append(el('div', 'jz-tete', solo ? 'Avis de la ligue' : 'La Gazette LNHQ'), ed);

    // Bandeau : les cahiers (onglets) et « Publier » (espace DG).
    const bandeau = el('div', 'bbn-bandeau');
    const tabs = el('div', 'bbn-onglets');
    tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Fil affiché');
    const onglets = FILS_VUS.map(f => {
      const b = el('button', 'bbn-onglet');
      b.type = 'button'; b.id = 'bbn-onglet-' + f; b.dataset.fil = f;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'bbn-fil');
      b.append(el('small', null, 'Cahier ' + 'AB'[FILS_VUS.indexOf(f)]), el('span', null, FILS[f].titre));
      b.addEventListener('click', () => choisirFil(f));
      b.addEventListener('keydown', e => {
        const i = FILS_VUS.indexOf(f);
        const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: FILS_VUS.length - 1 }[e.key];
        if(k == null) return;
        e.preventDefault();
        choisirFil(FILS_VUS[(k + FILS_VUS.length) % FILS_VUS.length], true);
      });
      tabs.append(b);
      return b;
    });
    const pub = el('a', 'bbn-publier');
    pub.href = PUBLIER; pub.target = '_blank'; pub.rel = 'noopener';
    pub.title = 'Publier une annonce, une nouvelle ou une transaction (espace DG, nouvel onglet)';
    pub.append(el('span', 'bbn-plus', '+'), el('span', null, 'Publier'));
    tabs.hidden = solo;
    bandeau.append(tabs, pub);

    // Zone du fil : sous presse, erreur, publications, vide.
    const zone = el('div', 'bbn-zone');
    zone.id = 'bbn-fil'; zone.setAttribute('role', 'tabpanel');
    const charge = el('div', 'bbn-presse');
    charge.setAttribute('role', 'status');
    charge.append(el('p', 'bbn-presse-texte', 'Sous presse…'));
    for(let i = 0; i < 2; i++){
      const b = el('div', 'bbn-presse-bloc');
      b.append(el('i', 'h'), el('i'), el('i'), el('i', 'c'));
      charge.append(b);
    }
    const erreur = el('div', 'bbn-erreur');
    erreur.setAttribute('role', 'alert'); erreur.hidden = true;
    const reessayer = el('button', 'bbn-reessayer', 'Réessayer');
    reessayer.type = 'button';
    reessayer.addEventListener('click', () => { if(J) ouvrirFil(); });
    erreur.append(el('p', null, 'Impossible de charger les publications.'), reessayer);
    const liste = el('div', 'bbn-fil');
    liste.hidden = true;
    const vide = el('p', 'bbn-vide');
    vide.hidden = true;
    zone.append(charge, erreur, liste, vide);
    g.append(bandeau, zone);
    g.append(BB.postits([['Mur des transactions →', BB.lien('transactions')], ['Calendrier →', BB.lien('calendrier')], ['Classement →', BB.lien('classement')]]));

    J.els = { onglets, zone, charge, erreur, liste, vide, compte, maj };
    // La hauteur de la photo change avec la largeur de la fenêtre.
    J.surResize = () => { clearTimeout(J.attente); J.attente = setTimeout(() => { if(J) J.els.liste.querySelectorAll('.bbn-art').forEach(replier); }, 150); };
    window.addEventListener('resize', J.surResize);
    ouvrirFil();
    return g;
  }

  // journal : la Gazette (nouvelles, transactions). annonces : les avis officiels, à part.
  // Un ancien lien journal?fil=annonces (ou #n-<id> d'une annonce) montre aussi les avis seuls.
  const sectionFil = (titre, filImpose) => ({
    titre,
    async construire(params){
      nettoyerJournal();
      const jeton = ++jetonJ;
      const n = idPropre(params.get('n'));
      let fil = filImpose || String(params.get('fil') || '').toLowerCase();
      if(!FILS[fil]) fil = '';
      let deduit = false;
      if(!fil && n){ fil = await trouverFil(n); deduit = !!fil; }
      if(jeton !== jetonJ) return el('div');
      J = { fil: fil || 'nouvelles', cible: n, vise: !n, deduit: deduit && !filImpose, choix: new Map(), charge: 0 };
      return construireGazette();
    },
    apres(){
      if(!J) return;
      if(J.deduit) BB.majParams({ fil: J.fil, n: J.cible });
      preparerReplis();
      viser();
    },
    quitter(){ jetonJ++; nettoyerJournal(); },
  });
  BB.section('journal', sectionFil(p => String(p.get('fil') || '').toLowerCase() === 'annonces' ? 'Avis de la ligue' : 'La Gazette LNHQ'));
  BB.section('annonces', sectionFil('Avis de la ligue', 'annonces'));

  /* =========================================================================
     Le mur des transactions (notes de service épinglées, copies carbone)
     ========================================================================= */
  const PAR_PAGE = 12;
  const ROTATIONS = [-.8, .6, -.3, 1, -.6, .4];
  const COPIES = ['Original', 'Copie · DG', 'Copie · archives'];
  let T = null;

  function memo(n, i){
    const m = el('article', 'bbn-memo is-c' + (i % 3) + (n.epingle ? ' is-epingle' : ''));
    m.style.setProperty('--bbn-rot', ROTATIONS[i % ROTATIONS.length] + 'deg');
    if(n.id) m.dataset.id = n.id;
    m.append(el('i', 'bb-punaise bbn-memo-punaise'));
    const tete = el('header', 'bbn-memo-tete');
    tete.append(el('span', 'bbn-memo-entete', 'NOTE DE SERVICE'), el('span', 'bbn-memo-copie', COPIES[i % 3]));
    m.append(tete);

    const champs = el('dl', 'bbn-memo-champs');
    const champ = (lab, val) => { champs.append(el('dt', null, lab)); const d = el('dd'); d.append(val); champs.append(d); };
    if(n.date){ const t = el('time', null, dateFmt.format(n.date)); t.dateTime = n.date.toISOString(); champ('Date :', t); }
    const de = el('span', 'bbn-memo-de'); de.append(badgeEquipe(n.equipe), el('span', 'bbn-type ' + classeType(n), n.type || 'Général'));
    if(n.epingle) de.append(el('span', 'bbn-epingle', 'Épinglé'));
    champ('De :', de);
    champ('Objet :', el('h3', 'bbn-memo-objet', n.titre));
    m.append(champs);

    const details = n.details && n.details.length ? n.details : null;
    if(details){
      const eqs = equipesDe(details), e = el('div', 'bbn-memo-equipes');
      eqs.forEach((c, k) => {
        if(k) e.append(el('span', 'bbn-fl', '⇄'));
        const a = el('a', 'bbn-memo-logo'); a.href = BB.lien('equipe', { team: BB.slugEq(c) }); a.title = BB.nomEq(c); a.setAttribute('aria-label', BB.nomEq(c));
        a.append(BB.logo(c)); e.append(a);
      });
      m.append(e);
    }
    const texte = details ? sansListes(n.texte) : n.texte;
    if(texte) m.append(rendreTexte(texte));
    if(details) m.append(rendreEchange(details));
    if(n.photos.length) m.append(galerie(n.photos));

    const pied = el('footer', 'bbn-memo-pied');
    const lire = el('a', 'bbn-memo-lien', 'Lire dans la Gazette →');
    lire.href = BB.lien('journal', n.id ? { fil: 'transactions', n: n.id } : { fil: 'transactions' });
    pied.append(lire, el('span', 'bbn-tampon', 'APPROUVÉ'));
    m.append(pied);
    return m;
  }

  function afficherMemos(){
    const E = T.els;
    const vus = T.items.slice(0, T.montre);
    E.mur.replaceChildren(...vus.map(memo));
    E.mur.hidden = !T.items.length;
    E.vide.hidden = !!T.items.length;
    E.charge.hidden = true; E.erreur.hidden = true;
    const reste = T.items.length - vus.length;
    E.plus.hidden = reste <= 0;
    E.plus.textContent = `Plus de notes de service (${reste} autre${reste > 1 ? 's' : ''})`;
    E.compte.textContent = T.items.length + ' transaction' + (T.items.length > 1 ? 's' : '');
    completerCartes(E.mur);
  }

  function chargerMur(){
    const etat = T, E = etat.els, moi = ++etat.charge;
    suivreFil(FILS.transactions.onglet, r => {
      if(T !== etat || etat.charge !== moi) return;
      if(r.etat === 'chargement'){ E.charge.hidden = false; E.erreur.hidden = true; E.mur.hidden = true; E.vide.hidden = true; E.plus.hidden = true; E.maj.textContent = ''; }
      else if(r.etat === 'cache'){ etat.items = r.items; afficherMemos(); E.maj.textContent = 'Dernières données enregistrées — actualisation en cours…'; }
      else if(r.etat === 'frais'){ if(!r.pareil){ etat.items = r.items; afficherMemos(); } E.maj.textContent = 'Mis à jour à ' + heureFmt.format(new Date()); }
      else if(r.etat === 'erreur'){ E.charge.hidden = true; E.erreur.hidden = false; E.mur.hidden = true; E.vide.hidden = true; E.plus.hidden = true; E.maj.textContent = ''; }
      else E.maj.textContent = 'Dernières données enregistrées';
    });
  }

  BB.section('transactions', {
    titre: 'Transactions',
    construire(){
      T = { items: [], montre: PAR_PAGE, charge: 0 };
      const box = el('div', 'bbn-tx');
      const tete = el('div', 'bbn-tx-tete');
      const compte = el('span', 'bbn-compte'), maj = el('span', 'bbn-maj');
      maj.setAttribute('aria-live', 'polite');
      tete.append(el('i', 'bb-punaise tl'), el('i', 'bb-punaise tr'), el('h2', null, 'Transactions de la ligue'));
      const ligne = el('p', 'bbn-tx-ligne');
      ligne.append(el('span', null, 'Saison ' + BB.saison()), compte, maj);
      tete.append(ligne);

      const charge = el('p', 'bbn-tx-charge', 'On épingle les notes de service…');
      charge.setAttribute('role', 'status');
      const erreur = el('div', 'bbn-erreur bbn-tx-erreur');
      erreur.setAttribute('role', 'alert'); erreur.hidden = true;
      const reessayer = el('button', 'bbn-reessayer', 'Réessayer');
      reessayer.type = 'button';
      reessayer.addEventListener('click', () => { if(T) chargerMur(); });
      erreur.append(el('p', null, 'Impossible de charger les transactions.'), reessayer);
      const mur = el('div', 'bbn-memos'); mur.hidden = true;
      const vide = el('p', 'bbn-tx-vide', FILS.transactions.vide); vide.hidden = true;
      const plus = el('button', 'bbn-tx-plus'); plus.type = 'button'; plus.hidden = true;
      plus.addEventListener('click', () => {
        if(!T) return;
        const premier = T.montre;
        T.montre += PAR_PAGE;
        afficherMemos();
        const suivant = mur.children[premier];
        if(suivant){ const l = suivant.querySelector('a, button'); if(l) l.focus({ preventScroll: true }); suivant.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
      });
      box.append(tete, charge, erreur, mur, vide, plus,
        BB.postits([['Toutes les transactions dans la Gazette →', BB.lien('journal', { fil: 'transactions' })], ['Masse salariale →', BB.lien('masse')], ['Agents libres →', BB.lien('agents')]]));
      T.els = { compte, maj, charge, erreur, mur, vide, plus };
      chargerMur();
      return box;
    },
    quitter(){ T = null; },
  });

  // Pour d'autres modules (aperçus) : lecture d'un fil complet et cartes d'une transaction.
  window.BBN = Object.freeze({
    FILS,
    // fil : 'annonces' | 'nouvelles' | 'transactions' → promesse de [{ date, equipe, type, titre, texte, photos, epingle, id, details }].
    lire: fil => BB.gvizTable('sheet=' + FILS[fil].onglet).then(t => { ecrireCache(FILS[fil].onglet, t); return publications(t); }),
    rendreEchange, completerCartes,
  });
})();
