import { FAUCET, FIBER } from '../config.js';
import type { FiberNodeInfo, FiberScript, JsonRpcResponse } from '../types/index.js';

let nextId = 1;

async function jsonRpc<T>(url: string, method: string, params: unknown[], headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => ({}))) as JsonRpcResponse<T>;
  if (body.error) throw new Error(`${method}: ${body.error.message} (${body.error.code})`);
  if (!res.ok || body.result === undefined) throw new Error(`${method}: HTTP ${res.status}`);
  return body.result;
}

/** Calls Zitere's Fiber node (fnn) JSON-RPC with the backend's Biscuit token. */
export function fiberRpc<T>(method: string, params: unknown[] = []): Promise<T> {
  return jsonRpc<T>(FIBER.rpcUrl, method, params, { Authorization: `Bearer ${FIBER.rpcToken}` });
}

/** Calls the test-dollar faucet node (the demo "merchant" Fiber node). */
export function faucetRpc<T>(method: string, params: unknown[] = []): Promise<T> {
  return jsonRpc<T>(FAUCET.rpcUrl, method, params, { Authorization: `Bearer ${FAUCET.rpcToken}` });
}

/** Calls the CKB chain RPC (balances live on CKB, outside Fiber channels). */
export function ckbRpc<T>(method: string, params: unknown[] = []): Promise<T> {
  return jsonRpc<T>(FIBER.ckbRpcUrl, method, params);
}

export const nodeInfo = () => fiberRpc<FiberNodeInfo>('node_info');

/** Hex quantity ("0x2540be400") → bigint. */
export const hexToBigInt = (hex: string) => BigInt(hex);

/** On-chain CKB held by a lock script, in shannons (1 CKB = 10^8). */
export async function ckbBalance(lock: FiberScript): Promise<bigint> {
  const r = await ckbRpc<{ capacity: string }>('get_cells_capacity', [{ script: lock, script_type: 'lock' }]);
  return BigInt(r.capacity);
}

/** On-chain UDT (e.g. RUSD) held by a lock script, in base units. Amount is the first 16 bytes of cell data, little-endian. */
export async function udtBalance(lock: FiberScript, udt: FiberScript): Promise<bigint> {
  let total = 0n;
  let cursor: string | null = null;
  do {
    const page: { objects: { output_data: string }[]; last_cursor: string } = await ckbRpc('get_cells', [
      { script: lock, script_type: 'lock', filter: { script: udt } },
      'asc',
      '0x64',
      cursor,
    ]);
    for (const cell of page.objects) {
      const bytes = cell.output_data.slice(2, 34).match(/../g) ?? [];
      total += BigInt('0x' + (bytes.reverse().join('') || '0'));
    }
    cursor = page.objects.length === 100 ? page.last_cursor : null;
  } while (cursor);
  return total;
}
