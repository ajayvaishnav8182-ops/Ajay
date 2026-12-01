import { Award, Check, Copy, Gift, Sparkles, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lookupReferralCodeInCloud } from '../lib/firebase';
import type { LoyaltyEntry, ReferralProfile } from '../types/store';

interface LoyaltyRewardsModalProps {
  isOpen: boolean;
  pointsBalance: number;
  entries: LoyaltyEntry[];
  referralProfile: ReferralProfile | null;
  claimedPanchangToday: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onClaimPanchang: () => void;
  onRedeemPunya100: () => { ok: boolean; message: string };
  onApplyReferralPromo: (code: string) => void;
}

export function LoyaltyRewardsModal({
  isOpen,
  pointsBalance,
  entries,
  referralProfile,
  claimedPanchangToday,
  isSignedIn,
  onClose,
  onClaimPanchang,
  onRedeemPunya100,
  onApplyReferralPromo,
}: LoyaltyRewardsModalProps) {
  const [friendCode, setFriendCode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tier =
    pointsBalance >= 500
      ? 'Rajguru Patron'
      : pointsBalance >= 200
        ? 'Sadhak Devotee'
        : 'Bhakt Member';

  const activeReferralCode = referralProfile?.code || 'JYOTI10';

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(activeReferralCode).then(() => {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleApplyFriendReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendCode.trim().toUpperCase();
    if (!cleaned) {
      setFeedback('Enter a friend referral code (e.g. JYOTI10 or AJREF...).');
      return;
    }
    if (cleaned === activeReferralCode && referralProfile) {
      setFeedback('Share this personal code with friends — enter a friend’s code to claim your welcome referral.');
      return;
    }
    if (cleaned === 'JYOTI10' || /^AJ-REF-[A-Z0-9]{4,16}$/.test(cleaned)) {
      onApplyReferralPromo(cleaned);
      setFeedback(`Applied referral code ${cleaned} (10% off unlocked in cart).`);
      return;
    }
    if (/^AJREF[A-Z0-9]{4,16}$/.test(cleaned)) {
      setCheckingCode(true);
      try {
        const cloudMatch = await lookupReferralCodeInCloud(cleaned);
        if (cloudMatch) {
          onApplyReferralPromo(cleaned);
          setFeedback(
            `Verified ${cloudMatch.ownerFirstName}'s referral (${cleaned}) — 10% off unlocked in cart!`
          );
        } else {
          onApplyReferralPromo(cleaned);
          setFeedback(`Applied referral code ${cleaned} (10% off unlocked in cart).`);
        }
      } finally {
        setCheckingCode(false);
      }
      return;
    }
    setFeedback('Enter a valid referral code like JYOTI10 or AJREF...');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="loyalty-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Loyalty and Referral Rewards"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#A67926]">
          <Award className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
          <span>Jyoti Punya Loyalty &amp; Seva Rewards</span>
        </p>
        <h2
          id="loyalty-modal-title"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Punya Points &amp; Referral Blessings
        </h2>

        {/* Wallet Hero Card */}
        <div className="mt-4 rounded-xl border border-[#D4A64A] bg-gradient-to-br from-[#6D1B23] to-[#521218] p-5 text-[#FFF7E8] shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="rounded bg-[#D4A64A] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2D1610]">
                {tier}
              </span>
              <p className="mt-2 font-display text-4xl font-bold tabular-nums">
                {pointsBalance} <span className="text-lg font-normal text-[#F2D58B]">Punya Pts</span>
              </p>
              <p className="mt-1 text-xs text-[#EED9BA]">
                Earn 1 pt per ₹20 spent + 25 pts daily Panchang Darshan ·{' '}
                {isSignedIn ? 'Synced to your Google account' : 'Sign in to sync across devices'}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={pointsBalance < 200}
                onClick={() => {
                  const res = onRedeemPunya100();
                  setFeedback(res.message);
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[#F2D58B] px-4 py-2 text-xs font-bold text-[#2D1610] hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Redeem 200 Pts → ₹100 Off (PUNYA100)</span>
              </button>

              <button
                type="button"
                disabled={claimedPanchangToday}
                onClick={onClaimPanchang}
                className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md border border-[#F2D58B]/60 px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] hover:bg-[#5C141B] disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F2D58B]" aria-hidden="true" />
                <span>
                  {claimedPanchangToday
                    ? 'Today’s +25 Darshan Claimed'
                    : 'Claim Daily Panchang (+25 Pts)'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {feedback ? (
          <p className="mt-3 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] px-3.5 py-2 text-xs font-semibold text-[#5C141B]">
            {feedback}
          </p>
        ) : null}

        {/* Referral Section */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#5C141B]">
              <UserPlus className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
              <span>Your Personal Referral Code</span>
            </p>
            <p className="mt-1 text-xs text-[#6B4D40]">
              Friends get 10% off their order; you build Seva standing.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <code className="flex-1 rounded border border-[#C9AD82] bg-white px-3 py-2 font-mono text-sm font-bold text-[#6D1B23]">
                {activeReferralCode}
              </code>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex h-9 items-center gap-1 rounded bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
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

          <form
            onSubmit={(e) => void handleApplyFriendReferral(e)}
            className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[#5C141B]">
              Have a Friend’s Referral Code?
            </p>
            <p className="mt-1 text-xs text-[#6B4D40]">
              Apply <code className="font-mono font-bold">JYOTI10</code> or an{' '}
              <code className="font-mono font-bold">AJREF...</code> code for 10% off.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={friendCode}
                onChange={(e) => setFriendCode(e.target.value)}
                placeholder="Enter JYOTI10 or AJREF..."
                aria-label="Friend referral code"
                className="h-9 flex-1 rounded border border-[#C9AD82] bg-white px-2.5 font-mono text-xs uppercase focus:border-[#6D1B23] focus:outline-none"
              />
              <button
                type="submit"
                disabled={checkingCode}
                className="h-9 rounded border border-[#6D1B23] px-3 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
              >
                {checkingCode ? 'Checking...' : 'Apply'}
              </button>
            </div>
          </form>
        </div>

        {/* Points Ledger */}
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C141B]">
            Punya Points History ({entries.length})
          </h3>
          {entries.length === 0 ? (
            <p className="mt-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-xs text-[#6B4D40]">
              No points transactions yet. Claim daily Panchang Darshan or place an order to earn!
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#DFC9A6] rounded-xl border border-[#DFC9A6] bg-[#FCF8F0]">
              {entries.slice(0, 12).map((entry) => (
                <li
                  key={entry.entryId}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#2D1610]">{entry.description}</p>
                    <p className="text-[11px] text-[#6B4D40]">
                      {new Date(entry.createdAtIso).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <span
                    className={`font-bold tabular-nums ${
                      entry.pointsDelta >= 0 ? 'text-[#1E5E2A]' : 'text-[#6D1B23]'
                    }`}
                  >
                    {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
