/* =========================================================
   L'ACCESSIBLE 69 — MAQUETTE v3
   Tout le site : vitrine, recherche, fiche, panier, commande,
   suivi, informations légales et espace de gestion.
   Aucune dépendance, aucun serveur : tourne hors ligne.
   Les réglages viennent de config.js ; les commandes, avis et
   modifications sont conservés dans le navigateur.
   ========================================================= */
(function () {
  'use strict';

  var C = (typeof BOUTIQUE !== 'undefined' && BOUTIQUE) ? BOUTIQUE : {};
  var CLES = {
    panier:    'l69v3.panier',
    commandes: 'l69v3.commandes',
    mesRefs:   'l69v3.mesRefs',
    avis:      'l69v3.avis',
    avisBase:  'l69v3.avisBase',
    stock:     'l69v3.stock',
    demandes:  'l69v3.demandes',
    theme:     'l69v3.theme',
    livreurs:  'l69v3.livreurs',
    tournees:  'l69v3.tournees',
    sessionLivreur: 'l69v3.sessionLivreur'
  };
  var QTE_MAX = 5;

  /* -------------------------------------------------------
     Outils
     ------------------------------------------------------- */
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function euros(n) { return Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }); }
  function nombre(n) { return Number(n).toFixed(1).replace('.', ','); }
  function pluriel(n, mot, mots) { return n + ' ' + (n > 1 ? (mots || mot + 's') : mot); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Si le navigateur refuse le stockage (navigation privée…), on garde
     tout en mémoire : la démonstration continue de fonctionner. */
  var memoire = {};
  function lire(cle, defaut) {
    try {
      var v = localStorage.getItem(cle);
      if (v !== null) return JSON.parse(v);
    } catch (e) {}
    return memoire.hasOwnProperty(cle) ? JSON.parse(memoire[cle]) : defaut;
  }
  function ecrire(cle, valeur) {
    memoire[cle] = JSON.stringify(valeur);
    try { localStorage.setItem(cle, memoire[cle]); } catch (e) {}
  }
  function dateLisible(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) +
           ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function sansAccents(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function emailValide(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function chiffresDe(ref) { return String(ref).replace(/\D/g, ''); }

  /* -------------------------------------------------------
     Thème : une seule variable pilote toute la charte
     ------------------------------------------------------- */
  function themeActif() {
    var t = lire(CLES.theme, C.theme);
    return (C.palettes || {})[t] ? t : C.theme;
  }
  function appliquerTheme(nom) {
    var p = (C.palettes || {})[nom];
    if (!p) return;
    var r = document.documentElement.style;
    r.setProperty('--fond', p.fond);
    r.setProperty('--fond-2', p.fond2);
    r.setProperty('--carte', p.carte);
    r.setProperty('--texte', p.texte);
    r.setProperty('--doux', p.doux);
    r.setProperty('--accent', p.accent);
    r.setProperty('--accent-texte', p.accentTexte);
    $('meta[name="theme-color"]').setAttribute('content', p.fond);
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='" +
      p.fond + "'/><text x='32' y='45' font-family='Impact,sans-serif' font-size='36' text-anchor='middle' fill='" +
      p.accent + "'>69</text></svg>";
    $('#favicon').setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(svg));
  }

  /* -------------------------------------------------------
     Catalogue (config.js + modifications faites en gestion)
     ------------------------------------------------------- */
  var CATALOGUE = [];
  function chargerCatalogue() {
    var modifs = lire(CLES.stock, {}) || {};
    CATALOGUE = (C.produits || []).map(function (p) {
      var copie = {}, k;
      for (k in p) copie[k] = p[k];
      for (k in (modifs[p.id] || {})) copie[k] = modifs[p.id][k];
      return copie;
    });
  }
  function produitDe(id) {
    for (var i = 0; i < CATALOGUE.length; i++) if (CATALOGUE[i].id === id) return CATALOGUE[i];
    return null;
  }
  function taillesDispo(p) { return p.tailles.filter(function (t) { return p.indispo.indexOf(t) === -1; }); }
  function enRupture(p) { return taillesDispo(p).length === 0; }
  function prixDe(p) { return p.promo != null ? p.promo : p.prix; }
  function photoDe(p, coloris) {
    var i = p.coloris && coloris ? p.coloris.indexOf(coloris) : 0;
    return 'photos/' + p.photos[Math.max(0, i)];
  }
  function nomComplet(p) { return p.marque + ' ' + p.nom; }
  function unique(liste) {
    return liste.filter(function (v, i) { return liste.indexOf(v) === i; });
  }
  var ORDRE_LETTRES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  function valeurTaille(t) {
    if (ORDRE_LETTRES.indexOf(t) !== -1) return 1000 + ORDRE_LETTRES.indexOf(t);
    var parts = String(t).split(' ');
    var v = parseFloat(parts[0]);
    if (parts[1]) { var f = parts[1].split('/'); v += f[0] / f[1]; }
    return v;
  }
  function libelleTaille(t) { return t.replace('.', ','); }
  function libelleArticle(a) {
    return 'Taille ' + libelleTaille(a.taille) + (a.coloris ? ' · ' + a.coloris : '');
  }
  function prixHTML(p) {
    return (p.promo != null ? '<del><span class="sr">Ancien prix </span>' + euros(p.prix) + '</del>' : '') +
           '<span>' + euros(prixDe(p)) + '</span>';
  }

  /* -------------------------------------------------------
     Fenêtres (panier, fiche, recherche) : focus et clavier
     ------------------------------------------------------- */
  var pile = [];
  var FOND = ['#evite', '.demo-bar', '#header', '#contenu', '#infos'];
  function figer(oui) {
    FOND.forEach(function (s) { var el = $(s); if (el) el.inert = oui; });
    document.body.style.overflow = oui ? 'hidden' : '';
  }
  function ouvrirDialogue(el, cible) {
    if (el.hidden) pile.push({ el: el, retour: document.activeElement });
    el.hidden = false;
    figer(true);
    var f = cible || $('[role="dialog"] button, [role="dialog"] input', el);
    if (f) f.focus({ preventScroll: true });
  }
  function fermerDialogue(el) {
    if (el.hidden) return;
    el.hidden = true;
    var retour = null;
    pile = pile.filter(function (x) {
      if (x.el === el) { retour = x.retour; return false; }
      return true;
    });
    if (!pile.length) figer(false);
    if (retour && document.contains(retour) && retour.offsetParent !== null) retour.focus({ preventScroll: true });
  }

  /* -------------------------------------------------------
     Panier
     ------------------------------------------------------- */
  var panier = [];
  function chargerPanier() {
    var brut = lire(CLES.panier, []) || [];
    var garde = brut.filter(function (a) {
      var p = produitDe(a.id);
      return p && taillesDispo(p).indexOf(a.taille) !== -1;
    });
    var retires = brut.length - garde.length;
    panier = garde;
    ecrire(CLES.panier, panier);
    return retires;
  }
  function totalPanier() {
    return Math.round(panier.reduce(function (s, a) {
      var p = produitDe(a.id);
      return s + (p ? prixDe(p) * a.qte : 0);
    }, 0) * 100) / 100;
  }
  function poidsPanier() {
    return panier.reduce(function (s, a) {
      var p = produitDe(a.id);
      return s + (p ? (p.poids || 1) * a.qte : 0);
    }, 0);
  }
  function fraisLivraison(sous) {
    return sous >= C.livraison.gratuiteAPartirDe ? 0 : C.livraison.frais;
  }
  /* Frais d'envoi : on cherche la tranche du poids total */
  function fraisEnvoi(zoneCle, poids) {
    var zones = (C.envoi && C.envoi.zones) || [];
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].cle !== zoneCle) continue;
      var tr = zones[i].tranches;
      for (var j = 0; j < tr.length; j++) if (poids <= tr[j].jusqua) return tr[j].prix;
      return tr[tr.length - 1].prix;
    }
    return 0;
  }
  function majPanier() {
    var n = panier.reduce(function (s, a) { return s + a.qte; }, 0);
    var pastille = $('#panierCount');
    pastille.textContent = n;
    pastille.hidden = n === 0;
    $('#btnPanier').setAttribute('aria-label', 'Panier, ' + pluriel(n, 'article'));
    $('#drawerCount').textContent = n;
    ecrire(CLES.panier, panier);
    rendrePanier();
  }
  function ajouterAuPanier(id, taille, coloris, qte) {
    var p = produitDe(id);
    if (!p) return;
    var a = panier.filter(function (x) {
      return x.id === id && x.taille === taille && x.coloris === coloris;
    })[0];
    if (!a) { a = { id: id, taille: taille, coloris: coloris, qte: 0 }; panier.push(a); }
    var voulu = a.qte + qte;
    a.qte = Math.min(QTE_MAX, voulu);
    majPanier();
    toast(voulu > QTE_MAX ? 'Maximum ' + QTE_MAX + ' par article'
                          : p.nom + ' — taille ' + libelleTaille(taille) + ' ajoutée');
  }

  function rendrePanier() {
    var corps = $('#drawerBody');
    if (!panier.length) {
      corps.innerHTML = '<div class="panier-vide"><b>Votre panier est vide</b>' +
        '<p>Parcourez le catalogue et choisissez votre taille.</p>' +
        '<a class="btn btn--accent btn--sm" href="#catalogue" data-close>Voir le catalogue</a></div>';
      $('#drawerFoot').hidden = true;
      return;
    }
    corps.innerHTML = panier.map(function (a, i) {
      var p = produitDe(a.id);
      var nom = esc(p.nom + ', ' + libelleArticle(a));
      return '<div class="panier-ligne">' +
        '<span class="panier-ligne__img"><img src="' + photoDe(p, a.coloris) + '" alt=""></span>' +
        '<span class="panier-ligne__txt">' +
          '<b class="panier-ligne__nom">' + esc(nomComplet(p)) + '</b>' +
          '<small class="panier-ligne__meta">' + esc(libelleArticle(a)) + '</small>' +
          '<span class="qte">' +
            '<button type="button" data-moins="' + i + '" aria-label="Retirer un : ' + nom + '">−</button>' +
            '<span>' + a.qte + '</span>' +
            '<button type="button" data-plus="' + i + '" aria-label="Ajouter un : ' + nom + '"' +
              (a.qte >= QTE_MAX ? ' disabled' : '') + '>+</button>' +
            '<button type="button" class="qte__suppr" data-oter="' + i + '" aria-label="Supprimer : ' + nom + '">Supprimer</button>' +
          '</span>' +
        '</span>' +
        '<b class="panier-ligne__prix">' + euros(prixDe(p) * a.qte) + '</b>' +
      '</div>';
    }).join('');

    var sous = totalPanier();
    var frais = fraisLivraison(sous);
    $('#drawerSousTotal').textContent = euros(sous);
    $('#drawerLivraison').textContent = frais === 0 ? 'Offerte' : euros(frais);
    $('#drawerTotal').textContent = euros(sous + frais);
    $('#drawerFoot').hidden = false;

    var seuil = C.livraison.gratuiteAPartirDe;
    var msg;
    if (sous < C.livraison.minimum) msg = 'Commande minimum ' + euros(C.livraison.minimum) + '.';
    else if (sous < seuil) msg = 'Plus que ' + euros(seuil - sous) + ' pour la livraison offerte à Lyon.';
    else msg = 'Livraison offerte à Lyon et alentours.';
    $('#drawerNote').innerHTML =
      '<span class="jauge" aria-hidden="true"><i style="width:' + Math.min(100, sous / seuil * 100) + '%"></i></span>' +
      esc(msg) + '<br>Envoi de colis : frais calculés à l\'étape suivante.';
  }

  $('#drawerBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-plus], [data-moins], [data-oter]');
    if (!b) return;
    var attr = b.hasAttribute('data-plus') ? 'data-plus' : b.hasAttribute('data-moins') ? 'data-moins' : 'data-oter';
    var i = Number(b.getAttribute(attr));
    var a = panier[i];
    if (!a) return;
    if (attr === 'data-plus') a.qte = Math.min(QTE_MAX, a.qte + 1);
    if (attr === 'data-moins') a.qte -= 1;
    if (attr === 'data-oter' || a.qte <= 0) panier.splice(i, 1);
    majPanier();
    var suite = $('#drawerBody [' + attr + '="' + i + '"]:not(:disabled)') || $('#drawer .drawer__head button');
    suite.focus();
  });

  function ouvrirPanier() { rendrePanier(); ouvrirDialogue($('#drawer'), $('#drawer .drawer__head button')); }
  function fermerPanier() { fermerDialogue($('#drawer')); }
  $('#btnPanier').addEventListener('click', ouvrirPanier);
  $('#drawer').addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) fermerPanier();
  });
  $('#btnCheckout').addEventListener('click', function () {
    if (totalPanier() < C.livraison.minimum) {
      toast('Commande minimum ' + euros(C.livraison.minimum));
      return;
    }
    fermerPanier();
    location.hash = '#/commande';
  });

  /* -------------------------------------------------------
     Vitrine : filtres et grille
     ------------------------------------------------------- */
  var filtre = { rayon: 'Tous', marque: '', taille: '' };
  var tri = 'reco';

  function rendreFiltres() {
    var rayons = ['Tous'].concat(unique(CATALOGUE.map(function (p) { return p.rayon; })));
    $('#filtersRayon').innerHTML = rayons.map(function (r) {
      var on = r === filtre.rayon;
      return '<button class="chip' + (on ? ' actif' : '') + '" type="button" aria-pressed="' + on +
             '" data-rayon="' + esc(r) + '">' + esc(r) + '</button>';
    }).join('');

    function options(liste, valeur, libelle, vide) {
      return '<option value="">' + vide + '</option>' + liste.map(function (v) {
        return '<option value="' + esc(v) + '"' + (v === valeur ? ' selected' : '') + '>' +
               esc(libelle(v)) + '</option>';
      }).join('');
    }
    var marques = unique(CATALOGUE.map(function (p) { return p.marque; })).sort();
    $('#fMarque').innerHTML = options(marques, filtre.marque, function (v) { return v; }, 'Toutes');
    var tailles = [];
    CATALOGUE.forEach(function (p) { tailles = tailles.concat(taillesDispo(p)); });
    tailles = unique(tailles).sort(function (a, b) { return valeurTaille(a) - valeurTaille(b); });
    $('#fTaille').innerHTML = options(tailles, filtre.taille, libelleTaille, 'Toutes');
  }

  function listeFiltree() {
    var l = CATALOGUE.filter(function (p) {
      return (filtre.rayon === 'Tous' || p.rayon === filtre.rayon) &&
             (!filtre.marque || p.marque === filtre.marque) &&
             (!filtre.taille || taillesDispo(p).indexOf(filtre.taille) !== -1);
    });
    if (tri === 'prix-asc')  l.sort(function (a, b) { return prixDe(a) - prixDe(b); });
    if (tri === 'prix-desc') l.sort(function (a, b) { return prixDe(b) - prixDe(a); });
    if (tri === 'nom')       l.sort(function (a, b) { return nomComplet(a).localeCompare(nomComplet(b), 'fr'); });
    if (tri === 'nouveau')   l.sort(function (a, b) { return (b.nouveau ? 1 : 0) - (a.nouveau ? 1 : 0); });
    if (tri === 'reco')      l.sort(function (a, b) { return enRupture(a) - enRupture(b); });
    return l;
  }

  function carte(p) {
    var tags = '';
    if (enRupture(p)) tags += '<span class="tag tag--out">Épuisé</span>';
    else if (p.nouveau) tags += '<span class="tag tag--new">Nouveau</span>';
    if (p.promo != null) tags += '<span class="tag tag--promo">−' + Math.round((1 - p.promo / p.prix) * 100) + ' %</span>';
    var n = taillesDispo(p).length;
    return '<article class="card">' +
      '<a class="card__lien" href="#/produit/' + esc(p.id) + '">' +
        '<span class="card__media">' +
          '<img src="photos/' + esc(p.photos[0]) + '" alt="" loading="lazy" width="1000" height="1000">' +
          '<span class="card__tags">' + tags + '</span>' +
          '<span class="card__quick' + (n ? '' : ' est-off') + '" aria-hidden="true">' +
            (n ? 'Aperçu rapide' : 'Être prévenu') + '</span>' +
        '</span>' +
        '<span class="card__infos">' +
          '<span class="card__marque">' + esc(p.marque) + '</span>' +
          '<span class="card__nom">' + esc(p.nom) + '</span>' +
          '<span class="card__bas">' +
            '<span class="card__prix">' + prixHTML(p) + '</span>' +
            '<span class="card__tailles">' + (n ? pluriel(n, 'taille') : 'Épuisé') + '</span>' +
          '</span>' +
        '</span>' +
      '</a>' +
    '</article>';
  }

  function rendreGrille() {
    var liste = listeFiltree();
    $('#grid').innerHTML = liste.map(carte).join('');
    $('#prodCount').textContent = pluriel(liste.length, 'référence');
    $('#gridEmpty').hidden = liste.length > 0;
    $('#fEffacer').hidden = filtre.rayon === 'Tous' && !filtre.marque && !filtre.taille;
    var enStock = CATALOGUE.filter(function (p) { return !enRupture(p); }).length;
    $('#heroBadge').innerHTML = enStock + (enStock > 1 ? ' modèles' : ' modèle') + '<br>en stock';
  }

  $('#filtersRayon').addEventListener('click', function (e) {
    var b = e.target.closest('[data-rayon]');
    if (!b) return;
    filtre.rayon = b.getAttribute('data-rayon');
    rendreFiltres();
    rendreGrille();
    $('#filtersRayon .actif').focus();
  });
  $('#fMarque').addEventListener('change', function (e) { filtre.marque = e.target.value; rendreGrille(); });
  $('#fTaille').addEventListener('change', function (e) { filtre.taille = e.target.value; rendreGrille(); });
  $('#tri').addEventListener('change', function (e) { tri = e.target.value; rendreGrille(); });
  $('#fEffacer').addEventListener('click', function () {
    filtre = { rayon: 'Tous', marque: '', taille: '' };
    rendreFiltres();
    rendreGrille();
  });

  /* -------------------------------------------------------
     Recherche instantanée
     ------------------------------------------------------- */
  function chercher(q) {
    var mots = sansAccents(q).replace(/,/g, '.').split(/\s+/).filter(Boolean);
    return CATALOGUE.filter(function (p) {
      var texte = sansAccents([p.marque, p.nom, p.rayon, p.couleur, (p.coloris || []).join(' ')].join(' '));
      var tailles = taillesDispo(p).map(sansAccents);
      return mots.every(function (m) {
        if (/^(\d{2}(\.5)?|xs|s|m|l|xl|xxl)$/.test(m)) return tailles.indexOf(m) !== -1;
        return texte.indexOf(m) !== -1;
      });
    });
  }
  function rendreRecherche() {
    var q = $('#rechercheChamp').value.trim();
    var l = q ? chercher(q) : CATALOGUE;
    $('#rechercheEtat').textContent = !q ? 'Essayez « Salomon », « gris » ou une pointure comme « 42 ».'
      : l.length ? pluriel(l.length, 'résultat')
      : 'Aucun résultat pour « ' + q + ' ». Essayez une marque, une couleur ou une autre taille.';
    $('#rechercheListe').innerHTML = l.map(function (p) {
      return '<li><a href="#/produit/' + esc(p.id) + '">' +
        '<img src="photos/' + esc(p.photos[0]) + '" alt="">' +
        '<span><b>' + esc(nomComplet(p)) + '</b><small>' + esc(p.rayon + ' · ' + p.couleur) +
          (enRupture(p) ? ' · Épuisé' : '') + '</small></span>' +
        '<em>' + euros(prixDe(p)) + '</em></a></li>';
    }).join('');
  }
  $('#btnSearch').addEventListener('click', function () {
    $('#rechercheChamp').value = '';
    rendreRecherche();
    ouvrirDialogue($('#recherche'), $('#rechercheChamp'));
  });
  $('#rechercheChamp').addEventListener('input', rendreRecherche);
  $('#recherche').addEventListener('click', function (e) {
    if (e.target.closest('[data-close], a')) fermerDialogue($('#recherche'));
  });

  /* -------------------------------------------------------
     Fiche produit
     ------------------------------------------------------- */
  var fiche = null;

  function similaires(p) {
    return CATALOGUE.filter(function (x) { return x.id !== p.id && !enRupture(x); })
      .sort(function (a, b) {
        function ecart(x) {
          return (x.guide === p.guide ? 0 : 1000) + (x.rayon === p.rayon ? 0 : 100) +
                 Math.abs(prixDe(x) - prixDe(p));
        }
        return ecart(a) - ecart(b);
      }).slice(0, 3);
  }

  function guideHTML(p) {
    var g = (C.guides || {})[p.guide];
    if (!g) return '';
    return '<details class="guide" id="ficheGuide"><summary>' + esc(g.titre) + '</summary>' +
      '<p>' + esc(g.aide) + '</p>' +
      '<table><thead><tr><th scope="col">' + esc(g.colonnes[0]) + '</th><th scope="col">' + esc(g.colonnes[1]) +
      '</th></tr></thead><tbody>' + g.lignes.map(function (l) {
        return '<tr><td>' + esc(l[0]) + '</td><td>' + esc(l[1]) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p><small>Repères indicatifs : chaque marque a ses variations. En cas de doute, passez en boutique.</small></p></details>';
  }

  function ouvrirFiche(id) {
    var p = produitDe(id);
    if (!p) return false;
    fiche = { produit: p, photo: 0, taille: null, qte: 1, coloris: p.coloris ? p.coloris[0] : null };
    var rupture = enRupture(p);

    var vignettes = p.photos.length < 2 ? '' : p.photos.map(function (ph, i) {
      return '<button class="fiche__vignette' + (i === 0 ? ' actif' : '') + '" type="button" data-photo="' + i +
             '" aria-pressed="' + (i === 0) + '" aria-label="' +
             esc(p.coloris ? 'Coloris ' + p.coloris[i] : 'Photo ' + (i + 1)) + '">' +
             '<img src="photos/' + esc(ph) + '" alt=""></button>';
    }).join('');

    var tailles = p.tailles.map(function (t) {
      var off = p.indispo.indexOf(t) !== -1;
      return '<button class="taille' + (off ? ' indispo' : '') + '" type="button" data-taille="' + esc(t) + '"' +
             (off ? ' aria-label="Taille ' + esc(libelleTaille(t)) + ' épuisée, être prévenu"' : ' aria-pressed="false"') +
             '>' + esc(libelleTaille(t)) + '</button>';
    }).join('');

    var autres = similaires(p).map(carte).join('');
    var envoiMin = fraisEnvoi('france', p.poids || 1);

    $('#modalGrid').innerHTML =
      '<div class="fiche__galerie">' +
        '<figure class="fiche__vue"><img id="ficheVue" src="photos/' + esc(p.photos[0]) + '" alt="' +
          esc(nomComplet(p) + ', ' + p.couleur) + '"></figure>' +
        '<div class="fiche__vignettes">' + vignettes + '</div>' +
      '</div>' +
      '<div class="fiche__infos">' +
        '<span class="fiche__marque">' + esc(p.marque) + ' · ' + esc(p.rayon) + '</span>' +
        '<h2 class="fiche__nom" id="ficheTitre">' + esc(p.nom) + '</h2>' +
        '<span class="fiche__couleur" id="ficheCouleur">' + esc(p.coloris ? 'Coloris : ' + p.coloris[0] : p.couleur) + '</span>' +
        '<div class="fiche__prix">' + prixHTML(p) + '<small>TTC</small></div>' +
        '<span class="fiche__label">Taille · ' + esc(p.taillesConseil || '') + '</span>' +
        (rupture ? '<p class="fiche__rupture">Épuisé. Touchez votre taille pour être prévenu.</p>' : '') +
        '<div class="fiche__tailles" id="ficheTailles" role="group" aria-label="Choisir une taille">' + tailles + '</div>' +
        '<form class="alerte" id="ficheAlerte" novalidate hidden>' +
          '<label for="alerteMail" id="alerteTexte"></label>' +
          '<div><input id="alerteMail" type="email" autocomplete="email" placeholder="votre@email.fr">' +
          '<button class="btn btn--accent btn--sm" type="submit">Prévenez-moi</button></div>' +
          '<p class="form__note" role="alert" id="alerteErreur" hidden></p>' +
        '</form>' +
        guideHTML(p) +
        (rupture ? '' :
          '<span class="fiche__label">Quantité</span>' +
          '<div class="qte qte--fiche">' +
            '<button type="button" data-q="-1" aria-label="Diminuer la quantité">−</button>' +
            '<span id="ficheQteVal" aria-live="polite">1</span>' +
            '<button type="button" data-q="1" aria-label="Augmenter la quantité">+</button>' +
          '</div>' +
          '<div class="fiche__actions">' +
            '<button class="btn btn--accent btn--block" type="button" id="ficheAjouter">' +
              'Ajouter au panier — <span id="ficheTotal">' + euros(prixDe(p)) + '</span></button>' +
          '</div>') +
        '<ul class="fiche__atouts">' +
          '<li class="fiche__atout"><i aria-hidden="true">✓</i>Lyon : 48 h, ' + euros(C.livraison.frais) +
            ', offerte dès ' + euros(C.livraison.gratuiteAPartirDe) + '</li>' +
          '<li class="fiche__atout"><i aria-hidden="true">✓</i>Envoi en France dès ' + euros(envoiMin) + '</li>' +
          '<li class="fiche__atout"><i aria-hidden="true">✓</i><a href="#/infos/retours">' + C.retour.jours + ' jours pour changer d\'avis</a></li>' +
          '<li class="fiche__atout"><i aria-hidden="true">✓</i><a href="#/infos/authenticite">Contrôle d\'authenticité avant envoi</a></li>' +
        '</ul>' +
        '<p class="fiche__desc">' + esc(p.description) + '</p>' +
      '</div>' +
      (autres ? '<div class="fiche__similaires"><h3>Vous aimerez aussi</h3><div class="grid grid--mini">' + autres + '</div></div>' : '');

    var modale = $('#modal');
    ouvrirDialogue(modale, $('.modal__close', modale));
    $('.modal__panel', modale).scrollTop = 0;
    return true;
  }

  /* La fiche a sa propre adresse : le bouton « retour » du téléphone la ferme. */
  var ficheDepuisSite = false;
  function quitterFiche() {
    if (ficheDepuisSite) history.back();
    else location.replace('#/');
  }

  function choisirPhoto(i) {
    var p = fiche.produit;
    fiche.photo = i;
    $('#ficheVue').src = 'photos/' + p.photos[i];
    $$('.fiche__vignette').forEach(function (b, j) {
      b.classList.toggle('actif', i === j);
      b.setAttribute('aria-pressed', i === j);
    });
    if (p.coloris) {
      fiche.coloris = p.coloris[i];
      $('#ficheCouleur').textContent = 'Coloris : ' + fiche.coloris;
    }
  }

  var ouvrirPanierApres = false;
  $('#modal').addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { quitterFiche(); return; }
    if (!fiche) return;

    var v = e.target.closest('[data-photo]');
    if (v) { choisirPhoto(Number(v.getAttribute('data-photo'))); return; }

    var t = e.target.closest('[data-taille]');
    if (t) {
      var taille = t.getAttribute('data-taille');
      var off = t.classList.contains('indispo');
      $$('#ficheTailles .taille').forEach(function (b) {
        b.classList.toggle('actif', b === t && !off);
        if (!b.classList.contains('indispo')) b.setAttribute('aria-pressed', b === t);
      });
      fiche.taille = off ? null : taille;
      $('#ficheAlerte').hidden = !off;
      if (off) {
        fiche.alerte = taille;
        $('#alerteTexte').textContent = 'Taille ' + libelleTaille(taille) + ' épuisée. Un e-mail au retour en stock :';
        $('#alerteMail').focus();
      }
      return;
    }

    var q = e.target.closest('[data-q]');
    if (q) {
      fiche.qte = Math.max(1, Math.min(QTE_MAX, fiche.qte + Number(q.getAttribute('data-q'))));
      $('#ficheQteVal').textContent = fiche.qte;
      $('#ficheTotal').textContent = euros(prixDe(fiche.produit) * fiche.qte);
      return;
    }

    if (e.target.closest('#ficheAjouter')) {
      if (!fiche.taille) {
        toast('Choisissez d\'abord une taille');
        var premiere = $('#ficheTailles .taille:not(.indispo)');
        if (premiere) premiere.focus();
        return;
      }
      ajouterAuPanier(fiche.produit.id, fiche.taille, fiche.coloris, fiche.qte);
      ouvrirPanierApres = true;
      quitterFiche();
    }
  });

  $('#modal').addEventListener('submit', function (e) {
    e.preventDefault();
    var mail = $('#alerteMail').value.trim();
    var err = $('#alerteErreur');
    if (!emailValide(mail)) { err.textContent = 'Indiquez une adresse e-mail valide.'; err.hidden = false; return; }
    ajouterDemande({
      type: 'restock', email: mail, produit: fiche.produit.id, taille: fiche.alerte,
      texte: nomComplet(fiche.produit) + ', taille ' + libelleTaille(fiche.alerte)
    });
    $('#ficheAlerte').hidden = true;
    toast('C\'est noté (simulation : aucun e-mail envoyé)');
  });

  /* -------------------------------------------------------
     Demandes : alertes de retour en stock, arrivages,
     rétractations. Visibles dans l'espace de gestion.
     ------------------------------------------------------- */
  function demandes() { return lire(CLES.demandes, []) || []; }
  function ajouterDemande(d) {
    d.date = new Date().toISOString();
    var l = demandes();
    l.unshift(d);
    ecrire(CLES.demandes, l);
  }

  /* -------------------------------------------------------
     Arrivages et avis publiés
     ------------------------------------------------------- */
  function rendreDrops() {
    var suivis = demandes().filter(function (d) { return d.type === 'arrivage'; })
                           .map(function (d) { return d.drop; });
    $('#dropsList').innerHTML = (C.drops || []).map(function (d) {
      var on = suivis.indexOf(d.id) !== -1;
      return '<li class="drop">' +
        '<span class="drop__date">' + esc(d.jour) + '<small>' + esc(d.mois) + '</small></span>' +
        '<span class="drop__txt"><b class="drop__nom">' + esc(d.nom) + '</b>' +
          '<small class="drop__info">' + esc(d.info) + '</small></span>' +
        '<button type="button" class="drop__statut' + (on ? '' : ' drop__statut--open') + '" data-drop="' + esc(d.id) +
          '"' + (on ? ' disabled' : '') + '>' + (on ? '✓ Noté' : 'Me prévenir') + '</button>' +
        '<form class="alerte alerte--drop" data-drop-form="' + esc(d.id) + '" novalidate hidden>' +
          '<div><input type="email" aria-label="Votre e-mail pour : ' + esc(d.nom) + '" placeholder="votre@email.fr" autocomplete="email">' +
          '<button class="btn btn--accent btn--sm" type="submit">OK</button></div></form>' +
      '</li>';
    }).join('');
  }
  $('#dropsList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-drop]');
    if (!b) return;
    var f = $('[data-drop-form="' + b.getAttribute('data-drop') + '"]');
    f.hidden = !f.hidden;
    if (!f.hidden) $('input', f).focus();
  });
  $('#dropsList').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = e.target.getAttribute('data-drop-form');
    var mail = $('input', e.target).value.trim();
    if (!emailValide(mail)) { toast('Adresse e-mail non valide'); return; }
    var d = C.drops.filter(function (x) { return x.id === id; })[0];
    ajouterDemande({ type: 'arrivage', drop: id, email: mail, texte: d.nom });
    rendreDrops();
    toast('C\'est noté (simulation : aucun e-mail envoyé)');
  });

  function toutAvis() {
    var etat = lire(CLES.avisBase, {}) || {};
    var base = (C.avis || []).map(function (a, i) {
      return { nom: a.nom, note: a.note, texte: a.texte, exemple: true, cle: 'b' + i,
               publie: etat.hasOwnProperty(i) ? etat[i] : a.publie };
    });
    return base.concat((lire(CLES.avis, []) || []).map(function (a, i) {
      return { nom: a.nom, note: a.note, texte: a.texte, publie: a.publie, cle: 'a' + i };
    }));
  }
  function etoiles(n) {
    var s = '';
    for (var i = 0; i < 5; i++) s += i < n ? '★' : '☆';
    return '<span class="review__note" role="img" aria-label="' + n + ' sur 5">' + s + '</span>';
  }
  function rendreAvis() {
    var l = toutAvis().filter(function (a) { return a.publie; });
    function bloc(a, extra) {
      return '<li class="review' + extra + '">' + etoiles(a.note) +
        '<p class="review__txt">« ' + esc(a.texte) + ' »</p>' +
        '<span class="review__qui">' + esc(a.nom) + (a.exemple ? ' · exemple' : '') + '</span></li>';
    }
    var vide = '<li class="review"><p class="review__txt">Aucun avis publié pour le moment.</p></li>';
    $('#reviews').innerHTML = l.map(function (a) { return bloc(a, ''); }).join('') || vide;
    $('#avisPublies').innerHTML = l.map(function (a) { return bloc(a, ' review--compact'); }).join('') || vide;
  }

  /* -------------------------------------------------------
     Commandes
     ------------------------------------------------------- */
  function commandes() { return lire(CLES.commandes, []) || []; }
  function commandeDe(ref) {
    var n = chiffresDe(ref);
    return commandes().filter(function (c) { return chiffresDe(c.ref) === n; })[0] || null;
  }
  function modifierCommande(ref, fn) {
    var l = commandes();
    l.forEach(function (c) { if (c.ref === ref) fn(c); });
    ecrire(CLES.commandes, l);
  }
  function etapesDe(c) { return (c.acheminement === 'envoi' && C.etapesEnvoi) || C.etapes; }
  function reference() {
    var ref;
    do { ref = '#MB-' + Math.floor(1000 + Math.random() * 9000); } while (commandeDe(ref));
    return ref;
  }
  function ligneCommande(id, taille, qte) {
    var p = produitDe(id);
    return { id: id, nom: nomComplet(p), photo: photoDe(p), taille: taille,
             coloris: p.coloris ? p.coloris[0] : null, qte: qte, prix: prixDe(p) };
  }
  /* Deux commandes d'exemple : la gestion n'est jamais vide en rendez-vous. */
  function semerExemples() {
    if (lire(CLES.commandes, null) !== null || CATALOGUE.length < 3) return;
    function il_y_a(h) { return new Date(Date.now() - h * 3600000).toISOString(); }
    function exemple(ref, h, nom, art, etape) {
      var sous = art.prix * art.qte, frais = fraisLivraison(sous), histo = {};
      for (var i = 0; i <= etape; i++) histo[i] = il_y_a(h - i);
      return {
        ref: ref, exemple: true, date: il_y_a(h), email: 'client@exemple.fr', telegram: '',
        adresse: { nom: nom, tel: '06 00 00 00 00', adresse: '1 rue de l\'Exemple', cp: '69003', ville: 'Lyon' },
        acheminement: 'livraison', paiement: 'ligne', articles: [art],
        sousTotal: sous, frais: frais, total: sous + frais, etape: etape, histo: histo
      };
    }
    ecrire(CLES.commandes, [
      exemple('#MB-1002', 5, 'Client exemple B', ligneCommande(CATALOGUE[1].id, CATALOGUE[1].tailles[4], 1), 1),
      exemple('#MB-1001', 30, 'Client exemple A', ligneCommande(CATALOGUE[2].id, CATALOGUE[2].tailles[2], 1), 4)
    ]);
  }

  /* -------------------------------------------------------
     Tunnel de commande
     ------------------------------------------------------- */
  var acheminement = 'livraison';
  var paiement = 'ligne';
  var zoneEnvoi = 'france';
  var villeAuto = '';

  function paiementPossible(cle) {
    var r = (C.paiement || {})[cle];
    return !!r && r.actif !== false && !(r.livraisonSeulement && acheminement !== 'livraison');
  }
  function marquerChoix(boite, attr, valeur) {
    $$('[' + attr + ']', boite).forEach(function (x) {
      var on = x.getAttribute(attr) === valeur;
      x.classList.toggle('actif', on);
      x.setAttribute('aria-pressed', on);
    });
  }
  function optionHTML(attr, cle, ico, titre, note) {
    return '<button class="choix__option" type="button" ' + attr + '="' + esc(cle) + '">' +
      '<span class="choix__ico" aria-hidden="true">' + esc(ico) + '</span>' +
      '<span class="choix__txt"><b>' + esc(titre) + '</b><small>' + esc(note) + '</small></span></button>';
  }
  function rendreChoixPaiement() {
    var dispo = ['ligne', 'especes'].filter(paiementPossible);
    if (dispo.indexOf(paiement) === -1) paiement = dispo[0] || 'ligne';
    var boite = $('#choixPaiement');
    boite.innerHTML = dispo.map(function (c) {
      var r = C.paiement[c];
      return optionHTML('data-paiement', c, r.emoji, r.label, r.note);
    }).join('');
    marquerChoix(boite, 'data-paiement', paiement);
    var note = $('#paiementNote');
    note.hidden = acheminement !== 'envoi';
    note.textContent = 'Les espèces ne sont pas possibles pour un envoi de colis : paiement en ligne obligatoire.';
  }
  function rendreZones() {
    var envoi = acheminement === 'envoi';
    $('#blocZone').hidden = !envoi;
    $('#blocPays').hidden = !envoi || zoneEnvoi !== 'europe';
    $('#cCp').maxLength = envoi && zoneEnvoi === 'europe' ? 10 : 5;
    $('#cCp').setAttribute('inputmode', envoi && zoneEnvoi === 'europe' ? 'text' : 'numeric');
    if (!envoi) return;
    var boite = $('#choixZone');
    boite.innerHTML = C.envoi.zones.map(function (z) {
      return optionHTML('data-zone', z.cle, '📮', z.label, 'Délai ' + z.delai);
    }).join('');
    marquerChoix(boite, 'data-zone', zoneEnvoi);
    $('#noteZone').textContent = 'Frais calculés selon le poids de votre panier (' + nombre(poidsPanier()) + ' kg).';
    $('#noteZone').hidden = false;
  }
  function fraisCourants() {
    return acheminement === 'envoi' ? fraisEnvoi(zoneEnvoi, poidsPanier()) : fraisLivraison(totalPanier());
  }
  function rendreCommande() {
    var vide = !panier.length;
    $('#formCommande').hidden = vide;
    $('.recap', $('[data-vue="/commande"]')).classList.toggle('recap--seul', vide);
    if (vide) {
      $('#recapCommande').innerHTML = '<h3 class="recap__titre">Votre panier est vide</h3>' +
        '<p class="recap__note">Ajoutez un article avant de passer commande.</p>' +
        '<a class="btn btn--accent btn--sm" href="#catalogue">Voir le catalogue</a>';
      return;
    }
    rendreZones();
    rendreChoixPaiement();
    marquerChoix($('#choixAcheminement'), 'data-acheminement', acheminement);
    rendreRecapCommande();
  }
  function rendreRecapCommande() {
    var sous = totalPanier();
    var frais = fraisCourants();
    $('#recapCommande').innerHTML =
      '<h3 class="recap__titre">Votre commande</h3>' +
      '<ul class="recap__lignes">' + panier.map(function (a) {
        var p = produitDe(a.id);
        return '<li class="recap__ligne"><span class="recap__ligne-txt">' + esc(nomComplet(p)) +
          '<small>' + esc(libelleArticle(a)) + ' × ' + a.qte + '</small></span>' +
          '<b>' + euros(prixDe(p) * a.qte) + '</b></li>';
      }).join('') + '</ul>' +
      '<div class="recap__row"><span>Sous-total</span><span>' + euros(sous) + '</span></div>' +
      '<div class="recap__row"><span>' + (acheminement === 'envoi' ? 'Envoi de colis' : 'Livraison') +
        '</span><span>' + (frais === 0 ? 'Offerte' : euros(frais)) + '</span></div>' +
      '<div class="recap__row recap__row--total"><span>Total TTC</span><b>' + euros(sous + frais) + '</b></div>' +
      '<p class="recap__note">' + (paiement === 'ligne' ? 'Paiement en ligne, débit immédiat.'
                                                        : 'À régler en espèces au livreur.') + '</p>';
  }

  $('#choixAcheminement').addEventListener('click', function (e) {
    var b = e.target.closest('[data-acheminement]');
    if (!b) return;
    acheminement = b.getAttribute('data-acheminement');
    if (acheminement === 'livraison') zoneEnvoi = 'france';
    $('#formErreur').hidden = true;
    rendreCommande();
  });
  $('#choixPaiement').addEventListener('click', function (e) {
    var b = e.target.closest('[data-paiement]');
    if (!b) return;
    paiement = b.getAttribute('data-paiement');
    marquerChoix($('#choixPaiement'), 'data-paiement', paiement);
    rendreRecapCommande();
  });
  $('#choixZone').addEventListener('click', function (e) {
    var b = e.target.closest('[data-zone]');
    if (!b) return;
    zoneEnvoi = b.getAttribute('data-zone');
    rendreZones();
    rendreRecapCommande();
    $('#choixZone .actif').focus();
  });
  $('#cCp').addEventListener('input', function () {
    var ville = (C.codesPostaux || {})[this.value.trim()];
    var champ = $('#cVille');
    if (ville && (!champ.value || champ.value === villeAuto)) { champ.value = villeAuto = ville; }
    else if (!ville && villeAuto && champ.value === villeAuto) { champ.value = villeAuto = ''; }
  });

  function signaler(champ, message, note) {
    note.textContent = message;
    note.hidden = false;
    if (champ) {
      champ.setAttribute('aria-invalid', 'true');
      champ.focus();
    }
  }

  ['input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (e.target.removeAttribute) e.target.removeAttribute('aria-invalid');
    });
  });

  $('#formCommande').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    var note = $('#formErreur');
    note.hidden = true;
    $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });

    var noms = { nom: 'votre nom', tel: 'votre téléphone', email: 'votre e-mail', adresse: 'votre adresse',
                 cp: 'le code postal', ville: 'la ville' };
    for (var k in noms) {
      if (!f.elements[k].value.trim()) return signaler(f.elements[k], 'Indiquez ' + noms[k] + '.', note);
    }
    var email = f.elements.email.value.trim(), cp = f.elements.cp.value.trim();
    if (f.elements.tel.value.replace(/\D/g, '').length < 9) return signaler(f.elements.tel, 'Ce numéro de téléphone est incomplet.', note);
    if (!emailValide(email)) return signaler(f.elements.email, 'Cette adresse e-mail n\'est pas valide.', note);
    var europe = acheminement === 'envoi' && zoneEnvoi === 'europe';
    if (!europe && !/^\d{5}$/.test(cp)) return signaler(f.elements.cp, 'Le code postal compte 5 chiffres.', note);
    if (acheminement === 'livraison' && C.zone.departements.indexOf(cp.slice(0, 2)) === -1) {
      return signaler(f.elements.cp, 'La livraison se limite à ' + C.zone.nom + ' (' +
        C.zone.departements.join(', ') + '). Choisissez « Envoi de colis » plus bas.', note);
    }
    if (!panier.length) return signaler(null, 'Votre panier est vide.', note);
    var sous = totalPanier();
    if (sous < C.livraison.minimum) return signaler(null, 'Commande minimum ' + euros(C.livraison.minimum) + '.', note);
    if (!f.elements.cgv.checked) return signaler(f.elements.cgv, 'Acceptez les conditions générales de vente pour continuer.', note);

    var frais = fraisCourants();
    var cmd = {
      ref: reference(),
      date: new Date().toISOString(),
      adresse: {
        nom: f.elements.nom.value.trim(), tel: f.elements.tel.value.trim(),
        adresse: f.elements.adresse.value.trim(), cp: cp, ville: f.elements.ville.value.trim(),
        pays: europe ? f.elements.pays.value : 'France'
      },
      email: email,
      telegram: f.elements.telegram.value.trim(),
      acheminement: acheminement,
      zone: acheminement === 'envoi' ? zoneEnvoi : null,
      paiement: paiement,
      articles: panier.map(function (a) {
        var p = produitDe(a.id);
        return { id: a.id, nom: nomComplet(p), photo: photoDe(p, a.coloris), taille: a.taille,
                 coloris: a.coloris, qte: a.qte, prix: prixDe(p) };
      }),
      sousTotal: sous,
      frais: frais,
      total: Math.round((sous + frais) * 100) / 100,
      etape: 0,
      histo: { 0: new Date().toISOString() }
    };
    var l = commandes();
    l.unshift(cmd);
    ecrire(CLES.commandes, l);
    var refs = lire(CLES.mesRefs, []) || [];
    refs.unshift(cmd.ref);
    ecrire(CLES.mesRefs, refs.slice(0, 10));

    panier = [];
    f.reset();
    villeAuto = '';
    acheminement = 'livraison';
    paiement = 'ligne';
    zoneEnvoi = 'france';
    majPanier();
    toast('Commande ' + cmd.ref + ' enregistrée');
    location.hash = '#/suivi/' + cmd.ref.slice(1);
  });

  /* -------------------------------------------------------
     Suivi
     ------------------------------------------------------- */
  var suiviRef = null;

  function rendreSuivi(recherche) {
    var mesRefs = (lire(CLES.mesRefs, []) || []).filter(commandeDe);
    var cmd = recherche ? commandeDe(recherche) : (mesRefs.length ? commandeDe(mesRefs[0]) : null);
    suiviRef = cmd ? cmd.ref : null;

    $('#suiviMes').hidden = mesRefs.length === 0;
    $('#suiviPuces').innerHTML = mesRefs.map(function (r) {
      var on = !!cmd && cmd.ref === r;
      return '<button class="puce' + (on ? ' actif' : '') + '" type="button" aria-pressed="' + on +
             '" data-ref="' + esc(r) + '">' + esc(r) + '</button>';
    }).join('');

    var box = $('#suiviResultat');
    if (!cmd) {
      box.innerHTML = '<div class="suivi__vide">' + (recherche
        ? '<p>Aucune commande ne correspond à « ' + esc(recherche) + ' » sur cet appareil. ' +
          'La référence ressemble à #MB-1234.</p>'
        : '<p>Aucune commande pour le moment. Passez-en une : elle apparaîtra ici.</p>' +
          '<a class="btn btn--accent btn--sm" href="#catalogue">Voir le catalogue</a>') + '</div>';
      return;
    }

    var etapes = etapesDe(cmd);
    var fini = cmd.etape >= etapes.length - 1;
    var pct = Math.round((cmd.etape + 1) / etapes.length * 100);
    var P = (C.paiement || {})[cmd.paiement] || {};
    var a = cmd.adresse;

    box.innerHTML =
      '<div class="suivi__entete">' +
        '<div class="suivi__ring" style="--pct:' + pct + '%" role="img" aria-label="Étape ' + (cmd.etape + 1) +
          ' sur ' + etapes.length + '"><span>' + (cmd.etape + 1) + '</span><small>/' + etapes.length + '</small></div>' +
        '<div><span class="suivi__ref">' + esc(cmd.ref) + '</span>' +
          '<p class="suivi__etat">' + esc(etapes[cmd.etape].label) + '</p>' +
          '<span class="suivi__date">Commandé le ' + dateLisible(cmd.date) + '</span></div>' +
      '</div>' +
      '<ol class="jalons">' + etapes.map(function (e, i) {
        var cls = i < cmd.etape || (fini && i === cmd.etape) ? 'fait' : (i === cmd.etape ? 'encours' : '');
        var quand = i <= cmd.etape && cmd.histo && cmd.histo[i];
        return '<li class="jalon ' + cls + '"' + (i === cmd.etape ? ' aria-current="step"' : '') + '>' +
          '<span class="jalon__point" aria-hidden="true">' + (cls === 'fait' ? '✓' : e.emoji) + '</span>' +
          '<div><b class="jalon__titre">' + esc(e.label) + '</b><p class="jalon__txt">' + esc(e.texte) +
          (quand ? '<br><small>' + dateLisible(quand) + '</small>' : '') + '</p></div></li>';
      }).join('') + '</ol>' +
      '<div class="suivi__blocs">' +
        '<div class="suivi__bloc">' +
          '<span class="suivi__sous-titre">' + (cmd.acheminement === 'envoi' ? 'Envoi de colis' : 'Livraison') + '</span>' +
          '<p class="suivi__txt">' + esc(a.nom) + '<br>' + esc(a.adresse) + '<br>' + esc(a.cp) + ' ' + esc(a.ville) +
            (a.pays && a.pays !== 'France' ? '<br>' + esc(a.pays) : '') + '</p>' +
          '<span class="suivi__sous-titre">Paiement</span><p class="suivi__txt">' + esc(P.recap || '') + '</p>' +
        '</div>' +
        '<div class="suivi__bloc">' +
          '<span class="suivi__sous-titre">Articles</span>' +
          '<ul class="suivi__articles">' + cmd.articles.map(function (x) {
            return '<li><span>' + esc(x.nom) + '<small>' + esc(libelleArticle(x)) + ' × ' + x.qte + '</small></span>' +
                   '<b>' + euros(x.prix * x.qte) + '</b></li>';
          }).join('') + '<li><span>Frais</span><b>' + (cmd.frais ? euros(cmd.frais) : 'Offerts') + '</b></li></ul>' +
          '<div class="suivi__total"><span>Total</span><b>' + euros(cmd.total) + '</b></div>' +
        '</div>' +
      '</div>' +
      (P.suivi ? '<p class="suivi__note">' + esc(P.suivi) + '</p>' : '') +
      '<div class="suivi__actions">' +
        '<a class="btn btn--ghost btn--sm" href="#/infos/renoncer" data-renoncer="' + esc(cmd.ref) + '">Renoncer au contrat ici</a>' +
        '<a class="btn btn--ghost btn--sm" href="#/gestion">Démo : faire avancer côté boutique</a>' +
      '</div>';
  }

  $('#formSuivi').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#suiviRef').value.trim().toUpperCase();
    if (!v) { toast('Saisissez votre référence'); $('#suiviRef').focus(); return; }
    rendreSuivi(v);
  });
  $('#suiviPuces').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ref]');
    if (b) rendreSuivi(b.getAttribute('data-ref'));
  });
  var refRetractation = '';
  $('#suiviResultat').addEventListener('click', function (e) {
    var b = e.target.closest('[data-renoncer]');
    if (b) refRetractation = b.getAttribute('data-renoncer');
  });

  /* -------------------------------------------------------
     Formulaire d'avis
     ------------------------------------------------------- */
  var noteAvis = 0;
  function majEtoiles() {
    $$('#etoiles [data-note]').forEach(function (x) {
      var n = Number(x.getAttribute('data-note'));
      x.classList.toggle('on', n <= noteAvis);
      x.setAttribute('aria-pressed', n === noteAvis);
    });
  }
  $('#etoiles').addEventListener('click', function (e) {
    var b = e.target.closest('[data-note]');
    if (!b) return;
    noteAvis = Number(b.getAttribute('data-note'));
    majEtoiles();
  });
  $('#formAvis').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, err = $('#avisErreur');
    var nom = f.elements.nom.value.trim(), texte = f.elements.texte.value.trim();
    if (!nom || !texte || !noteAvis) {
      return signaler(null, 'Indiquez votre nom, une note et un commentaire.', err);
    }
    err.hidden = true;
    var l = lire(CLES.avis, []) || [];
    l.push({ nom: nom, note: noteAvis, texte: texte, publie: false });
    ecrire(CLES.avis, l);
    f.reset();
    noteAvis = 0;
    majEtoiles();
    toast('Merci ! Votre avis sera publié après validation.');
  });

  /* -------------------------------------------------------
     Informations légales et rétractation
     ------------------------------------------------------- */
  var V = C.vendeur || {};
  var MODELE = '<p class="legal__modele">Modèle de démonstration. Les [crochets] sont à remplir, ' +
               'et le texte à faire valider avant toute mise en ligne.</p>';

  function tarifsHTML() {
    return C.envoi.zones.map(function (z) {
      var avant = 0;
      return '<table><caption>' + esc(z.label) + ' · ' + esc(z.delai) + '</caption><tbody>' +
        z.tranches.map(function (t) {
          var lib = t.jusqua >= 99 ? 'Plus de ' + avant + ' kg' : 'Jusqu\'à ' + t.jusqua + ' kg';
          avant = t.jusqua;
          return '<tr><td>' + lib + '</td><td>' + euros(t.prix) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }).join('');
  }

  var INFOS = {
    livraison: { titre: 'Livraison et envoi', html: function () {
      return '<p>Livraison à ' + esc(C.zone.nom) + ' sous 48 h : ' + euros(C.livraison.frais) + ', offerte dès ' +
        euros(C.livraison.gratuiteAPartirDe) + '. Commande minimum ' + euros(C.livraison.minimum) + '.</p>' +
        '<h4>Envoi de colis (paiement en ligne)</h4>' + tarifsHTML();
    } },
    retours: { titre: 'Retours et rétractation', html: function () {
      return '<p>Vous avez <b>' + C.retour.jours + ' jours</b> après réception pour changer d\'avis, sans donner de motif.</p>' +
        '<ul><li>Déclarez-le avec le bouton <a href="#/infos/renoncer">Renoncer au contrat ici</a>.</li>' +
        '<li>Renvoyez ou rapportez l\'article sous 14 jours, complet, avec sa boîte. Les frais de retour sont à votre charge ; le dépôt en boutique est gratuit.</li>' +
        '<li>Nous remboursons le prix et la livraison standard sous 14 jours après votre déclaration. Nous pouvons attendre le retour de l\'article ou la preuve de son envoi.</li></ul>' +
        '<p>Garanties légales : conformité (2 ans) et vices cachés.</p>';
    } },
    renoncer: { titre: 'Renoncer au contrat ici', html: function () {
      return '<form class="form" id="formRetract" novalidate>' +
        '<div class="form__row"><label for="rNom">Nom et prénom</label><input id="rNom" autocomplete="name"></div>' +
        '<div class="form__row"><label for="rRef">Référence de commande</label><input id="rRef" placeholder="#MB-1234" value="' + esc(refRetractation) + '"></div>' +
        '<div class="form__row"><label for="rMail">E-mail pour l\'accusé de réception</label><input id="rMail" type="email" autocomplete="email"></div>' +
        '<p class="form__note" id="rErreur" role="alert" hidden></p>' +
        '<button class="btn btn--accent btn--block" type="submit">Confirmer la rétractation</button></form>';
    } },
    authenticite: { titre: 'Authenticité', html: function () {
      return '<p>Avant de partir, chaque article est contrôlé : étiquettes et référence, coutures et semelle, boîte et accessoires.</p>' +
        '<p>Origine des stocks : [fournisseurs, distributeurs ou particuliers]. Justificatif disponible : [facture, certificat].</p>' +
        '<p>Un doute après réception ? Écrivez à ' + esc(V.email) + ' avec des photos.</p>';
    } },
    cgv: { titre: 'Conditions générales de vente', html: function () {
      return '<h4>Vendeur</h4><p>' + esc(V.raisonSociale) + ', ' + esc(V.adresse) + ', SIRET ' + esc(V.siret) + '.</p>' +
        '<h4>Produits et prix</h4><p>Les articles sont décrits sur leur fiche. Les prix sont en euros, toutes taxes comprises, hors frais de livraison affichés avant validation.</p>' +
        '<h4>Commande et paiement</h4><p>La commande est ferme après validation du bouton « Commander avec obligation de paiement ». Paiement par carte en ligne, ou en espèces à la livraison dans la zone desservie. Une confirmation est envoyée par e-mail.</p>' +
        '<h4>Livraison</h4><p>Délais et tarifs : voir <a href="#/infos/livraison">Livraison et envoi</a>. À défaut de livraison dans les délais, le client peut annuler dans les conditions du Code de la consommation.</p>' +
        '<h4>Rétractation et garanties</h4><p>Voir <a href="#/infos/retours">Retours et rétractation</a>.</p>' +
        '<h4>Litiges</h4><p>Après une réclamation écrite restée sans solution, le client peut saisir gratuitement ' + esc(V.mediateur) + '. Droit français applicable.</p>';
    } },
    mentions: { titre: 'Mentions légales', html: function () {
      return '<p>' + [V.raisonSociale, V.statut, V.adresse, 'SIRET ' + V.siret, V.tva].map(esc).join('<br>') + '</p>' +
        '<p>Contact : ' + esc(V.email) + ' · ' + esc(V.telephone) + '</p><p>' + esc(V.hebergeur) + '</p>';
    } },
    confidentialite: { titre: 'Confidentialité', html: function () {
      return '<p>Responsable : ' + esc(V.raisonSociale) + '.</p>' +
        '<p>Nous collectons nom, adresse, téléphone, e-mail et, si vous le donnez, pseudo Telegram, uniquement pour traiter et suivre votre commande. Durée de conservation : [à préciser]. Prestataires : [hébergeur, paiement, transporteur].</p>' +
        '<p>Vous pouvez accéder à vos données, les rectifier ou les faire effacer en écrivant à ' + esc(V.email) + ', ou saisir la CNIL.</p>' +
        '<p><b>Dans cette démonstration</b>, les données restent dans votre navigateur et ne sont envoyées nulle part. Seules les polices de caractères sont chargées depuis Google Fonts.</p>';
    } }
  };

  function rendreInfos(section) {
    if (!INFOS[section]) section = 'retours';
    var s = INFOS[section];
    $('#infosContenu').innerHTML =
      '<nav class="legal__nav" aria-label="Pages d\'information">' + Object.keys(INFOS).map(function (k) {
        return '<a class="chip' + (k === section ? ' actif' : '') + '" href="#/infos/' + k + '"' +
               (k === section ? ' aria-current="page"' : '') + '>' + esc(INFOS[k].titre) + '</a>';
      }).join('') + '</nav>' + MODELE +
      '<article class="legal"><h3>' + esc(s.titre) + '</h3>' + s.html() + '</article>';
  }
  $('#infosContenu').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#rErreur');
    var nom = $('#rNom').value.trim(), ref = $('#rRef').value.trim(), mail = $('#rMail').value.trim();
    if (!nom) return signaler($('#rNom'), 'Indiquez votre nom.', err);
    if (!chiffresDe(ref)) return signaler($('#rRef'), 'Indiquez la référence de la commande.', err);
    if (!emailValide(mail)) return signaler($('#rMail'), 'Indiquez un e-mail valide.', err);
    var cmd = commandeDe(ref);
    ajouterDemande({ type: 'retractation', email: mail, ref: cmd ? cmd.ref : ref.toUpperCase(), texte: nom });
    refRetractation = '';
    $('#formRetract').outerHTML = '<div class="legal__accuse" role="status"><b>Rétractation enregistrée</b><p>' +
      esc(nom) + ', commande ' + esc(cmd ? cmd.ref : ref.toUpperCase()) + ', le ' + dateLisible(new Date().toISOString()) +
      '.</p><p>Sur le site réel, cet accusé de réception part aussitôt à ' + esc(mail) + '. Ici, rien n\'est envoyé.</p></div>';
  });


  /* -------------------------------------------------------
     LIVREURS ET TOURNÉES
     La boutique crée ses livreurs, leur donne un mot de passe,
     leur affecte des commandes et fixe l'ordre de passage.
     Chaque livreur ouvre #/livreur et ne voit que sa tournée,
     dans cet ordre.
     ------------------------------------------------------- */
  function chargerLivreurs() {
    var l = lire(CLES.livreurs, null);
    if (!Array.isArray(l)) {
      l = [
        { id: 'liv-1', nom: 'Karim',   tel: '06 12 34 56 78', mdp: 'livreur1', actif: true },
        { id: 'liv-2', nom: 'Sofiane', tel: '06 98 76 54 32', mdp: 'livreur2', actif: true }
      ];
      ecrire(CLES.livreurs, l);
    }
    return l;
  }
  function enregistrerLivreurs(l) { ecrire(CLES.livreurs, l); }
  function livreurDe(id) {
    var l = chargerLivreurs();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }

  function tournees() { var t = lire(CLES.tournees, {}); return t && typeof t === 'object' ? t : {}; }
  function tourneeDe(id) {
    var t = tournees()[id];
    return t && Array.isArray(t.ordre) ? t.ordre : [];
  }
  function ecrireTournee(id, ordre) {
    var t = tournees();
    t[id] = { ordre: ordre, maj: new Date().toISOString() };
    ecrire(CLES.tournees, t);
  }

  /* Une commande part en tournée si elle est livrée à domicile
     et n'est pas encore arrivée. Les envois postaux restent au
     suivi classique. */
  function enLivraison(c) { return c && c.acheminement !== 'envoi'; }
  function estLivree(c) { return c && c.etape >= etapesDe(c).length - 1; }
  function livrable(c) { return enLivraison(c) && !estLivree(c); }
  function refsPrises() {
    var pris = {}, t = tournees();
    for (var id in t) if (t.hasOwnProperty(id)) {
      tourneeDe(id).forEach(function (r) { pris[chiffresDe(r)] = true; });
    }
    return pris;
  }
  function commandesAffectables() {
    var pris = refsPrises();
    return commandes().filter(function (c) {
      return livrable(c) && !pris[chiffresDe(c.ref)];
    });
  }
  /* Une commande livrée, annulée ou supprimée sort de toutes les tournées. */
  function nettoyerTournees() {
    var t = tournees(), change = false;
    for (var id in t) if (t.hasOwnProperty(id)) {
      var avant = tourneeDe(id);
      var apres = avant.filter(function (r) { return livrable(commandeDe(r)); });
      if (apres.length !== avant.length) {
        t[id] = { ordre: apres, maj: new Date().toISOString() };
        change = true;
      }
    }
    if (change) ecrire(CLES.tournees, t);
  }

  /* Session du livreur, distincte de celle de la boutique. */
  function sessionLivreur() {
    var s = lire(CLES.sessionLivreur, null);
    if (!s || !s.id) return null;
    var l = livreurDe(s.id);
    return l && l.actif !== false ? l : null;
  }
  function ouvrirSessionLivreur(id) {
    ecrire(CLES.sessionLivreur, { id: id, depuis: new Date().toISOString() });
  }
  function fermerSessionLivreur() {
    delete memoire[CLES.sessionLivreur];
    try { localStorage.removeItem(CLES.sessionLivreur); } catch (e) {}
  }

  function rendreVerrouLivreur() {
    var l = chargerLivreurs().filter(function (v) { return v.actif !== false; });
    var sel = $('#livreurQui');
    sel.innerHTML = l.length
      ? '<option value="">— Choisir —</option>' + l.map(function (v) {
          return '<option value="' + esc(v.id) + '">' + esc(v.nom) + '</option>';
        }).join('')
      : '<option value="">Aucun livreur enregistré</option>';
    $('#livreurMdp').value = '';
    $('#livreurErreur').hidden = true;
  }

  function rendreLivreur() {
    var l = sessionLivreur();
    var verrou = $('#verrouLivreur'), espace = $('#espaceLivreur');
    if (!l) {
      verrou.hidden = false;
      espace.hidden = true;
      rendreVerrouLivreur();
      return;
    }
    verrou.hidden = true;
    espace.hidden = false;
    nettoyerTournees();

    var ordre = tourneeDe(l.id);
    var courses = ordre.map(commandeDe).filter(livrable);
    var faites = commandes().filter(function (c) { return c.livreur === l.id && estLivree(c); }).length;
    var caisse = courses.reduce(function (s, c) {
      return s + (c.paiement === 'especes' && !c.paye ? c.total : 0);
    }, 0);

    $('#livreurEntete').innerHTML =
      '<span class="admin__surtitre">Tournée de</span>' +
      '<h1 class="admin__titre">' + esc(l.nom) + '</h1>';
    $('#livreurStats').innerHTML =
      tuileTournee('À livrer', courses.length) +
      tuileTournee('Livrées', faites) +
      tuileTournee('À encaisser', euros(caisse));

    if (!courses.length) {
      $('#livreurListe').innerHTML = '<div class="suivi__vide"><b>Aucune course pour le moment</b>' +
        '<p>La boutique ne vous a rien affecté. Rechargez la page dès qu\'une commande vous est confiée.</p></div>';
      return;
    }

    $('#livreurListe').innerHTML = courses.map(function (c, i) {
      var a = c.adresse || {}, arts = c.articles || [];
      var etapes = etapesDe(c), fini = c.etape >= etapes.length - 1;
      var especes = c.paiement === 'especes' && !c.paye;
      var iEncours = etapeEnRoute(etapes);
      var enRoute = iEncours > 0 && c.etape === iEncours;
      return '<article class="course' + (i === 0 ? ' course--premiere' : '') +
        (enRoute ? ' course--route' : '') + '">' +
        '<span class="course__rang" aria-hidden="true">' + (i + 1) + '</span>' +
        '<div class="course__corps">' +
          '<div class="course__tete"><b class="course__ref">' + esc(c.ref) + '</b>' +
            '<span class="course__etape">' + esc(etapes[c.etape].label) + '</span></div>' +
          '<p class="course__nom">' + esc(a.nom || '') + '</p>' +
          '<p class="course__adresse">' + esc(a.adresse || '') + '<br>' +
            esc(a.cp || '') + ' ' + esc(a.ville || '') + '</p>' +
          '<p class="course__contact">' +
            (a.tel ? '<a class="btn btn--ghost btn--sm" href="tel:' + esc(String(a.tel).replace(/\s/g, '')) + '">' +
              esc(a.tel) + '</a>' : '') +
            (c.telegram ? '<span class="course__tg">Telegram ' + esc(c.telegram) + '</span>' : '') +
            '<a class="btn btn--ghost btn--sm" href="#/suivi/' + esc(c.ref.slice(1)) + '">' +
              'Ouvrir le suivi</a>' +
          '</p>' +
          '<ul class="course__articles">' + arts.map(function (x) {
            return '<li><span>' + esc(x.nom) + '<small>' + esc(libelleArticle(x)) + ' × ' + x.qte +
              '</small></span></li>';
          }).join('') + '</ul>' +
          '<div class="course__pied"><b>' + euros(c.total) + '</b>' +
            (especes ? '<span class="course__cash">À encaisser</span>'
                     : '<span class="course__ok">Déjà réglé</span>') + '</div>' +
          '<div class="course__actions">' +
            '<button class="btn btn--accent btn--sm" type="button" data-course-avancer="' + esc(c.ref) + '"' +
              (fini ? ' disabled' : '') + '>' +
              (fini ? 'Terminée' : 'Passer à : ' + esc(etapes[c.etape + 1].label)) + '</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" data-course-partir="' + esc(c.ref) + '"' +
              (fini || enRoute ? ' disabled' : '') + '>' +
              (enRoute ? 'Client prévenu' : 'Je pars chez vous') + '</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" data-course-livrer="' + esc(c.ref) + '"' +
              (fini ? ' disabled' : '') + '>Marquer livrée</button>' +
          '</div>' +
        '</div></article>';
    }).join('');
  }

  /* L'etape « en route » : celle qui previent le client de l'arrivee. */
  function etapeEnRoute(etapes) {
    for (var i = 0; i < etapes.length; i++) {
      if (etapes[i].cle === 'route') return i;
    }
    return etapes.length > 2 ? etapes.length - 2 : -1;
  }

  function tuileTournee(lbl, val) {
    return '<div class="tuile"><span class="tuile__lbl">' + esc(lbl) + '</span>' +
           '<b class="tuile__val">' + val + '</b></div>';
  }

  /* Le livreur fait avancer la commande : c'est le même statut
     que celui que le client lit dans son suivi. */
  function avancerCourse(ref, livrer, cible) {
    var l = sessionLivreur();
    if (!l) return;
    var message = '';
    modifierCommande(ref, function (c) {
      var etapes = etapesDe(c);
      if (cible != null) c.etape = Math.max(0, Math.min(etapes.length - 1, cible));
      else if (livrer)   c.etape = etapes.length - 1;
      else               c.etape = Math.max(0, Math.min(etapes.length - 1, c.etape + 1));
      c.livreur = l.id;
      c.histo = c.histo || {};
      for (var k in c.histo) if (Number(k) > c.etape) delete c.histo[k];
      c.histo[c.etape] = new Date().toISOString();
      if (estLivree(c)) {
        c.livreLe = c.histo[c.etape];
        if (c.paiement === 'especes') c.paye = true;
      }
      message = c.ref + ' : ' + etapes[c.etape].label;
    });
    if (livrer || !livrable(commandeDe(ref))) {
      ecrireTournee(l.id, tourneeDe(l.id).filter(function (r) {
        return chiffresDe(r) !== chiffresDe(ref);
      }));
    }
    rendreLivreur();
    toast(message);
  }

  /* ---- Côté boutique : onglet Livreurs ---- */
  function rendreAdminLivreurs() {
    var l = chargerLivreurs();
    var dispo = commandesAffectables();
    return '<div class="admin__bloc">' +
        '<h3 class="admin__titre-2">Livreurs</h3>' +
        '<p class="admin__aide">Créez vos livreurs, affectez-leur des commandes, puis réglez ' +
          'l\'ordre de passage avec les flèches. Chaque livreur ouvre <b>#/livreur</b> et ne voit ' +
          'que sa tournée, dans cet ordre. ' + pluriel(dispo.length, 'commande disponible', 'commandes disponibles') + '.</p>' +
        '<form class="form form--ligne" id="formLivreur" novalidate>' +
          '<div class="form__row"><label for="lvNom">Nom</label>' +
            '<input id="lvNom" type="text" autocomplete="off" placeholder="Prénom"></div>' +
          '<div class="form__row"><label for="lvTel">Téléphone</label>' +
            '<input id="lvTel" type="tel" autocomplete="off" placeholder="06 …"></div>' +
          '<div class="form__row"><label for="lvMdp">Mot de passe</label>' +
            '<input id="lvMdp" type="text" autocomplete="off" placeholder="4 caractères minimum"></div>' +
          '<button class="btn btn--accent btn--sm" type="submit">Ajouter</button>' +
        '</form>' +
        '<p class="form__note" id="lvErreur" role="alert" hidden></p>' +
      '</div>' +
      (l.length ? '<div class="admin__liste">' + l.map(carteLivreur).join('') + '</div>'
                : vide('Aucun livreur', 'Ajoutez-en un ci-dessus.'));
  }

  function carteLivreur(v) {
    var ordre = tourneeDe(v.id);
    var dispo = commandesAffectables();
    var montant = ordre.map(commandeDe).filter(livrable)
                       .reduce(function (s, c) { return s + c.total; }, 0);
    return '<article class="livreur-admin" data-livreur="' + esc(v.id) + '">' +
      '<header class="livreur-admin__tete">' +
        '<span class="livreur-admin__pastille" aria-hidden="true">' + esc(v.nom.charAt(0).toUpperCase()) + '</span>' +
        '<span class="livreur-admin__qui"><b>' + esc(v.nom) + '</b>' +
          '<small>' + esc(v.tel || 'sans téléphone') + '</small></span>' +
        '<span class="livreur-admin__etat' + (v.actif === false ? ' est-off' : '') + '">' +
          (v.actif === false ? 'Désactivé' : 'Actif') + '</span>' +
      '</header>' +
      '<p class="livreur-admin__chiffres">' + pluriel(ordre.length, 'course') + ' · ' +
        euros(montant) + ' en tournée · mot de passe <b>' + esc(v.mdp) + '</b></p>' +
      '<div class="livreur-admin__ordre">' + (ordre.length
        ? ordre.map(function (r, i) {
            var c = commandeDe(r), a = c && c.adresse ? c.adresse : {};
            return '<div class="ordre-ligne">' +
              '<span class="ordre-ligne__rang">' + (i + 1) + '</span>' +
              '<span class="ordre-ligne__txt"><b>' + esc(r) + '</b><small>' +
                (c ? esc(a.nom || '') + ' · ' + esc(a.ville || '') : 'commande retirée') + '</small></span>' +
              '<span class="ordre-ligne__btns">' +
                '<button type="button" data-monter="' + esc(v.id) + '|' + i + '" aria-label="Monter"' +
                  (i === 0 ? ' disabled' : '') + '>↑</button>' +
                '<button type="button" data-descendre="' + esc(v.id) + '|' + i + '" aria-label="Descendre"' +
                  (i === ordre.length - 1 ? ' disabled' : '') + '>↓</button>' +
                '<button type="button" data-oter-course="' + esc(v.id) + '|' + i + '" aria-label="Retirer">✕</button>' +
              '</span></div>';
          }).join('')
        : '<p class="ordre-vide">Tournée vide. Affectez une commande ci-dessous.</p>') + '</div>' +
      '<div class="livreur-admin__pied">' +
        '<select class="filters__select" data-ajout="' + esc(v.id) + '" aria-label="Ajouter une commande">' +
          '<option value="">Ajouter une commande…</option>' + dispo.map(function (c) {
            return '<option value="' + esc(c.ref) + '">' + esc(c.ref) + ' · ' +
              esc((c.adresse && c.adresse.nom) || '') + ' · ' + euros(c.total) + '</option>';
          }).join('') + '</select>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-mdp="' + esc(v.id) + '">Mot de passe</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-bascule="' + esc(v.id) + '">' +
          (v.actif === false ? 'Réactiver' : 'Désactiver') + '</button>' +
        '<button class="btn btn--ghost btn--sm btn--danger" type="button" data-oter-livreur="' + esc(v.id) + '">' +
          'Supprimer</button>' +
      '</div></article>';
  }

  function deplacerCourse(id, i, pas) {
    var ordre = tourneeDe(id).slice();
    var j = i + pas;
    if (i < 0 || j < 0 || j >= ordre.length) return;
    var tampon = ordre[i];
    ordre[i] = ordre[j];
    ordre[j] = tampon;
    ecrireTournee(id, ordre);
  }


  /* -------------------------------------------------------
     Envois : suivi logistique des colis
     Vue dédiée, séparée de la livraison à domicile.
     ------------------------------------------------------- */
  var envoiEtat = { filtre: 'tous', zone: '', tri: 'ancien' };

  function etapesEnvoiDe() {
    return (C.etapesEnvoi && C.etapesEnvoi.length) ? C.etapesEnvoi : (C.etapes || []);
  }
  function estLivree2(c) { return c && c.etape >= etapesEnvoiDe().length - 1; }
  function envois() {
    return commandes().filter(function (c) { return c.acheminement === 'envoi'; });
  }
  function poidsEnvoi(c) {
    return (c.articles || []).reduce(function (s, a) {
      return s + (a.poids || 1) * (a.qte || 1);
    }, 0);
  }
  function zoneDe(c) {
    var zones = (C.envoi && C.envoi.zones) || [];
    for (var i = 0; i < zones.length; i++) if (zones[i].cle === c.zone) return zones[i];
    return zones[0] || { cle: 'france', label: 'France métropolitaine', delai: '' };
  }
  function etatEnvoi(c) {
    if (estLivree2(c)) return 'parti';
    return c.pret ? 'pret' : 'prep';
  }
  function joursDepuis(iso) {
    var j = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return j <= 0 ? 0 : j;
  }
  function enRetard(c) { return !estLivree2(c) && !c.pret && joursDepuis(c.date) >= 2; }

  function panneauEnvois() { return window.rendreEnvois ? window.rendreEnvois(envoiEtat) : ''; }

  /* -------------------------------------------------------
     Espace de gestion
     ------------------------------------------------------- */
  var adminOuvert = false;
  var ongletActif = 'commandes';
  var ONGLETS = [
    { cle: 'commandes', ico: '🧾', nom: 'Commandes', sous: 'Étapes et paiements' },
    { cle: 'produits',  ico: '📦', nom: 'Produits',  sous: 'Prix et tailles' },
    { cle: 'livreurs',  ico: '🛵', nom: 'Livreurs',  sous: 'Tournées et ordre' },
    { cle: 'envois',    ico: '📮', nom: 'Envois',    sous: 'Colis et frais' },
    { cle: 'demandes',  ico: '🔔', nom: 'Demandes',  sous: 'Alertes, retours' },
    { cle: 'chiffre',   ico: '📈', nom: "Chiffre d'affaires", sous: 'Total et panier moyen' },
    { cle: 'avis',      ico: '⭐', nom: 'Avis',      sous: 'Modération' },
    { cle: 'reglages',  ico: '⚙️', nom: 'Réglages',  sous: 'Couleurs' }
  ];
  function vide(titre, texte) { return '<div class="admin__vide"><b>' + titre + '</b>' + texte + '</div>'; }

  function rendreOnglets() {
    var compte = {
      commandes: commandes().filter(function (c) { return c.etape === 0; }).length,
      demandes: demandes().length,
      avis: toutAvis().filter(function (a) { return !a.publie && !a.exemple; }).length,
      envois: envois().filter(function (c) { return !estLivree(c); }).length
    };
    $('#adminOnglets').innerHTML = ONGLETS.map(function (o) {
      var on = o.cle === ongletActif;
      return '<button class="onglet' + (on ? ' actif' : '') + '" type="button" aria-pressed="' + on +
        '" data-onglet="' + o.cle + '"><span class="onglet__ico" aria-hidden="true">' + o.ico + '</span>' +
        '<span class="onglet__txt"><b>' + esc(o.nom) +
        (compte[o.cle] ? ' <span class="onglet__nb">' + compte[o.cle] + '</span>' : '') +
        '</b><small>' + esc(o.sous) + '</small></span></button>';
    }).join('');
  }

  function messageClient(c) {
    var e = etapesDe(c)[c.etape];
    return 'Bonjour ' + c.adresse.nom + ', votre commande ' + c.ref + ' : ' + e.label.toLowerCase() + '. ' + e.texte;
  }

  function panneauCommandes() {
    var l = commandes();
    if (!l.length) return vide('Aucune commande', 'Passez une commande depuis la boutique : elle apparaîtra ici.');
    return '<div class="admin__liste">' + l.map(function (c) {
      var etapes = etapesDe(c);
      var P = (C.paiement || {})[c.paiement] || {};
      var fini = c.etape >= etapes.length - 1;
      var a = c.adresse;
      return '<article class="cmd">' +
        '<header class="cmd__tete"><div><span class="cmd__ref">' + esc(c.ref) + '</span>' +
          (c.exemple ? ' <span class="cmd__exemple">Exemple</span>' : '') +
          '<span class="cmd__date">' + dateLisible(c.date) + '</span></div>' +
          '<b class="cmd__total">' + euros(c.total) + '</b></header>' +
        '<div class="cmd__infos"><span><b>' + esc(a.nom) + '</b><br>' + esc(a.adresse) + '<br>' +
            esc(a.cp) + ' ' + esc(a.ville) + (a.pays && a.pays !== 'France' ? ', ' + esc(a.pays) : '') +
            '<br>' + esc(a.tel) + '<br>' + esc(c.email) + '</span>' +
          '<span><b>' + esc(P.recap || '') + '</b><br>' +
            (c.acheminement === 'envoi' ? 'Envoi de colis' : 'Livraison') +
            (c.telegram ? '<br>Telegram ' + esc(c.telegram) : '') + '</span></div>' +
        '<ul class="cmd__articles">' + c.articles.map(function (x) {
          return '<li><span>' + esc(x.nom) + ' <small>' + esc(libelleArticle(x)) + '</small></span><span>× ' + x.qte + '</span></li>';
        }).join('') + '</ul>' +
        '<div class="cmd__jalons" role="group" aria-label="Étape de la commande ' + esc(c.ref) + '">' +
          etapes.map(function (e, i) {
            return '<button class="cmd__jalon' + (i <= c.etape ? ' fait' : '') + (i === c.etape ? ' encours' : '') +
              '" type="button" aria-pressed="' + (i === c.etape) + '" data-etape="' + i + '" data-ref="' + esc(c.ref) + '">' +
              '<i aria-hidden="true">' + (i < c.etape ? '✓' : e.emoji) + '</i><span>' + esc(e.label) + '</span></button>';
          }).join('') + '</div>' +
        '<p class="cmd__message"><small>Message au client (simulé)</small>' + esc(messageClient(c)) + '</p>' +
        '<div class="cmd__actions">' +
          '<button class="btn btn--accent btn--sm" type="button" data-avancer data-ref="' + esc(c.ref) + '"' +
            (fini ? ' disabled' : '') + '>' + (fini ? 'Terminée ✓' : 'Passer à : ' + esc(etapes[c.etape + 1].label)) + '</button>' +
          '<a class="btn btn--ghost btn--sm" href="#/suivi/' + esc(c.ref.slice(1)) + '">Voir côté client</a>' +
          '<button class="btn btn--ghost btn--sm btn--danger" type="button" data-suppr data-ref="' + esc(c.ref) + '">Supprimer</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  function panneauChiffre() {
    var l = commandes();
    var total = l.reduce(function (s, c) { return s + c.total; }, 0);
    var articles = l.reduce(function (s, c) {
      return s + c.articles.reduce(function (n, a) { return n + a.qte; }, 0);
    }, 0);
    var ex = l.filter(function (c) { return c.exemple; }).length;
    function tuile(lbl, val) {
      return '<div class="tuile"><span class="tuile__lbl">' + lbl + '</span><b class="tuile__val">' + val + '</b></div>';
    }
    return '<div class="tuiles">' + tuile('Commandes', l.length) + tuile('Chiffre d\'affaires', euros(total)) +
      tuile('Panier moyen', euros(l.length ? total / l.length : 0)) +
      tuile('Articles par commande', nombre(l.length ? articles / l.length : 0)) + '</div>' +
      (ex ? '<p class="admin__aide">Dont ' + pluriel(ex, 'commande d\'exemple', 'commandes d\'exemple') + '. Frais de livraison inclus.</p>' : '') +
      (l.length ? '' : vide('Rien à calculer pour l\'instant', 'Les chiffres se remplissent dès la première commande.'));
  }

  function panneauProduits() {
    return '<p class="admin__aide">Changez un prix ou touchez une taille pour la marquer épuisée. ' +
      'La boutique suit immédiatement.</p><div class="admin__liste">' + CATALOGUE.map(function (p) {
      return '<article class="prod-admin" data-produit="' + esc(p.id) + '">' +
        '<img class="prod-admin__img" src="photos/' + esc(p.photos[0]) + '" alt="">' +
        '<div class="prod-admin__txt"><b>' + esc(nomComplet(p)) + '</b>' +
          '<small>' + esc(p.rayon) + ' · ' + pluriel(taillesDispo(p).length, 'taille') + ' en stock sur ' + p.tailles.length + '</small></div>' +
        '<span class="prod-admin__etat' + (enRupture(p) ? ' est-off' : '') + '">' + (enRupture(p) ? 'Épuisé' : 'En vente') + '</span>' +
        '<form class="prod-admin__prix" novalidate>' +
          '<label>Prix (€)<input name="prix" inputmode="decimal" value="' + String(p.prix).replace('.', ',') + '"></label>' +
          '<label>Prix promo<input name="promo" inputmode="decimal" placeholder="aucun" value="' +
            (p.promo != null ? String(p.promo).replace('.', ',') : '') + '"></label>' +
          '<button class="btn btn--ghost btn--sm" type="submit">Enregistrer</button></form>' +
        '<div class="prod-admin__tailles" role="group" aria-label="Tailles en stock">' + p.tailles.map(function (t) {
          var dispo = p.indispo.indexOf(t) === -1;
          return '<button type="button" class="taille' + (dispo ? ' actif' : ' indispo') + '" aria-pressed="' + dispo +
            '" data-stock="' + esc(t) + '">' + esc(libelleTaille(t)) + '</button>';
        }).join('') + '</div></article>';
    }).join('') + '</div>';
  }

  function modifierProduit(id, champs) {
    var m = lire(CLES.stock, {}) || {};
    m[id] = m[id] || {};
    for (var k in champs) m[id][k] = champs[k];
    ecrire(CLES.stock, m);
    toutRafraichir();
  }
  function toutRafraichir() {
    chargerCatalogue();
    var retires = chargerPanier();
    rendreFiltres();
    rendreGrille();
    majPanier();
    return retires;
  }

  function panneauDemandes() {
    var l = demandes();
    if (!l.length) return vide('Aucune demande', 'Les alertes de retour en stock et les rétractations arrivent ici.');
    var types = { restock: '🔔 Retour en stock', arrivage: '📅 Arrivage', retractation: '↩️ Rétractation' };
    return '<div class="admin__liste">' + l.map(function (d) {
      return '<article class="avis-admin"><div class="avis-admin__txt"><b>' + types[d.type] + '</b>' +
        '<p>' + esc(d.type === 'retractation' ? d.ref + ' — ' + d.texte : d.texte) + '</p>' +
        '<small>' + esc(d.email) + ' · ' + dateLisible(d.date) + '</small></div></article>';
    }).join('') + '</div>';
  }

  function panneauAvis() {
    var tous = toutAvis();
    if (!tous.length) return vide('Aucun avis', 'Les avis envoyés par les clients arrivent ici.');
    return '<p class="admin__aide">Les avis marqués « exemple » sont fictifs et doivent disparaître du site réel.</p>' +
      '<div class="admin__liste">' + tous.map(function (a) {
      return '<article class="avis-admin"><div class="avis-admin__txt">' + etoiles(a.note) +
        '<p>' + esc(a.texte) + '</p><small>' + esc(a.nom) + ' — ' + (a.publie ? 'publié' : 'en attente') +
        (a.exemple ? ' · exemple' : '') + '</small></div><div class="avis-admin__actions">' +
        '<button class="btn ' + (a.publie ? 'btn--ghost' : 'btn--accent') + ' btn--sm" type="button" data-avis="' + a.cle + '">' +
        (a.publie ? 'Retirer' : 'Publier') + '</button></div></article>';
    }).join('') + '</div>';
  }

  function basculerAvis(cle) {
    var a = toutAvis().filter(function (x) { return x.cle === cle; })[0];
    if (!a) return;
    var i = Number(cle.slice(1));
    if (cle.charAt(0) === 'b') {
      var etat = lire(CLES.avisBase, {}) || {};
      etat[i] = !a.publie;
      ecrire(CLES.avisBase, etat);
    } else {
      var l = lire(CLES.avis, []) || [];
      l[i].publie = !a.publie;
      ecrire(CLES.avis, l);
    }
    rendreAvis();
    toast(a.publie ? 'Avis retiré' : 'Avis publié');
  }

  function panneauReglages() {
    var actif = themeActif();
    return '<h3 class="admin__titre-2">Couleurs de la boutique</h3>' +
      '<p class="admin__aide">Une seule palette pilote tout le site : boutons, badges, icône d\'onglet.</p>' +
      '<div class="palettes">' + Object.keys(C.palettes).map(function (cle) {
        var p = C.palettes[cle];
        return '<button class="palette' + (cle === actif ? ' actif' : '') + '" type="button" aria-pressed="' + (cle === actif) +
          '" data-palette="' + esc(cle) + '"><span class="palette__nom">' + esc(p.nom) + '</span>' +
          '<span class="palette__dots" aria-hidden="true"><i style="background:' + p.fond + '"></i>' +
          '<i style="background:' + p.carte + '"></i><i style="background:' + p.accent + '"></i></span></button>';
      }).join('') + '</div>';
  }

  var PANNEAUX = { commandes: panneauCommandes, produits: panneauProduits, demandes: panneauDemandes,
                   chiffre: panneauChiffre, avis: panneauAvis, reglages: panneauReglages,
                   livreurs: rendreAdminLivreurs, envois: panneauEnvois };
  /* Redessine le panneau sans perdre la position du clavier */
  function rendrePanneau() {
    var box = $('#adminPanneau');
    var el = document.activeElement, sel = null;
    if (el && box.contains(el)) {
      var attrs = ['data-ref', 'data-etape', 'data-avancer', 'data-stock', 'data-avis', 'data-palette'];
      sel = attrs.filter(function (a) { return el.hasAttribute(a); }).map(function (a) {
        return '[' + a + '="' + el.getAttribute(a) + '"]';
      }).join('');
      var prod = el.closest('[data-produit]');
      if (prod && sel) sel = '[data-produit="' + prod.getAttribute('data-produit') + '"] ' + sel;
    }
    box.innerHTML = PANNEAUX[ongletActif]();
    rendreOnglets();
    if (sel) { var cible = $(sel, box); if (cible && !cible.disabled) cible.focus({ preventScroll: true }); }
  }

  $('#adminOnglets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-onglet]');
    if (!b) return;
    ongletActif = b.getAttribute('data-onglet');
    rendrePanneau();
    $('#adminOnglets .actif').focus();
  });

  function allerEtape(ref, i) {
    var msg = '';
    modifierCommande(ref, function (c) {
      c.etape = Math.max(0, Math.min(etapesDe(c).length - 1, i));
      c.histo = c.histo || {};
      for (var k in c.histo) if (Number(k) > c.etape) delete c.histo[k];
      c.histo[c.etape] = new Date().toISOString();
      msg = ref + ' : ' + etapesDe(c)[c.etape].label;
    });
    rendrePanneau();
    toast(msg);
  }

  $('#adminPanneau').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.type === 'submit') return;
    var ref = b.getAttribute('data-ref');
    if (b.hasAttribute('data-palette')) {
      var t = b.getAttribute('data-palette');
      ecrire(CLES.theme, t);
      appliquerTheme(t);
      rendrePanneau();
      toast('Couleurs appliquées');
    } else if (b.hasAttribute('data-avancer')) {
      allerEtape(ref, commandeDe(ref).etape + 1);
    } else if (b.hasAttribute('data-etape')) {
      allerEtape(ref, Number(b.getAttribute('data-etape')));
    } else if (b.hasAttribute('data-suppr')) {
      if (!window.confirm('Supprimer la commande ' + ref + ' ?')) return;
      ecrire(CLES.commandes, commandes().filter(function (c) { return c.ref !== ref; }));
      rendrePanneau();
      toast('Commande supprimée');
    } else if (b.hasAttribute('data-stock')) {
      var p = produitDe(b.closest('[data-produit]').getAttribute('data-produit'));
      var taille = b.getAttribute('data-stock');
      var retour = p.indispo.indexOf(taille) !== -1;
      var indispo = retour ? p.indispo.filter(function (x) { return x !== taille; }) : p.indispo.concat(taille);
      modifierProduit(p.id, { indispo: indispo });
      rendrePanneau();
      var attente = demandes().filter(function (d) { return d.type === 'restock' && d.produit === p.id && d.taille === taille; }).length;
      toast(retour && attente ? pluriel(attente, 'client') + ' à prévenir (onglet Demandes)'
                              : 'Taille ' + libelleTaille(taille) + (retour ? ' en stock' : ' épuisée'));
    } else if (b.hasAttribute('data-avis')) {
      basculerAvis(b.getAttribute('data-avis'));
      rendrePanneau();
    } else if (b.hasAttribute('data-monter') || b.hasAttribute('data-descendre') ||
               b.hasAttribute('data-oter-course')) {
      var cle = b.getAttribute('data-monter') || b.getAttribute('data-descendre') ||
                b.getAttribute('data-oter-course');
      var morceaux = cle.split('|');
      var lid = morceaux[0], rang = Number(morceaux[1]);
      if (b.hasAttribute('data-monter')) deplacerCourse(lid, rang, -1);
      else if (b.hasAttribute('data-descendre')) deplacerCourse(lid, rang, 1);
      else {
        ecrireTournee(lid, tourneeDe(lid).filter(function (x, i) { return i !== rang; }));
      }
      rendrePanneau();
    } else if (b.hasAttribute('data-mdp')) {
      var lv = livreurDe(b.getAttribute('data-mdp'));
      if (!lv) return;
      var nouveau = window.prompt('Nouveau mot de passe pour ' + lv.nom + ' :', lv.mdp);
      if (nouveau === null) return;
      if (nouveau.trim().length < 4) { toast('4 caractères minimum'); return; }
      lv.mdp = nouveau.trim();
      enregistrerLivreurs(chargerLivreurs());
      rendrePanneau();
      toast('Mot de passe changé');
    } else if (b.hasAttribute('data-bascule')) {
      var lb = livreurDe(b.getAttribute('data-bascule'));
      if (!lb) return;
      var tous = chargerLivreurs();
      tous.forEach(function (x) { if (x.id === lb.id) x.actif = x.actif === false; });
      enregistrerLivreurs(tous);
      if (lb.actif === false && sessionLivreur() && sessionLivreur().id === lb.id) fermerSessionLivreur();
      rendrePanneau();
      toast(lb.nom + (lb.actif === false ? ' désactivé' : ' réactivé'));
    } else if (b.hasAttribute('data-oter-livreur')) {
      var ls = livreurDe(b.getAttribute('data-oter-livreur'));
      if (!ls) return;
      if (!window.confirm('Supprimer ' + ls.nom + ' et sa tournée ?')) return;
      enregistrerLivreurs(chargerLivreurs().filter(function (x) { return x.id !== ls.id; }));
      var tt = tournees();
      delete tt[ls.id];
      ecrire(CLES.tournees, tt);
      if (sessionLivreur() && sessionLivreur().id === ls.id) fermerSessionLivreur();
      rendrePanneau();
      toast('Livreur supprimé');
    }
  });

  $('#adminPanneau').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.id === 'formLivreur') {
      var err = $('#lvErreur');
      var nom = f.elements.lvNom ? '' : $('#lvNom').value.trim();
      var tel = $('#lvTel').value.trim();
      var mdp = $('#lvMdp').value.trim();
      if (!nom) return signaler($('#lvNom'), 'Indiquez le nom du livreur.', err);
      if (mdp.length < 4) return signaler($('#lvMdp'), 'Le mot de passe compte au moins 4 caractères.', err);
      var tous = chargerLivreurs();
      var nouveau = 'liv-' + Date.now().toString(36), n = 2;
      while (livreurDe(nouveau)) { nouveau = nouveau + '-' + n; n++; }
      tous.push({ id: nouveau, nom: nom, tel: tel, mdp: mdp, actif: true });
      enregistrerLivreurs(tous);
      err.hidden = true;
      rendrePanneau();
      toast(nom + ' ajouté');
      return;
    }
    var id = f.closest('[data-produit]').getAttribute('data-produit');
    function montant(v) { return v.trim() === '' ? null : Math.round(Number(v.trim().replace(',', '.')) * 100) / 100; }
    var prix = montant(f.elements.prix.value), promo = montant(f.elements.promo.value);
    if (!(prix > 0)) { toast('Le prix doit être supérieur à 0 €'); return; }
    if (promo !== null && !(promo > 0 && promo < prix)) { toast('La promo doit être entre 0 € et le prix'); return; }
    modifierProduit(id, { prix: prix, promo: promo });
    rendrePanneau();
    toast('Prix enregistré');
  });

  function montrerGestion() {
    $('#verrou').hidden = adminOuvert;
    $('#administration').hidden = !adminOuvert;
    if (adminOuvert) rendrePanneau();
  }
  $('#formVerrou').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#verrouErreur');
    if ($('#mdp').value.trim().toLowerCase() === C.motDePasse) {
      err.hidden = true;
      $('#mdp').removeAttribute('aria-invalid');
      adminOuvert = true;
      montrerGestion();
      $('#adminOnglets .actif').focus();
    } else {
      signaler($('#mdp'), 'Mot de passe incorrect.', err);
    }
  });
  $('#btnQuitter').addEventListener('click', function () {
    adminOuvert = false;
    $('#mdp').value = '';
    location.hash = '#/';
  });


  /* -------------------------------------------------------
     Écran livreur : verrou et actions de tournée
     ------------------------------------------------------- */
  $('#formLivreurMdp').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#livreurErreur');
    var id = $('#livreurQui').value;
    if (!id) { signaler($('#livreurQui'), 'Choisissez votre nom.', err); return; }
    var l = livreurDe(id);
    if (!l || l.actif === false) { signaler($('#livreurQui'), 'Ce livreur n\'est plus actif.', err); return; }
    if ($('#livreurMdp').value !== l.mdp) {
      signaler($('#livreurMdp'), 'Mot de passe incorrect.', err);
      return;
    }
    err.hidden = true;
    ouvrirSessionLivreur(id);
    rendreLivreur();
    toast('Bonjour ' + l.nom);
  });
  $('#btnQuitterLivreur').addEventListener('click', function () {
    fermerSessionLivreur();
    location.hash = '#/';
  });
  $('#livreurListe').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-course-avancer')) {
      avancerCourse(b.getAttribute('data-course-avancer'), false);
    } else if (b.hasAttribute('data-course-partir')) {
      var rp = b.getAttribute('data-course-partir');
      var cp = commandeDe(rp);
      avancerCourse(rp, false, cp ? etapeEnRoute(etapesDe(cp)) : null);
    } else if (b.hasAttribute('data-course-livrer')) {
      avancerCourse(b.getAttribute('data-course-livrer'), true);
    }
  });

  /* Côté boutique : création et réglage des tournées */
  $('#adminPanneau').addEventListener('change', function (e) {
    var s = e.target.closest('[data-ajout]');
    if (!s || !s.value) return;
    var id = s.getAttribute('data-ajout');
    if (!livreurDe(id)) return;
    ecrireTournee(id, tourneeDe(id).concat(s.value));
    rendrePanneau();
    toast(s.value + ' ajoutée à la tournée');
  });

  /* -------------------------------------------------------
     Routeur
     ------------------------------------------------------- */
  var TITRES = { '/': 'Sneakers & Streetwear', '/suivi': 'Suivi de commande', '/commande': 'Commande',
                 '/avis': 'Laisser un avis', '/gestion': 'Gestion', '/infos': 'Informations',
                 '/livreur': 'Espace livreur' };
  var SECTIONS = ['catalogue', 'drops', 'journal', 'avis'];
  var vueCourante = null;
  var etaitFiche = false;

  function montrerVue(r) {
    $$('.vue').forEach(function (v) { v.classList.toggle('actif', v.getAttribute('data-vue') === r); });
    $$('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === r) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    vueCourante = r;
  }

  function afficher() {
    var h = location.hash.replace(/^#/, '');
    var parts = h.split('/');            /* "/suivi/MB-1" -> ["", "suivi", "MB-1"] */
    fermerDialogue($('#recherche'));

    if (parts[1] === 'produit') {
      if (vueCourante === null) montrerVue('/');
      ficheDepuisSite = etaitFiche ? ficheDepuisSite : arriveeInterne;
      fermerPanier();
      if (ouvrirFiche(parts[2])) { etaitFiche = true; arriveeInterne = true; return; }
      location.replace('#/');
      return;
    }

    var retourDeFiche = etaitFiche;
    etaitFiche = false;
    fiche = null;
    fermerDialogue($('#modal'));

    var ancre = SECTIONS.indexOf(h) !== -1 ? h : null;
    var r = ancre || !parts[1] ? '/' : '/' + parts[1];
    if (!TITRES[r]) r = '/';
    var change = r !== vueCourante;
    if (change) fermerPanier();
    montrerVue(r);
    document.title = 'L\'ACCESSIBLE 69 — ' + TITRES[r];

    if (r === '/suivi')    rendreSuivi(parts[2] ? '#' + parts[2] : null);
    if (r === '/commande') rendreCommande();
    if (r === '/avis')     rendreAvis();
    if (r === '/infos')    rendreInfos(parts[2]);
    if (r === '/gestion')  montrerGestion();
    if (r === '/livreur')  rendreLivreur();

    if (retourDeFiche && r === '/') {
      /* on revient d'une fiche : la page ne bouge pas */
    } else if (ancre) {
      var cible = document.getElementById(ancre === 'avis' ? 'avis' : ancre);
      cible.scrollIntoView({ behavior: change ? 'auto' : 'smooth' });
    } else if (r === '/suivi' && parts[2] && commandeDe(parts[2])) {
      /* après une commande ou depuis la gestion : on montre directement l'avancement */
      $('#suiviResultat').scrollIntoView({ behavior: 'instant' });
      $('#contenu').focus({ preventScroll: true });
    } else if (arriveeInterne) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      $('#contenu').focus({ preventScroll: true });
    }
    arriveeInterne = true;
    if (ouvrirPanierApres) { ouvrirPanierApres = false; ouvrirPanier(); }
  }
  var arriveeInterne = false;
  window.addEventListener('hashchange', afficher);

  /* Un lien d'ancre déjà actif doit tout de même faire défiler */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var h = a.getAttribute('href');
    if (h === '#contenu') { e.preventDefault(); $('#contenu').focus(); return; }
    if (a.closest('#drawer')) fermerPanier();
    if (h === location.hash && SECTIONS.indexOf(h.slice(1)) !== -1) {
      e.preventDefault();
      document.getElementById(h.slice(1)).scrollIntoView();
    }
  });

  /* Si le client suit sa commande dans un onglet pendant que la boutique
     la fait avancer dans un autre, la page se met à jour toute seule. */
  window.addEventListener('storage', function (e) {
    if (e.key === CLES.commandes) {
      if (vueCourante === '/suivi' && suiviRef) { rendreSuivi(suiviRef); toast('Suivi mis à jour'); }
      if (vueCourante === '/gestion' && adminOuvert) rendrePanneau();
    }
    if (e.key === CLES.stock) toutRafraichir();
    if (e.key === CLES.tournees || e.key === CLES.livreurs || e.key === CLES.commandes) {
      if (vueCourante === '/livreur') rendreLivreur();
      if (vueCourante === '/gestion' && adminOuvert && ongletActif === 'livreurs') rendrePanneau();
    }
    if (e.key === CLES.theme) appliquerTheme(themeActif());
  });

  /* -------------------------------------------------------
     Divers
     ------------------------------------------------------- */
  var minuteur = null;
  function toast(texte) {
    var t = $('#toast');
    t.textContent = texte;
    t.classList.add('on');
    clearTimeout(minuteur);
    minuteur = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !pile.length) return;
    var haut = pile[pile.length - 1].el;
    if (haut.id === 'modal') quitterFiche(); else fermerDialogue(haut);
  });

  $('#retourPanier').addEventListener('click', function () { location.hash = '#/'; setTimeout(ouvrirPanier, 50); });

  $('#btnReset').addEventListener('click', function () {
    if (!window.confirm('Effacer le panier, les commandes et les réglages de la démonstration ?')) return;
    Object.keys(CLES).forEach(function (k) {
      delete memoire[CLES[k]];
      try { localStorage.removeItem(CLES[k]); } catch (e) {}
    });
    location.hash = '#/';
    location.reload();
  });

  var header = $('#header');
  window.addEventListener('scroll', function () {
    header.classList.toggle('is-scrolled', window.scrollY > 30);
  }, { passive: true });

  /* -------------------------------------------------------
     Démarrage
     ------------------------------------------------------- */
  appliquerTheme(themeActif());
  chargerCatalogue();
  chargerLivreurs();
  semerExemples();
  chargerPanier();
  $('#cPays').innerHTML = (C.paysEurope || []).map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('');
  $('#footerLivraison').textContent = 'Lyon : ' + euros(C.livraison.frais) + ', offerte dès ' +
    euros(C.livraison.gratuiteAPartirDe) + '. Commande minimum ' + euros(C.livraison.minimum) + '. Sous 48 h.';
  rendreFiltres();
  rendreGrille();
  rendreDrops();
  rendreAvis();
  majPanier();
  afficher();
})();

