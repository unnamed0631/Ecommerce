import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { Check, MapPin } from "lucide-react";
import Paypal from "@/components/Paypal";
import ProductImage from "@/components/ui/ProductImage";
import { useSEO } from "@/lib/seo";
import {
  fetchProfile,
  getAccessToken,
  getApiErrorMessage,
  getStoredUser,
  updateProfile,
} from "@/api";
import type { RootState } from "@/redux/store";
import type { Address, CartItem, Profile, ShippingInput } from "@/types";

const checkoutSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  email: z.string().trim().min(1, "Email is required").email("Please enter a valid email address"),
  address: z.string().trim().min(1, "Street address is required"),
  apt: z.string().trim().optional(),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().min(1, "State/region is required"),
  postalCode: z.string().trim().min(1, "Postal code is required"),
  country: z.string().trim().min(1, "Country is required"),
});

type CheckoutFormData = z.infer<typeof checkoutSchema>;

const NEW_ADDRESS = "new";

const emptyForm: CheckoutFormData = {
  firstName: "",
  lastName: "",
  email: "",
  address: "",
  apt: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
};

const roundCurrency = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const getDiscountPercent = (item: CartItem): number => Number(item.discount) || 0;

const getUnitPrice = (item: CartItem): number =>
  roundCurrency(item.price * (1 - getDiscountPercent(item) / 100));

const getLineTotal = (item: CartItem): number => roundCurrency(getUnitPrice(item) * item.qty);

const inputClasses = (hasError: boolean): string =>
  `mt-1 block w-full rounded-md border bg-white px-3 py-2 shadow-sm focus:outline-none focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-400 focus:ring-red-400"
      : "border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
  }`;

const errorClasses = "mt-1 text-sm text-red-600";

const sameAddress = (a: Address, b: Address): boolean =>
  [a.street, a.apt ?? "", a.city, a.state, a.zip, a.country]
    .map((value) => value.trim().toLowerCase())
    .join("|") ===
  [b.street, b.apt ?? "", b.city, b.state, b.zip, b.country]
    .map((value) => value.trim().toLowerCase())
    .join("|");

const toShipping = (data: CheckoutFormData): ShippingInput => {
  const apt = data.apt?.trim();

  return {
    name: `${data.firstName} ${data.lastName}`.trim(),
    line1: data.address.trim(),
    ...(apt ? { line2: apt } : {}),
    city: data.city.trim(),
    state: data.state.trim(),
    postalCode: data.postalCode.trim(),
    country: data.country.trim(),
  };
};

const fromAddress = (data: CheckoutFormData, id: string): Address => {
  const apt = data.apt?.trim();

  return {
    id,
    street: data.address.trim(),
    ...(apt ? { apt } : {}),
    city: data.city.trim(),
    state: data.state.trim(),
    zip: data.postalCode.trim(),
    country: data.country.trim(),
  };
};

const splitName = (value: string | null | undefined): { firstName: string; lastName: string } => {
  const parts = (value ?? "").trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return { firstName: "", lastName: "" };

  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
};

