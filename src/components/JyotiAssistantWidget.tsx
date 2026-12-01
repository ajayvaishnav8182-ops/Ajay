import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import { fetchApiJson } from '../lib/api';
import type { JyotiChatMessage, Product } from '../types/store';
import { formatINR } from '../utils/commerce';

interface JyotiAssistantWidgetProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const STARTER_PROMPTS = [
  'Suggest a Griha Pravesh pooja kit',
  "Today's Panchang & Ekadashi essentials",
  'Best brass Diwali gifts under ₹2,000',
];

export function JyotiAssistantWidget({
  isOpen,
  onToggleOpen,
  onOpenProduct,
  onQuickAdd,
}: JyotiAssistantWidgetProps) {
  const [messages, setMessages] = useState<JyotiChatMessage[]>([
    {
      id: 'jyoti-welcome',
      role: 'assistant',
      text: 'Padharo! I am Jyoti, your Akshat Jyoti ritual & Rajasthan craft guide. Ask me about today’s Panchang, custom pooja samagri, brassware finishes, or gifting ideas.',
      timestampIso: new Date().toISOString(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onToggleOpen]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || busy) return;
    setErrorBanner(null);

    const userMsg: JyotiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestampIso: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputValue('');
    setBusy(true);

    try {
      const res = await fetchApiJson<{
        ok?: boolean;
        reply?: string;
        suggestedProductIds?: string[];
        error?: string;
      }>('/api/ai/jyoti', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const payload = res.data ?? {};
      if (!res.ok || !payload.reply) {
        setErrorBanner(
          res.error ??
            payload.error ??
            `Jyoti AI is currently unavailable (HTTP ${res.status}).`
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `jyoti-${Date.now()}`,
          role: 'assistant',
          text: payload.reply!,
          suggestedProductIds: Array.isArray(payload.suggestedProductIds)
            ? payload.suggestedProductIds
            : [],
          timestampIso: new Date().toISOString(),
        },
      ]);
    } catch {
      setErrorBanner('Network error contacting Jyoti AI concierge.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          aria-label="Ask Jyoti AI Concierge"
          className="fixed bottom-4 right-4 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[#D4A64A] bg-[#5C141B] px-4 py-2 text-xs font-bold text-[#FFF7E8] shadow-xl transition-transform hover:-translate-y-0.5 hover:bg-[#490E14] cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[#F2D58B]" aria-hidden="true" />
          <span>Ask Jyoti AI</span>
        </button>
      ) : null}

      {isOpen ? (
        <section
          role="dialog"
          aria-label="Jyoti AI Devotional Concierge"
          className="fixed bottom-4 right-4 z-50 flex max-h-[80vh] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border-2 border-[#D4A64A]/80 bg-[#FBF5E9] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-[#5C141B] px-4 py-3 text-[#FFF7E8]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#F2D58B]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-bold leading-none">
                  Jyoti AI Concierge
                </h2>
                <p className="mt-0.5 text-[10px] text-[#EED9BA]">
                  Panchang, Puja Vidhi &amp; Jaipur Craft Advisor
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleOpen(false)}
              aria-label="Close Jyoti AI assistant"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#FFF7E8] hover:bg-[#450D13] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Starter Chips */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#DFC9A6] bg-[#FCF8F0] px-3 py-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={busy}
                onClick={() => void sendMessage(prompt)}
                className="rounded border border-[#C9AD82] bg-white px-2 py-1 text-[10.5px] font-medium text-[#5C141B] hover:border-[#6D1B23] hover:bg-[#FFF7E8] cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.map((msg) => {
              const suggested = (msg.suggestedProductIds ?? [])
                .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
                .filter((p): p is Product => Boolean(p));

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#6D1B23] text-[#FFF7E8]'
                        : 'border border-[#DFC9A6] bg-white text-[#2D1610]'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>
                  </div>

                  {suggested.length > 0 ? (
                    <div className="mt-2 flex w-full flex-col gap-1.5">
                      {suggested.map((prod) => (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#D4A64A]/65 bg-[#FFF8EB] p-2"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenProduct(prod)}
                            className="min-w-0 text-left hover:text-[#6D1B23] cursor-pointer"
                          >
                            <p className="truncate text-[11px] font-bold text-[#2D1610]">
                              {prod.name}
                            </p>
                            <p className="text-[10.5px] font-semibold text-[#6D1B23] tabular-nums">
                              {formatINR(prod.price)} · {prod.origin}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAdd(prod)}
                            className="shrink-0 rounded bg-[#6D1B23] px-2.5 py-1 text-[10px] font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {busy ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFC9A6] bg-white px-3 py-2 text-xs text-[#6B4D40]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D1B23]" aria-hidden="true" />
                <span>Consulting Johari craft &amp; Panchang guide...</span>
              </div>
            ) : null}

            {errorBanner ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#6D1B23]/40 bg-[#FDECEB] p-2.5 text-[11px] font-medium text-[#6D1B23]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errorBanner}</span>
              </div>
            ) : null}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputValue);
            }}
            className="flex items-center gap-2 border-t border-[#DFC9A6] bg-[#FCF8F0] p-3"
          >
            <label htmlFor="jyoti-ai-input" className="sr-only">
              Ask Jyoti AI
            </label>
            <input
              id="jyoti-ai-input"
              type="text"
              maxLength={800}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about puja vidhi, brassware, gifts..."
              className="h-9 flex-1 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !inputValue.trim()}
              aria-label="Send message to Jyoti AI"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#6D1B23] text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}
