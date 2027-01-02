import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api, ApiFailure, type User } from './api.ts'
import { adminTexts, type AdminText } from './adminText.ts'
import { copyText, Form, Problem } from './parts.tsx'
import type { Language, Text } from './text.ts'
import { Deck } from './voice.tsx'
import { Confirm, PROVIDER_NAMES, useGuarded } from './ways.tsx'

/** The operator panel, docs/en/ADMIN.md. The server never sends names, titles, or words here, so there is nothing to hide on this page. */
type Part = keyof AdminText['parts']
type P = { t: Text; a: AdminText; user: User; language: Language; onDecided: () => void }

const size = (a: AdminText, bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} ${a.units.GB}` : bytes >= 1024 ** 2 ? `${Math.round(bytes / 1024 ** 2)} ${a.units.MB}` : `${Math.round(bytes / 1024)} ${a.units.KB}`)
const hours = (a: AdminText, ms: number) => (ms >= 3_600_000 ? `${(ms / 3_600_000).toFixed(1)} ${a.units.hour}` : `${Math.round(ms / 60_000)} ${a.units.min}`)
const seconds = (a: AdminText, ms: number) => (ms >= 60_000 ? `${(ms / 60_000).toFixed(1)} ${a.units.min}` : `${(ms / 1000).toFixed(1)} ${a.units.sec}`)
const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(at))
const moment = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
const nameOf = (language: Language, code: string) => new Intl.DisplayNames([language], { type: 'language' }).of(code) ?? code

const Tile = ({ what, how, bad = false }: { what: string; how: ReactNode; bad?: boolean }) => <div className={bad ? 'tile bad' : 'tile'}><b>{how}</b><span>{what}</span></div>
const Lines = ({ items }: { items: [what: string, how: ReactNode][] }) => <dl className="lines">{items.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl>

/** Loads a part of the panel. If it has closed meanwhile, or the server wants to be sure who is here, it asks and goes on. */
function usePart<T>({ t, user }: P, path: string) {
  const [data, setData] = useState<T | null>(null)
  const guard = useGuarded(t)
  const enter = async <R,>(work: () => Promise<R>) => {
    try { return await work() } catch (e) {
      if (!(e instanceof ApiFailure) || e.code !== 'panel_closed') throw e
      await api('POST', '/admin/enter')
      return work()
    }
  }
  const load = useCallback(() => guard.run(async () => setData(await enter(() => api<T>('GET', path)))), [path])
  useEffect(() => { load() }, [load])
  const act = (work: () => Promise<void>) => guard.run(() => enter(work))
  const door = <>
    {guard.pending && <Confirm t={t} user={user} onDone={() => guard.run(guard.pending!.work)} onCancel={guard.forget} onLost={() => {}} />}
    <Problem>{guard.error}</Problem>
  </>
  return { data, setData, load, act, busy: guard.busy, door }
}

/** Nothing is done without a reason. */
function Because({ a, label, hint, usual = '', busy, danger = false, onDo, children }: { a: AdminText; label: string; hint: string; usual?: string; busy: boolean; danger?: boolean; onDo: (reason: string) => Promise<void> | void; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(usual)
  if (!open) return <button className="quiet" onClick={() => setOpen(true)}>{label}</button>
  return (
    <div className="panel because">
      <Form onSubmit={async () => { await onDo(reason); setOpen(false); setReason(usual) }}>
        <h3>{label}</h3>
        {children}
        <label>{a.reason}<input name="reason" required minLength={3} maxLength={300} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <p className="hint">{hint}</p>
        <p className="row"><button className={danger ? 'danger' : 'main'} disabled={busy}>{a.do}</button><button type="button" className="quiet pale" onClick={() => setOpen(false)}>{a.cancel}</button></p>
      </Form>
    </div>
  )
}

// ---- 1

type Health = {
  disk: { free: number; total: number | null; stops_below: number; state: 'good' | 'near' | 'stopped' }
  database_bytes: number; files_bytes: number
  second_copy: { on: boolean; copied: number; waiting: number; waiting_since: string | null; damaged: number; checked_at: string | null }
  erasures: { here: number; cloud: number }
  work: { queue: { kind: string; waiting: number; held: number }[]; failed: number; done: { kind: string; count: number; average_ms: number }[] }
  failures?: { id: string; kind: string; attempts: number; error: string; at: string }[]
  letters: { sent: number; failed: number }; knocks_failed: number; sign_in: { name: keyof typeof PROVIDER_NAMES; failed: number }[]
}
function HealthPart(p: P) {
  const { a, language } = p
  const { data: h, setData, load, act, busy, door } = usePart<Health>(p, '/admin/health')
  const x = a.health
  return (
    <>
      {door}
      {h && <>
        <section className={h.disk.state === 'good' ? 'panel state fine' : 'panel state'}>
          <h2>{x.disk}: {x.states[h.disk.state]}</h2>
          {h.disk.total && <meter min={0} max={h.disk.total} value={h.disk.total - h.disk.free} />}
          <p>{size(a, h.disk.free)} {a.free}{h.disk.total ? ` ${a.of} ${size(a, h.disk.total)}` : ''}. {x.stops} {size(a, h.disk.stops_below)}.</p>
        </section>
        <div className="tiles"><Tile what={x.database} how={size(a, h.database_bytes)} /><Tile what={x.files} how={size(a, h.files_bytes)} /></div>
        <section className="block"><h2>{x.copy}</h2>
          {h.second_copy.on ? <>
            <div className="tiles"><Tile what={x.copied} how={h.second_copy.copied} /><Tile what={x.waiting} how={h.second_copy.waiting} /><Tile what={x.damaged} how={h.second_copy.damaged} bad={h.second_copy.damaged > 0} /></div>
            <Lines items={[...(h.second_copy.waiting_since ? [[x.waiting, `${x.since} ${moment(language, h.second_copy.waiting_since)}`] as [string, string]] : []), [x.checked, h.second_copy.checked_at ? moment(language, h.second_copy.checked_at) : x.noCheck], [x.erasures, `${h.erasures.here} ${x.here}, ${h.erasures.cloud} ${x.cloud}`]]} />
          </> : <p className="problem">{x.off}</p>}
        </section>
        <section className="block"><h2>{x.work}</h2>
          {h.work.queue.length ? <Lines items={h.work.queue.map((q) => [x.kinds[q.kind] ?? q.kind, `${q.waiting}${q.held ? ` (${x.held}: ${q.held})` : ''}`])} /> : <p>{x.empty}.</p>}
          {h.work.done.length > 0 && <><h3>{x.did}</h3><Lines items={h.work.done.map((d) => [x.kinds[d.kind] ?? d.kind, `${d.count}, ${x.average} ${seconds(a, d.average_ms)}`])} /></>}
          <h3>{x.failed}: {h.work.failed}</h3>
          {h.failures && h.failures.length > 0 && <ul className="list">{h.failures.map((f) => (
            <li key={f.id} className="wraps"><span><b>{x.kinds[f.kind] ?? f.kind}</b><small>{f.error} · {x.attempts}: {f.attempts} · {moment(language, f.at)}</small><small className="id">{f.id}</small></span>
              <Because a={a} label={x.repeat} hint={a.reasonHint} usual={x.repeatWhy} busy={busy} onDo={(reason) => act(async () => setData(await api<Health>('POST', `/admin/work/${f.id}/repeat`, { reason })))} />
            </li>
          ))}</ul>}
        </section>
        <section className="block"><h2>{x.mail}</h2>
          <Lines items={[[x.letters, h.letters.sent], [x.lettersFailed, h.letters.failed], [x.knocks, h.knocks_failed], [x.signIn, h.sign_in.map((s) => `${PROVIDER_NAMES[s.name]} ${s.failed}`).join(', ') || a.none]]} />
        </section>
      </>}
      <p className="row"><button className="quiet" disabled={busy} onClick={load}>{a.refresh}</button></p>
    </>
  )
}

// ---- 2

type Given = { language: string; version: string; stories: number; voice_ms: number }[]
type Numbers = {
  people: { total: number; new_7: number; new_30: number; active_7: number; active_30: number; removed: number; ways: Record<string, number>; terms: { version: string | null; people: number }[] }
  volume: { stories: number; voice_ms: number; bytes: number; average_bytes: number; p95_bytes: number; grown_7: number; grown_30: number; languages: { language: string; stories: number; voice_ms: number }[] }
  family: { bonds: number; questions: number; answered: number; circles: number; keepers: number; exports: number }
  corpus: { science: Given; ai_training: Given }
}
function NumbersPart(p: P) {
  const { a, language } = p
  const { data: n, door } = usePart<Numbers>(p, '/admin/statistics')
  const x = a.numbers
  const given = (list: Given): ReactNode => (list.length ? list.map((g) => <span key={g.language + g.version} className="line-of">{nameOf(language, g.language)}: {g.stories}, {hours(a, g.voice_ms)} ({x.agreement} {g.version})</span>) : a.none)
  return (
    <>
      {door}
      {n && <>
        <section className="block"><h2>{x.people}</h2>
          <div className="tiles"><Tile what={x.total} how={n.people.total} /><Tile what={x.fresh} how={`${n.people.new_7} / ${n.people.new_30}`} /><Tile what={x.active} how={`${n.people.active_7} / ${n.people.active_30}`} /></div>
          <Lines items={[[x.removed, n.people.removed], [x.ways, Object.entries(n.people.ways).map(([k, v]) => <span key={k} className="line-of">{k === 'email' ? x.email : k === 'only_card' ? x.only_card : PROVIDER_NAMES[k as 'google'] ?? k}: {v}</span>)], [x.terms, n.people.terms.map((v) => <span key={String(v.version)} className="line-of">{v.version ?? x.noTerms}: {v.people}</span>)]]} />
        </section>
        <section className="block"><h2>{x.volume}</h2>
          <div className="tiles"><Tile what={x.stories} how={n.volume.stories} /><Tile what={x.voice} how={hours(a, n.volume.voice_ms)} /><Tile what={x.space} how={size(a, n.volume.bytes)} /></div>
          <Lines items={[[x.average, size(a, n.volume.average_bytes)], [x.p95, size(a, n.volume.p95_bytes)], [x.grown, `${size(a, n.volume.grown_7)} / ${size(a, n.volume.grown_30)}`], [x.languages, n.volume.languages.length ? n.volume.languages.map((l) => <span key={l.language} className="line-of">{nameOf(language, l.language)}: {l.stories}, {hours(a, l.voice_ms)}</span>) : a.none]]} />
        </section>
        <section className="block"><h2>{x.family}</h2>
          <Lines items={[[x.bonds, n.family.bonds], [x.questions, `${n.family.questions}${n.family.questions ? `, ${x.answered} ${Math.round((n.family.answered / n.family.questions) * 100)}%` : ''}`], [x.circles, n.family.circles], [x.keepers, n.family.keepers], [x.exports, n.family.exports]]} />
        </section>
        <section className="block"><h2>{x.corpus}</h2><Lines items={[[x.science, given(n.corpus.science)], [x.ai_training, given(n.corpus.ai_training)]]} /></section>
      </>}
    </>
  )
}

// ---- 3

type Invites = { link?: string; items: { id: string; note: string; state: 'waiting' | 'used' | 'expired' | 'revoked'; at: string; expires_at: string }[] }
function InvitesBlock(p: P) {
  const { a, language } = p
  const { data, setData, act, busy, door } = usePart<Invites>(p, '/admin/invites')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState(false)
  const x = a.people
  return (
    <section className="block"><h2>{x.invites}</h2><p>{x.invitesLead}</p>
      <Form onSubmit={() => act(async () => { setCopied(false); setData(await api<Invites>('POST', '/admin/invites', { note })); setNote('') })}>
        <label>{x.note}<input name="note" required minLength={3} maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button className="main" disabled={busy}>{x.issue}</button>
      </Form>
      {door}
      {data?.link && <div className="panel" role="status"><p>{x.link}</p><p className="address">{data.link}</p><button className="quiet pale" onClick={() => act(async () => { await copyText(data.link!); setCopied(true) })}>{copied ? x.copied : x.copy}</button></div>}
      <ul className="list">{data?.items.map((i) => (
        <li key={i.id} className="wraps"><span><b>{i.note}</b><small>{x.states[i.state]}{i.state === 'waiting' && ` ${x.until} ${day(language, i.expires_at)}`} · {day(language, i.at)}</small></span>
          {i.state === 'waiting' && <Because a={a} label={x.revoke} hint={a.reasonStaff} busy={busy} onDo={(reason) => act(async () => setData(await api<Invites>('DELETE', `/admin/invites/${i.id}`, { reason })))} />}
        </li>
      ))}</ul>
    </section>
  )
}

type Account = { id: string; created_at: string; role: 'participant' | 'moderator' | 'admin'; tester: boolean; death_status: 'ALIVE' | 'DEATH_REPORTED' | 'DEATH_VERIFIED'; used_bytes: number; quota_bytes: number; stories: number; fair_use: 'usual' | 'later' | 'paused'; paused: boolean; blocked: boolean; second_copy: { recordings: number; copied: number } }
type Signals = { people: { user_id: string; sent: number; dropped: number; full_days: number }[]; refused: { what: string; count: number }[] }
function PeoplePart(p: P) {
  const { a, user, language } = p
  const { data: signals, act, busy, door } = usePart<Signals>(p, '/admin/signals')
  const [query, setQuery] = useState('')
  const [one, setOne] = useState<Account | null>(null)
  const [quota, setQuota] = useState('')
  const [done, setDone] = useState(false)
  const x = a.people
  const show = (account: Account) => { setOne(account); setQuota(String(Math.round((account.quota_bytes / 1024 ** 3) * 10) / 10)) }
  const find = (what: string) => act(async () => { setDone(false); setOne(null); show((await api<{ account: Account }>('POST', '/admin/accounts/find', what.includes('@') ? { email: what.trim() } : { id: what.trim() })).account) })
  const change = (what: string, body: object) => (reason: string) => act(async () => { show((await api<{ account: Account }>('PUT', `/admin/accounts/${one!.id}/${what}`, { ...body, reason })).account); setDone(true) })
  const mayChange = one && one.id !== user.id && one.role !== 'admin'
  const button = { a, busy, hint: a.reasonHint }
  return (
    <>
      <section className="block"><h2>{x.find}</h2><p>{x.findLead}</p>
        <Form onSubmit={() => find(query)}>
          <label>{x.query}<input name="query" required maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <button className="main" disabled={busy}>{x.search}</button>
        </Form>
        {door}
        {one && <div className="account">
          {one.blocked && <p className="problem">{x.isBlocked}</p>}
          {one.paused && <p className="problem">{x.isPaused}.</p>}
          {done && <p className="good" role="status">{a.done}</p>}
          <Lines items={[['ID', <span className="id">{one.id}</span>], [x.created, day(language, one.created_at)], [x.role, x.roles[one.role]], [x.tester, one.tester ? x.testerYes : x.testerNo], [x.space, `${size(a, one.used_bytes)} ${a.of} ${size(a, one.quota_bytes)}`], [x.stories, one.stories], [x.copy2, `${one.second_copy.copied} ${a.of} ${one.second_copy.recordings}`], [x.fair, x.paces[one.fair_use]], [x.death, x.deaths[one.death_status]]]} />
          <div className="row acts" key={one.id}>
            <Because {...button} label={x.change} onDo={change('quota', { quota_bytes: Math.round(Number(quota) * 1024 ** 3) })}>
              <label>{x.quota}<input name="quota" type="number" min={0} max={10_000} step="0.1" required value={quota} onChange={(e) => setQuota(e.target.value)} /></label>
            </Because>
            <Because {...button} label={one.tester ? x.noTester : x.makeTester} onDo={change('tester', { tester: !one.tester })} />
            <Because {...button} label={one.paused ? x.resume : x.pause} onDo={change('pause', { paused: !one.paused })} />
            {mayChange && <Because {...button} label={one.role === 'moderator' ? x.noChecker : x.makeChecker} onDo={change('role', { role: one.role === 'moderator' ? 'participant' : 'moderator' })} />}
            {mayChange && <Because {...button} danger={!one.blocked} label={one.blocked ? x.unblock : x.block} onDo={change('block', { blocked: !one.blocked })} />}
          </div>
        </div>}
      </section>
      <InvitesBlock {...p} />
      <section className="block"><h2>{x.signals}</h2>
        {signals && !signals.people.length && <p>{x.quiet}</p>}
        <ul className="list">{signals?.people.map((s) => <li key={s.user_id} className="wraps"><span><span className="id">{s.user_id}</span><small>{x.sent}: {size(a, s.sent)} · {x.dropped}: {size(a, s.dropped)} · {x.full}: {s.full_days}</small></span><button className="quiet" disabled={busy} onClick={() => { setQuery(s.user_id); scrollTo(0, 0); find(s.user_id) }}>{x.open}</button></li>)}</ul>
        {signals && signals.refused.length > 0 && <><h3>{x.refused}</h3><Lines items={signals.refused.map((r) => [r.what, r.count])} /></>}
      </section>
    </>
  )
}

// ---- 3b. Closed-test anonymous feedback, published proposals, and in-app tester notices

type AdminBoard = {
  feedback: { id: string; kind: 'bug' | 'idea'; text: string; place: string; device: 'phone' | 'desktop'; status: 'new' | 'done' | 'promoted'; voice: { duration_ms: number } | null; at: string }[]
  ideas: { id: string; title: string; description: string; status: 'open' | 'working' | 'done'; votes: number; at: string }[]
  notices: { id: string; text: string; at: string }[]
  open_count: number
}

function FeedbackPart(p: P) {
  const { a, t, language } = p
  const { data, setData, load, act, busy, door } = usePart<AdminBoard>(p, '/admin/feedback')
  const [promoting, setPromoting] = useState<{ id?: string; title: string; description: string } | null>(null)
  const [noticeText, setNoticeText] = useState('')
  const x = a.feedback

  const publish = () => act(async () => {
    if (!promoting?.title.trim()) return
    setData(await api<AdminBoard>('POST', '/admin/ideas', {
      title: promoting.title.trim(),
      description: promoting.description.trim(),
      ...(promoting.id ? { feedback_id: promoting.id } : {}),
    }))
    setPromoting(null)
  })

  const sendNotice = () => act(async () => {
    if (noticeText.trim().length < 3) return
    setData(await api<AdminBoard>('POST', '/admin/tester/notices', { text: noticeText.trim() }))
    setNoticeText('')
  })

  return (
    <div className="page-blocks">
      {door}
      <section className="page-block">
        <h2>{x.inboxTitle}{data && data.open_count > 0 ? ` (${data.open_count})` : ''}</h2>
        {data?.feedback.length === 0 && <p>{x.inboxEmpty}</p>}
        <ul className="list">
          {data?.feedback.map((f) => (
            <li key={f.id} className="wraps">
              <span>
                <b>{x.kinds[f.kind]} · {x.statuses[f.status]}</b>
                <span className="said">{f.text}</span>
                {f.voice && <Deck t={t} src={`/api/v1/admin/feedback/${f.id}/voice`} ms={f.voice.duration_ms} />}
                <small>{x.page}: #{f.place} · {x.devices[f.device]} · {moment(language, f.at)}</small>
              </span>
              <span className="row tight">
                {f.status !== 'promoted' && (
                  <button type="button" className="quiet" disabled={busy} onClick={() => setPromoting({ id: f.id, title: f.text.slice(0, 80), description: f.text })}>{x.promote}</button>
                )}
                <button type="button" className="quiet" disabled={busy} onClick={() => act(async () => setData(await api<AdminBoard>('PUT', `/admin/feedback/${f.id}`, { status: f.status === 'done' ? 'new' : 'done' })))}>
                  {f.status === 'done' ? x.reopen : x.markDone}
                </button>
                <button type="button" className="link" disabled={busy} onClick={() => act(async () => setData(await api<AdminBoard>('DELETE', `/admin/feedback/${f.id}`)))}>{x.remove}</button>
              </span>
            </li>
          ))}
        </ul>
        <p className="row" style={{ marginBottom: 0 }}><button type="button" className="quiet" disabled={busy} onClick={load}>{a.refresh}</button></p>
      </section>

      <section className="page-block">
        <h2>{x.ideasTitle}</h2>
        <p>{x.ideasLead}</p>
        {promoting ? (
          <div className="panel">
            <Form onSubmit={publish}>
              <label>{x.ideaTitle}<input required minLength={3} maxLength={160} value={promoting.title} onChange={(e) => setPromoting({ ...promoting, title: e.target.value })} /></label>
              <label>{x.ideaDesc}<textarea rows={3} maxLength={1000} value={promoting.description} onChange={(e) => setPromoting({ ...promoting, description: e.target.value })} /></label>
              <p className="row" style={{ marginBottom: 0 }}>
                <button className="main" disabled={busy}>{x.publish}</button>
                <button type="button" className="quiet pale" onClick={() => setPromoting(null)}>{a.cancel}</button>
              </p>
            </Form>
          </div>
        ) : (
          <p><button type="button" className="main" onClick={() => setPromoting({ title: '', description: '' })}>{x.addIdea}</button></p>
        )}
        <ul className="list">
          {data?.ideas.map((item) => (
            <li key={item.id} className="wraps">
              <span>
                <b>{item.title}</b>
                {item.description && <small>{item.description}</small>}
                <small>{x.votes}: <b>{item.votes}</b> · {t.feedback.statuses[item.status]} · {day(language, item.at)}</small>
              </span>
              <span className="row tight">
                {(['open', 'working', 'done'] as const).map((st) => (
                  item.status !== st && (
                    <button key={st} type="button" className="quiet" disabled={busy} onClick={() => act(async () => setData(await api<AdminBoard>('PUT', `/admin/ideas/${item.id}`, { status: st })))}>
                      {t.feedback.statuses[st]}
                    </button>
                  )
                ))}
                <button type="button" className="link" disabled={busy} onClick={() => act(async () => setData(await api<AdminBoard>('DELETE', `/admin/ideas/${item.id}`)))}>{x.remove}</button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="page-block">
        <h2>{x.noticesTitle}</h2>
        <p>{x.noticesLead}</p>
        <Form onSubmit={sendNotice}>
          <label>{x.noticeText}<textarea required minLength={3} maxLength={1000} rows={2} value={noticeText} onChange={(e) => setNoticeText(e.target.value)} /></label>
          <p className="row"><button className="main" disabled={busy || noticeText.trim().length < 3}>{x.sendNotice}</button></p>
        </Form>
        {data?.notices.length === 0 && <p>{x.noticesEmpty}</p>}
        <ul className="list">
          {data?.notices.map((n) => (
            <li key={n.id} className="wraps">
              <span><span className="said">{n.text}</span><small>{moment(language, n.at)}</small></span>
              <button type="button" className="link" disabled={busy} onClick={() => act(async () => setData(await api<AdminBoard>('DELETE', `/admin/tester/notices/${n.id}`)))}>{x.remove}</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// ---- 4

type Report = { id: string; status: 'open' | 'verified'; at: string; from: string; days_left: number; reminders: number; document: { at: string; mime: string } | null; checks: number; mine: boolean }
type Seen = { url: string; sha256: string; person: string }
function OneReport({ a, language, report: r, busy, act, onChange }: P & { report: Report; busy: boolean; act: (work: () => Promise<void>) => Promise<void>; onChange: (items: Report[]) => void }) {
  const [seen, setSeen] = useState<Seen | null>(null)
  useEffect(() => () => { if (seen) URL.revokeObjectURL(seen.url) }, [seen])
  const x = a.deaths
  // The picture is loaded together with its hash, so that people agree with exactly what they have seen.
  const look = () => act(async () => {
    const reply = await fetch(`/api/v1/admin/deaths/${r.id}/document`)
    if (!reply.ok) throw new ApiFailure(((await reply.json().catch(() => null)) as { error?: { code?: string } } | null)?.error?.code ?? 'not_found')
    setSeen({ url: URL.createObjectURL(await reply.blob()), sha256: reply.headers.get('X-Document') ?? '', person: decodeURIComponent(reply.headers.get('X-Person') ?? '') })
  })
  const decide = (good: boolean) => (reason: string) => act(async () => { onChange((await api<{ items: Report[] }>('POST', `/admin/deaths/${r.id}`, { good, sha256: seen!.sha256, reason })).items); setSeen(null) })
  return (
    <li className="check">
      <h3>{x.report} · {day(language, r.at)}</h3>
      <Lines items={[['ID', <span className="id">{r.id}</span>], [x.reminders, r.reminders], [x.checks, `${r.checks} / 2`]]} />
      {r.status === 'verified' ? <p className="good">{x.verified}.</p> : <>
        {r.days_left > 0 && <p><b>{r.days_left}</b> {x.days}.</p>}
        {!r.document ? <p>{x.noDocument}.</p> : r.days_left > 0 ? <p>{x.opens} {day(language, r.from).replace(/\.?$/, '.')}</p> : r.mine && !seen ? <p>{x.mine}</p> : null}
        {r.document && r.days_left === 0 && !seen && <button className="quiet" disabled={busy} onClick={look}>{x.look}</button>}
        {seen && <div>
          <p>{x.person}: <b>{seen.person}</b></p>
          {r.document?.mime === 'application/pdf' ? <p><a className="quiet button" href={seen.url} download="document.pdf">{x.save}</a></p> : <img src={seen.url} alt={x.documentName} />}
          <div className="row acts">
            {!r.mine && <Because a={a} busy={busy} hint={a.reasonHint} label={x.good} usual={x.goodWhy} onDo={decide(true)} />}
            <Because a={a} busy={busy} hint={a.reasonHint} label={x.bad} danger onDo={decide(false)} />
          </div>
        </div>}
      </>}
    </li>
  )
}
function DeathsPart(p: P) {
  const { data, setData, act, busy, door } = usePart<{ items: Report[] }>(p, '/admin/deaths')
  return (
    <>
      <p>{p.a.deaths.lead}</p>
      {door}
      {data?.items.length === 0 && <p>{p.a.deaths.none}</p>}
      <ul className="list">{data?.items.map((r) => <OneReport key={r.id} {...p} report={r} busy={busy} act={act} onChange={(items) => { setData({ items }); p.onDecided() }} />)}</ul>
    </>
  )
}

// ---- 5

type Line = { seq: number; at: string; type: string; by: string | null; mine: boolean; user_id: string; data: { reason?: string; role?: 'participant' | 'moderator' | 'admin'; quota_bytes?: number; device?: string } }
type Log = { items: Line[]; next_cursor: number | null; damaged_at?: number | null }
function JournalPart(p: P) {
  const { a, language } = p
  const { data, setData, act, busy, door } = usePart<Log>(p, '/admin/journal')
  const x = a.journal
  const more = () => act(async () => { const next = await api<Log>('GET', `/admin/journal?cursor=${data!.next_cursor}`); setData({ ...data!, items: [...data!.items, ...next.items], next_cursor: next.next_cursor }) })
  const detail = (e: Line) => [e.data.device, e.data.role && a.people.roles[e.data.role], e.data.quota_bytes !== undefined && size(a, e.data.quota_bytes), e.data.reason].filter(Boolean).join(' · ')
  return (
    <>
      {door}
      {data && (data.damaged_at ? <p className="problem" role="alert">{x.broken} {data.damaged_at}.</p> : <p className="good">{x.whole}</p>)}
      <ol className="list">{data?.items.map((e) => (
        <li key={e.seq}><span><b>{x.types[e.type] ?? e.type}</b>{detail(e) && `: ${detail(e)}`}<small>{e.seq}. {moment(language, e.at)} · {e.by === null ? x.server : e.mine ? x.you : <span className="id">{e.by}</span>}{e.user_id !== e.by && <> · {x.about} <span className="id">{e.user_id}</span></>}</small></span></li>
      ))}</ol>
      {data?.next_cursor && <button className="quiet" disabled={busy} onClick={more}>{x.more}</button>}
    </>
  )
}

const PARTS: Record<Part, (p: P) => ReactNode> = { health: HealthPart, statistics: NumbersPart, people: PeoplePart, feedback: FeedbackPart, deaths: DeathsPart, journal: JournalPart }

export default function AdminPage({ t, user, language, part, waiting, onDecided }: { t: Text; user: User; language: Language; part: string; waiting: number; onDecided: () => void }) {
  const a = adminTexts[language]
  const mine: Part[] = user.features.panel === 'admin' ? ['health', 'statistics', 'people', 'feedback', 'deaths', 'journal'] : ['health', 'deaths']
  const now = mine.find((x) => x === part) ?? 'health'
  const Shown = PARTS[now]
  return (
    <>
      <h1>{a.title}</h1>
      <p>{a.lead} {a.closed}</p>
      <nav className="parts" aria-label={a.title}>{mine.map((x) => <a key={x} className="quiet button" href={`#/admin/${x}`} aria-current={x === now ? 'page' : undefined}>{a.parts[x]}{x === 'deaths' && waiting > 0 && <span className="count">{waiting}</span>}</a>)}</nav>
      <Shown key={now} t={t} a={a} user={user} language={language} onDecided={onDecided} />
    </>
  )
}
