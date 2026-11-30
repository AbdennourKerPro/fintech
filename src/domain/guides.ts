/**
 * Guides d'ouverture de compte, rédigés à partir des informations publiques
 * des plateformes (et de comparateurs quand le site officiel est illisible).
 * Chaque guide porte sa date : les interfaces changent.
 */
import { AV_ETF_RULE, PEA_ETF, PEA_ETF_ALTERNATIVE } from './etfs';
import type { Guide } from './guideTypes';
import type { PlatformId } from './platforms';

const tradeRepublic: Guide = {
  platformId: 'trade_republic_pea',
  writtenOn: '2026-11-30',
  where: 'Tout se fait dans l’application Trade Republic sur ton iPhone.',
  startUrl: 'https://traderepublic.com/fr-fr/pea',
  duration: 'environ 15 minutes',
  validationDelay: 'L’ouverture est annoncée en quelques minutes une fois ton identité vérifiée.',
  validationDays: 3,
  ifLate:
    'Ouvre l’aide dans l’application (onglet Profil) pour écrire au support, et vérifie qu’aucun document ne t’est redemandé.',
  documents: [
    { id: 'tr-doc-id', title: 'Ta carte d’identité ou ton passeport en cours de validité' },
    { id: 'tr-doc-domicile', title: 'Un justificatif de domicile récent', detail: 'Il peut t’être demandé ; garde-le à portée de main.' },
    { id: 'tr-doc-rib', title: 'Le RIB de ton compte courant (LCL)', detail: 'Les versements doivent venir d’un compte à ton nom.' },
    {
      id: 'tr-doc-fiscal',
      title: 'Ton numéro fiscal',
      detail: 'Il figure en haut de ton avis d’impôt. Il peut servir à confirmer ta résidence fiscale française.',
    },
  ],
  sections: [
    {
      title: '1. Créer ton compte Trade Republic',
      steps: [
        {
          id: 'tr-app',
          title: 'Installe l’application depuis l’App Store',
          detail: 'Vérifie que l’éditeur est bien Trade Republic Bank GmbH avant de l’installer.',
        },
        {
          id: 'tr-compte',
          title: 'Inscris-toi avec ton numéro de téléphone et choisis un code',
          detail: 'Ce code protège l’accès à ton argent : ne le réutilise nulle part ailleurs.',
        },
        {
          id: 'tr-infos',
          title: 'Renseigne ton identité, ton adresse et ta situation',
          detail: 'Situation professionnelle, origine des fonds : réponds simplement et honnêtement (par exemple « salaire »).',
        },
        {
          id: 'tr-identite',
          title: 'Vérifie ton identité',
          detail: 'Photo de ta pièce d’identité, puis un selfie. Fais-le dans un endroit bien éclairé, sans reflet sur la carte.',
        },
      ],
    },
    {
      title: '2. Ouvrir le PEA',
      steps: [
        {
          id: 'tr-pea',
          title: 'Dans l’application, choisis « Ouvrir un PEA »',
          detail: 'L’option se trouve dans ton profil ou les paramètres du compte ; le libellé exact peut varier.',
          warning:
            'Le PEA est un compte à part du compte-titres créé par défaut. Vérifie toujours que tes achats d’ETF se font sur le PEA.',
        },
        { id: 'tr-residence', title: 'Confirme que tu es résident fiscal en France' },
        {
          id: 'tr-questionnaire',
          title: 'Réponds au questionnaire investisseur',
          detail: 'Il évalue tes connaissances : réponds honnêtement, il n’y a pas de mauvaise réponse.',
        },
        { id: 'tr-signature', title: 'Signe électroniquement l’ouverture du PEA' },
        {
          id: 'tr-bonus',
          title: 'Ignore les offres de parrainage et de bonus',
          warning:
            'D’après les comparateurs, ces bonus arrivent sur le compte-titres et pas sur le PEA, et demandent des ordres payants.',
        },
      ],
    },
  ],
  afterSections: [
    {
      title: 'Premier achat et plan automatique',
      steps: [
        {
          id: 'tr-etf',
          title: 'Cherche l’ETF par son code ISIN',
          detail: `Dans la recherche de l’application, colle ${PEA_ETF.isin}. Vérifie le nom : ${PEA_ETF.name} (${PEA_ETF.ticker}).`,
        },
        {
          id: 'tr-plan',
          title: 'Crée un plan d’investissement de {mensuel} par mois',
          detail:
            'Un plan est gratuit, alors qu’un achat ponctuel coûte 1 €. Choisis une date d’exécution qui tombe quelques jours après ton salaire.',
          warning: 'Vérifie que le plan est créé sur le PEA, et non sur le compte-titres.',
        },
        {
          id: 'tr-alternative',
          title: 'Si l’ETF n’est pas proposé en plan',
          detail: `Prends ${PEA_ETF_ALTERNATIVE.name}, ISIN ${PEA_ETF_ALTERNATIVE.isin} (${PEA_ETF_ALTERNATIVE.ticker}) : même indice, mêmes frais. Coche cette case si tout est déjà en place.`,
        },
        {
          id: 'tr-virement',
          title: 'Programme un virement mensuel depuis LCL',
          detail:
            'Dans ton espace LCL, crée un virement permanent de {mensuel} vers l’IBAN Trade Republic, 2 ou 3 jours avant la date du plan.',
          warning: 'S’il n’y a pas assez d’argent le jour du plan, l’achat peut être sauté sans prévenir.',
        },
      ],
    },
  ],
  firstDeposit:
    'Fais-le dès l’ouverture, même petit : c’est la date du premier versement sur le PEA qui lance le compteur des 5 ans. Le virement doit venir d’un compte à ton nom.',
  sources: [
    'https://parrainduweb.fr/blog/trade-republic-pea-date',
    'https://www.cafedelabourse.com/evenements-partenariats/pea-trade-republic',
    'https://get-gustav.com/meilleur-pea/',
  ],
};