/* =========================================================
   ENVOIS : suivi logistique des colis
   Ajoute apres coup, sans toucher au reste du fichier.
   ========================================================= */
(function () {
  'use strict';

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  var C = (typeof BOUTIQUE !== 'undefined' && BOUTIQUE) ? BOUTIQUE : {};
  var CLES = {
    commandes: 'l69v3.commandes',
    envois:    'l69v3.envois'
  };
  var memoire = {};

  function lire(cle, defaut) {
    try {
      var v = localStorage.getItem(cle);
      if (v !== null) return JSON.parse(v);
    } catch (e) {}
    return memoire.hasOwnProperty(cle) ? JSON.parse(memoire[cle]) : defaut;
  }
  function ecrire(cle, valeur) {
    memoire[cle] = JSON.stringify(valeur);
    try { localStorage.setItem(cle, memoire[cle]); } catch (e) {}
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function euros(n) {
    return Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  }
  function dateLisible(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) +
           ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function nombre(n) { return Number(n).toFixed(1).replace('.', ','); }

  function etapesEnvoi() {
    return (C.etapesEnvoi && C.etapesEnvoi.length) ? C.etapesEnvoi : (C.etapes || []);
  }
  function estLivree(c) { return c && c.etape >= etapesEnvoi().length - 1; }

  function commandes() { return lire(CLES.commandes, []) || []; }
  function modifier(ref, fn) {
    var l = commandes();
    l.forEach(function (c) { if (c.ref === ref) fn(c); });
    ecrire(CLES.commandes, l);
  }

  function envois() {
    return commandes().filter(function (c) { return c.acheminement === 'envoi'; });
  }
  function poidsEnvoi(c) {
    return (c.articles || []).reduce(function (s, a) {
      return s + (a.poids || 1) * (a.qte || 1);
    }, 0);
  }
  function zoneDe(c) {
    var zones = (C.envoi && C.envoi.zones) || [];
    for (var i = 0; i < zones.length; i++) if (zones[i].cle === c.zone) return zones[i];
    return zones[0] || { cle: 'france', label: 'France métropolitaine', delai: '' };
  }
  function preparateurs() {
    return [
      { cle: '',       nom: 'Non assigné' },
      { cle: 'karim',  nom: 'Karim' },
      { cle: 'sofiane', nom: 'Sofiane' }
    ];
  }
  function etatDe(c) {
    if (estLivree(c)) return 'parti';
    if (c.pret) return 'pret';
    return 'prep';
  }
  function joursDepuis(iso) {
    var j = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return j <= 0 ? 0 : j;
  }
  /* Une urgence : passé 2 jours sans expédition, à traiter. */
  function enRetard(c) {
    return !estLivree(c) && !c.pret && joursDepuis(c.date) >= 2;
  }

  /* Etat de la section, garde d'un rendu a l'autre */
  var etat = { filtre: 'tous', zone: '', tri: 'ancien' };

  function rendreEnvois() {
    var p = document.getElementById('adminPanneau');
    if (!p) return;

    var l = envois();
    var prep = l.filter(function (c) { return etatDe(c) === 'prep'; });
    var prets = l.filter(function (c) { return etatDe(c) === 'pret'; });
    var partis = l.filter(function (c) { return etatDe(c) === 'parti'; });
    var retard = l.filter(enRetard);

    var vues = { tous: l, prep: prep, pret: prets, parti: partis, retard: retard };
    var liste = vues[etat.filtre] || l;

    if (etat.zone) {
      liste = liste.filter(function (c) { return c.zone === etat.zone; });
    }
    liste = liste.slice();
    if (etat.tri === 'ancien')  liste.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    if (etat.tri === 'recent')  liste.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    if (etat.tri === 'montant') liste.sort(function (a, b) { return b.total - a.total; });
    if (etat.tri === 'poids')   liste.sort(function (a, b) { return poidsEnvoi(b) - poidsEnvoi(a); });
    if (etat.tri === 'zone')    liste.sort(function (a, b) { return String(a.zone).localeCompare(String(b.zone), 'fr'); });

    /* Totaux par zone, sur toute la selection, pas seulement l'affichage */
    var zones = (C.envoi && C.envoi.zones) || [];
    var totaux = zones.map(function (z) {
      var dedans = l.filter(function (c) { return c.zone === z.cle; });
      return {
        zone: z,
        nb: dedans.length,
        poids: dedans.reduce(function (s, c) { return s + poidsEnvoi(c); }, 0),
        frais: dedans.reduce(function (s, c) { return s + (c.frais || 0); }, 0)
      };
    });

    var onglets = [
      { cle: 'tous',  nom: 'Tous',        nb: l.length },
      { cle: 'prep',  nom: 'À préparer',  nb: prep.length },
      { cle: 'pret',  nom: 'Prêts',       nb: prets.length },
      { cle: 'parti', nom: 'Expédiés',    nb: partis.length },
      { cle: 'retard', nom: 'En retard',  nb: retard.length }
    ];

    p.innerHTML =
      '<div class="admin__bloc">' +
        '<h3 class="admin__titre-2">Envois de colis</h3>' +
        '<p class="admin__aide">Les commandes en envoi postal, séparées de la livraison à domicile. ' +
          'Marquez un colis prêt quand il est emballé, puis expédié quand il part. Les frais sont ' +
          'calculés selon le poids et la zone.</p>' +
      '</div>' +

      '<div class="tuiles envoi-totaux">' +
        tuile('Colis à traiter', String(partis.length === l.length && l.length ? 0 : l.length - partis.length)) +
        tuile('Poids total', nombre(l.reduce(function (s, c) { return s + poidsEnvoi(c); }, 0)) + ' kg') +
        tuile('Frais encaissés', euros(l.reduce(function (s, c) { return s + (c.frais || 0); }, 0))) +
        tuile('En retard', String(retard.length)) +
      '</div>' +

      '<div class="envoi-onglets">' +
        onglets.map(function (o) {
          return '<button class="chip' + (o.cle === etat.filtre ? ' actif' : '') + '" type="button" ' +
            'data-envoi-filtre="' + esc(o.cle) + '" aria-pressed="' + (o.cle === etat.filtre) + '">' +
            esc(o.nom) + ' · ' + o.nb + '</button>';
        }).join('') +
      '</div>' +

      '<div class="envois-tete">' +
        '<select class="filters__select" id="envoiZone" aria-label="Filtrer par zone">' +
          '<option value="">Toutes les zones</option>' +
          zones.map(function (z) {
            return '<option value="' + esc(z.cle) + '"' + (etat.zone === z.cle ? ' selected' : '') + '>' +
              esc(z.label) + '</option>';
          }).join('') +
        '</select>' +
        '<select class="filters__select" id="envoiTri" aria-label="Trier les envois">' +
          ['ancien:Plus ancien d\'abord', 'recent:Plus récent d\'abord', 'montant:Montant décroissant',
           'poids:Poids décroissant', 'zone:Par zone'].map(function (o) {
            var m = o.split(':');
            return '<option value="' + m[0] + '"' + (etat.tri === m[0] ? ' selected' : '') + '>' +
              esc(m[1]) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +

      '<div class="admin__bloc envoi-groupe">' +
        '<div class="envoi-groupe__tete"><h3>Récapitulatif par zone</h3>' +
          '<span>Frais de port et poids, pour préparer la tournée du transporteur.</span></div>' +
        totaux.map(function (t) {
          return '<div class="envoi-ligne">' +
            '<span class="envoi-ligne__txt"><b>' + esc(t.zone.label) + '</b>' +
              '<small>' + esc(t.zone.delai || '') + ' · ' + t.nb + ' colis · ' +
              nombre(t.poids) + ' kg</small></span>' +
            '<span class="envoi-ligne__droite"><b>' + euros(t.frais) + '</b>' +
              '<small>frais de port</small></span>' +
          '</div>';
        }).join('') +
      '</div>' +

      '<div class="admin__bloc envoi-groupe">' +
        '<div class="envoi-groupe__tete"><h3>Colis</h3>' +
          '<span>' + liste.length + ' affiché' + (liste.length > 1 ? 's' : '') + '</span></div>' +
        (liste.length ? liste.map(ligneEnvoi).join('')
                      : '<p class="ordre-vide">Aucun colis dans cette vue.</p>') +
      '</div>';
  }

  function tuile(lbl, val) {
    return '<div class="tuile"><span class="tuile__lbl">' + esc(lbl) + '</span>' +
           '<b class="tuile__val">' + esc(val) + '</b></div>';
  }

  function ligneEnvoi(c) {
    var a = c.adresse || {};
    var retour = estLivree(c);
    var pret = !!c.pret;
    var zone = zoneDe(c);
    var poids = poidsEnvoi(c);
    var retard = enRetard(c);
    var etatTxt = retour ? 'Expédié' : (pret ? 'Prêt à partir' : 'À préparer');

    return '<div class="envoi-ligne" data-envoi="' + esc(c.ref) + '">' +
      '<span class="envoi-ligne__txt">' +
        '<b>' + esc(c.ref) + ' · ' + esc(a.nom || '') + '</b>' +
        '<small>' + esc(a.adresse || '') + ', ' + esc(a.cp || '') + ' ' + esc(a.ville || '') +
          (a.pays && a.pays !== 'France' ? ', ' + esc(a.pays) : '') + '</small>' +
        '<small>' + esc(zone.label) + ' · ' + nombre(poids) + ' kg · ' + esc(etatTxt) +
          (retard ? ' · en attente depuis ' + joursDepuis(c.date) + ' jours' : '') + '</small>' +
        '<small>Commandé le ' + dateLisible(c.date) + '</small>' +
      '</span>' +
      '<span class="envoi-ligne__droite">' +
        '<b>' + euros(c.total) + '</b>' +
        '<small>port ' + euros(c.frais || 0) + '</small>' +
        (c.paiement === 'ligne' ? '<span class="course__ok">Payé</span>'
                                : '<span class="course__cash">À encaisser</span>') +
        '<button class="btn btn--ghost btn--sm" type="button" data-envoi-pret="' + esc(c.ref) + '">' +
          (pret ? 'Annuler « prêt »' : 'Colis prêt') + '</button>' +
        '<button class="btn btn--accent btn--sm" type="button" data-envoi-parti="' + esc(c.ref) + '"' +
          (retour ? ' disabled' : '') + '>' + (retour ? 'Parti' : 'Marquer expédié') + '</button>' +
      '</span>' +
    '</div>';
  }

  /* Un colis prêt puis expédié suit les étapes du suivi client. */
  function marquerPret(ref) {
    modifier(ref, function (c) { c.pret = !c.pret; });
    rendreEnvois();
  }
  function marquerParti(ref) {
    modifier(ref, function (c) {
      c.pret = true;
      var e = etapesEnvoi();
      c.etape = e.length - 1;
      c.histo = c.histo || {};
      for (var k in c.histo) if (Number(k) > c.etape) delete c.histo[k];
      c.histo[c.etape] = new Date().toISOString();
      c.expedieLe = c.histo[c.etape];
    });
    rendreEnvois();
  }

  /* Delegation : la section est redessinee a chaque action. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-envoi-filtre], [data-envoi-pret], [data-envoi-parti]');
    if (!b) return;
    if (b.hasAttribute('data-envoi-filtre')) {
      etat.filtre = b.getAttribute('data-envoi-filtre');
      rendreEnvois();
    } else if (b.hasAttribute('data-envoi-pret')) {
      marquerPret(b.getAttribute('data-envoi-pret'));
    } else {
      marquerParti(b.getAttribute('data-envoi-parti'));
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'envoiZone') { etat.zone = e.target.value; rendreEnvois(); }
    if (e.target.id === 'envoiTri')  { etat.tri = e.target.value;  rendreEnvois(); }
  });

  /* La vue est rendue par le panneau de gestion, comme les autres onglets. */

  window.rendreEnvois = function (etatPartage) {
    if (etatPartage) etat = etatPartage;
    else if (window.envoiEtat) etat = window.envoiEtat;
    rendreEnvois();
    if (window.envoiEtat) {
      window.envoiEtat.filtre = etat.filtre;
      window.envoiEtat.zone = etat.zone;
      window.envoiEtat.tri = etat.tri;
    }
  };
})();
