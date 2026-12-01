import {
  Calendar,
  CreditCard,
  FileText,
  Gift,
  Mail,
  MapPin,
  Package,
  Phone,
  Printer,
  ShieldCheck,
  Store,
  Truck,
  User,
} from 'lucide-react';
import type { OrderRecord } from '../types/store';
import {
  buildGiftNoteText,
  calculateInvoiceSummary,
  formatINRPaise,
  getEffectiveMerchantOrderId,
} from '../utils/commerce';

interface TaxInvoiceReceiptProps {
  order: OrderRecord;
  onClose: () => void;
  onTrackOrder?: () => void;
}

const SELLER_GSTIN = '08AAKCA1234K1Z7';

function BandhaniCornerSVG({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 130 130"
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 h-14 w-14 sm:h-28 sm:w-28 ${
        side === 'left' ? 'left-0' : 'right-0 -scale-x-100'
      }`}
    >
      <defs>
        <pattern
          id={`bandhani-dots-${side}`}
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="8" r="1.5" fill="#F9E9C8" opacity="0.9" />
          <circle cx="8" cy="3" r="0.9" fill="#F2D089" opacity="0.75" />
          <circle cx="13" cy="8" r="0.9" fill="#F2D089" opacity="0.75" />
          <circle cx="8" cy="13" r="0.9" fill="#F2D089" opacity="0.75" />
          <circle cx="3" cy="8" r="0.9" fill="#F2D089" opacity="0.75" />
        </pattern>
      </defs>
      <path d="M0 0 L130 0 C86 38 40 84 0 130 Z" fill="#84181E" />
      <path d="M0 0 L122 0 C82 36 38 80 0 122 Z" fill={`url(#bandhani-dots-${side})`} />
      <path
        d="M126 0 C84 39 39 84 0 126"
        fill="none"
        stroke="#D4A449"
        strokeWidth="3"
      />
      <path
        d="M118 0 C78 36 36 78 0 118"
        fill="none"
        stroke="#F3D693"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function JharokhaPeacockSVG({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 160 210"
      aria-hidden="true"
      className={`hidden sm:block h-36 w-28 md:h-44 md:w-36 shrink-0 select-none ${
        side === 'right' ? '-scale-x-100' : ''
      }`}
    >
      {/* Left floral vine */}
      <path
        d="M24 195 C14 162 28 134 18 96 C12 72 26 48 20 26"
        fill="none"
        stroke="#4D6830"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="14" cy="138" rx="7" ry="3.5" transform="rotate(-35 14 138)" fill="#5E7D3A" />
      <ellipse cx="26" cy="112" rx="7" ry="3.5" transform="rotate(30 26 112)" fill="#5E7D3A" />
      <ellipse cx="14" cy="70" rx="6" ry="3" transform="rotate(-30 14 70)" fill="#5E7D3A" />
      <circle cx="17" cy="154" r="6" fill="#C9412E" />
      <circle cx="17" cy="154" r="2.2" fill="#F2C864" />
      <circle cx="24" cy="84" r="5.5" fill="#D54C35" />
      <circle cx="24" cy="84" r="2" fill="#F5D376" />
      <circle cx="19" cy="40" r="5" fill="#C9412E" />
      <circle cx="19" cy="40" r="1.8" fill="#F2C864" />

      {/* Ornate Golden Jharokha Pavilion */}
      <path
        d="M84 18 C72 26 52 38 46 52 L122 52 C116 38 96 26 84 18 Z"
        fill="#E5B965"
        stroke="#8C5820"
        strokeWidth="1.5"
      />
      <line x1="84" y1="8" x2="84" y2="18" stroke="#8C5820" strokeWidth="2" />
      <circle cx="84" cy="12" r="3" fill="#D99B38" stroke="#8C5820" strokeWidth="1" />
      <rect x="44" y="52" width="80" height="8" rx="2" fill="#CFA04A" stroke="#8C5820" strokeWidth="1.2" />
      <rect x="48" y="60" width="72" height="104" fill="#F8E7C5" stroke="#9C6526" strokeWidth="1.6" />
      <rect x="46" y="60" width="8" height="104" fill="#D8A74E" stroke="#8C5820" strokeWidth="1" />
      <rect x="114" y="60" width="8" height="104" fill="#D8A74E" stroke="#8C5820" strokeWidth="1" />

      {/* Cusped Mughal Inner Arch */}
      <path
        d="M56 164 L56 96 C56 85 65 82 69 76 C73 70 79 68 84 64 C89 68 95 70 99 76 C103 82 112 85 112 96 L112 164 Z"
        fill="#E7CA94"
        stroke="#8C5820"
        strokeWidth="1.3"
      />
      <path
        d="M62 164 L62 100 C62 90 70 86 74 81 C78 76 81 74 84 71 C87 74 90 76 94 81 C98 86 106 90 106 100 L106 164 Z"
        fill="#FBF1DD"
        stroke="#A5722B"
        strokeWidth="1"
      />

      {/* Stylized Royal Peacock Inside Pavilion */}
      <path d="M84 134 C72 146 66 156 64 162 L92 162 C92 152 90 142 84 134 Z" fill="#1E5F5C" />
      <circle cx="72" cy="154" r="2.2" fill="#D8A74E" />
      <circle cx="79" cy="150" r="2.2" fill="#D8A74E" />
      <circle cx="76" cy="158" r="2" fill="#D8A74E" />
      <ellipse cx="86" cy="130" rx="8" ry="12" fill="#1A547A" />
      <path d="M84 122 C83 114 86 106 89 102 C91 100 94 102 93 105 C91 109 89 116 90 124 Z" fill="#1D6491" />
      <circle cx="90" cy="102" r="3.6" fill="#1D6491" />
      <path d="M93 102 L98 103 L93 104 Z" fill="#D98A2B" />
      <line x1="84" y1="142" x2="83" y2="154" stroke="#B66A22" strokeWidth="1.5" />
      <line x1="88" y1="142" x2="89" y2="154" stroke="#B66A22" strokeWidth="1.5" />

      {/* Hanging Jharokha Base Corbel */}
      <path
        d="M42 164 L126 164 L112 184 L84 198 L56 184 Z"
        fill="#D9A74D"
        stroke="#8C5820"
        strokeWidth="1.4"
      />
      <circle cx="84" cy="202" r="3.5" fill="#CFA04A" stroke="#8C5820" strokeWidth="1" />
    </svg>
  );
}

function AkshatDiyaCrestSVG() {
  return (
    <svg viewBox="0 0 220 74" aria-hidden="true" className="mx-auto h-14 w-44 sm:h-16 sm:w-52">
      {/* Left olive / laurel branch */}
      <path d="M74 44 C56 42 40 34 26 20" fill="none" stroke="#9C732B" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="62" cy="36" rx="6" ry="2.6" transform="rotate(-20 62 36)" fill="#B58939" />
      <ellipse cx="52" cy="44" rx="6" ry="2.6" transform="rotate(20 52 44)" fill="#B58939" />
      <ellipse cx="45" cy="28" rx="5.5" ry="2.4" transform="rotate(-35 45 28)" fill="#B58939" />
      <ellipse cx="34" cy="33" rx="5.5" ry="2.4" transform="rotate(15 34 33)" fill="#B58939" />
      <ellipse cx="30" cy="18" rx="5" ry="2.2" transform="rotate(-45 30 18)" fill="#B58939" />

      {/* Right olive / laurel branch */}
      <path d="M146 44 C164 42 180 34 194 20" fill="none" stroke="#9C732B" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="158" cy="36" rx="6" ry="2.6" transform="rotate(20 158 36)" fill="#B58939" />
      <ellipse cx="168" cy="44" rx="6" ry="2.6" transform="rotate(-20 168 44)" fill="#B58939" />
      <ellipse cx="175" cy="28" rx="5.5" ry="2.4" transform="rotate(35 175 28)" fill="#B58939" />
      <ellipse cx="186" cy="33" rx="5.5" ry="2.4" transform="rotate(-15 186 33)" fill="#B58939" />
      <ellipse cx="190" cy="18" rx="5" ry="2.2" transform="rotate(45 190 18)" fill="#B58939" />

      {/* Halo Glow */}
      <circle cx="110" cy="24" r="22" fill="#FBE59B" opacity="0.45" />
      {/* Sacred Diya Flame */}
      <path
        d="M110 4 C116 14 120 22 117 30 C115 35 113 37 110 37 C107 37 105 35 103 30 C100 22 104 14 110 4 Z"
        fill="#E97D19"
      />
      <path
        d="M110 11 C113 18 115 24 113 29 C112 32 111 33 110 33 C109 33 108 32 107 29 C105 24 107 18 110 11 Z"
        fill="#FFE373"
      />
      {/* Earthen Diya Bowl */}
      <path
        d="M78 39 C84 56 96 63 110 63 C124 63 136 56 142 39 C130 43 90 43 78 39 Z"
        fill="#6D191D"
        stroke="#C79238"
        strokeWidth="1.6"
      />
      <ellipse cx="110" cy="40" rx="31" ry="7" fill="#D59A38" stroke="#7A1D22" strokeWidth="1" />
      {/* Golden Akshat Rice Grains inside Diya */}
      <ellipse cx="101" cy="39" rx="3.2" ry="1.6" transform="rotate(-12 101 39)" fill="#FFF2CC" />
      <ellipse cx="110" cy="38" rx="3.5" ry="1.7" fill="#FFF7DF" />
      <ellipse cx="119" cy="39" rx="3.2" ry="1.6" transform="rotate(14 119 39)" fill="#FFF2CC" />
      <ellipse cx="94" cy="41" rx="3" ry="1.5" transform="rotate(18 94 41)" fill="#F9DE9D" />
      <ellipse cx="106" cy="42" rx="3.3" ry="1.6" transform="rotate(-8 106 42)" fill="#FFF7DF" />
      <ellipse cx="115" cy="42" rx="3.3" ry="1.6" transform="rotate(10 115 42)" fill="#FFF7DF" />
      <ellipse cx="126" cy="41" rx="3" ry="1.5" transform="rotate(-18 126 41)" fill="#F9DE9D" />
      <path d="M95 62 L125 62 L120 67 L100 67 Z" fill="#8C5920" />
    </svg>
  );
}

function FlowerSprigCornerSVG({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 42" aria-hidden="true" className={className}>
      <path d="M8 38 C20 30 34 24 54 14" fill="none" stroke="#4F6E32" strokeWidth="1.8" />
      <ellipse cx="24" cy="24" rx="5.5" ry="2.5" transform="rotate(-35 24 24)" fill="#62833E" />
      <ellipse cx="36" cy="29" rx="5.5" ry="2.5" transform="rotate(20 36 29)" fill="#62833E" />
      <ellipse cx="42" cy="17" rx="5" ry="2.2" transform="rotate(-30 42 17)" fill="#62833E" />
      <circle cx="16" cy="30" r="5" fill="#C9412E" />
      <circle cx="16" cy="30" r="1.8" fill="#F5CF6B" />
      <circle cx="53" cy="14" r="4.5" fill="#D95338" />
      <circle cx="53" cy="14" r="1.6" fill="#F5CF6B" />
    </svg>
  );
}

function RosetteIconSVG() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6 shrink-0">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <ellipse
          key={deg}
          cx="16"
          cy="7"
          rx="3"
          ry="5.2"
          fill="#CE5A28"
          stroke="#F3CF76"
          strokeWidth="0.6"
          transform={`rotate(${deg} 16 16)`}
        />
      ))}
      <circle cx="16" cy="16" r="4.5" fill="#F5D376" stroke="#7A1D22" strokeWidth="1" />
    </svg>
  );
}

