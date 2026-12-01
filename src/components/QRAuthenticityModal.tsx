import {
  AlertCircle,
  Box,
  Loader2,
  QrCode,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import { FEATURED_AUTHENTICITY_SERIALS } from '../data/authenticity';
import { CATALOG_PRODUCTS } from '../data/catalog';
import { fetchApiJson } from '../lib/api';
import type { AuthenticityCertificate, Product } from '../types/store';

interface QRAuthenticityModalProps {
  isOpen: boolean;
  initialCode?: string;
  onClose: () => void;
  onInspectProductIn3D: (product: Product) => void;
}

export function QRAuthenticityModal({
  isOpen,
  initialCode = 'AJ-AUTH-JAIPUR-001',
  onClose,
  onInspectProductIn3D,
}: QRAuthenticityModalProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [certificate, setCertificate] = useState<AuthenticityCertificate | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanHint, setScanHint] = useState<string | null>(null);

  const verifyCode = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setErrorMsg('Please enter an Akshat Jyoti serial number or QR payload URL.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchApiJson<{
        ok?: boolean;
        verified?: boolean;
        certificate?: AuthenticityCertificate;
        error?: string;
      }>(`/api/authenticity/verify/${encodeURIComponent(trimmed)}`);
      const payload = res.data ?? {};
      if (!res.ok || !payload.certificate) {
        setCertificate(null);
        setQrDataUrl('');
        setErrorMsg(
          res.error ??
            payload.error ??
            `No authenticity certificate found for "${trimmed}".`
        );
        return;
      }
      setCertificate(payload.certificate);
      setCodeInput(payload.certificate.serialCode);
      const dataUrl = await QRCode.toDataURL(payload.certificate.qrPayload, {
        width: 180,
        margin: 1,
        color: {
          dark: '#5C141B',
          light: '#FFF8EB',
        },
      });
      setQrDataUrl(dataUrl);
    } catch {
      setErrorMsg('Network error verifying craft serial in registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const code = initialCode || 'AJ-AUTH-JAIPUR-001';
    setCodeInput(code);
    void verifyCode(code);
  }, [isOpen, initialCode, verifyCode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleImageQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanHint(null);

    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      setScanHint(
        'Direct browser QR image decoding is unavailable on this browser. Please enter the serial number printed under the QR seal.'
      );
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new DetectorCtor({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const decoded = codes[0]?.rawValue?.trim();
      if (!decoded) {
        setScanHint('Could not detect a QR seal in that image. Enter the serial manually.');
        return;
      }
      setScanHint(`Decoded QR Seal: ${decoded}`);
      await verifyCode(decoded);
    } catch {
      setScanHint('Unable to read QR image. Please type the printed AJ-AUTH serial code.');
    }
  };

  if (!isOpen) return null;

  const matchedProduct = certificate
    ? CATALOG_PRODUCTS.find((p) => p.id === certificate.productId)
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-auth-title"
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
          aria-label="Close QR Authenticity Verification"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#A67926]">
          <QrCode className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
          <span>Johari Bazaar Guild Hallmark Registry</span>
        </p>
        <h2
          id="qr-auth-title"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          QR Product Authenticity Verification
        </h2>
        <p className="mt-1 text-xs text-[#6B4D40]">
          Verify your Akshat Jyoti craft seal, brass hallmark, or A2 Bilona ghee batch code.
        </p>

        {/* Serial Lookup Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verifyCode(codeInput);
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <label htmlFor="qr-serial-input" className="sr-only">
            Product Serial Number or QR Link
          </label>
          <input
            id="qr-serial-input"
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Enter Serial (e.g. AJ-AUTH-JAIPUR-001)"
            className="h-10 flex-1 rounded-md border border-[#C9AD82] bg-white px-3 text-xs font-mono text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-4 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Verify Craft Seal</span>
          </button>
          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#6D1B23] bg-[#FCF8F0] px-3 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scan QR Image</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleImageQrUpload(e)}
              className="sr-only"
            />
          </label>
        </form>

        {/* Quick Preset Seals */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#6B4D40]">Try Seals:</span>
          {FEATURED_AUTHENTICITY_SERIALS.map((preset) => (
            <button
              key={preset.serialCode}
              type="button"
              onClick={() => void verifyCode(preset.serialCode)}
              className={`rounded border px-2 py-0.5 text-[10.5px] font-mono font-semibold cursor-pointer ${
                certificate?.serialCode === preset.serialCode
                  ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border-[#C9AD82] bg-white text-[#5C141B] hover:bg-[#F3E2C3]'
              }`}
            >
              {preset.serialCode}
            </button>
          ))}
        </div>

        {scanHint ? (
          <p className="mt-3 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] px-3 py-2 text-xs text-[#5C141B]">
            {scanHint}
          </p>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[#6D1B23]/40 bg-[#FDECEB] p-4 text-xs font-medium text-[#6D1B23]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* Verified Provenance Certificate */}
        {certificate ? (
          <div className="mt-5 rounded-2xl border-2 border-[#D4A64A] bg-gradient-to-br from-[#FFF9EE] to-[#F5E6CB] p-5 shadow-xs">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded bg-[#1E5E2A] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Authentic Guild Craft Verified
                </span>
                <h3 className="mt-2 font-display text-2xl font-bold text-[#5C141B]">
                  {certificate.productName}
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-[#6B4D40]">
                  {certificate.origin} · {certificate.artisanGuild}
                </p>

                <dl className="mt-3.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[10px] font-bold uppercase text-[#A67926]">Serial &amp; Batch</dt>
                    <dd className="font-mono font-bold text-[#2D1610]">
                      {certificate.serialCode} · {certificate.batchCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase text-[#A67926]">Master Artisan</dt>
                    <dd className="font-bold text-[#2D1610]">{certificate.masterCraftsman}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase text-[#A67926]">Crafted Date</dt>
                    <dd className="font-semibold text-[#2D1610]">{certificate.craftedDate}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase text-[#A67926]">Hallmark Digest</dt>
                    <dd className="font-mono font-semibold text-[#5C141B]">
                      {certificate.hallmarkDigest}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs leading-relaxed text-[#5A3D31]">
                  <strong>Technique:</strong> {certificate.craftTechnique}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5A3D31]">
                  <strong>Assay / Material:</strong> {certificate.materialAssay}
                </p>
              </div>

              {/* Real Generated Scannable QR Seal */}
              {qrDataUrl ? (
                <div className="flex shrink-0 flex-col items-center rounded-xl border border-[#C9AD82] bg-[#FFF8EB] p-3 text-center">
                  <img
                    src={qrDataUrl}
                    alt={`QR verification seal for ${certificate.serialCode}`}
                    className="h-32 w-32 rounded"
                  />
                  <span className="mt-1.5 font-mono text-[10px] font-bold text-[#5C141B]">
                    {certificate.serialCode}
                  </span>
                </div>
              ) : null}
            </div>

            {matchedProduct ? (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#D4A64A]/40 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectProductIn3D(matchedProduct);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#6D1B23] px-3.5 py-2 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Inspect {matchedProduct.name} in 3D</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
