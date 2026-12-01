import type {
  AsthaSutraEntry,
  FestivalEvent,
  PanchangDay,
} from '../types/store';

export const HINDU_FESTIVALS: FestivalEvent[] = [
  {
    id: 'maha-shivratri-2026',
    name: 'Maha Shivratri',
    hindiName: 'महाशिवरात्रि',
    dateIso: '2026-02-15',
    tithiLabel: 'Phalguna Krishna Chaturdashi',
    deity: 'Lord Shiva & Maa Parvati',
    significance:
      'Sacred night of cosmic stillness, Rudrabhishek with milk & Gangajal, and Bilva Patra offering.',
    ritualTip:
      'Perform Nishita Kaal Shiv Abhishek using a brass Jaladhari set, Bhimseni kapoor, and Rudraksha mala jaap.',
    recommendedProductIds: [
      'shiva-parivar-nandi-brass-set',
      'bhimseni-camphor-panchamrit-set',
      'gangajal-kumbh-roli-akshat-box',
    ],
  },
  {
    id: 'chaitra-navratri-2026',
    name: 'Chaitra Navratri & Vikram Samvat New Year',
    hindiName: 'चैत्र नवरात्रि व नववर्ष',
    dateIso: '2026-03-19',
    tithiLabel: 'Chaitra Shukla Pratipada (VS 2083)',
    deity: 'Maa Durga (Navdurga)',
    significance:
      'Marks Hindu Nav Samvatsar 2083 with nine nights of Kalash Sthapana and Akhand Jyoti devotion.',
    ritualTip:
      'Place a pure copper Kalash over Akshat on a Sheesham bajot chowki and light a continuous Akhand A2 cow ghee diya.',
    recommendedProductIds: [
      'akhand-jyoti-brass-diya',
      'jaipuri-bandhani-pooja-chunri',
      'jodhpur-sheesham-mandir-chowki',
    ],
  },
  {
    id: 'ram-navami-2026',
    name: 'Shri Ram Navami',
    hindiName: 'श्री राम नवमी',
    dateIso: '2026-03-27',
    tithiLabel: 'Chaitra Shukla Navami',
    deity: 'Maryada Purushottam Shri Ram',
    significance:
      'Celebrates the divine birth of Prabhu Shri Ram at Abhijit Muhurat with Bhajan and Panchamrit.',
    ritualTip:
      'Adorn the Makrana Ram Darbar at noon, sound the Panchdhatu Garud bell, and distribute Panjiri prasad.',
    recommendedProductIds: [
      'makrana-marble-ram-darbar',
      'panchdhatu-garud-ghanti-bell',
      'a2-bilona-cow-ghee-jar',
    ],
  },
  {
    id: 'akshaya-tritiya-2026',
    name: 'Akshaya Tritiya',
    hindiName: 'अक्षय तृतीया',
    dateIso: '2026-04-19',
    tithiLabel: 'Vaishakha Shukla Tritiya',
    deity: 'Lord Vishnu & Maa Laxmi',
    significance:
      'Abujh Muhurat (self-auspicious day) symbolizing imperishable prosperity, gold/brass purchases, and charity.',
    ritualTip:
      'Bring home solid Jaipur brassware or sacred idols and perform Vishnu Sahasranama aarti.',
    recommendedProductIds: [
      'brass-puja-thali-7pc',
      'makrana-marble-ganesh-laxmi-murti',
      'brass-shankh-garud-stand',
    ],
  },
  {
    id: 'guru-purnima-2026',
    name: 'Guru Purnima (Vyasa Purnima)',
    hindiName: 'गुरु पूर्णिमा',
    dateIso: '2026-07-29',
    tithiLabel: 'Ashadha Shukla Purnima',
    deity: 'Maharshi Veda Vyasa & Gurus',
    significance:
      'Full moon day honoring spiritual preceptors, teachers, and sacred Vedic lineage.',
    ritualTip:
      'Offer sandalwood tilak, lotus flowers, and pure bilona ghee lamps during morning Guru Vandana.',
    recommendedProductIds: [
      'pushkar-chandan-ashtagandha-tilak',
      'gir-cow-ghee-diya-battis-pack',
      'akhand-jyoti-brass-diya',
    ],
  },
  {
    id: 'raksha-bandhan-2026',
    name: 'Raksha Bandhan',
    hindiName: 'रक्षा बंधन',
    dateIso: '2026-08-28',
    tithiLabel: 'Shravana Shukla Purnima',
    deity: 'Family Bond & Protection',
    significance:
      'Celebrates sibling love with roli, akshat tilak, silver-brass rakhi thalis, and celebratory shagun.',
    ritualTip:
      'Arrange kumkum, akshat, and sweets in a carved Jaipur brass thali before tying the sacred rakhi thread.',
    recommendedProductIds: [
      'brass-puja-thali-7pc',
      'royal-rajasthani-shagun-hamper',
      'heritage-gift-box-wrap',
    ],
  },
  {
    id: 'krishna-janmashtami-2026',
    name: 'Shri Krishna Janmashtami',
    hindiName: 'श्री कृष्ण जन्माष्टमी',
    dateIso: '2026-09-04',
    tithiLabel: 'Bhadrapada Krishna Ashtami',
    deity: 'Bal Gopal Shri Krishna',
    significance:
      'Midnight celebration of Lord Krishna’s appearance with Panchamrit snan, makhan-mishri bhog, and jhula.',
    ritualTip:
      'Bathe Laddu Gopal with panchamrit inside a brass thali and dress him in crimson Bandhani vastra.',
    recommendedProductIds: [
      'brass-krishna-idol-8in',
      'jaipur-laddu-gopal-jhula-set',
      'jaipuri-bandhani-pooja-chunri',
    ],
  },
  {
    id: 'ganesh-chaturthi-2026',
    name: 'Ganesh Chaturthi',
    hindiName: 'गणेश चतुर्थी',
    dateIso: '2026-09-14',
    tithiLabel: 'Bhadrapada Shukla Chaturthi',
    deity: 'Vighnaharta Shri Ganesha',
    significance:
      'Welcomes Lord Ganesha for ten days of wisdom, modak offerings, and obstacle removal.',
    ritualTip:
      'Install Ganesh Laxmi or brass Ganesha on a Sheesham bajot and burn pure Pushkar guggul-loban dhoop.',
    recommendedProductIds: [
      'makrana-marble-ganesh-laxmi-murti',
      'hawan-dhoop-bhimseni-kapoor-kit',
      'jodhpur-sheesham-mandir-chowki',
    ],
  },
  {
    id: 'sharad-navratri-2026',
    name: 'Sharad Navratri Sthapana',
    hindiName: 'शारदीय नवरात्रि',
    dateIso: '2026-10-11',
    tithiLabel: 'Ashwin Shukla Pratipada',
    deity: 'Maa Durga & Ashtabhuja',
    significance:
      'Nine auspicious nights celebrating Shakti, victory of dharma, and Devi Saptashati paath.',
    ritualTip:
      'Light Akhand Jyoti in a wind-guarded glass-brass lamp and perform evening Pancharti with dhoop.',
    recommendedProductIds: [
      'navratri-diwali-kalash-pooja-hamper',
      'akhand-jyoti-brass-diya',
      'jaipuri-bandhani-pooja-chunri',
    ],
  },
  {
    id: 'dhanteras-2026',
    name: 'Dhanteras (Dhanvantari Trayodashi)',
    hindiName: 'धनतेरस',
    dateIso: '2026-11-06',
    tithiLabel: 'Kartik Krishna Trayodashi',
    deity: 'Lord Dhanvantari, Kuber & Maa Laxmi',
    significance:
      'Auspicious day to invite health and abundance by acquiring new brass, copper, or kansa utensils.',
    ritualTip:
      'Welcome dusk with Yama Deepam at the entrance and inaugurate your brass urli & Shankh.',
    recommendedProductIds: [
      'jodhpur-urli-mayur-diya',
      'brass-shankh-garud-stand',
      'carved-jali-lantern',
    ],
  },
  {
    id: 'diwali-2026',
    name: 'Deepavali (Mahalaxmi Puja)',
    hindiName: 'दीपावली · महालक्ष्मी पूजन',
    dateIso: '2026-11-08',
    tithiLabel: 'Kartik Amavasya',
    deity: 'Maa Mahalaxmi & Shri Ganesha',
    significance:
      'Festival of Lights marking the triumph of light over ignorance with Pradoosh Kaal Laxmi-Ganesh Pujan.',
    ritualTip:
      'Illuminate every threshold with pure bilona ghee diyas, etched jali lanterns, and brass Pancharti.',
    recommendedProductIds: [
      'navratri-diwali-kalash-pooja-hamper',
      'makrana-marble-ganesh-laxmi-murti',
      'carved-jali-lantern',
      'gir-cow-ghee-diya-battis-pack',
    ],
  },
  {
    id: 'dev-deepawali-2026',
    name: 'Kartik Purnima & Dev Deepawali',
    hindiName: 'कार्तिक पूर्णिमा · देव दीपावली',
    dateIso: '2026-11-24',
    tithiLabel: 'Kartik Shukla Purnima',
    deity: 'All Devas & Ganga Maiya',
    significance:
      'Celebrated fifteen days after Diwali as the Festival of Lights of the Gods.',
    ritualTip:
      'Float marigold blossoms with lit diyas inside a Jodhpur hammered brass Urli.',
    recommendedProductIds: [
      'jodhpur-urli-mayur-diya',
      'gangajal-kumbh-roli-akshat-box',
      'akhand-jyoti-brass-diya',
    ],
  },
  {
    id: 'makar-sankranti-2027',
    name: 'Makar Sankranti (Uttarayan)',
    hindiName: 'मकर संक्रांति',
    dateIso: '2027-01-14',
    tithiLabel: 'Pausha Shukla Saptami / Uttarayan',
    deity: 'Surya Dev',
    significance:
      'Marks Sun’s northward journey (Uttarayan); auspicious for Surya Arghya, til-gud, and daan.',
    ritualTip:
      'Offer water mixed with Kumkum from a pure hammered copper Lota at sunrise.',
    recommendedProductIds: [
      'gangajal-kumbh-roli-akshat-box',
      'a2-bilona-cow-ghee-jar',
      'royal-rajasthani-shagun-hamper',
    ],
  },
];

