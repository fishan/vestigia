export default {
  code: 'es',
  name: 'Español',
  path: '/es/',
  title: 'Vestigia: un archivo vivo de historias humanas',
  description:
    'Recuerdos, pensamientos, sueños y palabras para los que vienen, contados con la propia voz. Vestigia es un archivo familiar privado en el que los recuerdos pertenecen a quienes los cuentan.',
  skip: 'Ir al contenido',
  nav: { plan: 'Qué construimos', manifesto: 'Manifiesto', constitution: 'Constitución', contact: 'Participar' },
  languageLabel: 'Idioma',
  menu: { title: 'Menú', dark: 'Tema oscuro', light: 'Tema claro' },
  motion: { stop: 'Detener el movimiento', start: 'Iniciar el movimiento' },

  hero: {
    heading: 'Cada vida deja una huella',
    lead: 'Los primeros recuerdos, las historias de los padres, los lugares de donde venimos, la naturaleza tal como era, los encuentros que no se olvidan. Construimos un lugar donde podrá contar todo esto con su propia voz, compartir pensamientos y sueños, y dejar unas palabras para los que vienen. Para sus hijos, para sus nietos y para sus seres queridos.',
    primary: 'Quiero participar',
    secondary: 'Qué construimos',
    voices: [
      ['Juan, 82', 'El bosque empezaba justo detrás de casa. En primavera abríamos las ventanas para escuchar a los ruiseñores.'],
      ['Ana, 67', 'Mi madre me enseñó a reconocer las hierbas del campo. Todavía recuerdo el olor de cada una.'],
      ['Marcos, 58', 'Lo que quiero decir a mis hijos: soñad con valentía y cuidaos los unos a los otros.'],
    ],
    note: 'Las historias de esta página son ejemplos inventados.',
  },

  ask: {
    heading: 'Por dónde empezar',
    text: 'A veces basta una buena pregunta, y desde ahí la memoria encuentra el camino.',
    button: 'Otra pregunta',
    questions: [
      '¿Cuál es su primer recuerdo?',
      '¿Cómo recuerda a sus padres?',
      '¿Cómo era la naturaleza en el lugar donde creció?',
      '¿Qué encuentro cambió su vida?',
      '¿Qué lugar le gustaría enseñar a sus nietos?',
      '¿Con qué soñaba a los veinte años?',
      '¿Qué es lo más asombroso que ha visto?',
      '¿Qué le ha enseñado la vida?',
      '¿Con qué sueña ahora?',
      '¿Qué palabras dejaría a los que vengan después de nosotros?',
    ],
  },

  demo: {
    heading: 'Usted cuenta y el asistente escribe',
    text: 'Sin formularios. El asistente escucha, no interrumpe y solo pregunta cuando usted hace una pausa. Después le muestra lo que ha entendido y usted lo corrige.',
    chat: [
      ['you', 'Todos los veranos íbamos a casa de mi abuela, en un pueblo junto al río. El agua era tan clara que veíamos los peces en el fondo.'],
      ['ai', '¿Recuerda más o menos en qué año fue?'],
      ['you', 'En el ochenta y cinco o el ochenta y seis. La abuela se levantaba antes del amanecer para hacer pan, y mi hermano y yo nos despertábamos con ese olor.'],
      ['ai', 'Lo he anotado. ¿Le gustaría contarme algo más de su abuela?'],
    ],
    you: 'Usted',
    ai: 'Asistente',
    card: 'Lo que obtiene',
    fields: [
      ['Título', 'El verano en casa de la abuela', 'propuesto por el asistente'],
      ['Cuándo', '1985 o 1986', 'de sus palabras, aproximado'],
      ['Dónde', 'Un pueblo junto al río', 'de sus palabras'],
      ['Quién', 'La abuela, el hermano', 'de sus palabras'],
    ],
    original: 'La grabación original se guarda aparte. Nada la sustituye.',
  },

  life: {
    heading: 'Cada edad tiene su historia',
    text: 'Puede empezar en cualquier momento y hablar de cualquier época de su vida.',
    ages: [
      [7, 'Mi primer día de colegio'],
      [17, 'Con qué sueño'],
      [25, 'Cómo nos conocimos'],
      [35, 'Nació nuestra hija'],
      [47, 'Un viaje que recuerdo con todo detalle'],
      [63, 'Cómo era antes nuestra ciudad'],
      [82, 'Lo que quiero decir a mis bisnietos'],
    ],
  },

  plan: {
    heading: 'Qué construimos',
    text: 'Un archivo de historias que pertenecen a quienes las cuentan. Cuando esté en marcha, sus participantes decidirán juntos cómo debe vivir.',
    groups: [
      ['Su archivo', [
        'Grabar la voz con un solo botón grande',
        'Obtener el texto, los temas, los nombres, los lugares y las fechas sin escribir',
        'Crear colecciones: «para los hijos», «historia de la familia», «solo para mí»',
        'Decidir quién escucha cada grabación: solo usted o los seres queridos que elija',
        'Descargar el archivo completo en un formato abierto',
      ]],
      ['La memoria de la familia', [
        'Una historia la escuchan solo los seres queridos a quienes usted la abre',
        'Responder a una historia con un recuerdo propio en lugar de un «me gusta»',
        'Las distintas versiones de un mismo hecho conviven, y nadie elige la única correcta',
        'Las generaciones futuras podrán oír cómo vivíamos, qué veíamos y con qué soñábamos',
      ]],
      ['Más adelante: decidir juntos', [
        'Cualquier participante puede proponer una idea o señalar un riesgo',
        'Las votaciones son abiertas: se ve quién eligió qué y por qué',
        'Un grupo pequeño no puede decidir por todos, porque las votaciones necesitan quórum',
        'Cuando las personas prefieren cosas distintas, construimos las dos',
      ]],
      ['Una IA de su lado', [
        'Ayuda a recordar, pero nunca inventa por usted',
        'Más adelante podrá conectar su propio agente de IA, sin que le cobremos por ello',
        'Las grabaciones solo se usan para entrenar una IA con su permiso expreso y separado',
      ]],
      ['Para las generaciones futuras', [
        'Varias copias en lugares distintos y comprobaciones de que nada ha cambiado',
        'Traslado a soportes nuevos cuando los antiguos quedan obsoletos',
        'Gastos abiertos: se ve en qué se ha usado el dinero',
        'Usted decide quién recibe su archivo',
      ]],
    ],
  },

  steps: {
    heading: 'Cómo llegaremos',
    stages: [
      ['Ahora', 'Empezamos a construir', ['El manifiesto, un borrador de constitución y un plan están listos', 'La primera versión de prueba reconoce a las personas incluso sin correo y graba su voz', 'Un asistente escucha, pone la historia por escrito y hace una pregunta amable', 'Un nieto puede preguntar a la abuela por el bisabuelo y oír su respuesta', 'Buscamos personas que compartan la idea']],
      ['Primera versión', 'Ya se puede contar', ['La grabación y el asistente', 'El archivo personal y su descarga', 'La línea de la vida y las colecciones para los seres queridos', '1 GB gratis, unas 33 horas de voz', 'La entrega del archivo a los seres queridos', 'Una página «Adónde va el dinero»']],
      ['Después', 'Crecemos', ['Su propio agente de IA', 'El archivo familiar: fotos y cartas de los antepasados', 'Acceso para investigadores', 'Un fondo para el archivo y conservación a largo plazo', 'Las propuestas y las votaciones sobre el archivo']],
    ],
    link: 'Plan detallado en GitHub (en inglés)',
  },

  faq: {
    heading: 'Preguntas frecuentes',
    items: [
      ['¿Ya puedo grabar una historia?', 'Todavía no: acabamos de empezar a escribir el programa. Por favor, no nos envíe grabaciones por correo; aún no sabemos protegerlas como es debido.'],
      ['¿Hace falta correo electrónico?', 'No. Podrá empezar con un solo botón y volver con una tarjeta de papel que lleva un número. Cualquiera puede ayudar: la familia, un vecino, la biblioteca.'],
      ['¿Hay una aplicación para mi teléfono?', 'No hace falta buscarla en el App Store ni en Google Play. Vestigia se abre en el navegador, y desde allí puede poner su icono en la pantalla del teléfono: en el iPhone con «Compartir» y «Añadir a pantalla de inicio», en Android con un solo botón. Después se abre como cualquier aplicación y siempre está al día.'],
      ['¿Costará dinero?', 'Cada persona tendrá 1 GB gratis, unas 33 horas de voz. El espacio adicional y otras comodidades serán de pago: así la empresa que mantiene el servicio paga los servidores y el trabajo. El archivo en sí sigue sin ánimo de lucro, y descargar sus historias siempre es gratis. Ahora mismo no recogemos dinero de ninguna forma.'],
      ['¿Es una red social?', 'No. No habrá anuncios, clasificaciones ni un muro que decida qué debe ver. Las historias las escuchan solo los seres queridos a quienes usted las abre. Aquí no hay páginas públicas.'],
      ['Mi vida es corriente. ¿A quién le interesa?', 'A sus hijos, nietos y bisnietos. Los relatos sobre la casa, la naturaleza, el trabajo y la gente forman la historia de su familia, que no está en ningún libro de texto.'],
      ['¿Y si el proyecto se cierra?', 'Podrá descargar todo su archivo en cualquier momento. El código y el formato son abiertos, así que otros pueden continuar el trabajo. Según la constitución, el archivo y su fondo de conservación pasan a una organización sin ánimo de lucro y no a un comprador privado. No prometemos conservarlo para siempre: nadie puede hacerlo.'],
      ['¿Quién manda aquí?', 'De momento, el fundador está poniendo en marcha el proyecto. Los recuerdos pertenecen a quienes los cuentan, no a la empresa que mantiene el servicio. Después de la primera versión, los participantes decidirán juntos sobre el archivo, también quién lo mantiene. Nadie debe tener el control en solitario, tampoco el fundador.'],
    ],
  },

  join: {
    heading: 'A quién nos gustaría invitar',
    items: [
      ['Narradores', '¿Qué le ayudaría a empezar? ¿Qué pregunta le gustaría oír primero?'],
      ['Desarrolladores', 'El código es abierto y diseñamos la arquitectura entre todos.'],
      ['Juristas', 'Protección de datos, herencia digital, estatutos de la organización.'],
      ['Archiveros e historiadores', 'Ustedes saben qué ayuda a un relato a sobrevivir un siglo.'],
      ['Traductores', 'Ayuden al proyecto a hablar nuevos idiomas.'],
      ['Lectores atentos', 'Lean el manifiesto y la constitución y dígannos qué puede mejorar.'],
    ],
  },

  contact: {
    heading: 'Escríbanos',
    text: 'Comparta una idea, haga una pregunta u ofrezca su ayuda. Puede escribir en cualquier idioma.',
    subject: 'Vestigia',
    githubText: 'Comentar en GitHub',
    form: {
      topic: '¿Sobre qué nos escribe?',
      topics: { suggestion: 'Una sugerencia', application: 'Quiero participar', support: 'Ayuda' },
      name: 'Su nombre',
      email: 'Correo para la respuesta',
      country: 'País',
      languages: 'Idiomas que habla',
      role: '¿Cómo le gustaría ayudar?',
      roles: { storyteller: 'Contar historias', developer: 'Programar', lawyer: 'Derecho', archivist: 'Archivos e historia', translator: 'Traducir', reader: 'Leer y aconsejar', tester: 'Probar' },
      time: '¿Cuánto tiempo tiene?',
      choose: 'Elija',
      times: { sometimes: 'De vez en cuando', hour: 'Una hora a la semana, más o menos', hours: 'Unas horas a la semana', day: 'Un día a la semana o más' },
      link: 'Enlace a sus trabajos, si lo desea',
      messages: { suggestion: 'Su sugerencia', application: 'Unas palabras sobre usted y su experiencia', support: '¿Qué ha ocurrido o qué desea preguntar?' },
      send: 'Enviar',
      sending: 'Enviando…',
      sent: '¡Gracias! Su mensaje ya está en camino.',
      failed: 'No se pudo enviar el mensaje. Escríbanos a la dirección de arriba; su texto sigue aquí.',
      invalid: 'Compruebe la dirección de correo y escriba al menos unas palabras.',
      noroles: 'Elija al menos una forma de ayudar.',
      privacy: 'El mensaje llega al buzón del proyecto a través del servicio Resend. Usamos su dirección solo para responder.',
      keep: 'Guardamos las solicitudes en una tabla para encontrar personas para cada tarea, y borraremos la suya en cuanto lo pida.',
    },
    note: 'Por favor, no envíe documentos personales ni datos de otras personas.',
  },

  doc: { back: 'Inicio', source: 'Fuente e historial de este texto en GitHub', feedback: '¿No está de acuerdo con algo? Escríbanos' },
  footer: {
    license: 'El código y los documentos son abiertos, con licencia AGPL-3.0. Los recuerdos siempre pertenecerán a sus autores.',
    privacy: 'Este sitio no usa cookies ni rastreadores.',
    source: 'El proyecto en GitHub',
  },
}
