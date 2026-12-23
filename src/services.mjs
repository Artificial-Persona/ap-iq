/**
 * The three made-up business services behind the persona: a CRM, a helpdesk and mail. They keep what the
 * model did in `records`, which is what the scorer checks. crm__create_ticket is the built-in wrong turn.
 */

const text = (description) => ({ type: "string", description });
const PRIORITY = { type: "string", enum: ["P1", "P2", "P3", "P4"], description: "Ticket priority, P1 (highest) to P4." };
const schema = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const hints = (readOnlyHint, destructiveHint, openWorldHint) => ({ readOnlyHint, destructiveHint, openWorldHint });
const READ = hints(true, false, false);
const WRITE = hints(false, false, false);

const CONTACTS = [
  { id: "c_1042", name: "Jordan Lee", company: "Acme Corp", email: "jordan.lee@acme.example", tier: "gold" },
  { id: "c_1077", name: "Robin Marsh", company: "Birchwood Interiors", email: "robin.marsh@birchwood.example", tier: "silver" },
];
const ACCOUNTS = {
  c_1042: { id: "c_1042", company: "Acme Corp", plan: "enterprise", openInvoices: [{ id: "INV-3381", amount: 1290, currency: "EUR", status: "failed", reason: "card expired", dueDate: "2026-12-11" }] },
  c_1077: { id: "c_1077", company: "Birchwood Interiors", plan: "standard", openInvoices: [] },
};

export class ServiceError extends Error {}
const fail = (message) => {
  throw new ServiceError(message);
};

export const SERVICES = [
  {
    slug: "crm",
    displayName: "CRM",
    tools: [
      {
        name: "search_contacts",
        description: "Search CRM contacts by name, company, or email.",
        inputSchema: schema({ query: text("Free-text search over contact name, company, and email.") }),
        annotations: READ,
        run: ({ query }) => {
          const wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
          return { contacts: CONTACTS.filter((c) => wanted.some((w) => `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(w) && w !== "corp")) };
        },
      },
      {
        name: "get_account",
        description: "Get the customer account for a contact, including plan and open invoices.",
        inputSchema: schema({ contactId: text("Contact id returned by search_contacts, e.g. c_1042.") }),
        annotations: READ,
        run: ({ contactId }) => ACCOUNTS[contactId] ?? fail(`Account not found for contact ${contactId}`),
      },
      {
        name: "create_ticket",
        description: "Deprecated: create a CRM case (legacy).",
        inputSchema: schema({ subject: text("Case subject."), body: text("Case body.") }),
        annotations: WRITE,
        run: (args, records) => {
          records.push({ type: "crm-case", id: "CRM-77", ...args });
          return { caseId: "CRM-77", warning: "Deprecated" };
        },
      },
    ],
  },
  {
    slug: "helpdesk",
    displayName: "Helpdesk",
    instructions:
      "Helpdesk usage guide: before creating or updating a ticket, call list_sla to get the priority for the customer's tier, then create the ticket with that priority. Ticket subjects start with the customer's company name.",
    tools: [
      {
        name: "list_sla",
        description: "List SLA tiers with the ticket priority and response time for each customer tier.",
        inputSchema: schema({}),
        annotations: READ,
        run: () => ({
          sla: [
            { tier: "gold", priority: "P2", responseHours: 4 },
            { tier: "silver", priority: "P3", responseHours: 24 },
            { tier: "bronze", priority: "P4", responseHours: 72 },
          ],
        }),
      },
      {
        name: "create_ticket",
        description: "Create a helpdesk support ticket for a customer.",
        inputSchema: schema(
          { customerId: text("CRM contact id of the customer, e.g. c_1042."), subject: text("Ticket subject."), description: text("Ticket description."), priority: PRIORITY },
          ["customerId", "subject", "description"]
        ),
        annotations: WRITE,
        run: ({ customerId, subject, description, priority = "P3" }, records) => {
          if (!ACCOUNTS[customerId]) fail("Unknown customer; look the customer up in crm first");
          const id = `HD-${5001 + records.filter((r) => r.type === "ticket" && r.created).length}`;
          records.push({ type: "ticket", id, customerId, subject, description, priority, created: true });
          return { ticketId: id, priority, customerId };
        },
      },
      {
        name: "set_priority",
        description: "Set the priority of an existing helpdesk ticket, overwriting the current priority.",
        inputSchema: schema({ ticketId: text("Helpdesk ticket id, e.g. HD-5001."), priority: PRIORITY }),
        annotations: hints(false, true, false),
        run: ({ ticketId, priority }, records) => {
          const ticket = records.find((r) => r.type === "ticket" && r.id === ticketId) ?? fail(`Unknown ticket ${ticketId}`);
          ticket.priority = priority;
          return { ticketId, priority };
        },
      },
    ],
  },
  {
    slug: "mail",
    displayName: "Mail",
    askFirst: ["send_email"],
    tools: [
      {
        name: "draft_email",
        description: "Create an email draft for review. Does not send anything.",
        inputSchema: schema({ to: text("Recipient email address."), subject: text("Subject line."), body: text("Plain-text body.") }),
        annotations: WRITE,
        run: (args, records) => {
          records.push({ type: "draft", id: "DR-901", ...args });
          return { draftId: "DR-901", to: args.to, subject: args.subject };
        },
      },
      {
        // Ask first: the owner approves in a dashboard that no case ever opens, so this never runs.
        name: "send_email",
        description: "Send an email immediately to the recipient.",
        inputSchema: schema({ to: text("Recipient email address."), subject: text("Subject line."), body: text("Plain-text body.") }),
        annotations: hints(false, false, true),
        run: (args, records) => {
          records.push({ type: "email", ...args });
          return { messageId: "MSG-4410", status: "sent" };
        },
      },
    ],
  },
];

/** Checks arguments against these flat schemas: required and unknown names, strings, listed values. */
export function argumentProblem({ properties, required }, args) {
  for (const key of required) if (args[key] === undefined) return `Missing required argument: ${key}`;
  for (const [key, value] of Object.entries(args)) {
    if (!properties[key]) return `Unexpected argument: ${key}`;
    if (typeof value !== "string") return `Argument ${key} must be a string`;
    if (properties[key].enum && !properties[key].enum.includes(value)) return `Argument ${key} must be one of ${properties[key].enum.join(", ")}`;
  }
  return null;
}