function RoyalElephantSVG({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 92"
      aria-hidden="true"
      className={`h-16 w-20 sm:h-20 sm:w-28 shrink-0 ${flip ? '-scale-x-100' : ''}`}
    >
      {/* Back legs */}
      <rect x="30" y="54" width="11" height="27" rx="3" fill="#6F777E" />
      <rect x="65" y="54" width="11" height="27" rx="3" fill="#6F777E" />
      {/* Tail */}
      <path d="M24 38 C16 44 15 58 17 65" fill="none" stroke="#6F777E" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="17" cy="67" rx="2.5" ry="3.5" fill="#9E2528" />
      {/* Body & Head */}
      <ellipse cx="54" cy="43" rx="30" ry="20" fill="#8C9399" />
      <circle cx="83" cy="36" r="14" fill="#8C9399" />
      {/* Front legs */}
      <rect x="42" y="55" width="12" height="27" rx="3" fill="#8C9399" />
      <rect x="75" y="55" width="11" height="27" rx="3" fill="#8C9399" />
      {/* Gold Anklets */}
      <rect x="30" y="74" width="11" height="3.5" rx="1" fill="#E3B34C" />
      <rect x="42" y="75" width="12" height="3.5" rx="1" fill="#E3B34C" />
      <rect x="65" y="74" width="11" height="3.5" rx="1" fill="#E3B34C" />
      <rect x="75" y="75" width="11" height="3.5" rx="1" fill="#E3B34C" />
      {/* Trunk raised */}
      <path
        d="M93 38 C104 42 108 58 99 66 C94 70 89 67 91 62 C93 58 97 60 97 56 C98 49 93 45 88 45"
        fill="#8C9399"
        stroke="#666D73"
        strokeWidth="1"
      />
      {/* Ivory tusk */}
      <path d="M89 44 C98 48 103 46 105 41 C100 42 94 42 90 40 Z" fill="#FFF9E6" />
      {/* Royal Crimson & Gold Saddle Blanket (Jhul) */}
      <path
        d="M34 25 C46 21 63 21 73 26 L75 53 L33 53 Z"
        fill="#961D24"
        stroke="#E6B84E"
        strokeWidth="2.2"
      />
      <rect x="41" y="30" width="26" height="17" rx="2" fill="none" stroke="#F4D37C" strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx="54" cy="38.5" r="4" fill="#E6B84E" />
      {/* Decorative Ear & Crown */}
      <ellipse cx="74" cy="36" rx="7" ry="11" fill="#A54434" stroke="#E6B84E" strokeWidth="1.5" />
      <path d="M76 23 L83 16 L90 23 Z" fill="#E6B84E" stroke="#7A1D22" strokeWidth="1" />
      <circle cx="88" cy="33" r="1.7" fill="#231814" />
      {/* Ground line */}
      <ellipse cx="58" cy="83" rx="34" ry="3" fill="#C9A874" opacity="0.6" />
    </svg>
  );
}

