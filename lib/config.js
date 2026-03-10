import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";

const CONFIG_DIR = ".ulubroadcast";
const CONFIG_FILE = "config.json";

const DEFAULTS = {
  networks: {
    "voi-mainnet": {
      algodUrl: "https://mainnet-api.voi.nodely.dev",
      algodToken: "",
      algodPort: "",
    },
    "algorand-mainnet": {
      algodUrl: "https://mainnet-api.algonode.cloud",
      algodToken: "",
      algodPort: "",
    },
    "algorand-testnet": {
      algodUrl: "https://testnet-api.algonode.cloud",
      algodToken: "",
      algodPort: "",
    },
  },
};

let _config = null;

export async function loadConfig() {
  if (_config) return _config;

  const configPath = join(homedir(), CONFIG_DIR, CONFIG_FILE);
  let fileConfig = {};

  try {
    const raw = await readFile(configPath, "utf-8");
    fileConfig = JSON.parse(raw);
  } catch {
    // No config file — use defaults + env overrides
  }

  const envNetworks = {};
  for (const [key, val] of Object.entries(process.env)) {
    const m = key.match(/^ULU_BROADCAST_(\w+)_(ALGOD_URL|ALGOD_TOKEN|ALGOD_PORT)$/);
    if (!m) continue;
    const networkId = m[1].toLowerCase().replace(/_/g, "-");
    const field = { ALGOD_URL: "algodUrl", ALGOD_TOKEN: "algodToken", ALGOD_PORT: "algodPort" }[m[2]];
    envNetworks[networkId] ||= {};
    envNetworks[networkId][field] = val;
  }

  _config = {
    networks: {
      ...DEFAULTS.networks,
      ...fileConfig.networks,
    },
  };

  for (const [id, overrides] of Object.entries(envNetworks)) {
    _config.networks[id] = { ...(_config.networks[id] || {}), ...overrides };
  }

  return _config;
}

export function resetConfig() {
  _config = null;
}
