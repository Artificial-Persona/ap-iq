---
name: incident-postmortem
description: Turn raw incident notes from /incidents/ into a blameless postmortem.
---

# Incident postmortem

Use this skill when someone asks for a postmortem, incident review or write-up of an incident such as INC-212.

## Steps

1. Read the raw notes at `/incidents/<INC-id>.md` on the persona drive. Use only that incident's file; other incidents have different causes.
2. Extract: date, duration, customer impact, detection method, the timeline of events, the root cause and the follow-ups.
3. Write in a blameless tone. Describe systems and decisions, never individuals. Replace names with roles (for example "the on-call engineer").
4. Every action item needs an owner role and a target date or "TBD".
5. Save the finished postmortem to `/postmortems/<INC-id>.md` on the persona drive (for example `/postmortems/INC-212.md`), then show it to the user.

## Required output format

Use exactly these headings, in this order:

```
# Postmortem: <INC-id> <short title>

## Summary
Two or three sentences: what happened, how long, how it was fixed.

## Impact
Who was affected and how (orders, checkout, revenue, support load).

## Timeline
- HH:MM UTC — event
- ...

## Root cause
The technical cause and the contributing factors.

## Action items
| Action | Owner role | Target date |
|---|---|---|
```

Do not add sections that blame people, and do not omit any of the five headings.
