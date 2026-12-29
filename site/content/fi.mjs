export default {
  code: 'fi',
  name: 'Suomi',
  path: '/fi/',
  title: 'Vestigia: ihmisten tarinoiden elävä arkisto',
  description:
    'Muistoja, ajatuksia, unelmia ja evästyksiä omalla äänellä kerrottuina. Vestigia on perheen yksityinen arkisto, jossa muistot kuuluvat kertojilleen.',
  skip: 'Siirry sisältöön',
  nav: { plan: 'Mitä rakennamme', manifesto: 'Manifesti', constitution: 'Perussääntö', contact: 'Tule mukaan' },
  languageLabel: 'Kieli',
  menu: { title: 'Valikko', dark: 'Tumma teema', light: 'Vaalea teema' },
  motion: { stop: 'Pysäytä liike', start: 'Käynnistä liike' },

  hero: {
    heading: 'Jokainen elämä jättää jäljen',
    lead: 'Ensimmäiset muistot, tarinat vanhemmista, kotiseudut, luonto sellaisena kuin se ennen oli, kohtaamiset, jotka jäivät mieleen. Rakennamme paikkaa, jossa voit kertoa tästä kaikesta omalla äänelläsi, jakaa ajatuksia ja unelmia ja jättää evästyksen muille. Lapsille, lapsenlapsille ja kaikille rakkaille.',
    primary: 'Haluan mukaan',
    secondary: 'Mitä rakennamme',
    voices: [
      ['Juhani, 82', 'Metsä alkoi heti talon takaa. Keväisin avasimme ikkunat kuunnellaksemme satakieliä.'],
      ['Anna, 67', 'Äiti opetti minut tunnistamaan villiyrtit. Muistan vieläkin jokaisen tuoksun.'],
      ['Markku, 58', 'Tämän haluan sanoa lapsilleni: unelmoikaa rohkeasti ja pitäkää huolta toisistanne.'],
    ],
    note: 'Tämän sivun tarinat ovat keksittyjä esimerkkejä.',
  },

  ask: {
    heading: 'Mistä aloittaa',
    text: 'Joskus yksi hyvä kysymys riittää, ja muisti löytää siitä tien eteenpäin.',
    button: 'Toinen kysymys',
    questions: [
      'Mikä on ihan ensimmäinen muistosi?',
      'Millaisina muistat vanhempasi?',
      'Millaista luonto oli siellä, missä kasvoit?',
      'Mikä kohtaaminen muutti elämäsi?',
      'Minkä paikan haluaisit näyttää lapsenlapsillesi?',
      'Mistä unelmoit kaksikymppisenä?',
      'Mikä on hämmästyttävintä, mitä olet nähnyt?',
      'Mitä elämä on opettanut sinulle?',
      'Mistä unelmoit nyt?',
      'Mitä sanoja jättäisit niille, jotka tulevat meidän jälkeemme?',
    ],
  },

  demo: {
    heading: 'Sinä kerrot, avustaja kirjoittaa',
    text: 'Ei lomakkeita. Avustaja kuuntelee, ei keskeytä ja kysyy vasta, kun pidät tauon. Sitten se näyttää, mitä ymmärsi, ja sinä korjaat.',
    chat: [
      ['you', 'Joka kesä menimme mummolaan, joenvarren kylään. Vesi oli niin kirkasta, että näimme kalat pohjan lähellä.'],
      ['ai', 'Muistatko suunnilleen, mikä vuosi se oli?'],
      ['you', 'Kahdeksankymmentäviisi tai kuusi. Mummo nousi ennen auringonnousua leipomaan leipää, ja veljeni ja minä heräsimme siihen tuoksuun.'],
      ['ai', 'Kirjoitin sen muistiin. Haluaisitko kertoa lisää mummostasi?'],
    ],
    you: 'Sinä',
    ai: 'Avustaja',
    card: 'Mitä siitä syntyy',
    fields: [
      ['Otsikko', 'Kesä mummolassa', 'avustajan ehdotus'],
      ['Milloin', '1985 tai 1986', 'sinun sanoistasi, suunnilleen'],
      ['Missä', 'Joenvarren kylä', 'sinun sanoistasi'],
      ['Kuka', 'Mummo, veli', 'sinun sanoistasi'],
    ],
    original: 'Alkuperäinen äänite säilytetään erikseen. Mikään ei korvaa sitä.',
  },

  life: {
    heading: 'Joka iällä on oma tarinansa',
    text: 'Voit aloittaa milloin tahansa ja kertoa mistä tahansa elämäsi ajasta.',
    ages: [
      [7, 'Ensimmäinen koulupäiväni'],
      [17, 'Mistä unelmoin'],
      [25, 'Miten tapasimme'],
      [35, 'Tyttäremme syntyi'],
      [47, 'Matka, jonka muistan joka yksityiskohtaa myöten'],
      [63, 'Millainen kaupunkimme ennen oli'],
      [82, 'Mitä haluan sanoa lapsenlapsenlapsilleni'],
    ],
  },

  plan: {
    heading: 'Mitä rakennamme',
    text: 'Arkisto tarinoille, jotka kuuluvat kertojilleen. Kun arkisto on toiminnassa, osallistujat päättävät yhdessä, miten sen tulee elää.',
    groups: [
      ['Oma arkistosi', [
        'Äänitä puheesi yhdellä isolla painikkeella',
        'Saat tekstin, aiheet, nimet, paikat ja päivämäärät kirjoittamatta',
        'Tee kokoelmia: ”lapsille”, ”suvun historia”, ”vain minulle”',
        'Valitse, kuka saa kuulla kunkin äänitteen: vain sinä vai valitsemasi läheiset',
        'Lataa koko arkisto avoimessa muodossa',
      ]],
      ['Perheen muisti', [
        'Tarinan kuulevat vain ne läheiset, joille avaat sen',
        'Vastaa tarinaan omalla muistollasi tykkäyksen sijasta',
        'Saman tapahtuman eri versiot ovat rinnakkain, eikä kukaan valitse ainoaa oikeaa',
        'Tulevat sukupolvet voivat kuulla, miten elimme, mitä näimme ja mistä unelmoimme',
      ]],
      ['Myöhemmin: päätämme yhdessä', [
        'Jokainen osallistuja voi ehdottaa ideaa tai huomauttaa riskistä',
        'Äänestykset ovat avoimia: näet, kuka valitsi mitäkin ja miksi',
        'Pieni ryhmä ei voi päättää kaikkien puolesta, sillä äänestykseen tarvitaan riittävästi osallistujia',
        'Kun ihmiset haluavat eri asioita, rakennamme molemmat',
      ]],
      ['Tekoäly sinun puolellasi', [
        'Se auttaa muistamaan mutta ei koskaan keksi puolestasi',
        'Myöhemmin voit liittää mukaan oman tekoälyagenttisi, emmekä veloita siitä',
        'Äänitteitä käytetään tekoälyn opettamiseen vain erillisellä luvallasi',
      ]],
      ['Tuleville sukupolville', [
        'Useita kopioita eri paikoissa ja tarkistukset, ettei mikään ole muuttunut',
        'Siirto uusille tallennusvälineille, kun vanhat käyvät vanhanaikaisiksi',
        'Avoimet menot: näet, mihin rahat on käytetty',
        'Sinä päätät, kuka saa arkistosi',
      ]],
    ],
  },

  steps: {
    heading: 'Miten pääsemme sinne',
    stages: [
      ['Nyt', 'Aloitamme rakentamisen', ['Manifesti, perussäännön luonnos ja suunnitelma ovat valmiina', 'Ensimmäinen koeversio tunnistaa ihmiset ilman sähköpostiakin ja tallentaa heidän äänensä', 'Avustaja kuuntelee, kirjoittaa tarinan muistiin ja esittää lämpimän kysymyksen', 'Lapsenlapsi voi kysyä mummolta isoisoisästä ja kuulla vastauksen', 'Etsimme ihmisiä, jotka jakavat ajatuksen']],
      ['Ensimmäinen versio', 'Voit kertoa tarinoita', ['Äänitys ja avustaja', 'Oma arkisto ja sen lataaminen', 'Elämän aikajana ja kokoelmat läheisille', '1 Gt ilmaista tilaa, noin 33 tuntia puhetta', 'Arkiston siirtäminen läheisille', 'Sivu siitä, mihin rahat menevät']],
      ['Sen jälkeen', 'Kasvamme', ['Oma tekoälyagentti', 'Sukuarkisto: esivanhempien valokuvat ja kirjeet', 'Pääsy tutkijoille', 'Arkistorahasto ja pitkäaikainen säilytys', 'Arkistoa koskevat ehdotukset ja äänestykset']],
    ],
    link: 'Tarkka suunnitelma GitHubissa (englanniksi)',
  },

  faq: {
    heading: 'Usein kysyttyä',
    items: [
      ['Voinko jo äänittää tarinan?', 'Et vielä, olemme vasta alkaneet kirjoittaa ohjelmaa. Älä lähetä meille äänitteitä sähköpostilla: emme osaa vielä suojata niitä kunnolla.'],
      ['Tarvitsenko sähköpostin?', 'Et. Voit aloittaa yhdellä painikkeella ja palata paperikortilla, jossa on numero. Kuka tahansa voi auttaa: perhe, naapuri, kirjasto.'],
      ['Onko puhelimelle sovellusta?', 'Sitä ei tarvitse etsiä App Storesta eikä Google Playsta. Vestigia avautuu selaimessa, ja sieltä sen kuvakkeen voi laittaa puhelimen näytölle: iPhonessa valinnoilla ”Jaa” ja ”Lisää Koti-valikkoon”, Androidissa yhdellä painikkeella. Sen jälkeen se avautuu kuten mikä tahansa sovellus ja on aina ajan tasalla.'],
      ['Maksaako se jotain?', 'Jokainen saa ilmaiseksi 1 Gt tilaa, noin 33 tuntia puhetta. Lisätila ja lisäpalvelut tulevat maksullisiksi: niillä palvelua ylläpitävä yritys maksaa palvelimet ja työn. Itse arkisto pysyy voittoa tavoittelemattomana, ja omien tarinoiden lataaminen on aina ilmaista. Juuri nyt emme kerää rahaa missään muodossa.'],
      ['Onko tämä sosiaalinen verkosto?', 'Ei. Täällä ei ole mainoksia, suosituimmuuslistoja eikä syötettä, joka päättää, mitä katsot. Tarinat kuulevat vain ne läheiset, joille avaat ne. Julkisia sivuja täällä ei ole.'],
      ['Elämäni on tavallinen. Ketä se kiinnostaa?', 'Lapsiasi, lapsenlapsiasi ja heidän lapsiaan. Kertomuksista kodista, luonnosta, työstä ja ihmisistä syntyy perheesi historia, jota ei ole missään oppikirjassa.'],
      ['Entä jos hanke loppuu?', 'Voit ladata koko arkistosi milloin tahansa. Koodi ja tiedostomuoto ovat avoimia, joten joku muu voi jatkaa työtä. Perussäännön mukaan arkisto ja sen säilytysrahasto siirtyvät voittoa tavoittelemattomalle järjestölle eivätkä yksityiselle ostajalle. Ikuista säilytystä emme lupaa, siihen ei pysty kukaan.'],
      ['Kuka täällä päättää?', 'Toistaiseksi perustaja panee hanketta alulle. Muistot kuuluvat kertojilleen, eivät palvelua ylläpitävälle yritykselle. Ensimmäisen version jälkeen osallistujat päättävät arkistosta yhdessä, myös siitä, kuka sitä ylläpitää. Kukaan ei saa päättää yksin, ei perustajakaan.'],
    ],
  },

  join: {
    heading: 'Keitä toivomme mukaan',
    items: [
      ['Kertojat', 'Mikä auttaisi sinua alkuun? Minkä kysymyksen haluaisit kuulla ensimmäiseksi?'],
      ['Ohjelmistokehittäjät', 'Koodi on avointa, ja muotoilemme arkkitehtuurin yhdessä.'],
      ['Juristit', 'Tietosuoja, digitaalinen perintö, järjestön säännöt.'],
      ['Arkistonhoitajat ja historioitsijat', 'Te tiedätte, mikä auttaa tarinaa säilymään vuosisadan.'],
      ['Kääntäjät', 'Auttakaa hanketta puhumaan uusia kieliä.'],
      ['Tarkkaavaiset lukijat', 'Lukekaa manifesti ja perussääntö ja kertokaa, mitä voisi parantaa.'],
    ],
  },

  contact: {
    heading: 'Kirjoita meille',
    text: 'Jaa ajatus, kysy tai tarjoa apuasi. Voit kirjoittaa millä kielellä tahansa.',
    subject: 'Vestigia',
    githubText: 'Keskustele GitHubissa',
    form: {
      topic: 'Mitä asiasi koskee?',
      topics: { suggestion: 'Ehdotus', application: 'Haluan mukaan', support: 'Tuki' },
      name: 'Nimesi',
      email: 'Sähköposti vastausta varten',
      country: 'Maa',
      languages: 'Kielet, joita puhut',
      role: 'Miten haluaisit auttaa?',
      roles: { storyteller: 'Kertoa tarinoita', developer: 'Ohjelmoida', lawyer: 'Juridiikka', archivist: 'Arkistot ja historia', translator: 'Kääntää', reader: 'Lukea ja neuvoa', tester: 'Kokeilla' },
      time: 'Paljonko sinulla on aikaa?',
      choose: 'Valitse',
      times: { sometimes: 'Silloin tällöin', hour: 'Noin tunti viikossa', hours: 'Muutama tunti viikossa', day: 'Päivä viikossa tai enemmän' },
      link: 'Linkki töihisi, jos haluat',
      messages: { suggestion: 'Ehdotuksesi', application: 'Muutama sana sinusta ja kokemuksestasi', support: 'Mitä tapahtui tai mitä haluat kysyä?' },
      send: 'Lähetä',
      sending: 'Lähetetään…',
      sent: 'Kiitos! Viestisi on matkalla meille.',
      failed: 'Viestiä ei voitu lähettää. Kirjoita yllä olevaan osoitteeseen; tekstisi on yhä tässä.',
      invalid: 'Tarkista sähköpostiosoite ja kirjoita ainakin muutama sana.',
      noroles: 'Valitse ainakin yksi tapa auttaa.',
      privacy: 'Viesti tulee hankkeen postilaatikkoon Resend-palvelun kautta. Käytämme osoitettasi vain vastaamiseen.',
      keep: 'Säilytämme ilmoittautumiset taulukossa, jotta löydämme ihmisiä tehtäviin, ja poistamme omasi heti, kun pyydät.',
    },
    note: 'Älä lähetä henkilökohtaisia asiakirjoja tai tietoja muista ihmisistä.',
  },

  doc: { back: 'Etusivu', source: 'Tämän tekstin lähde ja historia GitHubissa', feedback: 'Oletko jostakin eri mieltä? Kirjoita meille' },
  footer: {
    license: 'Koodi ja asiakirjat ovat avoimia AGPL-3.0-lisenssillä. Muistot kuuluvat aina niiden kertojille.',
    privacy: 'Tällä sivustolla ei ole evästeitä eikä seurantaa.',
    source: 'Hanke GitHubissa',
  },
}
