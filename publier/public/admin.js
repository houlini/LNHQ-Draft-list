/* LNHQ — page d'administration (admins seulement : case « Annonces » de l'onglet ACCES).
   Regroupe les fonctions d'admin : compteurs « À faire », liens vers chaque outil (en mode
   admin : ?admin=1), demandes d'accès, et progression de la migration vers Discord. */
(function(){
  const $ = id => document.getElementById(id);
  const ERREURS = {
    acces: 'Ta session de connexion n’est plus valide. Recharge la page.',
    inconnu: "Ton compte n'est pas dans la liste d'accès de la ligue.",
    annonces: 'Cette page est réservée aux administrateurs de la ligue.',
  };
  let comptes = [];

  function el(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text != null) e.textContent = text;
    return e;
  }
  function refuser(texte){
    $('qui').textContent = '';
    $('refusTexte').textContent = texte;
    $('refus').hidden = false;
  }

  function formaterVisite(ts){
    if(!ts) return { texte: '—', cls: 'is-vide', titre: 'Aucune visite enregistrée depuis l’activation du suivi' };
    const diff = Math.max(0, Date.now() - ts), min = Math.floor(diff / 60000), h = Math.floor(diff / 3600000), j = Math.floor(diff / 86400000);
    const d = new Date(ts);
    const titre = d.toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' });
    if(min < 5) return { texte: 'En ligne', cls: 'is-enligne', titre };
    if(min < 60) return { texte: `Il y a ${min} min`, cls: 'is-recent', titre };
    if(h < 24) return { texte: `Il y a ${h} h`, cls: 'is-recent', titre };
    if(j < 7) return { texte: `Il y a ${j} j`, cls: '', titre };
    if(j < 14) return { texte: `Il y a ${j} j`, cls: 'is-tiede', titre };
    return { texte: d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }), cls: 'is-inactif', titre };
  }

  function afficher(){
    // Comptes approuvés seulement dans le compte (les demandes en attente n'ont pas encore d'accès).
    const actifs = comptes.filter(c => c.statut === 'approuve');
    const lies = actifs.filter(c => c.lie).length;
    const pct = actifs.length ? Math.round(lies * 100 / actifs.length) : 0;
    $('pctLies').textContent = pct + ' %';
    $('txtLies').textContent = `${lies} compte${lies > 1 ? 's' : ''} lié${lies > 1 ? 's' : ''} sur ${actifs.length}`;
    $('barreRemplie').style.width = pct + '%';
    $('barre').setAttribute('aria-valuenow', pct);
    const equipes = new Set(actifs.filter(c => c.code).map(c => c.code));
    const equipesLiees = new Set(actifs.filter(c => c.code && c.lie).map(c => c.code));
    $('txtEquipes').textContent = `Équipes avec au moins un DG lié : ${equipesLiees.size} sur ${equipes.size}`;

    const tbody = $('lignes');
    tbody.replaceChildren();
    const tri = ($('triComptes') && $('triComptes').value) || 'defaut';
    const liste = comptes
      .filter(c => !$('nonLies').checked || !c.lie)
      .sort((a, b) => {
        if(tri === 'recent') return (b.derniereVisite || 0) - (a.derniereVisite || 0) || a.equipe.localeCompare(b.equipe, 'fr');
        if(tri === 'ancien') return (a.derniereVisite || 0) - (b.derniereVisite || 0) || a.equipe.localeCompare(b.equipe, 'fr');
        return (a.lie - b.lie) || (a.statut !== 'approuve') - (b.statut !== 'approuve') || a.equipe.localeCompare(b.equipe, 'fr');
      });
    for(const c of liste){
      const tr = el('tr', c.lie ? 'is-lie' : 'is-attente');
      const tdEq = el('td', 'is-texte adm-col-eq');
      const eqLigne = el('div', 'adm-eq-ligne');
      if(c.code){
        const img = el('img', 'adm-logo');
        img.src = `https://lnhq.ca/Logos/${c.code}.png`;
        img.alt = '';
        eqLigne.append(img);
      }
      eqLigne.append(el('span', 'adm-eq-nom', c.equipe));
      if(c.admin && c.statut !== 'remplacant') eqLigne.append(' ', el('span', 'adm-puce', 'Admin'));
      if(c.statut === 'remplacant') eqLigne.append(' ', el('span', 'adm-puce is-rempl', 'Remplaçant'));
      else if(c.statut !== 'approuve') eqLigne.append(' ', el('span', 'adm-puce is-gris', c.statut === 'refuse' ? 'Refusé' : 'En attente'));
      const mDisc = el('span', 'adm-m-discord');
      mDisc.append(el('i', 'adm-dot ' + (c.lie ? 'is-ok' : 'is-non')), c.lie ? (c.nomDiscord || 'Lié') : 'Non lié');
      tdEq.append(eqLigne, mDisc);
      const tdDiscord = el('td', 'is-texte adm-col-discord');
      tdDiscord.append(el('span', 'adm-pastille ' + (c.lie ? 'is-ok' : 'is-non'), c.lie ? '✓' : '—'));
      tdDiscord.append(' ', c.lie ? (c.nomDiscord || 'Lié') : 'Pas encore lié');
      const v = formaterVisite(c.derniereVisite);
      const tdVisite = el('td', 'adm-visite' + (v.cls ? ' ' + v.cls : ''), v.texte);
      tdVisite.title = v.titre;
      const tdSuppr = el('td', 'adm-col-suppr');
      if(!c.moi){
        const b = el('button', 'adm-suppr');
        b.type = 'button';
        b.title = b.ariaLabel = c.statut === 'remplacant' ? `Retirer le remplacement de ${qui(c)}` : `Supprimer l'accès de ${qui(c)}`;
        b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
        b.addEventListener('click', () => supprimer(c, b));
        tdSuppr.append(b);
      }
      tr.append(tdEq, el('td', 'is-texte adm-compte', c.compte || '—'), tdDiscord, tdVisite, el('td', 'adm-date', c.lieLe || ''), tdSuppr);
      tbody.append(tr);
    }
    if(!liste.length){
      const tr = el('tr');
      const td = el('td', 'adm-vide', 'Tous les comptes sont liés à Discord.');
      td.colSpan = 6;
      tr.append(td);
      tbody.append(tr);
    }
  }

  function afficherDemandes(){
    const attente = comptes.filter(c => c.statut === 'attente');
    const ul = $('listeDemandes');
    ul.replaceChildren();
    for(const c of attente){
      const li = el('li', 'adm-demande');
      const qui = el('div', 'adm-qui');
      if(c.code){
        const img = el('img', 'adm-logo');
        img.src = `https://lnhq.ca/Logos/${c.code}.png`;
        img.alt = '';
        qui.append(img);
      }
      qui.append(el('b', null, c.equipe), ' · ', c.nomDiscord || c.compte || 'Compte inconnu');
      if(c.demandeLe) qui.append(el('small', null, 'Demandé le ' + c.demandeLe));
      const actions = el('div', 'adm-actions');
      const oui = el('button', 'adm-petit is-oui', 'Approuver');
      const non = el('button', 'adm-petit', 'Refuser');
      oui.type = non.type = 'button';
      oui.addEventListener('click', () => decider(c, 'approuver', [oui, non]));
      non.addEventListener('click', () => {
        if(confirm(`Refuser la demande de ${c.nomDiscord || c.compte} pour ${c.equipe} ?`)) decider(c, 'refuser', [oui, non]);
      });
      actions.append(oui, non);
      li.append(qui, actions);
      ul.append(li);
    }
    if(!attente.length) ul.append(el('li', 'adm-note', 'Aucune demande en attente.'));
  }

  async function decider(c, decision, boutons){
    boutons.forEach(b => { b.disabled = true; });
    let r;
    try{
      r = await (await fetch('/api/admin/acces', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rangee: c.rangee, cle: c.cle, decision }) })).json();
    }catch(e){ r = { ok: false }; }
    const m = $('msgDemandes');
    m.hidden = false;
    if(!r.ok){
      boutons.forEach(b => { b.disabled = false; });
      m.className = 'adm-etat is-erreur';
      m.textContent = r.erreur === 'ligne' ? "Cette demande a changé dans l'onglet ACCES. Recharge la page." : 'La décision n’a pas pu être enregistrée. Réessaie.';
      return;
    }
    m.className = 'adm-etat is-ok';
    m.textContent = `${c.equipe} : demande ${decision === 'approuver' ? 'approuvée' : 'refusée'}.`;
    chargerResume();
    await charger();
  }

  const qui = c => `${c.nomDiscord || c.compte || 'ce compte'} (${c.equipe})`;

  const EQUIPES_NOMS = [
    'Anaheim', 'Boston', 'Buffalo', 'Calgary', 'Caroline', 'Chicago', 'Colorado', 'Columbus',
    'Dallas', 'Detroit', 'Edmonton', 'Floride', 'Los Angeles', 'Minnesota', 'Montréal', 'Nashville',
    'New Jersey', 'NY Islanders', 'NY Rangers', 'Ottawa', 'Philadelphie', 'Pittsburgh', 'San Jose', 'Seattle',
    'St. Louis', 'Tampa Bay', 'Toronto', 'Utah', 'Vancouver', 'Vegas', 'Washington', 'Winnipeg',
  ];

  function remplirFormRemplacant(){
    const selEq = $('remplEquipe'), selDg = $('remplDg');
    if(!selEq || !selDg) return;
    const occupes = new Set(comptes.filter(c => c.statut === 'approuve' && c.equipe !== 'Ligue').map(c => c.equipe));
    const libres = EQUIPES_NOMS.filter(n => !occupes.has(n));
    const autres = EQUIPES_NOMS.filter(n => occupes.has(n));
    selEq.replaceChildren(el('option', null, 'Équipe à dépanner…'));
    selEq.firstChild.value = '';
    if(libres.length){
      const g1 = document.createElement('optgroup'); g1.label = 'Équipes sans DG';
      libres.forEach(n => { const o = new Option(n, n); g1.append(o); });
      selEq.append(g1);
    }
    const g2 = document.createElement('optgroup'); g2.label = libres.length ? 'Autres équipes' : 'Équipes';
    autres.forEach(n => { const o = new Option(n, n); g2.append(o); });
    selEq.append(g2);

    const vus = new Set();
    const dgs = comptes.filter(c => c.statut === 'approuve' && c.lie && /^\d{15,22}$/.test(String(c.cle || '')) && !vus.has(c.cle) && vus.add(c.cle))
      .sort((a, b) => (a.equipe || '').localeCompare(b.equipe || '', 'fr'));
    selDg.replaceChildren(new Option(dgs.length ? 'Choisis le DG remplaçant…' : 'Aucun DG lié disponible', ''));
    dgs.forEach(c => selDg.append(new Option(`${c.equipe} · ${c.nomDiscord || c.compte}`, c.cle)));
  }

  async function assignerRemplacant(ev){
    ev.preventDefault();
    const equipe = $('remplEquipe').value, cle = $('remplDg').value, btn = $('remplBtn');
    const m = $('msgComptes');
    if(!equipe || !cle){
      m.hidden = false; m.className = 'adm-etat is-erreur';
      m.textContent = 'Choisis l’équipe à dépanner et le DG remplaçant.';
      return;
    }
    btn.disabled = true;
    let r;
    try{
      r = await (await fetch('/api/admin/remplacant', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ equipe, cle }) })).json();
    }catch(e){ r = { ok: false }; }
    btn.disabled = false;
    m.hidden = false;
    if(!r.ok){
      m.className = 'adm-etat is-erreur';
      m.textContent = r.erreur === 'deja' ? `Ce DG a déjà accès à ${equipe}.`
        : r.erreur === 'action' ? 'Google Apps Script n’a pas encore la nouvelle version déployée (dans Apps Script : Déployer → Gérer les déploiements → ✎ Modifier → Nouvelle version → Déployer).'
        : `Impossible d’assigner le remplaçant (${r.erreur || 'erreur'}). Réessaie.`;
      return;
    }
    m.className = 'adm-etat is-ok';
    m.textContent = `Remplaçant assigné pour ${equipe}${r.nom ? ' (' + r.nom + ')' : ''} : résultats, 2e gardien et alignement activés.`;
    await charger();
  }

  // Mettre un DG dehors (ou retirer un remplacement temporaire) : la ligne de l'onglet ACCES est supprimée.
  async function supprimer(c, bouton){
    const estRempl = c.statut === 'remplacant';
    const question = estRempl
      ? `Retirer le remplacement temporaire de ${qui(c)} ?\n\nSon équipe principale et la fiche DG de ${c.equipe} ne seront pas touchées.`
      : `Supprimer l'accès de ${qui(c)} ?\n\nSa ligne de l'onglet ACCES sera effacée et il ne pourra plus utiliser l'espace DG. Sa fiche de l'onglet DGs (nom, gamertag, Discord, Twitch) sera vidée, sauf s'il reste un autre DG à l'équipe. Pour le reprendre, il devra refaire une demande d'accès.`;
    if(!confirm(question)) return;
    bouton.disabled = true;
    let r;
    try{
      r = await (await fetch('/api/admin/acces/supprimer', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rangee: c.rangee, cle: c.cle }) })).json();
    }catch(e){ r = { ok: false }; }
    const m = $('msgComptes');
    m.hidden = false;
    if(!r.ok){
      bouton.disabled = false;
      m.className = 'adm-etat is-erreur';
      m.textContent = r.erreur === 'ligne' ? "Ce compte a changé dans l'onglet ACCES. Recharge la page."
        : r.erreur === 'soi' ? 'Tu ne peux pas supprimer ton propre compte.'
        : 'La suppression n’a pas pu être enregistrée. Réessaie.';
      return;
    }
    m.className = 'adm-etat is-ok';
    m.textContent = (estRempl ? `Remplacement temporaire de ${qui(c)} retiré.` : `Accès de ${qui(c)} supprimé.`) + (r.ficheVidee ? ` Fiche DG de ${c.equipe} vidée.` : '');
    chargerResume();
    await charger();
  }

  function compteur(id, n){
    const a = $(id);
    a.querySelector('b').textContent = n == null ? '?' : String(n);
    a.classList.toggle('is-actif', n > 0);
  }

  // Compteurs « À faire » et dates des données : chargés en parallèle dès l'ouverture
  // (et mis en cache côté Worker) pour afficher les alertes en haut quasi instantanément.
  async function chargerResume(){
    let r;
    try{ r = await (await fetch('/api/admin/resume', { cache: 'no-store' })).json(); }catch(e){ r = { ok: false }; }
    if(!r.ok) return;
    $('qui').textContent = 'Administration';
    $('afaire').hidden = false;
    $('outils').hidden = false;
    compteur('cDemandes', r.demandes);
    compteur('cTransactions', r.transactions);
    compteur('cTirages', r.tirages);
    compteur('cDiscord', r.discord);
    if(r.importsStats && r.importsStats.length){
      $('dernierImport').textContent = 'Dernier : ' + r.importsStats.map(i => `${i.titre.replace('Import de ', '')} (${i.date})`).join(' · ');
    }
    if(r.ratings){
      const d = new Date(r.ratings);
      const elR = $('dateRatings');
      elR.textContent = 'Mise à jour : ' + (isNaN(d) ? r.ratings : d.toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }));
      elR.title = 'Envoi depuis l’ordinateur : pwsh publier/ratings-envoyer.ps1';
    }
  }

  async function charger(){
    let r;
    try{ r = await (await fetch('/api/admin/migration', { cache: 'no-store' })).json(); }catch(e){ r = { ok: false }; }
    if(!r.ok){ refuser(ERREURS[r.erreur] || 'Accès impossible pour le moment. Réessaie plus tard.'); return; }
    $('qui').textContent = 'Administration';
    comptes = r.comptes || [];
    $('afaire').hidden = false;
    $('outils').hidden = false;
    $('demandes').hidden = false;
    $('migration').hidden = false;
    afficherDemandes();
    remplirFormRemplacant();
    afficher();
  }

  $('nonLies').addEventListener('change', afficher);
  if($('triComptes')) $('triComptes').addEventListener('change', afficher);
  if($('formRemplacant')) $('formRemplacant').addEventListener('submit', assignerRemplacant);
  chargerResume();
  charger();
  // Retour arrière : le navigateur réaffiche la page gardée en mémoire, avec les compteurs
  // d'avant (ex. une publication renvoyée à Discord entre-temps) ; on les relit.
  window.addEventListener('pageshow', e => { if(e.persisted){ chargerResume(); charger(); } });
})();
