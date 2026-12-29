export default {
  code: 'pl',
  name: 'Polski',
  path: '/pl/',
  title: 'Vestigia: żywe archiwum ludzkich opowieści',
  description:
    'Wspomnienia, myśli, marzenia i dobre słowa na drogę, opowiedziane własnym głosem. Vestigia to prywatne archiwum rodzinne, w którym wspomnienia należą do tych, którzy je opowiadają.',
  skip: 'Przejdź do treści',
  nav: { plan: 'Co budujemy', manifesto: 'Manifest', constitution: 'Konstytucja', contact: 'Dołącz' },
  languageLabel: 'Język',
  menu: { title: 'Menu', dark: 'Ciemny motyw', light: 'Jasny motyw' },
  motion: { stop: 'Zatrzymaj ruch', start: 'Włącz ruch' },

  hero: {
    heading: 'Każde życie zostawia ślad',
    lead: 'Pierwsze wspomnienia, opowieści o rodzicach, rodzinne strony, przyroda, jaka była dawniej, spotkania, których się nie zapomina. Budujemy miejsce, w którym można opowiedzieć o tym wszystkim własnym głosem, podzielić się myślami i marzeniami i zostawić dobre słowa na drogę. Dla dzieci, dla wnuków, dla najbliższych.',
    primary: 'Chcę wziąć udział',
    secondary: 'Co budujemy',
    voices: [
      ['Jan, 82', 'Las zaczynał się tuż za domem. Wiosną otwieraliśmy okna, żeby słuchać słowików.'],
      ['Anna, 67', 'Mama nauczyła mnie rozpoznawać dzikie zioła. Do dziś pamiętam zapach każdego z nich.'],
      ['Marek, 58', 'Co chcę powiedzieć swoim dzieciom: marzcie odważnie i dbajcie o siebie nawzajem.'],
    ],
    note: 'Opowieści na tej stronie to zmyślone przykłady.',
  },

  ask: {
    heading: 'Od czego zacząć',
    text: 'Czasem wystarczy jedno dobre pytanie, a dalej pamięć sama znajdzie drogę.',
    button: 'Inne pytanie',
    questions: [
      'Jakie jest Pani lub Pana pierwsze wspomnienie?',
      'Jakimi ludźmi byli Pani lub Pana rodzice?',
      'Jaka była przyroda w rodzinnych stronach?',
      'Które spotkanie zmieniło Pani lub Pana życie?',
      'Jakie miejsce warto pokazać wnukom?',
      'O czym się marzyło, mając dwadzieścia lat?',
      'Co było najbardziej zadziwiającym widokiem w życiu?',
      'Czego nauczyło Panią lub Pana życie?',
      'O czym się marzy dzisiaj?',
      'Jakie słowa warto zostawić tym, którzy przyjdą po nas?',
    ],
  },

  demo: {
    heading: 'Człowiek opowiada, asystent zapisuje',
    text: 'Żadnych formularzy. Asystent słucha, nie przerywa i pyta dopiero wtedy, gdy zapada cisza. Potem pokazuje, co zrozumiał, i można to poprawić.',
    chat: [
      ['you', 'Każdego lata jeździliśmy do babci, do wsi nad rzeką. Woda była tak czysta, że widzieliśmy ryby przy dnie.'],
      ['ai', 'Czy pamięta Pani, który to był mniej więcej rok?'],
      ['you', 'Osiemdziesiąty piąty albo szósty. Babcia wstawała przed świtem, żeby upiec chleb, i ten zapach budził mnie i brata.'],
      ['ai', 'Zapisałem. Czy chciałaby Pani opowiedzieć więcej o babci?'],
    ],
    you: 'Rozmówczyni',
    ai: 'Asystent',
    card: 'Co z tego powstaje',
    fields: [
      ['Tytuł', 'Lato u babci', 'propozycja asystenta'],
      ['Kiedy', '1985 lub 1986', 'z opowieści, w przybliżeniu'],
      ['Gdzie', 'Wieś nad rzeką', 'z opowieści'],
      ['Kto', 'Babcia, brat', 'z opowieści'],
    ],
    original: 'Oryginalne nagranie jest przechowywane osobno. Nic go nie zastępuje.',
  },

  life: {
    heading: 'Każdy wiek ma swoją opowieść',
    text: 'Można zacząć w dowolnej chwili i mówić o dowolnym czasie w życiu.',
    ages: [
      [7, 'Mój pierwszy dzień w szkole'],
      [17, 'O czym marzę'],
      [25, 'Jak się poznaliśmy'],
      [35, 'Urodziła się nasza córka'],
      [47, 'Podróż, którą pamiętam w każdym szczególe'],
      [63, 'Jakie dawniej było nasze miasto'],
      [82, 'Co chcę powiedzieć prawnukom'],
    ],
  },

  plan: {
    heading: 'Co budujemy',
    text: 'Archiwum opowieści, które należą do tych, którzy je opowiadają. Gdy zacznie działać, uczestnicy wspólnie zdecydują, jak ma żyć dalej.',
    groups: [
      ['Własne archiwum', [
        'Nagrywanie głosu jednym dużym przyciskiem',
        'Tekst, tematy, imiona, miejsca i daty bez pisania',
        'Zbiory: „dla dzieci”, „historia rodziny”, „tylko dla mnie”',
        'Dostęp osobno do każdego nagrania: tylko autor albo wybrani bliscy',
        'Pobranie całego archiwum w otwartym formacie',
      ]],
      ['Pamięć rodziny', [
        'Opowieści słuchają tylko bliscy, którym ją otworzysz',
        'Na opowieść odpowiada się własnym wspomnieniem zamiast polubienia',
        'Różne wersje tego samego wydarzenia stoją obok siebie i nikt nie wskazuje jedynej słusznej',
        'Przyszłe pokolenia usłyszą, jak żyliśmy, co widzieliśmy i o czym marzyliśmy',
      ]],
      ['Później: wspólne decyzje', [
        'Każdy uczestnik może zgłosić pomysł albo wskazać ryzyko',
        'Głosowania są jawne: widać, kto co wybrał i dlaczego',
        'Mała grupa nie zdecyduje za wszystkich, bo głosowanie wymaga kworum',
        'Gdy ludzie chcą różnych rzeczy, budujemy obie',
      ]],
      ['Sztuczna inteligencja po stronie człowieka', [
        'Pomaga sobie przypomnieć, ale niczego nie zmyśla',
        'Później będzie można podłączyć własnego agenta AI, bez opłat z naszej strony',
        'Nagrania służą do uczenia AI tylko za osobną zgodą',
      ]],
      ['Dla przyszłych pokoleń', [
        'Kilka kopii w różnych miejscach i sprawdzanie, czy nic się nie zmieniło',
        'Przenoszenie na nowe nośniki, gdy stare się zestarzeją',
        'Jawne wydatki: widać, na co poszły pieniądze',
        'Autor sam decyduje, kto otrzyma jego archiwum',
      ]],
    ],
  },

  steps: {
    heading: 'Jak tam dojdziemy',
    stages: [
      ['Teraz', 'Zaczynamy budować', ['Manifest, projekt konstytucji i plan są gotowe', 'Pierwsza wersja próbna rozpoznaje ludzi nawet bez e-maila i nagrywa ich głos', 'Asystent słucha, zapisuje opowieść i zadaje ciepłe pytanie', 'Wnuk może zapytać babcię o pradziadka i usłyszeć jej odpowiedź', 'Szukamy ludzi, którym ta myśl jest bliska']],
      ['Pierwsza wersja', 'Można opowiadać', ['Nagrywanie i asystent', 'Osobiste archiwum i jego pobieranie', 'Linia życia i kolekcje dla bliskich', '1 GB za darmo, czyli około 33 godzin głosu', 'Przekazanie archiwum bliskim', 'Strona „Na co idą pieniądze”']],
      ['Potem', 'Rośniemy', ['Własny agent AI', 'Archiwum rodzinne: zdjęcia i listy przodków', 'Dostęp dla badaczy', 'Fundusz archiwum i długie przechowywanie', 'Propozycje i głosowania w sprawie archiwum']],
    ],
    link: 'Szczegółowy plan na GitHubie (po angielsku)',
  },

  faq: {
    heading: 'Częste pytania',
    items: [
      ['Czy można już nagrać opowieść?', 'Jeszcze nie, dopiero zaczęliśmy pisać program. Prosimy nie wysyłać nam nagrań e-mailem: nie umiemy ich jeszcze należycie chronić.'],
      ['Czy potrzebny jest e-mail?', 'Nie. Będzie można zacząć jednym przyciskiem i wrócić dzięki papierowej karcie z numerem. Pomóc może każdy: rodzina, sąsiad, biblioteka.'],
      ['Czy jest aplikacja na telefon?', 'Nie trzeba jej szukać w App Store ani w Google Play. Vestigia otwiera się w przeglądarce i stamtąd można umieścić jej ikonę na ekranie telefonu: na iPhonie przez „Udostępnij” i „Do ekranu początkowego”, na Androidzie jednym przyciskiem. Potem otwiera się jak każda inna aplikacja i jest zawsze aktualna.'],
      ['Czy to będzie płatne?', 'Każdy dostanie 1 GB za darmo, czyli około 33 godzin głosu. Dodatkowe miejsce i udogodnienia będą płatne: tak firma, która prowadzi serwis, opłaca serwery i pracę. Samo archiwum pozostaje non profit, a swoje opowieści zawsze można pobrać za darmo. Teraz nie zbieramy pieniędzy w żadnej formie.'],
      ['Czy to serwis społecznościowy?', 'Nie. Nie będzie reklam, rankingów ani strumienia, który decyduje, co oglądać. Opowieści słuchają tylko bliscy, którym autor je otworzył. Publicznych stron tu nie ma.'],
      ['Moje życie jest zwyczajne. Kogo to zainteresuje?', 'Dzieci, wnuki i prawnuki. Z opowieści o domu, przyrodzie, pracy i ludziach powstaje historia rodziny, której nie ma w żadnym podręczniku.'],
      ['A jeśli projekt się skończy?', 'Całe swoje archiwum będzie można pobrać w każdej chwili. Kod i format są otwarte, więc ktoś inny może kontynuować tę pracę. Zgodnie z konstytucją archiwum i fundusz jego zachowania przejdą do organizacji non profit, a nie do prywatnego nabywcy. Nie obiecujemy przechowywania na zawsze, bo tego nie może nikt.'],
      ['Kto tu rządzi?', 'Na razie projekt uruchamia jego założyciel. Wspomnienia należą do tych, którzy je opowiadają, a nie do firmy, która prowadzi serwis. Po pierwszej wersji uczestnicy będą wspólnie decydować o archiwum, także o tym, kto je prowadzi. Nikt nie powinien rządzić sam, także założyciel.'],
    ],
  },

  join: {
    heading: 'Kogo zapraszamy',
    items: [
      ['Opowiadający', 'Co pomogłoby zacząć? Jakie pytanie warto usłyszeć jako pierwsze?'],
      ['Programiści', 'Kod jest otwarty, a architekturę tworzymy razem.'],
      ['Prawnicy', 'Ochrona danych, cyfrowe dziedzictwo, statut organizacji.'],
      ['Archiwiści i historycy', 'Wiecie, co pomaga opowieści przetrwać stulecie.'],
      ['Tłumacze', 'Pomóżcie projektowi mówić w nowych językach.'],
      ['Uważni czytelnicy', 'Przeczytajcie manifest i konstytucję i powiedzcie, co można poprawić.'],
    ],
  },

  contact: {
    heading: 'Napisz do nas',
    text: 'Podziel się myślą, zadaj pytanie albo zaproponuj pomoc. Można pisać w każdym języku.',
    subject: 'Vestigia',
    githubText: 'Porozmawiaj na GitHubie',
    form: {
      topic: 'Czego dotyczy wiadomość?',
      topics: { suggestion: 'Propozycja', application: 'Chcę wziąć udział', support: 'Pomoc' },
      name: 'Imię',
      email: 'E-mail do odpowiedzi',
      country: 'Kraj',
      languages: 'Znane języki',
      role: 'Jak chcesz pomóc?',
      roles: { storyteller: 'Opowiadać', developer: 'Programować', lawyer: 'Prawo', archivist: 'Archiwa i historia', translator: 'Tłumaczyć', reader: 'Czytać i doradzać', tester: 'Testować' },
      time: 'Ile masz czasu?',
      choose: 'Wybierz',
      times: { sometimes: 'Od czasu do czasu', hour: 'Około godziny tygodniowo', hours: 'Kilka godzin tygodniowo', day: 'Dzień w tygodniu lub więcej' },
      link: 'Link do swoich prac, jeśli chcesz',
      messages: { suggestion: 'Twoja propozycja', application: 'Kilka słów o sobie i swoim doświadczeniu', support: 'Co się stało albo o co chcesz zapytać?' },
      send: 'Wyślij',
      sending: 'Wysyłamy…',
      sent: 'Dziękujemy! Wiadomość jest już w drodze do nas.',
      failed: 'Nie udało się wysłać wiadomości. Napisz na adres powyżej; Twój tekst nadal tu jest.',
      invalid: 'Sprawdź adres e-mail i napisz choć kilka słów.',
      noroles: 'Wybierz przynajmniej jeden sposób pomocy.',
      privacy: 'Wiadomość trafi do skrzynki projektu przez usługę Resend. Adresu używamy tylko do odpowiedzi.',
      keep: 'Zgłoszenia przechowujemy w tabeli, żeby znajdować ludzi do zadań, i usuniemy Twoje, gdy tylko o to poprosisz.',
    },
    note: 'Prosimy nie wysyłać dokumentów osobistych ani informacji o innych ludziach.',
  },

  doc: { back: 'Strona główna', source: 'Źródło i historia tego tekstu na GitHubie', feedback: 'Coś budzi sprzeciw? Napisz do nas' },
  footer: {
    license: 'Kod i dokumenty są otwarte na licencji AGPL-3.0. Wspomnienia zawsze będą należeć do ich autorów.',
    privacy: 'Ta strona nie używa plików cookie ani narzędzi śledzących.',
    source: 'Projekt na GitHubie',
  },
}
