/* LNHQ — soumission du résultat d'un match (publier.lnhq.ca, derrière Cloudflare Access).
   La photo est lue par Gemini (via le Worker) pour préremplir le formulaire ; le DG
   vérifie, puis le script enregistre la photo, la ligne RESULTATS et le score. */
(function(){
  const $ = id => document.getElementById(id);
  const G = window.LNHQ_GARDIENS;
  const R = window.LNHQ_RESULTATS;
  const CODES = {
    'Anaheim': 'ANA', 'Boston': 'BOS', 'Buffalo': 'BUF', 'Calgary': 'CGY', 'Caroline': 'CAR', 'Chicago': 'CHI',
    'Colorado': 'COL', 'Columbus': 'CBJ', 'Dallas': 'DAL', 'Detroit': 'DET', 'Edmonton': 'EDM', 'Floride': 'FLA',
    'Los Angeles': 'LAK', 'Minnesota': 'MIN', 'Montréal': 'MTL', 'Nashville': 'NSH', 'New Jersey': 'NJD',
    'NY Islanders': 'NYI', 'NY Rangers': 'NYR', 'Ottawa': 'OTT', 'Philadelphie': 'PHI', 'Pittsburgh': 'PIT',
    'San Jose': 'SJS', 'Seattle': 'SEA', 'St. Louis': 'STL', 'Tampa Bay': 'TBL', 'Toronto': 'TOR', 'Utah': 'UTA',
    'Vancouver': 'VAN', 'Vegas': 'VGK', 'Washington': 'WSH', 'Winnipeg': 'WPG',
  };
  const ERREURS = {
    acces: 'Accès refusé : ta session de connexion n’est plus valide. Recharge la page.',
    session: 'Ta session a peut-être expiré. Recharge la page pour te reconnecter.',
    inconnu: "Ton compte n'est pas dans la liste d'accès de la ligue.",
    equipe: "Ton courriel n'est lié à aucune équipe.",
    match: "Ce match n'est pas un match de ton équipe.",
    pas_joue: "Ce match est prévu après la semaine en cours : il ne peut pas encore être soumis.",
    score: 'Le score est invalide (pas de match nul).',
    fin: 'Une prolongation ou des tirs de barrage se terminent par un seul but d’écart.',
    photo: 'La photo n’est pas valide (JPEG, PNG ou WebP, 5 Mo maximum).',
    deja_soumis: 'Le résultat de ce match a déjà été soumis. Pour une correction, contacte un admin.',
    taille: 'La photo est trop lourde.',
  };
  const LECTURE = {
    lecture_indisponible: "La lecture automatique n'est pas encore activée : remplis les valeurs à la main.",
    quota: 'La lecture automatique a atteint sa limite pour aujourd’hui : remplis les valeurs à la main.',
  };
  const jourCourt = new Intl.DateTimeFormat('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' });
  const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const logo = c => 'https://lnhq.ca/Logos/' + c + '.png';

  let moi = null;          // { equipe, code, admin }
  let matchs = [];
  let resultats = {};
  let photo = null;        // { mime, data } (JPEG réduit)
  let envoi = false;

  function el(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text != null) e.textContent = text;
    return e;
  }
  function afficher(texte, erreur){
    const m = $('message');
    m.className = 'res-message ' + (erreur ? 'is-erreur' : 'is-ok');
    m.textContent = texte;
    m.hidden = false;
    m.scrollIntoView({ block: 'nearest' });
  }
  async function api(chemin, corps){
    try{
      const rep = await fetch(chemin, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : undefined);
      return await rep.json();
    }catch(e){ return { ok: false, erreur: 'session' }; }
  }

  const matchChoisi = () => matchs.find(m => m.num === $('match').value);

  // Par défaut : ses matchs déjà joués et sans résultat. Mode admin (case à cocher) :
  // tous les matchs joués, y compris ceux déjà soumis (correction).
  const modeAdmin = () => moi.admin && $('modeAdmin').checked;
  // Dernier jour soumettable : le dimanche de la semaine en cours (semaines du calendrier,
  // du lundi au dimanche). Les matchs de la semaine peuvent être joués d'avance.
  function finSemaine(){
    const d = date(G.aujourdhui());
    d.setDate(d.getDate() + (7 - d.getDay()) % 7);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const nomDe = c => Object.keys(CODES).find(n => CODES[n] === c) || c;

  function remplirChoixEquipes(){
    const tous = modeAdmin();
    const multi = !tous && moi.codes.length > 1;
    const sel = $('filtreEquipe');
    const precedent = sel.value;
    if(tous){
      const toutes = el('option', null, 'Toutes les équipes'); toutes.value = '';
      sel.replaceChildren(toutes, ...Object.keys(CODES).sort((a, b) => a.localeCompare(b, 'fr')).map(n => {
        const o = el('option', null, n); o.value = CODES[n]; return o;
      }));
    }else if(multi){
      const toutes = el('option', null, 'Mes équipes (toutes)'); toutes.value = '';
      sel.replaceChildren(toutes, ...moi.codes.map(c => {
        const o = el('option', null, nomDe(c) + (c !== moi.code ? ' (remplaçant)' : ''));
        o.value = c; return o;
      }));
    }
    if([...sel.options].some(o => o.value === precedent)) sel.value = precedent;
    $('blocEquipe').hidden = !tous && !multi;
  }

  // Mode admin : liste filtrée sur une équipe (vide = toutes). Remplaçant : ses 2 équipes.
  function remplirMatchs(){
    const limite = finSemaine();
    const tous = modeAdmin();
    const multi = !tous && moi.codes.length > 1;
    $('blocEquipe').hidden = !tous && !multi;
    const equipe = (tous || multi) && $('filtreEquipe').value;
    const deLEquipe = (m, c) => m.codeVisiteur === c || m.codeDomicile === c;
    const deMesEquipes = m => equipe ? deLEquipe(m, equipe) : moi.codes.some(c => deLEquipe(m, c));
    const liste = matchs.filter(m => m.date <= limite
      && (tous ? !equipe || deLEquipe(m, equipe) : deMesEquipes(m) && !resultats[m.num]))
      .sort((a, b) => b.date.localeCompare(a.date) || Number(b.num) - Number(a.num));
    const choix = [el('option', null, liste.length ? 'Choisis le match…' : 'Aucun match à soumettre pour l’instant')];
    choix[0].value = '';
    liste.forEach(m => {
      const o = el('option', null, `${jourCourt.format(date(m.date))} · ${m.codeVisiteur} @ ${m.codeDomicile}${resultats[m.num] ? ' ✓ soumis' : ''}`);
      o.value = m.num;
      choix.push(o);
    });
    $('match').replaceChildren(...choix);
  }

  function construireStats(){
    $('stats').replaceChildren(...R.STATS.map(s => {
      const tr = el('tr');
      const v = el('input'); v.id = 'sv-' + s.cle; v.setAttribute('aria-label', s.nom + ' visiteur');
      const d = el('input'); d.id = 'sd-' + s.cle; d.setAttribute('aria-label', s.nom + ' domicile');
      const tdV = el('td'); tdV.append(v);
      const tdD = el('td'); tdD.append(d);
      tr.append(tdV, el('th', null, s.nom), tdD);
      return tr;
    }));
  }

  function viderValeurs(){
    ['butsV', 'butsD'].forEach(id => { $(id).value = ''; });
    $('fin').value = '';
    R.STATS.forEach(s => { $('sv-' + s.cle).value = ''; $('sd-' + s.cle).value = ''; });
  }

  function choisirMatch(){
    const m = matchChoisi();
    photo = null;
    $('photo').value = '';
    $('apercu').hidden = true;
    $('photoTexte').textContent = 'Prendre ou choisir une photo';
    $('lecture').hidden = true;
    viderValeurs();
    $('blocValeurs').hidden = !m;
    if(m){
      $('codeV').textContent = $('teteV').textContent = m.codeVisiteur;
      $('codeD').textContent = $('teteD').textContent = m.codeDomicile;
      $('logoV').src = logo(m.codeVisiteur);
      $('logoD').src = logo(m.codeDomicile);
      // Correction par un admin : on part du résultat déjà enregistré.
      const r = resultats[m.num];
      if(r){
        $('butsV').value = r.butsV; $('butsD').value = r.butsD; $('fin').value = r.fin || '';
        R.STATS.forEach(s => { const p = (r.stats && r.stats[s.cle]) || ['', '']; $('sv-' + s.cle).value = p[0]; $('sd-' + s.cle).value = p[1]; });
        $('lecture').className = 'res-aide';
        $('lecture').textContent = 'Résultat déjà enregistré : modifie les valeurs ou ajoute une nouvelle photo.';
        $('lecture').hidden = false;
      }else if(!modeAdmin()){
        verifierDejaSoumis(m);
      }
    }
    majBouton();
  }

  // Le résultat a peut-être été soumis par l'autre DG depuis l'ouverture de la page :
  // on relit les résultats dès le choix du match pour avertir avant la photo.
  async function verifierDejaSoumis(m){
    let frais;
    try{ frais = await R.chargerResultats(); }catch(e){ return; }
    if(!frais[m.num]) return;
    resultats = Object.assign(resultats, frais);
    if(matchChoisi() !== m) return;
    dejaSoumis(m);
  }

  function dejaSoumis(m){
    afficher(`Le résultat de ${m.codeVisiteur} @ ${m.codeDomicile} (${jourCourt.format(date(m.date))}) vient d’être soumis par l’autre DG. Pour une correction, contacte un admin.`, true);
    remplirMatchs();
    choisirMatch();
  }

  function majBouton(){
    const m = matchChoisi();
    // Photo facultative : un résultat peut être entré à la main (score obligatoire).
    $('envoyer').disabled = envoi || !m || $('butsV').value === '' || $('butsD').value === '';
    // Mode admin : un résultat déjà enregistré peut être supprimé (match entré en double).
    $('supprimer').hidden = !(m && modeAdmin() && resultats[m.num]);
    $('supprimer').disabled = envoi;
  }

  async function supprimer(){
    const m = matchChoisi();
    if(envoi || !m || !resultats[m.num]) return;
    const r0 = resultats[m.num];
    if(!confirm(`Supprimer le résultat de ${m.codeVisiteur} ${r0.butsV} – ${r0.butsD} ${m.codeDomicile} (${jourCourt.format(date(m.date))}, match ${m.num}) ?\n\nLe match redeviendra « à jouer » dans le calendrier et le classement.`)) return;
    envoi = true;
    majBouton();
    const r = await api('/api/resultat/supprimer', { match: m.num });
    envoi = false;
    if(r.ok || r.erreur === 'absent'){
      afficher(`Résultat supprimé : ${m.codeVisiteur} @ ${m.codeDomicile} (${jourCourt.format(date(m.date))}) est de nouveau à jouer.`, false);
      delete resultats[m.num];
      remplirMatchs();
      choisirMatch();
    }else{
      afficher(ERREURS[r.erreur] || 'La suppression a échoué. Réessaie dans un instant.', true);
      majBouton();
    }
  }

  // Photo réduite à 1600 px pour l'archive, et une copie à 1280 px pour la lecture
  // (plus rapide à envoyer et à lire, encore assez nette pour les chiffres).
  function reduire(fichier){
    return new Promise((ok, echec) => {
      const url = URL.createObjectURL(fichier);
      const img = new Image();
      img.onload = () => {
        const version = max => {
          const echelle = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * echelle);
          c.height = Math.round(img.naturalHeight * echelle);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL('image/jpeg', 0.85);
        };
        const dataUrl = version(1600);
        const lecture = version(1280);
        URL.revokeObjectURL(url);
        ok({ mime: 'image/jpeg', data: dataUrl.split(',')[1], dataUrl, lecture: lecture.split(',')[1] });
      };
      img.onerror = () => { URL.revokeObjectURL(url); echec(new Error('image')); };
      img.src = url;
    });
  }

  async function choisirPhoto(){
    const fichier = $('photo').files[0];
    if(!fichier) return;
    const m = matchChoisi();
    try{ photo = await reduire(fichier); }
    catch(e){ photo = null; afficher('Cette image ne peut pas être lue. Essaie une autre photo.', true); majBouton(); return; }
    $('apercu').src = photo.dataUrl;
    $('apercu').hidden = false;
    $('photoTexte').textContent = 'Changer la photo';
    majBouton();
    if(!m) return;

    const lecture = $('lecture');
    lecture.className = 'res-aide is-attente';
    lecture.textContent = 'Lecture de la photo…';
    lecture.hidden = false;
    const r = await api('/api/resultat/lire', { mime: photo.mime, data: photo.lecture || photo.data, match: m.num });
    if(matchChoisi() !== m) return;   // le DG a changé de match entre-temps
    if(!r.ok || !r.lecture || !r.lecture.lisible){
      lecture.className = 'res-aide is-erreur';
      lecture.textContent = LECTURE[r.erreur] || "La photo n'a pas pu être lue : vérifie qu'elle montre l'écran de fin de match, ou remplis les valeurs à la main.";
      return;
    }
    appliquerLecture(m, r.lecture);
  }

  // Gauche/droite de l'écran → visiteur/domicile, d'après les codes lus.
  function appliquerLecture(m, l){
    const g = l.gauche || {}, d = l.droite || {};
    const cg = String(g.code || '').toUpperCase(), cd = String(d.code || '').toUpperCase();
    const inverse = cg === m.codeDomicile || cd === m.codeVisiteur;
    const [v, dom] = inverse ? [d, g] : [g, d];
    const reconnu = [cg, cd].sort().join() === [m.codeVisiteur, m.codeDomicile].sort().join();
    if(Number.isInteger(v.buts)) $('butsV').value = v.buts;
    if(Number.isInteger(dom.buts)) $('butsD').value = dom.buts;
    $('fin').value = l.fin === 'PROL' || l.fin === 'TB' ? l.fin : '';
    R.STATS.forEach(s => { $('sv-' + s.cle).value = v[s.cle] || ''; $('sd-' + s.cle).value = dom[s.cle] || ''; });
    const lecture = $('lecture');
    if(reconnu){
      lecture.className = 'res-aide is-ok';
      lecture.textContent = 'Photo lue. Vérifie les valeurs avant d’envoyer.';
    }else{
      lecture.className = 'res-aide is-erreur';
      lecture.textContent = `Attention : la photo semble montrer ${cg || '?'} contre ${cd || '?'}, mais le match choisi est ${m.codeVisiteur} @ ${m.codeDomicile}. Vérifie le match et les valeurs.`;
    }
    majBouton();
  }

  async function envoyer(ev){
    ev.preventDefault();
    const m = matchChoisi();
    if(envoi || !m) return;
    const stats = {};
    R.STATS.forEach(s => { stats[s.cle] = [$('sv-' + s.cle).value.trim(), $('sd-' + s.cle).value.trim()]; });
    const corps = { match: m.num, butsV: Number($('butsV').value), butsD: Number($('butsD').value), fin: $('fin').value, stats,
      photo: photo ? { mime: photo.mime, data: photo.data } : null };
    // Un seul but d'écart inscrit en temps réglementaire : on fait revalider (oubli fréquent de cocher prolongation ou
    // tirs de barrage ; les points au classement en dépendent). Déjà en PROL ou TB : c'est voulu, pas de question.
    if(Math.abs(corps.butsV - corps.butsD) === 1 && !corps.fin){
      const FINS = { '': 'en temps réglementaire', PROL: 'en prolongation', TB: 'en tirs de barrage' };
      const ok = confirm(`Match gagné par un seul but (${m.codeVisiteur} ${corps.butsV} – ${corps.butsD} ${m.codeDomicile}).\n\nFin du match : ${FINS[corps.fin] || corps.fin}.\n\nC'est bien ça ? OK pour envoyer, Annuler pour corriger.`);
      if(!ok){ $('fin').focus(); return; }
    }
    envoi = true;
    majBouton();
    $('envoyer').textContent = 'Envoi…';
    const r = await api('/api/resultat/soumettre', corps);
    envoi = false;
    $('envoyer').textContent = 'Envoyer le résultat';
    if(r.ok){
      afficher(`${r.correction ? 'Résultat corrigé' : 'Résultat enregistré'} : ${m.codeVisiteur} ${corps.butsV} – ${corps.butsD} ${m.codeDomicile}. Il apparaîtra dans le calendrier et le classement d’ici quelques secondes.`, false);
      // Le classeur public met quelques secondes à refléter l'écriture.
      resultats[m.num] = { butsV: corps.butsV, butsD: corps.butsD, fin: corps.fin, stats };
      remplirMatchs();
      choisirMatch();
    }else if(r.erreur === 'deja_soumis'){
      // Soumis entre-temps par l'autre DG : le match sort de la liste.
      try{ resultats = Object.assign(resultats, await R.chargerResultats()); }catch(e){}
      if(!resultats[m.num]) resultats[m.num] = { butsV: '', butsD: '', fin: '', stats: null };
      dejaSoumis(m);
    }else{
      afficher(ERREURS[r.erreur] || "L'enregistrement a échoué. Réessaie dans un instant.", true);
      majBouton();
    }
  }

  async function demarrer(){
    const r = await api('/api/moi');
    const code = r.ok ? (CODES[r.equipe] || '') : '';
    const rempl = (r.ok && Array.isArray(r.remplacements))
      ? r.remplacements.map(c => String(c || '').toUpperCase()).filter(c => Object.values(CODES).includes(c) && c !== code)
      : [];
    const mesCodes = [code, ...rempl].filter(Boolean);
    if(!r.ok || (!mesCodes.length && !r.annonces)){
      $('qui').textContent = '';
      $('refusTexte').textContent = !r.ok ? (ERREURS[r.erreur] || 'Accès impossible pour le moment.') : ERREURS.equipe;
      $('refus').hidden = false;
      return;
    }
    moi = { equipe: r.equipe, code, remplacements: rempl, codes: mesCodes, admin: r.annonces === true };
    const etiquettes = mesCodes.map(c => nomDe(c) + (c !== code ? ' (remplaçant)' : ''));
    $('qui').textContent = etiquettes.length ? 'Résultats · ' + etiquettes.join(' / ') + (moi.admin ? ' · admin' : '') : 'Admin de la ligue';
    try{
      [matchs, resultats] = await Promise.all([G.chargerCalendrier(), R.chargerResultats()]);
    }catch(e){
      afficher('Impossible de lire le calendrier pour le moment.', true);
      return;
    }
    construireStats();
    // Admin sans équipe (compte « Ligue ») : seulement le mode admin. Lien de la page Admin
    // (?admin=1) : mode admin coché d'office, pour corriger un résultat.
    $('blocAdmin').hidden = !moi.admin;
    $('modeAdmin').checked = moi.admin && (!mesCodes.length || new URLSearchParams(location.search).has('admin'));
    $('modeAdmin').disabled = moi.admin && !mesCodes.length;
    $('modeAdmin').addEventListener('change', () => { remplirChoixEquipes(); remplirMatchs(); choisirMatch(); });
    remplirChoixEquipes();
    // ?equipe=CODE : filtre choisi d'office s'il fait partie des options visibles.
    const demandee = (params.get('equipe') || '').toUpperCase();
    if([...$('filtreEquipe').options].some(o => o.value === demandee)) $('filtreEquipe').value = demandee;
    $('filtreEquipe').addEventListener('change', () => { remplirMatchs(); choisirMatch(); });
    remplirMatchs();
    $('formulaire').hidden = false;
    $('match').addEventListener('change', choisirMatch);
    $('photo').addEventListener('change', choisirPhoto);
    ['butsV', 'butsD'].forEach(id => $(id).addEventListener('input', majBouton));
    $('formulaire').addEventListener('submit', envoyer);
    $('supprimer').addEventListener('click', supprimer);
    // Depuis l'enveloppe du bureau du DG : ?match=123 choisit le match d'office.
    const demande = params.get('match');
    if(demande && Array.from($('match').options).some(o => o.value === demande)){ $('match').value = demande; choisirMatch(); }
  }

  // ?feuille=1 (enveloppe du bureau du DG) : la page prend l'allure d'une feuille de match officielle ;
  // dans le panneau du bureau, l'en-tête du site est caché (le bureau a sa propre barre).
  const params = new URLSearchParams(location.search);
  if(params.has('feuille')){
    document.body.classList.add('feuille');
    if(window.top !== window.self) document.body.classList.add('integre');
    $('formulaire').querySelector('.res-titre').textContent = 'Feuille de match officielle';
  }

  demarrer();
})();
