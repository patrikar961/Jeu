/* =========================================================
   Liaison avec Supabase (sans aucune bibliothèque).
   Si BOUTIQUE.supabase.url est vide, ce fichier ne fait rien :
   le site reste la démonstration locale d'avant.

   Principe : app.js lit une copie en mémoire (instantané),
   et chaque écriture est envoyée à la base, dans l'ordre.
   Les règles de sécurité sont dans la base (supabase.sql),
   pas ici.
   ========================================================= */
(function () {
  'use strict';
  var C = (typeof BOUTIQUE !== 'undefined' && BOUTIQUE) || {};
  var S = C.supabase || {};
  var URL_ = String(S.url || '').replace(/\/+$/, '');
  var CLE = S.cle || '';
  var L = window.L69 = { actif: !!(URL_ && CLE) };
  if (!L.actif) return;

  var T = {}, noms = ['commandes', 'produits', 'avis', 'demandes', 'livreurs', 'tournees', 'reglages'];
  noms.forEach(function (n) { T[n] = (S.tables || {})[n] || 'l69_' + n; });

  var PARTAGEES = { commandes: 1, avis: 1, stock: 1, demandes: 1, livreurs: 1, tournees: 1, reglages: 1 };
  var cache = { commandes: [], avis: [], stock: {}, demandes: [], livreurs: [], tournees: {}, reglages: {} };
  var sessions = { boutique: null, livreur: null };
  var CLE_LIVREUR = 'l69v3.auth.livreur';
  try { sessions.livreur = JSON.parse(localStorage.getItem(CLE_LIVREUR)); } catch (e) {}
  var contexte = 'client';
  var clesSuivi = {};           /* chiffres de référence -> contact saisi */
  var file = Promise.resolve(); /* les écritures partent une par une */
  var attente = 0, generation = 0;

  L.surErreur = function () {};

  function copie(v) { return JSON.parse(JSON.stringify(v)); }
  function chiffres(r) { return String(r).replace(/\D/g, ''); }
  function nomCle(cle) { return String(cle).replace('l69v3.', ''); }

  /* ---------- Requêtes ---------- */
  function appel(methode, chemin, corps, jeton, prefer) {
    var h = { apikey: CLE, 'Content-Type': 'application/json' };
    if (jeton) h.Authorization = 'Bearer ' + jeton;
    else if (CLE.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + CLE; /* ancienne clé « anon » */
    if (prefer) h.Prefer = prefer;
    var stop = window.AbortController ? new AbortController() : null;
    var minuteur = stop && setTimeout(function () { stop.abort(); }, 15000);
    return fetch(URL_ + chemin, {
      method: methode, headers: h, signal: stop ? stop.signal : undefined,
      body: corps === undefined ? undefined : JSON.stringify(corps)
    }).then(function (r) {
      return r.text().then(function (t) {
        clearTimeout(minuteur);
        var d = null;
        try { d = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var err = new Error((d && (d.message || d.msg || d.error_description)) || 'Erreur ' + r.status);
          err.statut = r.status;
          throw err;
        }
        return d;
      });
    }, function () {
      clearTimeout(minuteur);
      throw new Error('Pas de réseau : vérifiez votre connexion.');
    });
  }

  /* ---------- Comptes ---------- */
  function garder(role, d) {
    sessions[role] = d ? {
      acces: d.access_token, renouveau: d.refresh_token,
      fin: Date.now() + (d.expires_in || 3600) * 1000, uid: d.user && d.user.id
    } : null;
    if (role !== 'livreur') return;  /* la boutique se reconnecte à chaque visite */
    try {
      if (d) localStorage.setItem(CLE_LIVREUR, JSON.stringify(sessions[role]));
      else localStorage.removeItem(CLE_LIVREUR);
    } catch (e) {}
  }
  function jetonDe(role) {
    var s = sessions[role];
    if (!s) return Promise.reject(new Error('Reconnectez-vous.'));
    if (s.fin - Date.now() > 60000) return Promise.resolve(s.acces);
    if (!s.enCours) {
      s.enCours = appel('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: s.renouveau })
        .then(function (d) { garder(role, d); return d.access_token; }, function (e) {
          s.enCours = null;
          if (e.statut) garder(role, null);
          throw e;
        });
    }
    return s.enCours;
  }
  function avec(role, methode, chemin, corps, prefer) {
    return jetonDe(role).then(function (j) { return appel(methode, chemin, corps, j, prefer); });
  }

  L.connexion = function (role, email, mdp) {
    return appel('POST', '/auth/v1/token?grant_type=password', { email: email, password: mdp })
      .then(function (d) {
        garder(role, d);
        var verif = role === 'boutique'
          ? avec(role, 'POST', '/rest/v1/rpc/l69_est_boutique', {}).then(function (ok) {
              if (ok !== true) throw new Error('Ce compte n\'a pas accès à la gestion.');
            })
          : L.charger('livreur').then(function () {
              if (!L.moi()) throw new Error('Ce compte n\'est pas un livreur actif.');
            });
        return verif.catch(function (e) { garder(role, null); throw e; });
      }, function (e) {
        if (e.statut === 400) throw new Error('E-mail ou mot de passe incorrect.');
        throw e;
      });
  };
  L.deconnexion = function (role) {
    var s = sessions[role];
    if (s) appel('POST', '/auth/v1/logout?scope=local', undefined, s.acces).catch(function () {});
    garder(role, null);
    cache.commandes = []; cache.demandes = []; cache.livreurs = []; cache.tournees = {};
  };
  L.connecte = function (role) { return !!sessions[role]; };
  L.moi = function () {
    var s = sessions.livreur;
    if (!s) return null;
    return cache.livreurs.filter(function (l) { return l.uid === s.uid && l.actif !== false; })[0] || null;
  };

  /* ---------- Base <-> site ---------- */
  function versSite(r) {
    return {
      ref: r.ref, date: r.date, adresse: r.adresse, email: r.email, whatsapp: r.whatsapp, telegram: r.telegram,
      acheminement: r.acheminement, zone: r.zone, paiement: r.paiement, articles: r.articles,
      sousTotal: Number(r.sous_total), frais: Number(r.frais), total: Number(r.total),
      etape: r.etape, histo: r.histo || {}, pret: r.pret, paye: r.paye, livreur: r.livreur || undefined,
      livreLe: r.livre_le || undefined, expedieLe: r.expedie_le || undefined,
      message: r.message || undefined,
      livreurNom: r.livreur_nom || undefined, livreurVehicule: r.livreur_vehicule || undefined
    };
  }
  var MODIFIABLES = { etape: 'etape', histo: 'histo', pret: 'pret', paye: 'paye',
                      livreur: 'livreur', livreLe: 'livre_le', expedieLe: 'expedie_le' };

  function lireTable(role, table, requete) {
    var chemin = '/rest/v1/' + table + '?' + requete;
    return role ? avec(role, 'GET', chemin) : appel('GET', chemin);
  }

  function charger(ctx) {
    var jeton = ctx === 'client' ? null : ctx;
    var g = generation;
    var neuf = {};
    var taches = [
      lireTable(null, T.produits, 'select=id,prix,promo,indispo').then(function (l) {
        neuf.stock = {};
        l.forEach(function (p) {
          neuf.stock[p.id] = { prix: Number(p.prix), promo: p.promo == null ? null : Number(p.promo), indispo: p.indispo };
        });
      }),
      /* Options de commande (interrupteur Telegram…) : lues par tout le monde */
      lireTable(null, T.reglages, 'select=cle,valeur&cle=eq.options').then(function (l) {
        neuf.reglages = (l[0] && l[0].valeur && typeof l[0].valeur === 'object') ? l[0].valeur : {};
      })
    ];
    function commandes() {
      return lireTable(jeton, T.commandes, 'select=*&order=date.desc').then(function (l) {
        neuf.commandes = l.map(versSite);
      });
    }
    function livreurs() {
      return lireTable(jeton, T.livreurs, 'select=*&order=nom').then(function (l) {
        neuf.livreurs = l.map(function (v) {
          return { id: v.id, uid: v.user_id, nom: v.nom, tel: v.tel, actif: v.actif, vehicule: v.vehicule || undefined };
        });
      });
    }
    function tournees() {
      return lireTable(jeton, T.tournees, 'select=*').then(function (l) {
        neuf.tournees = {};
        l.forEach(function (t) { neuf.tournees[t.livreur_id] = { ordre: t.ordre, maj: t.maj }; });
      });
    }
    function avis(filtre) {
      return lireTable(jeton, T.avis, 'select=*&order=id' + filtre).then(function (l) { neuf.avis = l; });
    }

    if (ctx === 'boutique') {
      taches.push(commandes(), livreurs(), tournees(), avis(''),
        lireTable(jeton, T.demandes, 'select=*&order=date.desc').then(function (l) { neuf.demandes = l; }));
    } else if (ctx === 'livreur') {
      taches.push(commandes(), livreurs(), tournees());
    } else {
      taches.push(avis('&publie=is.true'));
      var jetons = {};
      try { jetons = JSON.parse(localStorage.getItem('l69v3.jetons')) || {}; } catch (e) {}
      var voulues = {}, k;
      for (k in jetons) voulues[k] = jetons[k];
      for (k in clesSuivi) voulues[k] = clesSuivi[k];
      var trouvees = {};
      Object.keys(voulues).forEach(function (n) {
        taches.push(suivre(n, voulues[n]).then(function (c) { trouvees[n] = c; }));
      });
      neuf.fusion = trouvees;
    }

    return Promise.all(taches).then(function () {
      /* une écriture est partie entre-temps : ces données sont périmées */
      if (g !== generation) return false;
      var avant = JSON.stringify(cache);
      if (neuf.fusion) {
        var gardees = cache.commandes.filter(function (c) { return !(chiffres(c.ref) in neuf.fusion); });
        for (var n in neuf.fusion) if (neuf.fusion[n]) gardees.push(neuf.fusion[n]);
        gardees.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
        neuf.commandes = gardees;
        delete neuf.fusion;
      }
      for (var k in neuf) cache[k] = neuf[k];
      contexte = ctx;
      return JSON.stringify(cache) !== avant;
    });
  }
  L.charger = function (ctx) { return file.then(function () { return charger(ctx); }); };
  L.occupe = function () { return attente > 0; };

  function suivre(ref, cle) {
    return appel('POST', '/rest/v1/rpc/l69_suivi', { p_ref: String(ref), p_cle: cle })
      .then(function (r) { return r ? versSite(r) : null; });
  }
  L.suivi = function (ref, contact) {
    return suivre(ref, contact).then(function (c) {
      if (!c) return false;
      clesSuivi[chiffres(ref)] = contact;
      cache.commandes = cache.commandes.filter(function (x) { return x.ref !== c.ref; }).concat(c);
      return true;
    });
  };

  /* ---------- Lecture / écriture appelées par app.js ---------- */
  L.partage = function (cle) { return !!PARTAGEES[nomCle(cle)]; };
  L.lire = function (cle) { return copie(cache[nomCle(cle)]); };

  function envoyer(travail) {
    attente++; generation++;
    var p = file.then(travail);
    file = p.then(function () { attente--; }, function (e) { attente--; L.surErreur(e); });
    return p;
  }

  L.ecrire = function (cle, valeur) {
    var nom = nomCle(cle), avant = cache[nom], apres = copie(valeur);
    cache[nom] = apres;
    var ops = [];

    /* Dépôts publics : avis et demandes nouveaux (ceux sans identifiant) */
    if (nom === 'avis' || nom === 'demandes') {
      apres.forEach(function (x) {
        if (x.id || x.envoi) return;
        x.envoi = 1;
        var corps = nom === 'avis'
          ? { nom: x.nom, note: x.note, texte: x.texte }
          : { type: x.type, email: x.email, texte: x.texte || '', ref: x.ref, produit: x.produit,
              taille: x.taille, drop: x.drop };
        ops.push(function () {
          return appel('POST', '/rest/v1/' + T[nom], corps, null, 'return=minimal').catch(function (e) {
            cache[nom] = cache[nom].filter(function (y) { return y !== x; });
            throw e;
          });
        });
      });
    }

    /* Tout le reste n'est écrit que par la boutique connectée */
    if (contexte === 'boutique' && sessions.boutique) {
      if (nom === 'commandes') {
        var parRef = {};
        apres.forEach(function (c) { parRef[c.ref] = c; });
        avant.forEach(function (a) {
          var c = parRef[a.ref], chemin = '/rest/v1/' + T.commandes + '?ref=eq.' + encodeURIComponent(a.ref);
          if (!c) { ops.push(function () { return avec('boutique', 'DELETE', chemin); }); return; }
          var diff = {}, change = false;
          for (var k in MODIFIABLES) {
            if (JSON.stringify(c[k]) !== JSON.stringify(a[k])) {
              diff[MODIFIABLES[k]] = c[k] === undefined ? null : c[k];
              change = true;
            }
          }
          if (change) ops.push(function () { return avec('boutique', 'PATCH', chemin, diff); });
        });
      }
      if (nom === 'avis') {
        var anciens = {};
        avant.forEach(function (a) { if (a.id) anciens[a.id] = a.publie; });
        apres.forEach(function (a) {
          if (a.id && anciens[a.id] !== a.publie) ops.push(function () {
            return avec('boutique', 'PATCH', '/rest/v1/' + T.avis + '?id=eq.' + a.id, { publie: a.publie });
          });
        });
      }
      if (nom === 'stock') {
        Object.keys(apres).forEach(function (id) {
          if (JSON.stringify(apres[id]) === JSON.stringify(avant[id])) return;
          var m = apres[id], diff = {};
          ['prix', 'promo', 'indispo'].forEach(function (k) { if (k in m) diff[k] = m[k]; });
          ops.push(function () {
            return avec('boutique', 'PATCH', '/rest/v1/' + T.produits + '?id=eq.' + encodeURIComponent(id), diff);
          });
        });
      }
      if (nom === 'tournees') {
        Object.keys(apres).forEach(function (id) {
          if (avant[id] && JSON.stringify(avant[id].ordre) === JSON.stringify(apres[id].ordre)) return;
          ops.push(function () {
            return avec('boutique', 'POST', '/rest/v1/' + T.tournees + '?on_conflict=livreur_id',
              { livreur_id: id, ordre: apres[id].ordre, maj: apres[id].maj },
              'resolution=merge-duplicates,return=minimal');
          });
        });
      }
      if (nom === 'livreurs') {
        var gardes = {};
        apres.forEach(function (v) { gardes[v.id] = v; });
        avant.forEach(function (a) {
          var v = gardes[a.id], chemin = '/rest/v1/' + T.livreurs + '?id=eq.' + encodeURIComponent(a.id);
          if (!v) { ops.push(function () { return avec('boutique', 'DELETE', chemin); }); return; }
          var d = {};
          if (v.actif !== a.actif) d.actif = v.actif;
          if (v.vehicule != null && v.vehicule !== a.vehicule) d.vehicule = v.vehicule;
          if (Object.keys(d).length) ops.push(function () { return avec('boutique', 'PATCH', chemin, d); });
        });
      }
      if (nom === 'reglages' && JSON.stringify(apres) !== JSON.stringify(avant)) {
        ops.push(function () {
          return avec('boutique', 'POST', '/rest/v1/rpc/l69_poser_reglage', { p_cle: 'options', p_valeur: apres });
        });
      }
    }

    if (!ops.length) return Promise.resolve();
    return envoyer(function () {
      return ops.reduce(function (p, op) { return p.then(op); }, Promise.resolve());
    });
  };

  /* ---------- Actions qui passent par une fonction de la base ---------- */
  L.passerCommande = function (p) {
    return appel('POST', '/rest/v1/rpc/l69_passer_commande', { p: p });
  };
  L.avancer = function (ref, etape) {
    return envoyer(function () {
      return avec('livreur', 'POST', '/rest/v1/rpc/l69_avancer_course', { p_ref: ref, p_etape: etape });
    });
  };
  /* Envois : la boutique fait avancer un colis (fonction réservée à la boutique) */
  L.avancerEnvoi = function (ref, etape) {
    return envoyer(function () {
      return avec('boutique', 'POST', '/rest/v1/rpc/l69_avancer_envoi', { p_ref: ref, p_etape: etape });
    });
  };
  window.L69base = { avancer: L.avancerEnvoi };
  /* Le livreur laisse un mot au client et choisit son véhicule */
  L.message = function (ref, texte) {
    return envoyer(function () {
      return avec('livreur', 'POST', '/rest/v1/rpc/l69_message_course', { p_ref: ref, p_texte: texte });
    });
  };
  L.vehicule = function (cle) {
    return envoyer(function () {
      return avec('livreur', 'POST', '/rest/v1/rpc/l69_mon_vehicule', { p_vehicule: cle });
    });
  };
  /* Mode démo : entrée sans compte (connexion anonyme de Supabase) */
  L.connexionDemo = function (role) {
    return appel('POST', '/auth/v1/signup', {}).then(function (d) {
      if (!d || !d.access_token) throw new Error('Connexion démo indisponible.');
      garder(role, d);
      return avec(role, 'POST', '/rest/v1/rpc/l69_est_boutique', {}).then(function (ok) {
        if (ok !== true) throw new Error('Le mode démo est fermé : connectez-vous avec un compte.');
      }).catch(function (e) { garder(role, null); throw e; });
    }, function (e) {
      if (e.statut) throw new Error('Mode démo indisponible : activez « Allow anonymous sign-ins » dans Supabase.');
      throw e;
    });
  };
  L.creerLivreur = function (nom, tel, email) {
    return avec('boutique', 'POST', '/rest/v1/rpc/l69_creer_livreur', { p_nom: nom, p_tel: tel, p_email: email });
  };
})();
