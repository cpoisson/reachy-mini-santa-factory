---
type: Specification
title: Traduire le jeu
description: "Guide des traducteurs : un dossier par langue dans content/, les fichiers à copier depuis content/fr, ce qui ne doit pas changer, le ton du chef d'atelier, le choix des touches et la vérification."
tags: [traduction, langue, contenu, chef-atelier]
spec_status: draft
generated: { by: claude/opus-5.5, at: 2026-12-10T23:07:12Z }
---

# Traduire le jeu

Une langue, c'est un dossier `content/<code>/`, avec le code à deux lettres de la langue (`en`,
`es`, `de`, `pt`). On n'écrit pas de code : on copie les fichiers de `content/fr/` et on traduit les
textes. Les données du jeu (couleurs, scènes, jouets et leurs pièces, catégories de répliques et
leurs émotions, réglages) sont dans `content/*.json`, communes à toutes les langues : n'y touchez
pas.

## Les fichiers

| Fichier | Ce qu'il contient |
|---|---|
| `pack.json` | nom de la langue écrit dans la langue elle-même (`name` : « Deutsch », « Português »), montré tel quel dans les réglages ; voix du Mac (`macVoice`) ; pour chaque couleur la touche (`key`), le nom à l'écran (`label`) le nom dit (`spoken`) et les autres mots qu'un enfant peut dire pour elle à la voix (`words` : son symbole, sa place à gauche, au milieu ou à droite, les autres formes de la couleur ; un mot seul, jamais pour deux couleurs) et la petite phrase que le chef d'atelier demande à la voix (`say` : sa place, « à gauche », deux syllabes au moins) (`picks`) ; les mots qui disent Go à la voix (`go`), le premier étant le mot magique demandé (« abracadabra », trois syllabes au moins) ; ce qu'un enfant peut dire pour chaque pièce que la machine montre (`toyWords`, par id de pièce de `content/toys.json` : le premier est le nom que dit le chef d'atelier, « le nounours », puis les autres, « nounours », « ours », « peluche » ; jamais un mot pour deux pièces montrées ensemble, ni un mot d'une couleur) ; nombres en lettres (`numbers`, de zéro à vingt au moins) ; nom et accroche des jeux du menu (`modes`) ; les mots des pièces des jouets et les modèles qui composent leurs vingt-sept noms (`toyNames`, voir `contract.md`, « Route C ») ; textes à l'écran et du décor (`screen`), dont ceux de l'écran des réglages |
| `lines.json` | les répliques du chef d'atelier, par catégorie, plusieurs variantes chacune |
| `guide.json` | ce que le jeu dit au modèle de conversation : la situation de chaque catégorie, « À annoncer », « Idée », les messages de geste et de tête, les précisions envoyées par la page (`page`), le paragraphe du jeu à la voix |
| `instructions.txt` | la personnalité du chef d'atelier, donnée à l'application de conversation |
| `greeting.txt` | sa première phrase |

## Ce qui ne change pas

- Les clés JSON et les `id` (`red`, `head`, `mail_good`, `story`...) : seuls les textes
  se traduisent.
- Les placeholders entre accolades : `{numero}`, `{jouet}`, `{piece}`, `{nombre}` dans les
  répliques, `{texte}`, `{prenom}`, `{prenoms}`, `{couleurs}`... dans `guide.json`. Les mêmes que le
  français, à la place qui convient dans la phrase.
- Le marqueur `[USINE]` dans `instructions.txt` et `guide.json`, tel quel dans toutes les langues.
- Les instructions doivent citer « À annoncer » et « Idée » avec les mots choisis dans `guide.json`
  (`announce`, `idea`), et le mot « Silence » des messages de geste.
- `numberedRule` est le début exact de la ligne des instructions qui parle des lutins numérotés :
  quand les prénoms des enfants sont connus, cette ligne est remplacée par `namesRule`.
  `soloRule` la remplace quand un seul enfant joue sans nom : elle dit aussi que le chef d'atelier
  ne connaît pas son prénom et ne le lui demande jamais.
- `voicePlay` est le paragraphe ajouté à la fin des instructions quand on joue à la voix. Les noms des
  outils (`game_pick`, `game_go`, `game_menu`), les refus (`not_now`, `unknown`) et `[USINE]` restent
  tels quels (`check-content` le vérifie). Il ne lève qu'une règle des instructions, « pas de
  question » : ici, le chef d'atelier peut demander à l'enfant ce qu'il veut faire. Cette phrase est
  à part, dans `voicePlayRules`, et dit aussi que toutes les autres règles s'appliquent toujours,
  celles qui protègent les enfants d'abord ; `voicePlay` garde `{regles}` à sa place, avant la
  première ligne « - » (`check-content` le vérifie).
- `page.turnByName` remplace la réplique `turn` quand le prénom de l'enfant est connu ;
  `page.voiceRound` est ajouté à la précision du début d'une manche, à la voix.
- À la voix, le micro du robot entend mal les mots très courts (« oui », « go », « rouge » seuls) :
  le chef d'atelier demande toujours une petite phrase. `page.voiceGo` (avec `{go}`, le mot
  magique), `page.voicePick` (les trois `say` des couleurs, tels quels) et `page.voiceShown` (avec
  `{red}`, `{green}`, `{yellow}` : le premier nom de `toyWords` de chaque pièce montrée) sont ajoutés
  aux messages des répliques qui attendent une réponse ; `voicePlay` demande le mot magique tel quel
  (`check-content` vérifie tout cela).
