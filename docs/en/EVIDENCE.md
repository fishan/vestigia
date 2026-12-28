# Testimony and Reliability

Status: draft v0.1. The module itself comes after the MVP, but the data model must allow for it.

## Principle

The archive preserves testimony; it does not determine truth. The project shows what one person said, what another said, which documents exist, and when each testimony appeared. The reader draws the conclusion.

There is no division into "true" and "false." Every statement has a source, a type, and a degree of corroboration.

## Layers

| Layer | What is known |
|---|---|
| 1. A person said it | this author really made this recording at this time; its content is not claimed to be true |
| 2. Other testimonies | "I remember it differently" is kept alongside |
| 3. Documents | letters, photographs, archival records, newspapers |
| 4. Corroborated event | several independent sources agree |

The original versions remain at every layer.

## Types of statements

| Type | Example |
|---|---|
| Fact | "We lived in this house in 1974" |
| Memory | "I remember our house as very big" |
| Interpretation | "My father was an unhappy man" |
| Judgment | "He treated me unfairly" |
| Opinion | "I think he raised his children the wrong way" |

All types are valuable, but they must not be mixed together.

## Contradictions

Conflicting testimonies are marked "contradictory testimonies exist." No one is declared a liar.

The sequence is testimony → testimony in reply. The sequence "complaint → moderator → deletion" is not used for disputes about the past. The exception is the red line in [PRIVACY.md](PRIVACY.md).

## Origin of information within a recording

This is needed in the MVP. Each extracted piece of information stores:

- **source:** stated by the author or inferred by AI;
- **precision:** exact, approximate, or unknown;
- **confirmation by the author.**

Example: "I was about ten" is the author's statement; "1985–1986" is an AI inference with approximate precision. An assumption never silently becomes a fact.
