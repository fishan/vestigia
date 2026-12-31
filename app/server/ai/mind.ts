import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { join } from 'node:path'
import { GEMMA_EARS, type AiConfig } from '../config.ts'

export type Turn = { role: 'user' | 'assistant'; content: string }
/** It has no tools and no memory. `answer` answers strictly in the given form; `next` goes on with a conversation. */
export type Mind = {
  name: string
  version: string
  answer(task: string, text: string, form: object, maxTokens: number): Promise<unknown>
  next(task: string, turns: Turn[], maxTokens: number, form?: object): Promise<string>
  /** Turns a phrase of at most 30 seconds, as a WAV file, into text. */
  hear?(wav: Buffer, language: string): Promise<string>
  /** Puts off falling asleep. False if it is asleep already. */
  stayAwake(): boolean
  rest(): void
}

const strictly = (form: object) => ({ temperature: 0.2, response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: form } } })

const IDLE_MS = 3 * 60_000
/** A long story takes minutes on a home computer. Nobody waits for it in front of the screen. */
const PATIENCE_MS = 20 * 60_000
const program = (c: AiConfig) => join(c.folder, 'llama', process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')
/** The better one first; the small one is for computers with little memory. See scripts/models.ts. */
const MODELS = [['gemma-4-e4b.gguf', 'Gemma-4-E4B-Q4_K_M'], ['text.gguf', 'Qwen3.5-2B-Q4_K_M']] as const
const found = (c: AiConfig) => MODELS.find(([file]) => existsSync(join(c.folder, file)))

export const hasMind = (c: AiConfig) => Boolean(c.textUrl) || (existsSync(program(c)) && Boolean(found(c)))

/** Two assistants on one computer, for trying and for real use, must not meet. */
const freePort = () => new Promise<number>((done, fail) => {
  const probe = createServer().once('error', fail).listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as AddressInfo
    probe.close(() => done(port))
  })
})

/** Any server with the common chat interface: our own one started here, or a stronger one at TEXT_MODEL_URL. */
export function localMind(c: AiConfig): Mind {
  let server: ChildProcess | undefined
  let idle: NodeJS.Timeout | undefined
  let awake = false
  let busy = 0
  let starting: Promise<void> | undefined
  let base = c.textUrl ?? ''
  let key = ''
  const [file, name] = found(c) ?? MODELS[1]
  const version = c.textUrl ? c.textModel : name

  function rest() {
    clearTimeout(idle)
    server?.kill()
    server = undefined
    awake = false
  }
  // A sleeping model frees the memory of a small computer.
  function sleepLater() {
    clearTimeout(idle)
    if (busy) return
    idle = setTimeout(rest, IDLE_MS)
    idle.unref()
  }
  function wake() {
    clearTimeout(idle)
    if (c.textUrl) return
    if (!server) starting = start()
    return starting
  }
  async function start() {
    const port = await freePort()
    base = `http://127.0.0.1:${port}`
    // Only this server may talk to it: a page open in a browser on the same computer, or another program, must not read a story from it.
    key = randomBytes(24).toString('base64url')
    const started = spawn(program(c), ['-m', join(c.folder, file), '--host', '127.0.0.1', '--port', String(port), '--no-slots', '--cors-origins', 'localhost', '-c', '8192', '-np', '1', '-t', String(c.threads), '--jinja', '--no-webui', '--reasoning-budget', '0', ...(c.gemmaListens ? ['--mmproj', join(c.folder, GEMMA_EARS)] : [])], {
      stdio: 'ignore', windowsHide: true,
      // Neither the keys of the server nor anything else from its settings: only the key for this one conversation.
      env: { LLAMA_API_KEY: key, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) },
    })
    server = started
    let gone = false
    started.once('error', () => { gone = true })
    started.once('exit', () => { gone = true; if (server === started) { server = undefined; awake = false } })
    for (const until = Date.now() + 120_000; Date.now() < until;) {
      if (gone) throw new Error('The text model did not start')
      if ((await fetch(`${base}/health`).catch(() => null))?.ok) return
      await new Promise((r) => setTimeout(r, 300))
    }
    rest()
    throw new Error('The text model takes too long to start')
  }

  async function say(messages: { role: string; content: string | object[] }[], settings: object) {
    busy++
    try {
      await wake()
      const reply = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(key && !c.textUrl ? { Authorization: `Bearer ${key}` } : {}) },
        signal: AbortSignal.timeout(PATIENCE_MS),
        body: JSON.stringify({ model: version, chat_template_kwargs: { enable_thinking: false }, messages, ...settings }),
      })
      if (!reply.ok) throw new Error(`The text model answered ${reply.status}`)
      awake = true
      const { choices } = (await reply.json()) as { choices: { message: { content: string | null } }[] }
      return choices[0]!.message.content ?? ''
    } finally {
      busy--
      sleepLater()
    }
  }

  return {
    name: c.textUrl ? 'server' : 'llama.cpp',
    version,
    rest,
    ...(c.gemmaListens ? { hear: (wav: Buffer, language: string) => say([{ role: 'user', content: [
      { type: 'text', text: `Transcribe the following speech segment in ${language} into ${language} text. Only output the transcription, with no newlines.` },
      { type: 'input_audio', input_audio: { data: wav.toString('base64'), format: 'wav' } },
    ] }], { temperature: 0, max_tokens: 400 }) } : {}),
    stayAwake() {
      if (awake) sleepLater()
      return awake
    },
    answer: async (task, text, form, maxTokens) => JSON.parse(await say([{ role: 'system', content: task }, { role: 'user', content: text }], { max_tokens: maxTokens, ...strictly(form) })),
    // The model remembers the beginning it has already read, so every next turn costs only the new words.
    next: (task, turns, maxTokens, form) => say([{ role: 'system', content: task }, ...turns], { temperature: 0.6, max_tokens: maxTokens, ...(form ? strictly(form) : {}) }),
  }
}
