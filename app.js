/* =========================================================
   L'ACCESSIBLE 69 — MAQUETTE v3
   Tout le site : vitrine, recherche, fiche, panier, commande,
   suivi, informations légales et espace de gestion.
   Aucune dépendance. Les réglages viennent de config.js.
   Sans Supabase configuré : tout reste dans le navigateur.
   Avec Supabase (voir supabase.js) : commandes, avis, stock,
   demandes, livreurs et tournées sont partagés en base.
   ========================================================= */
(function () {
  'use strict';

  var C = (typeof BOUTIQUE !== 'undefined' && BOUTIQUE) ? BOUTIQUE : {};
  var DB = window.L69 || { actif: false };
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
    sessionLivreur: 'l69v3.sessionLivreur',
    jetons:    'l69v3.jetons',
    reglages:  'l69v3.reglages'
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
    if (DB.actif && DB.partage(cle)) return DB.lire(cle);
    try {
      var v = localStorage.getItem(cle);
      if (v !== null) return JSON.parse(v);
    } catch (e) {}
    return memoire.hasOwnProperty(cle) ? JSON.parse(memoire[cle]) : defaut;
  }
  function ecrire(cle, valeur) {
    if (DB.actif && DB.partage(cle)) return DB.ecrire(cle, valeur);
    memoire[cle] = JSON.stringify(valeur);
    try { localStorage.setItem(cle, memoire[cle]); } catch (e) {}
    return Promise.resolve();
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
  /* Contact client : e-mail ou numéro WhatsApp. Les numéros se comparent
     sur leurs 9 derniers chiffres (06… et +33 6… sont le même). */
  function numeroValide(v) { return /^[\d\s().+-]+$/.test(v) && chiffresDe(v).length >= 9; }
  function contactValide(v) { return emailValide(v) || numeroValide(v); }
  function contactCorrespond(c, v) {
    if (emailValide(v)) return !!c.email && c.email.toLowerCase() === v.toLowerCase();
    return numeroValide(v) && !!c.whatsapp && chiffresDe(c.whatsapp).slice(-9) === chiffresDe(v).slice(-9);
  }
  /* Le commercant renseigne son propre numero dans la gestion :
     le client l'envoie d'un geste depuis le bouton de commande. */
  function numeroBoutique() {
    var r = lire(CLES.reglages, {}) || {};
    return String(r.whatsapp || (C.commercant && C.commercant.whatsapp) || '').trim();
  }
  /* Le message part a la CONFIRMATION du paiement, pas a la commande.
     Il precise le mode de reception, le mode de paiement, le montant
     et le detail du reglement. */
  function lienVersBoutique(ref, total, nom, mode, detail, c) {
    var v = numeroBoutique();
    if (!numeroValide(v)) return null;
    var n = chiffresDe(v);
    if (n.charAt(0) === '0') n = '33' + n.slice(1);
    var labels = { ligne: 'Carte bancaire', especes: 'Espèces à la livraison',
                   virement: 'Virement instantané', pcs: 'Coupon PCS' };
    var l = [];
    l.push('Bonjour, commande ' + ref + ' sur L\'ACCESSIBLE 69' +
      (nom ? ', au nom de ' + nom : '') + '.');
    l.push('');
    if (c) l.push('Mode de réception : ' + libelleAcheminement(c));
    if (mode) l.push('Mode de paiement : ' + (labels[mode] || mode));
    if (total != null && total > 0) l.push('Montant : ' + euros(total));
    if (detail) l.push((mode === 'pcs' ? 'Codes de rechargement : ' : 'Référence du virement : ') + detail);
    if (c) {
      var a = c.adresse || {};
      l.push('');
      l.push('Livraison : ' + [a.nom, a.adresse, a.cp + ' ' + a.ville]
        .filter(Boolean).join(', '));
      if (c.whatsapp) l.push('WhatsApp client : ' + c.whatsapp);
    }
    if (mode === 'virement' || mode === 'pcs') {
      l.push('');
      l.push('Paiement déclaré par le client, à vérifier sur votre relevé avant expédition.');
    }
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(l.join('\n'));
  }

  /* Ce que le client a choisi : livraison a domicile, ou envoi postal. */
  function libelleAcheminement(c) {
    if (c.acheminement === 'envoi') {
      var z = ((C.envoi && C.envoi.zones) || []).filter(function (x) { return x.cle === c.zone; })[0];
      return 'Envoi de colis — ' + (z ? z.label + ', ' + z.delai : 'France et Europe');
    }
    return 'Livraison — ' + (C.zone.nom || 'Lyon et alentours') + ', sous 48 h';
  }

  /* Lien qui ouvre WhatsApp avec le message prêt : rien ne part tout seul */
  function lienWhatsApp(c) {
    var v = String(c.whatsapp || '').trim(), n = chiffresDe(v);
    if (!n) return '';
    if (v.charAt(0) !== '+') {
      if (n.slice(0, 2) === '00') n = n.slice(2);
      else if (n.charAt(0) === '0' && (!c.adresse.pays || c.adresse.pays === 'France')) n = '33' + n.slice(1);
      else if (n.charAt(0) === '0') return '';
    }
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(
      messageClient(c, estPremierMessage(c)));
  }
  function contactHTML(c) {
    var lien = lienWhatsApp(c);
    if (lien) return '<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="' + esc(lien) + '">Écrire sur WhatsApp</a>';
    return c.whatsapp ? '<span>WhatsApp ' + esc(c.whatsapp) + '</span>' : '';
  }
  function typeDe(c) { return c.acheminement === 'envoi' ? '📮 Envoi' : '🛵 Livraison'; }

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
      '<span class="jauge__txt">' + esc(msg) + '</span>' +
      '<span class="jauge__txt">Envoi de colis : frais calculés à l\'étape suivante.</span>';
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
    return ecrire(CLES.demandes, l);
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
    /* les avis fictifs n'apparaissent jamais sur le site branché */
    var base = (DB.actif ? [] : C.avis || []).map(function (a, i) {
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
    if (DB.actif || lire(CLES.commandes, null) !== null || CATALOGUE.length < 3) return;
    function il_y_a(h) { return new Date(Date.now() - h * 3600000).toISOString(); }
    function exemple(ref, h, nom, art, etape) {
      var sous = art.prix * art.qte, frais = fraisLivraison(sous), histo = {};
      for (var i = 0; i <= etape; i++) histo[i] = il_y_a(h - i);
      return {
        ref: ref, exemple: true, date: il_y_a(h), email: 'client@exemple.fr',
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

  /* Chaque moyen de paiement dit pour quel mode de reception il vaut.
     La livraison et l'envoi n'ont pas les memes possibilites. */
  /* Le logo d'un moyen de paiement : une image deposee dans photos/,
     que le commercant choisit d'afficher ou non. Eteint par defaut,
     pour ne jamais faire apparaitre une marque a son insu. */
  function moyenPaiementLogoAffiche(cle) {
    var r = (C.paiement || {})[cle] || {};
    if (!r.logo) return false;            /* pas de fichier : rien a afficher */
    return reglage('paiement.logo.' + cle, false) === true;
  }

  /* Le fichier existe-t-il dans photos/ ? On le verifie une fois, et
     on garde la reponse : l'interrupteur ne doit pas s'afficher si
     le commercant n'a rien depose. Le test est asynchrone, donc on
     redessine l'onglet quand la reponse arrive. */
  var logosPresent = {};
  var logosTestes = {};

  function testerLogos() {
    var liste = Object.keys(C.paiement || {});
    liste.forEach(function (cle) {
      var r = C.paiement[cle] || {};
      if (!r.logo || logosTestes[cle]) return;
      logosTestes[cle] = true;
      var img = new Image();
      img.onload = function () {
        if (!logosPresent[cle]) { logosPresent[cle] = true; if (ongletActif === 'reglages') rendrePanneau(); }
      };
      img.src = 'photos/' + r.logo;
    });
  }

  function logoPaiementHTML(cle) {
    var r = (C.paiement || {})[cle] || {};
    if (!r.logo || !logosPresent[cle]) return '';
    var on = moyenPaiementLogoAffiche(cle);
    return '<label class="bascule bascule--logo">' +
      '<input type="checkbox" data-paiement-logo="' + esc(cle) + '"' + (on ? ' checked' : '') + '>' +
      '<span class="bascule__piste" aria-hidden="true"><i></i></span>' +
      '<span class="bascule__txt"><b>Logo ' + esc(r.label || cle) + '</b>' +
      '<small>' + esc(on ? 'Affiché sur la carte du client.' : 'Masqué.') + '</small></span>' +
      '<img class="bascule__apercu" src="photos/' + esc(r.logo) + '" alt="">' +
      '</label>';
  }

  /* L'interrupteur de la page Gestion. Son etat est range dans les
     reglages de la boutique (cles « paiement.ligne », « paiement.especes »...).
     Tant que le commercant n'a rien touche, c'est config.js qui decide. */
  function moyenPaiementActif(cle) {
    var v = reglage('paiement.' + cle, null);
    if (v === null || v === undefined) {
      var r0 = (C.paiement || {})[cle];
      return !!r0 && r0.actif !== false;
    }
    return v !== false;
  }

  function paiementPossible(cle) {
    var r = (C.paiement || {})[cle];
    if (!r || !moyenPaiementActif(cle)) return false;
    if (r.livraisonSeulement && acheminement !== 'livraison') return false;
    return true;
  }
  /* Tous les moyens declares dans config.js, dans l'ordre. */
  function moyensPaiement() {
    return Object.keys(C.paiement || {}).filter(paiementPossible);
  }

  /* Les moyens qu'on peut activer : ceux que la boutique propose ou
     qu'elle a deja acceptes, meme si l'interrupteur est eteint. Sans
     ca, un moyen eteint disparaitrait de la page Gestion et on ne
     pourrait plus jamais le rallumer. */
  function moyensDeclares() {
    var vus = moyensPaiement();
    Object.keys(C.paiement || {}).forEach(function (k) {
      if (vus.indexOf(k) === -1 && moyenPaiementActif(k) === false) vus.push(k);
    });
    return vus;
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

  /* L'icone d'un moyen de paiement : le logo depose si le commercant
     l'a allume, l'emoji sinon. */
  function iconePaiementHTML(cle) {
    var r = (C.paiement || {})[cle] || {};
    if (r.logo && moyenPaiementLogoAffiche(cle)) {
      return '<img class="choix__logo" src="photos/' + esc(r.logo) + '" alt="" loading="lazy">';
    }
    return esc(r.emoji || '');
  }

  function optionPaiementHTML(cle) {
    var r = (C.paiement || {})[cle] || {};
    return '<button class="choix__option" type="button" data-paiement="' + esc(cle) + '">' +
      '<span class="choix__ico" aria-hidden="true">' + iconePaiementHTML(cle) + '</span>' +
      '<span class="choix__txt"><b>' + esc(r.label || cle) + '</b>' +
      '<small>' + esc(r.note || '') + '</small></span></button>';
  }
  function rendreChoixPaiement() {
    var dispo = moyensPaiement();
    if (dispo.indexOf(paiement) === -1) paiement = dispo[0] || 'ligne';
    var boite = $('#choixPaiement');
    boite.innerHTML = dispo.map(optionPaiementHTML).join('');
    marquerChoix(boite, 'data-paiement', paiement);
    var note = $('#paiementNote');
    var r = (C.paiement || {})[paiement] || {};
    var expl = { ligne: 'Carte bancaire, débit immédiat.',
                 especes: 'À régler au livreur, à la remise du colis.',
                 virement: 'Virement instantané : vous recevez les coordonnées après la commande.',
                 pcs: 'PCS : vous recevez le montant à charger après la commande.' };
    note.hidden = !expl[paiement];
    note.textContent = expl[paiement] || '';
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
    var bt = $('#blocTelegram');
    if (bt) {
      bt.hidden = !telegramActif();
      if (bt.hidden) { var champ = $('#cTelegram'); if (champ) champ.value = ''; }
    }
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
    /* Le moyen retenu peut avoir ete eteint par le commercant : on
       redescend sur le premier encore possible avant de facturer. */
    if (!paiementPossible(paiement)) {
      var dispo0 = moyensPaiement();
      if (dispo0.length) paiement = dispo0[0];
    }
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
      '<p class="recap__note">' + esc((C.paiement[paiement] || {}).recap || '') + '</p>';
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

    var noms = { nom: 'votre nom', adresse: 'votre adresse',
                 cp: 'le code postal', ville: 'la ville' };
    for (var k in noms) {
      if (!f.elements[k].value.trim()) return signaler(f.elements[k], 'Indiquez ' + noms[k] + '.', note);
    }
    var email = f.elements.email.value.trim(), cp = f.elements.cp.value.trim();
    var waNum = f.elements.whatsapp.value.trim();
    if (waNum && !numeroValide(waNum)) return signaler(f.elements.whatsapp, 'Ce numéro WhatsApp est incomplet.', note);
    var whatsapp = f.elements.whatsapp.value.trim();
    /* WhatsApp et e-mail sont facultatifs : le suivi reste accessible depuis cet appareil */
    if (whatsapp && !numeroValide(whatsapp)) return signaler(f.elements.whatsapp, 'Ce numéro WhatsApp est incomplet.', note);
    if (email && !emailValide(email)) return signaler(f.elements.email, 'Cette adresse e-mail n\'est pas valide.', note);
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
        nom: f.elements.nom.value.trim(), tel: f.elements.whatsapp.value.trim(),
        adresse: f.elements.adresse.value.trim(), cp: cp, ville: f.elements.ville.value.trim(),
        pays: europe ? f.elements.pays.value : 'France'
      },
      email: email,
      whatsapp: whatsapp,
      acheminement: acheminement,
      zone: acheminement === 'envoi' ? zoneEnvoi : null,
      paiement: paiement,
      articles: panier.map(function (a) {
        var p = produitDe(a.id);
        return { id: a.id, nom: nomComplet(p), photo: photoDe(p, a.coloris), taille: a.taille,
                 coloris: a.coloris, qte: a.qte, prix: prixDe(p), poids: p.poids || 1 };
      }),
      sousTotal: sous,
      frais: frais,
      total: Math.round((sous + frais) * 100) / 100,
      etape: 0,
      histo: { 0: new Date().toISOString() }
    };
    if (!DB.actif) {
      var l = commandes();
      l.unshift(cmd);
      ecrire(CLES.commandes, l);
      terminerCommande(f, cmd.ref, cmd.adresse.nom, cmd.total);
      return;
    }
    /* En base : la référence et les prix sont décidés par le serveur */
    var bouton = $('[type="submit"]', f), libelle = bouton.textContent;
    if (bouton.disabled) return;
    bouton.disabled = true;
    bouton.textContent = 'Envoi en cours…';
    DB.passerCommande(cmd).then(function (r) {
      var jetons = lire(CLES.jetons, {}) || {};
      jetons[chiffresDe(r.ref)] = r.jeton;
      ecrire(CLES.jetons, jetons);
      var nomEnvoye = f.elements.nom.value.trim();
      return DB.charger('client').catch(function () {}).then(function () {
        terminerCommande(f, r.ref, nomEnvoye, null);
      });
    }).catch(function (err) {
      signaler(null, 'Commande non envoyée. ' + err.message, note);
    }).then(function () {
      bouton.disabled = false;
      bouton.textContent = libelle;
    });
  });

  function terminerCommande(f, ref, nomClient, total) {
    var refs = lire(CLES.mesRefs, []) || [];
    refs.unshift(ref);
    refs = refs.slice(0, 10);
    ecrire(CLES.mesRefs, refs);
    if (DB.actif) {
      var tous = lire(CLES.jetons, {}) || {}, gardes = {};
      refs.forEach(function (x) { if (tous[chiffresDe(x)]) gardes[chiffresDe(x)] = tous[chiffresDe(x)]; });
      ecrire(CLES.jetons, gardes);
    }
    panier = [];
    f.reset();
    villeAuto = '';
    acheminement = 'livraison';
    paiement = 'ligne';
    zoneEnvoi = 'france';
    majPanier();
    toast('Commande ' + ref + ' enregistrée');
    location.hash = '#/paiement/' + ref.slice(1);
  }

  /* -------------------------------------------------------
     Suivi
     ------------------------------------------------------- */
  var suiviRef = null;

  /* -------------------------------------------------------
     Paiement
     Pour un envoi, le client paie AVANT l'expedition :
     sa commande nait en « paiement attendu ». Il declare
     ensuite son reglement, et la boutique valide la
     reception. Rien ne part tant que ce n'est pas fait.
     ------------------------------------------------------- */
  function paieDe(c) {
    if (c.paiement === 'ligne') return 'recu';      /* carte : automatique */
    if (c.paiement === 'especes') return 'attendu'; /* le livreur encaisse */
    return c.payeEtat || 'attendu';
  }
  function enAttenteDePaiement(c) {
    return c.acheminement === 'envoi' && paieDe(c) !== 'recu';
  }
  function libellePaie(c) {
    var e = paieDe(c);
    return e === 'recu' ? 'Paiement reçu'
         : e === 'declare' ? 'Paiement déclaré, à vérifier'
         : 'Paiement attendu';
  }
  /* Ce que la boutique envoie au client pour qu'il paie. */
  function consignePaiement(c) {
    var montant = euros(c.total);
    if (c.paiement === 'virement') {
      var iban = (lire(CLES.reglages, {}) || {}).iban || '';
      return 'Virement instantané de ' + montant + '. ' +
        (iban ? 'IBAN : ' + esc(iban) : 'La boutique vous envoie son IBAN par WhatsApp.') +
        ' Indiquez la référence ' + esc(c.ref) + ' en motif.';
    }
    if (c.paiement === 'pcs') {
      return 'Chargez ' + montant + ' sur un coupon PCS, puis saisissez vos codes ' +
        'de rechargement ci-dessous. La boutique les vérifie avant l\'expédition.';
    }
    if (c.paiement === 'especes') {
      return 'Préparez ' + montant + ' en espèces : le livreur encaisse à la remise.';
    }
    return 'Réglé par carte bancaire. Aucun autre paiement ne vous sera demandé.';
  }

  /* Le client declare son paiement : reference de virement,
     ou codes de rechargement PCS. La boutique verifie ensuite. */
  function blocPaiement(c) {
    if (c.paiement === 'ligne' || c.paiement === 'especes') return '';
    var etat = paieDe(c);
    if (etat === 'recu') {
      return '<div class="paiement__ok"><b>Paiement reçu</b>' +
        '<p>Merci. Votre commande est réglée.</p>' +
        (c.codesPcs ? '<p class="paiement__codes">Codes transmis : ' +
          esc(String(c.codesPcs).replace(/\n/g, ' · ')) + '</p>' : '') +
        '</div>';
    }
    var champ = c.paiement === 'pcs'
      ? '<div class="form__row"><label for="pcCodes">Vos codes de rechargement PCS</label>' +
        '<textarea id="pcCodes" rows="3" placeholder="Un code par ligne">' +
        esc(c.codesPcs || '') + '</textarea>' +
        '<p class="form__aide">Recopiez les codes du coupon, un par ligne. ' +
        'La boutique les vérifie avant d\'expédier.</p></div>'
      : '<div class="form__row"><label for="pcRef">Référence de votre virement</label>' +
        '<input id="pcRef" type="text" autocomplete="off" placeholder="Ex. VIR-2026-1206" ' +
        'value="' + esc(c.refVirement || '') + '"></div>';
    return '<form class="paiement" data-paiement="' + esc(c.ref) + '" novalidate>' +
      '<span class="suivi__message-lbl">' +
        (etat === 'declare' ? 'Paiement déclaré, en vérification' : 'Déclarer mon paiement') +
      '</span>' +
      '<p class="paiement__aide">' +
        (etat === 'declare'
          ? 'La boutique vérifie votre règlement. Vous n\'avez rien d\'autre à faire.'
          : (c.paiement === 'pcs'
              ? 'Saisissez les codes de votre coupon PCS.'
              : 'Indiquez la référence de votre virement.')) +
      '</p>' + champ +
      '<button class="btn btn--accent btn--block" type="submit">' +
        (etat === 'declare' ? 'Mettre à jour' : 'J\'ai payé') + '</button>' +
      '</form>';
  }

  /* -------------------------------------------------------
     Page de paiement
     Simulation complete : carte bancaire, virement, PCS ou
     especes. Aucun encaissement reel : rien n'est enregistre,
     et le bandeau de demonstration reste visible.
     ------------------------------------------------------- */
  var paiementEnCours = null;

  function algLuhn(num) {
    var n = chiffresDe(num), somme = 0, pair = false;
    for (var i = n.length - 1; i >= 0; i--) {
      var d = Number(n.charAt(i));
      if (pair) { d *= 2; if (d > 9) d -= 9; }
      somme += d;
      pair = !pair;
    }
    return n.length >= 13 && somme % 10 === 0;
  }
  function marqueCarte(num) {
    var n = chiffresDe(num);
    if (/^4/.test(n)) return 'Visa';
    if (/^5[1-5]/.test(n)) return 'Mastercard';
    if (/^3[47]/.test(n)) return 'American Express';
    return 'Carte';
  }

  function rendrePaiement(ref) {
    var c = commandeDe(ref);
    var box = $('#paiementContenu');
    if (!box) return;
    if (!c) { box.innerHTML = '<p class="suivi__vide">Commande introuvable.</p>'; return; }
    paiementEnCours = ref;

    var tete = '<div class="paiement__tete">' +
      '<span class="eyebrow">Paiement</span>' +
      '<h2 class="section__title">' + esc((C.paiement[c.paiement] || {}).label || '') + '</h2>' +
      '<p class="paiement__somme">' + euros(c.total) + '</p>' +
      '<p class="form__aide form__aide--haut">Commande ' + esc(c.ref) + ' — ' +
        esc((c.adresse && c.adresse.nom) || '') + '</p>' +
      '</div>';

    var corps = '';
    if (c.paiement === 'ligne') {
      corps =
        '<div class="demo-bar demo-bar--paiement" role="note">' +
          '<span class="demo-bar__pill"><i></i>Démo</span>' +
          '<span class="demo-bar__txt">Aucune carte n\'est demandée, aucun débit n\'a lieu. ' +
            'Testez : 4242 4242 4242 4242 fonctionne.</span>' +
        '</div>' +
        '<form class="form paiement__form" id="formCarte" novalidate>' +
          '<div class="form__row"><label for="carteNum">Numéro de carte</label>' +
            '<input id="carteNum" type="text" inputmode="numeric" autocomplete="cc-number" ' +
              'placeholder="4242 4242 4242 4242" maxlength="23"></div>' +
          '<div class="form__row form__row--2">' +
            '<div><label for="carteExp">Expiration</label>' +
              '<input id="carteExp" type="text" inputmode="numeric" autocomplete="cc-exp" ' +
                'placeholder="MM/AA" maxlength="5"></div>' +
            '<div><label for="carteCvc">Cryptogramme</label>' +
              '<input id="carteCvc" type="text" inputmode="numeric" autocomplete="cc-csc" ' +
                'placeholder="123" maxlength="4"></div>' +
          '</div>' +
          '<div class="form__row"><label for="carteNom">Nom du porteur</label>' +
            '<input id="carteNom" type="text" autocomplete="cc-name" placeholder="Tel qu\'il figure sur la carte"></div>' +
          '<p class="form__note" id="carteErreur" role="alert" hidden></p>' +
          '<button class="btn btn--accent btn--large btn--block" type="submit">' +
            'Payer ' + euros(c.total) + '</button>' +
        '</form>';
    } else if (c.paiement === 'virement') {
      var iban = (lire(CLES.reglages, {}) || {}).iban || '';
      corps =
        '<div class="paiement__etapes">' +
          '<div class="paiement__etape"><span>1</span><p>Faites un virement instantané de ' +
            '<b>' + euros(c.total) + '</b>.</p></div>' +
          '<div class="paiement__etape"><span>2</span><p>' +
            (iban ? 'IBAN : <b>' + esc(iban) + '</b>' : 'La boutique vous envoie son IBAN par WhatsApp.') +
            '</p></div>' +
          '<div class="paiement__etape"><span>3</span><p>Mettez <b>' + esc(c.ref) +
            '</b> en motif, puis indiquez la référence ci-dessous.</p></div>' +
        '</div>' +
        '<form class="form" id="formDeclare" novalidate>' +
          '<div class="form__row"><label for="decRef">Référence de votre virement</label>' +
            '<input id="decRef" type="text" autocomplete="off" placeholder="Ex. VIR-2026-1206"></div>' +
          '<p class="form__note" id="decErreur" role="alert" hidden></p>' +
          '<button class="btn btn--accent btn--large btn--block" type="submit">J\'ai payé</button>' +
        '</form>';
    } else if (c.paiement === 'pcs') {
      corps =
        '<div class="paiement__etapes">' +
          '<div class="paiement__etape"><span>1</span><p>Procurez-vous un coupon PCS.</p></div>' +
          '<div class="paiement__etape"><span>2</span><p>Chargez <b>' + euros(c.total) +
            '</b> dessus.</p></div>' +
          '<div class="paiement__etape"><span>3</span><p>Recopiez les codes de rechargement ci-dessous, ' +
            'un par ligne.</p></div>' +
        '</div>' +
        '<form class="form" id="formDeclare" novalidate>' +
          '<div class="form__row"><label for="decCodes">Vos codes de rechargement</label>' +
            '<textarea id="decCodes" rows="3" placeholder="Un code par ligne"></textarea>' +
            '<p class="form__aide">Ces codes valent de l\'argent : ils ne servent qu\'à ' +
            'vérifier votre paiement.</p></div>' +
          '<p class="form__note" id="decErreur" role="alert" hidden></p>' +
          '<button class="btn btn--accent btn--large btn--block" type="submit">J\'ai payé</button>' +
        '</form>';
    } else {
      corps =
        '<div class="paiement__etapes">' +
          '<div class="paiement__etape"><span>1</span><p>Votre commande est enregistrée.</p></div>' +
          '<div class="paiement__etape"><span>2</span><p>Préparez <b>' + euros(c.total) +
            '</b> en espèces.</p></div>' +
          '<div class="paiement__etape"><span>3</span><p>Le livreur encaisse à la remise de votre ' +
            'commande. Aucun paiement en ligne.</p></div>' +
        '</div>' +
        '<button class="btn btn--accent btn--large btn--block" type="button" ' +
          'data-paie-fini="' + esc(c.ref) + '">Voir ma commande</button>';
    }

    box.innerHTML = tete + corps;
    $('#paiementRetour').href = '#/commande';
  }

  /* La confirmation : c'est ICI que part le message vers la boutique. */
  function confirmerPaiement(ref, mode, detail) {
    var c = commandeDe(ref);
    if (!c) return;
    modifierCommande(ref, function (x) {
      if (mode === 'ligne') { x.payeEtat = 'recu'; x.paye = true; }
      else if (mode === 'especes') { x.payeEtat = 'attendu'; }
      else {
        x.payeEtat = 'declare';
        x.payeDeclare = new Date().toISOString();
        if (mode === 'pcs') x.codesPcs = detail; else x.refVirement = detail;
      }
    });
    var apres = commandeDe(ref);
    /* Le message part pour tous les modes, especes comprises :
       la boutique doit savoir qu'une course a encaisser arrive. */
    var lien = lienVersBoutique(apres.ref, apres.total, apres.adresse.nom,
      mode, detail, apres);
    if (lien) window.open(lien, '_blank', 'noopener');
    rendrePaiement(ref);
    var box = $('#paiementContenu');
    if (box) {
      box.insertAdjacentHTML('afterbegin',
        '<div class="paiement__ok"><b>' +
        (mode === 'especes' ? 'Commande confirmée'
          : mode === 'ligne' ? 'Paiement accepté'
          : 'Paiement déclaré, en vérification') + '</b>' +
        '<p>' + (mode === 'ligne'
          ? 'Votre commande est réglée. Elle part en préparation.'
          : mode === 'especes'
            ? 'Préparez ' + euros(apres.total) + ' : le livreur encaisse à la remise.'
            : 'Votre colis sera expédié dès réception de votre paiement. ' +
              'La boutique vérifie votre règlement.') + '</p>' +
        '<p><a class="btn btn--accent btn--sm" href="#/suivi/' + esc(apres.ref.slice(1)) + '">' +
          'Voir le suivi de ma commande</a></p></div>');
    }
  }

  function rendreSuivi(recherche, refusee) {
    var mesRefs = (lire(CLES.mesRefs, []) || []).filter(commandeDe);
    var cmd = refusee ? null : recherche ? commandeDe(recherche) : (mesRefs.length ? commandeDe(mesRefs[0]) : null);
    recherche = refusee || recherche;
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
        ? '<p>Aucune commande ne correspond à « ' + esc(recherche) + ' »' +
          '. Vérifiez la référence et le WhatsApp ou l\'e-mail donné à la commande.</p>'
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
          '<span class="suivi__sous-titre">' + (cmd.acheminement === 'envoi' ? '📮 Envoi de colis' : '🛵 Livraison à domicile') + '</span>' +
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
      '<div class="suivi__regler"><span class="suivi__message-lbl">' +
        'Comment régler votre commande</span>' +
        esc(consignePaiement(cmd)) +
        (enAttenteDePaiement(cmd)
          ? '<p class="suivi__attente"><b>Votre colis sera expédié dès réception de votre paiement.</b></p>'
          : '') +
      '</div>' +
      blocPaiement(cmd) +
      '<div class="suivi__actions">' +
        '<a class="btn btn--ghost btn--sm" href="#/infos/renoncer" data-renoncer="' + esc(cmd.ref) + '">Je veux être remboursé</a>' +
        (DB.actif ? '' : '<a class="btn btn--ghost btn--sm" href="#/gestion">Démo : faire avancer côté boutique</a>') +
      '</div>';
  }

  /* Le client declare son paiement. */
  $('#suiviResultat').addEventListener('submit', function (e) {
    var f = e.target.closest('[data-paiement]');
    if (!f) return;
    e.preventDefault();
    var ref = f.getAttribute('data-paiement');
    var cm = commandeDe(ref);
    if (!cm) return;
    var codes = $('#pcCodes', f), refV = $('#pcRef', f);
    var valeur = codes ? codes.value.trim() : (refV ? refV.value.trim() : '');
    if (!valeur) { toast('Indiquez votre paiement avant de valider'); return; }
    if (cm.paiement === 'pcs' && !/\\d/.test(valeur)) {
      toast('Les codes PCS sont une suite de chiffres'); return;
    }
    modifierCommande(ref, function (c) {
      c.payeEtat = 'declare';
      c.payeDeclare = new Date().toISOString();
      if (codes) c.codesPcs = valeur; else c.refVirement = valeur;
    });
    var apres = commandeDe(ref);
    var versBoutique = lienVersBoutique(apres.ref, apres.total, apres.adresse.nom,
      apres.paiement, apres.paiement === 'pcs' ? apres.codesPcs : apres.refVirement);
    if (versBoutique) window.open(versBoutique, '_blank', 'noopener');
    rendreSuivi(ref);
    toast('Paiement déclaré');
  });

  /* Page de paiement : les quatre modes. */
  $('#paiementContenu').addEventListener('submit', function (e) {
    var f = e.target;
    var ref = paiementEnCours;
    if (!ref) return;
    e.preventDefault();
    var c = commandeDe(ref);
    if (!c) return;

    if (f.id === 'formCarte') {
      var num = $('#carteNum', f).value, exp = $('#carteExp', f).value.trim();
      var cvc = $('#carteCvc', f).value.trim(), nomT = $('#carteNom', f).value.trim();
      var err = $('#carteErreur', f);
      function faute(msg, champ) {
        err.textContent = msg; err.hidden = false;
        if (champ) champ.setAttribute('aria-invalid', 'true');
        return true;
      }
      err.hidden = true;
      if (chiffresDe(num).length < 13 || !algLuhn(num)) return faute('Ce numéro de carte n\'est pas valide.', $('#carteNum', f));
      if (!/^\d{2}\/\d{2}$/.test(exp)) return faute('Indiquez l\'expiration au format MM/AA.', $('#carteExp', f));
      var mm = Number(exp.slice(0, 2)), aa = Number(exp.slice(3));
      if (mm < 1 || mm > 12) return faute('Le mois doit être entre 01 et 12.', $('#carteExp', f));
      var fin = new Date(2000 + aa, mm, 0);
      if (fin < new Date()) return faute('Cette carte est expirée.', $('#carteExp', f));
      if (cvc.length < 3) return faute('Le cryptogramme compte 3 ou 4 chiffres.', $('#carteCvc', f));
      if (!nomT) return faute('Indiquez le nom du porteur.', $('#carteNom', f));
      confirmerPaiement(ref, 'ligne', null);
      return;
    }

    if (f.id === 'formDeclare') {
      var champ = c.paiement === 'pcs' ? $('#decCodes', f) : $('#decRef', f);
      var val = champ ? champ.value.trim() : '';
      var err2 = $('#decErreur', f);
      if (!val) { err2.textContent = 'Indiquez votre paiement avant de valider.'; err2.hidden = false; return; }
      if (c.paiement === 'pcs' && !/\d/.test(val)) {
        err2.textContent = 'Les codes PCS sont une suite de chiffres.'; err2.hidden = false; return;
      }
      confirmerPaiement(ref, c.paiement, val);
      return;
    }
  });

  $('#paiementContenu').addEventListener('click', function (e) {
    var b = e.target.closest('[data-paie-fini]');
    if (!b) return;
    e.preventDefault();
    confirmerPaiement(b.getAttribute('data-paie-fini'), 'especes', null);
  });

  /* La saisie de la carte se met en forme toute seule. */
  $('#paiementContenu').addEventListener('input', function (e) {
    if (e.target.id === 'carteNum') {
      var n = chiffresDe(e.target.value).slice(0, 19);
      e.target.value = n.replace(/(.{4})/g, '$1 ').trim();
    }
    if (e.target.id === 'carteExp') {
      var d = chiffresDe(e.target.value).slice(0, 4);
      e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    }
    if (e.target.id === 'carteCvc') e.target.value = chiffresDe(e.target.value).slice(0, 4);
  });

  $('#formSuivi').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#suiviRef').value.trim().toUpperCase();
    if (!v) { toast('Saisissez votre référence'); $('#suiviRef').focus(); return; }
    var contact = $('#suiviContact').value.trim();
    var connue = commandeDe(v);
    var mienne = connue && (lire(CLES.mesRefs, []) || []).indexOf(connue.ref) !== -1;
    /* une commande passée sur cet appareil s'ouvre sans rien redemander */
    if (mienne) { rendreSuivi(v); return; }
    if (!contactValide(contact)) {
      toast('Saisissez le WhatsApp ou l\'e-mail de la commande');
      $('#suiviContact').focus();
      return;
    }
    if (DB.actif) {
      DB.suivi(v, contact).then(function (ok) { rendreSuivi(ok ? v : null, ok ? null : v); },
                                function (err) { toast(err.message); });
      return;
    }
    if (connue && contactCorrespond(connue, contact)) rendreSuivi(v);
    else rendreSuivi(null, v);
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
    ecrire(CLES.avis, l).then(function () {
      f.reset();
      noteAvis = 0;
      majEtoiles();
      toast('Merci ! Votre avis sera publié après validation.');
    }, function () {});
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
    retours: { titre: 'Retours et remboursement', html: function () {
      return '<p>Vous avez <b>' + C.retour.jours + ' jours</b> après réception pour changer d\'avis, sans donner de motif.</p>' +
        '<ul><li>Prévenez-nous avec le bouton <a href="#/infos/renoncer">Je veux être remboursé</a>.</li>' +
        '<li>Renvoyez ou rapportez l\'article sous 14 jours, complet, avec sa boîte. Les frais de retour sont à votre charge ; le dépôt en boutique est gratuit.</li>' +
        '<li>Nous remboursons le prix et la livraison standard sous 14 jours après votre déclaration. Nous pouvons attendre le retour de l\'article ou la preuve de son envoi.</li></ul>' +
        '<p>Garanties légales : conformité (2 ans) et vices cachés.</p>';
    } },
    renoncer: { titre: 'Être remboursé', html: function () {
      return '<p>Vous avez changé d\'avis ? Remplissez ce formulaire : nous vous remboursons, ' +
        'sans avoir à vous justifier.</p>' +
        '<form class="form" id="formRetract" novalidate>' +
        '<div class="form__row"><label for="rNom">Votre nom et prénom</label><input id="rNom" autocomplete="name"></div>' +
        '<div class="form__row"><label for="rRef">Numéro de votre commande</label><input id="rRef" placeholder="#MB-1234" value="' + esc(refRetractation) + '"></div>' +
        '<div class="form__row"><label for="rMail">Votre WhatsApp ou e-mail</label><input id="rMail" type="text" autocapitalize="none"></div>' +
        '<p class="form__aide">Nous vous répondons à cette adresse pour organiser le retour et le remboursement.</p>' +
        '<p class="form__note" id="rErreur" role="alert" hidden></p>' +
        '<button class="btn btn--accent btn--block" type="submit">Demander mon remboursement</button></form>';
    } },
    authenticite: { titre: 'Authenticité', html: function () {
      return '<p>Avant de partir, chaque article est contrôlé : étiquettes et référence, coutures et semelle, boîte et accessoires.</p>' +
        '<p>Origine des stocks : [fournisseurs, distributeurs ou particuliers]. Justificatif disponible : [facture, certificat].</p>' +
        '<p>Un doute après réception ? Écrivez à ' + esc(V.email) + ' avec des photos.</p>';
    } },
    cgv: { titre: 'Conditions générales de vente', html: function () {
      return '<h4>Vendeur</h4><p>' + esc(V.raisonSociale) + ', ' + esc(V.adresse) + ', SIRET ' + esc(V.siret) + '.</p>' +
        '<h4>Produits et prix</h4><p>Les articles sont décrits sur leur fiche. Les prix sont en euros, toutes taxes comprises, hors frais de livraison affichés avant validation.</p>' +
        '<h4>Commande et paiement</h4><p>La commande est ferme après validation du bouton « Commander ». Paiement par carte en ligne, en espèces à la livraison, ou par virement instantané ou PCS pour un envoi de colis. Le suivi est accessible avec la référence et le numéro WhatsApp ou l’e-mail donné à la commande.</p>' +
        '<h4>Livraison</h4><p>Délais et tarifs : voir <a href="#/infos/livraison">Livraison et envoi</a>. À défaut de livraison dans les délais, le client peut annuler dans les conditions du Code de la consommation.</p>' +
        '<h4>Remboursement et garanties</h4><p>Vous disposez de 14 jours pour changer d\'avis : voir <a href="#/infos/retours">Retours et remboursement</a>.</p>' +
        '<h4>Litiges</h4><p>Après une réclamation écrite restée sans solution, le client peut saisir gratuitement ' + esc(V.mediateur) + '. Droit français applicable.</p>';
    } },
    mentions: { titre: 'Mentions légales', html: function () {
      return '<p>' + [V.raisonSociale, V.statut, V.adresse, 'SIRET ' + V.siret, V.tva].map(esc).join('<br>') + '</p>' +
        '<p>Contact : ' + esc(V.email) + ' · ' + esc(V.telephone) + '</p><p>' + esc(V.hebergeur) + '</p>';
    } },
    confidentialite: { titre: 'Confidentialité', html: function () {
      return '<p>Responsable : ' + esc(V.raisonSociale) + '.</p>' +
        '<p>Nous collectons nom, adresse, téléphone, numéro WhatsApp et/ou e-mail, uniquement pour traiter et suivre votre commande. Durée de conservation : [à préciser]. Prestataires : [hébergeur, paiement, transporteur].</p>' +
        '<p>Vous pouvez accéder à vos données, les rectifier ou les faire effacer en écrivant à ' + esc(V.email) + ', ou saisir la CNIL.</p>' +
        (DB.actif
          ? '<p>Les commandes, avis et demandes sont enregistrés chez Supabase, notre hébergeur de données. Les polices de caractères sont chargées depuis Google Fonts.</p>'
          : '<p><b>Dans cette démonstration</b>, les données restent dans votre navigateur et ne sont envoyées nulle part. Seules les polices de caractères sont chargées depuis Google Fonts.</p>');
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
    if (!contactValide(mail)) return signaler($('#rMail'), 'Indiquez un numéro WhatsApp ou un e-mail valide.', err);
    var cmd = commandeDe(ref);
    ajouterDemande({ type: 'retractation', email: mail, ref: cmd ? cmd.ref : ref.toUpperCase(), texte: nom })
      .then(function () {
    refRetractation = '';
    $('#formRetract').outerHTML = '<div class="legal__accuse" role="status"><b>Rétractation enregistrée</b><p>' +
      esc(nom) + ', commande ' + esc(cmd ? cmd.ref : ref.toUpperCase()) + ', le ' + dateLisible(new Date().toISOString()) +
      '.</p><p>Aucun message n\'est encore envoyé à ' + esc(mail) + ' : conservez une capture de cet écran.</p></div>';
      }, function () {});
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
    if (!Array.isArray(l) && !DB.actif) {
      l = [
        { id: 'liv-1', nom: 'Karim',   tel: '06 12 34 56 78', mdp: 'livreur1', actif: true, vehicule: 'scooter' },
        { id: 'liv-2', nom: 'Sofiane', tel: '06 98 76 54 32', mdp: 'livreur2', actif: true, vehicule: 'velo' }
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

  /* Vehicules proposes : chacun a son emoji et son libelle. */
  var VEHICULES = [
    { cle: 'scooter', ico: '🛵', nom: 'Scooter' },
    { cle: 'velo',    ico: '🚲', nom: 'Vélo' },
    { cle: 'voiture', ico: '🚗', nom: 'Voiture' },
    { cle: 'camion',  ico: '🚚', nom: 'Camionnette' },
    { cle: 'moto',    ico: '🏍️', nom: 'Moto' },
    { cle: 'pied',    ico: '🚶', nom: 'À pied' }
  ];
  /* Messages prets a envoyer, que le livreur peut completer. */
  var MESSAGES_RAPIDES = [
    'Bonjour, je suis en route vers chez vous.',
    'Bonjour, je suis devant chez vous.',
    'Bonjour, je serai en retard de quelques minutes.',
    'Bonjour, je n\'arrive pas à vous joindre.',
    'Bonjour, votre commande est livrée. Merci !'
  ];
  function vehiculeDe(cle) {
    for (var i = 0; i < VEHICULES.length; i++) if (VEHICULES[i].cle === cle) return VEHICULES[i];
    return null;
  }
  /* Numero international pour le lien WhatsApp. */
  function lienWhatsApp(tel) {
    var n = String(tel || '').replace(/\D/g, '');
    if (n.length < 9) return null;
    if (n.charAt(0) === '0') n = '33' + n.slice(1);
    return 'https://wa.me/' + n;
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
    if (DB.actif) return DB.moi();
    var s = lire(CLES.sessionLivreur, null);
    if (!s || !s.id) return null;
    var l = livreurDe(s.id);
    return l && l.actif !== false ? l : null;
  }
  function ouvrirSessionLivreur(id) {
    ecrire(CLES.sessionLivreur, { id: id, depuis: new Date().toISOString() });
  }
  function fermerSessionLivreur() {
    if (DB.actif) { DB.deconnexion('livreur'); return; }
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
    if (!DB.actif) nettoyerTournees();

    var ordre = tourneeDe(l.id);
    var courses = ordre.map(commandeDe).filter(livrable);
    var faites = commandes().filter(function (c) { return c.livreur === l.id && estLivree(c); }).length;
    var caisse = courses.reduce(function (s, c) {
      return s + (c.paiement === 'especes' && !c.paye ? c.total : 0);
    }, 0);

    var vehMoi = vehiculeDe(l.vehicule) || VEHICULES[0];
    $('#livreurEntete').innerHTML =
      '<span class="admin__surtitre">Tournée de</span>' +
      '<h1 class="admin__titre">' + esc(l.nom) + '</h1>' +
      '<span class="livreur-vehicule">' + esc(vehMoi.ico) + ' ' + esc(vehMoi.nom) + '</span>';
    $('#livreurStats').innerHTML =
      tuileTournee('À livrer', courses.length) +
      tuileTournee('Livrées', faites) +
      tuileTournee('À encaisser', euros(caisse));
    $('#livreurVehicule').innerHTML =
      '<span class="choix__label">Mon véhicule</span>' +
      '<div class="vehicules" role="group" aria-label="Mon véhicule de livraison">' +
        VEHICULES.map(function (v) {
          var on = v.cle === vehMoi.cle;
          return '<button class="vehicule' + (on ? ' actif' : '') + '" type="button" ' +
            'aria-pressed="' + on + '" data-vehicule="' + esc(v.cle) + '" ' +
            'title="' + esc(v.nom) + '"><span aria-hidden="true">' + esc(v.ico) + '</span>' +
            '<small>' + esc(v.nom) + '</small></button>';
        }).join('') +
      '</div>';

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
      var wa = lienWhatsApp(a.tel);
      var veh = vehiculeDe(l.vehicule) || VEHICULES[0];
      return '<article class="course' + (i === 0 ? ' course--premiere' : '') +
        (enRoute ? ' course--route' : '') + '">' +
        '<span class="course__rang" aria-hidden="true">' + (i + 1) + '</span>' +
        '<div class="course__corps">' +
          '<div class="course__tete"><b class="course__ref">' + esc(c.ref) + '</b>' +
            '<span class="course__etape">' + esc(etapes[c.etape].label) + '</span></div>' +
          '<p class="course__nom">' + esc(a.nom || '') + '</p>' +
          '<p class="course__adresse">' + esc(a.adresse || '') + '<br>' +
            esc(a.cp || '') + ' ' + esc(a.ville || '') + '</p>' +
          '<p class="course__vehicule"><span class="course__veh-ico" aria-hidden="true">' +
            esc(veh.ico) + '</span> Livraison en ' + esc(veh.nom.toLowerCase()) + '</p>' +
          '<p class="course__contact">' +
            (a.tel ? '<a class="btn btn--ghost btn--sm" href="tel:' + esc(String(a.tel).replace(/\s/g, '')) + '">' +
              esc(a.tel) + '</a>' : '') +
            (wa ? '<a class="btn btn--ghost btn--sm" href="' + esc(wa) + '" target="_blank" rel="noopener">' +
              'WhatsApp</a>' : '') +
            contactHTML(c) +
            '<a class="btn btn--ghost btn--sm" href="#/suivi/' + esc(c.ref.slice(1)) + '">' +
              'Ouvrir le suivi</a>' +
          '</p>' +
          '<ul class="course__articles">' + arts.map(function (x) {
            return '<li><span>' + esc(x.nom) + '<small>' + esc(libelleArticle(x)) + ' × ' + x.qte +
              '</small></span></li>';
          }).join('') + '</ul>' +
          (c.message ? '<p class="course__message"><small>Message au client</small>' +
            esc(c.message) + '</p>' : '') +
          '<div class="course__pied"><b>' + euros(c.total) + '</b>' +
            (especes ? '<span class="course__cash">À encaisser</span>'
                     : '<span class="course__ok">Déjà réglé</span>') + '</div>' +
          '<div class="course__actions">' +
            '<button class="btn btn--accent btn--sm" type="button" data-course-avancer="' + esc(c.ref) + '"' +
              (fini ? ' disabled' : '') + '>' +
              (fini ? 'Terminée' : 'Passer à : ' + esc(etapes[c.etape + 1].label)) + '</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" data-course-partir="' + esc(c.ref) + '"' +
              (fini || enRoute ? ' disabled' : '') + '>' +
              (enRoute ? 'En route ✓' : 'Je pars chez vous') + '</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" data-course-livrer="' + esc(c.ref) + '"' +
              (fini ? ' disabled' : '') + '>Marquer livrée</button>' +
          '</div>' +
          '<form class="course__mot" data-mot="' + esc(c.ref) + '" novalidate>' +
            '<label for="mot-' + esc(c.ref.slice(1)) + '">Message au client</label>' +
            '<div class="course__mot-ligne">' +
              '<input id="mot-' + esc(c.ref.slice(1)) + '" type="text" autocomplete="off" ' +
                'value="' + esc(c.message || '') + '" placeholder="Un mot sur votre livraison…">' +
              '<button class="btn btn--accent btn--sm" type="submit">Enregistrer</button>' +
            '</div>' +
            '<div class="course__mot-rapides">' +
              MESSAGES_RAPIDES.map(function (m) {
                return '<button type="button" class="puce puce--mini" data-mot-rapide="' +
                  esc(c.ref) + '" data-texte="' + esc(m) + '">' + esc(m) + '</button>';
              }).join('') +
            '</div>' +
          '</form>' +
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
    if (DB.actif) { avancerEnBase(ref, livrer, cible); return; }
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

  /* En base, le serveur contrôle et applique le changement */
  var courseEnCours = false;
  function avancerEnBase(ref, livrer, cible) {
    var c = commandeDe(ref);
    if (!c || courseEnCours) return;
    var etapes = etapesDe(c), fin = etapes.length - 1;
    var i = cible != null ? cible : (livrer ? fin : c.etape + 1);
    i = Math.max(c.etape, Math.min(fin, i));
    courseEnCours = true;
    DB.avancer(c.ref, i).then(function () {
      toast(c.ref + ' : ' + etapes[i].label);
      return DB.charger('livreur').then(rendreLivreur);
    }).catch(function (err) { toast(err.message); })
      .then(function () { courseEnCours = false; });
  }

  /* ---- Côté boutique : onglet Livreurs ---- */
  function rendreAdminLivreurs() {
    if (DB.actif) nettoyerTournees();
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
          (DB.actif
            ? '<div class="form__row"><label for="lvMail">E-mail du compte (créé dans Supabase)</label>' +
              '<input id="lvMail" type="email" autocomplete="off" placeholder="livreur@exemple.fr"></div>'
            : '<div class="form__row"><label for="lvMdp">Mot de passe</label>' +
              '<input id="lvMdp" type="text" autocomplete="off" placeholder="4 caractères minimum"></div>') +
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
        euros(montant) + ' en tournée' + (DB.actif ? '' : ' · mot de passe <b>' + esc(v.mdp) + '</b>') + '</p>' +
      '<div class="vehicules vehicules--admin" role="group" ' +
        'aria-label="Véhicule de ' + esc(v.nom) + '">' +
        VEHICULES.map(function (x) {
          var on = x.cle === v.vehicule;
          return '<button class="vehicule' + (on ? ' actif' : '') + '" type="button" ' +
            'aria-pressed="' + on + '" data-veh-livreur="' + esc(v.id) + '|' + esc(x.cle) + '" ' +
            'title="' + esc(x.nom) + '"><span aria-hidden="true">' + esc(x.ico) + '</span></button>';
        }).join('') +
        '<span class="vehicules__note">Véhicule affiché au client</span>' +
      '</div>' +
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
        (DB.actif ? '' : '<button class="btn btn--ghost btn--sm" type="button" data-mdp="' + esc(v.id) + '">Mot de passe</button>') +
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
  function envois() {
    return commandes().filter(function (c) { return c.acheminement === 'envoi'; });
  }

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
    { cle: 'paiements', ico: '💳', nom: 'Paiements', sous: 'Encaissements' },
    { cle: 'avis',      ico: '⭐', nom: 'Avis',      sous: 'Modération' },
    { cle: 'reglages',  ico: '⚙️', nom: 'Réglages',  sous: 'Couleurs' }
  ];
  function vide(titre, texte) { return '<div class="admin__vide"><b>' + titre + '</b>' + texte + '</div>'; }

  function rendreOnglets() {
    testerLogos();
    var compte = {
      commandes: commandes().filter(function (c) { return c.etape === 0; }).length,
      demandes: demandes().length,
      avis: toutAvis().filter(function (a) { return !a.publie && !a.exemple; }).length,
      envois: envois().filter(function (c) { return c.etape < 2; }).length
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

  /* Un lien WhatsApp pret a envoyer, avec le message de l'etape.
     Le numero est celui enregistre sur la commande. */
  function lienWhatsAppEtape(c, i) {
    var v = String(c.whatsapp || '').trim();
    if (!numeroValide(v)) return null;
    var n = chiffresDe(v);
    if (n.charAt(0) === '0') n = '33' + n.slice(1);
    else if (n.length === 9) n = '33' + n;
    var idx = Math.max(0, Math.min(etapesDe(c).length - 1, i));
    var e = etapesDe(c)[idx];
    var debut = estPremierMessage(c, idx)
      ? 'Bonjour ' + (c.adresse && c.adresse.nom ? c.adresse.nom : '') + ', votre commande '
      : 'Votre commande ';
    var texte = debut + c.ref + ' : ' + e.label.toLowerCase() + '. ' + e.texte;
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texte);
  }

  /* Le « Bonjour » n'apparait qu'au premier message. Ensuite on
     enchaine directement sur l'etape, sans le repeter. */
  /* Ce que le client doit faire pour regler sa commande.
     En demonstration rien n'est encaisse : on explique le geste. */
  function texteReglement(c) {
    var P = (C.paiement || {})[c.paiement] || {};
    var montant = '<b>' + euros(c.total) + '</b>';
    if (c.paiement === 'especes') {
      return 'Préparez ' + montant + ' en espèces. Le livreur encaisse à la remise ' +
        'de votre commande.';
    }
    if (c.paiement === 'virement') {
      return 'Votre commande est réservée. VirEZ ' + montant + ' par virement ' +
        'instantané : la boutique vous envoie ses coordonnées par WhatsApp. ' +
        'Le départ se fait dès réception.';
    }
    if (c.paiement === 'pcs') {
      return 'Votre commande est réservée. Chargez ' + montant + ' sur un coupon PCS : ' +
        'la boutique vous communique le montant exact par WhatsApp. ' +
        'Le départ se fait dès réception.';
    }
    return 'Réglé par carte bancaire. Aucun autre paiement ne vous sera demandé.';
  }

  function messageClient(c, premier) {
    var e = etapesDe(c)[c.etape];
    var debut = premier ? 'Bonjour ' + c.adresse.nom + ', votre commande '
                        : 'Votre commande ';
    return debut + c.ref + ' : ' + e.label.toLowerCase() + '. ' + e.texte;
  }
  /* Le tout premier message est celui de l'etape 0. */
  function estPremierMessage(c, i) {
    return (i == null ? c.etape : i) === 0;
  }

  var typeCommandes = 'livraison';
  function panneauCommandes() {
    var toutes = commandes();
    function duType(t) {
      return toutes.filter(function (c) { return (c.acheminement === 'envoi') === (t === 'envoi'); });
    }
    var filtres = '<div class="cmd-filtres">' + [['livraison', '🛵 Livraisons'], ['envoi', '📮 Envois']].map(function (t) {
      var on = typeCommandes === t[0];
      return '<button class="chip' + (on ? ' actif' : '') + '" type="button" aria-pressed="' + on +
        '" data-type-cmd="' + t[0] + '">' + t[1] + ' · ' + duType(t[0]).length + '</button>';
    }).join('') + '</div>';
    var l = duType(typeCommandes);
    if (!l.length) return filtres + vide(typeCommandes === 'envoi' ? 'Aucun envoi' : 'Aucune livraison',
      'Les commandes de ce type apparaîtront ici.');
    return filtres + '<div class="admin__liste">' + l.map(function (c) {
      var etapes = etapesDe(c);
      var P = (C.paiement || {})[c.paiement] || {};
      var fini = c.etape >= etapes.length - 1;
      var a = c.adresse;
      return '<article class="cmd">' +
        '<header class="cmd__tete"><div><span class="cmd__ref">' + esc(c.ref) + '</span>' +
          (c.exemple ? ' <span class="cmd__exemple">Exemple</span>' : '') +
          ' <span class="type-cmd">' + typeDe(c) + '</span>' +
          '<span class="cmd__date">' + dateLisible(c.date) + '</span></div>' +
          '<b class="cmd__total">' + euros(c.total) + '</b></header>' +
        '<div class="cmd__infos"><span><b>' + esc(a.nom) + '</b><br>' + esc(a.adresse) + '<br>' +
            esc(a.cp) + ' ' + esc(a.ville) + (a.pays && a.pays !== 'France' ? ', ' + esc(a.pays) : '') +
            '<br>' + esc(a.tel) + (c.email ? '<br>' + esc(c.email) : '') + '</span>' +
          '<span><b>' + esc(P.recap || '') + '</b><br>' +
            (c.acheminement === 'envoi' ? 'Envoi de colis' : 'Livraison') +
            (c.whatsapp ? '<br>WhatsApp ' + esc(c.whatsapp) : '') + '</span></div>' +
        '<ul class="cmd__articles">' + c.articles.map(function (x) {
          return '<li><span>' + esc(x.nom) + ' <small>' + esc(libelleArticle(x)) + '</small></span><span>× ' + x.qte + '</span></li>';
        }).join('') + '</ul>' +
        '<div class="cmd__jalons" role="group" aria-label="Étape de la commande ' + esc(c.ref) + '">' +
          etapes.map(function (e, i) {
            return '<button class="cmd__jalon' + (i <= c.etape ? ' fait' : '') + (i === c.etape ? ' encours' : '') +
              '" type="button" aria-pressed="' + (i === c.etape) + '" data-etape="' + i + '" data-ref="' + esc(c.ref) + '">' +
              '<i aria-hidden="true">' + (i < c.etape ? '✓' : e.emoji) + '</i><span>' + esc(e.label) + '</span></button>';
          }).join('') + '</div>' +
        '<form class="cmd__mot" data-mot-gestion="' + esc(c.ref) + '" novalidate>' +
          '<label for="gm-' + esc(c.ref.slice(1)) + '">Commentaire de suivi</label>' +
          '<div class="course__mot-ligne">' +
            '<input id="gm-' + esc(c.ref.slice(1)) + '" type="text" autocomplete="off" ' +
              'value="' + esc(c.message || '') + '" ' +
              'placeholder="' + esc(messageClient(c)) + '">' +
            '<button class="btn btn--accent btn--sm" type="submit">Enregistrer</button>' +
          '</div>' +
          '<p class="form__aide">Laissez vide pour reprendre le message automatique. ' +
            'Ce commentaire apparait dans le suivi du client.</p>' +
        '</form>' +
        '<div class="cmd__actions">' +
          contactHTML(c) +
          (function () {
            var wa = lienWhatsAppEtape(c, c.etape);
            return wa ? '<a class="btn btn--accent btn--sm" href="' + esc(wa) + '" target="_blank" rel="noopener">' +
              'Prévenir sur WhatsApp</a>' : '';
          })() +
          '<button class="btn btn--accent btn--sm" type="button" data-avancer data-ref="' + esc(c.ref) + '"' +
            (fini ? ' disabled' : '') + ' data-wa="' + esc(lienWhatsAppEtape(c, c.etape + 1) || '') + '">' +
            (fini ? 'Terminée ✓' : 'Passer à : ' + esc(etapes[c.etape + 1].label)) + '</button>' +
          '<a class="btn btn--ghost btn--sm" href="#/suivi/' + esc(c.ref.slice(1)) + '">Voir côté client</a>' +
          '<button class="btn btn--ghost btn--sm btn--danger" type="button" data-suppr data-ref="' + esc(c.ref) + '">Supprimer</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  /* -------------------------------------------------------
     Chiffre d'affaires : la periode se choisit, et la remise
     a zero cache les commandes anterieures sans les effacer.
     ------------------------------------------------------- */
  var periodeCA = 'jour';
  function debutPeriode(p) {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    if (p === 'semaine') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (p === 'mois') d.setDate(1);
    if (p === 'annee') { d.setMonth(0); d.setDate(1); }
    return d.getTime();
  }
  function debutZero() {
    var r = lire(CLES.reglages, {}) || {};
    return r.caZero ? new Date(r.caZero).getTime() : 0;
  }
  function commandesPeriode(p) {
    var t = Math.max(debutPeriode(p), debutZero());
    return commandes().filter(function (c) { return new Date(c.date).getTime() >= t; });
  }
  function libellePeriode(p) {
    return { jour: "Aujourd'hui", semaine: 'Cette semaine', mois: 'Ce mois', annee: 'Cette année' }[p] || p;
  }

  function panneauChiffre() {
    function somme(x) { return x.reduce(function (s, c) { return s + c.total; }, 0); }
    function tuile(lbl, val) {
      return '<div class="tuile"><span class="tuile__lbl">' + lbl + '</span><b class="tuile__val">' + val + '</b></div>';
    }
    var l = commandesPeriode(periodeCA);
    var envoyees = l.filter(function (c) { return c.acheminement === 'envoi'; });
    var livraisons = l.filter(function (c) { return c.acheminement !== 'envoi'; });
    var total = somme(l);
    var articles = l.reduce(function (s, c) {
      return s + c.articles.reduce(function (n, a) { return n + a.qte; }, 0);
    }, 0);
    var ex = l.filter(function (c) { return c.exemple; }).length;
    var zero = debutZero();

    var choix = ['jour', 'semaine', 'mois', 'annee'].map(function (p) {
      var on = p === periodeCA;
      return '<button class="chip' + (on ? ' actif' : '') + '" type="button" ' +
        'aria-pressed="' + on + '" data-periode="' + p + '">' + esc(libellePeriode(p)) + '</button>';
    }).join('');

    return '<div class="envoi-onglets">' + choix + '</div>' +
      '<p class="admin__aide">Total des commandes ' + esc(libellePeriode(periodeCA).toLowerCase()) +
        '. Frais de livraison inclus.' +
        (zero ? ' Les commandes antérieures au ' + dateLisible(new Date(zero).toISOString()) +
                ' ne sont plus comptées.' : '') + '</p>' +
      '<div class="tuiles">' + tuile('Commandes', l.length) + tuile("Chiffre d'affaires", euros(total)) +
        tuile('Panier moyen', euros(l.length ? total / l.length : 0)) +
        tuile('Articles par commande', nombre(l.length ? articles / l.length : 0)) +
        tuile('🛵 Livraisons (' + livraisons.length + ')', euros(somme(livraisons))) +
        tuile('📮 Envois (' + envoyees.length + ')', euros(somme(envoyees))) + '</div>' +
      (ex ? '<p class="admin__aide">Dont ' + pluriel(ex, 'commande d\'exemple', 'commandes d\'exemple') + '.</p>' : '') +
      '<div class="admin__bloc">' +
        '<h3 class="admin__titre-2">Remise à zéro</h3>' +
        '<p class="admin__aide">Remettre le compteur à zéro cache les commandes déjà passées : ' +
          'elles ne sont plus comptées, mais elles restent dans l\'historique et les clients ' +
          'gardent leur suivi. C\'est annulable.</p>' +
        '<div class="livreur-admin__pied">' +
          '<button class="btn btn--ghost btn--sm" type="button" data-ca-zero="1">' +
            'Remettre à zéro maintenant</button>' +
          (zero ? '<button class="btn btn--ghost btn--sm" type="button" data-ca-zero="0">' +
            'Annuler la remise à zéro</button>' : '') +
        '</div>' +
      '</div>' +
      (commandes().length ? '' : vide('Rien à calculer pour l\'instant',
        'Les chiffres se remplissent dès la première commande.'));
  }

  /* -------------------------------------------------------
     Paiements : ce qui est rentre, par moyen, et ce qui
     reste a encaisser. Trie et filtre par moyen.
     ------------------------------------------------------- */
  var paieFiltre = 'tous';
  var paieVoirCodes = {};

  function panneauPaiements() {
    var l = commandes();
    function montant(x) { return x.reduce(function (s, c) { return s + c.total; }, 0); }

    var moyens = Object.keys(C.paiement || {});
    var comptes = moyens.map(function (m) {
      var dedans = l.filter(function (c) { return c.paiement === m; });
      return { cle: m, r: C.paiement[m], nb: dedans.length, total: montant(dedans) };
    });

    /* Ce qui attend une verification de la part de la boutique */
    var aVerifier = l.filter(function (c) { return paieDe(c) === 'declare'; });
    var liste = paieFiltre === 'tous' ? l
              : l.filter(function (c) { return c.paiement === paieFiltre; });
    liste = liste.slice().sort(function (a, b) {
      return new Date(b.date) - new Date(a.date);
    });

    function tuile(lbl, val) {
      return '<div class="tuile"><span class="tuile__lbl">' + lbl + '</span><b class="tuile__val">' + val + '</b></div>';
    }

    var filtres = [{ cle: 'tous', nom: 'Tous' }].concat(comptes.map(function (x) {
      return { cle: x.cle, nom: x.r.label };
    })).map(function (f) {
      var on = f.cle === paieFiltre;
      return '<button class="chip' + (on ? ' actif' : '') + '" type="button" ' +
        'aria-pressed="' + on + '" data-paie-filtre="' + esc(f.cle) + '">' + esc(f.nom) + '</button>';
    }).join('');

    return '<div class="envoi-onglets">' + filtres + '</div>' +
      '<div class="tuiles">' +
        tuile('Encaissé', euros(montant(l.filter(function (c) { return paieDe(c) === 'recu'; })))) +
        tuile('À vérifier', String(aVerifier.length)) +
        tuile('Espèces à la livraison', euros(montant(l.filter(function (c) { return c.paiement === 'especes'; })))) +
      '</div>' +
      (aVerifier.length ? '<div class="admin__bloc"><h3 class="admin__titre-2">Paiements déclarés, à vérifier</h3>' +
        '<p class="admin__aide">Le client déclare avoir payé. Vérifiez sur votre relevé, puis validez.</p>' +
        '<div class="admin__liste">' + aVerifier.map(function (c) {
          return '<article class="paiement-ligne">' +
            '<b>' + esc(c.ref) + '</b>' +
            '<span>' + esc(c.adresse.nom) + ' · ' + esc((C.paiement[c.paiement] || {}).label || '') +
              ' · ' + euros(c.total) + '</span>' +
            '<span class="paiement-ligne__act">' +
              boutonCodes(c) +
              '<button class="btn btn--accent btn--sm" type="button" data-paie-recu="' + esc(c.ref) + '">' +
                'Paiement reçu</button>' +
            '</span>' +
          '</article>';
        }).join('') + '</div></div>' : '') +
      '<div class="admin__bloc"><h3 class="admin__titre-2">Historique par moyen</h3>' +
        '<p class="admin__aide">Tout ce qui est rentré, moyen par moyen.</p>' +
        '<div class="admin__liste">' + comptes.map(function (x) {
          return '<div class="envoi-ligne">' +
            '<span class="envoi-ligne__txt"><b>' + esc(x.r.emoji + ' ' + x.r.label) + '</b>' +
              '<small>' + pluriel(x.nb, 'commande') + '</small></span>' +
            '<span class="envoi-ligne__droite"><b>' + euros(x.total) + '</b>' +
              '<small>encaissé</small></span>' +
          '</div>';
        }).join('') + '</div></div>' +
      '<div class="admin__bloc"><h3 class="admin__titre-2">Commandes</h3>' +
        (liste.length ? '<div class="admin__liste">' + liste.map(function (c) {
          return '<div class="envoi-ligne">' +
            '<span class="envoi-ligne__txt"><b>' + esc(c.ref) + ' · ' + esc(c.adresse.nom) + '</b>' +
              '<small>' + esc((C.paiement[c.paiement] || {}).label || '') + ' · ' +
                esc(libellePaie(c)) + ' · ' + dateLisible(c.date) + '</small>' +
              (c.paiement === 'pcs' && c.codesPcs ? '<small class="paiement__codes">Codes PCS : ' +
                (paieVoirCodes[c.ref] ? esc(c.codesPcs.replace(/\n/g, ' · ')) : '••••••••') +
                '</small>' : '') +
              (c.refVirement ? '<small>Référence virement : ' + esc(c.refVirement) + '</small>' : '') +
            '</span>' +
            '<span class="envoi-ligne__droite"><b>' + euros(c.total) + '</b>' +
              boutonCodes(c) +
              (paieDe(c) !== 'recu'
                ? '<button class="btn btn--ghost btn--sm" type="button" data-paie-recu="' + esc(c.ref) + '">' +
                  'Marquer reçu</button>' : '') +
            '</span>' +
          '</div>';
        }).join('') + '</div>' : '<p class="ordre-vide">Aucune commande dans cette vue.</p>') +
      '</div>';
  }

  /* Les codes PCS ne s'affichent que sur demande : ils valent de l'argent. */
  function boutonCodes(c) {
    if (c.paiement !== 'pcs' || !c.codesPcs) return '';
    return '<button class="btn btn--ghost btn--sm" type="button" data-paie-voir="' + esc(c.ref) + '">' +
      (paieVoirCodes[c.ref] ? 'Masquer les codes' : 'Afficher les codes') + '</button>';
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
    if (!l.length) return vide('Aucune demande', 'Les alertes de retour en stock et les demandes de remboursement arrivent ici.');
    var types = { restock: '🔔 Retour en stock', arrivage: '📅 Arrivage', retractation: '↩️ Remboursement demandé' };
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

  /* Réglages de la boutique, modifiables et conservés. */
  function reglages() { return lire(CLES.reglages, {}) || {}; }
  function reglage(cle, defaut) {
    var r = reglages();
    return r.hasOwnProperty(cle) ? r[cle] : defaut;
  }
  function poserReglage(cle, valeur) {
    var r = reglages();
    r[cle] = valeur;
    ecrire(CLES.reglages, r);
  }
  /* Le pseudo Telegram n'est demandé que si la boutique l'active. */
  function telegramActif() { return reglage('telegram', true) !== false; }

  function basculePaiementHTML(cle) {
    var r = (C.paiement || {})[cle] || {};
    var on = moyenPaiementActif(cle);
    return '<label class="bascule">' +
      '<input type="checkbox" data-paiement-sw="' + esc(cle) + '"' + (on ? ' checked' : '') + '>' +
      '<span class="bascule__piste" aria-hidden="true"><i></i></span>' +
      '<span class="bascule__txt"><b>' + esc(r.emoji || '') + ' ' + esc(r.label || cle) + '</b>' +
      '<small>' + esc(on ? 'Proposé au client.' : 'Masqué du formulaire de commande.') + '</small></span>' +
      '</label>';
  }

  function logosDisponiblesHTML() {
    var liste = moyensDeclares().filter(function (cle) {
      var r = (C.paiement || {})[cle] || {};
      return r.logo && logosPresent[cle];
    });
    if (!liste.length) return '';
    return '<h3 class="admin__titre-2">Logos des moyens de paiement</h3>' +
      '<p class="admin__aide">Déposez le visuel officiel de votre prestataire dans le dossier ' +
      '<b>photos/</b>, puis allumez-le ici. Tant qu\'un logo est éteint, le client voit ' +
      'l\'icône habituelle et aucune marque n\'apparaît.</p>' +
      liste.map(logoPaiementHTML).join('');
  }

  function panneauReglages() {
    var actif = themeActif();
    return '<h3 class="admin__titre-2">Moyens de paiement acceptés</h3>' +
      '<p class="admin__aide">Éteignez ce que vous ne proposez pas : le choix disparaît ' +
      'aussitôt du formulaire de commande, et le client ne le voit plus. ' +
      'Une commande doit garder au moins un moyen de paiement allumé.</p>' +
      moyensDeclares().map(basculePaiementHTML).join('') +
      logosDisponiblesHTML() +
      '<h3 class="admin__titre-2">Options de commande</h3>' +
      '<p class="admin__aide">Ce que le client peut remplir au moment de commander. ' +
      'Le téléphone et l\'adresse restent toujours demandés ; le WhatsApp et l\'e-mail sont ' +
      'facultatifs (ils permettent de retrouver sa commande depuis un autre appareil).</p>' +
      '<div class="form__row">' +
        '<label for="optWaBoutique">WhatsApp du commerçant</label>' +
        '<input id="optWaBoutique" type="tel" inputmode="tel" autocomplete="off" ' +
          'placeholder="06 …" value="' + esc(numeroBoutique()) + '">' +
        '<p class="form__aide">Votre numéro, pour recevoir d\'un geste les commandes ' +
        'passées sur la démo. Chaque commerçant met le sien.</p>' +
      '</div>' +
      '<label class="bascule">' +
        '<input type="checkbox" id="optTelegram"' + (telegramActif() ? ' checked' : '') + '>' +
        '<span class="bascule__piste" aria-hidden="true"><i></i></span>' +
        '<span class="bascule__txt"><b>Demander le pseudo Telegram</b>' +
        '<small>Facultatif pour le client. Sert à lui envoyer la photo du colis et le suivi.</small></span>' +
      '</label>' +
      '<h3 class="admin__titre-2">Couleurs de la boutique</h3>' +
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
                   paiements: panneauPaiements,
                   livreurs: rendreAdminLivreurs };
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
    if (ongletActif === 'envois') window.rendreEnvois();
    else box.innerHTML = PANNEAUX[ongletActif]();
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

  /* Envoi : date d'expédition dès « Colis expédié ». Les deux : date de remise. */
  function dater(c) {
    if (c.acheminement === 'envoi') {
      if (c.etape >= 2) { c.expedieLe = c.expedieLe || c.histo[c.etape]; c.pret = true; }
      else delete c.expedieLe;
    }
    if (estLivree(c)) c.livreLe = c.livreLe || c.histo[c.etape];
    else delete c.livreLe;
  }
  function allerEtape(ref, i) {
    var msg = '';
    modifierCommande(ref, function (c) {
      c.etape = Math.max(0, Math.min(etapesDe(c).length - 1, i));
      c.histo = c.histo || {};
      for (var k in c.histo) if (Number(k) > c.etape) delete c.histo[k];
      c.histo[c.etape] = new Date().toISOString();
      dater(c);
      msg = ref + ' : ' + etapesDe(c)[c.etape].label;
    });
    rendrePanneau();
    toast(msg);
  }

  /* Le commentaire de suivi, ecrit depuis la gestion. */
  $('#adminPanneau').addEventListener('submit', function (e) {
    var f = e.target.closest('[data-mot-gestion]');
    if (!f) return;
    e.preventDefault();
    var ref = f.getAttribute('data-mot-gestion');
    var champ = f.querySelector('input[type="text"]');
    var texte = champ ? champ.value.trim() : '';
    if (DB.actif && DB.message) {
      DB.message(ref, texte).then(function () {
        return DB.charger('boutique');
      }).then(function () {
        rendrePanneau();
        toast(texte ? 'Commentaire enregistré' : 'Commentaire effacé');
      }).catch(function (err) { toast(err.message); });
      return;
    }
    modifierCommande(ref, function (c) {
      if (texte) c.message = texte; else delete c.message;
    });
    rendrePanneau();
    toast(texte ? 'Commentaire enregistré' : 'Commentaire effacé');
  });

  $('#adminPanneau').addEventListener('click', function (e) {
    var pf = e.target.closest('[data-paie-filtre]');
    if (pf) { paieFiltre = pf.getAttribute('data-paie-filtre'); rendrePanneau(); return; }
    var pv = e.target.closest('[data-paie-voir]');
    if (pv) {
      var rv = pv.getAttribute('data-paie-voir');
      if (paieVoirCodes[rv]) delete paieVoirCodes[rv]; else paieVoirCodes[rv] = 1;
      rendrePanneau();
      return;
    }
    var pr = e.target.closest('[data-paie-recu]');
    if (pr) {
      var ref2 = pr.getAttribute('data-paie-recu');
      modifierCommande(ref2, function (c) {
        c.payeEtat = 'recu';
        c.paye = true;
        c.payeLe = new Date().toISOString();
      });
      rendrePanneau();
      toast('Paiement reçu : ' + ref2);
      return;
    }
    var bp = e.target.closest('[data-periode]');
    if (bp) { periodeCA = bp.getAttribute('data-periode'); rendrePanneau(); return; }
    var bz = e.target.closest('[data-ca-zero]');
    if (bz) {
      var r = lire(CLES.reglages, {}) || {};
      if (bz.getAttribute('data-ca-zero') === '1') {
        if (!window.confirm('Remettre le compteur à zéro ? Les commandes déjà passées ' +
          'ne seront plus comptées. Elles restent dans l\'historique et les clients ' +
          'gardent leur suivi. C\'est annulable.')) return;
        r.caZero = new Date().toISOString();
      } else {
        delete r.caZero;
      }
      ecrire(CLES.reglages, r);
      rendrePanneau();
      toast(bz.getAttribute('data-ca-zero') === '1' ? 'Compteur remis à zéro' : 'Remise à zéro annulée');
      return;
    }
    var b = e.target.closest('button');
    if (!b || b.type === 'submit') return;
    var ref = b.getAttribute('data-ref');
    if (b.hasAttribute('data-type-cmd')) {
      typeCommandes = b.getAttribute('data-type-cmd');
      rendrePanneau();
    } else if (b.hasAttribute('data-palette')) {
      var t = b.getAttribute('data-palette');
      ecrire(CLES.theme, t);
      appliquerTheme(t);
      rendrePanneau();
      toast('Couleurs appliquées');
    } else if (b.hasAttribute('data-avancer')) {
      var lien = b.getAttribute('data-wa');
      allerEtape(ref, commandeDe(ref).etape + 1);
      if (lien) window.open(lien, '_blank', 'noopener');
    } else if (b.hasAttribute('data-etape')) {
      var i2 = Number(b.getAttribute('data-etape'));
      var l2 = lienWhatsAppEtape(commandeDe(ref), i2);
      allerEtape(ref, i2);
      if (l2) window.open(l2, '_blank', 'noopener');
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
      var comptes = chargerLivreurs();
      comptes.forEach(function (x) { if (x.id === lv.id) x.mdp = nouveau.trim(); });
      enregistrerLivreurs(comptes);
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
      var nom = $('#lvNom').value.trim();
      var tel = $('#lvTel').value.trim();
      if (!nom) return signaler($('#lvNom'), 'Indiquez le nom du livreur.', err);
      if (DB.actif) {
        var mail = $('#lvMail').value.trim();
        if (!emailValide(mail)) return signaler($('#lvMail'), 'Indiquez l\'e-mail du compte.', err);
        DB.creerLivreur(nom, tel, mail).then(function () { return DB.charger('boutique'); })
          .then(function () { rendrePanneau(); toast(nom + ' ajouté'); })
          .catch(function (x) { signaler($('#lvMail'), x.message, err); });
        return;
      }
      var mdp = $('#lvMdp').value.trim();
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
    if (DB.actif) {
      DB.connexion('boutique', $('#mdpMail').value.trim(), $('#mdp').value)
        .then(function () { return DB.charger('boutique'); })
        .then(function () {
          err.hidden = true;
          $('#mdp').value = '';
          adminOuvert = true;
          toutRafraichir();
          montrerGestion();
          $('#adminOnglets .actif').focus();
        }).catch(function (x) { signaler($('#mdp'), x.message, err); });
      return;
    }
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
  /* Mode démo : un bouton pour entrer sans compte (connexion anonyme Supabase) */
  if (DB.actif && DB.connexionDemo) {
    var btnDemo = document.createElement('button');
    btnDemo.type = 'button';
    btnDemo.className = 'btn btn--ghost btn--sm';
    btnDemo.textContent = 'Entrer en mode démo (sans compte)';
    $('#formVerrou').appendChild(btnDemo);
    btnDemo.addEventListener('click', function () {
      var err = $('#verrouErreur');
      btnDemo.disabled = true;
      DB.connexionDemo('boutique')
        .then(function () { return DB.charger('boutique'); })
        .then(function () {
          err.hidden = true;
          adminOuvert = true;
          toutRafraichir();
          montrerGestion();
          $('#adminOnglets .actif').focus();
        }).catch(function (x) { signaler(null, x.message, err); })
        .then(function () { btnDemo.disabled = false; });
    });
  }
  $('#btnQuitter').addEventListener('click', function () {
    adminOuvert = false;
    if (DB.actif) DB.deconnexion('boutique');
    $('#mdp').value = '';
    location.hash = '#/';
  });


  /* -------------------------------------------------------
     Écran livreur : verrou et actions de tournée
     ------------------------------------------------------- */
  $('#formLivreurMdp').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#livreurErreur');
    if (DB.actif) {
      DB.connexion('livreur', $('#livreurMail').value.trim(), $('#livreurMdp').value).then(function () {
        err.hidden = true;
        $('#livreurMdp').value = '';
        rendreLivreur();
        toast('Bonjour ' + DB.moi().nom);
      }).catch(function (x) { signaler($('#livreurMdp'), x.message, err); });
      return;
    }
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
  /* Interrupteurs des Réglages */
  $('#adminPanneau').addEventListener('change', function (e) {
    if (e.target.id === 'optWaBoutique') {
      var v = e.target.value.trim();
      if (v && !numeroValide(v)) { toast('Numéro trop court'); rendrePanneau(); return; }
      var r0 = lire(CLES.reglages, {}) || {};
      r0.whatsapp = v;
      ecrire(CLES.reglages, r0);
      toast(v ? 'Numéro enregistré' : 'Numéro effacé');
      return;
    }
    if (e.target.hasAttribute && e.target.hasAttribute('data-paiement-logo')) {
      var cleLg = e.target.getAttribute('data-paiement-logo');
      poserReglage('paiement.logo.' + cleLg, e.target.checked);
      rendrePanneau();
      var rLg = (C.paiement || {})[cleLg] || {};
      toast(e.target.checked ? 'Logo ' + (rLg.label || cleLg) + ' affiché'
                             : 'Logo ' + (rLg.label || cleLg) + ' masqué');
      return;
    }
    if (e.target.hasAttribute && e.target.hasAttribute('data-paiement-sw')) {
      var cleSw = e.target.getAttribute('data-paiement-sw');
      var voulu = e.target.checked;
      if (voulu === false) {
        /* On refuse d'eteindre le dernier moyen allume : une boutique
           sans paiement ne peut plus rien vendre. */
        var encore = moyensPaiement().filter(function (k) { return k !== cleSw; });
        if (!encore.length) {
          e.target.checked = true;
          toast('Gardez au moins un moyen de paiement allumé');
          return;
        }
      }
      poserReglage('paiement.' + cleSw, voulu);
      rendrePanneau();
      var rSw = (C.paiement || {})[cleSw] || {};
      toast(voulu ? (rSw.label || cleSw) + ' : proposé au client'
                  : (rSw.label || cleSw) + ' : retiré du formulaire');
      return;
    }
    if (e.target.id === 'optTelegram') {
      poserReglage('telegram', e.target.checked);
      toast(e.target.checked ? 'Le pseudo Telegram sera demandé'
                             : 'Le pseudo Telegram ne sera plus demandé');
      return;
    }
    var s = e.target.closest('[data-ajout]');
    if (!s || !s.value) return;
    var id = s.getAttribute('data-ajout');
    if (!livreurDe(id)) return;
    ecrireTournee(id, tourneeDe(id).concat(s.value));
    rendrePanneau();
    toast(s.value + ' ajoutée à la tournée');
  });

  window.rendreLivreur = rendreLivreur;
  window.rendrePanneau = rendrePanneau;
  window.VEHICULES = VEHICULES;

  /* -------------------------------------------------------
     Routeur
     ------------------------------------------------------- */
  var TITRES = { '/': 'Sneakers & Streetwear', '/suivi': 'Suivi de commande', '/commande': 'Commande',
                 '/paiement': 'Paiement',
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
    if (r === '/paiement') rendrePaiement(parts[2] ? '#' + parts[2] : null);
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
    if (DB.actif && pret && (r === '/suivi' || r === '/gestion' || r === '/livreur' || r === '/avis')) actualiser(parts[2]);
  }

  /* -------------------------------------------------------
     Base de données : chargement, attente, échec, mise à jour
     ------------------------------------------------------- */
  var pret = false, enActualisation = false;
  function contexteCourant() {
    if (vueCourante === '/gestion' && adminOuvert) return 'boutique';
    if (vueCourante === '/livreur' && DB.connecte('livreur')) return 'livreur';
    return 'client';
  }
  function etatReseau(texte, reessayer) {
    var b = $('#etatReseau');
    b.hidden = !texte;
    $('span', b).textContent = texte || '';
    $('button', b).hidden = !reessayer;
  }
  function redessiner() {
    if (contexteCourant() === 'boutique') rendrePanneau();
    if (vueCourante === '/livreur') rendreLivreur();
    if (vueCourante === '/suivi') rendreSuivi(suiviRef);
    rendreAvis();
  }
  function actualiser(refVoulue) {
    if (enActualisation) return;
    enActualisation = true;
    var ctx = contexteCourant(), stockAvant = JSON.stringify(lire(CLES.stock, {}));
    DB.charger(ctx).then(function (change) {
      etatReseau('');
      if (!change || ctx !== contexteCourant()) return;
      if (JSON.stringify(lire(CLES.stock, {})) !== stockAvant) toutRafraichir();
      if (refVoulue && vueCourante === '/suivi') rendreSuivi('#' + refVoulue);
      else redessiner();
    }).catch(function (err) {
      etatReseau(err.message, true);
      if (ctx === 'livreur' && !DB.connecte('livreur')) rendreLivreur();
    }).then(function () { enActualisation = false; });
  }
  function demarrerBase() {
    etatReseau('Chargement…');
    DB.charger('client').then(function () {
      if (DB.connecte('livreur')) return DB.charger('livreur').catch(function () {});
    }).then(function () {
      etatReseau('');
      pret = true;
      lancer();
    }).catch(function (err) {
      etatReseau('Boutique indisponible. ' + err.message, true);
    });
  }
  if (DB.actif) {
    DB.surErreur = function (err) {
      toast('Non enregistré : ' + err.message);
      setTimeout(function () { actualiser(); }, 0);
    };
    $('#etatReseau button').addEventListener('click', function () {
      if (pret) actualiser(); else demarrerBase();
    });
    setInterval(function () {
      var el = document.activeElement;
      var saisie = el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      if (!pret || document.hidden || saisie || DB.occupe()) return;
      if (vueCourante === '/gestion' || vueCourante === '/livreur' || vueCourante === '/suivi') actualiser();
    }, 20000);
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
  if (DB.actif) {
    ['#blocMdpMail', '#blocLivreurMail'].forEach(function (x) { $(x).hidden = false; });
    $('#blocLivreurQui').hidden = true;
    $$('[data-demo]').forEach(function (x) { x.hidden = true; });
  }
  function lancer() {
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
  }
  /* Le module Envois (plus bas) doit être prêt avant le premier affichage */
  window.L69base = window.L69base || null;
  window.L69coeur = { lire: lire, ecrire: ecrire, commandes: commandes, modifierCommande: modifierCommande,
                      etapesDe: etapesDe, estLivree: estLivree, cleCommandes: CLES.commandes };
  setTimeout(DB.actif ? demarrerBase : lancer, 0);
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

  /* Accès aux commandes : ceux du noyau, une seule version */
  var N;
  function etapesEnvoi() { return N.etapesDe({ acheminement: 'envoi' }); }
  function estLivree(c) { return N.estLivree(c); }
  function commandes() { return N.commandes(); }
  function modifier(ref, fn) { N.modifierCommande(ref, fn); }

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
  /* L'etape suffit : 0 a preparer, 1 pret, 2 expedie, 3 en route, 4 livre. */
  function etatDe(c) {
    if (estLivree(c)) return 'livre';
    if (c.etape >= 2) return 'parti';
    if (c.etape >= 1) return 'pret';
    return 'prep';
  }
  function pretDe(c) { return c.etape >= 1; }
  function joursDepuis(iso) {
    var j = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return j <= 0 ? 0 : j;
  }
  /* Une urgence : passé 2 jours sans expédition, à traiter. */
  function enRetard(c) {
    return c.etape < 2 && joursDepuis(c.date) >= 2;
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
    var livres = l.filter(function (c) { return etatDe(c) === 'livre'; });
    var retard = l.filter(enRetard);

    var vues = { tous: l, prep: prep, pret: prets, parti: partis, livre: livres, retard: retard };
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
      { cle: 'livre', nom: 'Livrés',      nb: livres.length },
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
        tuile('Colis à traiter', String(prep.length + prets.length)) +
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
    var etatC = etatDe(c);
    var pret = pretDe(c);
    var zone = zoneDe(c);
    var poids = poidsEnvoi(c);
    var retard = enRetard(c);
    var etatTxt = etatC === 'livre' ? 'Livré' : etatC === 'parti' ? etapesEnvoi()[c.etape].label
                : pret ? 'Prêt à partir' : 'À préparer';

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
        boutonsEnvoi(c, etatC, pret) +
      '</span>' +
    '</div>';
  }

  /* Chaque état n'offre que l'action suivante :
     à préparer -> prêt -> expédié -> en acheminement -> livré */
  function boutonsEnvoi(c, etatC, pret) {
    function bouton(attr, texte, style) {
      return '<button class="btn btn--' + style + ' btn--sm" type="button" ' + attr + '="' + esc(c.ref) + '">' + texte + '</button>';
    }
    if (etatC === 'livre') return '';
    if (etatC === 'parti') {
      return (c.etape === 2 ? bouton('data-envoi-route', 'En acheminement', 'ghost') : '') +
             bouton('data-envoi-livre', 'Marquer livré', 'accent');
    }
    return bouton('data-envoi-pret', pret ? 'Annuler « prêt »' : 'Colis prêt', 'ghost') +
           bouton('data-envoi-parti', 'Marquer expédié', 'accent');
  }

  function allerEnvoi(c, i) {
    c.etape = i;
    c.histo = c.histo || {};
    for (var k in c.histo) if (Number(k) > i) delete c.histo[k];
    c.histo[i] = new Date().toISOString();
  }
  /* Chaque action ecrit dans la source partagee : la base quand elle
     est branchee, le navigateur sinon. Le « pret » est porte par
     l'etape elle-meme, ce qui evite un champ separe en base. */
  function agir(ref, faire) {
    var c = commandeDe(ref);
    if (!c) return;
    var cible = faire(c);
    if (cible == null) return;
    changer(ref, cible);
  }
  function changer(ref, etape) {
    var c = commandeDe(ref);
    if (!c) return;
    var fin = etapesEnvoi().length - 1;
    var i = Math.max(c.etape, Math.min(fin, etape));
    if (DB.actif && window.L69base && L69base.avancer) {
      L69base.avancer(ref, i).then(function () {
        return DB.charger('boutique');
      }).then(function () {
        window.rendreEnvois();
        toast(ref + ' : ' + etapesEnvoi()[i].label);
      }).catch(function (e) { toast(e.message); });
      return;
    }
    N.modifierCommande(ref, function (x) {
      allerEnvoi(x, i);
      if (i >= fin) x.livreLe = x.histo[fin];
      if (i >= 2) x.expedieLe = x.histo[2];
    });
    rendreEnvois();
  }
  function marquerPret(ref) {
    agir(ref, function (c) { return c.etape >= 1 ? 0 : 1; });
  }
  function marquerParti(ref) {
    agir(ref, function () { return 2; });
  }
  function marquerRoute(ref) {
    agir(ref, function () { return 3; });
  }
  function marquerLivre(ref) {
    agir(ref, function () { return etapesEnvoi().length - 1; });
  }

  /* Delegation : la section est redessinee a chaque action. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-envoi-filtre], [data-envoi-pret], [data-envoi-parti], [data-envoi-route], [data-envoi-livre]');
    if (!b) return;
    if (b.hasAttribute('data-envoi-filtre')) {
      etat.filtre = b.getAttribute('data-envoi-filtre');
      rendreEnvois();
    } else if (b.hasAttribute('data-envoi-pret')) {
      marquerPret(b.getAttribute('data-envoi-pret'));
    } else if (b.hasAttribute('data-envoi-parti')) {
      marquerParti(b.getAttribute('data-envoi-parti'));
    } else if (b.hasAttribute('data-envoi-route')) {
      marquerRoute(b.getAttribute('data-envoi-route'));
    } else {
      marquerLivre(b.getAttribute('data-envoi-livre'));
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'envoiZone') { etat.zone = e.target.value; rendreEnvois(); }
    if (e.target.id === 'envoiTri')  { etat.tri = e.target.value;  rendreEnvois(); }
  });

  /* La vue est rendue par le panneau de gestion, comme les autres onglets. */
  window.rendreEnvois = function () {
    N = window.L69coeur;
    rendreEnvois();
  };
})();

/* =========================================================
   MESSAGE AU CLIENT ET VEHICULE DU LIVREUR
   Branche les formulaires de la tournee et le suivi client.
   ========================================================= */
(function () {
  'use strict';

  /* Source partagée : la base quand elle est branchée, le navigateur sinon
     (c'est le noyau, plus haut, qui choisit). */
  function lire(cle, defaut) {
    var N = window.L69coeur;
    if (N) { var v0 = N.lire(cle, defaut); return v0 === undefined ? defaut : v0; }
    try {
      var v = localStorage.getItem(cle);
      if (v !== null) return JSON.parse(v);
    } catch (e) {}
    return defaut;
  }
  function ecrire(cle, valeur) {
    var N = window.L69coeur;
    if (N) return N.ecrire(cle, valeur);
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) {}
  }
  function baseActive() { return !!(window.L69 && window.L69.actif); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(texte) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = texte;
    t.classList.add('on');
    setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  var K = { commandes: 'l69v3.commandes', livreurs: 'l69v3.livreurs' };

  function commandes() { return lire(K.commandes, []) || []; }
  function modifierCommande(ref, fn) {
    var l = commandes();
    l.forEach(function (c) { if (c.ref === ref) fn(c); });
    ecrire(K.commandes, l);
  }
  function livreurs() { return lire(K.livreurs, []) || []; }
  function livreurCourant() {
    var s = lire('l69v3.sessionLivreur', null);
    if (!s || !s.id) return null;
    var l = livreurs();
    for (var i = 0; i < l.length; i++) if (l[i].id === s.id) return l[i];
    return null;
  }

  /* ---- Message laisse au client ---- */
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-mot]');
    if (!f) return;
    e.preventDefault();
    var ref = f.getAttribute('data-mot');
    var champ = f.querySelector('input[type="text"]');
    var texte = champ ? champ.value.trim() : '';
    if (baseActive()) {
      /* En base : la fonction du serveur contrôle que la course est bien dans la tournée */
      window.L69.message(ref, texte).then(function () {
        return window.L69.charger('livreur');
      }).then(function () {
        toast(texte ? 'Message enregistré pour ' + ref : 'Message effacé');
        if (window.rendreLivreur) window.rendreLivreur();
      }).catch(function (err) { toast(err.message); });
      return;
    }
    modifierCommande(ref, function (c) {
      if (texte) c.message = texte;
      else delete c.message;
    });
    toast(texte ? 'Message enregistré pour ' + ref : 'Message effacé');
    if (window.rendreLivreur) window.rendreLivreur();
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mot-rapide]');
    if (!b) return;
    var ref = b.getAttribute('data-mot-rapide');
    var f = document.querySelector('[data-mot="' + ref + '"]');
    if (!f) return;
    var champ = f.querySelector('input[type="text"]');
    if (champ) { champ.value = b.getAttribute('data-texte'); champ.focus(); }
  });

  /* ---- Vehicule : depuis la tournee ou depuis la boutique ---- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vehicule], [data-veh-livreur]');
    if (!b) return;

    if (b.hasAttribute('data-vehicule')) {
      if (baseActive()) {
        window.L69.vehicule(b.getAttribute('data-vehicule')).then(function () {
          return window.L69.charger('livreur');
        }).then(function () {
          if (window.rendreLivreur) window.rendreLivreur();
          toast('Véhicule mis à jour');
        }).catch(function (err) { toast(err.message); });
        return;
      }
      var moi = livreurCourant();
      if (!moi) return;
      var l1 = livreurs();
      l1.forEach(function (x) { if (x.id === moi.id) x.vehicule = b.getAttribute('data-vehicule'); });
      ecrire(K.livreurs, l1);
      if (window.rendreLivreur) window.rendreLivreur();
      toast('Véhicule mis à jour');
    } else {
      var m = b.getAttribute('data-veh-livreur').split('|');
      var l2 = livreurs();
      l2.forEach(function (x) { if (x.id === m[0]) x.vehicule = m[1]; });
      ecrire(K.livreurs, l2);
      if (window.rendrePanneau) window.rendrePanneau();
      toast('Véhicule du livreur mis à jour');
    }
  });

  /* ---- Le suivi client affiche le message et le vehicule ---- */
  function enrichirSuivi() {
    var box = document.getElementById('suiviResultat');
    if (!box || !box.innerHTML) return;
    var entete = box.querySelector('.suivi__entete');
    if (!entete || entete.querySelector('.suivi__vehicule')) return;

    var ref = entete.querySelector('.suivi__ref');
    if (!ref) return;
    var chiffres = String(ref.textContent).replace(/\D/g, '');
    var l = commandes(), cm = null;
    for (var i = 0; i < l.length; i++) {
      if (String(l[i].ref).replace(/\D/g, '') === chiffres) cm = l[i];
    }
    if (!cm) return;

    var html = '';
    if (cm.message) {
      html += '<p class="suivi__message"><span class="suivi__message-lbl">Message du livreur</span>' +
        esc(cm.message) + '</p>';
    }
    var nomLv = null, cleVeh = null;
    if (cm.livreur) {
      var tous = livreurs();
      for (var j = 0; j < tous.length; j++) if (tous[j].id === cm.livreur) { nomLv = tous[j].nom; cleVeh = tous[j].vehicule; }
    }
    if (!nomLv && cm.livreurNom) { nomLv = cm.livreurNom; cleVeh = cm.livreurVehicule; }
    if (nomLv) {
      var veh = null, V = window.VEHICULES || [];
      for (var k = 0; k < V.length; k++) if (V[k].cle === cleVeh) veh = V[k];
      if (veh) {
        html += '<p class="suivi__vehicule"><span class="suivi__veh-ico" aria-hidden="true">' +
          esc(veh.ico) + '</span> Livraison en ' + esc(veh.nom.toLowerCase()) +
          ' par ' + esc(nomLv) + '</p>';
      }
    }
    if (html) entete.insertAdjacentHTML('afterend', html);
  }

  var cible = document.getElementById('suiviResultat');
  if (cible) {
    new MutationObserver(function () { enrichirSuivi(); }).observe(cible, { childList: true });
  }
})();
