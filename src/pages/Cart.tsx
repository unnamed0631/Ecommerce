import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { RootState } from "@/redux/store";
import { INCREASE_QTY, DECREASE_QTY, DELETE_ITEM } from "@/redux/action";
import ProductImage from "@/components/ui/ProductImage";
import { useSEO } from "@/lib/seo";
import type { CartItem } from "@/types";

const roundCurrency = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const getDiscountPercent = (item: CartItem): number => Number(item.discount) || 0;

const getUnitPrice = (item: CartItem): number =>
  roundCurrency(item.price * (1 - getDiscountPercent(item) / 100));

const getLineTotal = (item: CartItem): number => roundCurrency(getUnitPrice(item) * item.qty);

const formatMoney = (value: number): string => `$${value.toFixed(2)}`;

const Cart = () => {
  const cart = useSelector((state: RootState) => state.handleCart);
  const dispatch = useDispatch();

  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = roundCurrency(
    cart.reduce((sum, item) => sum + roundCurrency(item.price * item.qty), 0),
  );
  const total = roundCurrency(cart.reduce((sum, item) => sum + getLineTotal(item), 0));
  const savings = roundCurrency(subtotal - total);

  useSEO({
    title: "Your cart",
    description: "Review the items in your AniMerch cart.",
    path: "/cart",
    noindex: true,
  });

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50">
            <ShoppingBag className="h-7 w-7 text-indigo-600" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-gray-900">Your cart is empty</h1>
          <p className="mt-2 text-gray-500">
            Browse the catalog and add a figure or two — they will show up here.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Browse products
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Shopping Cart</h1>
            <p className="mt-1 text-sm text-gray-500">
              {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
            </p>
          </div>
          <Link
            to="/products"
            className="hidden text-sm font-medium text-indigo-600 hover:text-indigo-800 sm:inline"
          >
            Continue shopping
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section
            aria-label="Cart items"
            className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
          >
            <ul className="divide-y divide-gray-100">
              {cart.map((item) => {
                const unitPrice = getUnitPrice(item);
                const discount = getDiscountPercent(item);

                return (
                  <li key={item._id} className="flex gap-4 p-4 sm:p-5">
                    <Link to={`/product/${item._id}`} className="shrink-0">
                      <ProductImage
                        src={item.image}
                        size="256.256"
                        alt={item.title}
                        className="h-20 w-20 rounded-xl sm:h-24 sm:w-24"
                        compactFallback
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:justify-between">
                      <div className="min-w-0">
                        <Link
                          to={`/product/${item._id}`}
                          className="line-clamp-2 font-semibold text-gray-900 hover:text-indigo-700"
                        >
                          {item.title}
                        </Link>

                        <div className="mt-1 flex flex-wrap items-baseline gap-2 text-sm">
                          <span className="font-medium text-gray-900">
                            {formatMoney(unitPrice)}
                          </span>
                          {discount > 0 && (
                            <>
                              <span className="text-gray-400 line-through">
                                {formatMoney(item.price)}
                              </span>
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                {discount}% off
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-3 flex items-center gap-3">
                          <div className="inline-flex items-center rounded-lg border border-gray-200">
                            <button
                              type="button"
                              onClick={() => dispatch(DECREASE_QTY(item._id))}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="flex h-9 w-9 items-center justify-center rounded-l-lg text-gray-600 transition-colors hover:bg-gray-50 active:bg-gray-100"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span
                              className="flex h-9 min-w-10 items-center justify-center border-x border-gray-200 px-2 text-sm font-medium tabular-nums"
                              aria-live="polite"
                            >
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => dispatch(INCREASE_QTY(item._id))}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="flex h-9 w-9 items-center justify-center rounded-r-lg text-gray-600 transition-colors hover:bg-gray-50 active:bg-gray-100"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => dispatch(DELETE_ITEM(item._id))}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs text-gray-500">Line total</p>
                        <p className="text-lg font-semibold text-gray-900 tabular-nums">
                          {formatMoney(getLineTotal(item))}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">Order summary</h2>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-gray-600">Subtotal</dt>
                  <dd className="font-medium text-gray-900 tabular-nums">
                    {formatMoney(subtotal)}
                  </dd>
                </div>

                {savings > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <dt>Discounts</dt>
                    <dd className="font-medium tabular-nums">−{formatMoney(savings)}</dd>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <dt className="text-gray-600">Shipping</dt>
                  <dd className="text-gray-500">Calculated at checkout</dd>
                </div>

                <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-base">
                  <dt className="font-semibold text-gray-900">Total</dt>
                  <dd className="text-xl font-bold text-gray-900 tabular-nums">
                    {formatMoney(total)}
                  </dd>
                </div>
              </dl>

              <Link
                to="/checkout"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                Proceed to checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                to="/products"
                className="mt-3 flex w-full items-center justify-center rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 sm:hidden"
              >
                Continue shopping
              </Link>

              <p className="mt-4 flex items-start gap-2 text-xs text-gray-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                Prices are verified on the server before payment. Shipping is collected at checkout.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Cart;
