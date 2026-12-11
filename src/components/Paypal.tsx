import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
  PayPalButtons,
  PayPalScriptProvider,
  type PayPalButtonsComponentProps,
  type ReactPayPalScriptOptions,
} from "@paypal/react-paypal-js";
import toast from "react-hot-toast";
import {
  capturePaymentOrder,
  createPaymentOrder,
  fetchPaymentConfig,
  getApiErrorMessage,
} from "@/api";
import { CLEAR_CART } from "@/redux/action";
import type { CartItem, PaymentCartLine, ShippingInput } from "@/types";

type CreateOrderHandler = NonNullable<PayPalButtonsComponentProps["createOrder"]>;
type OnApproveHandler = NonNullable<PayPalButtonsComponentProps["onApprove"]>;
type OnErrorHandler = NonNullable<PayPalButtonsComponentProps["onError"]>;

export interface PaypalProps {
  cart: CartItem[];
  shipping?: ShippingInput;
  disabled?: boolean;
}

const toPaymentCart = (cart: CartItem[]): PaymentCartLine[] =>
  cart.map((item) => ({ id: item._id, quantity: item.qty }));

const paypalOptions: ReactPayPalScriptOptions = {
  clientId: String(import.meta.env.VITE_PAYPAL_CLIENT_ID ?? ""),
  currency: "USD",
  intent: "capture",
};

const Paypal = ({ cart, shipping, disabled = false }: PaypalProps) => {
  const dispatch = useDispatch();
  const [message, setMessage] = useState("");
  const [mockMode, setMockMode] = useState<boolean | null>(null);
  const [processingMock, setProcessingMock] = useState(false);
  // One key per checkout attempt. SDK retries of createOrder reuse it.
  const createKeyRef = useRef<string | null>(null);

  const getCreateKey = (): string => {
    if (!createKeyRef.current) {
      createKeyRef.current = crypto.randomUUID();
    }

    return createKeyRef.current;
  };

  // Mock mode returns `MOCK-*` order ids, which the real PayPal SDK cannot
  // open (PayPal answers INVALID_RESOURCE_ID). Ask the API which flow to use.
  useEffect(() => {
    let cancelled = false;

    fetchPaymentConfig()
      .then((config) => {
        if (!cancelled) setMockMode(config.mock);
      })
      .catch(() => {
        // Fall back to the live SDK; the server reports real payment errors.
        if (!cancelled) setMockMode(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const completeCapture = async (orderID: string, restart?: () => void): Promise<void> => {
    try {
      const captureKey = `capture:${orderID}`;
      const orderData = await capturePaymentOrder(orderID, captureKey);
      const detail = orderData.details?.[0];

      if (detail?.issue === "INSTRUMENT_DECLINED") {
        const text = "Your payment instrument was declined. Please choose another payment method.";
        setMessage(text);
        toast.error(text);
        restart?.();
        return;
      }

      if (detail) {
        throw new Error(
          `${detail.issue ?? "Payment error"}: ${detail.description ?? "Payment could not be completed"}${
            orderData.debug_id ? ` (${orderData.debug_id})` : ""
          }`,
        );
      }

      const capture = orderData.purchase_units?.[0]?.payments?.captures?.[0];
      const status = capture?.status ?? orderData.status ?? "UNKNOWN";
      const text = capture?.id
        ? `Payment ${status}. Capture ID: ${capture.id}`
        : `Payment ${status}.`;

      setMessage(text);
      createKeyRef.current = null;

      if (status === "COMPLETED") {
        toast.success(text);
        dispatch(CLEAR_CART());
      } else {
        // PENDING (or an unknown state) means the funds are not settled yet;
        // keep the cart so the shopper can retry.
        toast(text);
      }
    } catch (error) {
      const text = getApiErrorMessage(error, "Sorry, your transaction could not be processed.");
      setMessage(text);
      toast.error(text);
    }
  };

  const handleCreateOrder: CreateOrderHandler = async () => {
    setMessage("");

    try {
      const idempotencyKey = getCreateKey();
      const orderData = await createPaymentOrder(
        { cart: toPaymentCart(cart), shipping },
        idempotencyKey,
      );

      if (orderData.id) {
        return orderData.id;
      }

      const detail = orderData.details?.[0];
      const detailMessage = detail
        ? `${detail.issue ?? "PayPal error"}: ${detail.description ?? "Order could not be created"}`
        : (orderData.message ?? orderData.error ?? "PayPal did not return an order id.");

      throw new Error(
        orderData.debug_id ? `${detailMessage} (${orderData.debug_id})` : detailMessage,
      );
    } catch (error) {
      const text = getApiErrorMessage(error, "Could not start PayPal checkout. Please try again.");
      // The server stored this key with a failure response. Rotate it so the
      // next attempt is a fresh PayPal request instead of a replayed failure.
      createKeyRef.current = null;
      setMessage(text);
      toast.error(text);
      throw error;
    }
  };

  const handleApprove: OnApproveHandler = async (data, actions) => {
    await completeCapture(data.orderID, () => actions.restart());
  };

  const handleError: OnErrorHandler = (error) => {
    const text = getApiErrorMessage(error, "PayPal encountered an error. Please try again.");
    createKeyRef.current = null;
    setMessage(text);
    toast.error(text);
  };

  const handleMockPayment = async (): Promise<void> => {
    setProcessingMock(true);
    setMessage("");

    try {
      const idempotencyKey = getCreateKey();
      const orderData = await createPaymentOrder(
        { cart: toPaymentCart(cart), shipping },
        idempotencyKey,
      );

      if (!orderData.id) {
        throw new Error(orderData.message ?? orderData.error ?? "Mock order could not be created.");
      }

      await completeCapture(orderData.id);
    } catch (error) {
      const text = getApiErrorMessage(error, "Could not complete the mock payment.");
      createKeyRef.current = null;
      setMessage(text);
      toast.error(text);
    } finally {
      setProcessingMock(false);
    }
  };

  if (mockMode === null) {
    return <p className="text-sm text-gray-500">Checking PayPal configuration…</p>;
  }

  if (mockMode) {
    return (
      <div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            PayPal is running in <strong>mock mode</strong> on the server. No real payment is taken,
            and this simulates a successful capture.
          </p>
          <button
            type="button"
            onClick={handleMockPayment}
            disabled={processingMock || disabled || cart.length === 0}
            className="mt-3 w-full rounded-lg bg-gray-900 px-4 py-2.5 font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {processingMock ? "Processing…" : "Simulate payment"}
          </button>
        </div>

        {message && (
          <p role="status" className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700">
            {message}
          </p>
        )}
      </div>
    );
  }

  if (!paypalOptions.clientId) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        PayPal is not configured. Set <code>VITE_PAYPAL_CLIENT_ID</code> to enable checkout.
      </p>
    );
  }

  return (
    <div>
      <PayPalScriptProvider options={paypalOptions}>
        <PayPalButtons
          style={{ shape: "rect", layout: "vertical" }}
          disabled={disabled || cart.length === 0}
          createOrder={handleCreateOrder}
          onApprove={handleApprove}
          onError={handleError}
        />
      </PayPalScriptProvider>

      {message && (
        <p role="status" className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700">
          {message}
        </p>
      )}
    </div>
  );
};

export default Paypal;