export function TaxInvoiceReceipt({
  order,
  onClose,
  onTrackOrder,
}: TaxInvoiceReceiptProps) {
  const merchantOrderId = getEffectiveMerchantOrderId(order);
  const numericOrderPart = order.orderNumber.replace(/[^0-9]/g, '') || '01436';
  const orderYear = (() => {
    const parsed = Date.parse(order.createdAt);
    return Number.isNaN(parsed) ? new Date().getFullYear() : new Date(parsed).getFullYear();
  })();
  const invoiceNumber = `AJ/INV/${orderYear}/${numericOrderPart.padStart(5, '0')}`;
  const formattedDate = (() => {
    const parsed = Date.parse(order.createdAt);
    const d = Number.isNaN(parsed) ? new Date() : new Date(parsed);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  })();

  const isRazorpay =
    order.customer.paymentMethod === 'razorpay' || Boolean(order.razorpay);
  const razorpayStatusUpper = order.razorpay?.paymentStatus?.toUpperCase() ?? '';
  const isRazorpayRefunded =
    razorpayStatusUpper === 'REFUNDED' ||
    razorpayStatusUpper === 'PARTIALLY_REFUNDED' ||
    (typeof order.razorpay?.refundedAmount === 'number' &&
      order.razorpay.refundedAmount > 0);
  const isRazorpayPaid =
    isRazorpay &&
    (order.razorpay?.captured ||
      razorpayStatusUpper === 'PAID' ||
      razorpayStatusUpper === 'CAPTURED');

  const isCashfreePaid =
    order.customer.paymentMethod === 'cashfree' &&
    (order.cashfree?.paymentStatus?.toUpperCase() === 'PAID' || Boolean(order.cashfree));

  const paymentModeText =
    order.customer.paymentMethod === 'cod'
      ? 'Cash on Delivery'
      : isRazorpay
        ? isRazorpayRefunded
          ? `Online (${order.razorpay?.methodDetail || 'Razorpay'} · ${
              razorpayStatusUpper === 'PARTIALLY_REFUNDED' ? 'PARTIAL REFUND' : 'REFUNDED'
            })`
          : isRazorpayPaid
            ? `Online (${order.razorpay?.methodDetail || 'Razorpay'} · PAID)`
            : 'Online (Razorpay PG)'
        : isCashfreePaid
          ? 'Online (Cashfree · PAID)'
          : 'Online (Cashfree PG)';

  const invoice = calculateInvoiceSummary(order.items, order.totals);
  const giftNoteDisplay =
    order.giftNote ||
    buildGiftNoteText(order.customer.giftRecipient, order.customer.giftMessage);

  return (
    <div className="print-invoice-root">
      {/* Top Action Strip (hidden on print) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#A67926]">
            Official Heritage Tax Invoice
          </p>
          <p className="text-sm font-medium text-[#5C141B]">
            Order #{order.orderNumber} · {order.status}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pr-10 sm:pr-12">
          {onTrackOrder ? (
            <button
              type="button"
              onClick={onTrackOrder}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#A67926] bg-[#FFF3D6] px-4 py-2 text-xs font-bold text-[#5C141B] transition-colors hover:bg-[#F5DEAF] cursor-pointer"
            >
              <Truck className="h-4 w-4 text-[#6D1B23]" aria-hidden="true" />
              <span>Track My Order</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#6D1B23] bg-[#FCF8F0] px-4 py-2 text-xs font-semibold text-[#6D1B23] transition-colors hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print GST Invoice</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-md bg-[#6D1B23] px-4 py-2 text-xs font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>

      {/* Ornate Golden-Maroon Rajasthani Parchment Receipt Frame */}
      <article
        aria-label={`Tax Invoice for order ${order.orderNumber}`}
        className="relative overflow-hidden rounded-lg border-[6px] border-[#C9963A] bg-[#F7EBD5] shadow-xl"
        style={{
          backgroundImage:
            'radial-gradient(rgba(166, 121, 38, 0.08) 1px, transparent 0), linear-gradient(180deg, #FAF0DD 0%, #F4E4C6 55%, #F7EAD3 100%)',
          backgroundSize: '20px 20px, 100% 100%',
        }}
      >
        {/* Outer Ornamental Tiled Border Strip */}
        <div
          aria-hidden="true"
          className="h-3 w-full border-b border-[#8F5F1F]"
          style={{
            backgroundImage: "url('/assets/akshat/bottom-border-tile.png')",
            backgroundRepeat: 'repeat-x',
            backgroundSize: 'auto 100%',
          }}
        />

        <div className="relative border-2 border-[#B3812F]/70 m-1.5 sm:m-2.5 rounded-sm px-3 pb-0 pt-3 sm:px-6 sm:pt-4">
          {/* Bandhani Top Corners */}
          <BandhaniCornerSVG side="left" />
          <BandhaniCornerSVG side="right" />

          {/* Header Block with Flanking Peacock Jharokha Pavilions & Center Diya Crest */}
          <header className="relative z-10 flex items-center justify-between gap-2 pt-1">
            <JharokhaPeacockSVG side="left" />

            <div className="mx-auto flex flex-1 flex-col items-center text-center">
              <AkshatDiyaCrestSVG />
              <h2
                id="checkout-heading"
                className="font-display text-3xl font-bold leading-none tracking-tight text-[#6D141B] sm:text-[44px]"
              >
                Akshat Jyoti
              </h2>
              <p className="font-devanagari mt-1 text-base font-bold tracking-wide text-[#6D141B] sm:text-xl">
                — • अक्षत ज्योति • —
              </p>
              <p className="font-devanagari mt-0.5 text-xs font-semibold text-[#3C1C13] sm:text-sm">
                हर अर्पण में आस्था ।
              </p>

              {/* Ornate Maroon Banner Title */}
              <div className="mt-3 flex items-center justify-center gap-1.5 sm:gap-3">
                <RosetteIconSVG />
                <div className="relative rounded-md border border-[#E5B85D] bg-gradient-to-b from-[#8A1C24] to-[#631118] px-3.5 py-1 shadow-sm sm:px-8 sm:py-1.5">
                  <span className="font-display whitespace-nowrap text-xs font-bold uppercase tracking-[0.11em] text-[#FFF3D6] sm:text-lg sm:tracking-[0.14em]">
                    TAX INVOICE / BILL RECEIPT
                  </span>
                </div>
                <RosetteIconSVG />
              </div>
            </div>

            <JharokhaPeacockSVG side="right" />
          </header>

          {/* 5-Column Invoice Metadata Bar */}
          <section
            aria-label="Invoice summary metadata"
            className="mt-4 grid grid-cols-2 gap-x-2 gap-y-2.5 divide-[#C8A670]/65 rounded-md border border-[#C29C63] bg-[#FAF1DF]/90 px-3 py-2.5 sm:grid-cols-5 sm:gap-x-0 sm:divide-x"
          >
            <div className="flex items-center gap-1.5 sm:pr-2.5">
              <FileText className="h-4 w-4 shrink-0 text-[#9B6924]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#3D1D14]">Invoice No.</p>
                <p className="break-all text-[10.5px] font-medium leading-tight text-[#5B3A2C] tabular-nums">
                  {invoiceNumber}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:px-2.5">
              <Package className="h-4 w-4 shrink-0 text-[#9B6924]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#3D1D14]">Order ID</p>
                <p className="break-all text-[10.5px] font-medium leading-tight text-[#5B3A2C] tabular-nums">
                  {merchantOrderId}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:px-2.5">
              <Calendar className="h-4 w-4 shrink-0 text-[#9B6924]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#3D1D14]">Date</p>
                <p className="text-[11px] font-medium text-[#5B3A2C] tabular-nums">
                  {formattedDate}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:px-2.5">
              <CreditCard className="h-4 w-4 shrink-0 text-[#9B6924]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#3D1D14]">Payment Mode</p>
                <p className="text-[10.5px] font-medium leading-tight text-[#5B3A2C]">
                  {paymentModeText}
                </p>
              </div>
            </div>

            <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1 sm:pl-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#9B6924]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#3D1D14]">GSTIN</p>
                <p className="break-all text-[10.5px] font-medium leading-tight text-[#5B3A2C] tabular-nums">
                  {SELLER_GSTIN}
                </p>
              </div>
            </div>
          </section>

          {/* 3-Column Parties Grid: Seller · Customer/Billing · Shipping */}
          <section
            aria-label="Seller and customer address details"
            className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3"
          >
            {/* Seller Details */}
            <div className="relative overflow-hidden rounded-md border border-[#C29C63] bg-[#FAF1DF] p-3">
              <div className="flex items-center gap-1.5 border-b border-[#D6BA8A] pb-1.5">
                <Store className="h-4 w-4 shrink-0 text-[#8D5A20]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#6D141B]">
                  Seller Details
                </h3>
              </div>
              <div className="mt-2 space-y-1 text-[11.5px] leading-snug text-[#2D1610]">
                <p className="font-bold text-[#2D1610]">Akshat Jyoti</p>
                <p className="italic text-[#6B4D40]">
                  (A Devotional &amp; Heritage Crafts Brand)
                </p>
                <p className="flex items-start gap-1.5 pt-0.5 text-[#3D2218]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9B6924]" aria-hidden="true" />
                  <span>
                    21 Johari Bazaar, Near Hawa Mahal, Jaipur – 302003, Rajasthan, India
                  </span>
                </p>
                <p className="font-semibold text-[#2D1610] tabular-nums">
                  GSTIN: {SELLER_GSTIN}
                </p>
                <p className="flex items-center gap-1.5 text-[#3D2218]">
                  <Mail className="h-3 w-3 shrink-0 text-[#9B6924]" aria-hidden="true" />
                  <span>care@akshatjyoti.in</span>
                </p>
                <p className="flex items-center gap-1.5 text-[#3D2218] tabular-nums">
                  <Phone className="h-3 w-3 shrink-0 text-[#9B6924]" aria-hidden="true" />
                  <span>+91 90010 23456</span>
                </p>
              </div>
              <FlowerSprigCornerSVG className="pointer-events-none absolute bottom-0 right-0 h-8 w-12 opacity-80" />
            </div>

            {/* Customer / Billing Details */}
            <div className="relative overflow-hidden rounded-md border border-[#C29C63] bg-[#FAF1DF] p-3">
              <div className="flex items-center gap-1.5 border-b border-[#D6BA8A] pb-1.5">
                <User className="h-4 w-4 shrink-0 text-[#8D5A20]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#6D141B]">
                  Customer / Billing Details
                </h3>
              </div>
              <div className="mt-2 space-y-1 text-[11.5px] leading-snug text-[#2D1610]">
                <p>
                  <span className="font-bold">Name:</span> {order.customer.fullName}
                </p>
                <div>
                  <p className="font-bold">Billing Address:</p>
                  <p className="text-[#3D2218]">
                    {order.customer.address}, {order.customer.city},{' '}
                    {order.customer.state} – {order.customer.pinCode}, India
                  </p>
                </div>
                <p className="flex items-center gap-1.5 pt-0.5 text-[#3D2218] tabular-nums">
                  <Phone className="h-3 w-3 shrink-0 text-[#9B6924]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#2D1610]">Contact No.:</strong> +91{' '}
                    {order.customer.phone}
                  </span>
                </p>
                {order.customer.email ? (
                  <p className="flex items-center gap-1.5 text-[#3D2218] break-all">
                    <Mail className="h-3 w-3 shrink-0 text-[#9B6924]" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-[#2D1610]">Email:</strong>{' '}
                      {order.customer.email}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

            {/* Shipping Address */}
            <div className="relative overflow-hidden rounded-md border border-[#C29C63] bg-[#FAF1DF] p-3">
              <div className="flex items-center gap-1.5 border-b border-[#D6BA8A] pb-1.5">
                <Truck className="h-4 w-4 shrink-0 text-[#8D5A20]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#6D141B]">
                  Shipping Address
                </h3>
              </div>
              <div className="mt-2 space-y-1 text-[11.5px] leading-snug text-[#2D1610]">
                <p className="font-bold">{order.customer.fullName}</p>
                <p className="text-[#3D2218]">
                  {order.customer.address}, {order.customer.city}, {order.customer.state} –{' '}
                  {order.customer.pinCode}, India
                </p>
                <p className="flex items-center gap-1.5 pt-1 text-[#3D2218] tabular-nums">
                  <Phone className="h-3 w-3 shrink-0 text-[#9B6924]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#2D1610]">Contact No.:</strong> +91{' '}
                    {order.customer.phone}
                  </span>
                </p>
                {order.razorpay?.razorpayPaymentId || order.razorpay?.razorpayOrderId ? (
                  <p className="pt-0.5 text-[10.5px] font-medium text-[#6B4D40] tabular-nums break-all">
                    Gateway Ref: RZP #
                    {order.razorpay.razorpayPaymentId || order.razorpay.razorpayOrderId}
                  </p>
                ) : order.cashfree?.cfOrderId ? (
                  <p className="pt-0.5 text-[10.5px] font-medium text-[#6B4D40] tabular-nums">
                    Gateway Ref: CF #{order.cashfree.cfOrderId}
                  </p>
                ) : null}
              </div>
              <FlowerSprigCornerSVG className="pointer-events-none absolute bottom-0 right-0 h-8 w-12 opacity-80" />
            </div>
          </section>

          {/* Purchased Items Table — Strictly Renders Only Ordered Items */}
          <section aria-label="Purchased items itemized table" className="mt-4">
            <div className="overflow-x-auto rounded-md border border-[#B99259]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-gradient-to-b from-[#841C23] to-[#611017] text-[#FFF4DC]">
                    <th className="w-12 border-r border-[#C99B4E]/45 px-2.5 py-2 text-center font-display text-sm font-bold">
                      S.No.
                    </th>
                    <th className="border-r border-[#C99B4E]/45 px-3 py-2 font-display text-sm font-bold">
                      Item
                    </th>
                    <th className="w-20 border-r border-[#C99B4E]/45 px-2.5 py-2 text-center font-display text-sm font-bold">
                      Qty
                    </th>
                    <th className="w-28 border-r border-[#C99B4E]/45 px-3 py-2 text-right font-display text-sm font-bold">
                      Rate (₹)
                    </th>
                    <th className="w-28 px-3 py-2 text-right font-display text-sm font-bold">
                      Amount (₹)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6B887] bg-[#FAF1DF]">
                  {order.items.map((item, idx) => {
                    const lineAmount = item.unitPrice * item.quantity;
                    return (
                      <tr
                        key={`${item.productId}-${item.variantId}-${idx}`}
                        className={idx % 2 === 1 ? 'bg-[#F3E5CA]/75' : 'bg-[#FAF1DF]'}
                      >
                        <td className="border-r border-[#D6B887] px-2.5 py-2.5 text-center font-semibold text-[#3D2218] tabular-nums">
                          {idx + 1}.
                        </td>
                        <td className="border-r border-[#D6B887] px-3 py-2">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={item.image}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="h-9 w-10 shrink-0 rounded border border-[#C9A46B] object-cover bg-[#F4E4C6]"
                            />
                            <div className="min-w-0">
                              <p className="font-bold leading-snug text-[#2D1610]">
                                {item.name}
                              </p>
                              <p className="text-[11px] italic text-[#5B3A2C]">
                                {item.variantLabel}
                                {item.origin ? ` · Handcrafted in ${item.origin}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="border-r border-[#D6B887] px-2.5 py-2.5 text-center font-medium text-[#2D1610] tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="border-r border-[#D6B887] px-3 py-2.5 text-right font-medium text-[#2D1610] tabular-nums">
                          {formatINRPaise(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-[#2D1610] tabular-nums">
                          {formatINRPaise(lineAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {giftNoteDisplay ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-md border border-[#C29C63] bg-[#FAF1DF] px-3.5 py-2.5 text-xs text-[#3D1D14]">
                <Gift className="mt-0.5 h-4 w-4 shrink-0 text-[#8D5A20]" aria-hidden="true" />
                <div>
                  <span className="font-bold text-[#6D141B]">Shubh Sandesh Gift Note: </span>
                  <span className="italic">{giftNoteDisplay}</span>
                </div>
              </div>
            ) : null}
          </section>

          {/* Thank You Plaque + Exact Payment Ledger */}
          <section className="mt-4 grid grid-cols-1 items-center gap-4 md:grid-cols-12">
            {/* Scalloped Heritage Thank You Plaque */}
            <div className="md:col-span-6">
              <div className="relative rounded-2xl border-2 border-[#C89C56] bg-[#FAF0DC]/80 px-5 py-4 text-center shadow-xs">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 rounded-xl border border-[#DFC089]"
                />
                <p className="font-display text-2xl font-bold italic text-[#7A181F]">
                  Thank You!
                </p>
                <p className="mx-auto mt-1.5 max-w-xs font-serif-body text-xs italic leading-relaxed text-[#3C1C13]">
                  Your purchase supports our mission of bringing pure, authentic and
                  sattvik devotional &amp; Rajasthani crafts to every home.
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-2 text-[#B8842E]">
                  <span className="h-px w-8 bg-[#C89C56]" aria-hidden="true" />
                  <svg viewBox="0 0 28 18" aria-hidden="true" className="h-3.5 w-6">
                    <path
                      d="M14 2 C16 6 18 10 14 15 C10 10 12 6 14 2 Z"
                      fill="#C88D32"
                    />
                    <path
                      d="M14 15 C9 13 5 9 4 5 C8 6 12 9 14 15 Z"
                      fill="#D8A74E"
                    />
                    <path
                      d="M14 15 C19 13 23 9 24 5 C20 6 16 9 14 15 Z"
                      fill="#D8A74E"
                    />
                  </svg>
                  <span className="h-px w-8 bg-[#C89C56]" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Payment Calculation Breakdown */}
            <div className="md:col-span-6">
              <div className="overflow-hidden rounded-md border border-[#B99259] bg-[#FAF1DF]">
                <table className="w-full border-collapse text-xs">
                  <tbody className="divide-y divide-[#D6B887]">
                    <tr>
                      <th
                        scope="row"
                        className="border-r border-[#D6B887] px-3 py-1.5 text-left font-bold text-[#2D1610]"
                      >
                        Subtotal ({order.items.reduce((s, i) => s + i.quantity, 0)} items)
                      </th>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold text-[#2D1610] tabular-nums">
                        {formatINRPaise(invoice.itemsSubtotal)}
                      </td>
                    </tr>

                    {invoice.discount > 0 ? (
                      <tr className="bg-[#F6E4C5]/60">
                        <th
                          scope="row"
                          className="border-r border-[#D6B887] px-3 py-1.5 text-left font-bold text-[#6D141B]"
                        >
                          Discount{invoice.discountLabel ? ` (${invoice.discountLabel})` : ''}
                        </th>
                        <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold text-[#6D141B] tabular-nums">
                          − {formatINRPaise(invoice.discount)}
                        </td>
                      </tr>
                    ) : null}

                    <tr>
                      <th
                        scope="row"
                        className="border-r border-[#D6B887] px-3 py-1.5 text-left font-medium text-[#5B3A2C]"
                      >
                        Taxable Value (Excl. GST)
                      </th>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right font-medium text-[#5B3A2C] tabular-nums">
                        {formatINRPaise(invoice.taxableAmount)}
                      </td>
                    </tr>

                    <tr>
                      <th
                        scope="row"
                        className="border-r border-[#D6B887] px-3 py-1.5 text-left font-bold text-[#2D1610]"
                      >
                        GST Tax (CGST 6% + SGST 6%, Incl.)
                      </th>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right font-medium text-[#2D1610] tabular-nums">
                        {formatINRPaise(invoice.gstTotal)}
                      </td>
                    </tr>

                    <tr>
                      <th
                        scope="row"
                        className="border-r border-[#D6B887] px-3 py-1.5 text-left font-bold text-[#2D1610]"
                      >
                        Shipping
                      </th>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right font-medium text-[#2D1610] tabular-nums">
                        {invoice.shipping === 0
                          ? '₹0.00 (Free)'
                          : formatINRPaise(invoice.shipping)}
                      </td>
                    </tr>

                    <tr className="bg-gradient-to-b from-[#962228] to-[#711218] text-[#FFF4DC]">
                      <th
                        scope="row"
                        className="border-r border-[#C99B4E]/45 px-3 py-2 text-left font-display text-sm font-bold"
                      >
                        Grand Total
                      </th>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-display text-sm font-bold tabular-nums">
                        {formatINRPaise(invoice.grandTotal)}
                      </td>
                    </tr>

                    <tr className="bg-[#FAF1DF]">
                      <th
                        scope="row"
                        className="border-r border-[#D6B887] px-3 py-2 text-left font-bold text-[#2D1610]"
                      >
                        {order.customer.paymentMethod === 'cod'
                          ? 'Amount Payable (Cash on Delivery)'
                          : 'Amount Paid (Online)'}
                      </th>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-bold text-[#2D1610] tabular-nums">
                        {formatINRPaise(invoice.grandTotal)}
                      </td>
                    </tr>

                    {typeof order.razorpay?.refundedAmount === 'number' &&
                    order.razorpay.refundedAmount > 0 ? (
                      <tr className="bg-[#FFF7E8]">
                        <th
                          scope="row"
                          className="border-r border-[#D6B887] px-3 py-1.5 text-left font-bold text-[#6D141B]"
                        >
                          Refunded ({order.razorpay.refundStatus || 'Processed'})
                          {order.razorpay.refundId ? ` · ${order.razorpay.refundId}` : ''}
                        </th>
                        <td className="whitespace-nowrap px-3 py-1.5 text-right font-bold text-[#6D141B] tabular-nums">
                          {formatINRPaise(order.razorpay.refundedAmount)}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Bottom Royal Jaipur Heritage Elephants & Closing Ribbon */}
          <footer className="relative mt-4 pt-2">
            <div className="relative flex items-end justify-between gap-2 overflow-hidden px-1">
              <RoyalElephantSVG />

              {/* Subtle Jaipur Heritage Fort & Hawa Mahal Horizon SVG */}
              <div className="hidden flex-1 flex-col items-center justify-end pb-1 sm:flex">
                <svg
                  viewBox="0 0 300 68"
                  aria-hidden="true"
                  className="h-14 w-full max-w-[280px] opacity-65"
                >
                  <path
                    d="M0 64 Q45 48 80 56 Q135 30 190 50 Q245 40 300 64 L300 68 L0 68 Z"
                    fill="#DFC498"
                  />
                  {/* Hawa Mahal & Fort Chhatris Silhouette */}
                  <rect x="65" y="42" width="170" height="22" fill="#D2AC72" />
                  <path d="M85 42 L85 26 C92 18 100 18 107 26 L107 42 Z" fill="#C99E61" />
                  <path d="M126 42 L126 18 C138 7 162 7 174 18 L174 42 Z" fill="#C29454" />
                  <path d="M193 42 L193 26 C200 18 208 18 215 26 L215 42 Z" fill="#C99E61" />
                  <line x1="150" y1="6" x2="150" y2="14" stroke="#A6783A" strokeWidth="1.5" />
                  <circle cx="96" cy="34" r="2" fill="#FAF0DC" />
                  <circle cx="142" cy="30" r="2.2" fill="#FAF0DC" />
                  <circle cx="150" cy="30" r="2.2" fill="#FAF0DC" />
                  <circle cx="158" cy="30" r="2.2" fill="#FAF0DC" />
                  <circle cx="204" cy="34" r="2" fill="#FAF0DC" />
                </svg>
              </div>

              <RoyalElephantSVG flip />
            </div>

            <div className="relative z-10 -mt-2 mb-3 flex items-center justify-center gap-2">
              <RosetteIconSVG />
              <div className="rounded-full border border-[#E5B85D] bg-gradient-to-b from-[#8A1C24] to-[#631118] px-6 py-1 shadow-sm">
                <p className="font-display text-xs font-semibold italic tracking-wide text-[#FFF4DC] sm:text-sm">
                  Thank you for choosing Akshat Jyoti
                </p>
              </div>
              <RosetteIconSVG />
            </div>
          </footer>
        </div>

        {/* Bottom Ornamental Tiled Border Strip */}
        <div
          aria-hidden="true"
          className="h-3 w-full border-t border-[#8F5F1F]"
          style={{
            backgroundImage: "url('/assets/akshat/bottom-border-tile.png')",
            backgroundRepeat: 'repeat-x',
            backgroundSize: 'auto 100%',
          }}
        />
      </article>
    </div>
  );
}
