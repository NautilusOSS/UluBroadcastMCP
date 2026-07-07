import algosdk from "algosdk";
import { getAlgodClient } from "./networks.js";
import { BroadcastError } from "./errors.js";

export async function broadcastTransactions(network, signedTxnB64s) {
  const algod = await getAlgodClient(network);
  const blobs = signedTxnB64s.map((b64) => algosdk.base64ToBytes(b64));

  let merged;
  if (blobs.length === 1) {
    merged = blobs[0];
  } else {
    let total = 0;
    for (const b of blobs) total += b.length;
    merged = new Uint8Array(total);
    let offset = 0;
    for (const b of blobs) {
      merged.set(b, offset);
      offset += b.length;
    }
  }

  try {
    const resp = await algod.sendRawTransaction(merged).do();
    const txids = [];
    for (const b64 of signedTxnB64s) {
      const bytes = algosdk.base64ToBytes(b64);
      const decoded = algosdk.decodeSignedTransaction(bytes);
      txids.push(decoded.txn.txID());
    }
    return { network, txids };
  } catch (err) {
    throw new BroadcastError(
      `Failed to broadcast: ${err?.response?.body?.message || err.message}`,
      { network, cause: err },
    );
  }
}

export async function getTransactionStatus(network, txid) {
  const algod = await getAlgodClient(network);
  try {
    const pending = await algod.pendingTransactionInformation(txid).do();
    const status =
      pending.confirmedRound != null && pending.confirmedRound > 0
        ? "confirmed"
        : pending.poolError
          ? "rejected"
          : "pending";
    return {
      network,
      txid,
      status,
      confirmedRound: pending.confirmedRound ?? null,
      poolError: pending.poolError || null,
    };
  } catch (err) {
    throw new BroadcastError(
      `Failed to get transaction status: ${err.message}`,
      { network, cause: err },
    );
  }
}

export async function waitForConfirmation(network, txid, rounds = 5) {
  const algod = await getAlgodClient(network);
  try {
    const result = await algosdk.waitForConfirmation(algod, txid, rounds);
    return {
      network,
      txid,
      confirmedRound: Number(result.confirmedRound),
    };
  } catch (err) {
    throw new BroadcastError(
      `Confirmation wait failed: ${err.message}`,
      { network, cause: err },
    );
  }
}

export async function getNetworkStatus(network) {
  const algod = await getAlgodClient(network);
  try {
    const status = await algod.status().do();
    return {
      network,
      lastRound: Number(status.lastRound),
      lastVersion: status.lastVersion,
      nextVersion: status.nextVersion,
      nextVersionRound: Number(status.nextVersionRound),
      nextVersionSupported: status.nextVersionSupported,
      catchupTime: Number(status.catchupTime),
      stoppedAtUnsupportedRound: status.stoppedAtUnsupportedRound,
    };
  } catch (err) {
    throw new BroadcastError(
      `Failed to get network status: ${err.message}`,
      { network, cause: err },
    );
  }
}

export async function getSuggestedParams(network) {
  const algod = await getAlgodClient(network);
  try {
    const params = await algod.getTransactionParams().do();
    return {
      network,
      fee: Number(params.fee),
      minFee: Number(params.minFee),
      firstValid: Number(params.firstValid),
      lastValid: Number(params.lastValid),
      genesisID: params.genesisID,
      genesisHash: algosdk.bytesToBase64(params.genesisHash),
      flatFee: params.flatFee ?? false,
    };
  } catch (err) {
    throw new BroadcastError(
      `Failed to get suggested params: ${err.message}`,
      { network, cause: err },
    );
  }
}

export async function simulateTransactions(network, signedTxnB64s) {
  const algod = await getAlgodClient(network);
  const txns = signedTxnB64s.map(transactionBytesToSimulateObject);
  try {
    const request = new algosdk.modelsv2.SimulateRequest({
      txnGroups: [
        new algosdk.modelsv2.SimulateRequestTransactionGroup({
          txns,
        }),
      ],
      allowEmptySignatures: true,
      allowUnnamedResources: true,
    });
    const resp = await algod.simulateTransactions(request).do();
    return {
      network,
      wouldSucceed: resp.txnGroups?.[0]?.failureMessage == null,
      failureMessage: resp.txnGroups?.[0]?.failureMessage ?? null,
      txnResults: resp.txnGroups?.[0]?.txnResults?.map((r) => ({
        txnResult: {
          confirmedRound: r.txnResult?.confirmedRound ?? null,
          poolError: r.txnResult?.poolError ?? null,
        },
      })) ?? [],
    };
  } catch (err) {
    throw new BroadcastError(
      `Simulation failed: ${err.message}`,
      { network, cause: err },
    );
  }
}

function transactionBytesToSimulateObject(txnB64) {
  const bytes = algosdk.base64ToBytes(txnB64);

  try {
    return algosdk.decodeSignedTransaction(bytes);
  } catch {
    const txn = algosdk.decodeUnsignedTransaction(bytes);
    return new algosdk.SignedTransaction({ txn });
  }
}