const Checkout = () => {
  useSEO({
    title: "Checkout",
    description: "Complete your AniMerch order securely.",
    path: "/checkout",
    noindex: true,
  });

  const cart = useSelector((state: RootState) => state.handleCart);
  const [shipping, setShipping] = useState<ShippingInput | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(NEW_ADDRESS);
  const [saveAddress, setSaveAddress] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: emptyForm,
  });

  const isLoggedIn = Boolean(getAccessToken());

  // Reuse the account's saved name, email and address the first time the page
  // opens, so repeat customers only confirm instead of retyping everything.
  useEffect(() => {
    if (!isLoggedIn) return;

    let cancelled = false;

    const load = async () => {
      try {
        const result = await fetchProfile();
        if (cancelled) return;

        setProfile(result);

        const user = getStoredUser();
        const { firstName, lastName } = splitName(user?.username);
        const saved = result.addresses[0];

        setSelectedAddressId(saved?.id ?? NEW_ADDRESS);
        reset({
          firstName,
          lastName,
          email: user?.email ?? "",
          address: saved?.street ?? "",
          apt: saved?.apt ?? "",
          city: saved?.city ?? "",
          state: saved?.state ?? "",
          postalCode: saved?.zip ?? "",
          country: saved?.country ?? "",
        });
      } catch (error) {
        if (!cancelled) {
          setProfileNotice(getApiErrorMessage(error, "Could not load your saved addresses."));
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, reset]);

  const total = useMemo(
    () => roundCurrency(cart.reduce((sum, item) => sum + getLineTotal(item), 0)),
    [cart],
  );

  const addresses = profile?.addresses ?? [];

  const chooseAddress = (address: Address | null) => {
    if (!address) {
      setSelectedAddressId(NEW_ADDRESS);
      reset({
        ...getValues(),
        address: "",
        apt: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      });
      return;
    }

    setSelectedAddressId(address.id);
    reset({
      ...getValues(),
      address: address.street,
      apt: address.apt ?? "",
      city: address.city,
      state: address.state,
      postalCode: address.zip,
      country: address.country,
    });
  };

  const persistAddress = async (data: CheckoutFormData): Promise<void> => {
    if (!isLoggedIn || !saveAddress) return;

    setSavingAddress(true);

    try {
      const existing = profile?.addresses ?? [];
      const id = selectedAddressId === NEW_ADDRESS ? crypto.randomUUID() : selectedAddressId;
      const candidate = fromAddress(data, id);

      if (selectedAddressId === NEW_ADDRESS) {
        const duplicate = existing.find((address) => sameAddress(address, candidate));

        if (duplicate) {
          setSelectedAddressId(duplicate.id);
          return;
        }
      }

      const nextAddresses = [...existing.filter((address) => address.id !== id), candidate];
      const updated = await updateProfile({ addresses: nextAddresses });

      setProfile(updated);
      setSelectedAddressId(id);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not save this address to your account."));
    } finally {
      setSavingAddress(false);
    }
  };

  const onContinue = async (data: CheckoutFormData) => {
    setShipping(toShipping(data));
    await persistAddress(data);
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-100 py-16">
        <div className="mx-auto max-w-2xl rounded-2xl bg-white p-10 text-center shadow">
          <h1 className="text-2xl font-bold text-gray-900">Your cart is empty</h1>
          <p className="mt-3 text-gray-500">Add a few products before heading to checkout.</p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-bold text-gray-900">Checkout</h1>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="space-y-6">
            <div className="rounded-lg bg-white p-6 shadow">
              <h2 className="mb-4 text-xl font-semibold text-gray-900">Shipping Information</h2>

              {isLoggedIn && addresses.length > 0 && (
                <fieldset className="mb-6">
                  <legend className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <MapPin className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    Ship to a saved address
                  </legend>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {addresses.map((address) => {
                      const isSelected = selectedAddressId === address.id;

                      return (
                        <label
                          key={address.id}
                          className={`relative flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition-colors ${
                            isSelected
                              ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500"
                              : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="saved-address"
                            value={address.id}
                            checked={isSelected}
                            onChange={() => chooseAddress(address)}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              isSelected ? "border-indigo-600 bg-indigo-600" : "border-gray-300"
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3 text-white" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-medium text-gray-900">
                              {address.street}
                              {address.apt ? `, ${address.apt}` : ""}
                            </span>
                            <span className="mt-0.5 block text-gray-600">
                              {address.city}, {address.state} {address.zip}
                            </span>
                            <span className="block text-gray-500">{address.country}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => chooseAddress(null)}
                      className={`text-sm font-medium ${
                        selectedAddressId === NEW_ADDRESS
                          ? "text-indigo-700"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      Use a different address
                    </button>
                    <Link
                      to="/profile"
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Manage addresses
                    </Link>
                  </div>
                </fieldset>
              )}

              <form onSubmit={handleSubmit(onContinue)} className="space-y-4" noValidate>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">
                      First Name
                    </label>
                    <input
                      id="firstName"
                      type="text"
                      autoComplete="given-name"
                      className={inputClasses(Boolean(errors.firstName))}
                      {...register("firstName")}
                    />
                    {errors.firstName && <p className={errorClasses}>{errors.firstName.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">
                      Last Name
                    </label>
                    <input
                      id="lastName"
                      type="text"
                      autoComplete="family-name"
                      className={inputClasses(Boolean(errors.lastName))}
                      {...register("lastName")}
                    />
                    {errors.lastName && <p className={errorClasses}>{errors.lastName.message}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    className={inputClasses(Boolean(errors.email))}
                    {...register("email")}
                  />
                  {errors.email && <p className={errorClasses}>{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="address" className="block text-sm font-medium text-gray-700">
                    Address
                  </label>
                  <input
                    id="address"
                    type="text"
                    autoComplete="street-address"
                    className={inputClasses(Boolean(errors.address))}
                    {...register("address")}
                  />
                  {errors.address && <p className={errorClasses}>{errors.address.message}</p>}
                </div>

                <div>
                  <label htmlFor="apt" className="block text-sm font-medium text-gray-700">
                    Apartment, suite, etc. <span className="text-gray-400">(optional)</span>
                  </label>
                  <input
                    id="apt"
                    type="text"
                    autoComplete="address-line2"
                    className={inputClasses(false)}
                    {...register("apt")}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="city" className="block text-sm font-medium text-gray-700">
                      City
                    </label>
                    <input
                      id="city"
                      type="text"
                      autoComplete="address-level2"
                      className={inputClasses(Boolean(errors.city))}
                      {...register("city")}
                    />
                    {errors.city && <p className={errorClasses}>{errors.city.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="state" className="block text-sm font-medium text-gray-700">
                      State / Region
                    </label>
                    <input
                      id="state"
                      type="text"
                      autoComplete="address-level1"
                      className={inputClasses(Boolean(errors.state))}
                      {...register("state")}
                    />
                    {errors.state && <p className={errorClasses}>{errors.state.message}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="postalCode" className="block text-sm font-medium text-gray-700">
                      Postal Code
                    </label>
                    <input
                      id="postalCode"
                      type="text"
                      autoComplete="postal-code"
                      className={inputClasses(Boolean(errors.postalCode))}
                      {...register("postalCode")}
                    />
                    {errors.postalCode && (
                      <p className={errorClasses}>{errors.postalCode.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="country" className="block text-sm font-medium text-gray-700">
                      Country
                    </label>
                    <input
                      id="country"
                      type="text"
                      autoComplete="country-name"
                      className={inputClasses(Boolean(errors.country))}
                      {...register("country")}
                    />
                    {errors.country && <p className={errorClasses}>{errors.country.message}</p>}
                  </div>
                </div>

                {isLoggedIn ? (
                  <label className="flex items-start gap-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={(event) => setSaveAddress(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>
                      Save this address to my account
                      <span className="mt-0.5 block text-xs text-gray-500">
                        It will be available next time. Edit or delete it under Profile → Addresses.
                      </span>
                    </span>
                  </label>
                ) : (
                  <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                    <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-800">
                      Sign in
                    </Link>{" "}
                    to save this address and skip the form next time.
                  </p>
                )}

                {profileNotice && (
                  <p className="text-sm text-amber-700" role="status">
                    {profileNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingAddress}
                  className="w-full rounded-lg bg-gray-900 px-4 py-3 font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingAddress
                    ? "Saving..."
                    : shipping
                      ? "Update shipping details"
                      : "Continue to payment"}
                </button>

                {shipping && (
                  <p className="text-sm text-green-700" role="status">
                    Shipping details saved. Complete your payment below.
                  </p>
                )}
              </form>
            </div>

            <div className="rounded-lg bg-white p-6 shadow">
              <h2 className="mb-4 text-xl font-semibold text-gray-900">Payment</h2>
              {shipping ? (
                <Paypal cart={cart} shipping={shipping} />
              ) : (
                <p className="text-sm text-gray-500">
                  Fill in your shipping information and continue to enable PayPal checkout.
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="rounded-lg bg-white p-6 shadow">
              <h2 className="mb-4 text-xl font-semibold text-gray-900">Order Summary</h2>
              <div className="space-y-4">
                {cart.map((item) => (
                  <div key={item._id} className="flex items-center">
                    <ProductImage
                      src={item.image}
                      size="128.128"
                      alt={item.title}
                      className="h-16 w-16 shrink-0 rounded"
                      compactFallback
                    />
                    <div className="ml-4 flex-1">
                      <h3 className="text-sm font-medium">{item.title}</h3>
                      <p className="text-sm text-gray-500">
                        Qty: {item.qty}
                        {getDiscountPercent(item) > 0 && ` · ${getDiscountPercent(item)}% off`}
                      </p>
                    </div>
                    <span className="text-sm font-medium">${getLineTotal(item).toFixed(2)}</span>
                  </div>
                ))}

                <div className="border-t pt-4">
                  <div className="flex justify-between">
                    <span className="font-medium">Total</span>
                    <span className="font-bold">${total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
