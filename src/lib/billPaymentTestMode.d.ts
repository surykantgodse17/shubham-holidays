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

export function testModeBbpsMenu(opts?: {
  includeFastag?: boolean;
  fastagAvailable?: boolean;
}): unknown;

export function testModeBbpsBillers(category?: string): unknown;

export function testModeBbpsBillerDetails(billerId?: string, category?: string): unknown;

export function testModeRechargeCircles(): {
  ok: true;
  circles: { circleId: number; name: string }[];
  count: number;
};

export function testModeRechargePlans(opts?: {
  providerId?: string | number;
  circleId?: string | number | null;
}): {
  ok: boolean;
  plans: {
    id: string;
    amount: number;
    validity: string;
    description: string;
    data: string;
    category: string;
  }[];
  categories: string[];
  count: number;
};
