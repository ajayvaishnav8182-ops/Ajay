import {
  Award,
  BookOpen,
  Calendar,
  Gift,
  Hammer,
  QrCode,
  Repeat,
  Sparkles,
} from 'lucide-react';
import type { Product, ProductCategory, SortOption } from '../types/store';
import { ProductCard } from './ProductCard';

interface FeaturedProductsSectionProps {
  products: Product[];
  totalCatalogCount: number;
  selectedCategory: ProductCategory;
  searchQuery: string;
  sortBy: SortOption;
  festiveOnly: boolean;
  showAllItems: boolean;
  wishlistIds: string[];
  compareIds?: string[];
  onSelectCategory: (category: ProductCategory) => void;
  onToggleShowAll: () => void;
  onSortChange: (sort: SortOption) => void;
  onResetFilters: () => void;
  onShopFestive: () => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onOpenDetail: (product: Product, startIn3D?: boolean) => void;
  onOpenPoojaSubscription: () => void;
  onOpenGiftBox: () => void;
  onOpenPanchang?: () => void;
  onOpenAstha?: () => void;
  onOpenBuildKit?: () => void;
  onOpenQrVerify?: () => void;
  onOpenLoyalty?: () => void;
  onOpenJyotiAi?: () => void;
}

const FILTER_CATEGORIES: ProductCategory[] = [
  'All',
  'Puja & Spiritual',
  'Idols & Statues',
  'Rajasthani Handicrafts',
  'Decor & Living',
  'Gifts & Festive',
  'Textiles & More',
];

