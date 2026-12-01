import { CheckCircle2, Mail, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchApiJson } from '../lib/api';
import { auth, saveNewsletterToCloud } from '../lib/firebase';
import type { NewsletterInterest, NewsletterSubscription } from '../types/store';
import { validateNewsletterEmail } from '../utils/commerce';

const NEWSLETTER_STORAGE_KEY = 'akshat_jyoti_newsletter_v1';

const INTEREST_OPTIONS: { id: NewsletterInterest; label: string }[] = [
  { id: 'all', label: 'Artisan Stories & Festive Drops' },
  { id: 'artisans', label: 'Artisan Guild Stories' },
  { id: 'festive', label: 'Festive & Diwali Releases' },
];

export function HeritageNewsletter() {
  const [email, setEmail] = useState('');
  const [interest, setInterest] = useState<NewsletterInterest>('all');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscription, setSubscription] = useState<NewsletterSubscription | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(NEWSLETTER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as NewsletterSubscription;
        if (parsed && typeof parsed.email === 'string') {
          setSubscription(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateNewsletterEmail(email);
    if (!check.valid) {
      setError(check.error ?? 'Please enter a valid email address.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetchApiJson<{
        error?: string;
        subscription?: NewsletterSubscription;
      }>('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: check.normalized, interest }),
      });

      const payload = response.data ?? {};

      if (!response.ok) {
        setError(response.error ?? payload.error ?? 'Could not complete your subscription right now.');
        return;
      }

      if (auth.currentUser && auth.currentUser.emailVerified) {
        await saveNewsletterToCloud(auth.currentUser, check.normalized, interest);
      }

      const record: NewsletterSubscription = payload.subscription ?? {
        email: check.normalized,
        interest,
        subscribedAt: new Date().toISOString(),
      };

      setSubscription(record);
      setEmail('');
      try {
        window.localStorage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify(record));
      } catch {
        // Ignore storage errors
      }
    } catch {
      setError('Unable to reach the server. Please try again in a moment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeEmail = () => {
    setSubscription(null);
    setError(null);
    try {
      window.localStorage.removeItem(NEWSLETTER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section
      aria-labelledby="heritage-newsletter-heading"
      className="mb-9 rounded-2xl border border-[#D4A64A]/55 bg-[#4D1016]/90 p-5 shadow-inner sm:p-7"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F2D58B]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Heritage Newsletter</span>
          </p>
          <h2
            id="heritage-newsletter-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-[#FFF7E8] sm:text-3xl"
          >
            Artisan Stories &amp; Festive Collections
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#EED9BA]">
            Receive dispatches from our Jaipur brass foundries and Bikaner Meenakari
            workshops, plus early access to Diwali, Dhanteras, and wedding-gifting
            editions.
          </p>
        </div>

        <div className="lg:col-span-6">
          {subscription ? (
            <div className="rounded-xl border border-[#D4A64A]/55 bg-[#3F0C11] p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#F2D58B]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#FFF7E8]">
                    Subscribed to Heritage Newsletter
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#EED9BA]">
                    Updates queued for <strong className="text-[#F2D58B]">{subscription.email}</strong>
                  </p>
                  <p className="mt-2 text-xs text-[#F2D58B]">
                    Royal Blessing code <strong>AKSHAT10</strong> gives 10% off your next
                    cart.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleChangeEmail}
                  className="shrink-0 rounded border border-[#D4A64A]/50 px-2.5 py-1 text-[11px] font-semibold text-[#F8EBD7] hover:bg-[#5C141B] cursor-pointer"
                >
                  Update
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} noValidate className="space-y-3">
              <div
                role="radiogroup"
                aria-label="Newsletter update preference"
                className="flex flex-wrap gap-2"
              >
                {INTEREST_OPTIONS.map((option) => {
                  const selected = interest === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setInterest(option.id)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#F2D58B] bg-[#D4A64A] text-[#2D1610] font-semibold'
                          : 'border-[#D4A64A]/40 bg-[#5C141B] text-[#EED9BA] hover:border-[#F2D58B]/70'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="heritage-newsletter-email" className="sr-only">
                  Email address for Heritage Newsletter
                </label>
                <div className="relative flex-1">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7061]"
                    aria-hidden="true"
                  />
                  <input
                    id="heritage-newsletter-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter your email for artisan stories & festive releases"
                    className="h-11 w-full rounded-md border border-[#D4A64A]/65 bg-[#FFFDF8] pl-10 pr-3 text-sm text-[#2D1610] placeholder:text-[#7B6051] focus:border-[#F2D58B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="gold-cta-gradient min-h-[44px] shrink-0 rounded-md border border-[#FFF2C9]/45 px-6 py-2.5 text-sm font-bold text-[#2D1610] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-65 cursor-pointer"
                >
                  {isSubmitting ? 'Subscribing...' : 'Subscribe'}
                </button>
              </div>

              {error ? (
                <p role="alert" className="text-xs font-medium text-[#FFD79A]">
                  {error}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
