import {
  useState,
  useRef,
  useEffect,
  useContext,
  useCallback,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { Search as SearchIcon, X } from "lucide-react";
import { ProductsContext } from "@/context/ProductsContext";
import type { Product } from "@/types";
import ProductImage from "@/components/ui/ProductImage";

const Search = () => {
  const navigate = useNavigate();
  const { searchProducts, products, productsLoading } = useContext(ProductsContext);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-focus
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  // Cancel any pending debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Esc to close
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
        setResults([]);
      }
    };
    if (open) {
      window.addEventListener("keydown", handleKey);
      return () => window.removeEventListener("keydown", handleKey);
    }
  }, [open]);

  // Debounced search as user types
  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setQuery(value);

      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (!value.trim()) {
        setResults([]);
        return;
      }

      debounceRef.current = setTimeout(async () => {
        try {
          await searchProducts(value.trim());
        } catch {}
      }, 300);
    },
    [searchProducts],
  );

  useEffect(() => {
    if (open && query.trim() && products) {
      setResults(products.slice(0, 6));
    } else if (!query.trim()) {
      setResults([]);
    }
  }, [products, open, query]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && query.trim()) {
      void navigate(`/products?q=${encodeURIComponent(query.trim())}`);
      closeModal();
    }
  };

  const closeModal = () => {
    setOpen(false);
    setQuery("");
    setResults([]);
  };

  const handleResultClick = (product: Product) => {
    void navigate(`/product/${product._id}`, {
      state: { productData: product },
    });
    closeModal();
  };

  const handleBackdropClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      closeModal();
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hover:text-primary cursor-pointer p-2 text-gray-500 transition-colors"
        aria-label="Search"
      >
        <SearchIcon className="h-6 w-6" />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              className="fixed inset-0 z-9999 flex justify-center px-4 pt-24"
              style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
              onClick={handleBackdropClick}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <motion.div
                className="h-fit w-full max-w-xl"
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, y: -30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -30 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              >
                {/* Search bar */}
                <div className="relative">
                  <div className="flex items-center rounded-lg bg-white shadow-2xl">
                    <SearchIcon className="ml-4 h-5 w-5 shrink-0 text-gray-400" />
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder="Search products..."
                      className="w-full rounded-lg bg-transparent p-4 text-lg text-gray-900 outline-none"
                    />
                    <button
                      onClick={closeModal}
                      className="shrink-0 p-4 text-gray-400 hover:text-gray-600"
                      aria-label="Close search"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Results dropdown */}
                  {query.trim() && (
                    <div className="mt-1 overflow-hidden rounded-lg bg-white shadow-2xl">
                      {productsLoading ? (
                        <div className="p-6 text-center text-gray-500">
                          <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                          <span className="ml-2">Searching...</span>
                        </div>
                      ) : results.length > 0 ? (
                        <ul className="divide-y divide-gray-100">
                          {results.map((product) => (
                            <li key={product._id}>
                              <button
                                onClick={() => handleResultClick(product)}
                                className="flex w-full cursor-pointer items-center gap-4 p-3 text-left transition-colors hover:bg-gray-50"
                              >
                                <ProductImage
                                  src={product.image}
                                  size="128.128"
                                  alt={product.title}
                                  className="h-12 w-12 shrink-0 rounded"
                                  compactFallback
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-gray-900">
                                    {product.title}
                                  </p>
                                  <p className="text-sm text-red-600">${product.price}</p>
                                </div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="p-6 text-center text-gray-500">
                          {query.trim() ? "No results found" : "Type to search..."}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
};

export default Search;
