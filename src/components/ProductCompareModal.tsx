import { Box, ShoppingCart, Star, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { Product } from '../types/store';
import { formatINR, getDiscountPercent } from '../utils/commerce';

interface ProductCompareModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onInspectIn3D: (product: Product) => void;
}

export function ProductCompareModal({
  isOpen,
  products,
  onClose,
  onRemoveProduct,
  onQuickAdd,
  onInspectIn3D,
}: ProductCompareModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product comparison"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#A67926]">
          Side-by-Side Craft Evaluation
        </p>
        <h2
          id="compare-modal-title"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Compare Heritage Crafts ({products.length}/3)
        </h2>

        {products.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-6 text-center text-sm text-[#6B4D40]">
            Select 2 or 3 products using the Compare icon on product cards to compare prices,
            origins, materials, and dimensions side-by-side.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-[#DFC9A6] bg-[#FCF8F0]">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DFC9A6] bg-[#F3E2C3]/65">
                  <th className="w-36 p-3.5 text-[11px] font-bold uppercase tracking-wide text-[#5C141B]">
                    Specification
                  </th>
                  {products.map((prod) => (
                    <th key={prod.id} className="p-3.5 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="h-20 w-24 rounded-lg border border-[#DFC9A6] object-cover bg-[#F1E2CA]"
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveProduct(prod.id)}
                          aria-label={`Remove ${prod.name} from compare`}
                          className="rounded p-1 text-[#6B4D40] hover:text-[#6D1B23] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-2 font-serif-body text-sm font-bold text-[#2D1610]">
                        {prod.name}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFC9A6]">
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Price &amp; Savings</td>
                  {products.map((prod) => {
                    const pct = getDiscountPercent(prod.price, prod.originalPrice);
                    return (
                      <td key={prod.id} className="p-3.5 tabular-nums">
                        <span className="text-base font-bold text-[#6D1B23]">
                          {formatINR(prod.price)}
                        </span>{' '}
                        {prod.originalPrice > prod.price ? (
                          <span className="text-[#8A7061] line-through">
                            {formatINR(prod.originalPrice)}
                          </span>
                        ) : null}
                        {pct > 0 ? (
                          <span className="ml-1.5 rounded bg-[#F5DEAF] px-1.5 py-0.5 text-[10px] font-bold text-[#6D1B23]">
                            {pct}% OFF
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Rating</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#2D1610]">
                        <Star className="h-3.5 w-3.5 fill-[#D4972A] text-[#D4972A]" aria-hidden="true" />
                        {prod.rating} ({prod.reviewCount} reviews)
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Origin &amp; Guild</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5 text-[#5A3D31]">
                      <strong>{prod.origin}</strong> · {prod.artisanGuild}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Materials</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5 text-[#5A3D31] leading-relaxed">
                      {prod.materials}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Dimensions</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5 text-[#5A3D31]">
                      {prod.dimensions}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Variants</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5 text-[#5A3D31]">
                      {prod.variants.map((v) => v.label).join(' · ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#5C141B]">Actions</td>
                  {products.map((prod) => (
                    <td key={prod.id} className="p-3.5">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickAdd(prod)}
                          className="inline-flex items-center gap-1 rounded bg-[#6D1B23] px-3 py-1.5 text-[11px] font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                        >
                          <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                          <span>Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspectIn3D(prod);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#6D1B23] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                        >
                          <Box className="h-3 w-3" aria-hidden="true" />
                          <span>3D View</span>
                        </button>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
