import {
  ChevronDown,
  Flower2,
  Search,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NAV_CATEGORIES } from '../data/catalog';
import type { ProductCategory } from '../types/store';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  cartCount: number;
  wishlistCount: number;
  searchQuery: string;
  selectedCategory: ProductCategory;
  userName?: string | null;
  isAdmin?: boolean;
  onSearchChange: (q: string) => void;
  onSelectCategory: (cat: ProductCategory) => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onOpenAdmin?: () => void;
}

export function Header({
  cartCount,
  wishlistCount,
  searchQuery,
  selectedCategory,
  userName,
  isAdmin,
  onSearchChange,
  onSelectCategory,
  onOpenCart,
  onOpenAccount,
  onOpenAdmin,
}: HeaderProps) {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const shortAccountLabel = userName ? userName.split(' ')[0].slice(0, 10) : 'Account';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCategoryNavClick = (cat: ProductCategory) => {
    onSelectCategory(cat);
    setOpenDropdown(null);
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Top Trust Utility Strip */}
      <div className="bg-[#5C141B] text-[#F8EBD7] border-b border-[#D4A64A]/35">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 py-1.5 text-[11px] sm:text-xs font-medium tracking-wide">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Truck className="h-3.5 w-3.5 text-[#E8C070]" aria-hidden="true" />
            <span>Free Shipping on Orders Above ₹999</span>
          </span>
          <span className="hidden h-3 w-px bg-[#D4A64A]/40 sm:inline-block" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Flower2 className="h-3.5 w-3.5 text-[#E8C070]" aria-hidden="true" />
            <span>Authentic Rajasthani Craftsmanship</span>
          </span>
          <span className="hidden h-3 w-px bg-[#D4A64A]/40 md:inline-block" aria-hidden="true" />
          <span className="hidden md:inline-flex items-center gap-1.5 whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E8C070]" aria-hidden="true" />
            <span>Secure &amp; Trusted Shopping</span>
          </span>
          <PWAInstallButton variant="header" />
        </div>
      </div>

      {/* Main Illustrated Brand & Search Bar */}
      <div className="bg-parchment-texture border-b border-[#D4A64A]/45">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-2.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:py-2">
          {/* Left & Center Brand Lockup with Rajasthani Elephant & Peacocks */}
          <div className="flex min-w-0 items-center justify-between gap-2 lg:justify-start lg:gap-4">
            <a
              href="#top"
              onClick={() => onSelectCategory('All')}
              className="flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-[#6D1B23]"
            >
              <img
                src="/assets/akshat/header-left.png"
                alt=""
                aria-hidden="true"
                className="hidden h-[78px] w-auto object-contain sm:block"
              />
              <div className="flex min-w-0 flex-col items-start text-left sm:items-center sm:text-center">
                <img
                  src="/assets/akshat/brand-lotus.png"
                  alt=""
                  aria-hidden="true"
                  className="h-5 sm:h-6 w-auto object-contain"
                />
                <span className="font-display text-2xl sm:text-[34px] font-bold leading-none tracking-tight text-[#5C141B] whitespace-nowrap">
                  Akshat Jyoti
                </span>
                <span className="mt-1 max-w-full text-[8.5px] sm:text-[10px] font-semibold uppercase leading-tight tracking-[0.06em] sm:tracking-[0.14em] text-[#5C141B] sm:whitespace-nowrap">
                  — Rajasthan&apos;s Heritage for Your Home &amp; Devotion —
                </span>
              </div>
              <img
                src="/assets/akshat/header-right.png"
                alt=""
                aria-hidden="true"
                className="hidden h-[78px] w-auto object-contain xl:block"
              />
            </a>

            {/* Mobile Account & Cart shortcuts */}
            <div className="flex shrink-0 items-center gap-2.5 pr-1.5 lg:hidden">
              {isAdmin && onOpenAdmin ? (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  aria-label="Open Store Admin Console"
                  className="flex flex-col items-center text-xs font-semibold text-[#6D1B23] cursor-pointer"
                >
                  <Shield className="h-5 w-5" aria-hidden="true" />
                  <span>Admin</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={`Account and saved items (${wishlistCount})`}
                className="relative flex flex-col items-center text-xs font-medium text-[#5C141B] cursor-pointer"
              >
                <User className="h-5 w-5" aria-hidden="true" />
                <span>{shortAccountLabel}</span>
                {wishlistCount > 0 ? (
                  <span className="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A67926] px-1 text-[10px] font-bold text-white tabular-nums">
                    {wishlistCount}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart, ${cartCount} items`}
                className="relative flex flex-col items-center text-xs font-medium text-[#5C141B] cursor-pointer"
              >
                <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#5C141B] px-1 text-[10px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
                <span>Cart</span>
              </button>
            </div>
          </div>

          {/* Search + Account + Cart */}
          <div className="flex flex-1 items-center justify-end gap-4 lg:max-w-[600px]">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 items-center overflow-hidden rounded-full border border-[#B8925A]/70 bg-[#FFFDF8] shadow-xs"
            >
              <label htmlFor="header-search" className="sr-only">
                Search for Puja Items, Idols, Décor and more
              </label>
              <input
                id="header-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search for Puja Items, Idols, Décor & more..."
                className="h-10 w-full bg-transparent pl-4 pr-2 text-sm text-[#2D1610] placeholder:text-[#7B6051] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="p-1.5 text-[#6B4D40] hover:text-[#5C141B] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="submit"
                aria-label="Search catalog"
                className="flex h-10 w-12 shrink-0 items-center justify-center rounded-r-full bg-[#6D1B23] text-[#FBF5E9] transition-colors hover:bg-[#541218] cursor-pointer"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="hidden lg:flex items-center gap-5 border-l border-[#B8925A]/50 pl-5 shrink-0">
              {isAdmin && onOpenAdmin ? (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  aria-label="Open Store Admin Console"
                  className="flex flex-col items-center gap-0.5 text-xs font-semibold text-[#6D1B23] hover:text-[#2D1610] cursor-pointer whitespace-nowrap"
                >
                  <Shield className="h-5 w-5" aria-hidden="true" />
                  <span>Admin</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={`Account and saved items (${wishlistCount})`}
                className="relative flex flex-col items-center gap-0.5 text-xs font-medium text-[#5C141B] hover:text-[#2D1610] cursor-pointer whitespace-nowrap"
              >
                <User className="h-5 w-5" aria-hidden="true" />
                <span>{shortAccountLabel}</span>
                {wishlistCount > 0 ? (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A67926] px-1 text-[10px] font-bold text-white tabular-nums">
                    {wishlistCount}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart, ${cartCount} items`}
                className="relative flex flex-col items-center gap-0.5 text-xs font-medium text-[#5C141B] hover:text-[#2D1610] cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#5C141B] px-1 text-[10px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
                <span>Cart</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Maroon Ornamental Navigation Bar */}
      <nav
        aria-label="Main categories"
        className="bg-[#6D1B23] text-[#F8EBD7] border-b-2 border-[#D4A64A]/70"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-start gap-2 overflow-x-auto px-4 py-2 sm:justify-center sm:gap-6 sm:px-6">
          <a
            href="#top"
            onClick={() => onSelectCategory('All')}
            className={`px-2 py-1 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'text-[#F2D58B] underline underline-offset-4'
                : 'text-[#F8EBD7] hover:text-[#F2D58B]'
            }`}
          >
            Home
          </a>

          {NAV_CATEGORIES.map((item) => {
            const isActive = selectedCategory === item.category;
            const isOpen = openDropdown === item.label;
            return (
              <div
                key={item.label}
                className="relative shrink-0"
                onMouseEnter={() => setOpenDropdown(item.label)}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => handleCategoryNavClick(item.category)}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-[#F2D58B] underline underline-offset-4'
                      : 'text-[#F8EBD7] hover:text-[#F2D58B]'
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                </button>

                {isOpen ? (
                  <div className="hidden md:block absolute left-0 top-full z-50 w-52 rounded-b-lg border border-[#D4A64A]/60 bg-[#5C141B] py-1.5 shadow-xl">
                    {item.subItems.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleCategoryNavClick(item.category)}
                        className="block w-full px-4 py-2 text-left text-xs text-[#F8EBD7] hover:bg-[#7A2029] hover:text-[#F2D58B] cursor-pointer"
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <a
            href="#about-heritage"
            className="px-2 py-1 text-[13px] font-medium text-[#F8EBD7] hover:text-[#F2D58B] transition-colors whitespace-nowrap shrink-0"
          >
            About Us
          </a>
        </div>
      </nav>
    </header>
  );
}
