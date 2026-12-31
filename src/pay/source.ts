import type { Payment } from "../core/check";
import type { WatchSlot } from "../core/keys";
import type { PayRequest } from "../core/request";

/**
 * Where the app looks for payments: live.ts for real money, demo.ts for pretend money.
 * It must reject when it cannot get an answer, never return [].
 */
export interface PaymentSource {
  /** One list per address asked for, in the same order. */
  payments(watches: WatchSlot[]): Promise<Payment[][]>;
}

/**
 * "unknown" means the connection was lost after the money may have left. It must never be
 * reported as a failure, or the customer will pay twice.
 */
export type PayResult = "sent" | "declined" | "no-money" | "unknown";
export type PayStage = "approve" | "protect" | "send";

export interface PaymentSender {
  pay(request: PayRequest, onStage: (stage: PayStage) => void): Promise<PayResult>;
}
