import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { ProductCategory } from '../types/store';

interface HeroBannerProps {
  onShopCollection: (category?: ProductCategory) => void;
}

const HERO_SLIDES: {
  title: string;
  subtitle: string;
  cta: string;
  category: ProductCategory;
}[] = [
  {
    title: 'Bring the Divine Essence of Rajasthan Home',
    subtitle: 'Sacred Puja Essentials, Artistic Décor & Timeless Handicrafts',
    cta: 'Shop the Collection',
    category: 'All',
  },
  {
    title: 'Handcrafted Brass Idols from Jaipur',
    subtitle: 'Lost-Wax Madhuchista Murtis & Temple Brassware',
    cta: 'Explore Idols & Statues',
    category: 'Idols & Statues',
  },
  {
    title: 'Illuminated Jali Lanterns & Haveli Décor',
    subtitle: 'Hand-Pierced Brass Filigree & Sanganer Blue Pottery',
    cta: 'Explore Décor & Living',
    category: 'Decor & Living',
  },
  {
    title: 'Royal Meenakari & Festive Keepsakes',
    subtitle: 'Heirloom Enamel Boxes & Ceremonial Gifts from Bikaner',
    cta: 'Explore Handicrafts',
    category: 'Rajasthani Handicrafts',
  },
];

export function HeroBanner({ onShopCollection }: HeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = HERO_SLIDES[activeSlide];

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b-2 border-[#D4A64A]/60 bg-[#3B1713]"
    >
      <div className="relative mx-auto max-w-[1440px]">
        <div className="relative min-h-[340px] sm:min-h-[380px] lg:h-[360px] w-full overflow-hidden bg-[#5C141B]">
          <img
            src="/assets/akshat/hero-palace-right.jpg"
            alt="Sunlit Rajasthani palace archways overlooking Jaipur fort with brass diyas and Krishna idol"
            className="h-full w-full object-cover object-right lg:ml-[26%] lg:w-[74%]"
          />

          {/* Seamless maroon-to-transparent archway fade so medallion integrates cleanly */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#5C141B] via-[#5C141B]/90 via-35% to-transparent" />

          {/* Left Maroon Scalloped Jharokha Arch Medallion */}
          <div className="relative z-10 flex h-full items-center px-4 py-8 sm:px-10 lg:absolute lg:inset-y-0 lg:left-0 lg:w-[46%] lg:pl-14">
            <div className="relative w-full max-w-[440px] rounded-2xl border-2 border-[#D4A64A]/80 bg-[#6A1922]/95 px-7 py-7 text-[#FBF5E9] shadow-2xl backdrop-blur-xs">
              {/* Ornamental gold inner frame corner */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#D4A64A]/40"
              />

              <div className="relative z-10">
                <div className="mb-2 flex justify-center sm:justify-start">
                  <svg
                    width="34"
                    height="20"
                    viewBox="0 0 34 20"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#E8C070]"
                  >
                    <path
                      d="M17 2C14.5 6.5 14 11 17 16C20 11 19.5 6.5 17 2Z"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <path
                      d="M17 16C12 14 8 10 6 5C10.5 6.5 14 10 17 16Z"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M17 16C22 14 26 10 28 5C23.5 6.5 20 10 17 16Z"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                <h1 className="font-display text-3xl sm:text-[36px] font-semibold italic leading-[1.1] text-[#FFF7E8] [text-wrap:balance]">
                  {slide.title}
                </h1>

                <p className="font-serif-body mt-2.5 text-sm leading-relaxed text-[#F5DFC0]">
                  {slide.subtitle}
                </p>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onShopCollection(slide.category)}
                    className="gold-cta-gradient inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#F8E2A6] px-6 py-2 text-xs sm:text-sm font-semibold text-[#3C1414] shadow-md transition-transform duration-150 hover:scale-[1.02] cursor-pointer whitespace-nowrap"
                  >
                    <span>{slide.cta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Carousel Indicator Dots */}
          <div
            role="tablist"
            aria-label="Hero showcase slides"
            className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/30 px-2.5 py-1 backdrop-blur-xs"
          >
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={idx === activeSlide}
                aria-label={`Show slide ${idx + 1}: ${s.title}`}
                onClick={() => setActiveSlide(idx)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === activeSlide
                    ? 'w-5 bg-[#E8C070]'
                    : 'w-2.5 border border-white/80 bg-transparent hover:bg-white/40'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
