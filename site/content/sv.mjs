export default {
  code: 'sv',
  name: 'Svenska',
  path: '/sv/',
  title: 'Vestigia: ett levande arkiv av människors berättelser',
  description:
    'Minnen, tankar, drömmar och ord på vägen, berättade med den egna rösten. Vestigia är ett privat familjearkiv där minnena tillhör dem som berättar dem.',
  skip: 'Till innehållet',
  nav: { plan: 'Vad vi bygger', manifesto: 'Manifest', constitution: 'Grundlag', contact: 'Var med' },
  languageLabel: 'Språk',
  menu: { title: 'Meny', dark: 'Mörkt tema', light: 'Ljust tema' },
  motion: { stop: 'Stoppa rörelsen', start: 'Starta rörelsen' },

  hero: {
    heading: 'Varje liv lämnar ett spår',
    lead: 'De första minnena, berättelser om föräldrarna, platserna du kommer ifrån, naturen som den var förr, möten du aldrig glömmer. Vi bygger en plats där du kan berätta om allt detta med din egen röst, dela tankar och drömmar och lämna några ord på vägen. Till barnen, till barnbarnen och till dem du håller av.',
    primary: 'Jag vill vara med',
    secondary: 'Vad vi bygger',
    voices: [
      ['Johan, 82', 'Skogen började precis bakom huset. På våren öppnade vi fönstren för att lyssna på näktergalarna.'],
      ['Anna, 67', 'Mamma lärde mig känna igen vilda örter. Jag minns fortfarande doften av var och en.'],
      ['Marcus, 58', 'Det jag vill säga till mina barn: dröm modigt och ta hand om varandra.'],
    ],
    note: 'Berättelserna på den här sidan är påhittade exempel.',
  },

  ask: {
    heading: 'Var man kan börja',
    text: 'Ibland räcker det med en bra fråga, sedan hittar minnet vägen själv.',
    button: 'En annan fråga',
    questions: [
      'Vilket är ditt allra första minne?',
      'Hur minns du dina föräldrar?',
      'Hur var naturen där du växte upp?',
      'Vilket möte förändrade ditt liv?',
      'Vilken plats skulle du vilja visa dina barnbarn?',
      'Vad drömde du om när du var tjugo?',
      'Vad är det mest häpnadsväckande du har sett?',
      'Vad har livet lärt dig?',
      'Vad drömmer du om nu?',
      'Vilka ord skulle du vilja lämna till dem som kommer efter oss?',
    ],
  },

  demo: {
    heading: 'Du berättar, assistenten skriver',
    text: 'Inga formulär. Assistenten lyssnar, avbryter inte och ställer en fråga först när du gör en paus. Sedan visar den vad den har förstått, och du rättar.',
    chat: [
      ['you', 'Varje sommar åkte vi till mormor i en by vid ån. Vattnet var så klart att vi kunde se fiskarna vid botten.'],
      ['ai', 'Minns du ungefär vilket år det var?'],
      ['you', 'Åttiofem eller åttiosex. Mormor steg upp före gryningen för att baka bröd, och min bror och jag vaknade av den doften.'],
      ['ai', 'Det har jag skrivit ner. Vill du berätta mer om din mormor?'],
    ],
    you: 'Du',
    ai: 'Assistenten',
    card: 'Det här får du',
    fields: [
      ['Titel', 'Sommar hos mormor', 'assistentens förslag'],
      ['När', '1985 eller 1986', 'ur dina ord, ungefär'],
      ['Var', 'En by vid ån', 'ur dina ord'],
      ['Vem', 'Mormor, bror', 'ur dina ord'],
    ],
    original: 'Originalinspelningen sparas för sig. Ingenting ersätter den.',
  },

  life: {
    heading: 'Varje ålder har sin berättelse',
    text: 'Du kan börja när som helst och berätta om vilken tid som helst i livet.',
    ages: [
      [7, 'Min första skoldag'],
      [17, 'Vad jag drömmer om'],
      [25, 'Hur vi träffades'],
      [35, 'Vår dotter föddes'],
      [47, 'En resa jag minns i varje detalj'],
      [63, 'Hur vår stad såg ut förr'],
      [82, 'Vad jag vill säga till mina barnbarnsbarn'],
    ],
  },

  plan: {
    heading: 'Vad vi bygger',
    text: 'Ett arkiv av berättelser som tillhör dem som berättar dem. När det är i gång bestämmer deltagarna tillsammans hur det ska leva.',
    groups: [
      ['Ditt arkiv', [
        'Spela in rösten med en enda stor knapp',
        'Få text, ämnen, namn, platser och datum utan att skriva',
        'Göra samlingar: ”till barnen”, ”släktens historia”, ”bara för mig”',
        'Välja vem som får höra varje inspelning: bara du eller de närstående du väljer',
        'Ladda ner hela arkivet i ett öppet format',
      ]],
      ['Familjens minne', [
        'En berättelse hörs bara av de närstående som du öppnar den för',
        'Svara på en berättelse med ett eget minne i stället för en tumme upp',
        'Olika versioner av samma händelse står sida vid sida, och ingen utser den enda rätta',
        'Kommande generationer kan få höra hur vi levde, vad vi såg och vad vi drömde om',
      ]],
      ['Senare: bestämma tillsammans', [
        'Alla som deltar kan föreslå en idé eller peka på en risk',
        'Omröstningarna är öppna: man ser vem som valt vad, och varför',
        'En liten grupp kan inte bestämma för alla, eftersom omröstningar kräver att tillräckligt många deltar',
        'När människor vill ha olika saker bygger vi båda',
      ]],
      ['AI på din sida', [
        'Den hjälper dig att minnas men hittar aldrig på åt dig',
        'Senare kan du ansluta din egen AI-agent utan att vi tar betalt',
        'Inspelningar används för att träna AI bara om du ger ett särskilt tillstånd',
      ]],
      ['För kommande generationer', [
        'Flera kopior på olika platser och kontroller av att inget har ändrats',
        'Flytt till nya lagringsmedier när de gamla blir föråldrade',
        'Öppna utgifter: man ser vart pengarna gick',
        'Du bestämmer vem som får ditt arkiv',
      ]],
    ],
  },

  steps: {
    heading: 'Så når vi dit',
    stages: [
      ['Nu', 'Vi börjar bygga', ['Manifestet, ett utkast till grundlag och en plan är klara', 'Den första testversionen känner igen människor även utan e-post och spelar in deras röst', 'En assistent lyssnar, skriver ner berättelsen och ställer en varm fråga', 'Ett barnbarn kan fråga mormor om gammelmorfar och höra hennes svar', 'Vi söker människor som delar idén']],
      ['Första versionen', 'Man kan berätta', ['Inspelning och assistent', 'Eget arkiv och nedladdning', 'Livslinjen och samlingar för närstående', '1 GB gratis, ungefär 33 timmar röst', 'Att lämna arkivet vidare till de närmaste', 'En sida om vart pengarna går']],
      ['Därefter', 'Vi växer', ['Din egen AI-agent', 'Släktarkiv: förfädernas foton och brev', 'Tillgång för forskare', 'En arkivfond och långsiktigt bevarande', 'Förslag och omröstningar om arkivet']],
    ],
    link: 'Den utförliga planen på GitHub (på engelska)',
  },

  faq: {
    heading: 'Vanliga frågor',
    items: [
      ['Kan jag spela in en berättelse redan nu?', 'Inte än, vi har precis börjat skriva programmet. Skicka gärna inga inspelningar med e-post: vi kan inte skydda dem ordentligt ännu.'],
      ['Behöver jag e-post?', 'Nej. Du kommer att kunna börja med en enda knapp och komma tillbaka med ett papperskort som har ett nummer. Vem som helst kan hjälpa till: familjen, en granne, biblioteket.'],
      ['Finns det en app för telefonen?', 'Du behöver inte leta efter den i App Store eller på Google Play. Vestigia öppnas i webbläsaren, och därifrån kan du lägga ikonen på telefonens skärm: på iPhone med ”Dela” och ”Lägg till på hemskärmen”, på Android med en enda knapp. Sedan öppnas den som vilken app som helst och är alltid uppdaterad.'],
      ['Kommer det att kosta något?', 'Alla får 1 GB gratis, ungefär 33 timmar röst. Mer utrymme och extra bekvämligheter kommer att kosta: så betalar företaget som driver tjänsten för servrar och arbete. Själva arkivet förblir ideellt, och det är alltid gratis att ladda ner sina berättelser. Just nu samlar vi inte in pengar i någon form.'],
      ['Är det ett socialt nätverk?', 'Nej. Det blir ingen reklam, inga topplistor och inget flöde som bestämmer vad du ska se. Berättelserna hörs bara av de närstående som du öppnar dem för. Här finns inga offentliga sidor.'],
      ['Mitt liv är vanligt. Vem bryr sig?', 'Dina barn, barnbarn och barnbarnsbarn. Berättelser om hemmet, naturen, arbetet och människorna blir din familjs historia, som inte står i någon lärobok.'],
      ['Vad händer om projektet läggs ner?', 'Du kan ladda ner hela ditt arkiv när som helst. Koden och formatet är öppna, så att andra kan föra arbetet vidare. Enligt grundlagen går arkivet och dess bevarandefond till en ideell organisation och inte till en privat köpare. Vi lovar inte att bevara för evigt, det kan ingen.'],
      ['Vem bestämmer?', 'Just nu sätter grundaren i gång projektet. Minnena tillhör dem som berättar dem, inte företaget som driver tjänsten. Efter den första versionen bestämmer deltagarna tillsammans om arkivet, också om vem som driver det. Ingen ska bestämma ensam, inte heller grundaren.'],
    ],
  },

  join: {
    heading: 'Vilka vi gärna vill ha med',
    items: [
      ['Berättare', 'Vad skulle hjälpa dig att börja? Vilken fråga vill du höra först?'],
      ['Utvecklare', 'Koden är öppen och vi formar arkitekturen tillsammans.'],
      ['Jurister', 'Dataskydd, digitalt arv, organisationens stadgar.'],
      ['Arkivarier och historiker', 'Ni vet vad som hjälper en berättelse att överleva ett sekel.'],
      ['Översättare', 'Hjälp projektet att tala nya språk.'],
      ['Uppmärksamma läsare', 'Läs manifestet och grundlagen och säg vad som kan bli bättre.'],
    ],
  },

  contact: {
    heading: 'Skriv till oss',
    text: 'Dela en tanke, ställ en fråga eller erbjud din hjälp. Alla språk går bra.',
    subject: 'Vestigia',
    githubText: 'Diskutera på GitHub',
    form: {
      topic: 'Vad gäller det?',
      topics: { suggestion: 'Förslag', application: 'Jag vill vara med', support: 'Hjälp' },
      name: 'Ditt namn',
      email: 'E-post för svar',
      country: 'Land',
      languages: 'Språk du talar',
      role: 'Hur vill du hjälpa till?',
      roles: { storyteller: 'Berätta', developer: 'Programmera', lawyer: 'Juridik', archivist: 'Arkiv och historia', translator: 'Översätta', reader: 'Läsa och ge råd', tester: 'Prova' },
      time: 'Hur mycket tid har du?',
      choose: 'Välj',
      times: { sometimes: 'Då och då', hour: 'Ungefär en timme i veckan', hours: 'Några timmar i veckan', day: 'En dag i veckan eller mer' },
      link: 'Länk till något du gjort, om du vill',
      messages: { suggestion: 'Ditt förslag', application: 'Några ord om dig och din erfarenhet', support: 'Vad har hänt, eller vad vill du fråga?' },
      send: 'Skicka',
      sending: 'Skickar…',
      sent: 'Tack! Ditt meddelande är på väg till oss.',
      failed: 'Meddelandet kunde inte skickas. Skriv till adressen ovan; din text finns kvar här.',
      invalid: 'Kontrollera e-postadressen och skriv åtminstone några ord.',
      noroles: 'Välj minst ett sätt att hjälpa till.',
      privacy: 'Meddelandet går till projektets brevlåda genom tjänsten Resend. Vi använder din adress bara för att svara.',
      keep: 'Vi sparar anmälningar i en tabell för att hitta människor till en uppgift, och raderar din så snart du ber om det.',
    },
    note: 'Skicka gärna inga personliga handlingar eller uppgifter om andra människor.',
  },

  doc: { back: 'Startsidan', source: 'Källtext och historik på GitHub', feedback: 'Håller du inte med om något? Skriv till oss' },
  footer: {
    license: 'Koden och dokumenten är öppna under AGPL-3.0. Minnena tillhör alltid dem som har berättat dem.',
    privacy: 'Den här webbplatsen använder varken kakor eller spårning.',
    source: 'Projektet på GitHub',
  },
}
