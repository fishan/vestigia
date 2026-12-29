export default {
  code: 'ro',
  name: 'Română',
  path: '/ro/',
  title: 'Vestigia: o arhivă vie a poveștilor oamenilor',
  description:
    'Amintiri, gânduri, visuri și vorbe bune de drum, povestite cu propria voce. Vestigia este o arhivă privată de familie în care amintirile aparțin celor care le povestesc.',
  skip: 'Mergi la conținut',
  nav: { plan: 'Ce construim', manifesto: 'Manifest', constitution: 'Constituție', contact: 'Participă' },
  languageLabel: 'Limba',
  menu: { title: 'Meniu', dark: 'Temă întunecată', light: 'Temă luminoasă' },
  motion: { stop: 'Oprește mișcarea', start: 'Pornește mișcarea' },

  hero: {
    heading: 'Fiecare viață lasă o urmă',
    lead: 'Primele amintiri, povești despre părinți, locurile natale, natura așa cum era odată, întâlniri de neuitat. Construim un loc unde puteți povesti toate acestea cu propria voce, puteți împărtăși gânduri și visuri și puteți lăsa vorbe bune de drum. Pentru copii, pentru nepoți și pentru cei dragi.',
    primary: 'Vreau să particip',
    secondary: 'Ce construim',
    voices: [
      ['Ion, 82', 'Pădurea începea chiar în spatele casei. Primăvara deschideam ferestrele ca să ascultăm privighetorile.'],
      ['Ana, 67', 'Mama m-a învățat să recunosc ierburile sălbatice. Îmi amintesc și acum mirosul fiecăreia.'],
      ['Marcu, 58', 'Ce vreau să le spun copiilor mei: visați cu îndrăzneală și aveți grijă unii de alții.'],
    ],
    note: 'Poveștile de pe această pagină sunt exemple inventate.',
  },

  ask: {
    heading: 'De unde să începeți',
    text: 'Uneori ajunge o singură întrebare bună, iar de acolo memoria își găsește drumul.',
    button: 'Altă întrebare',
    questions: [
      'Care este prima dumneavoastră amintire?',
      'Cum vi-i amintiți pe părinții dumneavoastră?',
      'Cum era natura în locul unde ați crescut?',
      'Ce întâlnire v-a schimbat viața?',
      'Ce loc ați vrea să le arătați nepoților?',
      'La ce visați la douăzeci de ani?',
      'Care este cel mai uimitor lucru pe care l-ați văzut?',
      'Ce v-a învățat viața?',
      'La ce visați acum?',
      'Ce vorbe le-ați lăsa celor care vor veni după noi?',
    ],
  },

  demo: {
    heading: 'Dumneavoastră povestiți, asistentul scrie',
    text: 'Fără formulare. Asistentul ascultă, nu întrerupe și pune o întrebare doar când faceți o pauză. Apoi vă arată ce a înțeles, iar dumneavoastră corectați.',
    chat: [
      ['you', 'În fiecare vară mergeam la bunica, într-un sat de lângă râu. Apa era atât de limpede, încât vedeam peștii de pe fund.'],
      ['ai', 'Vă amintiți cam în ce an era?'],
      ['you', 'Optzeci și cinci sau optzeci și șase. Bunica se trezea înainte de zori ca să coacă pâine, iar pe mine și pe fratele meu ne trezea mirosul acela.'],
      ['ai', 'Am notat. Ați vrea să-mi povestiți mai multe despre bunica?'],
    ],
    you: 'Dumneavoastră',
    ai: 'Asistentul',
    card: 'Ce obțineți',
    fields: [
      ['Titlu', 'Vara la bunica', 'propus de asistent'],
      ['Când', '1985 sau 1986', 'din cuvintele dumneavoastră, aproximativ'],
      ['Unde', 'Un sat de lângă râu', 'din cuvintele dumneavoastră'],
      ['Cine', 'Bunica, fratele', 'din cuvintele dumneavoastră'],
    ],
    original: 'Înregistrarea originală se păstrează separat. Nimic nu o înlocuiește.',
  },

  life: {
    heading: 'Fiecare vârstă își are povestea ei',
    text: 'Puteți începe oricând și puteți vorbi despre orice perioadă din viață.',
    ages: [
      [7, 'Prima mea zi de școală'],
      [17, 'La ce visez'],
      [25, 'Cum ne-am cunoscut'],
      [35, 'S-a născut fiica noastră'],
      [47, 'O călătorie pe care mi-o amintesc în cele mai mici detalii'],
      [63, 'Cum era odată orașul nostru'],
      [82, 'Ce vreau să le spun strănepoților'],
    ],
  },

  plan: {
    heading: 'Ce construim',
    text: 'O arhivă de povești care aparțin celor care le povestesc. După ce va porni, participanții vor hotărî împreună cum trebuie să trăiască.',
    groups: [
      ['Arhiva dumneavoastră', [
        'Înregistrați vocea cu un singur buton mare',
        'Primiți textul, temele, numele, locurile și datele fără să scrieți',
        'Alcătuiți colecții: „pentru copii”, „istoria familiei”, „doar pentru mine”',
        'Alegeți cine ascultă fiecare înregistrare: doar dumneavoastră sau cei dragi pe care îi alegeți',
        'Descărcați întreaga arhivă într-un format deschis',
      ]],
      ['Memoria familiei', [
        'O poveste este ascultată doar de cei dragi cărora le-o deschideți',
        'Răspundeți la o poveste cu propria amintire în loc de un „like”',
        'Versiuni diferite ale aceleiași întâmplări stau una lângă alta și nimeni nu o alege pe singura corectă',
        'Generațiile viitoare vor putea auzi cum am trăit, ce am văzut și la ce am visat',
      ]],
      ['Mai târziu: hotărâm împreună', [
        'Orice participant poate propune o idee sau poate semnala un risc',
        'Voturile sunt deschise: se vede cine ce a ales și de ce',
        'Un grup mic nu poate hotărî pentru toți, fiindcă votul are nevoie de cvorum',
        'Când oamenii își doresc lucruri diferite, le construim pe amândouă',
      ]],
      ['Inteligența artificială de partea dumneavoastră', [
        'Vă ajută să vă amintiți, dar nu inventează niciodată în locul dumneavoastră',
        'Mai târziu veți putea conecta propriul agent AI, fără costuri din partea noastră',
        'Înregistrările sunt folosite la antrenarea AI numai cu acordul dumneavoastră separat',
      ]],
      ['Pentru generațiile viitoare', [
        'Mai multe copii în locuri diferite și verificări că nimic nu s-a schimbat',
        'Mutarea pe suporturi noi când cele vechi se învechesc',
        'Cheltuieli deschise: se vede unde s-au dus banii',
        'Dumneavoastră hotărâți cine vă primește arhiva',
      ]],
    ],
  },

  steps: {
    heading: 'Cum ajungem acolo',
    stages: [
      ['Acum', 'Începem să construim', ['Manifestul, un proiect de constituție și un plan sunt gata', 'Prima versiune de probă îi recunoaște pe oameni chiar și fără e-mail și le înregistrează vocea', 'Un asistent ascultă, așterne povestea în scris și pune o întrebare caldă', 'Un nepot o poate întreba pe bunica despre străbunic și îi poate auzi răspunsul', 'Căutăm oameni care împărtășesc ideea']],
      ['Prima versiune', 'Se poate povesti', ['Înregistrarea și asistentul', 'Arhiva personală și descărcarea ei', 'Linia vieții și colecții pentru cei dragi', '1 GB gratuit, cam 33 de ore de voce', 'Transmiterea arhivei celor dragi', 'O pagină „Unde se duc banii”']],
      ['După aceea', 'Creștem', ['Propriul agent AI', 'Arhiva familiei: fotografiile și scrisorile strămoșilor', 'Acces pentru cercetători', 'Un fond al arhivei și păstrare pe termen lung', 'Propuneri și voturi despre arhivă']],
    ],
    link: 'Planul detaliat pe GitHub (în engleză)',
  },

  faq: {
    heading: 'Întrebări frecvente',
    items: [
      ['Pot înregistra deja o poveste?', 'Încă nu, abia am început să scriem programul. Vă rugăm să nu ne trimiteți înregistrări prin e-mail: nu știm încă să le protejăm cum se cuvine.'],
      ['Am nevoie de e-mail?', 'Nu. Veți putea începe cu un singur buton și vă veți putea întoarce cu un card de hârtie care are un număr. Oricine poate ajuta: familia, un vecin, biblioteca.'],
      ['Există o aplicație pentru telefon?', 'Nu trebuie să o căutați în App Store sau în Google Play. Vestigia se deschide în browser, iar de acolo îi puteți pune pictograma pe ecranul telefonului: pe iPhone prin „Partajați” și „Adăugați la ecranul principal”, pe Android cu un singur buton. Apoi se deschide ca orice aplicație și este mereu la zi.'],
      ['Va costa ceva?', 'Fiecare va avea 1 GB gratuit, cam 33 de ore de voce. Spațiul suplimentar și alte înlesniri vor fi plătite: așa plătește compania care întreține serviciul serverele și munca. Arhiva în sine rămâne nonprofit, iar descărcarea poveștilor dumneavoastră este mereu gratuită. Acum nu strângem bani sub nicio formă.'],
      ['Este o rețea socială?', 'Nu. Nu vor exista reclame, clasamente sau un flux care să hotărască la ce să vă uitați. Poveștile sunt ascultate doar de cei dragi cărora le deschideți. Aici nu există pagini publice.'],
      ['Viața mea este obișnuită. Pe cine ar interesa?', 'Pe copii, nepoți și strănepoți. Din povești despre casă, natură, muncă și oameni se alcătuiește istoria familiei dumneavoastră, care nu este în niciun manual.'],
      ['Ce se întâmplă dacă proiectul se închide?', 'Vă veți putea descărca oricând toată arhiva. Codul și formatul sunt deschise, așa că altcineva poate duce munca mai departe. Potrivit constituției, arhiva și fondul ei de păstrare trec la o organizație nonprofit, nu la un cumpărător privat. Nu promitem păstrare veșnică: nimeni nu poate.'],
      ['Cine conduce?', 'Deocamdată fondatorul pornește proiectul. Amintirile aparțin celor care le povestesc, nu companiei care întreține serviciul. După prima versiune, participanții vor hotărî împreună despre arhivă, inclusiv cine o întreține. Nimeni nu trebuie să dețină singur controlul, nici măcar fondatorul.'],
    ],
  },

  join: {
    heading: 'Pe cine invităm',
    items: [
      ['Povestitori', 'Ce v-ar ajuta să începeți? Ce întrebare ați vrea să auziți prima?'],
      ['Programatori', 'Codul este deschis, iar arhitectura o gândim împreună.'],
      ['Juriști', 'Protecția datelor, moștenirea digitală, statutul organizației.'],
      ['Arhiviști și istorici', 'Știți ce ajută o poveste să dureze un secol.'],
      ['Traducători', 'Ajutați proiectul să vorbească limbi noi.'],
      ['Cititori atenți', 'Citiți manifestul și constituția și spuneți-ne ce poate fi mai bun.'],
    ],
  },

  contact: {
    heading: 'Scrieți-ne',
    text: 'Împărtășiți un gând, puneți o întrebare sau oferiți-vă ajutorul. Puteți scrie în orice limbă.',
    subject: 'Vestigia',
    githubText: 'Discutați pe GitHub',
    form: {
      topic: 'Despre ce este vorba?',
      topics: { suggestion: 'O sugestie', application: 'Vreau să particip', support: 'Ajutor' },
      name: 'Numele dumneavoastră',
      email: 'E-mail pentru răspuns',
      country: 'Țara',
      languages: 'Limbile pe care le vorbiți',
      role: 'Cum ați vrea să ajutați?',
      roles: { storyteller: 'Să povestesc', developer: 'Să programez', lawyer: 'Drept', archivist: 'Arhive și istorie', translator: 'Să traduc', reader: 'Să citesc și să sfătuiesc', tester: 'Să încerc' },
      time: 'Cât timp aveți?',
      choose: 'Alegeți',
      times: { sometimes: 'Din când în când', hour: 'Cam o oră pe săptămână', hours: 'Câteva ore pe săptămână', day: 'O zi pe săptămână sau mai mult' },
      link: 'Link către lucrările dumneavoastră, dacă doriți',
      messages: { suggestion: 'Sugestia dumneavoastră', application: 'Câteva cuvinte despre dumneavoastră și experiența pe care o aveți', support: 'Ce s-a întâmplat sau ce doriți să întrebați?' },
      send: 'Trimite',
      sending: 'Se trimite…',
      sent: 'Vă mulțumim! Mesajul este în drum spre noi.',
      failed: 'Mesajul nu a putut fi trimis. Scrieți-ne la adresa de mai sus; textul dumneavoastră este încă aici.',
      invalid: 'Verificați adresa de e-mail și scrieți măcar câteva cuvinte.',
      noroles: 'Alegeți cel puțin un mod de a ajuta.',
      privacy: 'Mesajul ajunge în căsuța proiectului prin serviciul Resend. Folosim adresa doar ca să vă răspundem.',
      keep: 'Păstrăm cererile într-un tabel ca să găsim oameni potriviți pentru o sarcină și o ștergem pe a dumneavoastră de îndată ce o cereți.',
    },
    note: 'Vă rugăm să nu trimiteți documente personale sau informații despre alți oameni.',
  },

  doc: { back: 'Pagina principală', source: 'Sursa și istoricul acestui text pe GitHub', feedback: 'Nu sunteți de acord cu ceva? Scrieți-ne' },
  footer: {
    license: 'Codul și documentele sunt deschise sub licența AGPL-3.0. Amintirile vor aparține întotdeauna autorilor lor.',
    privacy: 'Acest site nu folosește cookie-uri și nu urmărește pe nimeni.',
    source: 'Proiectul pe GitHub',
  },
}
