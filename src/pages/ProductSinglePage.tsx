import { useState, useEffect, useRef, useContext } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import { getFullImage, type ImageVariant } from "@/lib/images";
import { sanitizeProductHtml } from "@/lib/sanitize";
import { Check, ChevronDown, ChevronRight, ChevronUp, Heart, X } from "lucide-react";
import { EasyZoomOnHover } from "easy-magnify";
import { Mousewheel } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import "swiper/css";
import "@/custom-swiper.css";
import { useDispatch } from "react-redux";
import { addCart } from "@/redux/action";
import { animate } from "motion/react";
import { StarVotes } from "@/components";
import { ProductCardSkeleton, ProductImageSkeleton } from "@/components/ui/skeletons";
import ProductImage from "@/components/ui/ProductImage";
import { ProductsContext } from "@/context/ProductsContext";
import { stripHtml, useSEO } from "@/lib/seo";
import type { Product } from "@/types";

const CDN_PREFIX = "https://resize.cdn.otakumode.com/ex/50.50/shop/product/";

const THUMBNAIL_SOURCES: readonly ImageVariant[] = [
  { width: 64, size: "64.64" },
  { width: 128, size: "128.128" },
];

const MAIN_IMAGE_WIDTH = 500;
const MAIN_IMAGE_HEIGHT = 600;
const MEDIUM_IMAGE_SIZE = `${MAIN_IMAGE_WIDTH}.${MAIN_IMAGE_HEIGHT}`;

// The CDN fits images inside the requested box without cropping, so these are
// maximum dimensions, not the displayed aspect ratio. The zoom component reads
// the loaded image's natural size to keep the lens and zoom view aligned.
const ZOOM_IMAGE_WIDTH = 2000;
const ZOOM_IMAGE_HEIGHT = Math.round(ZOOM_IMAGE_WIDTH * (MAIN_IMAGE_HEIGHT / MAIN_IMAGE_WIDTH));
const ZOOM_IMAGE_SIZE = `${ZOOM_IMAGE_WIDTH}.${ZOOM_IMAGE_HEIGHT}`;

const RELATED_IMAGE_SOURCES: readonly ImageVariant[] = [
  { width: 256, size: "256.256" },
  { width: 400, size: "400.400" },
  { width: 600, size: "600.600" },
];

const RELATED_IMAGE_SIZES = "(min-width: 1024px) 16vw, (min-width: 640px) 25vw, 50vw";

const toGalleryImage = (image: string): string =>
  /^(https?:|data:|\/)/.test(image) ? image : CDN_PREFIX + image;

// One preload per URL. The browser cache retains the decoded image, so
// returning to a viewed image does not trigger a fresh request.
const preloadedImages = new Set<string>();

const preloadImage = (src: string, priority: "high" | "low" = "low"): void => {
  if (!src || preloadedImages.has(src)) return;

  preloadedImages.add(src);

  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = priority;
  image.src = src;
  void image.decode().catch(() => undefined);
};

