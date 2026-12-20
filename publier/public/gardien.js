/* LNHQ — déclaration du 2e gardien (publier.lnhq.ca, derrière Cloudflare Access).
   L'équipe vient de la liste d'accès ; le script revérifie le match et le verrou.
   Mode admin (case à cocher, cochée d'office par ?admin=1 de la page Admin) : choix de
   l'équipe et correction de toutes les périodes, même verrouillées. */
(function(){
  const $ = id => document.getElementById(id);
  const G = window.LNHQ_GARDIENS;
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
    periode_terminee: 'Cette période est terminée : elle est verrouillée.',
  };
  const court = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' });
  const jourCourt = new Intl.DateTimeFormat('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' });
  const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  let code = '';           // équipe affichée
  let moi = null;          // { equipe, code, admin }
  let matchs = [];
  let decl = {};
  let ouvertes = null;   // périodes ouvertes par le lecteur (gardé aux mises à jour)
  let envoi = false;

  function el(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text != null) e.textContent = text;
    return e;
  }
  function afficher(texte, erreur){
    const m = $('message');
    m.className = 'gar-message ' + (erreur ? 'is-erreur' : 'is-ok');
    m.textContent = texte;
    m.hidden = false;
  }
  async function api(chemin, corps){
    try{
      const rep = await fetch(chemin, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : undefined);
      return await rep.json();
    }catch(e){ return { ok: false, erreur: 'session' }; }
  }
  const correction = () => moi.admin && $('modeAdmin').checked;
  const nomDe = c => Object.keys(CODES).find(n => CODES[n] === c) || c;

  function render(){
    if(!code){ $('periodes').replaceChildren(); return; }
    const auj = G.aujourdhui();
    const mesMatchs = matchs.filter(m => m.codeVisiteur === code || m.codeDomicile === code);
    const periodes = G.periodes(matchs);
    const courante = (periodes.find(p => p.fin >= auj) || periodes[periodes.length - 1] || {}).num;
    // Période terminée sans déclaration : encore possible sur un match en retard pas joué.
    const enRetard = p => p.fin < auj && !decl[code + '|' + p.num]
      && mesMatchs.some(m => m.periode === p.num && !m.joue);
    if(!ouvertes) ouvertes = new Set([courante, ...periodes.filter(enRetard).map(p => p.num)]);

    $('periodes').replaceChildren(...periodes.map(p => {
      const d = decl[code + '|' + p.num];
      const terminee = p.fin < auj;
      const retard = enRetard(p);
      const etat = d ? 'is-fait' : retard ? 'is-retard' : terminee ? 'is-illegal' : 'is-a-faire';
      const bloc = el('details', 'gar-periode ' + etat + (p.num === courante ? ' is-courante' : ''));
      bloc.id = 'p-' + p.num;
      bloc.open = ouvertes.has(p.num);
      bloc.addEventListener('toggle', () => { bloc.open ? ouvertes.add(p.num) : ouvertes.delete(p.num); });
      const tete = el('summary', 'gar-tete');
      tete.append(el('strong', null, 'Période ' + p.num + (p.num === courante ? ' · en cours' : '')),
        el('span', 'gar-dates', court.format(date(p.debut)) + ' au ' + court.format(date(p.fin))),
        el('span', 'gar-etat', d ? `✅ ${court.format(date(d.date))} vs ${d.adversaire}`
          : retard ? '⏳ Oubli : encore possible' :terminee ? '❌ Illégale' : '⏳ À choisir'));
      bloc.append(tete);

      const liste = el('ul', 'gar-matchs');
      mesMatchs.filter(m => m.periode === p.num).forEach(m => {
        const domicile = m.codeDomicile === code;
        const adv = domicile ? m.codeVisiteur : m.codeDomicile;
        const choisi = d && d.match === m.num;
        const li = el('li', 'gar-match' + (choisi ? ' is-choisi' : ''));
        const advEl = el('span', 'gar-adv');
        const img = el('img');
        img.src = 'https://lnhq.ca/Logos/' + adv + '.png';
        img.alt = '';
        advEl.append(img, el('span', null, (domicile ? 'vs ' : '@ ') + (domicile ? m.visiteur : m.domicile)));
        li.append(el('span', 'gar-quand', jourCourt.format(date(m.date))), advEl);
        if(!terminee || correction()){
          const b = el('button', 'gar-bouton' + (choisi ? ' is-choisi' : ''), choisi ? '✓ 2e gardien' : 'Choisir');
          b.type = 'button';
          b.title = choisi ? 'Retirer ce choix' : 'Le 2e gardien joue ce match';
          b.addEventListener('click', () => {
            if(choisi) return retirer(p.num, b);
            // Correction d'une période verrouillée : on confirme.
            if(terminee && !confirm(`Période ${p.num} terminée : corriger le 2e gardien de ${nomDe(code)} ?`)) return;
            declarer(m, b);
          });
          li.append(b);
        }else if(choisi){
          li.append(el('span', 'gar-bouton is-choisi', '✓ 2e gardien'));
        }else if(retard){
          const b = el('button', 'gar-bouton', 'Choisir');
          b.type = 'button';
          b.title = 'Période terminée : choix définitif';
          b.addEventListener('click', () => {
            if(confirm(`La période ${p.num} est terminée : ce choix sera définitif. Confirmer ?`)) declarer(m, b);
          });
          li.append(b);
        }
        liste.append(li);
      });
      bloc.append(liste);
      return bloc;
    }));
  }

  async function recharger(){
    decl = await G.chargerDeclarations();
    render();
  }

  async function declarer(m, bouton){
    if(envoi) return;
    envoi = true;
    bouton.disabled = true;
    const r = await api('/api/gardien/declarer', { match: m.num, code, admin: correction() || undefined });
    envoi = false;
    if(r.ok){
      afficher(`Période ${r.periode} : c'est noté, 2e gardien le ${court.format(date(m.date))}`, false);
      // Le classeur public met quelques secondes à refléter l'écriture : on met l'affichage à jour tout de suite.
      decl[code + '|' + r.periode] = { equipe: code, periode: r.periode, match: m.num, date: m.date,
        adversaire: m.codeDomicile === code ? m.codeVisiteur : m.codeDomicile };
      render();
    }else{
      afficher(ERREURS[r.erreur] || "L'enregistrement a échoué. Réessaie dans un instant.", true);
      await recharger();
    }
  }

  async function retirer(periode, bouton){
    if(envoi || !confirm(correction() ? `Retirer le choix de ${nomDe(code)} pour la période ${periode} ?` : `Retirer ton choix pour la période ${periode} ?`)) return;
    envoi = true;
    bouton.disabled = true;
    const r = await api('/api/gardien/retirer', { periode, code, admin: correction() || undefined });
    envoi = false;
    if(r.ok){
      afficher(`Choix retiré pour la période ${periode}.`, false);
      delete decl[code + '|' + periode];
      render();
    }else{
      afficher(ERREURS[r.erreur] || 'Le retrait a échoué.', true);
      await recharger();
    }
  }

  function remplirListeEquipes(cible){
    const admin = correction();
    const multi = !admin && moi.codes.length > 1;
    const sel = $('equipe');
    const precedent = cible || sel.value;
    if(admin){
      const tete = el('option', null, 'Choisis l’équipe…'); tete.value = '';
      sel.replaceChildren(tete, ...Object.keys(CODES).sort((a, b) => a.localeCompare(b, 'fr')).map(n => {
        const o = el('option', null, n); o.value = CODES[n]; return o;
      }));
    }else if(multi){
      sel.replaceChildren(...moi.codes.map(c => {
        const o = el('option', null, nomDe(c) + (c !== moi.code ? ' (remplaçant)' : ''));
        o.value = c; return o;
      }));
    }
    if([...sel.options].some(o => o.value === precedent)) sel.value = precedent;
    else if(!admin && moi.codes[0]) sel.value = moi.codes[0];
    sel.hidden = !admin && !multi;
    $('blocAdmin').hidden = !moi.admin && !multi;
  }

  // Équipe affichée : la sienne (ou l'équipe dépannée), ou celle choisie en mode admin.
  function changerEquipe(){
    const admin = correction();
    const multi = !admin && moi.codes.length > 1;
    $('equipe').hidden = !admin && !multi;
    code = (admin || multi) ? $('equipe').value : (moi.codes[0] || '');
    const estRempl = !admin && code && code !== moi.code;
    ouvertes = null;
    $('message').hidden = true;
    $('qui').textContent = admin
      ? 'Correction du 2e gardien' + (code ? ' · ' + nomDe(code) : '')
      : '2e gardien de ' + nomDe(code) + (estRempl ? ' · remplaçant' : '');
    render();
    const courante = document.querySelector('.gar-periode.is-courante');
    if(courante) courante.scrollIntoView({ block: 'start' });
  }

  async function demarrer(){
    const r = await api('/api/moi');
    const sienne = r.ok ? (CODES[r.equipe] || '') : '';
    const rempl = (r.ok && Array.isArray(r.remplacements))
      ? r.remplacements.map(c => String(c || '').toUpperCase()).filter(c => Object.values(CODES).includes(c) && c !== sienne)
      : [];
    const mesCodes = [sienne, ...rempl].filter(Boolean);
    if(!r.ok || (!mesCodes.length && !r.annonces)){
      $('qui').textContent = '';
      $('refusTexte').textContent = !r.ok ? (ERREURS[r.erreur] || 'Accès impossible pour le moment.') : ERREURS.equipe;
      $('refus').hidden = false;
      return;
    }
    moi = { equipe: r.equipe, code: sienne, remplacements: rempl, codes: mesCodes, admin: r.annonces === true };
    $('intro').hidden = false;
    try{
      [matchs, decl] = await Promise.all([G.chargerCalendrier(), G.chargerDeclarations()]);
    }catch(e){
      afficher('Impossible de lire le calendrier pour le moment.', true);
      return;
    }
    const params = new URLSearchParams(location.search);
    const demandee = (params.get('equipe') || '').toUpperCase();
    if(moi.admin){
      $('caseAdmin').hidden = false;
      $('modeAdmin').checked = !mesCodes.length || params.has('admin') || (Object.values(CODES).includes(demandee) && !mesCodes.includes(demandee));
      $('modeAdmin').disabled = !mesCodes.length;
      $('modeAdmin').addEventListener('change', () => { remplirListeEquipes(); changerEquipe(); });
    }
    const initiale = Object.values(CODES).includes(demandee) && (correction() || mesCodes.includes(demandee))
      ? demandee : (mesCodes[0] || '');
    remplirListeEquipes(initiale);
    $('equipe').addEventListener('change', changerEquipe);
    changerEquipe();
  }

  demarrer();
})();