const linxea: Guide = {
  platformId: 'linxea_spirit_2',
  writtenOn: '2026-11-30',
  where: 'La souscription se fait sur linxea.com, plus confortable sur ordinateur.',
  startUrl: 'https://www.linxea.com/assurance-vie/linxea-spirit-2/',
  duration: '20 à 30 minutes',
  validationDelay: 'Linxea n’annonce pas de délai précis : compte quelques jours, un e-mail confirme l’ouverture.',
  validationDays: 10,
  ifLate:
    'Ouvre ton espace client Linxea, onglet « Souscription », pour voir s’il manque un justificatif, puis contacte Linxea via support.linxea.com.',
  documents: [
    { id: 'lx-doc-id', title: 'Ta carte d’identité recto-verso ou ton passeport, en cours de validité' },
    {
      id: 'lx-doc-domicile',
      title: 'Un justificatif de domicile de moins de 3 mois',
      detail: 'Facture d’électricité, de gaz, d’internet ou attestation d’assurance habitation.',
    },
    { id: 'lx-doc-rib', title: 'Le RIB de ton compte courant (LCL)' },
    {
      id: 'lx-doc-mobile',
      title: 'Une facture de téléphone mobile à ton nom',
      detail: 'Sinon, Linxea fournit une attestation sur l’honneur à remplir.',
    },
  ],
  sections: [
    {
      title: '1. Ton profil',
      steps: [
        {
          id: 'lx-profil',
          title: 'Renseigne ton identité, ta situation personnelle et financière',
          detail: 'Revenus, patrimoine, épargne de précaution : des fourchettes suffisent, réponds honnêtement.',
        },
        {
          id: 'lx-projet',
          title: 'Indique ton projet',
          detail: 'Choisis l’objectif le plus proche de « me constituer une épargne avec des retraits réguliers ».',
        },
      ],
    },
    {
      title: '2. Tes choix de placement',
      steps: [
        {
          id: 'lx-gestion',
          title: 'Choisis la gestion libre',
          warning: 'La gestion pilotée (OTEA ou Yomoni) ajoute 0,20 à 0,70 % de frais par an. Reste en gestion libre.',
        },
        {
          id: 'lx-repartition',
          title: 'Répartis ton versement',
          detail:
            'Mets sur le fonds en euros Nouvelle Génération la part sécurisée indiquée dans ton plan, et le reste sur un seul ETF Monde à faibles frais (MSCI World ou MSCI ACWI) de la liste du contrat.',
          warning:
            'Pendant les 30 jours du délai de renonciation, ton argent attend sur le fonds en euros et aucune autre opération n’est possible. Ta répartition s’applique ensuite.',
        },
        {
          id: 'lx-beneficiaire',
          title: 'Choisis la clause bénéficiaire',
          detail:
            'La clause standard proposée (ton conjoint, à défaut tes enfants, à défaut tes héritiers) convient dans la plupart des cas. Tu pourras la modifier plus tard.',
        },
      ],
    },
    {
      title: '3. Finaliser',
      steps: [
        {
          id: 'lx-justificatifs',
          title: 'Charge tes justificatifs',
          detail: 'Des photos nettes et entières de chaque document. Une erreur de saisie se corrige dans l’espace client, onglet « Souscription ».',
        },
        { id: 'lx-signature', title: 'Valide et signe ta souscription en ligne' },
        {
          id: 'lx-programme',
          title: 'Note pour plus tard : les versements programmés',
          detail:
            'Ils démarrent à 100 € par mois et se mettent en place avec un formulaire à renvoyer par e-mail, disponible dans la documentation du contrat. L’app te guidera après le premier versement.',
        },
      ],
    },
  ],
  afterSections: [
    {
      title: 'Après les 30 jours, et les versements automatiques',
      steps: [
        {
          id: 'lx-renonciation',
          title: 'Attends la fin du délai de renonciation',
          detail: 'Pendant 30 jours, ton argent reste sur le fonds en euros. Ensuite, la répartition choisie s’applique toute seule : vérifie-la dans ton espace client.',
        },
        {
          id: 'lx-etf',
          title: 'Vérifie l’ETF choisi',
          detail: AV_ETF_RULE,
        },
        {
          id: 'lx-formulaire',
          title: 'Demande des versements programmés de {mensuel} par mois',
          detail:
            'Télécharge le formulaire de versements programmés dans la documentation du contrat, avec la même répartition ({securise} sur le fonds en euros, le reste sur l’ETF), et renvoie-le par e-mail.',
          warning: 'Minimum 100 € par mois chez Linxea.',
        },
        {
          id: 'lx-prelevement',
          title: 'Note la date du prélèvement',
          detail: 'Les versements programmés sont prélevés directement sur ton compte : garde assez d’argent sur ton compte LCL ce jour-là.',
        },
      ],
    },
  ],
  firstDeposit:
    'Le versement initial (500 € minimum) se fait pendant la souscription, avec le moyen de paiement proposé, depuis ton compte à ton nom.',
  sources: [
    'https://www.linxea.com/assurance-vie/linxea-spirit-2/',
    'https://support.linxea.com/fr/articles/4643-comment-souscrire-un-contrat-d-assurance-vie-chez-linxea',
  ],
};

