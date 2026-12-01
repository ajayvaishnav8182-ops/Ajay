import { ChevronRight } from 'lucide-react';
import { CATEGORY_TILES } from '../data/catalog';
import type { ProductCategory } from '../types/store';

interface ShopByCategoryProps {
  selectedCategory: ProductCategory;
  onSelectCategory: (category: ProductCategory) => void;
}

export function ShopByCategory({
  selectedCategory,
  onSelectCategory,
}: ShopByCategoryProps) {
  const handleSelect = (category: Exclude<ProductCategory, 'All'>) => {
    onSelectCategory(selectedCategory === category ? 'All' : category);
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative overflow-hidden border-b border-[#D4A64A]/45 bg-parchment-texture py-8 sm:py-10">
      {/* Top Floral Corner Borders */}
      <img
        src="/assets/akshat/corner-floral-left.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 hidden h-16 w-auto object-contain lg:block"
      />
      <img
        src="/assets/akshat/corner-floral-right.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 hidden h-16 w-auto object-contain lg:block"
      />

      {/* Left & Right Traditional Rajasthani Murals */}
      <img
        src="/assets/akshat/mural-left.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 hidden h-[205px] w-auto object-contain xl:block"
      />
      <img
        src="/assets/akshat/mural-right.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 hidden h-[205px] w-auto object-contain xl:block"
      />

      <div className="relative z-10 mx-auto max-w-[1160px] px-4 sm:px-6">
        <div className="flex items-center justify-center gap-4">
          <span className="h-px w-16 sm:w-28 bg-gradient-to-r from-transparent to-[#A67926]" />
          <svg
            width="24"
            height="14"
            viewBox="0 0 24 14"
            fill="none"
            aria-hidden="true"
            className="text-[#A67926] hidden sm:block"
          >
            <path
              d="M2 7C6 2 10 2 12 7C14 12 18 12 22 7"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="7" r="2" fill="currentColor" />
          </svg>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#5C141B]">
            Shop by Category
          </h2>
          <svg
            width="24"
            height="14"
            viewBox="0 0 24 14"
            fill="none"
            aria-hidden="true"
            className="text-[#A67926] hidden sm:block"
          >
            <path
              d="M2 7C6 2 10 2 12 7C14 12 18 12 22 7"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="7" r="2" fill="currentColor" />
          </svg>
          <span className="h-px w-16 sm:w-28 bg-gradient-to-l from-transparent to-[#A67926]" />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
          {CATEGORY_TILES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelect(cat.id)}
                className={`group flex flex-col items-center rounded-xl p-1.5 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                  active ? 'ring-2 ring-[#6D1B23] bg-[#FCF8F0]' : ''
                }`}
              >
                <div className="w-full overflow-hidden rounded-t-lg border border-[#D4A64A]/45 bg-[#FCF8F0]">
                  <img
                    src={cat.image}
                    alt={cat.label}
                    className="aspect-[163/138] w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <span
                  className={`mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold shadow-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#D4A64A] text-[#2D1610]'
                      : 'bg-[#6D1B23] text-[#FFF7E8] group-hover:bg-[#541218]'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
