export class BroadcastError extends Error {
  constructor(message, { network, code, cause } = {}) {
    super(message);
    this.name = "BroadcastError";
    this.network = network;
    this.code = code;
    if (cause) this.cause = cause;
  }
}

export class NetworkConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "NetworkConfigError";
  }
}

export function formatError(err) {
  if (err instanceof BroadcastError) {
    return `[${err.name}] ${err.message}${err.network ? ` (network: ${err.network})` : ""}`;
  }
  if (err?.response?.body?.message) {
    return err.response.body.message;
  }
  return err?.message ?? String(err);
}
