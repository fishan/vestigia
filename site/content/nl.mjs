export default {
  code: 'nl',
  name: 'Nederlands',
  path: '/nl/',
  title: 'Vestigia: een levend archief van menselijke verhalen',
  description:
    'Herinneringen, gedachten, dromen en goede woorden voor onderweg, verteld met de eigen stem. Vestigia is een privéarchief voor de familie waarin herinneringen toebehoren aan wie ze vertelt.',
  skip: 'Naar de inhoud',
  nav: { plan: 'Wat we bouwen', manifesto: 'Manifest', constitution: 'Grondwet', contact: 'Doe mee' },
  languageLabel: 'Taal',
  menu: { title: 'Menu', dark: 'Donker thema', light: 'Licht thema' },
  motion: { stop: 'Beweging stoppen', start: 'Beweging starten' },

  hero: {
    heading: 'Elk leven laat een spoor na',
    lead: 'De eerste herinneringen, verhalen over uw ouders, de plek waar u vandaan komt, de natuur zoals die vroeger was, ontmoetingen die u bijbleven. We bouwen een plek waar u dit alles met uw eigen stem kunt vertellen, gedachten en dromen kunt delen en goede woorden voor onderweg kunt achterlaten. Voor uw kinderen, uw kleinkinderen en wie u dierbaar is.',
    primary: 'Ik wil meedoen',
    secondary: 'Wat we bouwen',
    voices: [
      ['Jan, 82', 'Het bos begon meteen achter ons huis. In het voorjaar zetten we de ramen open om naar de nachtegalen te luisteren.'],
      ['Anna, 67', 'Mijn moeder leerde me wilde kruiden herkennen. Ik weet nog altijd hoe elk ervan ruikt.'],
      ['Mark, 58', 'Wat ik mijn kinderen wil zeggen: droom met durf en zorg goed voor elkaar.'],
    ],
    note: 'De verhalen op deze pagina zijn verzonnen voorbeelden.',
  },

  ask: {
    heading: 'Waar te beginnen',
    text: 'Soms is één goede vraag genoeg en vindt het geheugen vandaar zelf de weg.',
    button: 'Een andere vraag',
    questions: [
      'Wat is uw allereerste herinnering?',
      'Hoe herinnert u zich uw ouders?',
      'Hoe was de natuur waar u opgroeide?',
      'Welke ontmoeting heeft uw leven veranderd?',
      'Welke plek zou u uw kleinkinderen willen laten zien?',
      'Waar droomde u van toen u twintig was?',
      'Wat is het verbazingwekkendste dat u ooit hebt gezien?',
      'Wat heeft het leven u geleerd?',
      'Waar droomt u nu van?',
      'Welke woorden zou u meegeven aan wie na ons komt?',
    ],
  },

  demo: {
    heading: 'U vertelt, de assistent schrijft mee',
    text: 'Geen formulieren. De assistent luistert, onderbreekt niet en stelt pas een vraag als u even stil bent. Daarna laat hij zien wat hij heeft begrepen, en u verbetert het.',
    chat: [
      ['you', 'Elke zomer gingen we naar mijn oma, in een dorp aan de rivier. Het water was zo helder dat we de vissen bij de bodem zagen.'],
      ['ai', 'Weet u nog ongeveer welk jaar dat was?'],
      ['you', 'Vijfentachtig of zesentachtig. Oma stond voor dag en dauw op om brood te bakken, en mijn broer en ik werden wakker van die geur.'],
      ['ai', 'Dat heb ik opgeschreven. Wilt u meer over uw oma vertellen?'],
    ],
    you: 'U',
    ai: 'Assistent',
    card: 'Wat u krijgt',
    fields: [
      ['Titel', 'Zomer bij oma', 'voorstel van de assistent'],
      ['Wanneer', '1985 of 1986', 'uit uw woorden, bij benadering'],
      ['Waar', 'Een dorp aan de rivier', 'uit uw woorden'],
      ['Wie', 'Oma, broer', 'uit uw woorden'],
    ],
    original: 'De oorspronkelijke opname wordt apart bewaard. Niets vervangt die.',
  },

  life: {
    heading: 'Elke leeftijd heeft een eigen verhaal',
    text: 'U kunt op elk moment beginnen en over elke tijd in uw leven vertellen.',
    ages: [
      [7, 'Mijn eerste schooldag'],
      [17, 'Waar ik van droom'],
      [25, 'Hoe we elkaar leerden kennen'],
      [35, 'Onze dochter werd geboren'],
      [47, 'Een reis waarvan ik elk detail nog weet'],
      [63, 'Hoe onze stad er vroeger uitzag'],
      [82, 'Wat ik mijn achterkleinkinderen wil zeggen'],
    ],
  },

  plan: {
    heading: 'Wat we bouwen',
    text: 'Een archief van verhalen die toebehoren aan wie ze vertelt. Zodra het draait, beslissen de deelnemers samen hoe het verder moet leven.',
    groups: [
      ['Uw archief', [
        'Uw stem opnemen met één grote knop',
        'Tekst, onderwerpen, namen, plaatsen en data krijgen zonder te typen',
        'Verzamelingen maken: ‘voor de kinderen’, ‘familiegeschiedenis’, ‘alleen voor mij’',
        'Per opname kiezen wie luistert: alleen u, of de dierbaren die u kiest',
        'Het hele archief downloaden in een open formaat',
      ]],
      ['Het geheugen van de familie', [
        'Een verhaal horen alleen de dierbaren voor wie u het opent',
        'Op een verhaal antwoorden met een eigen herinnering in plaats van een like',
        'Verschillende versies van één gebeurtenis staan naast elkaar, en niemand kiest de enige juiste',
        'Latere generaties kunnen horen hoe we leefden, wat we zagen en waarvan we droomden',
      ]],
      ['Later: samen beslissen', [
        'Iedere deelnemer kan een idee voorstellen of op een risico wijzen',
        'Stemmingen zijn open: u ziet wie wat koos, en waarom',
        'Een kleine groep kan niet voor iedereen beslissen, want een stemming heeft een quorum nodig',
        'Als mensen verschillende dingen willen, bouwen we ze allebei',
      ]],
      ['AI aan uw kant', [
        'Die helpt u herinneren, maar verzint nooit iets voor u',
        'Later kunt u uw eigen AI-agent aansluiten, zonder kosten van onze kant',
        'Opnamen worden alleen met uw aparte toestemming gebruikt om AI te trainen',
      ]],
      ['Voor latere generaties', [
        'Meerdere kopieën op verschillende plaatsen, met controles of er niets is veranderd',
        'Overzetten op nieuwe dragers als de oude verouderd raken',
        'Open uitgaven: u ziet waar het geld naartoe ging',
        'U beslist wie uw archief krijgt',
      ]],
    ],
  },

  steps: {
    heading: 'Hoe we daar komen',
    stages: [
      ['Nu', 'We beginnen te bouwen', ['Het manifest, een ontwerp van de grondwet en een plan zijn klaar', 'De eerste proefversie herkent mensen ook zonder e-mail en neemt hun stem op', 'Een assistent luistert, schrijft het verhaal op en stelt een warme vraag', 'Een kleinkind kan oma naar overgrootvader vragen en haar antwoord horen', 'We zoeken mensen die dit idee delen']],
      ['Eerste versie', 'U kunt vertellen', ['Opname en assistent', 'Eigen archief en downloaden', 'Levenslijn en verzamelingen voor dierbaren', '1 GB gratis, ongeveer 33 uur stem', 'Het archief doorgeven aan dierbaren', 'Een pagina ‘Waar het geld naartoe gaat’']],
      ['Daarna', 'We groeien', ['Uw eigen AI-agent', 'Familiearchief: foto’s en brieven van voorouders', 'Toegang voor onderzoekers', 'Een archieffonds en bewaring op lange termijn', 'Voorstellen en stemmingen over het archief']],
    ],
    link: 'Uitgebreid plan op GitHub (in het Engels)',
  },

  faq: {
    heading: 'Veelgestelde vragen',
    items: [
      ['Kan ik al een verhaal opnemen?', 'Nog niet, we zijn nog maar net begonnen met het programma. Stuur ons alstublieft geen opnamen per e-mail: we kunnen ze nog niet goed beschermen.'],
      ['Heb ik e-mail nodig?', 'Nee. U kunt straks met één knop beginnen en terugkomen met een papieren kaart waarop een nummer staat. Iedereen kan helpen: familie, een buur, de bibliotheek.'],
      ['Is er een app voor mijn telefoon?', 'U hoeft die niet te zoeken in de App Store of Google Play. Vestigia opent in de browser, en van daaruit zet u het pictogram op het scherm van uw telefoon: op een iPhone via ‘Deel’ en ‘Zet op beginscherm’, op Android met één knop. Daarna opent het zoals elke andere app en is het altijd actueel.'],
      ['Gaat het geld kosten?', 'Iedereen krijgt 1 GB gratis, ongeveer 33 uur stem. Extra ruimte en extra gemak gaan geld kosten: zo betaalt het bedrijf dat de dienst onderhoudt de servers en het werk. Het archief zelf blijft zonder winstoogmerk, en uw verhalen downloaden is altijd gratis. Op dit moment zamelen we op geen enkele manier geld in.'],
      ['Is dit een sociaal netwerk?', 'Nee. Er komen geen advertenties, ranglijsten of tijdlijn die bepaalt wat u moet bekijken. Verhalen horen alleen de dierbaren voor wie u ze opent. Openbare pagina’s zijn er niet.'],
      ['Mijn leven is heel gewoon. Wie zit daarop te wachten?', 'Uw kinderen, kleinkinderen en achterkleinkinderen. Verhalen over thuis, de natuur, het werk en mensen vormen samen de geschiedenis van uw familie, die in geen enkel schoolboek staat.'],
      ['Wat als het project stopt?', 'U kunt uw hele archief altijd downloaden. De code en het formaat zijn open, zodat anderen het werk kunnen voortzetten. Volgens de grondwet gaan het archief en het bewaarfonds naar een organisatie zonder winstoogmerk en niet naar een particuliere koper. Eeuwige bewaring beloven we niet; dat kan niemand.'],
      ['Wie is hier de baas?', 'Voorlopig zet de oprichter het project op. Herinneringen zijn van wie ze vertelt, niet van het bedrijf dat de dienst onderhoudt. Na de eerste versie beslissen de deelnemers samen over het archief, ook over wie het onderhoudt. Niemand mag alleen de macht hebben, ook de oprichter niet.'],
    ],
  },

  join: {
    heading: 'Wie we graag zien meedoen',
    items: [
      ['Vertellers', 'Wat zou u helpen om te beginnen? Welke vraag wilt u het eerst horen?'],
      ['Ontwikkelaars', 'De code is open en we ontwerpen de architectuur samen.'],
      ['Juristen', 'Gegevensbescherming, digitale nalatenschap, statuten van de organisatie.'],
      ['Archivarissen en historici', 'U weet wat een verhaal helpt om een eeuw te overleven.'],
      ['Vertalers', 'Help het project nieuwe talen te spreken.'],
      ['Aandachtige lezers', 'Lees het manifest en de grondwet en vertel ons wat beter kan.'],
    ],
  },

  contact: {
    heading: 'Schrijf ons',
    text: 'Deel een gedachte, stel een vraag of bied uw hulp aan. Elke taal is goed.',
    subject: 'Vestigia',
    githubText: 'Bespreken op GitHub',
    form: {
      topic: 'Waar gaat het over?',
      topics: { suggestion: 'Een voorstel', application: 'Ik wil meedoen', support: 'Hulp' },
      name: 'Uw naam',
      email: 'E-mail voor het antwoord',
      country: 'Land',
      languages: 'Talen die u spreekt',
      role: 'Hoe wilt u helpen?',
      roles: { storyteller: 'Vertellen', developer: 'Programmeren', lawyer: 'Recht', archivist: 'Archief en geschiedenis', translator: 'Vertalen', reader: 'Lezen en adviseren', tester: 'Uitproberen' },
      time: 'Hoeveel tijd hebt u?',
      choose: 'Kies',
      times: { sometimes: 'Af en toe', hour: 'Ongeveer een uur per week', hours: 'Een paar uur per week', day: 'Een dag per week of meer' },
      link: 'Link naar uw werk, als u wilt',
      messages: { suggestion: 'Uw voorstel', application: 'Een paar woorden over uzelf en uw ervaring', support: 'Wat is er gebeurd, of wat wilt u vragen?' },
      send: 'Versturen',
      sending: 'Bezig met versturen…',
      sent: 'Dank u wel! Uw bericht is naar ons onderweg.',
      failed: 'Het bericht kon niet worden verstuurd. Schrijf ons op het adres hierboven; uw tekst staat er nog.',
      invalid: 'Controleer het e-mailadres en schrijf minstens een paar woorden.',
      noroles: 'Kies minstens één manier om te helpen.',
      privacy: 'Het bericht gaat via de dienst Resend naar de postbus van het project. We gebruiken uw adres alleen om te antwoorden.',
      keep: 'We bewaren aanmeldingen in een tabel om mensen voor een taak te vinden, en verwijderen de uwe zodra u erom vraagt.',
    },
    note: 'Stuur alstublieft geen persoonlijke documenten of gegevens over andere mensen.',
  },

  doc: { back: 'Startpagina', source: 'Bron en geschiedenis van deze tekst op GitHub', feedback: 'Bent u het ergens niet mee eens? Schrijf ons' },
  footer: {
    license: 'De code en de documenten zijn open onder AGPL-3.0. Herinneringen blijven altijd van wie ze heeft verteld.',
    privacy: 'Deze site gebruikt geen cookies en volgt niemand.',
    source: 'Het project op GitHub',
  },
}
