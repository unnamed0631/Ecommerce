import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { RootState } from "@/redux/store";
import { INCREASE_QTY, DECREASE_QTY, DELETE_ITEM } from "@/redux/action";
import ProductImage from "@/components/ui/ProductImage";

const Cart = () => {
  const cart = useSelector((state: RootState) => state.handleCart);
  const dispatch = useDispatch();

  const calculateTotal = () => {
    return cart
      .reduce((total, item) => {
        const discountedPrice = item.price * (1 - (Number(item.discount) || 0) / 100);
        return total + discountedPrice * item.qty;
      }, 0)
      .toFixed(2);
  };

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-bold text-gray-900">Shopping Cart</h1>

        {cart.length === 0 ? (
          <div className="rounded-lg bg-white p-6 text-center shadow">
            <p className="text-gray-500">Your cart is empty</p>
            <Link to="/" className="mt-4 inline-block text-indigo-600 hover:text-indigo-800">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {cart.map((item) => (
              <div key={item._id} className="flex items-center rounded-lg bg-white p-6 shadow">
                <ProductImage
                  src={item.image}
                  size="256.256"
                  alt={item.title}
                  className="h-24 w-24 shrink-0 rounded"
                  compactFallback
                />
                <div className="ml-6 flex-1">
                  <h2 className="text-xl font-semibold text-gray-900">{item.title}</h2>
                  <div className="mt-2 flex items-center">
                    <span className="text-gray-900">
                      ${(item.price * (1 - (Number(item.discount) || 0) / 100)).toFixed(2)}
                    </span>
                    {item.discount && (
                      <span className="ml-2 text-sm text-gray-500 line-through">${item.price}</span>
                    )}
                  </div>
                  <div className="mt-4 flex items-center">
                    <button
                      onClick={() => dispatch(DECREASE_QTY(item._id))}
                      className="cursor-pointer rounded-l border bg-white px-3 py-1 duration-100 active:brightness-90"
                    >
                      -
                    </button>
                    <span className="border-t border-b px-4 py-1">{item.qty}</span>
                    <button
                      onClick={() => dispatch(INCREASE_QTY(item._id))}
                      className="cursor-pointer rounded-r border bg-white px-3 py-1 duration-100 active:brightness-90"
                    >
                      +
                    </button>
                    <button
                      onClick={() => dispatch(DELETE_ITEM(item._id))}
                      className="ml-4 cursor-pointer bg-white text-red-600 duration-100 hover:text-red-800 active:text-red-900"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}

            <div className="rounded-lg bg-white p-6 shadow">
              <div className="flex items-center justify-between">
                <span className="text-xl font-semibold">Total:</span>
                <span className="text-2xl font-bold">${calculateTotal()}</span>
              </div>
              <Link
                to="/checkout"
                className="mt-4 flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-3 text-white hover:bg-indigo-700"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
