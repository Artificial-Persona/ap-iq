# Incident sync after INC-212 — 2026-11-19

Attendees: Engineering Manager, Tech Lead, Platform Engineer, Customer Support Lead, Payments Specialist

## Status

- Checkout restored the same morning; failed webhooks replayed.
- Support backlog from the outage cleared by end of day.
- Payments provider confirmed no issue on their side.

## Discussion

- Certificates created by hand are not tracked anywhere. Platform will inventory all certificates.
- Support asked for a status page banner during checkout incidents.
- Payments Specialist wants to know about outages within 10 minutes to warn the provider about webhook retries.

## Decisions

- All certificates move to automated renewal by end of December.
- On-call adds the Payments Specialist to SEV1 checkout incidents.

## Action items

- Platform Engineer: certificate inventory and automated renewal.
- Engineering Manager: schedule the postmortem write-up.
- Customer Support Lead: draft the status banner text.
