/**
 * Razorpay Checkout helper (browser only).
 * The amount and order id always come from the backend. This file never sees the key secret.
 */

export interface RazorpayCheckoutSession {
  keyId: string;
  razorpayOrderId: string;
  amount: number; // paise
  currency: string;
  prefill?: { name?: string; email?: string; contact?: string };
}

export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Not in browser"));
  if ((window as any).Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loading = null;
        reject(
          new Error("Could not load the payment window. Check your connection and try again."),
        );
      };
      document.body.appendChild(s);
    });
  }
  return loading;
}

/** Opens Razorpay. Resolves with the ids + signature, rejects if the customer closes it or it fails. */
export async function openRazorpay(
  session: RazorpayCheckoutSession,
  description: string,
): Promise<RazorpaySuccess> {
  await loadScript();
  return new Promise((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amount,
      currency: session.currency,
      name: "Jersey Fit",
      description,
      prefill: session.prefill,
      theme: { color: "#0f172a" },
      // Online only: hide EMI, Cardless EMI, Pay Later and wallets. The backend also rejects them.
      config: {
        display: {
          hide: [
            { method: "emi" },
            { method: "cardless_emi" },
            { method: "paylater" },
            { method: "wallet" },
          ],
          preferences: { show_default_blocks: true },
        },
      },
      handler: (res: RazorpaySuccess) => resolve(res),
      modal: {
        ondismiss: () => reject(new Error("Payment cancelled.")),
        confirm_close: true,
      },
    });
    rzp.on("payment.failed", (resp: any) => {
      reject(new Error(resp?.error?.description || "Payment failed. Please try again."));
    });
    rzp.open();
  });
}