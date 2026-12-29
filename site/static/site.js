// Optional extras: the page is complete without this script.
const root = document.documentElement
root.classList.add('js')

const menu = document.querySelector('#menu')
if (menu) {
  const button = document.querySelector('.menu-button')
  const langs = document.querySelector('.langs')
  const open = (yes) => {
    menu.classList.toggle('open', yes)
    button.setAttribute('aria-expanded', yes)
  }
  button.addEventListener('click', () => open(!menu.classList.contains('open')))
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) open(false) })
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#menu, .menu-button')) open(false)
    if (!e.target.closest('.langs')) langs.open = false
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (menu.classList.contains('open')) button.focus()
    open(false)
    langs.open = false
  })
  for (const b of menu.querySelectorAll('.theme')) {
    b.addEventListener('click', () => {
      const focused = document.activeElement === b
      window.turnTheme()
      // The pressed button gives way to the other one.
      if (focused) menu.querySelector(root.dataset.theme === 'dark' ? '.to-light' : '.to-dark').focus()
    })
  }
}

const deck = document.querySelector('.deck')
if (deck) {
  const cards = [...deck.children]
  let at = 0
  cards[at].classList.add('on')
  document.querySelector('.next').addEventListener('click', () => {
    cards[at].classList.remove('on')
    at = (at + 1) % cards.length
    cards[at].classList.add('on')
    deck.dataset.tone = at % 4
  })
}

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('seen')
      seen.unobserve(e.target)
    }
  }
}, { threshold: 0.2 })
document.querySelectorAll('.reveal').forEach((el) => seen.observe(el))

// Motion follows the system setting until the visitor chooses otherwise.
const motion = document.querySelector('.motion')
if (motion) {
  let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const show = () => {
    root.classList.toggle('still', !moving)
    root.classList.toggle('moving', moving)
    motion.textContent = moving ? motion.dataset.stop : motion.dataset.start
  }
  motion.addEventListener('click', () => {
    moving = !moving
    show()
  })
  show()
}

// The form appears only when the server is ready to deliver messages.
const form = document.querySelector('.letter')
if (form) {
  const status = form.querySelector('.form-status')
  const button = form.querySelector('button')
  const label = form.querySelector('.message-label')
  // Only an application has the questionnaire.
  const choose = () => {
    const { topic } = Object.fromEntries(new FormData(form))
    for (const part of form.querySelectorAll('.application')) part.hidden = part.disabled = topic !== 'application'
    form.elements.name.required = topic === 'application'
    label.textContent = label.dataset[topic]
    status.textContent = ''
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'topic') choose() })
  for (const link of document.querySelectorAll('[data-topic]')) {
    link.addEventListener('click', () => {
      form.querySelector(`[name=topic][value=${link.dataset.topic}]`).checked = true
      if (link.dataset.role) form.querySelector(`[name=roles][value=${link.dataset.role}]`).checked = true
      choose()
    })
  }
  // The browser may bring back what was chosen before.
  choose()
  fetch('/api/contact')
    .then((r) => r.json())
    .then((r) => { form.hidden = !r.ready })
    .catch(() => {})
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const data = new FormData(form)
    if (data.get('topic') === 'application' && !data.has('roles')) {
      status.textContent = form.dataset.noroles
      return
    }
    button.disabled = true
    status.textContent = form.dataset.sending
    let result = 'failed'
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(data), roles: data.getAll('roles'), language: root.lang }),
      })
      result = r.ok ? 'sent' : r.status === 422 ? 'invalid' : 'failed'
    } catch {}
    if (result === 'sent') {
      form.reset()
      choose()
    }
    status.textContent = form.dataset[result]
    button.disabled = false
  })
}
