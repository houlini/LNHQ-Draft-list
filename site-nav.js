/* =========================================================================
   LNHQ — <site-header> : en-tête + navigation, communs aux 5 pages du site.
   Rendu en DOM léger (pas de Shadow DOM) : les styles viennent de site.css,
   et les scripts de chaque page peuvent continuer à faire
   document.getElementById('sheetTitle' | 'rowCount' | 'lastUpdated' | ...)
   exactement comme avant.

   Attributs :
   - current-page : une page de SECTIONS (ex. "calendrier", "stats", "encheres", "masse")
     ou "accueil" / "tv" : marque l'élément courant et souligne son menu. Absent pour
     les pages d'équipe.
   - current-team : slug de l'équipe active (ex: "boston"), pour marquer
     l'équipe courante dans le menu Équipes. Peut être posé après coup
     (ex: une fois l'URL ?team=... lue) : le composant se met à jour.
   ========================================================================= */
(function(){
  // Archives (lnhq.ca/ancien/) : les liens du menu restent dans les archives ; ailleurs, adresses habituelles.
  const PREFIXE = location.pathname.startsWith('/ancien/') ? 'ancien/' : '';
  const TEAM_BASE_URL = PREFIXE + 'equipe.html?team=';
  // Bouton rouge de l'en-tête : « Soumettre un résultat » (dg.lnhq.ca), la fonction
  // la plus utilisée. « Espace DG » (fin du menu) mène à l'accueil des fonctions des DG.
  const URL_RESULTAT = 'https://dg.lnhq.ca/resultat.html';
  const URL_ESPACE_DG = 'https://dg.lnhq.ca/';
  // [nom affiché, slug de equipe.html, code des fichiers Logos/XXX.png]
  const TEAMS = [
    ['Anaheim', 'anaheim', 'ANA'], ['Boston', 'boston', 'BOS'], ['Buffalo', 'buffalo', 'BUF'],
    ['Calgary', 'calgary', 'CGY'], ['Caroline', 'carolina', 'CAR'], ['Chicago', 'chicago', 'CHI'],
    ['Colorado', 'colorado', 'COL'], ['Columbus', 'columbus', 'CBJ'], ['Dallas', 'dallas', 'DAL'],
    ['Detroit', 'detroit', 'DET'], ['Edmonton', 'edmonton', 'EDM'], ['Floride', 'florida', 'FLA'],
    ['Los Angeles', 'los-angeles', 'LAK'], ['Minnesota', 'minnesota', 'MIN'], ['Montréal', 'montreal', 'MTL'],
    ['Nashville', 'nashville', 'NSH'], ['New Jersey', 'new-jersey', 'NJD'], ['NY Islanders', 'ny-islanders', 'NYI'],
    ['NY Rangers', 'ny-rangers', 'NYR'], ['Ottawa', 'ottawa', 'OTT'], ['Philadelphie', 'philadelphia', 'PHI'],
    ['Pittsburgh', 'pittsburgh', 'PIT'], ['San Jose', 'san-jose', 'SJS'], ['Seattle', 'seattle', 'SEA'],
    ['St. Louis', 'st-louis', 'STL'], ['Tampa Bay', 'tampa-bay', 'TBL'], ['Toronto', 'toronto', 'TOR'],
    ['Utah', 'utah', 'UTA'], ['Vancouver', 'vancouver', 'VAN'], ['Vegas', 'vegas', 'VGK'],
    ['Washington', 'washington', 'WSH'], ['Winnipeg', 'winnipeg', 'WPG'],
  ];
  window.LNHQ_TEAMS = Object.freeze(TEAMS.map(([name, slug, code]) => Object.freeze({ name, slug, code })));

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c => ({
      '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
    }[c]));
  }

  // Un item de menu : lien normal, ou <span> non cliquable pour la page courante.
  function menuItem(label, href, isCurrent){
    return isCurrent
      ? `<span class="nav-dropdown-current" aria-current="page">${escapeHtml(label)}</span>`
      : `<a href="${/^https?:/.test(href) || !PREFIXE ? href : PREFIXE + href.replace(/^\.\//, '')}">${escapeHtml(label)}</a>`;
  }

  /* Menus déroulants : [titre, [[libellé, adresse, current-page], ...]].
     L'accueil EST le fil des annonces : pas de bouton « Accueil » séparé (le logo y mène aussi). */
  const SECTIONS = [
    ['Nouvelles', [
      ['Annonces', './?fil=annonces', 'accueil'],
      ['Nouvelles', './?fil=nouvelles'],
      ['Transactions', './?fil=transactions'],
    ]],
    ['Saison', [
      ['Calendrier', 'calendrier.html', 'calendrier'],
      ['Résultats', 'resultats.html', 'resultats'],
      ['Classement', 'classement.html', 'classement'],
      ['Stats des joueurs', 'stats.html', 'stats'],
      ['Stats d’équipe', 'stats-equipes.html', 'stats-equipes'],
    ]],
    ['Marché', [
      ['Agents libres', 'joueurs.html', 'joueurs'],
      ['Enchères', 'encheres.html', 'encheres'],
      ['Proposer une transaction (DG)', 'https://dg.lnhq.ca/transactions.html'],
      ['Draft 2026', 'ordre.html', 'ordre'],
    ]],
    ['Ligue', [
      ['Masse salariale', 'masse.html', 'masse'],
      ['DGs', 'dgs.html', 'dgs'],
      ['Règlements', 'reglements.html', 'reglements'],
      ['Inscription DG', 'inscription.html', 'inscription'],
    ]],
  ];
  const CARET = '<svg class="nav-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
  // Un menu déroulant ; son bouton est souligné quand la page courante en fait partie.
  function sousMenu(titre, items, currentPage){
    const ici = items.some(([, , page]) => page && page === currentPage);
    return `
            <div class="nav-item">
              <button class="nav-btn${ici ? ' is-section' : ''}" aria-haspopup="true" aria-expanded="false">
                <span>${escapeHtml(titre)}</span>${CARET}
              </button>
              <div class="nav-dropdown" hidden>
                ${items.map(([libelle, href, page]) => menuItem(libelle, href, !!page && page === currentPage && page !== 'accueil')).join('')}
              </div>
            </div>`;
  }

  class SiteHeader extends HTMLElement{
    static get observedAttributes(){ return ['current-page', 'current-team']; }

    connectedCallback(){
      if(!this.hasAttribute('role')) this.setAttribute('role', 'banner');
      this.render();
      if(!this._docListenersWired){
        this._docListenersWired = true;
        document.addEventListener('click', () => this._closeAllDropdowns());
        document.addEventListener('keydown', e => {
          if(e.key === 'Escape') this._closeAllDropdowns();
        });
      }
    }

    attributeChangedCallback(){
      if(!this.isConnected) return;
      // Une fois construit, on ne reconstruit plus tout le header (ça détruirait
      // #sheetTitle/#rowCount/#lastUpdated que le script de la page a déjà mis en
      // cache par getElementById) : on met juste à jour le menu Équipes.
      if(this._built) this._updateTeamsDropdown();
      else this.render();
    }

    render(){
      const currentPage = this.getAttribute('current-page') || '';
      const currentTeam = this.getAttribute('current-team') || '';

      const teamsHtml = TEAMS.map(([name, slug]) =>
        menuItem(name, TEAM_BASE_URL + slug, slug === currentTeam)
      ).join('');

      this.innerHTML = `
        <div class="header-row">
          <a class="brand" href="${PREFIXE || './'}">
            <img class="brand-logo" src="logo-lnhq.png" alt="LNHQ">
            <h1 class="app-title" id="sheetTitle">Tableau de bord</h1>
          </a>
          <img class="entete-saison" src="bandeau-centre.jpg" alt="Saison 2026-2027">
          <a class="alerte-dg" href="${URL_RESULTAT}" title="Soumettre le résultat d'un match"><svg class="alerte-dg-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span class="alerte-dg-long">Soumettre un résultat</span><span class="alerte-dg-court">Résultat</span></a>
          <nav class="site-nav" id="siteNav">
            ${SECTIONS.slice(0, 2).map(([titre, items]) => sousMenu(titre, items, currentPage)).join('')}
            <div class="nav-item">
              <button class="nav-btn${currentTeam ? ' is-section' : ''}" aria-haspopup="true" aria-expanded="false">
                <span>Équipes</span>${CARET}
              </button>
              <div class="nav-dropdown teams-grid" id="teamsDropdown" hidden>${teamsHtml}</div>
            </div>
            ${SECTIONS.slice(2).map(([titre, items]) => sousMenu(titre, items, currentPage)).join('')}
            <a class="nav-btn" href="${PREFIXE}tv.html"${currentPage === 'tv' ? ' aria-current="page"' : ''}><span>TV</span></a>
            <a class="nav-btn nav-dg" href="${URL_ESPACE_DG}"><span>Espace DG</span></a>
          </nav>
        </div>
        <div class="meta-row">
          <span id="rowCount" aria-live="polite"></span>
          <span id="lastUpdated"></span>
        </div>
      `;
      this.querySelectorAll('.nav-item').forEach(item => {
        const btn = item.querySelector(':scope > .nav-btn');
        const menu = item.querySelector(':scope > .nav-dropdown');
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const willOpen = menu.hidden;
          this._closeAllDropdowns();
          if(willOpen){ menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
        });
      });
      this._built = true;
    }

    // Ne touche qu'au contenu du menu Équipes, pour ne jamais détruire les
    // éléments (#sheetTitle, #rowCount, #lastUpdated...) que le script de la
    // page a pu référencer par getElementById avant ce changement d'attribut.
    _updateTeamsDropdown(){
      const currentTeam = this.getAttribute('current-team') || '';
      const dropdown = this.querySelector('#teamsDropdown');
      if(!dropdown) return;
      dropdown.innerHTML = TEAMS.map(([name, slug]) =>
        menuItem(name, TEAM_BASE_URL + slug, slug === currentTeam)
      ).join('');
    }

    _closeAllDropdowns(){
      this.querySelectorAll('.nav-dropdown').forEach(m => { m.hidden = true; });
      this.querySelectorAll('.nav-item > .nav-btn').forEach(b => b.setAttribute('aria-expanded', 'false'));
    }
  }

  customElements.define('site-header', SiteHeader);
})();
