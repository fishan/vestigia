export default {
  code: 'it',
  name: 'Italiano',
  path: '/it/',
  title: 'Vestigia: un archivio vivo di storie umane',
  description:
    'Ricordi, pensieri, sogni e parole da lasciare, raccontati con la propria voce. Vestigia è un archivio di famiglia privato in cui i ricordi appartengono a chi li racconta.',
  skip: 'Vai al contenuto',
  nav: { plan: 'Che cosa costruiamo', manifesto: 'Manifesto', constitution: 'Costituzione', contact: 'Partecipa' },
  languageLabel: 'Lingua',
  menu: { title: 'Menu', dark: 'Tema scuro', light: 'Tema chiaro' },
  motion: { stop: 'Ferma il movimento', start: 'Avvia il movimento' },

  hero: {
    heading: 'Ogni vita lascia una traccia',
    lead: 'I primi ricordi, le storie dei genitori, i luoghi da cui veniamo, la natura com’era una volta, gli incontri che restano. Stiamo costruendo un luogo dove raccontare tutto questo con la propria voce, condividere pensieri e sogni e lasciare parole per chi verrà. Per i figli, per i nipoti e per le persone care.',
    primary: 'Voglio partecipare',
    secondary: 'Che cosa costruiamo',
    voices: [
      ['Giovanni, 82', 'Il bosco cominciava subito dietro casa. In primavera aprivamo le finestre per ascoltare gli usignoli.'],
      ['Anna, 67', 'Mia madre mi ha insegnato a riconoscere le erbe selvatiche. Ricordo ancora il profumo di ognuna.'],
      ['Marco, 58', 'Quello che voglio dire ai miei figli: sognate con coraggio e abbiate cura gli uni degli altri.'],
    ],
    note: 'Le storie di questa pagina sono esempi inventati.',
  },

  ask: {
    heading: 'Da dove cominciare',
    text: 'A volte basta una buona domanda, e da lì la memoria trova la strada.',
    button: 'Un’altra domanda',
    questions: [
      'Qual è il suo primissimo ricordo?',
      'Come ricorda i suoi genitori?',
      'Com’era la natura dove è cresciuto o cresciuta?',
      'Quale incontro ha cambiato la sua vita?',
      'Quale luogo vorrebbe mostrare ai suoi nipoti?',
      'Che cosa sognava a vent’anni?',
      'Qual è la cosa più sorprendente che abbia mai visto?',
      'Che cosa le ha insegnato la vita?',
      'Che cosa sogna adesso?',
      'Quali parole lascerebbe a chi verrà dopo di noi?',
    ],
  },

  demo: {
    heading: 'Lei racconta, l’assistente scrive',
    text: 'Niente moduli. L’assistente ascolta, non interrompe e fa una domanda solo quando c’è una pausa. Poi mostra che cosa ha capito, e lei corregge.',
    chat: [
      ['you', 'Ogni estate andavamo da mia nonna, in un paese sul fiume. L’acqua era così limpida che si vedevano i pesci sul fondo.'],
      ['ai', 'Ricorda più o meno che anno era?'],
      ['you', 'L’ottantacinque o l’ottantasei. La nonna si alzava prima dell’alba per fare il pane, e mio fratello e io ci svegliavamo con quel profumo.'],
      ['ai', 'L’ho annotato. Le va di raccontarmi ancora qualcosa di sua nonna?'],
    ],
    you: 'Lei',
    ai: 'Assistente',
    card: 'Che cosa si ottiene',
    fields: [
      ['Titolo', 'L’estate dalla nonna', 'proposto dall’assistente'],
      ['Quando', '1985 o 1986', 'dalle sue parole, approssimativo'],
      ['Dove', 'Un paese sul fiume', 'dalle sue parole'],
      ['Chi', 'La nonna, il fratello', 'dalle sue parole'],
    ],
    original: 'La registrazione originale è conservata a parte. Nulla la sostituisce.',
  },

  life: {
    heading: 'Ogni età ha la sua storia',
    text: 'Si può cominciare in qualsiasi momento e parlare di qualsiasi periodo della vita.',
    ages: [
      [7, 'Il mio primo giorno di scuola'],
      [17, 'Che cosa sogno'],
      [25, 'Come ci siamo conosciuti'],
      [35, 'È nata nostra figlia'],
      [47, 'Un viaggio che ricordo in ogni dettaglio'],
      [63, 'Com’era una volta la nostra città'],
      [82, 'Quello che voglio dire ai miei pronipoti'],
    ],
  },

  plan: {
    heading: 'Che cosa costruiamo',
    text: 'Un archivio di storie che appartengono a chi le racconta. Quando sarà in funzione, i partecipanti decideranno insieme come deve vivere.',
    groups: [
      ['Il suo archivio', [
        'Registrare la voce con un solo grande pulsante',
        'Ottenere testo, temi, nomi, luoghi e date senza scrivere',
        'Creare raccolte: «per i figli», «storia di famiglia», «solo per me»',
        'Decidere chi ascolta ogni registrazione: solo lei o le persone care che sceglie',
        'Scaricare l’intero archivio in un formato aperto',
      ]],
      ['La memoria della famiglia', [
        'Una storia la ascoltano solo le persone care a cui lei la apre',
        'Rispondere a una storia con un proprio ricordo invece che con un «mi piace»',
        'Versioni diverse dello stesso evento stanno una accanto all’altra, e nessuno sceglie l’unica giusta',
        'Le generazioni future potranno sentire come vivevamo, che cosa vedevamo e che cosa sognavamo',
      ]],
      ['Più avanti: decidere insieme', [
        'Chiunque partecipi può proporre un’idea o segnalare un rischio',
        'Le votazioni sono aperte: si vede chi ha scelto che cosa e perché',
        'Un piccolo gruppo non può decidere per tutti, perché le votazioni richiedono un quorum',
        'Quando le persone preferiscono cose diverse, le costruiamo entrambe',
      ]],
      ['Un’IA dalla sua parte', [
        'Aiuta a ricordare, ma non inventa mai al posto suo',
        'Più avanti si potrà collegare il proprio agente IA, senza costi da parte nostra',
        'Le registrazioni servono ad addestrare un’IA solo con un suo consenso separato',
      ]],
      ['Per le generazioni future', [
        'Più copie in luoghi diversi e controlli che nulla sia cambiato',
        'Il passaggio a nuovi supporti quando i vecchi sono superati',
        'Spese trasparenti: si vede dove è andato il denaro',
        'È lei a decidere chi riceverà il suo archivio',
      ]],
    ],
  },

  steps: {
    heading: 'Come ci arriveremo',
    stages: [
      ['Adesso', 'Cominciamo a costruire', ['Il manifesto, una bozza di costituzione e un piano sono pronti', 'La prima versione di prova riconosce le persone anche senza e-mail e registra la loro voce', 'Un assistente ascolta, mette per iscritto la storia e fa una domanda gentile', 'Un nipote può chiedere alla nonna del bisnonno e ascoltare la sua risposta', 'Cerchiamo persone che condividano l’idea']],
      ['Prima versione', 'Si può raccontare', ['La registrazione e l’assistente', 'L’archivio personale e il download', 'La linea della vita e le raccolte per le persone care', '1 GB gratuito, circa 33 ore di voce', 'Il passaggio dell’archivio ai propri cari', 'Una pagina «Dove va il denaro»']],
      ['Poi', 'Cresciamo', ['Il proprio agente IA', 'L’archivio di famiglia: foto e lettere degli antenati', 'L’accesso per i ricercatori', 'Un fondo per l’archivio e la conservazione a lungo termine', 'Le proposte e le votazioni sull’archivio']],
    ],
    link: 'Il piano dettagliato su GitHub (in inglese)',
  },

  faq: {
    heading: 'Domande frequenti',
    items: [
      ['Si può già registrare una storia?', 'Non ancora: abbiamo appena cominciato a scrivere il programma. Per favore non ci mandi registrazioni per e-mail, non sappiamo ancora proteggerle a dovere.'],
      ['Serve un indirizzo e-mail?', 'No. Si potrà cominciare con un solo pulsante e tornare con una tessera di carta che porta un numero. Chiunque può aiutare: la famiglia, un vicino, la biblioteca.'],
      ['C’è un’applicazione per il telefono?', 'Non serve cercarla nell’App Store o su Google Play. Vestigia si apre nel browser, e da lì può mettere la sua icona sullo schermo del telefono: su iPhone con «Condividi» e «Aggiungi alla schermata Home», su Android con un solo pulsante. Poi si apre come qualsiasi applicazione ed è sempre aggiornata.'],
      ['Sarà a pagamento?', 'Ognuno avrà 1 GB gratuito, circa 33 ore di voce. Lo spazio in più e altre comodità saranno a pagamento: così l’azienda che gestisce il servizio paga i server e il lavoro. L’archivio resta senza scopo di lucro, e scaricare le proprie storie è sempre gratuito. Al momento non raccogliamo denaro in nessuna forma.'],
      ['È un social network?', 'No. Non ci saranno pubblicità, classifiche né un flusso che decide che cosa guardare. Le storie le ascoltano solo le persone care a cui lei le apre. Qui non ci sono pagine pubbliche.'],
      ['La mia vita è normale. A chi può interessare?', 'Ai suoi figli, nipoti e pronipoti. I racconti sulla casa, la natura, il lavoro e le persone formano la storia della sua famiglia, che non si trova in nessun libro di scuola.'],
      ['E se il progetto chiude?', 'Potrà scaricare tutto il suo archivio in qualsiasi momento. Il codice e il formato sono aperti, quindi altri possono continuare il lavoro. Secondo la costituzione, l’archivio e il suo fondo di conservazione passano a un’organizzazione senza scopo di lucro e non a un acquirente privato. Non promettiamo una conservazione eterna: nessuno può farlo.'],
      ['Chi comanda qui?', 'Per ora il fondatore sta avviando il progetto. I ricordi appartengono a chi li racconta, non all’azienda che gestisce il servizio. Dopo la prima versione i partecipanti decideranno insieme sull’archivio, anche su chi lo gestisce. Nessuno deve avere il controllo da solo, nemmeno il fondatore.'],
    ],
  },

  join: {
    heading: 'Chi vorremmo con noi',
    items: [
      ['Chi racconta', 'Che cosa aiuterebbe a cominciare? Quale domanda vorrebbe sentire per prima?'],
      ['Sviluppatori', 'Il codice è aperto e progettiamo l’architettura insieme.'],
      ['Giuristi', 'Protezione dei dati, eredità digitale, statuto dell’organizzazione.'],
      ['Archivisti e storici', 'Sapete che cosa aiuta un racconto a superare un secolo.'],
      ['Traduttori', 'Aiutate il progetto a parlare nuove lingue.'],
      ['Lettori attenti', 'Leggete il manifesto e la costituzione e diteci che cosa si può migliorare.'],
    ],
  },

  contact: {
    heading: 'Scriveteci',
    text: 'Condividete un pensiero, fate una domanda o offrite il vostro aiuto. Va bene qualsiasi lingua.',
    subject: 'Vestigia',
    githubText: 'Parliamone su GitHub',
    form: {
      topic: 'Di che cosa si tratta?',
      topics: { suggestion: 'Un suggerimento', application: 'Voglio partecipare', support: 'Assistenza' },
      name: 'Il suo nome',
      email: 'E-mail per la risposta',
      country: 'Paese',
      languages: 'Lingue che parla',
      role: 'Come vorrebbe aiutare?',
      roles: { storyteller: 'Raccontare storie', developer: 'Programmare', lawyer: 'Diritto', archivist: 'Archivi e storia', translator: 'Tradurre', reader: 'Leggere e consigliare', tester: 'Provare' },
      time: 'Quanto tempo ha?',
      choose: 'Scelga',
      times: { sometimes: 'Ogni tanto', hour: 'Circa un’ora alla settimana', hours: 'Qualche ora alla settimana', day: 'Un giorno alla settimana o più' },
      link: 'Link ai suoi lavori, se vuole',
      messages: { suggestion: 'Il suo suggerimento', application: 'Qualche parola su di lei e sulla sua esperienza', support: 'Che cosa è successo, o che cosa vuole chiedere?' },
      send: 'Invia',
      sending: 'Invio in corso…',
      sent: 'Grazie! Il messaggio è in viaggio verso di noi.',
      failed: 'Non è stato possibile inviare il messaggio. Ci scriva all’indirizzo qui sopra; il suo testo è ancora qui.',
      invalid: 'Controlli l’indirizzo e-mail e scriva almeno qualche parola.',
      noroles: 'Scelga almeno un modo per aiutare.',
      privacy: 'Il messaggio arriva alla casella del progetto tramite il servizio Resend. Usiamo il suo indirizzo solo per rispondere.',
      keep: 'Conserviamo le richieste in una tabella per trovare le persone adatte a un compito, e cancelliamo la sua appena lo chiede.',
    },
    note: 'Per favore non inviate documenti personali né informazioni su altre persone.',
  },

  doc: { back: 'Pagina iniziale', source: 'Fonte e storia di questo testo su GitHub', feedback: 'Non è d’accordo con qualcosa? Ci scriva' },
  footer: {
    license: 'Il codice e i documenti sono aperti con licenza AGPL-3.0. I ricordi apparterranno sempre ai loro autori.',
    privacy: 'Questo sito non usa cookie né sistemi di tracciamento.',
    source: 'Il progetto su GitHub',
  },
}
