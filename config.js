/* =========================================================
   L'ACCESSIBLE 69 — MAQUETTE v3
   Configuration centrale.
   C'est le seul fichier à ouvrir pour adapter le site à un
   client : nom, zone, livraison, paiement, palettes.
   Tout le reste s'en déduit.
   ========================================================= */

var BOUTIQUE = {

  nom: "L'ACCESSIBLE 69",
  slogan: "Lyon et ses alentours",
  baseline: "Envoi disponible dans toute l'Europe",

  /* -----------------------------------------------------
     Supabase. Laisser vide = démonstration dans le navigateur.
     adresse : Project Settings > Data API (Project URL)
     cle     : Project Settings > API Keys, clé « publishable »
               (JAMAIS la clé « secret » ni « service_role »)
     ----------------------------------------------------- */
  supabase: {
    url: "",
    cle: "",
    tables: {
      commandes: "l69_commandes", produits: "l69_produits", avis: "l69_avis",
      demandes: "l69_demandes", livreurs: "l69_livreurs", tournees: "l69_tournees"
    }
  },

  /* Mot de passe de la gestion, utilisé seulement sans Supabase */
  motDePasse: "demo",

  zone: {
    nom: "Lyon et ses alentours",
    departements: ["69"]
  },

  /* Palette active. Voir le bloc palettes plus bas :
     changer cette seule ligne change tout le site. */
  theme: "nuit-acide",

  livraison: {
    frais: 10,
    gratuiteAPartirDe: 40,
    minimum: 20
  },

  /* Les cinq etapes du suivi, dans l'ordre */
  etapes: [
    { cle: "attente",  label: "Commande reçue",         emoji: "⏳", texte: "Nous avons bien reçu votre commande." },
    { cle: "preparee", label: "En préparation",         emoji: "📦", texte: "Votre commande est en cours de préparation." },
    { cle: "tournee",  label: "En tournée de livraison", emoji: "🚚", texte: "Votre commande a quitté la boutique." },
    { cle: "route",    label: "En route vers vous",     emoji: "🎯", texte: "Le livreur arrive dans quelques minutes." },
    { cle: "livree",   label: "Livrée",                 emoji: "✅", texte: "Commande livrée. Merci !" }
  ],

  /* Les mêmes étapes, formulées pour un envoi de colis */
  etapesEnvoi: [
    { cle: "attente",  label: "Commande reçue",          emoji: "⏳", texte: "Nous avons bien reçu votre commande." },
    { cle: "preparee", label: "En préparation",          emoji: "📦", texte: "Votre colis est en cours de préparation." },
    { cle: "expedie",  label: "Colis expédié",           emoji: "📮", texte: "Votre colis a été remis au transporteur." },
    { cle: "route",    label: "En cours d'acheminement", emoji: "🚚", texte: "Votre colis est en route vers vous." },
    { cle: "livree",   label: "Livré",                   emoji: "✅", texte: "Colis livré. Merci !" }
  ],

  /* -----------------------------------------------------
     Livraison et envoi : deux facons de recevoir
     ----------------------------------------------------- */
  acheminement: {
    livraison: {
      label: "Livraison",
      note: "Chez vous, dans la zone desservie."
    },
    envoi: {
      label: "Envoi de colis",
      note: "Partout en France et en Europe."
    }
  },

  /* Trois tranches de frais pour les envois de colis */
  envoi: {
    zones: [
      {
        cle: "france",
        label: "France métropolitaine",
        delai: "48 à 72 h",
        tranches: [
          { jusqua: 1,  prix: 7.90 },
          { jusqua: 2,  prix: 9.90 },
          { jusqua: 5,  prix: 14.90 },
          { jusqua: 99, prix: 19.90 }
        ]
      },
      {
        cle: "europe",
        label: "Europe",
        delai: "3 à 5 jours ouvrés",
        tranches: [
          { jusqua: 1,  prix: 13.90 },
          { jusqua: 2,  prix: 17.90 },
          { jusqua: 5,  prix: 24.90 },
          { jusqua: 99, prix: 34.90 }
        ]
      }
    ]
  },

  /* -----------------------------------------------------
     Paiement : les especes ne valent que pour la livraison
     ----------------------------------------------------- */
  paiement: {
    ligne: {
      actif: true,
      label: "En ligne, à la commande",
      emoji: "💳",
      /* Le visuel officiel de votre prestataire, depose dans photos/.
         Le nom doit correspondre EXACTEMENT au fichier. Laisser vide
         tant que le paiement n'est pas reellement branche : afficher
         une marque sans l'encaisser trompe le client. */
      logo: "",
      note: "Carte bancaire, paiement sécurisé. Vous êtes débité tout de suite, la commande part aussitôt.",
      recap: "Payé en ligne",
      suivi: "Vous avez réglé cette commande en ligne. Aucun paiement ne vous sera demandé à la livraison."
    },
    especes: {
      actif: true,
      label: "En espèces, à la livraison",
      emoji: "💶",
      logo: "",
      note: "Vous réglez au livreur, au moment où vous recevez votre commande.",
      recap: "À régler au livreur",
      suivi: "Prévoyez la somme exacte : le livreur encaisse à la remise de votre commande.",
      livraisonSeulement: true
    },
    virement: {
      actif: true,
      label: "Virement instantané",
      emoji: "🏦",
      logo: "",
      note: "Vous recevez les coordonnées bancaires juste après la commande. L'envoi part dès réception.",
      recap: "Par virement instantané",
      suivi: "Votre virement instantané est à faire. Les coordonnées vous ont été transmises."
    },
    pcs: {
      actif: true,
      label: "PCS",
      emoji: "🎫",
      logo: "",
      note: "Vous recevez le montant à charger sur votre coupon PCS. L'envoi part dès réception.",
      recap: "Par coupon PCS",
      suivi: "Votre coupon PCS est à charger du montant reçu. L'envoi partira aussitôt."
    }
  },

  /* -----------------------------------------------------
     Palettes : une seule variable --accent pilote toute
     la charte. Changer de palette pour un autre client,
     c'est changer la ligne "theme" ci-dessus.
     ----------------------------------------------------- */
  palettes: {
    "nuit-acide": {
      nom: "Nuit acide", fond: "#0a0a0f", fond2: "#0f0f16",
      carte: "#14141c", texte: "#ffffff", doux: "#a0a6b4",
      accent: "#d4f24a", accentTexte: "#14170a"
    },
    "cyan-electrique": {
      nom: "Cyan électrique", fond: "#04121a", fond2: "#071a24",
      carte: "#0c1f2b", texte: "#ffffff", doux: "#93bfd1",
      accent: "#22e8ff", accentTexte: "#02161d"
    },
    "bleu-electrique": {
      nom: "Bleu électrique", fond: "#050a1a", fond2: "#08101f",
      carte: "#0d1529", texte: "#ffffff", doux: "#9aa9c9",
      accent: "#2f6dff", accentTexte: "#030818"
    },
    "azur": {
      nom: "Azur", fond: "#03101f", fond2: "#061829",
      carte: "#0a1b2e", texte: "#ffffff", doux: "#95b0c9",
      accent: "#00b3ff", accentTexte: "#02111f"
    },
    "menthe": {
      nom: "Menthe", fond: "#04120d", fond2: "#071a13",
      carte: "#0a1e16", texte: "#ffffff", doux: "#94c7b6",
      accent: "#00ffa3", accentTexte: "#03180f"
    },
    "corail": {
      nom: "Corail", fond: "#140808", fond2: "#1c0d0c",
      carte: "#241312", texte: "#ffffff", doux: "#c9a49e",
      accent: "#ff5a4d", accentTexte: "#180604"
    }
  },

  /* -----------------------------------------------------
     Retours et informations légales.
     Tout ce qui est entre [crochets] doit être rempli
     avec les vraies informations du commerçant.
     ----------------------------------------------------- */
  retour: { jours: 14 },

  vendeur: {
    raisonSociale: "[Nom ou raison sociale]",
    statut: "[Forme juridique et capital]",
    siret: "[Numéro SIRET]",
    tva: "[Numéro de TVA ou « TVA non applicable, art. 293 B du CGI »]",
    adresse: "[Adresse du siège]",
    email: "[adresse e-mail]",
    telephone: "[téléphone]",
    hebergeur: "[Hébergeur : nom, adresse, téléphone]",
    mediateur: "[Médiateur de la consommation : nom et site]",
    horaires: "Du lundi au samedi, 10 h – 19 h"
  },

  /* Codes postaux de la zone : remplissent la ville tout seuls */
  codesPostaux: {
    "69001": "Lyon", "69002": "Lyon", "69003": "Lyon", "69004": "Lyon", "69005": "Lyon",
    "69006": "Lyon", "69007": "Lyon", "69008": "Lyon", "69009": "Lyon",
    "69100": "Villeurbanne", "69110": "Sainte-Foy-lès-Lyon", "69120": "Vaulx-en-Velin",
    "69130": "Écully", "69140": "Rillieux-la-Pape", "69150": "Décines-Charpieu",
    "69160": "Tassin-la-Demi-Lune", "69190": "Saint-Fons", "69200": "Vénissieux",
    "69300": "Caluire-et-Cuire", "69330": "Meyzieu", "69340": "Francheville",
    "69400": "Villefranche-sur-Saône", "69500": "Bron", "69600": "Oullins-Pierre-Bénite",
    "69700": "Givors", "69800": "Saint-Priest"
  },

  paysEurope: ["Allemagne", "Autriche", "Belgique", "Espagne", "Irlande",
               "Italie", "Luxembourg", "Pays-Bas", "Portugal"],

  /* Repères indicatifs : à remplacer par les tableaux des marques */
  guides: {
    chaussures: {
      titre: "Guide des pointures",
      aide: "Posez le talon contre un mur, marquez la pointe du plus long orteil, mesurez en fin de journée, des deux pieds. Gardez la plus grande mesure.",
      colonnes: ["Longueur du pied", "Pointure EU"],
      lignes: [["22,1 – 22,8 cm", "36"], ["22,9 – 23,5 cm", "37"], ["23,5 – 24,1 cm", "38"],
               ["24,2 – 24,6 cm", "39"], ["24,7 – 25,3 cm", "40"], ["25,4 – 26 cm", "41"],
               ["26,1 – 26,6 cm", "42"], ["26,7 – 27,3 cm", "43"], ["27,4 – 28 cm", "44"],
               ["28 – 28,6 cm", "45"], ["28,7 – 29,3 cm", "46"]]
    },
    vetements: {
      titre: "Guide des tailles",
      aide: "Mesurez votre tour de poitrine au plus fort, bras le long du corps.",
      colonnes: ["Tour de poitrine", "Taille"],
      lignes: [["88 – 95 cm", "S"], ["96 – 103 cm", "M"], ["104 – 111 cm", "L"],
               ["112 – 119 cm", "XL"], ["120 – 127 cm", "XXL"]]
    }
  },

  /* -----------------------------------------------------
     Catalogue de démonstration.
     Chaque nom correspond à ce que montre la photo.
     Les prix sont des exemples, à valider.
     Les tailles indisponibles sont listées à part : elles
     s'affichent barrées, jamais cachées.
     « coloris » (facultatif) : un choix par photo.
     ----------------------------------------------------- */
  produits: [
    {
      id: "salomon-xt6", nom: "XT-6", marque: "Salomon", rayon: "Trail",
      couleur: "Gris, marine et blanc", guide: "chaussures",
      prix: 189.90, promo: null, nouveau: true,
      photos: ["salomon-1.jpg"],
      tailles: ["40", "40 2/3", "41 1/3", "42", "42 2/3", "43 1/3", "44", "44 2/3"], indispo: ["40"],
      poids: 1.2, taillesConseil: "Chausse ajusté : en cas de doute, prenez au-dessus",
      description: "La silhouette trail devenue un classique de la ville. Laçage rapide Quicklace, mesh renforcé, semelle crantée."
    },
    {
      id: "on-cloudsurfer", nom: "Cloudsurfer", marque: "On", rayon: "Running",
      couleur: "Gris clair", guide: "chaussures",
      prix: 169.90, promo: null, nouveau: true,
      photos: ["on-1.jpg", "on-2.jpg"],
      tailles: ["40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45"], indispo: ["40.5", "45"],
      poids: 1.0, taillesConseil: "Taille habituelle",
      description: "Semelle CloudTec Phase aux alvéoles apparentes, tige en maille légère. Pensée pour dérouler sur le bitume."
    },
    {
      id: "saucony-progrid", nom: "ProGrid", marque: "Saucony", rayon: "Running",
      couleur: "Blanc, noir et argent", guide: "chaussures",
      prix: 139.90, promo: 109.90, nouveau: false,
      photos: ["saucony-1.jpg"],
      tailles: ["40", "40.5", "41", "42", "42.5", "43", "44"], indispo: [],
      poids: 1.05, taillesConseil: "Taille habituelle",
      description: "Allure running des années 2000 : mesh alvéolé, empiècements argentés, amorti confortable."
    },
    {
      id: "asics-evate", nom: "Gel-Evate 3", marque: "ASICS", rayon: "Running",
      couleur: "Turquoise et violet", guide: "chaussures",
      prix: 79.90, promo: null, nouveau: false,
      photos: ["asics-1.jpg"],
      tailles: ["37", "37.5", "38", "39", "39.5", "40", "40.5"], indispo: ["37"],
      poids: 1.0, taillesConseil: "Taille habituelle",
      description: "Chaussure de course polyvalente avec amorti GEL et maille aérée. Coloris turquoise très lumineux."
    },
    {
      id: "ua-ensemble", nom: "Ensemble training ½ zip", marque: "Under Armour", rayon: "Ensembles",
      couleur: "Noir, gris, vert", guide: "vetements",
      prix: 89.90, promo: null, nouveau: true,
      photos: ["under-noir.jpg", "under-gris.jpg", "under-vert.jpg"],
      coloris: ["Noir", "Gris", "Vert"],
      tailles: ["S", "M", "L", "XL", "XXL"], indispo: ["XXL"],
      poids: 0.7, taillesConseil: "Coupe près du corps",
      description: "Haut à col zippé et pantalon fuselé assortis, détails réfléchissants. Disponible en trois coloris."
    },
    {
      id: "asics-cumulus", nom: "Gel-Cumulus 16", marque: "ASICS", rayon: "Running",
      couleur: "Rose et violet", guide: "chaussures",
      prix: 89.90, promo: null, nouveau: false,
      photos: ["asics-2.jpg"],
      tailles: ["37", "38", "39", "40"], indispo: ["37", "38", "39", "40"],
      poids: 0.95, taillesConseil: "Taille habituelle",
      description: "Amorti GEL pour les sorties régulières. Toutes les pointures sont parties : demandez à être prévenu."
    }
  ],

  /* -----------------------------------------------------
     Arrivages à venir (exemples)
     ----------------------------------------------------- */
  drops: [
    { id: "d1", jour: "12", mois: "déc.", nom: "Salomon XT-6, nouveaux coloris", info: "Trail · 40 à 46" },
    { id: "d2", jour: "19", mois: "déc.", nom: "ASICS Gel, arrivage de Noël",    info: "Running · 37 à 45" },
    { id: "d3", jour: "09", mois: "janv.", nom: "On, collection d'hiver",        info: "Running · 40 à 45" },
    { id: "d4", jour: "23", mois: "janv.", nom: "Ensembles training",            info: "S à XXL" }
  ],

  /* -----------------------------------------------------
     Avis d'EXEMPLE : à supprimer avant la mise en ligne.
     Un vrai site ne publie que de vrais avis clients.
     ----------------------------------------------------- */
  avis: [
    { nom: "Julien M.", note: 5, texte: "Paire reçue en deux jours, la pointure annoncée était juste.", publie: true },
    { nom: "Sarah B.",  note: 5, texte: "J'ai commandé un samedi, livrée le lundi. Le suivi étape par étape, c'est un vrai plus.", publie: true },
    { nom: "Karim D.",  note: 4, texte: "Bon accueil en boutique et échange de pointure sans discussion. Je recommande.", publie: true }
  ]
};
