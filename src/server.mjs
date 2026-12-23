/** Serves a local persona over MCP, with the official SDK: in memory for the benchmark, over stdio for `ap-iq serve`. */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

export function mcpServer(persona) {
  const server = new Server({ name: "ap-iq:atlas", version: "1.0.0" }, { capabilities: { tools: {} }, instructions: persona.instructions });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: persona.listTools() }));
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
    const { text, isError } = persona.call(params.name, params.arguments);
    return { content: [{ type: "text", text }], isError };
  });
  return server;
}

/** A connected MCP client for this persona. */
export async function connect(persona) {
  const [near, far] = InMemoryTransport.createLinkedPair();
  const server = mcpServer(persona);
  const client = new Client({ name: "ap-iq", version: "1.0.0" });
  await Promise.all([server.connect(far), client.connect(near)]);
  return { client, close: () => client.close() };
}