const lucya: Guide = {
  platformId: 'lucya_cardif',
  writtenOn: '2026-11-30',
  where:
    'La souscription se fait en ligne : le bouton « Je souscris » de lucya.com mène vers assurancevie.com, le site de souscription du même groupe.',
  startUrl: 'https://lucya.com/assurance-vie/lucya-cardif/',
  duration: 'environ 20 minutes',
  validationDelay: 'Lucya n’annonce pas de délai précis : compte quelques jours, un e-mail confirme l’ouverture.',
  validationDays: 10,
  ifLate: 'Contacte le service client depuis lucya.com pour vérifier qu’aucun document ne manque.',
  documents: [
    { id: 'lu-doc-id', title: 'Ta carte d’identité ou ton passeport en cours de validité' },
    { id: 'lu-doc-domicile', title: 'Un justificatif de domicile récent' },
    { id: 'lu-doc-rib', title: 'Le RIB de ton compte courant (LCL)' },
  ],
  sections: [
    {
      title: '1. Ton profil',
      steps: [
        {
          id: 'lu-profil',
          title: 'Renseigne ton identité, ta situation et tes objectifs',
          detail: 'Réponds honnêtement : ces questions servent à vérifier que le contrat te convient.',
        },
      ],
    },
    {
      title: '2. Tes choix de placement',
      steps: [
        {
          id: 'lu-gestion',
          title: 'Choisis la gestion libre',
          warning: 'La gestion déléguée ajoute 0,25 % de frais par an.',
        },
        {
          id: 'lu-repartition',
          title: 'Répartis ton versement',
          detail:
            'Mets sur le fonds général (le fonds en euros) la part sécurisée indiquée dans ton plan, et le reste sur un ETF Monde à faibles frais de la liste du contrat.',
          warning:
            'Évite le fonds Euro Private Strategies : il impose d’investir deux fois plus en unités de compte et ne garantit que 97 % du capital.',
        },
        {
          id: 'lu-programme',
          title: 'Programme tes versements si le parcours le propose',
          detail: 'Dès 50 € par mois (ou 150 € par trimestre). Sinon, l’app te guidera après le premier versement.',
        },
        {
          id: 'lu-beneficiaire',
          title: 'Choisis la clause bénéficiaire',
          detail: 'La clause standard proposée convient dans la plupart des cas. Tu pourras la modifier plus tard.',
        },
      ],
    },
    {
      title: '3. Finaliser',
      steps: [
        { id: 'lu-documents', title: 'Transmets tes documents en ligne' },
        { id: 'lu-signature', title: 'Signe électroniquement' },
      ],
    },
  ],
  afterSections: [
    {
      title: 'Après l’ouverture, et les versements automatiques',
      steps: [
        {
          id: 'lu-etf',
          title: 'Vérifie ta répartition',
          detail: `{securise} sur le fonds général, le reste sur l’ETF. ${AV_ETF_RULE}`,
        },
        {
          id: 'lu-programme-apres',
          title: 'Programme {mensuel} par mois depuis ton espace client',
          detail: 'Dès 50 € par mois. Garde la même répartition que ton versement initial.',
        },
        {
          id: 'lu-prelevement',
          title: 'Note la date du prélèvement',
          detail: 'Garde assez d’argent sur ton compte LCL ce jour-là.',
        },
      ],
    },
  ],
  firstDeposit: 'Il se fait par virement sécurisé en ligne pendant la souscription : 500 € minimum, depuis ton compte à ton nom.',
  sources: ['https://lucya.com/assurance-vie/lucya-cardif/', 'https://lucya.com/faq/'],
};

