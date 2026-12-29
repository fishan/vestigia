export default {
  code: 'pt',
  name: 'Português',
  path: '/pt/',
  title: 'Vestigia: um arquivo vivo de histórias humanas',
  description:
    'Memórias, pensamentos, sonhos e boas palavras para o caminho, contados com a própria voz. A Vestigia é um arquivo de família privado em que as memórias pertencem a quem as conta.',
  skip: 'Ir para o conteúdo',
  nav: { plan: 'O que construímos', manifesto: 'Manifesto', constitution: 'Constituição', contact: 'Participar' },
  languageLabel: 'Língua',
  menu: { title: 'Menu', dark: 'Tema escuro', light: 'Tema claro' },
  motion: { stop: 'Parar o movimento', start: 'Iniciar o movimento' },

  hero: {
    heading: 'Cada vida deixa um rasto',
    lead: 'As primeiras memórias, histórias dos pais, os lugares de onde vimos, a natureza tal como era, encontros que não se esquecem. Estamos a construir um lugar onde poderá contar tudo isto com a sua própria voz, partilhar pensamentos e sonhos e deixar boas palavras para o caminho. Para os filhos, para os netos e para quem lhe é querido.',
    primary: 'Quero participar',
    secondary: 'O que construímos',
    voices: [
      ['João, 82', 'A floresta começava logo atrás de casa. Na primavera abríamos as janelas para ouvir os rouxinóis.'],
      ['Ana, 67', 'A minha mãe ensinou-me a reconhecer as ervas do campo. Ainda me lembro do cheiro de cada uma.'],
      ['Marco, 58', 'O que quero dizer aos meus filhos: sonhem com coragem e cuidem uns dos outros.'],
    ],
    note: 'As histórias desta página são exemplos inventados.',
  },

  ask: {
    heading: 'Por onde começar',
    text: 'Às vezes basta uma boa pergunta, e a partir daí a memória encontra o caminho.',
    button: 'Outra pergunta',
    questions: [
      'Qual é a sua primeira memória?',
      'Como se lembra dos seus pais?',
      'Como era a natureza no lugar onde cresceu?',
      'Que encontro mudou a sua vida?',
      'Que lugar gostaria de mostrar aos seus netos?',
      'Com que sonhava aos vinte anos?',
      'Qual foi a coisa mais espantosa que já viu?',
      'O que lhe ensinou a vida?',
      'Com que sonha agora?',
      'Que palavras deixaria a quem vier depois de nós?',
    ],
  },

  demo: {
    heading: 'Conte a sua história, o assistente escreve',
    text: 'Sem formulários. O assistente ouve, não interrompe e só faz uma pergunta quando há uma pausa. Depois mostra o que percebeu, e pode corrigir.',
    chat: [
      ['you', 'Todos os verões íamos para casa da minha avó, numa aldeia junto ao rio. A água era tão clara que víamos os peixes no fundo.'],
      ['ai', 'Lembra-se mais ou menos em que ano foi?'],
      ['you', 'Em oitenta e cinco ou oitenta e seis. A avó levantava-se antes do amanhecer para fazer pão, e eu e o meu irmão acordávamos com aquele cheiro.'],
      ['ai', 'Já anotei. Gostaria de me contar mais sobre a sua avó?'],
    ],
    you: 'Quem conta',
    ai: 'Assistente',
    card: 'O que se obtém',
    fields: [
      ['Título', 'O verão em casa da avó', 'sugerido pelo assistente'],
      ['Quando', '1985 ou 1986', 'das suas palavras, aproximado'],
      ['Onde', 'Uma aldeia junto ao rio', 'das suas palavras'],
      ['Quem', 'A avó, o irmão', 'das suas palavras'],
    ],
    original: 'A gravação original é guardada à parte. Nada a substitui.',
  },

  life: {
    heading: 'Cada idade tem a sua história',
    text: 'Pode começar a qualquer momento e falar de qualquer época da sua vida.',
    ages: [
      [7, 'O meu primeiro dia de escola'],
      [17, 'Com que sonho'],
      [25, 'Como nos conhecemos'],
      [35, 'Nasceu a nossa filha'],
      [47, 'Uma viagem que recordo ao pormenor'],
      [63, 'Como era antigamente a nossa cidade'],
      [82, 'O que quero dizer aos meus bisnetos'],
    ],
  },

  plan: {
    heading: 'O que construímos',
    text: 'Um arquivo de histórias que pertencem a quem as conta. Quando estiver a funcionar, os participantes decidirão em conjunto como deve viver.',
    groups: [
      ['O seu arquivo', [
        'Gravar a voz com um único botão grande',
        'Obter o texto, os temas, os nomes, os lugares e as datas sem escrever',
        'Criar coleções: «para os filhos», «história da família», «só para mim»',
        'Escolher quem ouve cada gravação: só a própria pessoa ou os entes queridos que escolher',
        'Descarregar o arquivo inteiro num formato aberto',
      ]],
      ['A memória da família', [
        'Uma história é ouvida apenas pelos entes queridos a quem a abre',
        'Responder a uma história com uma memória própria em vez de um «gosto»',
        'Versões diferentes do mesmo acontecimento ficam lado a lado, e ninguém escolhe a única certa',
        'As gerações futuras poderão ouvir como vivíamos, o que víamos e com que sonhávamos',
      ]],
      ['Mais tarde: decidir em conjunto', [
        'Qualquer participante pode propor uma ideia ou apontar um risco',
        'As votações são abertas: vê-se quem escolheu o quê, e porquê',
        'Um grupo pequeno não pode decidir por todos, porque as votações exigem quórum',
        'Quando as pessoas preferem coisas diferentes, construímos ambas',
      ]],
      ['Uma IA do seu lado', [
        'Ajuda a recordar, mas nunca inventa por si',
        'Mais tarde poderá ligar o seu próprio agente de IA, sem custos da nossa parte',
        'As gravações só servem para treinar IA com a sua autorização separada',
      ]],
      ['Para as gerações futuras', [
        'Várias cópias em lugares diferentes e verificações de que nada mudou',
        'Passagem para novos suportes quando os antigos ficarem ultrapassados',
        'Despesas abertas: vê-se para onde foi o dinheiro',
        'Cada pessoa decide quem recebe o seu arquivo',
      ]],
    ],
  },

  steps: {
    heading: 'Como lá chegamos',
    stages: [
      ['Agora', 'Começamos a construir', ['O manifesto, um rascunho da constituição e um plano estão prontos', 'A primeira versão de teste reconhece as pessoas mesmo sem e-mail e grava a sua voz', 'Um assistente ouve, passa a história a escrito e faz uma pergunta calorosa', 'Um neto pode perguntar à avó pelo bisavô e ouvir a resposta dela', 'Procuramos pessoas que partilhem esta ideia']],
      ['Primeira versão', 'Já se pode contar', ['A gravação e o assistente', 'O arquivo pessoal e a sua transferência', 'A linha da vida e as coleções para os entes queridos', '1 GB gratuito, cerca de 33 horas de voz', 'A passagem do arquivo aos entes queridos', 'Uma página «Para onde vai o dinheiro»']],
      ['Depois', 'Crescemos', ['O seu próprio agente de IA', 'O arquivo de família: fotografias e cartas dos antepassados', 'Acesso para investigadores', 'Um fundo para o arquivo e conservação a longo prazo', 'As propostas e as votações sobre o arquivo']],
    ],
    link: 'Plano detalhado no GitHub (em inglês)',
  },

  faq: {
    heading: 'Perguntas frequentes',
    items: [
      ['Já posso gravar uma história?', 'Ainda não: acabámos de começar a escrever o programa. Por favor, não nos envie gravações por e-mail; ainda não as sabemos proteger devidamente.'],
      ['Preciso de e-mail?', 'Não. Poderá começar com um único botão e voltar com um cartão de papel que tem um número. Qualquer pessoa pode ajudar: a família, um vizinho, a biblioteca.'],
      ['Há uma aplicação para o telemóvel?', 'Não é preciso procurá-la na App Store nem no Google Play. A Vestigia abre no navegador, e a partir daí pode pôr o ícone no ecrã do telemóvel: no iPhone com «Partilhar» e «Adicionar ao ecrã principal», no Android com um só botão. Depois abre como qualquer aplicação e está sempre atualizada.'],
      ['Vai custar dinheiro?', 'Cada pessoa terá 1 GB gratuito, cerca de 33 horas de voz. O espaço adicional e outras comodidades serão pagos: é assim que a empresa que mantém o serviço paga os servidores e o trabalho. O arquivo em si continua sem fins lucrativos, e descarregar as suas histórias é sempre gratuito. Neste momento não recolhemos dinheiro de forma nenhuma.'],
      ['Isto é uma rede social?', 'Não. Não haverá anúncios, classificações nem um feed que decida o que deve ver. As histórias são ouvidas apenas pelos entes queridos a quem as abre. Aqui não há páginas públicas.'],
      ['A minha vida é comum. A quem interessa?', 'Aos seus filhos, netos e bisnetos. As histórias sobre a casa, a natureza, o trabalho e as pessoas formam a história da sua família, que não vem em nenhum manual.'],
      ['E se o projeto acabar?', 'Poderá descarregar todo o seu arquivo a qualquer momento. O código e o formato são abertos, por isso outros podem continuar o trabalho. Segundo a constituição, o arquivo e o seu fundo de conservação passam para uma organização sem fins lucrativos e não para um comprador privado. Não prometemos guardar para sempre: ninguém o pode fazer.'],
      ['Quem manda aqui?', 'Por agora, o fundador está a pôr o projeto em marcha. As memórias pertencem a quem as conta, não à empresa que mantém o serviço. Depois da primeira versão, os participantes decidirão em conjunto sobre o arquivo, incluindo quem o mantém. Ninguém deve ter o controlo sozinho, nem o fundador.'],
    ],
  },

  join: {
    heading: 'Quem gostaríamos de convidar',
    items: [
      ['Contadores de histórias', 'O que ajudaria a começar? Que pergunta gostaria de ouvir primeiro?'],
      ['Programadores', 'O código é aberto e desenhamos a arquitetura em conjunto.'],
      ['Juristas', 'Proteção de dados, herança digital, estatutos da organização.'],
      ['Arquivistas e historiadores', 'Sabem o que ajuda uma história a atravessar um século.'],
      ['Tradutores', 'Ajudem o projeto a falar novas línguas.'],
      ['Leitores atentos', 'Leiam o manifesto e a constituição e digam-nos o que pode melhorar.'],
    ],
  },

  contact: {
    heading: 'Escreva-nos',
    text: 'Partilhe uma ideia, faça uma pergunta ou ofereça ajuda. Pode escrever em qualquer língua.',
    subject: 'Vestigia',
    githubText: 'Conversar no GitHub',
    form: {
      topic: 'Qual é o assunto?',
      topics: { suggestion: 'Uma sugestão', application: 'Quero participar', support: 'Ajuda' },
      name: 'O seu nome',
      email: 'E-mail para a resposta',
      country: 'País',
      languages: 'Línguas que fala',
      role: 'Como gostaria de ajudar?',
      roles: { storyteller: 'Contar histórias', developer: 'Programar', lawyer: 'Direito', archivist: 'Arquivos e história', translator: 'Traduzir', reader: 'Ler e aconselhar', tester: 'Experimentar' },
      time: 'Quanto tempo tem?',
      choose: 'Escolha',
      times: { sometimes: 'De vez em quando', hour: 'Cerca de uma hora por semana', hours: 'Algumas horas por semana', day: 'Um dia por semana ou mais' },
      link: 'Ligação para os seus trabalhos, se quiser',
      messages: { suggestion: 'A sua sugestão', application: 'Algumas palavras sobre si e a sua experiência', support: 'O que aconteceu, ou o que quer perguntar?' },
      send: 'Enviar',
      sending: 'A enviar…',
      sent: 'Obrigado! A sua mensagem já vem a caminho.',
      failed: 'Não foi possível enviar a mensagem. Escreva-nos para o endereço acima; o seu texto continua aqui.',
      invalid: 'Verifique o endereço de e-mail e escreva pelo menos algumas palavras.',
      noroles: 'Escolha pelo menos uma forma de ajudar.',
      privacy: 'A mensagem chega à caixa do projeto através do serviço Resend. Usamos o seu endereço apenas para responder.',
      keep: 'Guardamos as candidaturas numa tabela para encontrar pessoas para cada tarefa, e apagamos a sua assim que o pedir.',
    },
    note: 'Por favor, não envie documentos pessoais nem informações sobre outras pessoas.',
  },

  doc: { back: 'Página inicial', source: 'Fonte e histórico deste texto no GitHub', feedback: 'Não concorda com alguma coisa? Escreva-nos' },
  footer: {
    license: 'O código e os documentos são abertos, sob a licença AGPL-3.0. As memórias pertencerão sempre aos seus autores.',
    privacy: 'Este site não usa cookies nem rastreadores.',
    source: 'O projeto no GitHub',
  },
}
