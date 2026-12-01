import { Box, Flame, Heart, Scale, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../types/store';
import { formatINR, getDiscountPercent } from '../utils/commerce';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  isCompared?: boolean;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onOpenDetail: (product: Product, startIn3D?: boolean) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  isCompared = false,
  onToggleWishlist,
  onToggleCompare,
  onQuickAdd,
  onOpenDetail,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const discountPct = getDiscountPercent(product.price, product.originalPrice);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] shadow-xs transition-transform duration-150 hover:-translate-y-0.5">
      <div className="relative aspect-[216/155] w-full overflow-hidden bg-[#F1E2CA]">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          aria-label={`View details for ${product.name}`}
          className="block h-full w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6D1B23]"
        >
          {imgFailed ? (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4E3C3] via-[#EAD2A7] to-[#DFBC81] px-3 text-center text-[#5C141B]">
              <Flame className="h-6 w-6 text-[#8C5820]" aria-hidden="true" />
              <span className="mt-1.5 line-clamp-2 font-display text-sm font-bold leading-tight">
                {product.name}
              </span>
            </div>
          ) : (
            <img
              src={product.image}
              alt={product.imageAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}
        </button>

        {product.badge ? (
          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-sm bg-[#6D1B23] px-3 py-0.5 text-[11px] font-semibold tracking-wide text-[#FFF7E8] shadow-xs">
            {product.badge}
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => onOpenDetail(product, true)}
          aria-label={`Inspect ${product.name} in 3D`}
          title="3D View"
          className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-[#2D1610]/85 px-2 py-1 text-[10px] font-bold text-[#F2D58B] shadow-xs transition-colors hover:bg-[#5C141B] cursor-pointer"
        >
          <Box className="h-3 w-3" aria-hidden="true" />
          <span>3D</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          aria-pressed={isWishlisted}
          className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full border border-[#C9AD82]/80 bg-[#FAF1E0] text-[#5C141B] shadow-xs transition-colors hover:bg-white cursor-pointer"
        >
          <Heart
            className={`h-4 w-4 ${isWishlisted ? 'fill-[#6D1B23] text-[#6D1B23]' : 'text-[#5C141B]'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          <p className="text-[10.5px] font-medium text-[#7B6051] truncate">
            {product.category} · {product.origin}
          </p>
          <h3 className="mt-0.5 font-serif-body text-[13.5px] font-semibold leading-snug text-[#2D1610] line-clamp-1">
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="text-left hover:text-[#6D1B23] cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className="text-[15px] font-bold text-[#6D1B23]">
              {formatINR(product.price)}
            </span>
            {product.originalPrice > product.price ? (
              <span className="text-xs text-[#8A7061] line-through">
                {formatINR(product.originalPrice)}
              </span>
            ) : null}
            {discountPct > 0 ? (
              <span className="rounded-sm bg-[#F5DEAF] px-1.5 py-0.5 text-[10px] font-bold text-[#6D1B23]">
                {discountPct}% OFF
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1" aria-label={`Rated ${product.rating} out of 5 stars (${product.reviewCount} reviews)`}>
              <div className="flex items-center gap-0.5 text-[#D4972A]">
                {[0, 1, 2, 3, 4].map((star) => (
                  <Star
                    key={star}
                    className="h-3 w-3 fill-[#D4972A] text-[#D4972A]"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span className="text-[11px] text-[#6B4D40] tabular-nums">
                ({product.reviewCount})
              </span>
            </div>

            {onToggleCompare ? (
              <button
                type="button"
                onClick={() => onToggleCompare(product.id)}
                aria-pressed={isCompared}
                aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  isCompared
                    ? 'bg-[#6D1B23] text-[#FFF7E8]'
                    : 'text-[#6B4D40] hover:bg-[#F3E2C3] hover:text-[#5C141B]'
                }`}
              >
                <Scale className="h-3 w-3" aria-hidden="true" />
                <span>{isCompared ? 'Added' : 'Compare'}</span>
              </button>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onQuickAdd(product)}
          aria-label={`Add ${product.name} to cart`}
          className="mt-3 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D1B23] cursor-pointer whitespace-nowrap"
        >
          <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add to Cart</span>
        </button>
      </div>
    </article>
  );
}