const bourseDirect: Guide = {
  platformId: 'bourse_direct_pea',
  writtenOn: '2026-11-30',
  where: 'L’ouverture se fait sur boursedirect.fr ou dans son application.',
  startUrl: 'https://www.boursedirect.fr/fr/bourse/ouvrir-un-compte',
  duration: '5 à 8 minutes pour le formulaire, plus l’envoi des justificatifs',
  validationDelay: 'Bourse Direct n’annonce pas de délai précis : compte quelques jours, un e-mail confirme l’ouverture.',
  validationDays: 10,
  ifLate: 'Contacte le service client depuis la rubrique Support de boursedirect.fr.',
  documents: [
    { id: 'bd-doc-id', title: 'Ta carte d’identité ou ton passeport en cours de validité' },
    { id: 'bd-doc-domicile', title: 'Un justificatif de domicile récent' },
    { id: 'bd-doc-rib', title: 'Le RIB de ton compte courant (LCL)' },
    { id: 'bd-doc-fiscal', title: 'Ton numéro fiscal', detail: 'Le formulaire le demande. Il figure en haut de ton avis d’impôt.' },
  ],
  sections: [
    {
      title: '1. Le formulaire',
      steps: [
        { id: 'bd-identite', title: 'Identité, adresses, téléphone et e-mail' },
        {
          id: 'bd-situation',
          title: 'Situation familiale, professionnelle et expérience financière',
          detail: 'Réponds honnêtement ; débutant est une réponse normale.',
        },
        { id: 'bd-fiscal', title: 'Pays de résidence fiscale (France) et numéro fiscal' },
      ],
    },
    {
      title: '2. Le compte',
      steps: [
        {
          id: 'bd-type',
          title: 'Choisis le type de compte « PEA »',
          warning: 'Pas le compte-titres, ni le PEA-PME.',
        },
        {
          id: 'bd-options',
          title: 'Décoche les options payantes',
          warning: 'Outils graphiques et services d’information (Wincharts, ProRealTime, Infos d’Experts) : inutiles pour ton plan.',
        },
        {
          id: 'bd-profil',
          title: 'Remplis ton profil boursier',
          detail: 'Il évalue tes connaissances : réponds honnêtement, il n’y a pas de mauvaise réponse.',
        },
        { id: 'bd-signature', title: 'Envoie tes justificatifs et signe ton dossier' },
      ],
    },
  ],
  afterSections: [
    {
      title: 'Premier achat et investissement programmé',
      steps: [
        {
          id: 'bd-etf',
          title: 'Cherche l’ETF par son code ISIN',
          detail: `${PEA_ETF.isin} (${PEA_ETF.ticker}), ou à défaut ${PEA_ETF_ALTERNATIVE.isin} (${PEA_ETF_ALTERNATIVE.ticker}).`,
        },
        {
          id: 'bd-programme',
          title: 'Mets en place un investissement programmé de {mensuel} par mois',
          detail: 'Rubrique « Investissements programmés » de ton espace. Il est gratuit sur une sélection d’ETF : vérifie que le tien en fait partie.',
          warning: 'Pas de fractions de parts : chaque achat doit couvrir au moins une part.',
        },
        {
          id: 'bd-virement',
          title: 'Programme un virement mensuel depuis LCL',
          detail: 'Virement permanent de {mensuel} vers l’IBAN Bourse Direct, quelques jours avant l’achat programmé.',
        },
      ],
    },
  ],
  firstDeposit:
    'Par virement depuis ton compte à ton nom vers l’IBAN indiqué dans ton espace (Mes comptes, Alimenter mon compte). Verse au moins de quoi acheter une part d’ETF : un ordre coûte 80 € minimum. Pour un PEA, la date de ce premier versement lance le compteur des 5 ans.',
  sources: ['https://www.boursedirect.fr/fr/bourse/ouvrir-un-compte', 'https://www.boursedirect.fr/fr/support'],
};

export const GUIDES: Record<PlatformId, Guide> = {
  trade_republic_pea: tradeRepublic,
  linxea_spirit_2: linxea,
  lucya_cardif: lucya,
  bourse_direct_pea: bourseDirect,
};
