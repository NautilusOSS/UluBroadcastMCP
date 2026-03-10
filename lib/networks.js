import algosdk from "algosdk";
import { loadConfig } from "./config.js";
import { NetworkConfigError } from "./errors.js";

const clients = new Map();

export async function getAlgodClient(network) {
  if (clients.has(network)) return clients.get(network);

  const config = await loadConfig();
  const net = config.networks?.[network];
  if (!net?.algodUrl) {
    throw new NetworkConfigError(`No algod configuration found for network "${network}"`);
  }

  const client = new algosdk.Algodv2(
    net.algodToken || "",
    net.algodUrl,
    net.algodPort || "",
  );
  clients.set(network, client);
  return client;
}

export async function listNetworks() {
  const config = await loadConfig();
  return Object.keys(config.networks);
}
