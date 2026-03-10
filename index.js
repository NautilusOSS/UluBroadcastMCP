import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  broadcastTransactions,
  getTransactionStatus,
  waitForConfirmation,
  getNetworkStatus,
  getSuggestedParams,
  simulateTransactions,
} from "./lib/algorand.js";
import { formatError } from "./lib/errors.js";

const server = new McpServer({
  name: "ulu-broadcast-mcp",
  version: "1.0.0",
  description: "Broadcast signed transactions and query blockchain networks. Sign elsewhere, broadcast here.",
});

function ok(data) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function fail(err) {
  return { content: [{ type: "text", text: formatError(err) }], isError: true };
}

// --- 1. broadcast_transactions ---
server.tool(
  "broadcast_transactions",
  "Submit signed transaction blobs to the network and return their transaction IDs",
  {
    network: z.string().describe("Network identifier (e.g. voi-mainnet, algorand-mainnet)"),
    txns: z.array(z.string()).min(1).describe("Array of base64-encoded signed transactions"),
  },
  async ({ network, txns }) => {
    try {
      return ok(await broadcastTransactions(network, txns));
    } catch (err) {
      return fail(err);
    }
  },
);

// --- 2. get_transaction_status ---
server.tool(
  "get_transaction_status",
  "Check the pending status of a transaction by its ID",
  {
    network: z.string().describe("Network identifier"),
    txid: z.string().describe("Transaction ID to look up"),
  },
  async ({ network, txid }) => {
    try {
      return ok(await getTransactionStatus(network, txid));
    } catch (err) {
      return fail(err);
    }
  },
);

// --- 3. wait_for_confirmation ---
server.tool(
  "wait_for_confirmation",
  "Wait for a transaction to be confirmed within a number of rounds",
  {
    network: z.string().describe("Network identifier"),
    txid: z.string().describe("Transaction ID to wait on"),
    rounds: z.number().int().positive().optional().default(5).describe("Max rounds to wait (default 5)"),
  },
  async ({ network, txid, rounds }) => {
    try {
      return ok(await waitForConfirmation(network, txid, rounds));
    } catch (err) {
      return fail(err);
    }
  },
);

// --- 4. get_network_status ---
server.tool(
  "get_network_status",
  "Return current node status for a network (last round, sync state)",
  {
    network: z.string().describe("Network identifier"),
  },
  async ({ network }) => {
    try {
      return ok(await getNetworkStatus(network));
    } catch (err) {
      return fail(err);
    }
  },
);

// --- 5. get_suggested_params ---
server.tool(
  "get_suggested_params",
  "Fetch suggested transaction parameters (fee, validity window, genesis info)",
  {
    network: z.string().describe("Network identifier"),
  },
  async ({ network }) => {
    try {
      return ok(await getSuggestedParams(network));
    } catch (err) {
      return fail(err);
    }
  },
);

// --- 6. simulate_transactions ---
server.tool(
  "simulate_transactions",
  "Simulate signed transactions without broadcasting to check if they would succeed",
  {
    network: z.string().describe("Network identifier"),
    txns: z.array(z.string()).min(1).describe("Array of base64-encoded signed transactions"),
  },
  async ({ network, txns }) => {
    try {
      return ok(await simulateTransactions(network, txns));
    } catch (err) {
      return fail(err);
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
