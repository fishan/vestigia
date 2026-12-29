export default {
  code: 'en',
  name: 'English',
  path: '/',
  title: 'Vestigia: a living archive of human stories',
  description:
    'Memories, thoughts, dreams, and words of guidance, told in your own voice. Vestigia is a private family archive in which memories belong to the people who tell them.',
  skip: 'Skip to content',
  nav: { plan: 'What we’re building', manifesto: 'Manifesto', constitution: 'Constitution', contact: 'Take part' },
  languageLabel: 'Language',
  menu: { title: 'Menu', dark: 'Dark theme', light: 'Light theme' },
  motion: { stop: 'Stop the motion', start: 'Start the motion' },

  hero: {
    heading: 'Every life leaves a trace',
    lead: 'First memories, stories about your parents, the places you come from, nature as it used to be, memorable encounters. We are building a place where you can talk about all this in your own voice, share your thoughts and dreams, and leave words of guidance. For your children, your grandchildren, and those dear to you.',
    primary: 'I want to take part',
    secondary: 'What we’re building',
    voices: [
      ['Ivan, 82', 'The forest began right behind our house. In spring we opened the windows to listen to the nightingales.'],
      ['Anna, 67', 'My mother taught me to recognize wild herbs. I still remember each one by its scent.'],
      ['Mark, 58', 'What I want to tell my children: dream boldly and take care of one another.'],
    ],
    note: 'The stories on this page are made up as examples.',
  },

  ask: {
    heading: 'Where to begin',
    text: 'Sometimes one good question is enough, and memory leads the way from there.',
    button: 'Another question',
    questions: [
      'What is your very first memory?',
      'How do you remember your parents?',
      'What was nature like where you grew up?',
      'Which encounter changed your life?',
      'Which place would you like to show your grandchildren?',
      'What did you dream about at twenty?',
      'What is the most amazing thing you have ever seen?',
      'What has life taught you?',
      'What do you dream about now?',
      'What words of guidance would you leave for those who come after us?',
    ],
  },

  demo: {
    heading: 'You tell the story, the assistant writes it down',
    text: 'No forms. The assistant listens, does not interrupt, and asks a question only when you pause. Then it shows you what it understood, and you correct it.',
    chat: [
      ['you', 'Every summer we went to my grandmother’s, in a village by the river. The water was so clear that we could see fish near the bottom.'],
      ['ai', 'Do you remember roughly what year that was?'],
      ['you', 'Eighty-five or eighty-six. Grandmother got up before dawn to bake bread, and my brother and I woke up to that smell.'],
      ['ai', 'I’ve written that down. Would you like to tell me more about your grandmother?'],
    ],
    you: 'You',
    ai: 'Assistant',
    card: 'What you get',
    fields: [
      ['Title', 'Summer at Grandmother’s', 'suggested by the assistant'],
      ['When', '1985 or 1986', 'from your words, approximate'],
      ['Where', 'A village by the river', 'from your words'],
      ['Who', 'Grandmother, brother', 'from your words'],
    ],
    original: 'The original recording is kept separately. Nothing replaces it.',
  },

  life: {
    heading: 'Every age has its own story',
    text: 'You can start at any moment and talk about any time in your life.',
    ages: [
      [7, 'My first day at school'],
      [17, 'What I dream about'],
      [25, 'How we met'],
      [35, 'Our daughter was born'],
      [47, 'A journey I remember in every detail'],
      [63, 'What our town used to be like'],
      [82, 'What I want to tell my great-grandchildren'],
    ],
  },

  plan: {
    heading: 'What we’re building',
    text: 'An archive of stories that belong to the people who tell them. Once it is up and running, its participants will decide together how it should live.',
    groups: [
      ['Your archive', [
        'Record your voice with one big button',
        'Get a transcript, topics, names, places, and dates without typing',
        'Make collections: “for the children,” “family history,” “just for me”',
        'Set access for each recording: only you, or the close people you choose',
        'Download the whole archive as one package in an open format',
      ]],
      ['Family memory', [
        'A story is heard only by the close people you open it to',
        'Reply to a story with your own memory instead of a like',
        'Different versions of one event stand side by side, and no one picks the only correct one',
        'Future generations will be able to hear how we lived, what we saw, and what we dreamed about',
      ]],
      ['Later: deciding together', [
        'Any participant can propose an idea or point out a risk',
        'Voting is open: you can see who chose what, and why',
        'A small group cannot decide for everyone, because votes need a quorum',
        'When people prefer different things, we build both',
      ]],
      ['AI on your side', [
        'It helps you remember but never makes things up for you',
        'Later you will be able to connect your own AI agent, at no charge from us',
        'Recordings are used to train AI only with your separate permission',
      ]],
      ['For future generations', [
        'Several copies in different places, with checks that files have not changed',
        'Moving to new media when the old ones become outdated',
        'Open spending: you can see where the money went',
        'You decide who receives your archive',
      ]],
    ],
  },

  steps: {
    heading: 'How we get there',
    stages: [
      ['Now', 'Starting to build', ['The manifesto, a draft constitution, and a plan are ready', 'The first test version can sign people in without email and record their voice', 'An assistant listens, writes the story down, and asks a warm question', 'A grandson can ask Grandmother about his great-grandfather and hear her answer', 'We are looking for people who share the idea']],
      ['First version', 'You can tell stories', ['Recording and the assistant', 'Personal archive and download', 'A timeline of life and collections for close people', '1 GB of free space, about 33 hours of voice', 'Passing the archive on to loved ones', 'A “Where the money goes” page']],
      ['After that', 'Growing', ['Your own AI agent', 'Family archive: ancestors’ photos and letters', 'Access for researchers', 'Archive fund and long-term storage', 'Proposals and voting about the archive']],
    ],
    link: 'Detailed roadmap on GitHub',
  },

  faq: {
    heading: 'Common questions',
    items: [
      ['Can I record a story already?', 'Not yet; we have only just begun to write the software. Please do not email us recordings: we cannot protect them properly yet.'],
      ['Do I need email?', 'No. You will be able to start with one button and return with a paper card that has a number on it. Anyone can help: family, a neighbour, a librarian.'],
      ['Is there an app for my phone?', 'You do not need to look for one in the App Store or Google Play. Vestigia opens in the browser, and from there you can put its icon on the screen of your phone: on an iPhone through “Share” and “Add to Home Screen”, on Android with one button. After that it opens like any other app and is always up to date.'],
      ['Will it cost money?', 'Everyone gets 1 GB for free, which is about 33 hours of voice. More space and extra conveniences will be paid for: this is how the company that runs the service covers the servers and the work. The archive itself stays non-profit, and downloading your stories is always free. Right now we are not collecting money in any form.'],
      ['Is this a social network?', 'No. There will be no ads, ratings, or feed that decides what you should watch. Stories are heard only by the close people you open them to. There are no public pages here.'],
      ['My life is ordinary. Who would care?', 'Your children, grandchildren, and great-grandchildren. Stories about home, nature, work, and people add up to the history of your family, which is in no textbook.'],
      ['What if the project closes?', 'You will be able to download your whole archive at any time. The code and the format are open, so someone else can carry the work on. Under the constitution, the archive and its preservation fund pass to a non-profit, not to a private buyer. We do not promise eternal storage; no one can.'],
      ['Who is in charge?', 'For now, the founder is getting the project started. Memories belong to the people who tell them, and the company that runs the service will not own them. After the first version, participants will decide about the archive together, including who runs it. No one should have sole control, including the founder.'],
    ],
  },

  join: {
    heading: 'Who we’d like to join us',
    items: [
      ['Storytellers', 'What would help you begin? Which question would you like to hear first?'],
      ['Developers', 'The code is open, and we are shaping the architecture together.'],
      ['Lawyers', 'Data protection, digital inheritance, the organization’s charter.'],
      ['Archivists and historians', 'You know what helps a story survive a century.'],
      ['Translators', 'Help the project speak new languages.'],
      ['Careful readers', 'Read the manifesto and the constitution, and tell us what could be better.'],
    ],
  },

  contact: {
    heading: 'Write to us',
    text: 'Share a thought, ask a question, or offer to help. Any language is fine.',
    subject: 'Vestigia',
    githubText: 'Discuss on GitHub',
    form: {
      topic: 'What are you writing about?',
      topics: { suggestion: 'A suggestion', application: 'I want to take part', support: 'Support' },
      name: 'Your name',
      email: 'Email for a reply',
      country: 'Country',
      languages: 'Languages you speak',
      role: 'How would you like to help?',
      roles: { storyteller: 'Tell stories', developer: 'Write code', lawyer: 'Law', archivist: 'Archives and history', translator: 'Translate', reader: 'Read and advise', tester: 'Try it out' },
      time: 'How much time do you have?',
      choose: 'Choose',
      times: { sometimes: 'Now and then', hour: 'About an hour a week', hours: 'A few hours a week', day: 'A day a week or more' },
      link: 'Link to your work, if you like',
      messages: { suggestion: 'Your suggestion', application: 'A few words about you and your experience', support: 'What happened, or what would you like to ask?' },
      send: 'Send',
      sending: 'Sending…',
      sent: 'Thank you! Your message is on its way to us.',
      failed: 'The message could not be sent. Please write to us at the address above; your text is still here.',
      invalid: 'Please check the email address and write at least a few words.',
      noroles: 'Please choose at least one way to help.',
      privacy: 'The message goes to the project’s mailbox through the Resend service. We use your address only to reply.',
      keep: 'We keep applications in a table so that we can find people for a task, and delete yours as soon as you ask.',
    },
    note: 'Please do not send personal documents or information about other people.',
  },

  doc: {
    back: 'Home',
    source: 'Source and history of this text on GitHub',
    feedback: 'Disagree with something here? Write to us',
  },
  footer: {
    license: 'The code and documents are open under AGPL-3.0. Memories will always belong to their authors.',
    privacy: 'This site sets no cookies and has no trackers.',
    source: 'Project on GitHub',
  },
}
