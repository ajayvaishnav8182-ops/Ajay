import type { AuthenticityCertificate, Product } from '../types/store.ts';
import { CATALOG_PRODUCTS } from './catalog.ts';

interface SignaturePreset {
  serialCode: string;
  productId: string;
  masterCraftsman: string;
  craftTechnique: string;
  craftedDate: string;
}

export const FEATURED_AUTHENTICITY_SERIALS: SignaturePreset[] = [
  {
    serialCode: 'AJ-AUTH-JAIPUR-001',
    productId: 'brass-puja-thali-7pc',
    masterCraftsman: 'Ustad Rameshwar Thathera',
    craftTechnique: 'Hand-spun sand-cast bell brass with Johari floral chatai engraving',
    craftedDate: 'October 2026',
  },
  {
    serialCode: 'AJ-AUTH-NATH-002',
    productId: 'brass-krishna-idol-8in',
    masterCraftsman: 'Acharya Govind Silawat',
    craftTechnique: 'Lost-wax (Madhuchishta Vidhi) solid brass casting & antique temple patina',
    craftedDate: 'September 2026',
  },
  {
    serialCode: 'AJ-AUTH-BIK-003',
    productId: 'a2-bilona-cow-ghee-jar',
    masterCraftsman: 'Raghuvir Goshala Collective',
    craftTechnique: 'Vedic curd-churned Earthen Bilona batch tested for A2 purity & aroma',
    craftedDate: 'November 2026',
  },
  {
    serialCode: 'AJ-AUTH-MEENA-004',
    productId: 'rajasthani-meenakari-box',
    masterCraftsman: 'Mahendra Meenakar',
    craftTechnique: 'Teakwood core wrapped in embossed white metal & mineral enamel paint',
    craftedDate: 'October 2026',
  },
  {
    serialCode: 'AJ-AUTH-JODH-005',
    productId: 'carved-jali-lantern',
    masterCraftsman: 'Lalit Singh Jangid',
    craftTechnique: 'Hand-pierced octagonal iron-brass latticework with antique burnish',
    craftedDate: 'October 2026',
  },
];

function computeSimpleHallmarkDigest(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `AJ-HALLMARK-${hex}`;
}

export function buildSerialForProduct(productId: string, index = 1): string {
  const preset = FEATURED_AUTHENTICITY_SERIALS.find((p) => p.productId === productId);
  if (preset) return preset.serialCode;
  const slug = productId
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8);
  return `AJ-SKU-${slug}-${String(index).padStart(3, '0')}`;
}

function getTechniqueForProduct(product: Product): string {
  if (product.category === 'Idols & Statues') {
    return product.origin === 'Makrana'
      ? 'Single-block Makrana marble sculpting with natural mineral & 24k-finish leaf'
      : 'Traditional Jaipur lost-wax (Madhuchishta Vidhi) solid metal casting & hand-chisel detailing';
  }
  if (product.category === 'Rajasthani Handicrafts') {
    return 'Heritage Rajasthani kiln/enamel craft inspected by Guild Quality Masters';
  }
  if (product.category === 'Decor & Living') {
    return 'Hand-pierced jali & carved Sheesham joinery finished with protective lacquer';
  }
  if (product.category === 'Textiles & More') {
    return 'Sanganer hand-block & hand-knotted Bandhani textile with authentic zari border';
  }
  return 'Purified Vedic puja craft & natural ritual formulation inspected in Johari Bazaar, Jaipur';
}

export function extractSerialCodeFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (trimmed.includes('verify=')) {
    try {
      const url = new URL(trimmed);
      const param = url.searchParams.get('verify');
      if (param) return param.trim().toUpperCase();
    } catch {
      const match = trimmed.match(/verify=([A-Za-z0-9_-]+)/i);
      if (match?.[1]) return match[1].toUpperCase();
    }
  }
  return trimmed.toUpperCase();
}

export function resolveAuthenticityRecord(
  rawCode: string,
  catalog: Product[] = CATALOG_PRODUCTS
): AuthenticityCertificate | null {
  const code = extractSerialCodeFromInput(rawCode);
  if (!code || code.length < 4) return null;

  const preset = FEATURED_AUTHENTICITY_SERIALS.find(
    (entry) => entry.serialCode.toUpperCase() === code
  );
  if (preset) {
    const prod = catalog.find((p) => p.id === preset.productId);
    if (prod) {
      return {
        verified: true,
        serialCode: preset.serialCode,
        batchCode: `LOT-${prod.origin.slice(0, 3).toUpperCase()}-2026`,
        productId: prod.id,
        productName: prod.name,
        category: prod.category,
        origin: prod.origin,
        artisanGuild: prod.artisanGuild,
        masterCraftsman: preset.masterCraftsman,
        craftTechnique: preset.craftTechnique,
        materialAssay: prod.materials,
        craftedDate: preset.craftedDate,
        hallmarkDigest: computeSimpleHallmarkDigest(`${preset.serialCode}:${prod.id}`),
        qrPayload: `https://akshatjyoti.in/?verify=${preset.serialCode}`,
      };
    }
  }

  // Match AJ-SKU-<SLUG>-<NUM> or direct product ID
  const skuMatch = code.match(/^AJ-SKU-([A-Z0-9]{4,12})(?:-\d{2,4})?$/);
  const directProd = skuMatch
    ? catalog.find((p) =>
        p.id
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .startsWith(skuMatch[1])
      )
    : catalog.find((p) => p.id.toUpperCase() === code);

  if (!directProd) return null;

  const canonicalSerial = skuMatch ? code : buildSerialForProduct(directProd.id);
  return {
    verified: true,
    serialCode: canonicalSerial,
    batchCode: `LOT-${directProd.origin.slice(0, 3).toUpperCase()}-2026`,
    productId: directProd.id,
    productName: directProd.name,
    category: directProd.category,
    origin: directProd.origin,
    artisanGuild: directProd.artisanGuild,
    masterCraftsman: `${directProd.artisanGuild} Master Artisan`,
    craftTechnique: getTechniqueForProduct(directProd),
    materialAssay: directProd.materials,
    craftedDate: 'November 2026',
    hallmarkDigest: computeSimpleHallmarkDigest(`${canonicalSerial}:${directProd.id}`),
    qrPayload: `https://akshatjyoti.in/?verify=${canonicalSerial}`,
  };
}