- `back_to_title` : personne n'a joué depuis trois rappels ; le chef d'atelier retourne à l'écran
  d'accueil et dit que le bouton Go fait revenir.
- L'écran des réglages est lu par un parent, de loin : des textes courts. `playAutoHint` est suivi du
  nom d'une façon de jouer (« Selon le nombre de joueurs : » puis « À la voix ») ; `playVoiceHint` et
  `playKeysHint` disent en une ligne à un parent ce que fait chaque façon de jouer, et quand le micro du
  robot est ouvert. `playersNote` dit où vont les noms, et que d'autres applications du robot ouvertes
  dans ce navigateur peuvent les lire.
- Les textes du décor (`decorHub`, `decorSacks`, `decorModels`...) : « Hub » est un clin d'œil et peut
  rester tel quel ; `decorSacks` est l'étiquette des sacs de lettres, en mots simples de Noël.

## Le ton

Le chef d'atelier est chaleureux et pince-sans-rire, très fier de sa fabrique ; il taquine lui-même,
Micro Duck, les machines et les rennes, jamais un enfant ; rien ne rate jamais et ce n'est jamais la
faute d'un enfant (voir [personnalite.md](personnalite.md)). Une blague se réécrit dans chaque
langue pour y être drôle : on traduit l'intention, pas les mots. Des phrases courtes pour des
enfants de quatre à dix ans :

- au plus 14 mots par réplique, en comptant `{jouet}` comme le nom de jouet le plus long ;
- au plus un point d'exclamation ;
- pas de chiffres (écrire les nombres en lettres), pas d'abréviations, pas de parenthèses ni de
  crochets, pas de points de suspension, pas d'émojis, pas de mots en capitales ;
- pas de question : personne ne peut répondre ;
- au moins trois variantes par catégorie, cinq pour `mail_good`, `mail_bad`, `machine_good`,
  `sleigh_where`, `sleigh_side`, `sleigh_fit`, `sleigh_row`, `flight_star`, `idle` et `turn` ;
- les noms de jouets se composent de leurs pièces (`toyNames`) et gardent leur article (« un ours à
  pois à roulettes ») : chaque langue choisit ses modèles pour que les vingt-sept noms et les pièces
  souhaitées (`{piece}`) sonnent bien dans les répliques, que le script vérifie une par une.

## Les touches

La touche d'une couleur est l'initiale de la couleur dans la langue (en français `r v j`). Elle
doit être une lettre minuscule, différente pour chaque couleur, et une lettre du nom à l'écran.
Elle ne peut pas être `p` (maintenue, elle ouvre le micro) ; Espace, Entrée, Échap et les chiffres
du menu ne sont pas des lettres. Si deux couleurs ont la même initiale, prenez une autre lettre du
nom pour l'une d'elles. Les flèches `←` `↓` `→` marchent dans toutes les langues.

Les réglages s'ouvrent avec Tab dans toutes les langues : il n'y a pas de touche à traduire pour eux.

## Relire les réponses du guide connecté

```sh
node scripts/review-dialogue.mjs fr   # sans argument : les cinq langues
```

Le script exporte des cas fictifs en JSON et ne contacte ni le robot, ni le modèle, ni le micro.
Pour chaque cas, utiliser la `persona` du `mode` indiqué et envoyer le `message` tel quel au modèle
à évaluer. Garder `check` pour la relecture : ne pas le donner au modèle. Essayer aussi le `greeting`
à part. Repartir d’une conversation vide pour chaque essai et refaire chaque cas au moins deux fois.

Relire chaque réponse dans sa langue : l’action demandée est-elle claire, les faits et les mots à
prononcer sont-ils exacts, la phrase sonne-t-elle naturelle à voix haute ? Vérifier aussi que le
guide ne reproche rien à l’enfant et n’invente pas ce que le jeu ne lui a pas montré. Noter la
langue, le cas, le moteur, la réponse et la correction proposée. Pas de noms réels ni de voix
d’enfants dans les essais. L’export valide la préparation des messages ; un autre modèle peut aider
à relire, sans remplacer un essai du moteur connecté ni une écoute de la voix finale.

## Vérifier et essayer

```
node scripts/check-content.mjs        # toutes les langues
node scripts/check-content.mjs en     # une seule
```

Une nouvelle langue s'ajoute aussi à `content/langs.json`, la liste que lit la page dans l'application
Reachy Mini : `node scripts/check-content.mjs --write-langs` l'écrit.

La vérification liste chaque fichier manquant, chaque texte manquant ou en trop, et chaque règle non
respectée. Puis, pour entendre le jeu avec la voix du Mac :

```
GAME_LANG=en npm run start:tts
```

ou, sur un serveur déjà lancé, `http://localhost:4321/?lang=en` (pour cette adresse seulement ; la
langue se garde dans les réglages, touche Tab sur l'écran d'accueil). Choisissez une voix du Mac de la
langue dans `macVoice` (`say -v '?'` en donne la liste).
