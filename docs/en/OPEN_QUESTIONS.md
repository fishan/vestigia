# Open Questions

These points are still undecided. Each question states the current default.

## Needed before coding begins

**1. Is the React, Express, MongoDB stack suitable?**
Default: yes.

**2. Which AI works by default?** It has been decided that AI is a replaceable module. An external service is easier to launch, but private memories go to another company. The project's own server keeps everything inside but needs computing power.
Default: open models on the project's own server (Parakeet v3 for speech, Gemma 4 E4B for text), and nothing is sent outside without separate consent. Speech is recognized in 25 European languages. For the others, such as Kazakh, Georgian, or Armenian, Gemma itself may listen: on small samples of read speech it got about 19 words in 100 wrong in Kazakh and 40 in Georgian, and on a developer's computer it needs 3 to 4 times as long as the speech itself. For now Norwegian and Kazakh can be switched on this way.

**3. Can a person choose not to keep the original recording?** Under principle P3, a processed version does not replace it, but nothing says whether a person can opt out of keeping the original.
Default: the original is always kept. A person can delete the entire memory.

## Needed by the relevant MVP stage

**4. Should a public memory show who liked it?** It is a sign of attention, but also a step toward competing for popularity. Among close people it is decided: a sign of warmth is seen only by the storyteller.
Default: views and saves, no likes.

**5. What does "family" mean in the MVP?** The access level exists, but the family archive is postponed.
Default: people who have accepted each other's invitation; for each memory its owner chooses who of them may listen.

**6. What remains after deletion?** The history of decisions is not destroyed, but people have a right to have their data erased.
Default: the recording is deleted completely; the votes and comments of a participant who has left remain without a name. Legal review is needed.

**7. How can "one person, one vote" be ensured?** Pseudonyms are allowed, but one person must not be able to hold hundreds of accounts.
Default: in the MVP, email confirmation and an `identity_status` field, without strong identity verification. Until it exists, votes on protected rules are advisory.

**8. Who enforces the red line, and does it apply to people's own stories?** Publishing medical information and children's data is forbidden, but people have the right to describe their own illness or childhood.
Default: the ban covers information about other people; a publication is hidden until an administrator reviews it, and the action is logged.

## Needed before the constitution is adopted

**9. Can the permanent principles be changed at all?** Options: never, or by 75–80% of votes in two rounds of voting with a delay between them.
Default: they cannot.

**10. Who adopts constitution v0.1 and amends it while there is no community?**
Default: the founder. When this period ends has yet to be defined.

**11. Are voting periods and procedures protected or ordinary rules?**
Default: protected; quotas and the interface are ordinary. Quorum percentages and the support threshold have not been approved either.

## Can be decided later

**12. What should the base quota be?**
Default: 10 GB, as a configurable parameter.

**13. Should people receive bonuses for consenting to AI training?** Consent given in exchange for a benefit may not count as freely given under the GDPR. Legal review is needed.
Default: a bonus only for publishing, none for consenting to training.

**14. Is training commercial models acceptable if the author agrees?** The project is non-profit, but partnerships would involve funding from AI companies.
Default: in the MVP, no materials are handed to anyone for training; the consent is only recorded.

**15. Can children register?**
Default: adults only.

**16. Which mention model comes first: A, B, or C?** They are described in [PRIVACY.md](PRIVACY.md).
Default: A.

**17. Should there be recordings that even the project cannot read?** Such recordings would be safer, but the assistant could not transcribe them on the server, and a lost key would mean a lost memory.
Default: not in the MVP. We say openly that the project technically can read recordings.

**18. How should [following and conversation](COMMUNITY.md) work?**
Default: off until the author turns it on; follower counts are not shown.

**19. How can a person without a phone, tablet, or computer tell their story?** Accounts without email already work: one button and a paper card. But some people have only an ordinary telephone. Possible ways: a phone number that people call to tell a story, and helpers in libraries, clubs, and social services.
Default: helpers with a tablet first; a phone number after the MVP, because calls cost money.

**20. What should be done with video?** Recording it already works but is turned off on the server. Vestigia is about a voice and a story, not one more place for videos: there are many of those. Video takes far more space, and it is hard to edit, for example to cut out pauses. It may become a paid feature, be developed further, or be dropped.
Default: turned off and hidden; the community decides. Videos recorded earlier stay available to their authors.