export function FeaturedProductsSection({
  products,
  totalCatalogCount,
  selectedCategory,
  searchQuery,
  sortBy,
  festiveOnly,
  showAllItems,
  wishlistIds,
  compareIds = [],
  onSelectCategory,
  onToggleShowAll,
  onSortChange,
  onResetFilters,
  onShopFestive,
  onToggleWishlist,
  onToggleCompare,
  onQuickAdd,
  onOpenDetail,
  onOpenPoojaSubscription,
  onOpenGiftBox,
  onOpenPanchang,
  onOpenAstha,
  onOpenBuildKit,
  onOpenQrVerify,
  onOpenLoyalty,
  onOpenJyotiAi,
}: FeaturedProductsSectionProps) {
  const isFiltered =
    selectedCategory !== 'All' || searchQuery.trim() !== '' || festiveOnly;

  const initialVisibleCount = 12;
  const displayedProducts =
    !isFiltered && !showAllItems
      ? products.slice(0, initialVisibleCount)
      : products;

  const topRowProducts = displayedProducts.slice(0, 4);
  const additionalRowProducts = displayedProducts.slice(4);

  const headingTitle = festiveOnly
    ? 'Festive & Devotional Collection'
    : selectedCategory !== 'All'
      ? selectedCategory
      : searchQuery.trim()
        ? `Search: "${searchQuery.trim()}"`
        : 'Featured Puja & Heritage Collection';

  return (
    <section
      id="featured-products"
      className="relative bg-parchment-texture pt-8 pb-6"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 8 Columns: Top Featured Row + Filter Controls */}
          <div className="lg:col-span-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 items-center justify-center gap-3 sm:justify-start">
                <span className="hidden h-px flex-1 max-w-[100px] bg-gradient-to-r from-transparent to-[#A67926] sm:block" />
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#5C141B]">
                  {headingTitle}
                </h2>
                <span className="hidden h-px flex-1 max-w-[100px] bg-gradient-to-l from-transparent to-[#A67926] sm:block" />
              </div>

              <div className="flex items-center justify-center gap-2.5 sm:justify-end">
                {isFiltered ? (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="rounded-full border border-[#6D1B23]/40 bg-[#FCF8F0] px-3 py-1 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Clear Filter
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleShowAll}
                    className="rounded-full border border-[#B8925A] bg-[#FCF8F0] px-3 py-1 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer whitespace-nowrap"
                  >
                    {showAllItems
                      ? `Show Top ${initialVisibleCount}`
                      : `View All (${totalCatalogCount})`}
                  </button>
                )}

                <label htmlFor="featured-sort" className="sr-only">
                  Sort products
                </label>
                <select
                  id="featured-sort"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as SortOption)}
                  className="h-8 rounded-full border border-[#B8925A] bg-[#FCF8F0] px-3 text-xs font-medium text-[#2D1610] focus:border-[#6D1B23] focus:outline-none cursor-pointer"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating-desc">Most Reviewed</option>
                </select>
              </div>
            </div>

            {topRowProducts.length === 0 ? (
              <div className="mt-6 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] px-6 py-12 text-center">
                <h3 className="font-display text-2xl font-semibold text-[#5C141B]">
                  No treasures matched your search
                </h3>
                <p className="mt-2 text-sm text-[#6B4D40]">
                  Try searching for ghee, pooja kit, brass, Krishna, Meenakari, or
                  Jaipur, or browse all handcrafted items.
                </p>
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[#6D1B23] px-5 py-2 text-xs font-semibold text-white hover:bg-[#541218] cursor-pointer"
                >
                  Show All Featured Products
                </button>
              </div>
            ) : (
              <div
                data-testid="product-grid"
                className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                {topRowProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    isCompared={compareIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onToggleCompare={onToggleCompare}
                    onQuickAdd={onQuickAdd}
                    onOpenDetail={onOpenDetail}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right 4 Columns: Festive & Devotional Collection Banner */}
          <div className="lg:col-span-4">
            <button
              type="button"
              onClick={onShopFestive}
              aria-label="Shop Festive & Devotional Collection"
              className="group block w-full overflow-hidden rounded-xl border border-[#D4A64A]/65 bg-[#6D1B23] shadow-sm transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D1B23] cursor-pointer"
            >
              <img
                src="/assets/akshat/festive-banner.jpg"
                alt="Festive and Devotional Collection — Make Every Festival More Auspicious with Akshat Jyoti. Shop Festive Collection"
                className="aspect-[426/324] w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
              />
            </button>
          </div>
        </div>

        {/* Interactive Category Tabs + Balanced Full-Width Catalog Grid */}
        <div className="mt-7 border-t border-[#D4A64A]/35 pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter collection by department"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_CATEGORIES.map((category) => {
                const active = selectedCategory === category && !festiveOnly;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectCategory(category)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#6D1B23] text-[#FFF7E8]'
                        : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
                    }`}
                  >
                    {category === 'All' ? `All Treasures (${totalCatalogCount})` : category}
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium text-[#6B4D40] tabular-nums">
              Showing {displayedProducts.length} of {products.length} items
            </p>
          </div>

          {additionalRowProducts.length > 0 ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {additionalRowProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  isCompared={compareIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onQuickAdd={onQuickAdd}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          ) : null}

          {!isFiltered && products.length > initialVisibleCount ? (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={onToggleShowAll}
                className="inline-flex min-h-[42px] items-center justify-center rounded-md border border-[#6D1B23] bg-[#FCF8F0] px-6 py-2 text-xs font-semibold text-[#6D1B23] transition-colors hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer whitespace-nowrap"
              >
                {showAllItems
                  ? `Show Top ${initialVisibleCount} Featured`
                  : `Explore All ${products.length} Heritage & Pooja Items`}
              </button>
            </div>
          ) : null}

          {/* Curated Rituals & Gifting Strip */}
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="flex flex-col justify-between gap-4 rounded-xl border border-[#D4A64A]/70 bg-gradient-to-br from-[#FCF5E6] to-[#F4E3C2] p-5 shadow-xs sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                  <Repeat className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
                  <span>Monthly Mandir Refill · 10% Savings</span>
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-[#5C141B]">
                  Monthly Pooja Subscription Box
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A3D31]">
                  Schedule recurring Bikaner A2 Bilona Cow Ghee, battis, samagri &amp; Bhimseni
                  kapoor on the 1st, 15th, or every Purnima with automatic POOJA10 savings.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPoojaSubscription}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-4 py-2.5 text-xs font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] whitespace-nowrap cursor-pointer"
              >
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Configure Monthly Box</span>
              </button>
            </article>

            <article className="flex flex-col justify-between gap-4 rounded-xl border border-[#D4A64A]/70 bg-gradient-to-br from-[#FCF5E6] to-[#F4E3C2] p-5 shadow-xs sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                  <Gift className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
                  <span>Festive &amp; Wedding Gifting</span>
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-[#5C141B]">
                  Build a Custom Shagun Gift Box
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A3D31]">
                  Pair 2–5 devotional &amp; heritage crafts in a Jaipuri Velvet Trunk or Bandhani
                  Silk Potli with a printed Shubh Sandesh blessing card.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGiftBox}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-md border border-[#6D1B23] bg-[#FFF7E8] px-4 py-2.5 text-xs font-semibold text-[#6D1B23] transition-colors hover:bg-[#6D1B23] hover:text-[#FFF7E8] whitespace-nowrap cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Build Gift Box</span>
              </button>
            </article>
          </div>

          {/* Mandir Studio, Vedic Calendar & Authenticity Suite */}
          <div id="sacred-studio" className="mt-8 border-t border-[#D4A64A]/35 pt-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A67926]">
                  Devotional Wisdom &amp; Craft Verification
                </p>
                <h3 className="mt-0.5 font-display text-2xl font-bold text-[#5C141B]">
                  Mandir Studio &amp; Authenticity Suite
                </h3>
              </div>
              <p className="text-xs text-[#6B4D40]">
                Daily Vedic Tithi, sacred Astha Sutras, custom kits &amp; guild hallmarks
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {onOpenPanchang ? (
                <button
                  type="button"
                  onClick={onOpenPanchang}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <Calendar className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      Hindu Panchang &amp; Festivals
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Daily Vikram Samvat Tithi, Rahu Kaal, Muhurat &amp; +25 daily Punya check-in.
                    </p>
                  </div>
                </button>
              ) : null}

              {onOpenAstha ? (
                <button
                  type="button"
                  onClick={onOpenAstha}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      Astha Sutra &amp; Audio Vidhi
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Devanagari mantras, Aarti lyrics, English meanings &amp; voice recitation.
                    </p>
                  </div>
                </button>
              ) : null}

              {onOpenBuildKit ? (
                <button
                  type="button"
                  onClick={onOpenBuildKit}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <Hammer className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      Build Your Own Pooja Kit
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Curate ghee, battis, vessels &amp; murtis with 12% KIT12 bundle savings.
                    </p>
                  </div>
                </button>
              ) : null}

              {onOpenQrVerify ? (
                <button
                  type="button"
                  onClick={onOpenQrVerify}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <QrCode className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      QR Product Authenticity
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Verify artisan guild hallmark, batch code &amp; master craft provenance.
                    </p>
                  </div>
                </button>
              ) : null}

              {onOpenLoyalty ? (
                <button
                  type="button"
                  onClick={onOpenLoyalty}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      Punya Points &amp; Referrals
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Earn loyalty rewards on every pooja order &amp; share 10% referral blessings.
                    </p>
                  </div>
                </button>
              ) : null}

              {onOpenJyotiAi ? (
                <button
                  type="button"
                  onClick={onOpenJyotiAi}
                  className="flex items-start gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-left transition-colors hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6D1B23] text-[#F2D58B]">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-[#5C141B]">
                      Jyoti AI Ritual Concierge
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B4D40]">
                      Ask about Griha Pravesh samagri, brass finishes, or festive gifts.
                    </p>
                  </div>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Repeating Carved Rajasthani Sandstone Border */}
      <div
        aria-hidden="true"
        className="mt-8 h-6 w-full bg-repeat-x"
        style={{
          backgroundImage: 'url("/assets/akshat/bottom-border-tile.png")',
          backgroundSize: 'auto 24px',
        }}
      />
    </section>
  );
}
