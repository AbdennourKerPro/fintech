# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Finance est documenté comme un outil à usage personnel, en français. Il accompagne une personne qui veut investir en bourse chaque mois, depuis le choix d’un plan jusqu’au suivi des versements et aux retraits. La configuration actuelle prévoit un compte créé à l’avance et des inscriptions fermées. Une éventuelle ouverture à d’autres utilisateurs reste à confirmer.

## Product Purpose

Finance aide à établir un plan d’investissement adapté à son budget et à son rythme de retrait, puis à le suivre dans la durée. L’utilisateur peut voir la prochaine action à faire, consigner ses versements, consulter ses bilans et préparer un retrait à l’échéance choisie. Finance est un outil personnel d’aide à la décision. Les achats et les retraits s’effectuent sur les plateformes externes.

## Positioning

Le rythme de retrait entre dans la construction du plan dès le questionnaire. La proposition de répartition distingue une poche « retraits » en assurance-vie et une poche « long terme » en PEA. Selon la situation, le plan peut ne retenir qu’une enveloppe. L’utilisateur peut ajuster la répartition proposée.

## Operating Context

- Finance s’utilise dans le navigateur ou depuis l’écran d’accueil d’un iPhone, sous forme d’application web installable. Le code reçu par e-mail permet de se connecter depuis les deux points d’entrée.
- Après le questionnaire et le choix du plan, l’utilisateur suit des guides pour ouvrir ses comptes et réaliser son premier achat. L’accueil évolue selon l’étape atteinte.
- Le « point du mois » distingue les versements prévus et effectués. L’utilisateur peut saisir la valeur affichée par la plateforme, signaler un problème ou noter un mois sauté. Le rappel par e-mail est configurable et signale aussi les échéances de bilan ou de retrait.

## Capabilities and Constraints

- Le questionnaire recueille le montant mensuel, l’apport initial éventuel, le rythme de retrait, les comptes existants et les réponses qui déterminent le profil de risque. L’utilisateur peut revenir sur son profil.
- Le suivi présente les versements, les valeurs saisies, la régularité des versements et une comparaison avec le Livret A. Les valeurs de portefeuille proviennent des saisies de l’utilisateur.
- Le parcours de retrait s’appuie sur les gains estimés et le rythme choisi. L’utilisateur effectue l’opération sur sa plateforme et peut consigner le montant retiré dans Finance.
- L’interface emploie le français, l’euro et les termes des enveloppes françaises. Supabase assure la connexion par code et le stockage des données personnelles avec des règles d’accès par utilisateur.

## Brand Commitments

Le nom affiché dans l’application et sur l’écran d’accueil est « Finance ». L’interface tutoie l’utilisateur. Les icônes de l’application installable se trouvent dans [public/](public/).

## Evidence on Hand

- [README.md](README.md) et [docs/SETUP.md](docs/SETUP.md) décrivent la vocation personnelle, l’installation et la configuration des rappels.
- [src/App.tsx](src/App.tsx) et [les tests de parcours](src/pages/flows.test.tsx) décrivent les écrans et leurs enchaînements.
- [Le catalogue de plateformes](src/domain/platforms.ts) et [les sources de vérification des tarifs](src/data/fee-checks.json) documentent les plateformes présentées. Les [résultats de vérification](src/data/fee-verification.json) alimentent l’état affiché dans l’application.

## Product Principles

Principes déduits des parcours et du code existants.

- Expliquer la répartition proposée en fonction du budget, des comptes existants et du calendrier de retrait.
- Indiquer la prochaine action réalisable, de la création du profil au retrait.
- Distinguer les montants prévus, les montants saisis et les estimations.
- Permettre de reprendre le suivi après un versement manqué ou un changement de situation.
