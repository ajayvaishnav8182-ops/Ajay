import type { OrderRecord, ProductCategory } from '../types/store';
import { formatINR } from '../utils/commerce';
import { HeritageNewsletter } from './HeritageNewsletter';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  recentOrders: OrderRecord[];
  onSelectCategory: (category: ProductCategory) => void;
  onViewOrder: (order: OrderRecord) => void;
  onOpenPanchang?: () => void;
  onOpenAstha?: () => void;
  onOpenBuildKit?: () => void;
  onOpenQrVerify?: () => void;
  onOpenLoyalty?: () => void;
}

export function Footer({
  recentOrders,
  onSelectCategory,
  onViewOrder,
  onOpenPanchang,
  onOpenAstha,
  onOpenBuildKit,
  onOpenQrVerify,
  onOpenLoyalty,
}: FooterProps) {
  const handleCat = (cat: ProductCategory) => {
    onSelectCategory(cat);
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="border-t-2 border-[#D4A64A]/65 bg-[#5C141B] text-[#F8EBD7]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <HeritageNewsletter />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <p className="font-display text-3xl font-bold text-[#FFF7E8]">Akshat Jyoti</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#EED9BA]">
              Rajasthan&apos;s Heritage for Your Home &amp; Devotion. Curating sacred
              brassware, idols, Meenakari keepsakes, and carved haveli décor.
            </p>
            <p className="mt-3 text-xs text-[#F2D58B]">
              Welcome Blessing: Apply code <strong>AKSHAT10</strong> for 10% off your order.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E8C070]">
              Shop Departments
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-[#F8EBD7]">
              {(
                [
                  'Puja & Spiritual',
                  'Idols & Statues',
                  'Rajasthani Handicrafts',
                  'Decor & Living',
                  'Gifts & Festive',
                  'Textiles & More',
                ] as ProductCategory[]
              ).map((cat) => (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => handleCat(cat)}
                    className="text-left hover:text-[#F2D58B] hover:underline underline-offset-4 cursor-pointer"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#E8C070]">
              Sacred Studio &amp; Services
            </h3>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#EED9BA]">
              {onOpenPanchang ? (
                <button type="button" onClick={onOpenPanchang} className="hover:text-[#F2D58B] hover:underline cursor-pointer">
                  Hindu Panchang
                </button>
              ) : null}
              {onOpenAstha ? (
                <button type="button" onClick={onOpenAstha} className="hover:text-[#F2D58B] hover:underline cursor-pointer">
                  Astha Sutra
                </button>
              ) : null}
              {onOpenBuildKit ? (
                <button type="button" onClick={onOpenBuildKit} className="hover:text-[#F2D58B] hover:underline cursor-pointer">
                  Build Pooja Kit
                </button>
              ) : null}
              {onOpenQrVerify ? (
                <button type="button" onClick={onOpenQrVerify} className="hover:text-[#F2D58B] hover:underline cursor-pointer">
                  QR Authenticity
                </button>
              ) : null}
              {onOpenLoyalty ? (
                <button type="button" onClick={onOpenLoyalty} className="hover:text-[#F2D58B] hover:underline cursor-pointer">
                  Punya Points
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E8C070]">
              {recentOrders.length > 0 ? 'Your Recent Orders' : 'Jaipur Flagship Store'}
            </h3>
            {recentOrders.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm">
                {recentOrders.slice(0, 3).map((order) => (
                  <li key={order.orderNumber}>
                    <button
                      type="button"
                      onClick={() => onViewOrder(order)}
                      className="text-left hover:text-[#F2D58B] hover:underline underline-offset-4 cursor-pointer tabular-nums"
                    >
                      Order #{order.orderNumber} · {formatINR(order.totals.total)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#EED9BA]">
                Johari Bazaar, Near Hawa Mahal, Jaipur 302003, Rajasthan · Free
                shipping above ₹999 &amp; Cash on Delivery available.
              </p>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A64A]/30 pt-5 text-xs text-[#E5C9A2]">
          <p>© {new Date().getFullYear()} Akshat Jyoti Heritage Crafts. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <PWAInstallButton variant="footer" />
            <p>Handcrafted in Rajasthan</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
