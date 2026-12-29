export default {
  code: 'nb',
  name: 'Norsk',
  path: '/no/',
  title: 'Vestigia: et levende arkiv over menneskers historier',
  description:
    'Minner, tanker, drømmer og gode ord på veien, fortalt med ens egen stemme. Vestigia er et privat familiearkiv der minnene tilhører dem som forteller dem.',
  skip: 'Gå til innholdet',
  nav: { plan: 'Hva vi bygger', manifesto: 'Manifest', constitution: 'Grunnlov', contact: 'Bli med' },
  languageLabel: 'Språk',
  menu: { title: 'Meny', dark: 'Mørkt tema', light: 'Lyst tema' },
  motion: { stop: 'Stopp bevegelsen', start: 'Start bevegelsen' },

  hero: {
    heading: 'Hvert liv setter spor',
    lead: 'De første minnene, historier om foreldrene, stedene du kommer fra, naturen slik den var før, møter du aldri glemmer. Vi bygger et sted der du kan fortelle om alt dette med din egen stemme, dele tanker og drømmer og gi noen gode ord med på veien. Til barna, til barnebarna og til dem du er glad i.',
    primary: 'Jeg vil bli med',
    secondary: 'Hva vi bygger',
    voices: [
      ['Johan, 82', 'Skogen begynte rett bak huset. Om våren åpnet vi vinduene for å høre på nattergalene.'],
      ['Anna, 67', 'Moren min lærte meg å kjenne igjen ville urter. Jeg husker fortsatt duften av hver eneste en.'],
      ['Markus, 58', 'Det jeg vil si til barna mine: Drøm modig og ta vare på hverandre.'],
    ],
    note: 'Historiene på denne siden er oppdiktede eksempler.',
  },

  ask: {
    heading: 'Hvor man kan begynne',
    text: 'Noen ganger er det nok med ett godt spørsmål, så finner minnet veien videre.',
    button: 'Et annet spørsmål',
    questions: [
      'Hva er ditt aller første minne?',
      'Hvordan husker du foreldrene dine?',
      'Hvordan var naturen der du vokste opp?',
      'Hvilket møte forandret livet ditt?',
      'Hvilket sted skulle du gjerne vist barnebarna dine?',
      'Hva drømte du om da du var tjue?',
      'Hva er det mest forbløffende du har sett?',
      'Hva har livet lært deg?',
      'Hva drømmer du om nå?',
      'Hvilke ord vil du gi videre til dem som kommer etter oss?',
    ],
  },

  demo: {
    heading: 'Du forteller, assistenten skriver',
    text: 'Ingen skjemaer. Assistenten lytter, avbryter ikke og spør bare når du tar en pause. Etterpå viser den hva den har forstått, og du retter det.',
    chat: [
      ['you', 'Hver sommer dro vi til mormor i en bygd ved elva. Vannet var så klart at vi kunne se fiskene ved bunnen.'],
      ['ai', 'Husker du omtrent hvilket år det var?'],
      ['you', 'Åttifem eller åttiseks. Mormor sto opp før daggry for å bake brød, og broren min og jeg våknet av den duften.'],
      ['ai', 'Det har jeg skrevet ned. Har du lyst til å fortelle mer om mormoren din?'],
    ],
    you: 'Du',
    ai: 'Assistenten',
    card: 'Dette får du',
    fields: [
      ['Tittel', 'Sommer hos mormor', 'foreslått av assistenten'],
      ['Når', '1985 eller 1986', 'fra dine ord, omtrentlig'],
      ['Hvor', 'En bygd ved elva', 'fra dine ord'],
      ['Hvem', 'Mormor, bror', 'fra dine ord'],
    ],
    original: 'Originalopptaket lagres for seg. Ingenting erstatter det.',
  },

  life: {
    heading: 'Hver alder har sin historie',
    text: 'Du kan begynne når som helst og fortelle om hvilken som helst tid i livet.',
    ages: [
      [7, 'Min første skoledag'],
      [17, 'Det jeg drømmer om'],
      [25, 'Hvordan vi møttes'],
      [35, 'Datteren vår ble født'],
      [47, 'En reise jeg husker i hver detalj'],
      [63, 'Hvordan byen vår var før'],
      [82, 'Det jeg vil si til oldebarna mine'],
    ],
  },

  plan: {
    heading: 'Hva vi bygger',
    text: 'Et arkiv av historier som tilhører dem som forteller dem. Når det er i gang, bestemmer deltakerne sammen hvordan det skal leve.',
    groups: [
      ['Ditt arkiv', [
        'Ta opp stemmen med én stor knapp',
        'Få tekst, temaer, navn, steder og datoer uten å skrive',
        'Lag samlinger: «til barna», «familiens historie», «bare for meg»',
        'Velg hvem som får høre hvert opptak: bare du eller de nære du velger',
        'Last ned hele arkivet i et åpent format',
      ]],
      ['Familiens minne', [
        'En historie høres bare av de nære du åpner den for',
        'Svar på en historie med ditt eget minne i stedet for en «liker»',
        'Ulike versjoner av samme hendelse står side om side, og ingen velger den eneste riktige',
        'Kommende generasjoner kan få høre hvordan vi levde, hva vi så, og hva vi drømte om',
      ]],
      ['Senere: bestemme sammen', [
        'Alle deltakere kan foreslå en idé eller peke på en risiko',
        'Avstemningene er åpne: Man ser hvem som valgte hva, og hvorfor',
        'En liten gruppe kan ikke bestemme for alle, for avstemninger krever at mange nok deltar',
        'Når folk ønsker ulike ting, bygger vi begge deler',
      ]],
      ['KI på din side', [
        'Den hjelper deg å huske, men dikter aldri for deg',
        'Senere kan du koble til din egen KI-agent uten at vi tar betalt for det',
        'Opptak brukes til å trene KI bare hvis du gir en egen tillatelse',
      ]],
      ['For kommende generasjoner', [
        'Flere kopier på ulike steder og kontroll av at ingenting er endret',
        'Flytting til nye lagringsmedier når de gamle blir utdaterte',
        'Åpne utgifter: Man ser hvor pengene ble av',
        'Du bestemmer hvem som får arkivet ditt',
      ]],
    ],
  },

  steps: {
    heading: 'Slik kommer vi dit',
    stages: [
      ['Nå', 'Vi begynner å bygge', ['Manifestet, et utkast til grunnlov og en plan er klare', 'Den første prøveversjonen kjenner igjen folk også uten e-post og tar opp stemmen deres', 'En assistent lytter, skriver ned historien og stiller et varmt spørsmål', 'Et barnebarn kan spørre mormor om oldefar og høre svaret hennes', 'Vi ser etter mennesker som deler ideen']],
      ['Første versjon', 'Man kan fortelle', ['Opptak og assistent', 'Eget arkiv og nedlasting', 'Livslinjen og samlinger for dine nære', '1 GB gratis, omtrent 33 timer med stemme', 'Å gi arkivet videre til sine nærmeste', 'En side om hvor pengene går']],
      ['Deretter', 'Vi vokser', ['Din egen KI-agent', 'Familiearkiv: forfedrenes bilder og brev', 'Tilgang for forskere', 'Et arkivfond og langsiktig bevaring', 'Forslag og avstemninger om arkivet']],
    ],
    link: 'Den detaljerte planen på GitHub (på engelsk)',
  },

  faq: {
    heading: 'Vanlige spørsmål',
    items: [
      ['Kan jeg ta opp en historie allerede nå?', 'Ikke ennå, vi har bare så vidt begynt å skrive programmet. Vennligst ikke send oss opptak på e-post: Vi kan ikke beskytte dem godt nok ennå.'],
      ['Trenger jeg e-post?', 'Nei. Du vil kunne begynne med én knapp og komme tilbake med et papirkort som har et nummer. Hvem som helst kan hjelpe: familien, en nabo, biblioteket.'],
      ['Finnes det en app for telefonen?', 'Du trenger ikke lete etter den i App Store eller på Google Play. Vestigia åpnes i nettleseren, og derfra kan du legge ikonet på skjermen på telefonen: på iPhone med «Del» og «Legg til på Hjem-skjerm», på Android med én knapp. Etterpå åpnes den som en hvilken som helst app og er alltid oppdatert.'],
      ['Kommer det til å koste noe?', 'Alle får 1 GB gratis, omtrent 33 timer med stemme. Mer plass og ekstra bekvemmeligheter kommer til å koste noe: Slik betaler selskapet som driver tjenesten, for servere og arbeid. Selve arkivet forblir ideelt, og det er alltid gratis å laste ned historiene sine. Akkurat nå samler vi ikke inn penger i noen form.'],
      ['Er dette et sosialt nettverk?', 'Nei. Det blir ingen reklame, rangering eller strøm som bestemmer hva du skal se. Historiene høres bare av de nære du åpner dem for. Her finnes ingen offentlige sider.'],
      ['Livet mitt er helt vanlig. Hvem bryr seg?', 'Barna, barnebarna og oldebarna dine. Historier om hjemmet, naturen, arbeidet og menneskene blir til familiens egen historie, som ikke står i noen lærebok.'],
      ['Hva om prosjektet legges ned?', 'Du kan laste ned hele arkivet ditt når som helst. Koden og formatet er åpne, så andre kan føre arbeidet videre. Etter grunnloven går arkivet og bevaringsfondet til en ideell organisasjon og ikke til en privat kjøper. Vi lover ikke evig lagring; det kan ingen.'],
      ['Hvem bestemmer?', 'Akkurat nå er det grunnleggeren som får prosjektet i gang. Minnene tilhører dem som forteller dem, og ikke selskapet som driver tjenesten. Etter den første versjonen bestemmer deltakerne sammen over arkivet, også hvem som driver det. Ingen skal bestemme alene, heller ikke grunnleggeren.'],
    ],
  },

  join: {
    heading: 'Hvem vi gjerne vil ha med',
    items: [
      ['Fortellere', 'Hva ville hjelpe deg i gang? Hvilket spørsmål vil du helst høre først?'],
      ['Utviklere', 'Koden er åpen, og vi former arkitekturen sammen.'],
      ['Jurister', 'Personvern, digital arv, organisasjonens vedtekter.'],
      ['Arkivarer og historikere', 'Dere vet hva som hjelper en historie å overleve et århundre.'],
      ['Oversettere', 'Hjelp prosjektet å snakke nye språk.'],
      ['Oppmerksomme lesere', 'Les manifestet og grunnloven, og si fra om hva som kan bli bedre.'],
    ],
  },

  contact: {
    heading: 'Skriv til oss',
    text: 'Del en tanke, still et spørsmål eller tilby din hjelp. Alle språk er velkomne.',
    subject: 'Vestigia',
    githubText: 'Diskuter på GitHub',
    form: {
      topic: 'Hva gjelder det?',
      topics: { suggestion: 'Et forslag', application: 'Jeg vil bli med', support: 'Hjelp' },
      name: 'Navnet ditt',
      email: 'E-post for svar',
      country: 'Land',
      languages: 'Språk du snakker',
      role: 'Hvordan vil du hjelpe?',
      roles: { storyteller: 'Fortelle', developer: 'Programmere', lawyer: 'Jus', archivist: 'Arkiv og historie', translator: 'Oversette', reader: 'Lese og gi råd', tester: 'Prøve det ut' },
      time: 'Hvor mye tid har du?',
      choose: 'Velg',
      times: { sometimes: 'Av og til', hour: 'Omtrent en time i uka', hours: 'Noen timer i uka', day: 'En dag i uka eller mer' },
      link: 'Lenke til noe du har laget, hvis du vil',
      messages: { suggestion: 'Forslaget ditt', application: 'Noen ord om deg og erfaringen din', support: 'Hva har skjedd, eller hva vil du spørre om?' },
      send: 'Send',
      sending: 'Sender…',
      sent: 'Takk! Meldingen din er på vei til oss.',
      failed: 'Meldingen kunne ikke sendes. Skriv til adressen ovenfor; teksten din er fortsatt her.',
      invalid: 'Sjekk e-postadressen og skriv i det minste noen ord.',
      noroles: 'Velg minst én måte å hjelpe på.',
      privacy: 'Meldingen går til prosjektets postkasse gjennom tjenesten Resend. Vi bruker adressen din bare til å svare.',
      keep: 'Vi lagrer påmeldinger i en tabell for å finne folk til en oppgave, og sletter din så snart du ber om det.',
    },
    note: 'Vennligst ikke send personlige dokumenter eller opplysninger om andre mennesker.',
  },

  doc: { back: 'Forsiden', source: 'Kilde og historikk for denne teksten på GitHub', feedback: 'Er du uenig i noe? Skriv til oss' },
  footer: {
    license: 'Koden og dokumentene er åpne under AGPL-3.0. Minnene vil alltid tilhøre dem som har fortalt dem.',
    privacy: 'Dette nettstedet bruker verken informasjonskapsler eller sporing.',
    source: 'Prosjektet på GitHub',
  },
}
