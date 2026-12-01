import { Box, Flame, Heart, Image as ImageIcon, Minus, Plus, QrCode, Scale, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { buildSerialForProduct } from '../data/authenticity';
import type { Product, ProductVariant } from '../types/store';
import { formatINR, getDiscountPercent, getVariantPrice } from '../utils/commerce';
import { PincodeServiceabilityWidget } from './PincodeServiceabilityWidget';
import { Product3DViewer } from './Product3DViewer';

interface ProductDetailModalProps {
  product: Product | null;
  initialViewMode?: 'photo' | '3d';
  isWishlisted: boolean;
  isCompared?: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (productId: string) => void;
  onVerifyAuthenticity?: (serialCode: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  initialViewMode = 'photo',
  isWishlisted,
  isCompared = false,
  onClose,
  onToggleWishlist,
  onToggleCompare,
  onVerifyAuthenticity,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [imgFailed, setImgFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'photo' | '3d'>(initialViewMode);

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id ?? '');
      setQuantity(1);
      setImgFailed(false);
      setViewMode(initialViewMode);
    }
  }, [product, initialViewMode]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const unitPrice = activeVariant ? getVariantPrice(product, activeVariant) : product.price;
  const originalUnitPrice = product.originalPrice + (activeVariant?.priceOffset ?? 0);
  const discountPct = getDiscountPercent(unitPrice, originalUnitPrice);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/65 bg-[#FBF5E9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#DFC9A6] bg-[#FCF8F0] text-[#5C141B] hover:bg-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col bg-[#F1E2CA] lg:col-span-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#DFC9A6] bg-[#FCF8F0] px-4 py-2.5">
              <div className="inline-flex rounded-md border border-[#C9AD82] bg-[#FBF5E9] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  aria-pressed={viewMode === 'photo'}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold cursor-pointer ${
                    viewMode === 'photo'
                      ? 'bg-[#6D1B23] text-[#FFF7E8]'
                      : 'text-[#5C141B] hover:bg-[#F3E2C3]'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  aria-pressed={viewMode === '3d'}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold cursor-pointer ${
                    viewMode === '3d'
                      ? 'bg-[#6D1B23] text-[#FFF7E8]'
                      : 'text-[#5C141B] hover:bg-[#F3E2C3]'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D Craft View</span>
                </button>
              </div>

              {onVerifyAuthenticity ? (
                <button
                  type="button"
                  onClick={() => onVerifyAuthenticity(buildSerialForProduct(product.id))}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D1B23] hover:underline cursor-pointer"
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verify Craft QR</span>
                </button>
              ) : null}
            </div>

            <div className="aspect-[4/3] flex-1 w-full lg:aspect-auto lg:min-h-[400px]">
              {viewMode === '3d' ? (
                <Product3DViewer product={product} />
              ) : imgFailed ? (
                <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4E3C3] via-[#EAD2A7] to-[#DFBC81] p-6 text-center text-[#5C141B]">
                  <Flame className="h-10 w-10 text-[#8C5820]" aria-hidden="true" />
                  <p className="mt-3 font-display text-2xl font-bold">{product.name}</p>
                  <p className="mt-1 text-xs text-[#6B4D40]">{product.subtitle}</p>
                </div>
              ) : (
                <img
                  src={product.image}
                  alt={product.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.1em] text-[#A67926] font-semibold">
                <span>{product.origin}</span>
                <span aria-hidden="true">·</span>
                <span>{product.artisanGuild}</span>
              </div>

              <h2
                id="pdp-title"
                className="mt-2 font-display text-3xl font-bold leading-tight text-[#5C141B]"
              >
                {product.name}
              </h2>

              <div className="mt-2 flex items-center gap-1.5">
                <div className="flex items-center gap-0.5 text-[#D4972A]">
                  {[0, 1, 2, 3, 4].map((s) => (
                    <Star key={s} className="h-3.5 w-3.5 fill-[#D4972A]" aria-hidden="true" />
                  ))}
                </div>
                <span className="text-xs text-[#6B4D40] tabular-nums">
                  {product.rating} ({product.reviewCount} reviews)
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-[#6D1B23]">
                  {formatINR(unitPrice)}
                </span>
                {originalUnitPrice > unitPrice ? (
                  <span className="text-sm text-[#8A7061] line-through">
                    {formatINR(originalUnitPrice)}
                  </span>
                ) : null}
                {discountPct > 0 ? (
                  <span className="rounded-sm bg-[#F5DEAF] px-2 py-0.5 text-xs font-bold text-[#6D1B23]">
                    {discountPct}% OFF
                  </span>
                ) : null}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#6B4D40]">
                {product.description}
              </p>

              <dl className="mt-5 space-y-2 border-y border-[#DFC9A6] py-3.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="font-semibold text-[#2D1610]">Materials</dt>
                  <dd className="text-right text-[#6B4D40]">{product.materials}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="font-semibold text-[#2D1610]">Dimensions</dt>
                  <dd className="text-right text-[#6B4D40]">{product.dimensions}</dd>
                </div>
              </dl>

              <div className="mt-4">
                <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
                  Select Variant
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const selected = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        aria-pressed={selected}
                        className={`min-h-[38px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                            : 'border-[#C9AD82] bg-[#FCF8F0] text-[#2D1610] hover:border-[#6D1B23]'
                        }`}
                      >
                        {variant.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                <PincodeServiceabilityWidget
                  compact
                  weightKg={Math.max(0.5, quantity * 0.5)}
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-md border border-[#C9AD82] bg-[#FCF8F0]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-11 w-10 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="w-8 text-center text-sm font-semibold tabular-nums"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-11 w-10 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeVariant) {
                    onAddToCart(product, activeVariant, quantity);
                    onClose();
                  }
                }}
                className="flex-1 min-h-[44px] rounded-md bg-[#6D1B23] px-5 py-2.5 text-sm font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] cursor-pointer whitespace-nowrap"
              >
                Add to Cart · {formatINR(unitPrice * quantity)}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="flex h-11 w-11 items-center justify-center rounded-md border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-white cursor-pointer"
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? 'fill-[#6D1B23] text-[#6D1B23]' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {onToggleCompare ? (
                <button
                  type="button"
                  onClick={() => onToggleCompare(product.id)}
                  aria-pressed={isCompared}
                  aria-label={isCompared ? 'Remove from comparison' : 'Add to compare'}
                  title={isCompared ? 'In comparison tray' : 'Compare'}
                  className={`flex h-11 w-11 items-center justify-center rounded-md border cursor-pointer ${
                    isCompared
                      ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-white'
                  }`}
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
