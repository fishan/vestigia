# Vestigia

**English** · [Русский](README.ru.md)

*Archivum Memoriae Humanae*: an archive of human memory.

> Every life leaves a trace.

Vestigia is an open, private project for preserving human memory — built for family and legacy. People record their memories in their own voice, keep the original, share chosen stories only with close people, and decide whether an individual story may be contributed to science or AI training. AI helps them tell and organize the story but never becomes its author. The archive and data are non-profit and always exportable, while operations and optional convenience features are funded sustainably through transparent paid plans.

It is not a social network, a public broadcasting platform, a cloud drive, or a mandatory data collection effort for AI.

**Status:** MVP complete; closed trial active. Voice recording (with one-button quick start and pause-safe chunked upload), built-in AI assistant, timeline of life, interactive family tree (with photos, toggleable family layers, PNG export, and temporary read-only links), shared family memories, collections, questions between close people, profile photo gallery, 6 accessibility themes, 7 fonts, posthumous wishes, cloud backup, and full offline ZIP export are all implemented and verified (see the [roadmap](docs/en/ROADMAP.md)). Public sign-up will open after legal review and multi-language app translation.

## Documents

| Document | What it covers |
|---|---|
| [Manifesto](docs/en/MANIFESTO.md) | why the project exists |
| [Constitution](docs/en/CONSTITUTION.md) | what cannot be changed, and what a vote can change |
| [MVP](docs/en/MVP_SPEC.md) | scope of the first version, main flow, screens |
| [Roadmap](docs/en/ROADMAP.md) | stages and their status |
| [Architecture](docs/en/ARCHITECTURE.md) | modules, entities, events, threats |
| [Data model](docs/en/DATA_MODEL.md) | database schemas, encryption, deletion |
| [API](docs/en/API.md) | requests, access rules, errors |
| [Threat model](docs/en/THREAT_MODEL.md) | what can go wrong and how we protect against it |
| [Governance](docs/en/GOVERNANCE.md) | initiatives, voting, quorum, decision modes |
| [Access and mentions](docs/en/PRIVACY.md) | access levels, consents, other people in stories |
| [Testimony](docs/en/EVIDENCE.md) | reliability and contradictions |
| [The role of AI](docs/en/AI_POLICY.md) | recording assistant, limits, partnerships |
| [Preservation](docs/en/PRESERVATION.md) | originals, copies, quotas, export |
| [Bringing the archive back](docs/en/RESTORE.md) | what to do if the computer with the archive breaks |
| [A plan for a leak](docs/en/INCIDENT.md) | what to turn off, which keys to change, whom to tell and when |
| [Death and legacy](docs/en/DEATH_AND_LEGACY.md) | verifying a death, executors |
| [Organization and funding](docs/en/FUNDING.md) | foundation, donations, reporting |
| [Terms of use](docs/en/TERMS.md) | rules for using the service |
| [Data contribution agreement](docs/en/DATA_AGREEMENT.md) | terms for the "for science" and "for AI" checkboxes |
| [Operator panel](docs/en/ADMIN.md) | "blind admin": server health, quotas, audit |
| [Following and conversation](docs/en/COMMUNITY.md) | an optional module for later |
| [Decision log](docs/en/DECISIONS.md) | what has been decided |
| [Open questions](docs/en/OPEN_QUESTIONS.md) | what is undecided, and the current defaults |

The documents are maintained in English and Russian. If they differ, the English version prevails.

## Development

You need Node.js 24 or later and MongoDB 8. If `mongod` is not found automatically, set the `MONGOD` variable to its path.

```sh
cd app
npm install
npm run dev      # opens http://localhost:5173; sign-in codes are printed in the terminal
                 # it also prints an https address for a phone in the same network
npm run models   # once, about 5.8 GB (2.1 GB with SMALL=1): the assistant's models, which work without the internet
npm run live     # the application for real people through Cloudflare Tunnel, apart from development
npm test         # server tests with a temporary database
npm run check    # types
```

`npm run live` has its own database in `app/.data/live` and its own keys in `app/.env.live`. Keep a copy of the keys elsewhere: without them the recordings cannot be opened. New people come only by invitation; the link for the first one is printed in the terminal. While it is running, `npm run operator -- you@example.com` opens the [operator panel](docs/en/ADMIN.md) to that account. Another address can be set in `LIVE_ORIGIN`, and its domain must be on Cloudflare.

The development database is kept in `app/.data`. To turn on sign-in with Google, Microsoft, Facebook, Telegram, or Yahoo, copy `app/.env.example` to `app/.env` and fill it in. The website is in `site/`, the application in `app/`.

## Support

Donations are voluntary and go to servers, backup copies, and development. They give no rights to other people's recordings and no power over the archive. [Where the money goes](https://vestigia.men/money/)

<p>
  <a href="https://buymeacoffee.com/fishan" target="_blank">
    <img src="https://img.shields.io/badge/Buy_Me_A_Coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black" alt="Buy Me A Coffee" />
  </a>
  <a href="https://www.patreon.com/AleksFishan" target="_blank">
    <img src="https://img.shields.io/badge/Patreon-F96854?style=for-the-badge&logo=patreon&logoColor=white" alt="Patreon" />
  </a>
  <a href="https://www.paypal.com/paypalme/aleksfishan" target="_blank">
    <img src="https://img.shields.io/badge/PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="PayPal" />
  </a>
</p>

## Contact

- Website: [vestigia.men](https://vestigia.men)
- Email: [vestigia.men@gmail.com](mailto:vestigia.men@gmail.com)

## License

[GNU AGPL-3.0](LICENSE). The license covers the code and documents in this repository. It does not cover people's memories, which belong to their authors.
