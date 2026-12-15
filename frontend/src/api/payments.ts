import { apiClient } from "./client";

export type PaymentMethod = "mercadopago" | "card" | "transfer";

export interface CheckoutPaymentPayload {
  order_id: number;
  payment_method: PaymentMethod;
  installments: number;
  card_last4?: string;
  card_brand?: string;
  transfer_receipt_filename?: string;
  transfer_receipt_data?: string;
}

export interface CheckoutPaymentResponse {
  mode: string;
  order_id: number;
  order_status: string;
  payment_method: PaymentMethod;
  installments: number;
  total_charged: string;
  installment_amount: string;
  checkout_url: string | null;
  preference_id: string | null;
  transfer_alias: string | null;
  message: string;
}

export async function processCheckoutPayment(
  payload: CheckoutPaymentPayload
): Promise<CheckoutPaymentResponse> {
  const { data } = await apiClient.post<CheckoutPaymentResponse>("/payments/checkout", payload);
  return data;
}

export async function confirmMercadoPagoReturn(
  orderId: number,
  paymentStatus: string,
  paymentId?: string | null
): Promise<{ order_id: number; order_status: string }> {
  const { data } = await apiClient.post<{ order_id: number; order_status: string }>(
    "/payments/confirm",
    {
      order_id: orderId,
      payment_status: paymentStatus,
      payment_id: paymentId ?? undefined,
    }
  );
  return data;
}
