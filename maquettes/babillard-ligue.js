/* =========================================================================
   Babillard LNHQ — module « ligue » :
   · dgs          : répertoire des DG (tableau à lettres noir)       ← ancienne dgs.html
   · reglements   : livre des règlements (cuir rouge, pages reliées) ← ancienne reglements.html
   · inscription  : affiche « On recrute ! »                         ← ancienne inscription.html
   · tv           : téléviseur de régie, bois et laiton              ← ancienne tv.html
   Lecture seule : Sheet public (gviz) et API api.lnhq.ca en GET.
   ========================================================================= */
(function(){
  const { el } = BB;
  const SHEET_ID = '1YBEGww4PDPE2Tqn_vWrIgCbf7XMLhh6iJ9XSMoJDp38';
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const heure = () => new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  const defilement = () => (reduit.matches ? 'auto' : 'smooth');
  const lireCache = k => { try{ const c = JSON.parse(localStorage.getItem(k)); return Array.isArray(c) && c.length ? c : null; }catch(e){ return null; } };
  const ecrireCache = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  function bouton(cls, texte){ const b = el('button', cls, texte); b.type = 'button'; return b; }
  // Petites icônes (chaînes constantes, aucune donnée externe).
  const svg = (vb, corps, attrs) => `<svg viewBox="${vb}" aria-hidden="true" focusable="false" ${attrs || ''}>${corps}</svg>`;
  const ICONE_LOUPE = svg('0 0 24 24', '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>', 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"');
  const ICONE_ACTU = svg('0 0 24 24', '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>', 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"');

  /* =========================================================================
     1. Répertoire des DG — onglet « DGs » du classeur :
        B Équipe · C Code · E DG · G Gamertag · H Discord · colonne TWITCH (repérée par son en-tête).
     ========================================================================= */
  const CLE_DGS = 'dgsCache_' + SHEET_ID;
  // L'API renvoie en silence le 1er onglet (DRAFT) si « DGs » n'existe pas : on vérifie l'en-tête de la colonne B.
  function lireDgs(table){
    if(((table.cols[1] || {}).label || '').trim().toUpperCase() !== 'ÉQUIPE') throw new Error('onglet_introuvable');
    const colTwitch = table.cols.findIndex(c => (c.label || '').trim().toUpperCase() === 'TWITCH');
    return table.rows.map(r => {
      const c = r.c || [];
      const str = i => (i >= 0 && c[i] && c[i].v != null ? String(c[i].v).trim() : '');
      const twitch = /(?:twitch\.tv\/)?@?([a-z0-9_]{3,25})\/?$/i.exec(str(colTwitch).replace(/^https?:\/\/(www\.)?/i, ''));
      return { equipe: str(1), code: str(2).toUpperCase(), dg: str(4), gamertag: str(6), discord: str(7), twitch: twitch ? twitch[1] : '' };
    }).filter(d => d.equipe);
  }

  let dgsInst = null;
  BB.section('dgs', {
    titre: 'Répertoire des DG',
    construire(){
      const inst = dgsInst = { dgs: [], query: '', minuteurs: new Set() };
      const attendre = (fn, ms) => { const t = setTimeout(() => { inst.minuteurs.delete(t); fn(); }, ms); inst.minuteurs.add(t); return t; };

      const tab = el('div', 'bbl-dg');
      const tete = el('header', 'bbl-dg-tete');
      tete.append(el('h2', 'bbl-dg-titre', 'Répertoire des DG'), el('p', 'bbl-dg-sous', 'LNHQ · ' + BB.saison() + ' · 32 équipes'));

      // Barre d'outils : étiquette de papier collée sur le cadre (recherche) et deux boutons de laiton.
      const outils = el('div', 'bbl-dg-outils');
      const champ = el('label', 'bbl-dg-cherche');
      champ.insertAdjacentHTML('afterbegin', ICONE_LOUPE);
      const input = el('input');
      input.type = 'search'; input.placeholder = 'Rechercher une équipe, un DG, un gamertag…';
      input.setAttribute('aria-label', 'Rechercher une équipe, un DG ou un gamertag');
      champ.append(input);
      const modif = el('a', 'bbl-laiton', 'Modifier ma fiche');
      modif.href = 'https://dg.lnhq.ca/profil.html'; modif.title = 'Modifier ta fiche (DG connecté)';
      const actu = bouton('bbl-laiton bbl-dg-actu');
      actu.title = 'Actualiser'; actu.setAttribute('aria-label', 'Actualiser les données');
      actu.insertAdjacentHTML('afterbegin', ICONE_ACTU);
      actu.append(el('span', null, 'Actualiser'));
      outils.append(champ, modif, actu);

      const etat = el('p', 'bbl-dg-etat');
      const compte = el('span', 'bbl-dg-compte'), maj = el('span', 'bbl-dg-maj');
      etat.append(compte, maj);
      const annonce = el('span', 'bb-cache'); annonce.setAttribute('aria-live', 'polite');

      const charge = el('p', 'bbl-dg-message', 'Chargement du répertoire…');
      const erreur = el('div', 'bbl-dg-message bbl-dg-erreur'); erreur.hidden = true;
      const reessayer = bouton('bbl-laiton', 'Réessayer');
      erreur.append(el('p', null, 'Impossible de charger la liste des DG.'), reessayer);
      const grille = el('div', 'bbl-dg-grille'); grille.hidden = true;
      const vide = el('p', 'bbl-dg-message'); vide.hidden = true;

      const panneau = el('div', 'bbl-dg-panneau');
      panneau.append(charge, erreur, grille, vide);
      tab.append(tete, outils, etat, panneau, annonce);

      // Cliquer un identifiant le copie (pour l'ajouter sur la console ou Discord).
      function identifiant(valeur, quoi){
        if(!valeur) return el('span', 'bbl-dg-rien', '—');
        const b = bouton('bbl-dg-copier', valeur);
        b.title = 'Copier'; b.setAttribute('aria-label', `Copier le ${quoi} ${valeur}`);
        let t = 0;
        b.addEventListener('click', async () => {
          try{
            await navigator.clipboard.writeText(valeur);
            b.classList.add('is-copie');
            annonce.textContent = `« ${valeur} » copié`;
            clearTimeout(t); inst.minuteurs.delete(t);
            t = attendre(() => b.classList.remove('is-copie'), 1500);
          }catch(e){}
        });
        return b;
      }
      function fiche(d){
        const f = el('article', 'bbl-dg-fiche');
        const lg = el('span', 'bbl-dg-logo'); lg.append(BB.logo(d.code));
        const corps = el('div', 'bbl-dg-corps');
        const slug = BB.slugEq(d.code);
        const eq = el(slug ? 'a' : 'span', 'bbl-dg-equipe', d.equipe);
        if(slug) eq.href = BB.lien('equipe', { team: slug });
        const infos = el('dl', 'bbl-dg-infos');
        const ligne = (t, contenu) => { const dd = el('dd'); dd.append(contenu); infos.append(el('dt', null, t), dd); };
        ligne('Gamertag', identifiant(d.gamertag, 'gamertag'));
        ligne('Discord', identifiant(d.discord, 'Discord'));
        if(d.twitch){
          const a = el('a', 'bbl-dg-twitch', d.twitch);
          a.href = BB.lien('tv', { chaine: d.twitch.toLowerCase() });
          ligne('Twitch', a);
        }
        corps.append(eq, el('div', 'bbl-dg-nom' + (d.dg ? '' : ' is-vacant'), d.dg || 'Poste vacant'), infos);
        f.append(lg, corps);
        return f;
      }
      function render(){
        const q = inst.query.trim().toLocaleLowerCase('fr-CA');
        const liste = inst.dgs.filter(d => !q || [d.equipe, d.code, d.dg, d.gamertag, d.discord].join(' ').toLocaleLowerCase('fr-CA').includes(q));
        grille.replaceChildren(...liste.map(fiche));
        grille.hidden = !liste.length;
        vide.hidden = !!liste.length;
        vide.textContent = q ? `Aucun résultat pour « ${inst.query} ».` : 'Aucun DG dans la liste.';
        compte.textContent = q ? `${liste.length} résultat${liste.length > 1 ? 's' : ''}` : `${inst.dgs.length} équipes`;
      }
      function show(e){
        charge.hidden = e !== 'loading';
        erreur.hidden = e !== 'error';
        if(e !== 'data'){ grille.hidden = true; vide.hidden = true; }
      }
      async function load(fond){
        if(!fond) show('loading');
        try{
          inst.dgs = lireDgs(await BB.gvizTable('sheet=' + encodeURIComponent('DGs')));
          ecrireCache(CLE_DGS, inst.dgs);
          show('data'); render();
          maj.textContent = 'Mis à jour à ' + heure();
        }catch(err){
          console.error(err);
          if(!fond) show('error');
        }
      }

      let tRecherche = 0;
      input.addEventListener('input', () => {
        clearTimeout(tRecherche); inst.minuteurs.delete(tRecherche);
        tRecherche = attendre(() => { inst.query = input.value; render(); }, 150);
      });
      actu.addEventListener('click', () => {
        actu.classList.add('is-loading'); actu.setAttribute('aria-busy', 'true');
        load(true).finally(() => { actu.classList.remove('is-loading'); actu.removeAttribute('aria-busy'); });
      });
      reessayer.addEventListener('click', () => load(false));

      const cache = lireCache(CLE_DGS);
      if(cache){
        inst.dgs = cache; show('data'); render();
        maj.textContent = 'Dernières données enregistrées — actualisation en cours…';
        load(true);
      }else load(false);
      return tab;
    },
    quitter(){
      if(dgsInst){ dgsInst.minuteurs.forEach(clearTimeout); dgsInst.minuteurs.clear(); dgsInst = null; }
    },
  });

  /* =========================================================================
     2. Règlements — onglet « REGLEMENTS » du classeur :
        A Section (ex. « 8.0 — TRANSACTIONS ») · B Titre (ex. « 8.5 DATE LIMITE », vide pour une annexe)
        · C Texte (Markdown) · D Visible. L'ordre des lignes est l'ordre d'affichage.
        Ancres : ?art=8-5 (article), ?sec=8 (section), ?sec=a (annexe A).
     ========================================================================= */
  const CLE_REG = 'reglementsCache_' + SHEET_ID;
  function lireReglements(table){
    const labels = table.cols.map(c => (c.label || '').trim().toLowerCase());
    if(labels[0] !== 'section' || labels[2] !== 'texte') throw new Error('onglet_introuvable');
    return table.rows.map(r => {
      const c = r.c || [];
      const str = i => (c[i] && c[i].v != null ? String(c[i].v).trim() : '');
      const visible = !c[3] || c[3].v == null || c[3].v === true || /^(true|oui|vrai|1)?$/i.test(String(c[3].v));
      return { section: str(0), titre: str(1), texte: str(2), visible };
    }).filter(a => a.visible && a.section && (a.titre || a.texte));
  }
  // « 8.5 DATE LIMITE » → 8-5 ; « 8.0 — TRANSACTIONS » → 8 ; « ANNEXE A — … » → a
  function cleAncre(texte){
    const m = /^(\d+(?:\.\d+)*)/.exec(texte) || /^ANNEXE ([A-Z])/i.exec(texte);
    const base = m ? m[1] : texte;
    return base.toLowerCase().replace(/\.0$/, '').replace(/[^a-z0-9]+/g, '-');
  }
  // Paramètre d'adresse → clé (accepte aussi l'ancienne forme « art-8-5 », « sec-8 » ou « 8.5 »).
  const cleParam = (v, prefixe) => String(v || '').trim().toLowerCase().replace(new RegExp('^' + prefixe + '-'), '').replace(/\.0$/, '').replace(/[^a-z0-9]+/g, '-');
  function texteRegle(texte){
    const box = el('div', 'bbl-reg-texte');
    if(window.marked && window.DOMPurify){
      box.innerHTML = DOMPurify.sanitize(marked.parse(texte, { breaks: true, gfm: true }), { FORBID_ATTR: ['style'] });
      box.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    }else{
      box.style.whiteSpace = 'pre-line';
      box.textContent = texte;
    }
    return box;
  }
  // Surligne la recherche dans le texte affiché (nœuds texte seulement, jamais le HTML).
  function surligner(racine, q){
    if(!q) return;
    const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    const noeuds = [];
    while(marcheur.nextNode()) noeuds.push(marcheur.currentNode);
    noeuds.forEach(n => {
      const bas = n.data.toLocaleLowerCase('fr-CA');
      let i = bas.indexOf(q);
      if(i < 0) return;
      const frag = document.createDocumentFragment();
      let j = 0;
      while(i >= 0){
        frag.append(n.data.slice(j, i), el('mark', 'bbl-reg-mark', n.data.slice(i, i + q.length)));
        j = i + q.length;
        i = bas.indexOf(q, j);
      }
      frag.append(n.data.slice(j));
      n.replaceWith(frag);
    });
  }

  const LARGE = matchMedia('(min-width:1000px)');
  let regInst = null;
  BB.section('reglements', {
    titre: 'Règlements de la LNHQ',
    async construire(params){
      const inst = regInst = { articles: [], query: '', cible: null, marque: false, minuteurs: new Set() };
      if(params.get('art')) inst.cible = { type: 'art', cle: cleParam(params.get('art'), 'art') };
      else if(params.get('sec')) inst.cible = { type: 'sec', cle: cleParam(params.get('sec'), 'sec') };

      const racine = el('div', 'bbl-reg');
      // La couverture : livre relié de cuir rouge, titre en dorure à chaud. Un clic l'ouvre sur ses pages.
      const couv = bouton('bbl-reg-couv');
      couv.setAttribute('aria-label', 'Ouvrir le livre des règlements');
      const dorure = el('span', 'bbl-reg-dorure');
      dorure.append(el('span', 'bbl-reg-d1', 'Livre des'), el('span', 'bbl-reg-d2', 'Règlements'), el('span', 'bbl-reg-filet'),
        el('span', 'bbl-reg-d3', 'LNHQ'), el('span', 'bbl-reg-d4', 'Saison ' + BB.saison()));
      couv.append(dorure, el('span', 'bbl-reg-ouvrir', 'Ouvrir le livre ↓'));

      const livre = el('div', 'bbl-reg-livre');
      livre.id = 'bbl-reg-pages';
      const pages = el('div', 'bbl-reg-pages');
      const outils = el('div', 'bbl-reg-outils');
      const champ = el('label', 'bbl-reg-cherche');
      champ.insertAdjacentHTML('afterbegin', ICONE_LOUPE);
      const input = el('input');
      input.type = 'search'; input.placeholder = 'Rechercher dans les règlements…';
      input.setAttribute('aria-label', 'Rechercher dans les règlements');
      champ.append(input);
      const etat = el('p', 'bbl-reg-etat');
      const compte = el('span', 'bbl-reg-compte'), maj = el('span', 'bbl-reg-maj');
      etat.append(compte, maj);
      outils.append(champ, etat);

      const charge = el('p', 'bbl-reg-message', 'On feuillette le livre…');
      const erreur = el('div', 'bbl-reg-message bbl-reg-erreur'); erreur.hidden = true;
      const reessayer = bouton('bbl-reg-bouton', 'Réessayer');
      erreur.append(el('p', null, 'Impossible de charger les règlements.'), reessayer);
      const page = el('div', 'bbl-reg-page'); page.hidden = true;
      const toc = el('details', 'bbl-reg-toc');
      const sommaire = el('summary', null, 'Table des matières');
      const tocListe = el('ol');
      toc.append(sommaire, tocListe);
      const sections = el('div', 'bbl-reg-sections');
      page.append(toc, sections);
      const vide = el('p', 'bbl-reg-message'); vide.hidden = true;
      pages.append(outils, charge, erreur, page, vide);
      livre.append(pages);
      // La couverture n'est plus affichée : le livre s'ouvre directement sur ses pages.
      racine.classList.add('is-ouvert');
      racine.append(livre);

      couv.addEventListener('click', () => {
        racine.classList.add('is-ouvert');
        livre.scrollIntoView({ behavior: defilement(), block: 'start' });
        input.focus({ preventScroll: true });
      });

      // Met en évidence l'article (ou la section) ciblé ; défile jusqu'à lui si demandé.
      function marquer(defiler){
        sections.querySelectorAll('.is-cible').forEach(x => x.classList.remove('is-cible'));
        if(!inst.cible) return null;
        const cible = sections.querySelector('#' + CSS.escape('bbl-' + inst.cible.type + '-' + inst.cible.cle));
        if(!cible) return null;
        cible.classList.add('is-cible');
        if(defiler) cible.scrollIntoView({ behavior: defiler === 'doux' ? defilement() : 'auto', block: 'start' });
        return cible;
      }
      function aller(type, cle){
        inst.cible = { type, cle };
        marquer('doux');
        BB.majParams({ [type]: cle });
      }
      // Liens internes du livre : on reste sur la feuille (pas de reconstruction), l'adresse suit.
      function lienInterne(a, type, cle){
        a.href = BB.lien('reglements', { [type]: cle });
        a.addEventListener('click', e => {
          if(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          if(type === 'sec' && !LARGE.matches) toc.open = false;
          aller(type, cle);
        });
      }

      function render(){
        const q = inst.query.trim().toLocaleLowerCase('fr-CA');
        const liste = inst.articles.filter(a => !q || (a.section + ' ' + a.titre + ' ' + a.texte).toLocaleLowerCase('fr-CA').includes(q));
        const parSection = new Map();
        liste.forEach(a => { if(!parSection.has(a.section)) parSection.set(a.section, []); parSection.get(a.section).push(a); });

        tocListe.replaceChildren(); sections.replaceChildren();
        parSection.forEach((articles, section) => {
          const cleS = cleAncre(section);
          const a = el('a', null, section);
          lienInterne(a, 'sec', cleS);
          const li = el('li'); li.append(a); tocListe.append(li);

          const bloc = el('section', 'bbl-reg-section');
          bloc.id = 'bbl-sec-' + cleS;
          const conteneur = el('div', 'bbl-reg-articles');
          articles.forEach(ar => {
            const art = el('article', 'bbl-reg-article');
            if(ar.titre){
              const cleA = cleAncre(ar.titre);
              art.id = 'bbl-art-' + cleA;
              const h = el('h4', 'bbl-reg-article-titre');
              const lien = el('a', null, ar.titre);
              lienInterne(lien, 'art', cleA);
              h.append(lien); art.append(h);
            }
            if(ar.texte) art.append(texteRegle(ar.texte));
            surligner(art, q);
            conteneur.append(art);
          });
          const h3 = el('h3', 'bbl-reg-section-titre');
          h3.append(section);
          surligner(h3, q);
          bloc.append(h3, conteneur);
          sections.append(bloc);
        });

        const n = liste.length;
        page.hidden = !n;
        vide.hidden = !!n;
        vide.textContent = q ? `Aucun résultat pour « ${inst.query} ».` : 'Aucun règlement pour l’instant.';
        compte.textContent = q ? `${n} article${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''}` : `${parSection.size} sections · ${n} articles`;
        if(LARGE.matches) toc.open = true;
        marquer(false);
      }
      // Le contenu arrive après le chargement : on suit nous-mêmes l'ancre demandée (une seule fois).
      function allerAncre(){
        if(inst.marque || !inst.cible || !racine.isConnected) return;
        racine.classList.add('is-ouvert');
        if(marquer(true)) inst.marque = true;
      }
      function show(e){
        charge.hidden = e !== 'loading';
        erreur.hidden = e !== 'error';
        if(e !== 'data'){ page.hidden = true; vide.hidden = true; }
      }
      async function load(fond){
        if(!fond) show('loading');
        try{
          inst.articles = lireReglements(await BB.gvizTable('sheet=' + encodeURIComponent('REGLEMENTS')));
          ecrireCache(CLE_REG, inst.articles);
          if(regInst !== inst) return;
          show('data'); render();
          maj.textContent = 'Mis à jour à ' + heure();
          allerAncre();
        }catch(err){
          console.error(err);
          if(!fond) show('error');
        }
      }

      let tRecherche = 0;
      input.addEventListener('input', () => {
        clearTimeout(tRecherche); inst.minuteurs.delete(tRecherche);
        const t = tRecherche = setTimeout(() => { inst.minuteurs.delete(t); inst.query = input.value; render(); }, 200);
        inst.minuteurs.add(t);
      });
      reessayer.addEventListener('click', () => load(false));
      // Table des matières : toujours ouverte sur grand écran, repliable sur téléphone.
      sommaire.addEventListener('click', e => { if(LARGE.matches) e.preventDefault(); });

      const cache = lireCache(CLE_REG);
      if(cache){
        inst.articles = cache; show('data'); render();
        maj.textContent = 'Dernières données enregistrées — actualisation en cours…';
        load(true);
      }else await load(false);
      return racine;
    },
    apres(params, n){
      if(!regInst) return;
      requestAnimationFrame(() => {
        const racine = n && n.isConnected ? n : null;
        if(!racine) return;
        // Lien vers un article : livre déjà ouvert à la bonne page.
        const cible = regInst.cible;
        if(!cible) return;
        racine.classList.add('is-ouvert');
        const x = racine.querySelector('#' + CSS.escape('bbl-' + cible.type + '-' + cible.cle));
        if(x){
          racine.querySelectorAll('.is-cible').forEach(y => y.classList.remove('is-cible'));
          x.classList.add('is-cible');
          x.scrollIntoView({ block: 'start' });
          regInst.marque = true;
        }
      });
    },
    quitter(){
      if(regInst){ regInst.minuteurs.forEach(clearTimeout); regInst.minuteurs.clear(); regInst = null; }
    },
  });

  /* =========================================================================
     3. Inscription — affiche « On recrute ! ». La demande se fait connecté par Discord
        sur dg.lnhq.ca/inscription.html (aucun courriel) ; ici, seulement l'état des 32 équipes.
     ========================================================================= */
  const ICONE_DISCORD = svg('0 0 24 24', '<path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18.2 18.2 0 0 0-5.6 0L8.6 3a19.6 19.6 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.8 19.8 0 0 0 6 3l1.3-2.1a12.8 12.8 0 0 1-2-1l.5-.4a14.1 14.1 0 0 0 12.2 0l.5.4a12.8 12.8 0 0 1-2 1l1.3 2.1a19.7 19.7 0 0 0 6-3c.5-5.2-.9-9.7-3.6-13.7ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/>');
  BB.section('inscription', {
    titre: 'Accès DGs',
    sommaire: 'dgs',
    construire(){
      const g = BB.grand('bbl-ins');
      const tete = el('header', 'bbl-ins-tete');
      tete.append(el('h2', 'bbl-ins-titre', 'On recrute !'), el('p', 'bbl-ins-sous', 'DG recherchés'));

      const acces = el('section', 'bbl-ins-bloc bbl-ins-acces');
      const discord = el('a', 'bbl-ins-discord');
      discord.href = 'https://dg.lnhq.ca/inscription.html';
      discord.insertAdjacentHTML('afterbegin', ICONE_DISCORD);
      discord.append(el('span', null, 'S’inscrire avec Discord'));
      acces.append(el('h3', 'bbl-ins-h', 'Demander l’accès'),
        el('p', 'bbl-ins-aide', 'Pour soumettre tes résultats, miser aux enchères et gérer ton équipe, chaque DG doit être inscrit. Connecte-toi avec ton compte Discord et choisis ton équipe : un dirigeant de la ligue approuve ta demande. Aucun courriel n’est demandé.'),
        discord,
        el('p', 'bbl-ins-aide bbl-ins-apres', 'Déjà fait ta demande ? Le même bouton te montre où elle en est.'));

      const bloc = el('section', 'bbl-ins-bloc bbl-ins-equipes-bloc');
      const grille = el('div', 'bbl-ins-equipes');
      grille.append(el('p', 'bbl-ins-attente', 'Chargement des équipes…'));
      const compte = el('p', 'bbl-ins-compte');
      compte.setAttribute('aria-live', 'polite');
      bloc.append(el('h3', 'bbl-ins-h', 'Équipes inscrites'), el('p', 'bbl-ins-aide', 'Vérifie si ton équipe a déjà un DG inscrit.'),
        grille, el('p', 'bbl-ins-legende', '✅ DG approuvé · ⏳ demande en attente · logo pâle : aucun DG inscrit'), compte);

      const cols = el('div', 'bbl-ins-cols');
      cols.append(acces, bloc);
      g.append(tete, cols);

      (async () => {
        let r;
        try{ r = await (await fetch('https://api.lnhq.ca/inscription/equipes', { cache: 'no-store' })).json(); }
        catch(e){ r = { ok: false, erreur: 'reseau' }; }
        if(!r || !r.ok || !Array.isArray(r.equipes)){
          grille.replaceChildren(el('p', 'bbl-ins-attente', 'État des équipes indisponible pour le moment.'));
          return;
        }
        const codes = new Map((window.LNHQ_TEAMS || []).map(t => [t.name, t.code]));
        grille.replaceChildren(...r.equipes.map(eq => {
          const code = eq.code || codes.get(eq.equipe) || '';
          const statut = eq.approuves ? 'inscrit' : eq.attente ? 'en attente' : 'aucun DG inscrit';
          const tuile = el('div', 'bbl-ins-equipe' + (eq.approuves ? ' is-ok' : eq.attente ? ' is-attente' : ''));
          tuile.title = eq.equipe + ' : ' + statut;
          tuile.setAttribute('role', 'img');
          tuile.setAttribute('aria-label', eq.equipe + ', ' + statut);
          tuile.append(BB.logo(code), el('span', 'bbl-ins-code', code));
          if(eq.approuves || eq.attente) tuile.append(el('span', 'bbl-ins-etat', eq.approuves ? '✅' : '⏳'));
          return tuile;
        }));
        const ok = r.equipes.filter(e => e.approuves).length;
        compte.textContent = `${ok} équipe${ok > 1 ? 's' : ''} sur 32 inscrites`;
      })();
      return g;
    },
  });

  /* =========================================================================
     4. LNHQ TV — chaînes Twitch des DG (colonne TWITCH de l'onglet DGs), lues par
        l'API api.lnhq.ca/twitch (mise à jour chaque minute). Une chaîne compte « en direct »
        si elle diffuse avec le tag LNHQ (ou #LNHQ dans le titre).
        Adresse : ?chaine=nom (1 stream) · ?vue=2|4&chaines=a,b (plusieurs streams).
     ========================================================================= */
  const API_TV = 'https://api.lnhq.ca/twitch';
  const RAFRAICHIR_MS = 60 * 1000;
  const MODES = [1, 2, 4];
  const nbFr = new Intl.NumberFormat('fr-CA');
  const ICONES_MODE = {
    1: svg('0 0 18 14', '<rect x="0" y="0" width="18" height="14" rx="2"/>', 'fill="currentColor"'),
    2: svg('0 0 18 14', '<rect x="0" y="0" width="8" height="14" rx="2"/><rect x="10" y="0" width="8" height="14" rx="2"/>', 'fill="currentColor"'),
    4: svg('0 0 18 14', '<rect x="0" y="0" width="8" height="6" rx="1.5"/><rect x="10" y="0" width="8" height="6" rx="1.5"/><rect x="0" y="8" width="8" height="6" rx="1.5"/><rect x="10" y="8" width="8" height="6" rx="1.5"/>', 'fill="currentColor"'),
  };
  const ICONE_PLEIN = svg('0 0 24 24', '<polyline points="4 9 4 4 9 4"/><polyline points="15 4 20 4 20 9"/><polyline points="20 15 20 20 15 20"/><polyline points="9 20 4 20 4 15"/>', 'fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"');

  const enDirect = c => c.live && c.lnhq;
  function depuis(iso){
    const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    return min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0');
  }
  function logoTv(code){
    const i = el('img');
    i.src = code ? 'Logos/' + code + '.png' : 'logo-lnhq.png';
    i.alt = '';
    i.onerror = () => { i.onerror = null; i.src = 'logo-lnhq.png'; };
    return i;
  }
  function iframe(src, titre){
    const f = el('iframe');
    f.src = src; f.title = titre; f.allowFullscreen = true;
    f.setAttribute('allow', 'autoplay; fullscreen');
    return f;
  }
  const lecteurSrc = (chaine, muet) => `https://player.twitch.tv/?channel=${encodeURIComponent(chaine)}&parent=${location.hostname}&autoplay=true&muted=${muet}`;
  const chatSrc = chaine => `https://www.twitch.tv/embed/${encodeURIComponent(chaine)}/chat?parent=${location.hostname}` + (matchMedia('(prefers-color-scheme: dark)').matches ? '&darkpopout' : '');

  let tv = null;   // téléviseur affiché (une instance par ouverture de la feuille)

  function creerTv(params){
    const modeDemande = Number(params.get('vue'));
    let modeInitial = 1;
    if(MODES.includes(modeDemande)) modeInitial = modeDemande;
    else{ try{ const m = Number(localStorage.getItem('lnhqTvMode')); if(MODES.includes(m)) modeInitial = m; }catch(e){} }
    const S = {
      chaines: [], charge: false,
      choisie: (params.get('chaine') || '').toLowerCase(),
      sonActif: false,      // le son n'est activé qu'après un clic (lecture auto avec son bloquée)
      lecteurDe: '',
      mode: modeInitial,
      cases: (params.get('chaines') || '').toLowerCase().split(',').filter(Boolean),
      fermees: new Set(),   // retirées par le spectateur : pas remises automatiquement
      chat: '',             // case dont le clavardage est affiché
      multi: null,          // grille déjà construite (pour ne pas recharger les vidéos)
    };
    let plein = null, minuteur = 0, arrete = false;
    const inst = {};
    const trouver = chaine => S.chaines.find(x => x.chaine === chaine);

    /* ---------- Le meuble : bois, laiton, écran ---------- */
    const racine = el('div', 'bbl-tv');
    const meuble = el('section', 'bbl-tv-meuble');
    meuble.setAttribute('aria-label', 'Téléviseur LNHQ TV');
    const fronton = el('div', 'bbl-tv-fronton');
    const resume = el('span', 'bbl-tv-resume', 'LNHQ TV');
    resume.setAttribute('aria-live', 'polite');
    fronton.append(el('span', 'bbl-tv-plaque', 'LNHQ TV'), resume);
    const ecran = el('div', 'bbl-tv-ecran');
    const panneau = el('div', 'bbl-tv-panneau');
    const modes = el('div', 'bbl-tv-modes');
    modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Nombre de streams affichés');
    MODES.forEach(m => {
      const b = bouton('bbl-tv-touche');
      b.dataset.mode = m; b.title = m === 1 ? '1 stream' : m + ' streams';
      b.insertAdjacentHTML('afterbegin', ICONES_MODE[m]);
      b.append(el('span', null, String(m)));
      b.addEventListener('click', () => changerMode(m));
      modes.append(b);
    });
    const pleinBtn = bouton('bbl-tv-touche bbl-tv-plein-btn');
    pleinBtn.title = 'Plein écran : seulement les vidéos (Échap pour quitter)';
    pleinBtn.insertAdjacentHTML('afterbegin', ICONE_PLEIN);
    pleinBtn.append(el('span', null, 'Plein écran'));
    pleinBtn.addEventListener('click', entrerPleinEcran);
    const etat = el('span', 'bbl-tv-etat');
    const nbChaines = el('span'), maj = el('span');
    etat.append(nbChaines, maj);
    panneau.append(modes, pleinBtn, etat);
    meuble.append(fronton, ecran, panneau);

    /* ---------- L'horaire (feuille épinglée) : listes En direct / Hors ligne ---------- */
    const guide = BB.grand('bbl-tv-guide');
    guide.hidden = true;
    guide.append(el('h2', 'bbl-tv-guide-titre', 'Horaire LNHQ TV'), el('p', 'bbl-tv-guide-sous', 'Les chaînes Twitch des DG · en direct avec le tag #LNHQ'));
    const groupe = (titre, point) => {
      const s = el('section', 'bbl-tv-groupe'), h = el('h3'), n = el('span', 'bbl-tv-compte'), g = el('div', 'bbl-tv-grille');
      if(point) h.append(el('span', 'bbl-tv-point'));
      h.append(titre + ' ', n);
      s.append(h, g);
      return { s, n, g };
    };
    const live = groupe('En direct', true), hors = groupe('Hors ligne', false);
    const aucune = el('p', 'bbl-tv-aucune', 'Aucune chaîne Twitch pour l’instant : ajoute-les dans la colonne TWITCH de l’onglet DGs du classeur.');
    guide.append(live.s, hors.s, aucune);
    racine.append(meuble, guide);

    const vivant = () => !arrete && tv === inst && racine.isConnected;
    function majAdresse(){
      if(BB.ouvert !== 'tv' || !vivant()) return;
      if(S.mode === 1) BB.majParams({ chaine: S.choisie || null });
      else{ const l = S.cases.filter(Boolean); BB.majParams({ vue: S.mode, chaines: l.length ? l.join(',') : null }); }
    }
    function defilerEcran(){ meuble.scrollIntoView({ behavior: defilement(), block: 'start' }); }
    function neige(texte){ const v = el('div', 'bbl-tv-vide bbl-tv-neige'); v.append(el('strong', null, texte)); return v; }

    /* ---------- Mode 2 ou 4 streams ----------
       Les cases vides se remplissent avec les directs #LNHQ les plus regardés. Chaque case
       garde sa place : seule une case qui change est reconstruite. */
    function remplirCases(enLigne){
      const cases = S.cases.slice(0, S.mode).map(c => (trouver(c) ? c : ''));
      while(cases.length < S.mode) cases.push('');
      const libres = enLigne.map(c => c.chaine).filter(c => !cases.includes(c) && !S.fermees.has(c));
      for(let i = 0; i < cases.length && libres.length; i++) if(!cases[i]) cases[i] = libres.shift();
      S.cases = cases;
      if(!cases.includes(S.chat)) S.chat = cases.find(Boolean) || '';
    }
    function caseVide(){
      const v = el('div', 'bbl-tv-case-vide');
      v.append(el('strong', null, 'Case libre'), el('span', null, 'Choisis une chaîne plus bas pour l’afficher ici.'));
      return v;
    }
    function caseStream(chaine){
      const boite = el('div', 'bbl-tv-case');
      boite.dataset.chaine = chaine;
      const tete = el('div', 'bbl-tv-case-tete');
      const nom = bouton('bbl-tv-case-nom');
      nom.title = 'Afficher le clavardage de cette chaîne';
      nom.append(el('span', 'bbl-tv-case-txt'));
      nom.addEventListener('click', () => { S.chat = chaine; render(); });
      const fermer = bouton('bbl-tv-case-fermer', '✕');
      fermer.title = 'Retirer cette chaîne'; fermer.setAttribute('aria-label', 'Retirer la chaîne ' + chaine);
      fermer.addEventListener('click', ev => { ev.stopPropagation(); basculer(chaine); });
      tete.append(logoTv(''), nom, el('span', 'bbl-tv-case-detail'), fermer);
      const lecteur = el('div', 'bbl-tv-lecteur');
      lecteur.append(iframe(lecteurSrc(chaine, true), 'Lecteur Twitch de ' + chaine));
      boite.append(tete, lecteur);
      return boite;
    }
    function renderMulti(enLigne){
      remplirCases(enLigne);
      if(!S.multi || S.multi.mode !== S.mode){
        const scene = el('div', 'bbl-tv-scene avec-chat');
        const grille = el('div', 'bbl-tv-multi mode-' + S.mode);
        const chat = el('div', 'bbl-tv-chat');
        scene.append(grille, chat);
        ecran.replaceChildren(scene);
        S.multi = { mode: S.mode, grille, chat, chatDe: '', places: [] };
        for(let i = 0; i < S.mode; i++){ const v = caseVide(); grille.append(v); S.multi.places.push({ chaine: '', el: v }); }
      }
      const m = S.multi;
      S.cases.forEach((chaine, i) => {
        const place = m.places[i];
        if(place.chaine !== chaine){
          const nouvel = chaine ? caseStream(chaine) : caseVide();
          place.el.replaceWith(nouvel);
          m.places[i] = { chaine, el: nouvel };
        }
        if(!chaine) return;
        // En-tête mis à jour à chaque rafraîchissement (spectateurs, en direct ou non).
        const c = trouver(chaine);
        const tete = m.places[i].el.querySelector('.bbl-tv-case-tete');
        const img = tete.querySelector('img');
        const src = c.code ? 'Logos/' + c.code + '.png' : 'logo-lnhq.png';
        if(img.getAttribute('src') !== src) img.src = src;
        tete.querySelector('.bbl-tv-case-txt').textContent = (c.nom || c.chaine) + (c.equipe ? ' · ' + c.equipe : '');
        tete.querySelector('.bbl-tv-case-detail').textContent = enDirect(c) ? '🔴 ' + nbFr.format(c.spectateurs || 0) : 'Hors ligne';
        m.places[i].el.classList.toggle('is-chat', chaine === S.chat);
        tete.querySelector('.bbl-tv-case-nom').setAttribute('aria-pressed', String(chaine === S.chat));
      });
      if(m.chatDe !== S.chat){
        m.chatDe = S.chat;
        m.chat.replaceChildren(...(S.chat ? [iframe(chatSrc(S.chat), 'Clavardage Twitch de ' + S.chat)] : []));
      }
      m.chat.style.visibility = S.chat ? '' : 'hidden';
      majAdresse();
    }
    // Mode multi : un clic sur une chaîne l'ajoute (case libre, sinon la dernière) ou la retire.
    function basculer(chaine){
      const i = S.cases.indexOf(chaine);
      if(i >= 0){ S.cases[i] = ''; S.fermees.add(chaine); }
      else{
        S.fermees.delete(chaine);
        const libre = S.cases.indexOf('');
        S.cases[libre >= 0 ? libre : S.mode - 1] = chaine;
        S.chat = chaine;
      }
      render();
    }
    function majModes(){ modes.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.mode) === S.mode))); }
    function changerMode(mode){
      if(mode === S.mode) return;
      // On garde la chaîne regardée : elle devient la 1re case (ou la chaîne du mode 1).
      if(mode === 1) S.choisie = S.chat || S.cases.find(Boolean) || S.choisie;
      else if(S.mode === 1 && S.choisie) S.cases = [S.choisie];
      S.mode = mode;
      S.multi = null;
      S.lecteurDe = '';
      try{ localStorage.setItem('lnhqTvMode', String(mode)); }catch(e){}
      if(S.charge) render(); else majModes();
    }

    /* ---------- 1 stream : lecteur + clavardage, reconstruits seulement si la chaîne change ---------- */
    function renderScene(){
      const c = trouver(S.choisie);
      if(!c){
        S.lecteurDe = '';
        const vide = el('div', 'bbl-tv-vide');
        vide.append(logoTv(''), el('strong', null, 'Personne n’est en direct avec le tag #LNHQ pour l’instant.'),
          el('span', null, 'Les directs apparaissent ici automatiquement. Choisis une chaîne plus bas pour voir ses anciennes vidéos.'));
        ecran.replaceChildren(vide);
        return;
      }
      if(S.lecteurDe !== c.chaine){
        S.lecteurDe = c.chaine;
        const scene = el('div', 'bbl-tv-scene avec-chat');
        const lecteur = el('div', 'bbl-tv-lecteur');
        lecteur.append(iframe(lecteurSrc(c.chaine, !S.sonActif), 'Lecteur Twitch de ' + c.chaine));
        const chat = el('div', 'bbl-tv-chat');
        chat.append(iframe(chatSrc(c.chaine), 'Clavardage Twitch de ' + c.chaine));
        scene.append(lecteur, chat);
        ecran.replaceChildren(scene, el('div', 'bbl-tv-infos'));
      }
      // Titre, équipe et spectateurs : mis à jour à chaque rafraîchissement.
      const infos = ecran.querySelector('.bbl-tv-infos');
      const texte = el('div', 'bbl-tv-infos-titre');
      texte.append(el('strong', null, (c.nom || c.chaine) + (c.equipe ? ' · ' + c.equipe : '')),
        el('span', null, enDirect(c) ? `${c.titre || ''}${c.spectateurs != null ? ' — ' + nbFr.format(c.spectateurs) + ' spectateurs' : ''}` : 'Hors ligne — anciennes vidéos de la chaîne'));
      const lien = el('a', 'bbl-tv-lien', 'Ouvrir sur Twitch ↗');
      lien.href = 'https://www.twitch.tv/' + encodeURIComponent(c.chaine);
      lien.target = '_blank'; lien.rel = 'noopener';
      infos.replaceChildren(logoTv(c.code), texte, lien);
    }
    function choisir(chaine){
      if(chaine === S.choisie) return;
      S.choisie = chaine;
      S.sonActif = true;
      render();
      defilerEcran();
    }
    function carte(c){
      const choisie = S.mode === 1 ? c.chaine === S.choisie : S.cases.includes(c.chaine);
      const b = bouton('bbl-tv-carte' + (enDirect(c) ? '' : ' is-hors-ligne') + (choisie ? ' is-choisie' : ''));
      b.setAttribute('aria-pressed', String(choisie));
      const corps = el('span', 'bbl-tv-carte-corps');
      const nom = el('span', 'bbl-tv-carte-nom');
      nom.append(el('span', null, c.nom || c.chaine));
      if(enDirect(c)) nom.append(el('span', 'bbl-tv-badge', 'En direct'));
      else if(c.live) nom.append(el('span', 'bbl-tv-badge is-autre', 'En ligne sans #LNHQ'));
      const detail = enDirect(c)
        ? `${nbFr.format(c.spectateurs || 0)} spectateurs · depuis ${depuis(c.debut)}${c.titre ? ' · ' + c.titre : ''}`
        : [c.equipe, c.dg].filter(Boolean).join(' · ');
      corps.append(nom, el('span', 'bbl-tv-carte-detail', detail));
      b.title = enDirect(c) && c.titre ? c.titre : (c.nom || c.chaine);
      b.append(logoTv(c.code), corps);
      b.addEventListener('click', () => {
        if(S.mode === 1) choisir(c.chaine);
        else{ basculer(c.chaine); defilerEcran(); }
      });
      return b;
    }
    function render(){
      const enLigne = S.chaines.filter(enDirect).sort((a, b) => (b.spectateurs || 0) - (a.spectateurs || 0));
      const horsLigne = S.chaines.filter(c => !enDirect(c)).sort((a, b) => (b.live - a.live) || String(a.equipe || '').localeCompare(String(b.equipe || ''), 'fr'));
      // Par défaut : le direct le plus regardé.
      if(!S.choisie && enLigne.length) S.choisie = enLigne[0].chaine;
      majModes();
      if(S.mode === 1){ S.multi = null; renderScene(); majAdresse(); }
      else renderMulti(enLigne);
      live.g.replaceChildren(...enLigne.map(carte));
      hors.g.replaceChildren(...horsLigne.map(carte));
      live.s.hidden = !enLigne.length;
      hors.s.hidden = !horsLigne.length;
      live.n.textContent = enLigne.length ? '(' + enLigne.length + ')' : '';
      hors.n.textContent = horsLigne.length ? '(' + horsLigne.length + ')' : '';
      aucune.hidden = !!S.chaines.length;
      resume.textContent = enLigne.length ? `🔴 ${enLigne.length} en direct` : 'Personne en direct';
      nbChaines.textContent = `${S.chaines.length} chaîne${S.chaines.length > 1 ? 's' : ''}`;
      // La vidéo en plein écran a disparu (chaîne retirée de la liste) : on sort du plein écran.
      if(plein && !plein.cible.isConnected) sortirPleinEcran();
    }

    const boiteErreur = el('div', 'bbl-tv-vide bbl-tv-erreur');
    const reessayer = bouton('bbl-tv-touche', 'Réessayer');
    reessayer.addEventListener('click', () => load(false));
    boiteErreur.append(el('strong', null, 'Impossible de savoir qui est en direct pour le moment.'), reessayer);
    function show(e){
      if(e === 'data'){ guide.hidden = false; return; }
      guide.hidden = true; S.lecteurDe = ''; S.multi = null;
      ecran.replaceChildren(e === 'loading' ? neige('Réglage de l’antenne…') : boiteErreur);
    }
    async function load(fond){
      if(!fond) show('loading');
      try{
        const rep = await fetch(API_TV, { cache: 'no-store' });
        const d = await rep.json();
        // Sans clés Twitch (ou Twitch indisponible), la liste des chaînes reste affichée, toutes hors ligne.
        if(!d.chaines) throw new Error(d.erreur || 'http_' + rep.status);
        if(arrete) return;
        S.chaines = d.chaines; S.charge = true;
        show('data'); render();
        maj.textContent = d.ok ? 'Mis à jour à ' + heure() : 'Statut des directs indisponible pour le moment';
      }catch(err){
        console.error(err);
        if(!fond && !arrete) show('error');
      }
    }

    /* ---------- Plein écran ----------
       Cible : la grille (2 ou 4 streams) ou le lecteur (1 stream). API plein écran du
       navigateur si elle existe ; sinon (iPhone) la classe couvre l'écran seule. */
    function cibleEcran(){ return S.mode === 1 ? ecran.querySelector('.bbl-tv-lecteur') : (S.multi && S.multi.grille); }
    function entrerPleinEcran(){
      const cible = cibleEcran();
      if(!cible || plein) return;
      const quitter = bouton('bbl-tv-quitter', '✕ Quitter le plein écran');
      quitter.addEventListener('click', sortirPleinEcran);
      cible.append(quitter);
      cible.classList.add('bbl-tv-plein');
      document.body.classList.add('bbl-tv-plein-ouvert');
      plein = { cible, quitter, minuteur: 0 };
      // Bouton « Quitter » visible quelques secondes après chaque mouvement de souris.
      const montrer = () => {
        if(!plein) return;
        cible.classList.add('montre-quitter');
        clearTimeout(plein.minuteur);
        plein.minuteur = setTimeout(() => cible.classList.remove('montre-quitter'), 2500);
      };
      plein.montrer = montrer;
      cible.addEventListener('mousemove', montrer);
      montrer();
      const demande = cible.requestFullscreen || cible.webkitRequestFullscreen;
      if(demande) Promise.resolve(demande.call(cible)).catch(() => {});
      quitter.focus({ preventScroll: true });
    }
    function sortirPleinEcran(){
      if(!plein) return;
      const { cible, quitter, montrer, minuteur: t } = plein;
      plein = null;
      clearTimeout(t);
      cible.classList.remove('bbl-tv-plein', 'montre-quitter');
      cible.removeEventListener('mousemove', montrer);
      quitter.remove();
      document.body.classList.remove('bbl-tv-plein-ouvert');
      const actuel = document.fullscreenElement || document.webkitFullscreenElement;
      if(actuel){ const sortir = document.exitFullscreen || document.webkitExitFullscreen; if(sortir) Promise.resolve(sortir.call(document)).catch(() => {}); }
      if(pleinBtn.isConnected) pleinBtn.focus({ preventScroll: true });
    }
    // Sortie par Échap ou par le navigateur : on enlève aussi la mise en page plein écran.
    const surPleinEcran = () => { if(plein && !(document.fullscreenElement || document.webkitFullscreenElement)) sortirPleinEcran(); };
    // Échap en plein écran (sans l'API) : quitte le plein écran sans fermer la feuille du babillard.
    const surTouche = ev => { if(ev.key === 'Escape' && plein){ ev.stopPropagation(); ev.preventDefault(); sortirPleinEcran(); } };
    const surVisible = () => { if(!vivant()) return inst.arreter(); if(!document.hidden) load(true); };

    inst.racine = racine;
    inst.charger = () => load(false);
    // Démarré une fois la feuille affichée : rafraîchissement aux 60 s et au retour sur l'onglet.
    inst.demarrer = () => {
      if(minuteur || arrete) return;
      minuteur = setInterval(() => { if(!vivant()) return inst.arreter(); if(!document.hidden) load(true); }, RAFRAICHIR_MS);
      document.addEventListener('visibilitychange', surVisible);
      window.addEventListener('keydown', surTouche, true);
      document.addEventListener('fullscreenchange', surPleinEcran);
      document.addEventListener('webkitfullscreenchange', surPleinEcran);
    };
    inst.arreter = () => {
      if(arrete) return;
      arrete = true;
      clearInterval(minuteur); minuteur = 0;
      document.removeEventListener('visibilitychange', surVisible);
      window.removeEventListener('keydown', surTouche, true);
      document.removeEventListener('fullscreenchange', surPleinEcran);
      document.removeEventListener('webkitfullscreenchange', surPleinEcran);
      sortirPleinEcran();
      document.body.classList.remove('bbl-tv-plein-ouvert');
      racine.querySelectorAll('iframe').forEach(f => f.remove());
      if(tv === inst) tv = null;
    };
    majModes();
    return inst;
  }

  BB.section('tv', {
    titre: 'LNHQ TV',
    construire(params){
      if(tv) tv.arreter();
      tv = creerTv(params);
      tv.charger();
      return tv.racine;
    },
    apres(){ if(tv) tv.demarrer(); },
    quitter(){ if(tv) tv.arreter(); },
  });
})();