const HINDU_MONTHS = [
  'Chaitra',
  'Vaishakha',
  'Jyeshtha',
  'Ashadha',
  'Shravana',
  'Bhadrapada',
  'Ashwin',
  'Kartik',
  'Margashirsha',
  'Pausha',
  'Magha',
  'Phalguna',
];

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
];

const NAKSHATRAS = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
];

const YOGAS = [
  'Siddha',
  'Amrit',
  'Shubha',
  'Shukla',
  'Brahma',
  'Indra',
  'Saubhagya',
  'Shobhana',
  'Vriddhi',
  'Dhruva',
  'Harshana',
  'Siddhi',
];

const KARANAS = [
  'Bava',
  'Balava',
  'Kaulava',
  'Taitila',
  'Garaja',
  'Vanija',
  'Vishti',
  'Kinstughna',
  'Shakuni',
];

const VARA_SCHEDULE: Array<{
  vara: string;
  deity: string;
  rahuKaal: string;
  note: string;
  productIds: string[];
}> = [
  {
    vara: 'Ravivara (Sunday)',
    deity: 'Surya Dev',
    rahuKaal: '04:30 PM – 06:00 PM',
    note: 'Auspicious for morning copper-lota Surya Arghya and Gayatri Mantra jaap.',
    productIds: ['gangajal-kumbh-roli-akshat-box', 'a2-bilona-cow-ghee-jar'],
  },
  {
    vara: 'Somavara (Monday)',
    deity: 'Lord Shiva & Chandra',
    rahuKaal: '07:30 AM – 09:00 AM',
    note: 'Ideal for peaceful Rudrabhishek, white chandan tilak, and meditation.',
    productIds: ['shiva-parivar-nandi-brass-set', 'pushkar-chandan-ashtagandha-tilak'],
  },
  {
    vara: 'Mangalvara (Tuesday)',
    deity: 'Sankatmochan Hanuman Ji',
    rahuKaal: '03:00 PM – 04:30 PM',
    note: 'Recite Hanuman Chalisa with pure Bilona ghee diya battis for strength.',
    productIds: ['panchmukhi-hanuman-brass-idol', 'gir-cow-ghee-diya-battis-pack'],
  },
  {
    vara: 'Budhavara (Wednesday)',
    deity: 'Shri Ganesha & Budha',
    rahuKaal: '12:00 PM – 01:30 PM',
    note: 'Begin new initiatives with Ganesh Vandana and Pushkar guggul dhoop.',
    productIds: ['makrana-marble-ganesh-laxmi-murti', 'hawan-dhoop-bhimseni-kapoor-kit'],
  },
  {
    vara: 'Guruvara (Thursday)',
    deity: 'Brihaspati & Shri Vishnu / Laddu Gopal',
    rahuKaal: '01:30 PM – 03:00 PM',
    note: 'Offer saffron-chandan tilak, yellow blooms, and A2 cow ghee lamp.',
    productIds: ['brass-krishna-idol-8in', 'pushkar-chandan-ashtagandha-tilak'],
  },
  {
    vara: 'Shukravara (Friday)',
    deity: 'Maa Mahalaxmi & Santoshimata',
    rahuKaal: '10:30 AM – 12:00 PM',
    note: 'Sandhya Laxmi aarti with engraved brass shankh, lotus urli & Bhimseni kapoor.',
    productIds: ['brass-shankh-garud-stand', 'bhimseni-camphor-panchamrit-set'],
  },
  {
    vara: 'Shanivara (Saturday)',
    deity: 'Shani Dev & Shri Hanuman',
    rahuKaal: '09:00 AM – 10:30 AM',
    note: 'Light sesame or cow ghee evening lamps and offer silent charity.',
    productIds: ['akhand-jyoti-brass-diya', 'carved-jali-lantern'],
  },
];

