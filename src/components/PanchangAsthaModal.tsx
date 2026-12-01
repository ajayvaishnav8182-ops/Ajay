import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import {
  ASTHA_SUTRA_ENTRIES,
  calculatePanchangForDate,
  HINDU_FESTIVALS,
} from '../data/devotional';
import type { AsthaSutraEntry, Product } from '../types/store';
import { formatINR } from '../utils/commerce';

export type PanchangAsthaTab = 'panchang' | 'astha';

interface PanchangAsthaModalProps {
  isOpen: boolean;
  initialTab?: PanchangAsthaTab;
  alreadyClaimedToday: boolean;
  onClose: () => void;
  onClaimDailyDarshan: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function PanchangAsthaModal({
  isOpen,
  initialTab = 'panchang',
  alreadyClaimedToday,
  onClose,
  onClaimDailyDarshan,
  onOpenProduct,
  onQuickAdd,
}: PanchangAsthaModalProps) {
  const [activeTab, setActiveTab] = useState<PanchangAsthaTab>(initialTab);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [sutraFilter, setSutraFilter] = useState<'All' | AsthaSutraEntry['category']>('All');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const panchang = useMemo(() => calculatePanchangForDate(selectedDate), [selectedDate]);

  const recommendedProducts = useMemo(
    () =>
      panchang.recommendedProductIds
        .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [panchang]
  );

  const filteredSutras = useMemo(() => {
    if (sutraFilter === 'All') return ASTHA_SUTRA_ENTRIES;
    return ASTHA_SUTRA_ENTRIES.filter((entry) => entry.category === sutraFilter);
  }, [sutraFilter]);

  if (!isOpen) return null;

  const handleToggleRecite = (entry: AsthaSutraEntry) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === entry.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${entry.title}. ${entry.sanskritLines.join(' ')}`
    );
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hindiVoice) utterance.voice = hindiVoice;
    utterance.lang = hindiVoice?.lang ?? 'hi-IN';
    utterance.rate = 0.86;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(entry.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopySutra = (entry: AsthaSutraEntry) => {
    const text = `${entry.hindiTitle} (${entry.title})\n\n${entry.sanskritLines.join(
      '\n'
    )}\n\n${entry.transliterationLines.join('\n')}\n\nMeaning: ${entry.meaning}`;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 2000);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="panchang-astha-title"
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
          aria-label="Close Panchang and Astha Sutra"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#A67926]">
          Vedic Samvat &amp; Devotional Library
        </p>
        <h2
          id="panchang-astha-title"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Hindu Panchang, Festival Calendar &amp; Astha Sutra
        </h2>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Panchang and Astha Sutra views"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#DFC9A6] pb-3"
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'panchang'}
              onClick={() => setActiveTab('panchang')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'panchang'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hindu Panchang &amp; Festivals</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'astha'}
              onClick={() => setActiveTab('astha')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'astha'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Astha Sutra (Aarti, Mantra &amp; Vidhi)</span>
            </button>
          </div>

          <button
            type="button"
            disabled={alreadyClaimedToday}
            onClick={onClaimDailyDarshan}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              alreadyClaimedToday
                ? 'border border-[#1E5E2A]/30 bg-[#E5F2E6] text-[#1E5E2A]'
                : 'bg-[#A67926] text-[#FFF7E8] hover:bg-[#8C641D]'
            }`}
          >
            {alreadyClaimedToday ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Daily Darshan Claimed (+25 pts)</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claim Daily Panchang Check-In (+25 Punya Pts)</span>
              </>
            )}
          </button>
        </div>

        {activeTab === 'panchang' ? (
          <div className="mt-5 space-y-6">
            {/* Date Picker + Panchang Summary Card */}
            <div className="rounded-xl border border-[#D4A64A]/70 bg-gradient-to-br from-[#FCF5E6] to-[#F3E2C3] p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                    Vikram Samvat {panchang.vikramSamvatYear} · Jaipur (26.9° N)
                  </p>
                  <h3 className="mt-0.5 font-display text-2xl font-bold text-[#5C141B]">
                    {panchang.hinduMonth} · {panchang.paksha} {panchang.tithiName}
                  </h3>
                  <p className="text-xs font-medium text-[#5A3D31]">{panchang.gregorianLabel}</p>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="panchang-date-picker"
                    className="text-xs font-semibold text-[#5C141B]"
                  >
                    Select Date:
                  </label>
                  <input
                    id="panchang-date-picker"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="h-9 rounded-md border border-[#C9AD82] bg-white px-2.5 text-xs font-semibold text-[#2D1610] tabular-nums focus:border-[#6D1B23] focus:outline-none"
                  />
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">Nakshatra &amp; Yoga</dt>
                  <dd className="mt-1 font-bold text-[#2D1610]">
                    {panchang.nakshatra} · {panchang.yoga}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">Vara &amp; Deity</dt>
                  <dd className="mt-1 font-bold text-[#2D1610]">
                    {panchang.vara} · {panchang.varaDeity}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#1E5E2A]">Abhijit Muhurat</dt>
                  <dd className="mt-1 font-bold text-[#1E5E2A] tabular-nums">
                    {panchang.abhijitMuhurat}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-3">
                  <dt className="text-[10px] font-bold uppercase text-[#6D1B23]">Rahu Kaal (Avoid)</dt>
                  <dd className="mt-1 font-bold text-[#6D1B23] tabular-nums">
                    {panchang.rahuKaal}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A3D31]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Sun className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
                  Brahma Muhurat: <strong>{panchang.brahmaMuhurat}</strong> · Sunrise:{' '}
                  <strong>{panchang.sunrise}</strong> · Sunset: <strong>{panchang.sunset}</strong>
                </span>
                <span>Karana: <strong>{panchang.karana}</strong></span>
              </div>

              <p className="mt-3 rounded-lg border border-[#D4A64A]/60 bg-[#FFF7E8] px-3.5 py-2.5 text-xs leading-relaxed text-[#5C141B]">
                <strong>Daily Sankalp Tip:</strong> {panchang.auspiciousNote}
              </p>

              {/* Recommended Ritual Essentials for Selected Date */}
              {recommendedProducts.length > 0 ? (
                <div className="mt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C141B]">
                    Recommended Puja Essentials for {panchang.tithiName}
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {recommendedProducts.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProduct(prod);
                          }}
                          className="min-w-0 text-left hover:text-[#6D1B23] cursor-pointer"
                        >
                          <p className="truncate text-xs font-bold text-[#2D1610]">{prod.name}</p>
                          <p className="text-[11px] font-bold text-[#6D1B23] tabular-nums">
                            {formatINR(prod.price)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAdd(prod)}
                          className="shrink-0 rounded bg-[#6D1B23] px-2.5 py-1 text-[11px] font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* 2026–2027 Hindu Festival Calendar */}
            <div>
              <h3 className="font-display text-2xl font-bold text-[#5C141B]">
                Sacred Festival &amp; Vrat Calendar (2026–2027)
              </h3>
              <p className="mt-0.5 text-xs text-[#6B4D40]">
                Select any festival to load its exact Panchang date or shop curated samagri.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {HINDU_FESTIVALS.map((fest) => {
                  const firstProduct = fest.recommendedProductIds
                    .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
                    .find((p): p is Product => Boolean(p));
                  const isActiveDate = fest.dateIso === selectedDate;
                  return (
                    <article
                      key={fest.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        isActiveDate
                          ? 'border-[#6D1B23] bg-[#FFF7E8] shadow-xs'
                          : 'border-[#DFC9A6] bg-[#FCF8F0]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A67926]">
                              {fest.dateIso} · {fest.tithiLabel}
                            </p>
                            <h4 className="mt-0.5 font-display text-lg font-bold text-[#5C141B]">
                              {fest.name}
                            </h4>
                            <p className="font-devanagari text-xs font-semibold text-[#6D1B23]">
                              {fest.hindiName} · {fest.deity}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedDate(fest.dateIso)}
                            className="shrink-0 rounded border border-[#C9AD82] bg-white px-2 py-1 text-[10px] font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                          >
                            View Tithi
                          </button>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#5A3D31]">
                          {fest.significance}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#6B4D40]">
                          <strong>Vidhi:</strong> {fest.ritualTip}
                        </p>
                      </div>

                      {firstProduct ? (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#DFC9A6] pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProduct(firstProduct);
                            }}
                            className="truncate text-left text-xs font-semibold text-[#6D1B23] hover:underline cursor-pointer"
                          >
                            Suggested: {firstProduct.name} ({formatINR(firstProduct.price)})
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAdd(firstProduct)}
                            className="shrink-0 rounded bg-[#6D1B23] px-2.5 py-1 text-[11px] font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                          >
                            Quick Add
                          </button>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Astha Sutra Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Mantra', 'Aarti', 'Chalisa', 'Vidhi'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSutraFilter(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    sutraFilter === cat
                      ? 'bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {filteredSutras.map((entry) => {
                const isSpeaking = speakingId === entry.id;
                const isCopied = copiedId === entry.id;
                const essentials = entry.essentialProductIds
                  .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
                  .filter((p): p is Product => Boolean(p));

                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                          {entry.category} · {entry.deity}
                        </p>
                        <h3 className="mt-0.5 font-display text-2xl font-bold text-[#5C141B]">
                          {entry.title}
                        </h3>
                        <p className="font-devanagari text-sm font-semibold text-[#6D1B23]">
                          {entry.hindiTitle} · <span className="text-xs font-normal text-[#6B4D40]">Best time: {entry.bestTime}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleRecite(entry)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isSpeaking
                              ? 'bg-[#6D1B23] text-[#FFF7E8]'
                              : 'border border-[#6D1B23] bg-white text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8]'
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Stop Audio</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Recite Audio</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySutra(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#C9AD82] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#1E5E2A]" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3.5 rounded-lg border border-[#D4A64A]/50 bg-[#FFF8EB] p-4">
                      <div className="font-devanagari space-y-1 text-base font-semibold leading-relaxed text-[#5C141B]">
                        {entry.sanskritLines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                      <div className="mt-2.5 space-y-0.5 border-t border-[#DFC9A6] pt-2.5 text-xs italic text-[#6B4D40]">
                        {entry.transliterationLines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-[#2D1610]">
                      <strong>Meaning:</strong> {entry.meaning}
                    </p>
                    <p className="mt-1 text-xs text-[#6B4D40]">
                      <strong>Spiritual Benefit:</strong> {entry.benefits}
                    </p>

                    {essentials.length > 0 ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#DFC9A6] pt-3">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-[#A67926]">
                          Sacred Essentials:
                        </span>
                        {essentials.map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProduct(prod);
                            }}
                            className="rounded border border-[#C9AD82] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5C141B] hover:border-[#6D1B23] hover:text-[#6D1B23] cursor-pointer"
                          >
                            {prod.name} · {formatINR(prod.price)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
