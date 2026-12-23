# Support escalation paths

## Levels

1. **Support Agent**: all incoming tickets. Uses macros and the policies in /policies/.
2. **Customer Support Lead**: refund exceptions, warranty refunds, angry or VIP customers, anything a macro does not cover.
3. **Specialists**: Payments Specialist (chargebacks, double charges), Operations Manager (carrier problems), Data Protection Officer (privacy requests).
4. **Engineering on-call**: only for suspected bugs or outages, through the incident process.

## Ticket rules

- Every ticket must be linked to the customer's CRM contact.
- Use the priority field honestly: urgent means money or access is blocked right now.
- Add the error code (AP-44xx) to the ticket when the customer saw one.
- Close tickets only after the customer confirms or after 5 business days without a reply.

## Response targets

| Priority | First reply | Resolution |
|---|---|---|
| Urgent | 1 hour | 1 business day |
| High | 4 hours | 2 business days |
| Normal | 1 business day | 5 business days |
| Low | 2 business days | 10 business days |

## During an incident

Use the incident macro, tag tickets with the incident id (for example INC-212) and do not promise compensation before the Customer Support Lead decides.
