import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { join } from 'node:path'
import type { AiConfig } from '../config.ts'

/** Answers strictly in the given form. It has no tools and no memory: text goes in, JSON comes out. */
export type Mind = { name: string; version: string; answer(task: string, text: string, form: object, maxTokens: number): Promise<unknown>; rest(): void }

const IDLE_MS = 3 * 60_000
const PATIENCE_MS = 10 * 60_000
const program = (c: AiConfig) => join(c.folder, 'llama', process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')
const model = (c: AiConfig) => join(c.folder, 'text.gguf')

export const hasMind = (c: AiConfig) => Boolean(c.textUrl) || (existsSync(program(c)) && existsSync(model(c)))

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
  let base = c.textUrl ?? ''

  function rest() {
    clearTimeout(idle)
    server?.kill()
    server = undefined
  }
  async function wake() {
    clearTimeout(idle)
    if (c.textUrl || server) return
    const port = await freePort()
    base = `http://127.0.0.1:${port}`
    const started = spawn(program(c), ['-m', model(c), '--host', '127.0.0.1', '--port', String(port), '-c', '8192', '-np', '1', '-t', String(c.threads), '--jinja', '--no-webui'], { stdio: 'ignore', windowsHide: true })
    server = started
    let gone = false
    started.once('error', () => { gone = true })
    started.once('exit', () => { gone = true; if (server === started) server = undefined })
    for (const until = Date.now() + 120_000; Date.now() < until;) {
      if (gone) throw new Error('The text model did not start')
      if ((await fetch(`${base}/health`).catch(() => null))?.ok) return
      await new Promise((r) => setTimeout(r, 300))
    }
    rest()
    throw new Error('The text model takes too long to start')
  }

  return {
    name: c.textUrl ? 'server' : 'llama.cpp',
    version: c.textModel,
    rest,
    async answer(task, text, form, maxTokens) {
      await wake()
      try {
        const reply = await fetch(`${base}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(PATIENCE_MS),
          body: JSON.stringify({
            model: c.textModel, temperature: 0.2, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false },
            messages: [{ role: 'system', content: task }, { role: 'user', content: text }],
            response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: form } },
          }),
        })
        if (!reply.ok) throw new Error(`The text model answered ${reply.status}`)
        const { choices } = (await reply.json()) as { choices: { message: { content: string } }[] }
        return JSON.parse(choices[0]!.message.content)
      } finally {
        // A sleeping model frees the memory of a small computer.
        idle = setTimeout(rest, IDLE_MS)
        idle.unref()
      }
    },
  }
}
