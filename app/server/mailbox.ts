/**
 * One mailbox can be written in several ways. Gmail ignores dots and everything after a plus,
 * so those spellings must lead to the same account. Other services have their own rules, which we do not guess.
 */
export function mailbox(address: string): string {
  const lower = address.trim().toLowerCase()
  const at = lower.lastIndexOf('@')
  if (!['gmail.com', 'googlemail.com'].includes(lower.slice(at + 1))) return lower
  const name = lower.slice(0, at).split('+')[0]!.replaceAll('.', '')
  return name ? `${name}@gmail.com` : lower
}
