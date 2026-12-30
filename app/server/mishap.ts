import { ZodError } from 'zod'

/**
 * What the technical log may say about a failure. Some messages quote what they stumbled over: a piece of a story that a model
 * has written, or the address of a person that the database already knows. Of those only the kind is kept.
 * Our own messages and those of the system are written whole: they hold nothing but names of parts, codes, and identifiers.
 */
export function mishap(error: unknown, place = false) {
  if (!(error instanceof Error)) return 'unknown error'
  const { code, codeName } = error as { code?: unknown; codeName?: unknown }
  const said = error instanceof ZodError ? `unexpected answer: ${[...new Set(error.issues.map((i) => i.path.filter((p) => typeof p === 'number' || /^\w+$/.test(String(p))).join('.') || i.code))].join(', ')}`
    : error instanceof SyntaxError || /^Mongo(Server|BulkWrite|WriteConcern)Error$/.test(error.name) ? [error.name, codeName, code].filter(Boolean).join(' ')
      : error.message
  // The first lines of a stack repeat the message.
  const lines = place ? (error.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l)) : []
  return [said, ...lines].join('\n')
}
