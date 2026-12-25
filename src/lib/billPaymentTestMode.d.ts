export const BILL_PAYMENT_TEST_MODE: boolean;

export function isBillPaymentTestMode(): boolean;

export function isFastagBillRequest(body?: {
  serviceType?: string;
  category?: string;
}): boolean;

export function shouldSkipPay2allBillNetwork(body?: {
  serviceType?: string;
  category?: string;
}): boolean;

export function dummyBbpsFetchResult(): {
  ok: true;
  statusId: number;
  message: string;
  amount: null;
  amountInr: null;
  currentBalance: null;
  dueDate: string;
  billDate: string;
  customerName: string;
  billNumber: string;
  billPeriod: string;
  referenceId: string;
  additionalInfo: { name: string; value: string }[];
  testMode: true;
};