const ProductSinglePage = () => {
  const location = useLocation();
  const { productData } = (location?.state as { productData?: Product }) || {};

  const cartRef = useRef<HTMLDivElement>(null);
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch();
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState<{
    productId: string;
    src: string;
  } | null>(null);
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperType | null>(null);

  const {
    productDetail,
    detailError,
    relatedProducts,
    relatedLoading,
    setRelatedProducts,
    loadProductById,
    loadRelatedProducts,
  } = useContext(ProductsContext);

  // Derive the product for this route synchronously. This prevents the
  // previous product from painting while a new detail request is in flight.
  const routeProduct = productData && productData._id === id ? productData : null;
  const activeProduct =
    routeProduct ?? (productDetail && productDetail._id === id ? productDetail : null);
  const galleryImages = activeProduct
    ? Array.from(
        new Set([activeProduct.image, ...(activeProduct.moreImages ?? [])].map(toGalleryImage)),
      )
    : [];
  const mainImage = activeProduct
    ? selectedImage && selectedImage.productId === activeProduct._id
      ? selectedImage.src
      : toGalleryImage(activeProduct.image)
    : null;
  const selectedIndex = mainImage ? galleryImages.indexOf(toGalleryImage(mainImage)) : -1;
  const currentImageIndex = selectedIndex >= 0 ? selectedIndex : galleryImages.length > 0 ? 0 : -1;
  const hasPreviousImage = currentImageIndex > 0;
  const hasNextImage = currentImageIndex >= 0 && currentImageIndex < galleryImages.length - 1;

  const seoDescription = activeProduct
    ? stripHtml(activeProduct.description?.body1 ?? "") || `Buy ${activeProduct.title} at AniMerch.`
    : "View anime figures and collectibles at AniMerch.";

  useSEO({
    title: activeProduct?.title ?? "Product",
    description: seoDescription,
    path: id ? `/product/${id}` : "/products",
    image: mainImage ? getFullImage(mainImage, MEDIUM_IMAGE_SIZE) : undefined,
    type: "product",
    // Demo catalog: product pages are intentionally kept out of search results.
    noindex: true,
  });

  const selectImage = (index: number) => {
    const src = galleryImages[index];

    if (!activeProduct || !src) return;

    setSelectedImage({ productId: activeProduct._id, src });
    thumbsSwiper?.slideTo(index);
  };

  const [isFlying, setIsFlying] = useState(false);
  const imgRef = useRef<HTMLButtonElement>(null);

  const addProduct = (product: Product) => {
    dispatch(addCart(product));
  };

  useEffect(() => {
    if (!id) return;

    setSelectedImage(null);
    setQuantity(1);
    setThumbsSwiper(null);
    setRelatedProducts([]);

    const cachedProduct = productData && productData._id === id ? productData : undefined;
    void loadProductById(id, cachedProduct);
  }, [id, productData, loadProductById, setRelatedProducts]);

  useEffect(() => {
    const tag = activeProduct?.tags?.[0];
    if (!tag) return;

    void loadRelatedProducts(tag);
  }, [activeProduct?._id, loadRelatedProducts]);

  // Warm every viewer-sized image once per product so thumbnail and
  // prev/next navigation is instant.
  useEffect(() => {
    if (!activeProduct) return;

    const sources = [activeProduct.image, ...(activeProduct.moreImages ?? [])].map(toGalleryImage);

    sources.forEach((src) => preloadImage(getFullImage(src, MEDIUM_IMAGE_SIZE)));
  }, [activeProduct]);

  // Only warm the high-resolution zoom image for the current selection.
  // Preloading every large image would waste bandwidth and memory.
  useEffect(() => {
    if (!mainImage) return;

    preloadImage(getFullImage(mainImage, ZOOM_IMAGE_SIZE), "high");
  }, [mainImage]);

  const handleAddToCart = (e: React.MouseEvent) => {
    if (isFlying || !activeProduct) return;

    setIsFlying(true);

    const button = (e.target as HTMLElement).getBoundingClientRect();
    const cart = document.getElementById("cart")?.getBoundingClientRect();

    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    if (!cart) return;

    const floatingButton = document.createElement("img");
    floatingButton.className =
      "fixed w-12 h-12 bg-blue-500 text-white flex items-center justify-center rounded-full shadow-lg";
    document.body.appendChild(floatingButton);
    floatingButton.src = activeProduct.image;
    floatingButton.style.left = `${button.left + button.width / 2 - 24 + scrollX}px`;
    floatingButton.style.top = `${button.top + button.height / 2 - 24 + scrollY}px`;

    animate(
      floatingButton,
      {
        left: cart.left + cart.width / 2 - 24 + scrollX,
        top: cart.top + cart.height / 2 - 24 + scrollY,
        scale: 0,
      },
      {
        duration: 0.6,
        ease: "easeInOut",
        onComplete: () => {
          floatingButton.remove();
          setIsFlying(false);
          addProduct({ ...activeProduct, qty: quantity } as Product & {
            qty: number;
          });
        },
      },
    );
  };

  if (!activeProduct) {
    if (!id || detailError) {
      return (
        <div className="container-custom py-16 text-center">
          <h2 className="mb-4 text-2xl font-bold">Product Not Found</h2>
          <p className="mb-8">The product you're looking for doesn't exist or has been removed.</p>
          <Link to="/products" className="btn btn-primary">
            Back to Products
          </Link>
        </div>
      );
    }

    return (
      <div className="container-custom flex justify-center py-16">
        <div className="border-primary h-12 w-12 animate-spin rounded-full border-t-2 border-b-2" />
      </div>
    );
  }

  const description = activeProduct.description ?? {};

  return (
    <div className="container-sp mx-auto overflow-x-hidden py-4">
      <div ref={cartRef} className="absolute -top-20 -right-40 opacity-0" />

      {/* Breadcrumbs */}
      <nav className="mb-4">
        <ol className="flex pl-4 text-sm">
          <li className="flex items-center">
            <Link to="/" className="hover:text-primary noEffect text-gray-500">
              Home
            </Link>
            <ChevronRight className="mx-2 h-4 w-4 text-gray-400" />
          </li>
          <li className="flex items-center">
            <Link to="/products" className="hover:text-primary noEffect text-gray-500">
              Products
            </Link>
            <ChevronRight className="mx-2 h-4 w-4 text-gray-400" />
          </li>
          <li className="truncate font-medium text-gray-700">{activeProduct.title}</li>
        </ol>
      </nav>

      {/* Product Details */}
      <div className="rounded-xl bg-white shadow-sm">
        <div className="md:flex">
          {/* Images */}
          <div className="relative z-50 flex h-150 gap-3 p-6 pr-0">
            <div className="flex h-full w-16 shrink-0 flex-col items-center gap-2">
              <button
                type="button"
                aria-label="Previous product image"
                onClick={() => selectImage(currentImageIndex - 1)}
                disabled={!hasPreviousImage}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronUp className="h-4 w-4" />
              </button>

              <Swiper
                key={activeProduct._id}
                direction="vertical"
                slidesPerView="auto"
                slidesOffsetAfter={480}
                spaceBetween={8}
                mousewheel={true}
                modules={[Mousewheel]}
                observer={true}
                observeParents={true}
                resizeObserver={true}
                speed={500}
                className="min-h-0 w-full flex-1"
                onSwiper={setThumbsSwiper}
                onSlideChange={(swiper) => {
                  const src = galleryImages[swiper.activeIndex];

                  if (src && activeProduct) {
                    setSelectedImage({ productId: activeProduct._id, src });
                  }
                }}
              >
                {galleryImages.map((src, i) => {
                  return (
                    <SwiperSlide
                      key={`${activeProduct._id}-${i}`}
                      className="h-16! w-16 select-none"
                    >
                      <button
                        type="button"
                        aria-label={`View image ${i + 1}`}
                        aria-pressed={mainImage === src}
                        onClick={() => selectImage(i)}
                        className={`block h-16 w-16 overflow-hidden rounded-md border-2 ${
                          mainImage === src ? "border-blue-500" : "border-transparent"
                        }`}
                      >
                        <ProductImage
                          src={src}
                          size="64.64"
                          variants={THUMBNAIL_SOURCES}
                          sizes="64px"
                          alt=""
                          width={64}
                          height={64}
                          className="h-full w-full"
                          compactFallback
                        />
                      </button>
                    </SwiperSlide>
                  );
                })}
              </Swiper>

              <button
                type="button"
                aria-label="Next product image"
                onClick={() => selectImage(currentImageIndex + 1)}
                disabled={!hasNextImage}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            <div className="relative z-40 mb-4 flex h-150 min-w-125 items-center">
              {mainImage && (
                <EasyZoomOnHover
                  key={activeProduct._id}
                  delayTimer={0}
                  mainImage={{
                    alt: activeProduct.title,
                    src: getFullImage(mainImage, MEDIUM_IMAGE_SIZE),
                  }}
                  zoomImage={{
                    src: getFullImage(mainImage, ZOOM_IMAGE_SIZE),
                  }}
                  zoomFactor={2.5}
                  distance={1}
                  loadingIndicator={<ProductImageSkeleton />}
                />
              )}
            </div>
          </div>

          {/* Product Info */}
          <div className="relative z-0 p-6 md:w-1/2 md:p-8">
            <div>
              <h1 className="text-text mb-2 text-2xl font-bold md:text-3xl">
                {activeProduct.title}
              </h1>
              <StarVotes product={activeProduct} />

              <p className="text-primary mb-6 text-3xl font-bold">${activeProduct.price}</p>

              <p
                className="mb-6 text-gray-600"
                dangerouslySetInnerHTML={{
                  __html: sanitizeProductHtml(description.body1),
                }}
              />

              {/* Quantity */}
              <div className="mb-6">
                <h3 className="mb-2 text-sm font-medium text-gray-700">Quantity</h3>
                <div className="flex items-center">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="flex h-10 w-10 items-center justify-center rounded-l-md border border-gray-300 text-gray-600 hover:bg-gray-100"
                  >
                    -
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-10 w-16 appearance-none border-t border-b border-gray-300 text-center focus:outline-none"
                  />
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-r-md border border-gray-300 text-gray-600 hover:bg-gray-100"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Stock Status */}
              <div className="mb-6">
                <span
                  className={`inline-flex items-center ${
                    activeProduct.inStock ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {activeProduct.inStock ? (
                    <Check className="mr-1 h-5 w-5" />
                  ) : (
                    <X className="mr-1 h-5 w-5" />
                  )}
                  {activeProduct.inStock ? "Available For Purchase" : "Out of Stock"}
                </span>
              </div>

              {/* Add to Cart Button */}
              <div className="flex space-x-4">
                <button
                  className="grow cursor-pointer rounded-lg bg-blue-600 text-lg font-bold text-white duration-200 active:brightness-75"
                  disabled={!activeProduct.inStock}
                  onClick={handleAddToCart}
                  ref={imgRef}
                >
                  Add to Cart
                </button>

                <button className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100">
                  <Heart className="h-6 w-6" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Product Description */}
        {description.body2 && (
          <div className="mt-10 border-t border-gray-200 px-12 md:p-4 md:px-6">
            <h2 className="mb-4 text-xl font-bold">Description</h2>
            <div>
              <p
                className="mb-6 text-gray-700"
                dangerouslySetInnerHTML={{
                  __html: sanitizeProductHtml(description.body2),
                }}
              />
              {description.warning && (
                <p
                  className="mb-6 text-sm text-gray-600"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeProductHtml(description.warning),
                  }}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Related Products */}
      <div className="mt-12 px-6">
        <h2 className="mb-6 text-2xl font-bold max-md:text-center">Related Products</h2>
        <div className="grid grid-cols-2 gap-6 max-lg:px-4 sm:grid-cols-4 lg:grid-cols-6">
          {relatedProducts
            ?.filter((product) => product._id !== activeProduct._id)
            .map((product) => (
              <div
                key={product._id}
                className="overflow-hidden rounded-lg bg-white shadow-md transition-transform hover:scale-[1.02] hover:shadow-lg"
              >
                <Link to={`/product/${product._id}`} state={{ productData: product }}>
                  <div className="relative">
                    <ProductImage
                      src={product.image}
                      size="256.256"
                      variants={RELATED_IMAGE_SOURCES}
                      sizes={RELATED_IMAGE_SIZES}
                      alt={product.title}
                      width={400}
                      height={400}
                      className="h-48 w-full"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="text-text mb-1 truncate text-lg font-semibold">
                      {product.title}
                    </h3>
                    <StarVotes product={product} />
                    <span className="text-primary font-bold">${product.price.toFixed(2)}</span>
                  </div>
                </Link>
              </div>
            ))}
          {relatedLoading &&
            Array(6)
              .fill(null)
              .map((_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      </div>
    </div>
  );
};

export default ProductSinglePage;
