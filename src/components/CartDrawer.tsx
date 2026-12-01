import { ChevronDown, ChevronUp, Gift, Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CartItem, CartTotals, GiftWrapTier } from '../types/store';
import { formatINR } from '../utils/commerce';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  totals: CartTotals;
  promoCode: string;
  giftWrap: GiftWrapTier;
  giftRecipient: string;
  giftMessage: string;
  onClose: () => void;
  onUpdateQuantity: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onApplyPromo: (code: string) => void;
  onSelectGiftWrap: (tier: GiftWrapTier) => void;
  onChangeGiftRecipient: (val: string) => void;
  onChangeGiftMessage: (val: string) => void;
  onOpenGiftBoxBuilder: () => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  totals,
  promoCode,
  giftWrap,
  giftRecipient,
  giftMessage,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onApplyPromo,
  onSelectGiftWrap,
  onChangeGiftRecipient,
  onChangeGiftMessage,
  onOpenGiftBoxBuilder,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [giftPanelOpen, setGiftPanelOpen] = useState(false);

  useEffect(() => {
    setPromoInput(promoCode);
  }, [promoCode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const progressPct = Math.min(
    100,
    Math.round(((totals.subtotal - totals.discount) / totals.freeShippingThreshold) * 100)
  );

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    onApplyPromo(cleaned);
    if (!cleaned) {
      setPromoFeedback('Promo code cleared.');
    } else if (
      cleaned === 'AKSHAT10' ||
      cleaned === 'PADHARO10' ||
      cleaned === 'POOJA10' ||
      cleaned === 'KIT12' ||
      cleaned === 'JYOTI10' ||
      /^AJREF[A-Z0-9]{4,16}$/.test(cleaned) ||
      /^AJ-REF-[A-Z0-9]{4,16}$/.test(cleaned) ||
      (cleaned === 'PUNYA100' && totals.subtotal >= 799) ||
      (cleaned === 'FESTIVE500' && totals.subtotal >= 2999)
    ) {
      setPromoFeedback(`Applied ${cleaned}`);
    } else if (cleaned === 'PUNYA100') {
      setPromoFeedback('PUNYA100 applies on orders ₹799 and above.');
    } else if (cleaned === 'FESTIVE500') {
      setPromoFeedback('FESTIVE500 applies on orders ₹2,999 and above.');
    } else {
      setPromoFeedback('Invalid code. Try AKSHAT10, KIT12, JYOTI10, or POOJA10.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l-2 border-[#D4A64A]/65 bg-[#FBF5E9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#DFC9A6] bg-[#6D1B23] px-6 py-4 text-[#FFF7E8]">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-bold">Your Cart</h2>
            <span className="text-sm text-[#F2D58B] tabular-nums">({totals.itemCount})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {items.length > 0 ? (
          <div className="border-b border-[#DFC9A6] bg-[#F3E2C3]/65 px-6 py-3">
            <p className="text-xs font-semibold text-[#5C141B]">
              {totals.freeShippingRemaining === 0
                ? 'Free shipping unlocked on your order above ₹999.'
                : `Add ${formatINR(totals.freeShippingRemaining)} more to unlock free shipping.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#D9C4A3]">
              <div
                className="h-full bg-[#6D1B23] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingCart className="h-10 w-10 text-[#A67926]/65" aria-hidden="true" />
              <h3 className="mt-4 font-display text-2xl font-bold text-[#5C141B]">
                Your cart is empty
              </h3>
              <p className="mt-2 max-w-xs text-sm text-[#6B4D40]">
                Explore brass puja thalis, Krishna idols, Meenakari boxes, and carved
                jali lanterns to begin shopping.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 min-h-[42px] rounded-md bg-[#6D1B23] px-5 py-2 text-sm font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#DFC9A6]">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.variantId}`}
                  className="flex gap-4 py-4 first:pt-0"
                >
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-[#DFC9A6] bg-[#F1E2CA]">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif-body text-sm font-semibold text-[#2D1610] leading-snug">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6B4D40]">
                          {item.origin} · {item.variantLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.variantId)}
                        aria-label={`Remove ${item.name} (${item.variantLabel})`}
                        className="rounded p-1.5 text-[#6B4D40] hover:text-[#6D1B23] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded border border-[#C9AD82] bg-[#FCF8F0]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(item.productId, item.variantId, -1)
                          }
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(item.productId, item.variantId, 1)
                          }
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="text-sm font-bold text-[#6D1B23] tabular-nums">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 ? (
          <div className="border-t border-[#DFC9A6] bg-[#FCF8F0] px-6 py-4">
            {/* Gift Wrapping & Personalised Shubh Sandesh Toggle */}
            <div className="mb-3 rounded-lg border border-[#D4A64A]/65 bg-[#FBF3E2] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setGiftPanelOpen((prev) => !prev)}
                  className="flex flex-1 items-center gap-2 text-left text-xs font-semibold text-[#5C141B] cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5 text-[#A67926] shrink-0" aria-hidden="true" />
                  <span>
                    {giftWrap === 'trunk'
                      ? 'Velvet Gift Trunk (₹149) Added'
                      : giftWrap === 'potli'
                        ? 'Bandhani Silk Potli (₹99) Added'
                        : giftMessage
                          ? 'Shubh Sandesh Note Attached'
                          : 'Add Royal Gift Wrap & Message'}
                  </span>
                  {giftPanelOpen ? (
                    <ChevronUp className="ml-auto h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGiftBoxBuilder();
                  }}
                  className="shrink-0 text-[11px] font-bold text-[#6D1B23] underline hover:text-[#541218] cursor-pointer"
                >
                  Gift Builder
                </button>
              </div>

              {giftPanelOpen ? (
                <div className="mt-2.5 space-y-2 border-t border-[#DFC9A6] pt-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'none', label: 'No Wrap (₹0)' },
                        { id: 'potli', label: 'Potli (₹99)' },
                        { id: 'trunk', label: 'Trunk (₹149)' },
                      ] as { id: GiftWrapTier; label: string }[]
                    ).map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onSelectGiftWrap(tier.id)}
                        className={`rounded border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                          giftWrap === tier.id
                            ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                            : 'border-[#C9AD82] bg-white text-[#5C141B]'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    value={giftRecipient}
                    onChange={(e) => onChangeGiftRecipient(e.target.value)}
                    placeholder="Recipient name (optional)"
                    aria-label="Gift recipient name"
                    className="h-8 w-full rounded border border-[#C9AD82] bg-white px-2.5 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={170}
                    value={giftMessage}
                    onChange={(e) => onChangeGiftMessage(e.target.value)}
                    placeholder="Shubh Sandesh message for recipient..."
                    aria-label="Gift message"
                    className="h-8 w-full rounded border border-[#C9AD82] bg-white px-2.5 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                  />
                </div>
              ) : null}
            </div>

            <form onSubmit={handlePromoSubmit} className="flex gap-2">
              <label htmlFor="promo-code-input" className="sr-only">
                Promo code
              </label>
              <input
                id="promo-code-input"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (try AKSHAT10)"
                className="h-10 flex-1 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] uppercase placeholder:normal-case focus:border-[#6D1B23] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 rounded-md border border-[#6D1B23] px-4 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-white cursor-pointer"
              >
                Apply
              </button>
            </form>
            {promoFeedback ? (
              <p className="mt-1.5 text-xs text-[#5C141B]">{promoFeedback}</p>
            ) : null}

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-[#6B4D40]">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 ? (
                <div className="flex justify-between text-[#5C141B] font-medium">
                  <dt>{totals.discountLabel}</dt>
                  <dd className="tabular-nums">−{formatINR(totals.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between text-[#6B4D40]">
                <dt>Shipping</dt>
                <dd className="tabular-nums">
                  {totals.shipping === 0 ? 'Free' : formatINR(totals.shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#DFC9A6] pt-2.5 text-base font-bold text-[#2D1610]">
                <dt>Total</dt>
                <dd className="text-[#6D1B23] tabular-nums">{formatINR(totals.total)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-5 min-h-[46px] w-full rounded-md bg-[#6D1B23] px-5 py-3 text-sm font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] cursor-pointer"
            >
              Proceed to Checkout · {formatINR(totals.total)}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
