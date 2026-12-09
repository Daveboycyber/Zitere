/* ---------- Fiber node (fnn) and CKB JSON-RPC shapes ---------- */

export interface JsonRpcResponse<T> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

export interface FiberScript {
  code_hash: string;
  hash_type: 'type' | 'data' | 'data1' | 'data2';
  args: string;
}

export interface FiberUdtConfig {
  name: string;
  script: FiberScript;
  auto_accept_amount?: string;
}

/** Subset of node_info we use. Numbers are hex strings. */
export interface FiberNodeInfo {
  version: string;
  node_name: string | null;
  pubkey: string;
  peers_count: string;
  channel_count: string;
  pending_channel_count: string;
  default_funding_lock_script: FiberScript;
  udt_cfg_infos: FiberUdtConfig[];
}

export type FiberInvoiceStatus = 'Open' | 'Cancelled' | 'Expired' | 'Received' | 'Paid';
export type FiberPaymentStatus = 'Created' | 'Inflight' | 'Success' | 'Failed';

/** Invoice as returned by new_invoice / parse_invoice / get_invoice. */
export interface FiberCkbInvoice {
  currency: 'Fibb' | 'Fibt' | 'Fibd';
  amount?: string;
  data: {
    timestamp: string;
    payment_hash: string;
    attrs: Record<string, unknown>[];
  };
}

export interface FiberNewInvoiceResult {
  invoice_address: string;
  invoice: FiberCkbInvoice;
}

export interface FiberGetInvoiceResult extends FiberNewInvoiceResult {
  status: FiberInvoiceStatus;
}

export interface FiberPaymentResult {
  payment_hash: string;
  status: FiberPaymentStatus;
  fee: string;
  failed_error?: string | null;
}
