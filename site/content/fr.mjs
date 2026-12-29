export default {
  code: 'fr',
  name: 'Français',
  path: '/fr/',
  title: 'Vestigia : une archive vivante des histoires humaines',
  description:
    'Souvenirs, pensées, rêves et paroles à transmettre, racontés de votre propre voix. Vestigia est une archive familiale privée où les souvenirs appartiennent à celles et ceux qui les racontent.',
  skip: 'Aller au contenu',
  nav: { plan: 'Ce que nous construisons', manifesto: 'Manifeste', constitution: 'Constitution', contact: 'Participer' },
  languageLabel: 'Langue',
  menu: { title: 'Menu', dark: 'Thème sombre', light: 'Thème clair' },
  motion: { stop: 'Arrêter l’animation', start: 'Lancer l’animation' },

  hero: {
    heading: 'Chaque vie laisse une trace',
    lead: 'Les premiers souvenirs, les histoires de vos parents, les lieux d’où vous venez, la nature telle qu’elle était, les rencontres qui ont compté. Nous construisons un endroit où vous pourrez raconter tout cela de votre propre voix, partager vos pensées et vos rêves, et laisser des paroles à transmettre. Pour vos enfants, vos petits-enfants et ceux qui vous sont chers.',
    primary: 'Je veux participer',
    secondary: 'Ce que nous construisons',
    voices: [
      ['Jean, 82 ans', 'La forêt commençait juste derrière la maison. Au printemps, nous ouvrions les fenêtres pour écouter les rossignols.'],
      ['Anne, 67 ans', 'Ma mère m’a appris à reconnaître les herbes sauvages. Je me souviens encore du parfum de chacune.'],
      ['Marc, 58 ans', 'Ce que je voudrais dire à mes enfants : rêvez avec audace et prenez soin les uns des autres.'],
    ],
    note: 'Les histoires de cette page sont des exemples inventés.',
  },

  ask: {
    heading: 'Par où commencer',
    text: 'Parfois, une bonne question suffit, et la mémoire trouve ensuite son chemin.',
    button: 'Une autre question',
    questions: [
      'Quel est votre tout premier souvenir ?',
      'Quel souvenir gardez-vous de vos parents ?',
      'Comment était la nature là où vous avez grandi ?',
      'Quelle rencontre a changé votre vie ?',
      'Quel lieu aimeriez-vous montrer à vos petits-enfants ?',
      'De quoi rêviez-vous à vingt ans ?',
      'Quelle est la chose la plus étonnante que vous ayez vue ?',
      'Qu’est-ce que la vie vous a appris ?',
      'De quoi rêvez-vous aujourd’hui ?',
      'Quelles paroles laisseriez-vous à ceux qui viendront après nous ?',
    ],
  },

  demo: {
    heading: 'Vous racontez, l’assistant écrit',
    text: 'Pas de formulaires. L’assistant écoute, n’interrompt pas et ne pose une question que lorsque vous faites une pause. Puis il vous montre ce qu’il a compris, et vous corrigez.',
    chat: [
      ['you', 'Chaque été, nous allions chez ma grand-mère, dans un village au bord de la rivière. L’eau était si claire qu’on voyait les poissons au fond.'],
      ['ai', 'Vous rappelez-vous à peu près en quelle année c’était ?'],
      ['you', 'Quatre-vingt-cinq ou quatre-vingt-six. Grand-mère se levait avant l’aube pour cuire le pain, et cette odeur nous réveillait, mon frère et moi.'],
      ['ai', 'C’est noté. Aimeriez-vous me parler encore de votre grand-mère ?'],
    ],
    you: 'Vous',
    ai: 'Assistant',
    card: 'Ce que vous obtenez',
    fields: [
      ['Titre', 'L’été chez grand-mère', 'proposé par l’assistant'],
      ['Quand', '1985 ou 1986', 'd’après vos paroles, approximatif'],
      ['Où', 'Un village au bord de la rivière', 'd’après vos paroles'],
      ['Qui', 'La grand-mère, le frère', 'd’après vos paroles'],
    ],
    original: 'L’enregistrement original est conservé à part. Rien ne le remplace.',
  },

  life: {
    heading: 'À chaque âge son histoire',
    text: 'Vous pouvez commencer à tout moment et parler de n’importe quelle époque de votre vie.',
    ages: [
      [7, 'Mon premier jour d’école'],
      [17, 'Ce dont je rêve'],
      [25, 'Comment nous nous sommes rencontrés'],
      [35, 'Notre fille est née'],
      [47, 'Un voyage dont je me rappelle chaque détail'],
      [63, 'Notre ville telle qu’elle était'],
      [82, 'Ce que je veux dire à mes arrière-petits-enfants'],
    ],
  },

  plan: {
    heading: 'Ce que nous construisons',
    text: 'Une archive d’histoires qui appartiennent à celles et ceux qui les racontent. Une fois qu’elle fonctionnera, les participants décideront ensemble de la façon dont elle doit vivre.',
    groups: [
      ['Votre archive', [
        'Enregistrer sa voix avec un seul grand bouton',
        'Obtenir le texte, les thèmes, les noms, les lieux et les dates sans rien taper',
        'Créer des recueils : « pour les enfants », « histoire de la famille », « rien que pour moi »',
        'Choisir pour chaque enregistrement qui peut l’écouter : vous seul ou les proches de votre choix',
        'Télécharger toute l’archive en une fois, dans un format ouvert',
      ]],
      ['La mémoire de la famille', [
        'Une histoire n’est entendue que par les proches à qui vous l’ouvrez',
        'Répondre à une histoire par un souvenir plutôt que par un « j’aime »',
        'Les différentes versions d’un même événement se côtoient, et personne ne désigne la seule vraie',
        'Les générations futures pourront entendre comment nous vivions, ce que nous voyions et ce dont nous rêvions',
      ]],
      ['Plus tard : décider ensemble', [
        'Chaque participant peut proposer une idée ou signaler un risque',
        'Les votes sont publics : on voit qui a choisi quoi, et pourquoi',
        'Un petit groupe ne peut pas décider pour tous, car un vote exige un quorum',
        'Quand les gens préfèrent des choses différentes, nous construisons les deux',
      ]],
      ['Une IA à vos côtés', [
        'Elle aide à se souvenir mais n’invente jamais à votre place',
        'Plus tard, vous pourrez connecter votre propre agent IA, sans frais de notre part',
        'Les enregistrements ne servent à entraîner une IA qu’avec votre accord séparé',
      ]],
      ['Pour les générations futures', [
        'Plusieurs copies en différents lieux, et des contrôles pour vérifier que rien n’a changé',
        'Le passage à de nouveaux supports quand les anciens vieillissent',
        'Des dépenses transparentes : on voit où est allé l’argent',
        'Vous décidez à qui revient votre archive',
      ]],
    ],
  },

  steps: {
    heading: 'Comment nous y arriverons',
    stages: [
      ['Maintenant', 'Nous commençons à construire', ['Le manifeste, un projet de constitution et un plan sont prêts', 'La première version d’essai reconnaît les gens même sans e-mail et enregistre leur voix', 'Un assistant écoute, met l’histoire par écrit et pose une question bienveillante', 'Un petit-fils peut interroger sa grand-mère sur l’arrière-grand-père et entendre sa réponse', 'Nous cherchons des personnes qui partagent cette idée']],
      ['Première version', 'On peut raconter', ['L’enregistrement et l’assistant', 'L’archive personnelle et son téléchargement', 'La ligne de vie et les collections pour les proches', '1 Go gratuit, soit environ 33 heures de voix', 'La transmission de l’archive aux proches', 'Une page « Où va l’argent »']],
      ['Ensuite', 'Nous grandissons', ['Votre propre agent IA', 'L’archive familiale : photos et lettres des ancêtres', 'L’accès pour les chercheurs', 'Un fonds d’archives et la conservation à long terme', 'Les propositions et les votes sur l’archive']],
    ],
    link: 'Le plan détaillé sur GitHub (en anglais)',
  },

  faq: {
    heading: 'Questions fréquentes',
    items: [
      ['Peut-on déjà enregistrer une histoire ?', 'Pas encore : nous venons à peine de commencer le logiciel. Merci de ne pas nous envoyer d’enregistrements par e-mail, nous ne savons pas encore bien les protéger.'],
      ['Faut-il une adresse e-mail ?', 'Non. Vous pourrez commencer avec un seul bouton et revenir grâce à une carte en papier portant un numéro. Tout le monde peut aider : la famille, un voisin, une bibliothécaire.'],
      ['Existe-t-il une application pour mon téléphone ?', 'Inutile de la chercher dans l’App Store ou sur Google Play. Vestigia s’ouvre dans le navigateur, et de là vous pouvez placer son icône sur l’écran du téléphone : sur iPhone avec « Partager » puis « Sur l’écran d’accueil », sur Android avec un seul bouton. Ensuite, elle s’ouvre comme n’importe quelle application et reste toujours à jour.'],
      ['Est-ce que ce sera payant ?', 'Chacun reçoit 1 Go gratuitement, soit environ 33 heures de voix. L’espace supplémentaire et certains services en plus seront payants : c’est ainsi que l’entreprise qui gère le service paie les serveurs et le travail. L’archive elle-même reste sans but lucratif, et télécharger vos histoires est toujours gratuit. Pour l’instant, nous ne collectons aucun argent.'],
      ['Est-ce un réseau social ?', 'Non. Il n’y aura ni publicité, ni classement, ni fil qui décide de ce que vous devez regarder. Les histoires ne sont entendues que par les proches à qui vous les ouvrez. Il n’y a pas de pages publiques ici.'],
      ['Ma vie est ordinaire. Qui cela peut-il intéresser ?', 'Vos enfants, petits-enfants et arrière-petits-enfants. Les récits sur la maison, la nature, le travail et les gens forment l’histoire de votre famille, qu’on ne trouve dans aucun manuel.'],
      ['Et si le projet s’arrête ?', 'Vous pourrez télécharger toute votre archive à tout moment. Le code et le format sont ouverts, d’autres peuvent donc poursuivre le travail. Selon la constitution, l’archive et son fonds de conservation passent à une organisation sans but lucratif et non à un acheteur privé. Nous ne promettons pas une conservation éternelle : personne ne le peut.'],
      ['Qui dirige ?', 'Pour l’instant, le fondateur lance le projet. Les souvenirs appartiennent à celles et ceux qui les racontent, et l’entreprise qui gère le service n’en est pas propriétaire. Après la première version, les participants décideront ensemble de l’archive, y compris de qui la gère. Personne ne doit avoir seul le contrôle, pas même le fondateur.'],
    ],
  },

  join: {
    heading: 'Qui nous aimerions accueillir',
    items: [
      ['Celles et ceux qui racontent', 'Qu’est-ce qui vous aiderait à commencer ? Quelle question aimeriez-vous entendre en premier ?'],
      ['Développeurs', 'Le code est ouvert et nous dessinons l’architecture ensemble.'],
      ['Juristes', 'Protection des données, héritage numérique, statuts de l’organisation.'],
      ['Archivistes et historiens', 'Vous savez ce qui aide un récit à traverser un siècle.'],
      ['Traducteurs', 'Aidez le projet à parler de nouvelles langues.'],
      ['Lecteurs attentifs', 'Lisez le manifeste et la constitution, et dites-nous ce qui pourrait être meilleur.'],
    ],
  },

  contact: {
    heading: 'Écrivez-nous',
    text: 'Partagez une idée, posez une question ou proposez votre aide. Toutes les langues sont bienvenues.',
    subject: 'Vestigia',
    githubText: 'Discuter sur GitHub',
    form: {
      topic: 'De quoi s’agit-il ?',
      topics: { suggestion: 'Une suggestion', application: 'Je veux participer', support: 'Assistance' },
      name: 'Votre nom',
      email: 'E-mail pour la réponse',
      country: 'Pays',
      languages: 'Langues que vous parlez',
      role: 'Comment aimeriez-vous aider ?',
      roles: { storyteller: 'Raconter', developer: 'Programmer', lawyer: 'Droit', archivist: 'Archives et histoire', translator: 'Traduire', reader: 'Lire et conseiller', tester: 'Essayer' },
      time: 'De combien de temps disposez-vous ?',
      choose: 'Choisissez',
      times: { sometimes: 'De temps en temps', hour: 'Environ une heure par semaine', hours: 'Quelques heures par semaine', day: 'Un jour par semaine ou plus' },
      link: 'Lien vers vos travaux, si vous le souhaitez',
      messages: { suggestion: 'Votre suggestion', application: 'Quelques mots sur vous et votre expérience', support: 'Que s’est-il passé, ou que voulez-vous demander ?' },
      send: 'Envoyer',
      sending: 'Envoi en cours…',
      sent: 'Merci ! Votre message est en route vers nous.',
      failed: 'Le message n’a pas pu être envoyé. Écrivez-nous à l’adresse ci-dessus ; votre texte est toujours ici.',
      invalid: 'Vérifiez l’adresse e-mail et écrivez au moins quelques mots.',
      noroles: 'Choisissez au moins une façon d’aider.',
      privacy: 'Le message arrive dans la boîte du projet par le service Resend. Votre adresse ne sert qu’à vous répondre.',
      keep: 'Nous gardons les candidatures dans un tableau pour trouver des personnes selon les besoins, et nous effaçons la vôtre dès que vous le demandez.',
    },
    note: 'Merci de ne pas envoyer de documents personnels ni d’informations sur d’autres personnes.',
  },

  doc: { back: 'Accueil', source: 'Source et historique de ce texte sur GitHub', feedback: 'Vous n’êtes pas d’accord avec un point ? Écrivez-nous' },
  footer: {
    license: 'Le code et les documents sont ouverts sous licence AGPL-3.0. Les souvenirs appartiendront toujours à leurs auteurs.',
    privacy: 'Ce site n’utilise ni cookies ni traceurs.',
    source: 'Le projet sur GitHub',
  },
}
