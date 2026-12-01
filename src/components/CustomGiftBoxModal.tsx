import { Check, Flame, Gift, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import type { GiftWrapTier, Product, ProductVariant } from '../types/store';
import { formatINR, getVariantPrice } from '../utils/commerce';

interface CustomGiftBoxModalProps {
  isOpen: boolean;
  initialGiftWrap: GiftWrapTier;
  initialRecipient: string;
  initialMessage: string;
  onClose: () => void;
  onAddGiftBoxToCart: (params: {
    items: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
    giftWrap: GiftWrapTier;
    giftRecipient: string;
    giftMessage: string;
  }) => void;
}

const GIFT_ELIGIBLE_CURATED_IDS = [
  'a2-bilona-cow-ghee-jar',
  'sampoorna-pooja-samagri-kit',
  'brass-puja-thali-7pc',
  'brass-krishna-idol-8in',
  'akhand-jyoti-brass-diya',
  'hawan-dhoop-bhimseni-kapoor-kit',
  'copper-kalash-tulsi-rudraksha-set',
  'rajasthani-meenakari-box',
  'carved-jali-lantern',
  'royal-meenakari-camel',
  'jaipuri-bandhani-pooja-chunri',
  'royal-rajasthani-shagun-hamper',
];

const GIFT_PRESETS: Array<{ id: string; label: string; productIds: string[] }> = [
  {
    id: 'diwali-blessing',
    label: 'Diwali Shubh Labh Trio',
    productIds: [
      'akhand-jyoti-brass-diya',
      'hawan-dhoop-bhimseni-kapoor-kit',
      'rajasthani-meenakari-box',
    ],
  },
  {
    id: 'griha-pravesh',
    label: 'Griha Pravesh Hamper',
    productIds: [
      'a2-bilona-cow-ghee-jar',
      'sampoorna-pooja-samagri-kit',
      'copper-kalash-tulsi-rudraksha-set',
    ],
  },
];

export function CustomGiftBoxModal({
  isOpen,
  initialGiftWrap,
  initialRecipient,
  initialMessage,
  onClose,
  onAddGiftBoxToCart,
}: CustomGiftBoxModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'akhand-jyoti-brass-diya',
    'rajasthani-meenakari-box',
  ]);
  const [giftWrap, setGiftWrap] = useState<GiftWrapTier>(
    initialGiftWrap === 'none' ? 'velvet' === 'velvet' ? 'trunk' : 'trunk' : initialGiftWrap
  );
  const [recipient, setRecipient] = useState(initialRecipient);
  const [message, setMessage] = useState(initialMessage);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    setGiftWrap(initialGiftWrap === 'none' ? 'trunk' : initialGiftWrap);
    setRecipient(initialRecipient);
    setMessage(initialMessage);
  }, [isOpen, initialGiftWrap, initialRecipient, initialMessage]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const curatedProducts = useMemo(
    () =>
      GIFT_ELIGIBLE_CURATED_IDS.map((id) => CATALOG_PRODUCTS.find((p) => p.id === id)).filter(
        (p): p is Product => Boolean(p)
      ),
    []
  );

  const wrapProduct = useMemo(
    () => CATALOG_PRODUCTS.find((p) => p.id === 'heritage-gift-box-wrap'),
    []
  );

  if (!isOpen) return null;

  const selectedProducts = curatedProducts.filter((p) => selectedIds.includes(p.id));
  const itemsTotal = selectedProducts.reduce((sum, p) => sum + p.price, 0);

  const selectedWrapVariant =
    giftWrap === 'trunk'
      ? wrapProduct?.variants.find((v) => v.id === 'velvet-trunk')
      : giftWrap === 'potli'
        ? wrapProduct?.variants.find((v) => v.id === 'bandhani-potli')
        : undefined;
  const wrapPrice =
    wrapProduct && selectedWrapVariant ? getVariantPrice(wrapProduct, selectedWrapVariant) : 0;

  const grandTotal = itemsTotal + wrapPrice;
  const isValidSelection = selectedProducts.length >= 2 && selectedProducts.length <= 5;

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSelection) return;

    const additions: Array<{ product: Product; variant: ProductVariant; quantity: number }> =
      selectedProducts.map((p) => ({
        product: p,
        variant: p.variants[0],
        quantity: 1,
      }));

    if (wrapProduct && selectedWrapVariant) {
      additions.push({
        product: wrapProduct,
        variant: selectedWrapVariant,
        quantity: 1,
      });
    }

    onAddGiftBoxToCart({
      items: additions,
      giftWrap,
      giftRecipient: recipient.trim().slice(0, 60),
      giftMessage: message.trim().slice(0, 170),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-gift-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/65 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Custom Gift Box builder"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#A67926]">
          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Custom Festive Gift Box &amp; Shubh Sandesh</span>
        </p>
        <h2
          id="custom-gift-heading"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Curate Your Festive Shagun Hamper
        </h2>
        <p className="mt-1.5 text-sm text-[#6B4D40]">
          Select 2 to 5 handcrafted devotional or Rajasthani pieces, choose royal presentation
          wrapping, and add a personal Shubh Sandesh blessing printed on your parcel &amp; invoice.
        </p>

        {/* Quick Curated Combos */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#5C141B]">Quick Fill:</span>
          {GIFT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedIds(preset.productIds)}
              className="rounded-md border border-[#C9AD82] bg-[#FCF8F0] px-3 py-1.5 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          {/* Step 1: Select 2-5 Treasures */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
                1. Pick 2–5 Craft &amp; Puja Items ({selectedIds.length}/5 selected)
              </h3>
              {!isValidSelection ? (
                <span className="text-xs font-semibold text-[#6D1B23]">
                  Select at least 2 items
                </span>
              ) : null}
            </div>

            <ul className="mt-2.5 grid max-h-64 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {curatedProducts.map((product) => {
                const chosen = selectedIds.includes(product.id);
                const disabledAdd = !chosen && selectedIds.length >= 5;
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      disabled={disabledAdd}
                      onClick={() => toggleProduct(product.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer disabled:opacity-50 ${
                        chosen
                          ? 'border-[#6D1B23] bg-[#FFF7E8] shadow-xs'
                          : 'border-[#DFC9A6] bg-[#FCF8F0] hover:border-[#6D1B23]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {brokenImages[product.id] ? (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#DFC9A6] bg-[#F1E2CA] text-[#6D1B23]">
                            <Flame className="h-4 w-4" aria-hidden="true" />
                          </div>
                        ) : (
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [product.id]: true }))
                            }
                            className="h-11 w-11 shrink-0 rounded-md border border-[#DFC9A6] object-cover bg-[#F1E2CA]"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#2D1610]">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#6B4D40] tabular-nums">
                            {product.origin} ·{' '}
                            <strong className="text-[#6D1B23]">{formatINR(product.price)}</strong>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          chosen
                            ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                            : 'border-[#C9AD82] bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Step 2: Gift Presentation Packaging */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
              2. Select Presentation Packaging
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  {
                    id: 'trunk',
                    title: 'Jaipuri Velvet & Gold Trunk',
                    detail: 'Rigid maroon-gold keepsake box + foil seal',
                    priceText: '₹149',
                  },
                  {
                    id: 'potli',
                    title: 'Bandhani Silk Potli & Ribbon',
                    detail: 'Hand-loomed tie-dye silk pouch & scroll',
                    priceText: '₹99',
                  },
                  {
                    id: 'none',
                    title: 'Complimentary Kraft Wrap',
                    detail: 'Minimal festive paper & Shubh Sandesh card',
                    priceText: 'Free',
                  },
                ] as { id: GiftWrapTier; title: string; detail: string; priceText: string }[]
              ).map((tier) => {
                const active = giftWrap === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setGiftWrap(tier.id)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                        : 'border-[#DFC9A6] bg-[#FCF8F0] text-[#2D1610] hover:border-[#6D1B23]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{tier.title}</span>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          active ? 'text-[#F2D58B]' : 'text-[#6D1B23]'
                        }`}
                      >
                        {tier.priceText}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? 'text-[#F2DFC0]' : 'text-[#6B4D40]'
                      }`}
                    >
                      {tier.detail}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Recipient & Personalised Message */}
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
              <Sparkles className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
              <span>3. Personalised Shubh Sandesh Card (Optional)</span>
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="gift-recipient-input"
                  className="block text-xs font-semibold text-[#2D1610]"
                >
                  Recipient Name
                </label>
                <input
                  id="gift-recipient-input"
                  type="text"
                  maxLength={60}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="e.g. Maa & Babuji"
                  className="mt-1 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="gift-message-input"
                  className="block text-xs font-semibold text-[#2D1610]"
                >
                  Blessing / Gift Note ({message.length}/170)
                </label>
                <input
                  id="gift-message-input"
                  type="text"
                  maxLength={170}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="e.g. Wishing peace, light and Shubh Deepavali."
                  className="mt-1 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Summary & CTA */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#D4A64A] bg-[#FCF2DC] p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-[#5C141B]">
                Custom Hamper ({selectedProducts.length} items
                {wrapPrice > 0 ? ' + Royal Gift Wrap' : ''})
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold text-[#6D1B23] tabular-nums">
                {formatINR(grandTotal)}
              </p>
            </div>
            <button
              type="submit"
              disabled={!isValidSelection}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-5 py-3 text-sm font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] disabled:opacity-55 whitespace-nowrap cursor-pointer"
            >
              <Gift className="h-4 w-4" aria-hidden="true" />
              <span>Add Custom Gift Box to Cart</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