// Reference New Moon: 2026-01-18T19:52Z (Magha Amavasya)
const REF_NEW_MOON_MS = Date.UTC(2026, 0, 18, 19, 52, 0);
const SYNODIC_MONTH_DAYS = 29.530588853;
const SIDEREAL_MONTH_DAYS = 27.321661;

export function calculatePanchangForDate(dateIsoRaw?: string): PanchangDay {
  const safeIso =
    dateIsoRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateIsoRaw)
      ? dateIsoRaw
      : new Date().toISOString().slice(0, 10);

  const [y, m, d] = safeIso.split('-').map((n) => Number.parseInt(n, 10));
  const noonUtcMs = Date.UTC(y, m - 1, d, 6, 30, 0); // ~12:00 PM IST
  const dt = new Date(noonUtcMs);

  const daysSinceNewMoon = (noonUtcMs - REF_NEW_MOON_MS) / (1000 * 60 * 60 * 24);
  const synodicAge =
    ((daysSinceNewMoon % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;

  const rawLunarDay = Math.floor((synodicAge / SYNODIC_MONTH_DAYS) * 30) + 1; // 1..30
  const paksha: 'Shukla Paksha' | 'Krishna Paksha' =
    rawLunarDay <= 15 ? 'Shukla Paksha' : 'Krishna Paksha';
  const tithiNumber = rawLunarDay <= 15 ? rawLunarDay : rawLunarDay - 15;
  const tithiName =
    tithiNumber === 15
      ? paksha === 'Shukla Paksha'
        ? 'Purnima'
        : 'Amavasya'
      : TITHI_NAMES[tithiNumber - 1] ?? 'Pratipada';

  const lunarMonthsElapsed = Math.floor(daysSinceNewMoon / SYNODIC_MONTH_DAYS);
  // 2026-01-19 is Magha Shukla Pratipada (index 10 in Chaitra=0..Phalguna=11)
  const monthIdx = (((10 + lunarMonthsElapsed) % 12) + 12) % 12;
  const hinduMonth = HINDU_MONTHS[monthIdx];

  const nakshatraIdx =
    Math.floor(
      ((((daysSinceNewMoon + 20.5) % SIDEREAL_MONTH_DAYS) + SIDEREAL_MONTH_DAYS) %
        SIDEREAL_MONTH_DAYS) /
        (SIDEREAL_MONTH_DAYS / 27)
    ) % 27;

  const yogaIdx = Math.abs(Math.floor(daysSinceNewMoon * 1.07 + tithiNumber)) % YOGAS.length;
  const karanaIdx = Math.abs(rawLunarDay * 2 + (dt.getUTCDay() % 2)) % KARANAS.length;

  // Chaitra starts near mid-March (Vikram Samvat = Gregorian + 57 after Chaitra Pratipada, +56 before)
  const isBeforeChaitra = m < 3 || (m === 3 && d < 19);
  const vikramSamvatYear = y + (isBeforeChaitra ? 56 : 57);

  const dow = dt.getUTCDay();
  const varaMeta = VARA_SCHEDULE[dow] ?? VARA_SCHEDULE[0];

  const matchingFestivals = HINDU_FESTIVALS.filter((f) => f.dateIso === safeIso);

  // Subtle seasonal sunrise/sunset for Jaipur (26.9124 N)
  const dayOfYear = Math.floor((noonUtcMs - Date.UTC(y, 0, 1)) / 86400000);
  const seasonShift = Math.round(Math.sin(((dayOfYear - 80) / 365) * Math.PI * 2) * 32);
  const sunriseMin = 6 * 60 + 28 - seasonShift;
  const sunsetMin = 18 * 60 + 18 + seasonShift;
  const fmtClock = (totalMins: number) => {
    const h24 = Math.floor(totalMins / 60);
    const min = Math.abs(totalMins % 60);
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${suffix}`;
  };

  const recommendedIds =
    matchingFestivals.length > 0
      ? matchingFestivals.flatMap((f) => f.recommendedProductIds).slice(0, 3)
      : tithiNumber === 11
        ? ['brass-puja-thali-7pc', 'a2-bilona-cow-ghee-jar', 'brass-krishna-idol-8in']
        : tithiNumber === 15
          ? ['akhand-jyoti-brass-diya', 'bhimseni-camphor-panchamrit-set', 'hawan-dhoop-bhimseni-kapoor-kit']
          : varaMeta.productIds;

  const auspiciousNote =
    matchingFestivals.length > 0
      ? `${matchingFestivals[0].name}: ${matchingFestivals[0].ritualTip}`
      : tithiNumber === 11
        ? 'Ekadashi Tithi — sacred day for Vishnu worship, tulsi jal, and satvik A2 cow ghee lamps.'
        : tithiNumber === 15 && paksha === 'Shukla Paksha'
          ? 'Purnima Tithi — auspicious for Satyanarayan Katha, Moon arghya, and monthly mandir restocking.'
          : varaMeta.note;

  return {
    dateIso: safeIso,
    gregorianLabel: dt.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    vikramSamvatYear,
    hinduMonth,
    paksha,
    tithiNumber,
    tithiName,
    nakshatra: NAKSHATRAS[nakshatraIdx] ?? 'Rohini',
    yoga: YOGAS[yogaIdx] ?? 'Siddha',
    karana: KARANAS[karanaIdx] ?? 'Bava',
    vara: varaMeta.vara,
    varaDeity: varaMeta.deity,
    sunrise: fmtClock(sunriseMin),
    sunset: fmtClock(sunsetMin),
    brahmaMuhurat: `${fmtClock(sunriseMin - 96)} – ${fmtClock(sunriseMin - 48)}`,
    abhijitMuhurat: '11:54 AM – 12:42 PM',
    rahuKaal: varaMeta.rahuKaal,
    auspiciousNote,
    recommendedProductIds: recommendedIds,
    matchingFestivals,
  };
}

export const ASTHA_SUTRA_ENTRIES: AsthaSutraEntry[] = [
  {
    id: 'ganesh-vandana',
    title: 'Shri Ganesh Prathama Vandana',
    hindiTitle: 'श्री गणेश वंदना',
    category: 'Mantra',
    deity: 'Lord Ganesha',
    bestTime: 'Before starting any puja, business, or auspicious ritual',
    sanskritLines: [
      'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ।',
      'निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥',
    ],
    transliterationLines: [
      'Vakratunda Mahakaya Suryakoti Samaprabha |',
      'Nirvighnam Kuru Me Deva Sarva-Karyeshu Sarvada ||',
    ],
    meaning:
      'O Lord Ganesha of the curved trunk and resplendent form radiating the brilliance of a crore suns, please remove all obstacles from every noble undertaking always.',
    benefits: 'Invokes clarity, wisdom, and obstacle-free beginnings.',
    essentialProductIds: ['makrana-marble-ganesh-laxmi-murti', 'brass-puja-thali-7pc'],
  },
  {
    id: 'gayatri-mantra',
    title: 'Maha Gayatri Mantra',
    hindiTitle: 'महा गायत्री मंत्र',
    category: 'Mantra',
    deity: 'Savitr (Surya) & Maa Gayatri',
    bestTime: 'Brahma Muhurat, Sunrise (Pratah Sandhya), or Noon',
    sanskritLines: [
      'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं।',
      'भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
    ],
    transliterationLines: [
      'Om Bhur Bhuvah Svah Tat-Savitur Varenyam |',
      'Bhargo Devasya Dhimahi Dhiyo Yo Nah Prachodayat ||',
    ],
    meaning:
      'We meditate upon the supreme effulgence of the radiant Creator across all planes of existence; may that divine light awaken and illuminate our intellect.',
    benefits: 'Enhances mental calm, spiritual discrimination, and inner radiance.',
    essentialProductIds: ['gangajal-kumbh-roli-akshat-box', 'a2-bilona-cow-ghee-jar'],
  },
  {
    id: 'maha-mrityunjaya',
    title: 'Maha Mrityunjaya Mantra',
    hindiTitle: 'महामृत्युंजय मंत्र',
    category: 'Mantra',
    deity: 'Lord Shiva (Tryambaka)',
    bestTime: 'Mondays, Pradosh Kaal, or health & protection prayers',
    sanskritLines: [
      'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्।',
      'उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात्॥',
    ],
    transliterationLines: [
      'Om Tryambakam Yajamahe Sugandhim Pushti-Vardhanam |',
      'Urvarukamiva Bandhanan Mrityor Mukshiya Ma-Amritat ||',
    ],
    meaning:
      'We worship the Three-Eyed One who is fragrant and nourishes all beings; may He liberate us from fear and bondage into immortality, just as a ripe fruit gently parts from its stem.',
    benefits: 'Promotes healing, fearlessness, and household peace during Rudrabhishek.',
    essentialProductIds: ['shiva-parivar-nandi-brass-set', 'bhimseni-camphor-panchamrit-set'],
  },
  {
    id: 'hanuman-chalisa-doha',
    title: 'Shri Hanuman Chalisa (Mangala Doha & Core Chaupai)',
    hindiTitle: 'श्री हनुमान चालीसा (दोहा एवं चौपाई)',
    category: 'Chalisa',
    deity: 'Shri Bajrangbali Hanuman',
    bestTime: 'Tuesdays & Saturdays, Morning or Evening Aarti',
    sanskritLines: [
      'श्रीगुरु चरन सरोज रज, निज मनु मुकुरु सुधारि।',
      'बरनऊँ रघुबर बिमल जसु, जो दायकु फल चारि॥',
      'बुद्धिहीन तनु जानिके, सुमिरौं पवन-कुमार।',
      'बल बुधि बिद्या देहु मोहिं, हरहु कलेस बिकार॥',
      'जय हनुमान ज्ञान गुन सागर। जय कपीस तिहुँ लोक उजागर॥',
      'राम दूत अतुलित बल धामा। अंजनि-पुत्र पवनसुत नामा॥',
    ],
    transliterationLines: [
      'Shri Guru Charana Saroja Raja, Nija Manu Mukura Sudhari |',
      'Baranau Raghubara Bimala Jasu, Jo Dayaku Phala Chari ||',
      'Buddhihina Tanu Janike, Sumirau Pavana-Kumara |',
      'Bala Budhi Bidya Dehu Mohi, Harahu Kalesa Bikara ||',
      'Jaya Hanumana Gyana Guna Sagara | Jaya Kapisa Tihun Loka Ujagara ||',
      'Rama Duta Atulita Bala Dhama | Anjani-Putra Pavanasuta Nama ||',
    ],
    meaning:
      'Cleansing the mirror of my mind with the dust of the Guru’s lotus feet, I sing the spotless glory of Shri Ram, giver of dharma, artha, kama, and moksha. Grant me strength, wisdom, and freedom from distress.',
    benefits: 'Instills courage, steadiness, and protection from negativity.',
    essentialProductIds: ['panchmukhi-hanuman-brass-idol', 'gir-cow-ghee-diya-battis-pack'],
  },
  {
    id: 'om-jai-jagdish-aarti',
    title: 'Sarva-Deva Sandhya Aarti (Om Jai Jagdish Hare)',
    hindiTitle: 'आरती · ॐ जय जगदीश हरे',
    category: 'Aarti',
    deity: 'Shri Hari Vishnu & All Devas',
    bestTime: 'Daily Morning & Evening Pancharti',
    sanskritLines: [
      'ॐ जय जगदीश हरे, स्वामी जय जगदीश हरे।',
      'भक्त जनों के संकट, क्षण में दूर करे॥',
      'धूप दीप नैवेद्य, और शुद्ध घृत बाती।',
      'तन मन धन सब है तेरा, स्वामी सब कुछ है तेरा।',
      'तेरा तुझको अर्पण, क्या लागे मेरा॥',
    ],
    transliterationLines: [
      'Om Jai Jagdish Hare, Swami Jai Jagdish Hare |',
      'Bhakta Janon Ke Sankat, Kshan Mein Door Kare ||',
      'Dhoop Deep Naivedya, Aur Shuddha Ghrita Bati |',
      'Tan Man Dhan Sab Hai Tera, Swami Sab Kuch Hai Tera |',
      'Tera Tujhko Arpan, Kya Lage Mera ||',
    ],
    meaning:
      'Glory to the Lord of the Universe who swiftly dispels the sorrows of devotees. With incense, cow ghee lamp, and heartfelt gratitude, everything belongs to You and is offered back to You.',
    benefits: 'Unites the family in gratitude at dawn and dusk.',
    essentialProductIds: ['akhand-jyoti-brass-diya', 'panchdhatu-garud-ghanti-bell'],
  },
  {
    id: 'nitya-puja-vidhi',
    title: 'Nitya Griha-Mandir Puja Vidhi (5-Step Samagri Guide)',
    hindiTitle: 'नित्य गृह-मंदिर पूजा विधि',
    category: 'Vidhi',
    deity: 'Household Shrine (Ishta Devata)',
    bestTime: 'Daily Pratah (6:00–8:30 AM) or Sandhya (6:00–7:30 PM)',
    sanskritLines: [
      '१. आचमन एवं शुद्धि — ताम्र कलश से पवित्र जल छिड़कें।',
      '२. दीप प्रज्वलन — शुद्ध गाय के घी का दीप जलाएं।',
      '३. तिलक व अर्पण — अष्टगंध चंदन, अक्षत और पुष्प चढ़ाएं।',
      '४. धूप व मंत्र जाप — पुष्कर गुग्गल धूप और इष्ट मंत्र बोलें।',
      '५. कर्पूर आरती — भीमसेनी कपूर और घंटी की ध्वनि से समापन करें।',
    ],
    transliterationLines: [
      '1. Achaman & Shuddhi — Sprinkle sacred Gangajal from a copper Lota.',
      '2. Deep Prajwalan — Light an A2 Bilona cow ghee diya for sattvik warmth.',
      '3. Tilak & Arpan — Offer Ashtagandha chandan, unbroken akshat & flowers.',
      '4. Dhoop & Jaap — Burn pine/herb guggul dhoop & chant 11–108 mantras.',
      '5. Karpoor Aarti — Conclude with Bhimseni camphor flame & temple bell.',
    ],
    meaning:
      'A serene 10-minute Panchopachar household worship sequence that balances elemental purity (water, fire, earth-sandalwood, air-incense, and ether-sound).',
    benefits: 'Brings daily rhythm, fragrance, and stillness into any Indian home.',
    essentialProductIds: [
      'brass-puja-thali-7pc',
      'pushkar-chandan-ashtagandha-tilak',
      'hawan-dhoop-bhimseni-kapoor-kit',
    ],
  },
];
