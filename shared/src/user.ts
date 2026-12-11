/** A Zitere user as stored by the backend and returned by the API. */
export interface User {
  email: string;
  balanceUSD: number;
  createdAt: string;
  /**
   * The user's Fiber identity, e.g. `ztr_k3j9x2qa`. Anyone can pay it: /pay/<fiberId> asks
   * Zitere's Fiber node for an invoice credited to this user. Created on first verification.
   */
  fiberId?: string;
}

export type TxType = 'add-money' | 'cash-out' | 'send' | 'receive';
export type TxStatus = 'pending' | 'success' | 'failed';

/** One entry in a user's history. */
export interface Tx {
  id: string;
  type: TxType;
  amountUSD: number;
  status: TxStatus;
  createdAt: string;
  /** Who the money went to / came from: a ztr_ ID, "Fiber Network", "OPay". */
  counterparty?: string;
  /** Fiber payment hash, for payments that went over Fiber. */
  paymentHash?: string;
  /** True when the money moved on Fiber Network (not inside Zitere). */
  onFiber?: boolean;
  note?: string;
}
