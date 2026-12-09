import type { FiberStatus } from '@zitere/shared';
import { FIBER } from '../config.js';
import { ckbBalance, hexToBigInt, nodeInfo, udtBalance } from './rpc.js';

export { fiberRpc } from './rpc.js';

/** CKB and RUSD both use 8 decimals. */
const DECIMALS = 8;
const toUnits = (raw: bigint) => Number(raw) / 10 ** DECIMALS;

/** Live summary of Zitere's Fiber node: identity, peers, channels and on-chain funds. */
export async function getFiberStatus(): Promise<FiberStatus> {
  const info = await nodeInfo();
  const lock = info.default_funding_lock_script;
  const udt = info.udt_cfg_infos.find((u) => u.name === FIBER.stablecoin);
  const [ckb, stable] = await Promise.all([
    ckbBalance(lock),
    // Whitelist args may be a regex ("^0x...$"); the chain query needs the plain value.
    udt ? udtBalance(lock, { ...udt.script, args: udt.script.args.replace(/^\^|\$$/g, '') }) : Promise.resolve(0n),
  ]);
  return {
    network: 'testnet',
    nodeName: info.node_name ?? '',
    pubkey: info.pubkey,
    version: info.version,
    peers: Number(hexToBigInt(info.peers_count)),
    channels: Number(hexToBigInt(info.channel_count)),
    pendingChannels: Number(hexToBigInt(info.pending_channel_count)),
    onChain: { ckb: toUnits(ckb), stablecoin: toUnits(stable), stablecoinName: FIBER.stablecoin },
  };
}

/** Logs whether the node is reachable, so a bad URL or token shows up at start-up. */
export async function checkFiberConnection(retries = 1): Promise<void> {
  try {
    const s = await getFiberStatus();
    console.log(
      `[Fiber] connected to ${s.nodeName} (${s.network}, v${s.version}): ${s.peers} peers, ${s.channels} channels, ` +
        `${s.onChain.ckb} CKB + ${s.onChain.stablecoin} ${s.onChain.stablecoinName} on-chain`,
    );
  } catch (err) {
    if (retries > 0) {
      setTimeout(() => void checkFiberConnection(retries - 1), 3000);
      return;
    }
    console.error('[Fiber] cannot reach node: check FIBER_RPC_URL and FIBER_RPC_TOKEN', err instanceof Error ? err.message : err);
  }
}
