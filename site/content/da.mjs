export default {
  code: 'da',
  name: 'Dansk',
  path: '/da/',
  title: 'Vestigia: et levende arkiv over menneskers historier',
  description:
    'Minder, tanker, drømme og gode ord på vejen, fortalt med ens egen stemme. Vestigia er et privat familiearkiv, hvor minderne tilhører dem, der fortæller dem.',
  skip: 'Gå til indholdet',
  nav: { plan: 'Det bygger vi', manifesto: 'Manifest', constitution: 'Forfatning', contact: 'Vær med' },
  languageLabel: 'Sprog',
  menu: { title: 'Menu', dark: 'Mørkt tema', light: 'Lyst tema' },
  motion: { stop: 'Stop bevægelsen', start: 'Start bevægelsen' },

  hero: {
    heading: 'Hvert liv sætter sit spor',
    lead: 'De første minder, historier om forældrene, stederne du kommer fra, naturen som den var engang, møder du aldrig glemmer. Vi bygger et sted, hvor du kan fortælle om alt dette med din egen stemme, dele tanker og drømme og give nogle gode ord med på vejen. Til børnene, til børnebørnene og til dem, du holder af.',
    primary: 'Jeg vil være med',
    secondary: 'Det bygger vi',
    voices: [
      ['Johan, 82', 'Skoven begyndte lige bag huset. Om foråret åbnede vi vinduerne for at høre nattergalene.'],
      ['Anna, 67', 'Min mor lærte mig at kende de vilde urter. Jeg husker stadig duften af hver eneste.'],
      ['Mark, 58', 'Det, jeg vil sige til mine børn: Drøm modigt, og pas på hinanden.'],
    ],
    note: 'Historierne på denne side er opdigtede eksempler.',
  },

  ask: {
    heading: 'Hvor man kan begynde',
    text: 'Nogle gange er ét godt spørgsmål nok, så finder erindringen selv vej.',
    button: 'Et andet spørgsmål',
    questions: [
      'Hvad er dit allerførste minde?',
      'Hvordan husker du dine forældre?',
      'Hvordan var naturen dér, hvor du voksede op?',
      'Hvilket møde ændrede dit liv?',
      'Hvilket sted ville du gerne vise dine børnebørn?',
      'Hvad drømte du om, da du var tyve?',
      'Hvad er det mest forbløffende, du har set?',
      'Hvad har livet lært dig?',
      'Hvad drømmer du om nu?',
      'Hvilke ord ville du give videre til dem, der kommer efter os?',
    ],
  },

  demo: {
    heading: 'Du fortæller, assistenten skriver',
    text: 'Ingen skemaer. Assistenten lytter, afbryder ikke og spørger kun, når du holder en pause. Bagefter viser den, hvad den har forstået, og du retter det.',
    chat: [
      ['you', 'Hver sommer tog vi hjem til min mormor i en landsby ved åen. Vandet var så klart, at vi kunne se fiskene ved bunden.'],
      ['ai', 'Kan du huske, hvilket år det var, sådan cirka?'],
      ['you', 'Femogfirs eller seksogfirs. Mormor stod op før daggry for at bage brød, og min bror og jeg vågnede til den duft.'],
      ['ai', 'Det har jeg skrevet ned. Har du lyst til at fortælle mere om din mormor?'],
    ],
    you: 'Du',
    ai: 'Assistenten',
    card: 'Det får du',
    fields: [
      ['Titel', 'Sommer hos mormor', 'foreslået af assistenten'],
      ['Hvornår', '1985 eller 1986', 'fra dine ord, omtrentligt'],
      ['Hvor', 'En landsby ved åen', 'fra dine ord'],
      ['Hvem', 'Mormor, bror', 'fra dine ord'],
    ],
    original: 'Den originale optagelse gemmes for sig. Intet erstatter den.',
  },

  life: {
    heading: 'Hver alder har sin historie',
    text: 'Du kan begynde når som helst og fortælle om en hvilken som helst tid i dit liv.',
    ages: [
      [7, 'Min første skoledag'],
      [17, 'Det drømmer jeg om'],
      [25, 'Sådan mødte vi hinanden'],
      [35, 'Vores datter blev født'],
      [47, 'En rejse, jeg husker i hver detalje'],
      [63, 'Sådan var vores by engang'],
      [82, 'Det vil jeg sige til mine oldebørn'],
    ],
  },

  plan: {
    heading: 'Det bygger vi',
    text: 'Et arkiv af historier, som tilhører dem, der fortæller dem. Når det er i gang, bestemmer deltagerne sammen, hvordan det skal leve.',
    groups: [
      ['Dit arkiv', [
        'Optag din stemme med én stor knap',
        'Få tekst, emner, navne, steder og datoer uden at skrive',
        'Lav samlinger: »til børnene«, »familiens historie«, »kun til mig«',
        'Vælg, hvem der må høre hver optagelse: kun dig eller de nære, du vælger',
        'Hent hele arkivet i et åbent format',
      ]],
      ['Familiens erindring', [
        'En historie høres kun af de nære, du åbner den for',
        'Svar på en historie med dit eget minde i stedet for et like',
        'Forskellige udgaver af samme begivenhed står side om side, og ingen udpeger den eneste rigtige',
        'Kommende generationer kan høre, hvordan vi levede, hvad vi så, og hvad vi drømte om',
      ]],
      ['Senere: vi bestemmer sammen', [
        'Alle deltagere kan foreslå en idé eller pege på en risiko',
        'Afstemninger er åbne: Man kan se, hvem der valgte hvad, og hvorfor',
        'En lille gruppe kan ikke bestemme for alle, for afstemninger kræver, at nok deltager',
        'Når mennesker ønsker forskellige ting, bygger vi begge dele',
      ]],
      ['AI på din side', [
        'Den hjælper dig med at huske, men digter aldrig for dig',
        'Senere kan du tilslutte din egen AI-agent, uden at vi tager penge for det',
        'Optagelser bruges kun til at træne AI, hvis du giver en særskilt tilladelse',
      ]],
      ['Til kommende generationer', [
        'Flere kopier forskellige steder og kontrol af, at intet er ændret',
        'Flytning til nye medier, når de gamle bliver forældede',
        'Åbne udgifter: Man kan se, hvad pengene er gået til',
        'Du bestemmer, hvem der får dit arkiv',
      ]],
    ],
  },

  steps: {
    heading: 'Sådan når vi dertil',
    stages: [
      ['Nu', 'Vi begynder at bygge', ['Manifestet, et udkast til forfatning og en plan er klar', 'Den første prøveudgave kan genkende folk uden e-mail og optage deres stemme', 'En assistent lytter, skriver historien ned og stiller et varmt spørgsmål', 'Et barnebarn kan spørge mormor om oldefar og høre hendes svar', 'Vi leder efter mennesker, der deler idéen']],
      ['Første udgave', 'Man kan fortælle', ['Optagelse og assistent', 'Eget arkiv og download', 'Livslinjen og samlinger til dine nære', '1 GB gratis, omkring 33 timers stemme', 'At give arkivet videre til sine kære', 'En side om, hvor pengene går hen']],
      ['Derefter', 'Vi vokser', ['Din egen AI-agent', 'Familiearkiv: forfædrenes fotos og breve', 'Adgang for forskere', 'En arkivfond og langvarig bevaring', 'Forslag og afstemninger om arkivet']],
    ],
    link: 'Den udførlige plan på GitHub (på engelsk)',
  },

  faq: {
    heading: 'Ofte stillede spørgsmål',
    items: [
      ['Kan jeg allerede optage en historie?', 'Ikke endnu, vi er kun lige begyndt at skrive programmet. Send os venligst ikke optagelser på e-mail: Vi kan endnu ikke beskytte dem ordentligt.'],
      ['Skal jeg have en e-mail?', 'Nej. Du vil kunne begynde med én knap og vende tilbage med et papirkort, der har et nummer. Alle kan hjælpe: familien, en nabo, biblioteket.'],
      ['Findes der en app til telefonen?', 'Du behøver ikke lede efter den i App Store eller på Google Play. Vestigia åbner i browseren, og derfra kan du lægge ikonet på telefonens skærm: på iPhone med »Del« og »Føj til hjemmeskærm«, på Android med én knap. Derefter åbner den som enhver anden app og er altid opdateret.'],
      ['Kommer det til at koste noget?', 'Alle får 1 GB gratis, omkring 33 timers stemme. Mere plads og ekstra bekvemmeligheder kommer til at koste noget: Sådan betaler virksomheden, der driver tjenesten, for servere og arbejde. Selve arkivet forbliver almennyttigt, og det er altid gratis at hente sine historier. Lige nu samler vi ikke penge ind i nogen form.'],
      ['Er det et socialt netværk?', 'Nej. Der kommer ingen reklamer, ranglister eller feed, der bestemmer, hvad du skal se. Historierne høres kun af de nære, du åbner dem for. Her er ingen offentlige sider.'],
      ['Mit liv er helt almindeligt. Hvem interesserer det?', 'Dine børn, børnebørn og oldebørn. Historier om hjemmet, naturen, arbejdet og menneskene bliver til din families historie, som ikke står i nogen lærebog.'],
      ['Hvad hvis projektet lukker?', 'Du kan hente hele dit arkiv når som helst. Koden og formatet er åbne, så andre kan føre arbejdet videre. Efter forfatningen går arkivet og dets bevaringsfond til en almennyttig organisation og ikke til en privat køber. Vi lover ikke evig opbevaring; det kan ingen.'],
      ['Hvem bestemmer?', 'Lige nu sætter grundlæggeren projektet i gang. Minderne tilhører dem, der fortæller dem, og ikke virksomheden, der driver tjenesten. Efter den første udgave bestemmer deltagerne sammen over arkivet, også hvem der driver det. Ingen skal bestemme alene, heller ikke grundlæggeren.'],
    ],
  },

  join: {
    heading: 'Hvem vi gerne vil have med',
    items: [
      ['Fortællere', 'Hvad ville hjælpe dig i gang? Hvilket spørgsmål vil du helst høre først?'],
      ['Udviklere', 'Koden er åben, og vi former arkitekturen sammen.'],
      ['Jurister', 'Databeskyttelse, digital arv, organisationens vedtægter.'],
      ['Arkivarer og historikere', 'I ved, hvad der hjælper en historie til at overleve et århundrede.'],
      ['Oversættere', 'Hjælp projektet med at tale nye sprog.'],
      ['Opmærksomme læsere', 'Læs manifestet og forfatningen, og fortæl os, hvad der kan blive bedre.'],
    ],
  },

  contact: {
    heading: 'Skriv til os',
    text: 'Del en tanke, stil et spørgsmål, eller tilbyd din hjælp. Alle sprog er velkomne.',
    subject: 'Vestigia',
    githubText: 'Diskutér på GitHub',
    form: {
      topic: 'Hvad drejer det sig om?',
      topics: { suggestion: 'Et forslag', application: 'Jeg vil være med', support: 'Hjælp' },
      name: 'Dit navn',
      email: 'E-mail til svar',
      country: 'Land',
      languages: 'Sprog, du taler',
      role: 'Hvordan vil du gerne hjælpe?',
      roles: { storyteller: 'Fortælle', developer: 'Programmere', lawyer: 'Jura', archivist: 'Arkiv og historie', translator: 'Oversætte', reader: 'Læse og rådgive', tester: 'Prøve det af' },
      time: 'Hvor meget tid har du?',
      choose: 'Vælg',
      times: { sometimes: 'En gang imellem', hour: 'Cirka en time om ugen', hours: 'Nogle timer om ugen', day: 'En dag om ugen eller mere' },
      link: 'Link til noget, du har lavet, hvis du vil',
      messages: { suggestion: 'Dit forslag', application: 'Et par ord om dig og din erfaring', support: 'Hvad er der sket, eller hvad vil du spørge om?' },
      send: 'Send',
      sending: 'Sender…',
      sent: 'Tak! Din besked er på vej til os.',
      failed: 'Beskeden kunne ikke sendes. Skriv til adressen ovenfor; din tekst er her stadig.',
      invalid: 'Tjek e-mailadressen, og skriv mindst et par ord.',
      noroles: 'Vælg mindst én måde at hjælpe på.',
      privacy: 'Beskeden går til projektets postkasse gennem tjenesten Resend. Vi bruger kun din adresse til at svare.',
      keep: 'Vi gemmer tilmeldinger i en tabel, så vi kan finde folk til en opgave, og sletter din, så snart du beder om det.',
    },
    note: 'Send venligst ikke personlige dokumenter eller oplysninger om andre mennesker.',
  },

  doc: { back: 'Forside', source: 'Kilde og historik for denne tekst på GitHub', feedback: 'Er du uenig i noget? Skriv til os' },
  footer: {
    license: 'Koden og dokumenterne er åbne under AGPL-3.0. Minderne vil altid tilhøre dem, der har fortalt dem.',
    privacy: 'Denne side bruger hverken cookies eller sporing.',
    source: 'Projektet på GitHub',
  },
}
