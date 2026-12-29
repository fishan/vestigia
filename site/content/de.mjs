export default {
  code: 'de',
  name: 'Deutsch',
  path: '/de/',
  title: 'Vestigia: ein lebendiges Archiv menschlicher Geschichten',
  description:
    'Erinnerungen, Gedanken, Träume und gute Worte für den Weg, erzählt mit der eigenen Stimme. Vestigia ist ein privates Familienarchiv, in dem Erinnerungen denen gehören, die sie erzählen.',
  skip: 'Zum Inhalt springen',
  nav: { plan: 'Was wir bauen', manifesto: 'Manifest', constitution: 'Verfassung', contact: 'Mitmachen' },
  languageLabel: 'Sprache',
  menu: { title: 'Menü', dark: 'Dunkles Design', light: 'Helles Design' },
  motion: { stop: 'Bewegung anhalten', start: 'Bewegung starten' },

  hero: {
    heading: 'Jedes Leben hinterlässt eine Spur',
    lead: 'Erste Erinnerungen, Geschichten über die Eltern, die Orte der Kindheit, die Natur, wie sie früher war, Begegnungen, die geblieben sind. Wir bauen einen Ort, an dem Sie all das mit Ihrer eigenen Stimme erzählen, Gedanken und Träume teilen und gute Worte für den Weg hinterlassen können. Für Ihre Kinder, Ihre Enkel und alle, die Ihnen lieb sind.',
    primary: 'Ich möchte mitmachen',
    secondary: 'Was wir bauen',
    voices: [
      ['Johann, 82', 'Der Wald begann gleich hinter unserem Haus. Im Frühling öffneten wir die Fenster, um die Nachtigallen zu hören.'],
      ['Anna, 67', 'Meine Mutter hat mir beigebracht, Wildkräuter zu erkennen. Ich weiß bis heute, wie jedes einzelne duftet.'],
      ['Markus, 58', 'Was ich meinen Kindern sagen möchte: Träumt mutig und passt aufeinander auf.'],
    ],
    note: 'Die Geschichten auf dieser Seite sind erfundene Beispiele.',
  },

  ask: {
    heading: 'Womit anfangen',
    text: 'Manchmal genügt eine gute Frage, und die Erinnerung findet von dort aus ihren Weg.',
    button: 'Eine andere Frage',
    questions: [
      'Was ist Ihre allererste Erinnerung?',
      'Wie haben Sie Ihre Eltern in Erinnerung?',
      'Wie war die Natur dort, wo Sie aufgewachsen sind?',
      'Welche Begegnung hat Ihr Leben verändert?',
      'Welchen Ort würden Sie Ihren Enkeln gern zeigen?',
      'Wovon haben Sie mit zwanzig geträumt?',
      'Was ist das Erstaunlichste, das Sie je gesehen haben?',
      'Was hat Sie das Leben gelehrt?',
      'Wovon träumen Sie heute?',
      'Welche Worte möchten Sie denen mitgeben, die nach uns kommen?',
    ],
  },

  demo: {
    heading: 'Sie erzählen, der Assistent schreibt mit',
    text: 'Keine Formulare. Der Assistent hört zu, unterbricht nicht und fragt nur, wenn Sie eine Pause machen. Danach zeigt er, was er verstanden hat, und Sie korrigieren es.',
    chat: [
      ['you', 'Jeden Sommer fuhren wir zu meiner Großmutter in ein Dorf am Fluss. Das Wasser war so klar, dass wir die Fische am Grund sehen konnten.'],
      ['ai', 'Wissen Sie noch, welches Jahr das ungefähr war?'],
      ['you', 'Fünfundachtzig oder sechsundachtzig. Großmutter stand vor Sonnenaufgang auf, um Brot zu backen, und mein Bruder und ich wurden von dem Duft wach.'],
      ['ai', 'Das habe ich notiert. Möchten Sie mehr von Ihrer Großmutter erzählen?'],
    ],
    you: 'Sie',
    ai: 'Assistent',
    card: 'Was dabei entsteht',
    fields: [
      ['Titel', 'Sommer bei Großmutter', 'Vorschlag des Assistenten'],
      ['Wann', '1985 oder 1986', 'aus Ihren Worten, ungefähr'],
      ['Wo', 'Ein Dorf am Fluss', 'aus Ihren Worten'],
      ['Wer', 'Großmutter, Bruder', 'aus Ihren Worten'],
    ],
    original: 'Die Originalaufnahme wird getrennt aufbewahrt. Nichts ersetzt sie.',
  },

  life: {
    heading: 'Jedes Alter hat seine Geschichte',
    text: 'Sie können jederzeit anfangen und von jeder Zeit Ihres Lebens erzählen.',
    ages: [
      [7, 'Mein erster Schultag'],
      [17, 'Wovon ich träume'],
      [25, 'Wie wir uns kennengelernt haben'],
      [35, 'Unsere Tochter ist geboren'],
      [47, 'Eine Reise, an die ich mich genau erinnere'],
      [63, 'Wie unsere Stadt früher war'],
      [82, 'Was ich meinen Urenkeln sagen möchte'],
    ],
  },

  plan: {
    heading: 'Was wir bauen',
    text: 'Ein Archiv der Geschichten, die denen gehören, die sie erzählen. Sobald es läuft, entscheiden die Teilnehmenden gemeinsam, wie es weiterleben soll.',
    groups: [
      ['Ihr Archiv', [
        'Die Stimme mit einer großen Taste aufnehmen',
        'Text, Themen, Namen, Orte und Daten erhalten, ohne zu tippen',
        'Sammlungen anlegen: „für die Kinder“, „Familiengeschichte“, „nur für mich“',
        'Für jede Aufnahme festlegen, wer sie hört: nur Sie oder ausgewählte vertraute Menschen',
        'Das ganze Archiv in einem offenen Format herunterladen',
      ]],
      ['Gedächtnis der Familie', [
        'Eine Geschichte hören nur die vertrauten Menschen, für die Sie sie öffnen',
        'Auf eine Geschichte mit einer eigenen Erinnerung antworten statt mit einem Like',
        'Verschiedene Sichtweisen auf ein Ereignis stehen nebeneinander, und niemand bestimmt die einzig richtige',
        'Künftige Generationen können hören, wie wir gelebt, was wir gesehen und wovon wir geträumt haben',
      ]],
      ['Später: gemeinsam entscheiden', [
        'Alle Teilnehmenden können Ideen einbringen oder auf Risiken hinweisen',
        'Abstimmungen sind offen: Man sieht, wer was gewählt hat und warum',
        'Eine kleine Gruppe kann nicht für alle entscheiden, denn Abstimmungen brauchen eine Mindestbeteiligung',
        'Wenn Menschen Verschiedenes möchten, bauen wir beides',
      ]],
      ['KI auf Ihrer Seite', [
        'Sie hilft beim Erinnern, erfindet aber nichts für Sie',
        'Später können Sie Ihren eigenen KI-Agenten anschließen, ohne dass wir dafür Geld verlangen',
        'Aufnahmen dienen dem Training von KI nur mit Ihrer gesonderten Zustimmung',
      ]],
      ['Für künftige Generationen', [
        'Mehrere Kopien an verschiedenen Orten und regelmäßige Prüfung, dass nichts verändert wurde',
        'Umzug auf neue Datenträger, wenn die alten überholt sind',
        'Offene Ausgaben: Man sieht, wohin das Geld geflossen ist',
        'Sie entscheiden, wer Ihr Archiv bekommt',
      ]],
    ],
  },

  steps: {
    heading: 'Wie wir dorthin kommen',
    stages: [
      ['Jetzt', 'Wir fangen an zu bauen', ['Manifest, Verfassungsentwurf und Plan sind fertig', 'Die erste Testversion erkennt Menschen auch ohne E-Mail wieder und nimmt ihre Stimme auf', 'Ein Assistent hört zu, schreibt die Geschichte auf und stellt eine freundliche Frage', 'Ein Enkel kann Großmutter nach dem Urgroßvater fragen und ihre Antwort hören', 'Wir suchen Menschen, die diese Idee teilen']],
      ['Erste Version', 'Man kann erzählen', ['Aufnahme und Assistent', 'Eigenes Archiv und Download', 'Lebenslinie und Sammlungen für vertraute Menschen', '1 GB kostenlos, das sind etwa 33 Stunden Stimme', 'Das Archiv an Angehörige weitergeben', 'Eine Seite „Wohin das Geld fließt“']],
      ['Danach', 'Wir wachsen', ['Eigener KI-Agent', 'Familienarchiv: Fotos und Briefe der Vorfahren', 'Zugang für die Forschung', 'Archivfonds und langfristige Aufbewahrung', 'Vorschläge und Abstimmungen über das Archiv']],
    ],
    link: 'Ausführlicher Plan auf GitHub (Englisch)',
  },

  faq: {
    heading: 'Häufige Fragen',
    items: [
      ['Kann ich schon eine Geschichte aufnehmen?', 'Noch nicht, wir haben gerade erst mit dem Programm begonnen. Bitte schicken Sie uns keine Aufnahmen per E-Mail: Wir können sie noch nicht richtig schützen.'],
      ['Brauche ich eine E-Mail-Adresse?', 'Nein. Sie werden mit einem Knopfdruck beginnen und mit einer Papierkarte zurückkehren können, auf der eine Nummer steht. Helfen kann jeder: Familie, Nachbarn, die Bibliothek.'],
      ['Gibt es eine App für mein Telefon?', 'Sie müssen sie nicht im App Store oder bei Google Play suchen. Vestigia öffnet sich im Browser, und von dort legen Sie das Symbol auf den Bildschirm Ihres Telefons: auf dem iPhone über „Teilen“ und „Zum Home-Bildschirm“, auf Android mit einer Taste. Danach öffnet sie sich wie jede andere App und ist immer aktuell.'],
      ['Wird es etwas kosten?', 'Alle bekommen 1 GB kostenlos, das sind etwa 33 Stunden Stimme. Mehr Platz und zusätzliche Annehmlichkeiten werden etwas kosten: So bezahlt das Unternehmen, das den Dienst betreibt, die Server und die Arbeit. Das Archiv selbst bleibt gemeinnützig, und das Herunterladen Ihrer Geschichten ist immer kostenlos. Zurzeit sammeln wir keinerlei Geld.'],
      ['Ist das ein soziales Netzwerk?', 'Nein. Es gibt keine Werbung, keine Ranglisten und keinen Feed, der entscheidet, was Sie sehen sollen. Geschichten hören nur die vertrauten Menschen, für die Sie sie öffnen. Öffentliche Seiten gibt es hier nicht.'],
      ['Mein Leben ist ganz gewöhnlich. Wen interessiert das?', 'Ihre Kinder, Enkel und Urenkel. Aus Erzählungen über Zuhause, Natur, Arbeit und Menschen entsteht die Geschichte Ihrer Familie, die in keinem Schulbuch steht.'],
      ['Was passiert, wenn das Projekt endet?', 'Ihr ganzes Archiv können Sie jederzeit herunterladen. Code und Format sind offen, sodass andere die Arbeit fortführen können. Laut Verfassung gehen das Archiv und sein Erhaltungsfonds an eine gemeinnützige Organisation und nicht an einen privaten Käufer. Ewige Aufbewahrung versprechen wir nicht, das kann niemand.'],
      ['Wer bestimmt hier?', 'Im Moment bringt der Gründer das Projekt auf den Weg. Erinnerungen gehören denen, die sie erzählen, und nicht dem Unternehmen, das den Dienst betreibt. Nach der ersten Version entscheiden die Teilnehmenden gemeinsam über das Archiv, auch darüber, wer es betreibt. Niemand soll allein bestimmen, auch der Gründer nicht.'],
    ],
  },

  join: {
    heading: 'Wen wir uns wünschen',
    items: [
      ['Erzählende', 'Was würde Ihnen den Anfang erleichtern? Welche Frage möchten Sie als erste hören?'],
      ['Entwickler', 'Der Code ist offen, die Architektur gestalten wir gemeinsam.'],
      ['Juristen', 'Datenschutz, digitales Erbe, Satzung der Organisation.'],
      ['Archivare und Historiker', 'Sie wissen, was einer Geschichte hilft, ein Jahrhundert zu überdauern.'],
      ['Übersetzer', 'Helfen Sie dem Projekt, neue Sprachen zu sprechen.'],
      ['Aufmerksame Leser', 'Lesen Sie Manifest und Verfassung und sagen Sie uns, was besser werden kann.'],
    ],
  },

  contact: {
    heading: 'Schreiben Sie uns',
    text: 'Teilen Sie einen Gedanken, stellen Sie eine Frage oder bieten Sie Hilfe an. Jede Sprache ist willkommen.',
    subject: 'Vestigia',
    githubText: 'Auf GitHub diskutieren',
    form: {
      topic: 'Worum geht es?',
      topics: { suggestion: 'Vorschlag', application: 'Ich möchte mitmachen', support: 'Hilfe' },
      name: 'Ihr Name',
      email: 'E-Mail für die Antwort',
      country: 'Land',
      languages: 'Sprachen, die Sie sprechen',
      role: 'Wie möchten Sie helfen?',
      roles: { storyteller: 'Geschichten erzählen', developer: 'Programmieren', lawyer: 'Recht', archivist: 'Archiv und Geschichte', translator: 'Übersetzen', reader: 'Lesen und beraten', tester: 'Ausprobieren' },
      time: 'Wie viel Zeit haben Sie?',
      choose: 'Bitte wählen',
      times: { sometimes: 'Ab und zu', hour: 'Etwa eine Stunde pro Woche', hours: 'Einige Stunden pro Woche', day: 'Einen Tag pro Woche oder mehr' },
      link: 'Link zu Ihren Arbeiten, wenn Sie möchten',
      messages: { suggestion: 'Ihr Vorschlag', application: 'Ein paar Worte über Sie und Ihre Erfahrung', support: 'Was ist passiert, oder was möchten Sie fragen?' },
      send: 'Senden',
      sending: 'Wird gesendet …',
      sent: 'Vielen Dank! Ihre Nachricht ist unterwegs zu uns.',
      failed: 'Die Nachricht konnte nicht gesendet werden. Bitte schreiben Sie an die Adresse oben; Ihr Text ist noch hier.',
      invalid: 'Bitte prüfen Sie die E-Mail-Adresse und schreiben Sie wenigstens ein paar Worte.',
      noroles: 'Bitte wählen Sie, wie Sie helfen möchten.',
      privacy: 'Die Nachricht geht über den Dienst Resend an das Postfach des Projekts. Ihre Adresse verwenden wir nur für die Antwort.',
      keep: 'Anmeldungen bewahren wir in einer Tabelle auf, um Menschen für eine Aufgabe zu finden, und löschen Ihre, sobald Sie darum bitten.',
    },
    note: 'Bitte schicken Sie keine persönlichen Dokumente und keine Angaben über andere Menschen.',
  },

  doc: { back: 'Startseite', source: 'Quelltext und Geschichte dieses Textes auf GitHub', feedback: 'Sie sind mit etwas nicht einverstanden? Schreiben Sie uns' },
  footer: {
    license: 'Code und Dokumente sind offen unter AGPL-3.0. Erinnerungen gehören immer denen, die sie erzählt haben.',
    privacy: 'Diese Seite setzt keine Cookies und verfolgt niemanden.',
    source: 'Projekt auf GitHub',
  },
}
