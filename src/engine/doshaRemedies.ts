import { PLANET_META } from './constants.ts';
import type { DoshaRemedy, MangalDoshaSchool, VedicPlanetId } from './types.ts';

/**
 * Authentic, permanent Shastric Vedic remedy protocols (Puja, Mantra & Japa, Daan, Lifestyle Niyama)
 * grounded in Brihat Parashara Hora Shastra, Shanti Kamalakara, Garuda Purana, Narada Purana,
 * and Muhurta Chintamani — fully authored in English and Hindi/Devanagari.
 */

export function getMangalDoshaRemedy(
  marsHouse: number,
  marsSignEn: string,
  marsSignHi: string,
  school: MangalDoshaSchool,
): DoshaRemedy {
  const highImpact = marsHouse === 7 || marsHouse === 8;
  return {
    titleEn: `Permanent Kuja / Mangal Shanti Protocol (Mars in House ${marsHouse}, ${marsSignEn})`,
    titleHi: `स्थायी मंगल (कुज) दोष शांति विधान (मंगल भाव ${marsHouse}, ${marsSignHi})`,
    permanentPujaEn: highImpact
      ? `Perform a one-time Vedic Mangal Shanti Anushthan (Bhat Puja at Mangalnath Ujjain or certified Vedic Mangala Graha Shanti with Dashamsha Havan) on a Shukla Paksha Tuesday. Recite Mangal Chandika Stotra or Rinmochak Mangal Stotra during Sankalpa.`
      : `Perform Vedic Mangala Graha Shanti Puja with Red Sandalwood Abhishek and Dashamsha Havan on a Shukla Paksha Tuesday (${school === 'south' ? 'South' : 'North'} Indian Lagna placement). Offer sindoor and jasmine oil to Lord Hanuman on 11 consecutive Tuesdays.`,
    permanentPujaHi: highImpact
      ? `शुक्ल पक्ष के मंगलवार को शास्त्रीय मंगल दोष शांति अनुष्ठान (उज्जैन के मंगलनाथ मंदिर में भात पूजा अथवा वैदिक पुरोहित द्वारा दशांश हवन सहित भौम ग्रह शांति) संपन्न कराएँ। संकल्प के समय मंगल चंडिका स्तोत्र या ऋणमोचक मंगल स्तोत्र का पाठ करें।`
      : `शुक्ल पक्ष के मंगलवार को रक्त चंदन अभिषेक व दशांश हवन सहित वैदिक मंगल ग्रह शांति पूजा कराएँ। लगातार 11 मंगलवार श्री हनुमान जी को सिंदूर एवं चमेली का तेल अर्पित करें।`,
    vedicMantraDevanagari: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः ॥',
    vedicMantraTranslit: 'Om Kraam Kreem Kraum Sah Bhaumaaya Namah',
    japaCountEn: '10,000 Japa (completed across 21 or 40 days, followed by 1,000-offering Dashamsha Havan); daily 108 recitations on Tuesdays + Hanuman Chalisa.',
    japaCountHi: '10,000 जप (21 या 40 दिनों में पूर्ण कर 1,000 आहुतियों का दशांश हवन); प्रत्येक मंगलवार 108 जप एवं हनुमान चालीसा पाठ।',
    daanCharityEn: 'On Tuesdays, donate red masoor dal, jaggery (gud), copper utensil, or red cloth to a needy person or Vedic temple priest without publicity.',
    daanCharityHi: 'मंगलवार को लाल मसूर दाल, गुड़, तांबे का पात्र अथवा लाल वस्त्र किसी जरूरतमंद या योग्य ब्राह्मण को श्रद्धापूर्वक दान करें।',
    lifestyleNiyamaEn: 'Practice deliberate patience and non-harsh speech with spouse/family, avoid impulsive arguments on Tuesdays, and channel Martian drive into disciplined physical exercise or selfless protection of the vulnerable.',
    lifestyleNiyamaHi: 'जीवनसाथी व परिवार के प्रति संयमित वाणी व धैर्य रखें, क्रोध व जल्दबाजी से बचें तथा मंगल की ऊर्जा को नियमित व्यायाम और असहायों की सहायता में लगाएँ।',
    scriptureRefEn: 'Brihat Parashara Hora Shastra (Graha Shanti Adhyaya) & Shanti Kamalakara',
    scriptureRefHi: 'बृहत् पाराशर होरा शास्त्र (ग्रह शांति अध्याय) एवं शांति कमलाकर',
    reliefFocusEn: `House ${marsHouse} (${marsSignEn}) & 7th Partnership Axis`,
    reliefFocusHi: `भाव ${marsHouse} (${marsSignHi}) एवं सप्तम दांपत्य अक्ष`,
    outcomesEn: [
      'Marital Harmony & Patience: Softens impulsive friction, harsh speech, and ego clashes in marriage and close partnerships (BPHS Graha Shanti).',
      'Balanced Vitality & Courage: Redirects excess Martian heat from restlessness or blood-pressure agitation into focused courage and decisive leadership.',
      'Smooth Alliance Progress: Helps resolve recurring delays or second-guessing around marriage proposals and joint domestic commitments.',
    ],
    outcomesHi: [
      'दांपत्य सामंजस्य एवं धैर्य: विवाह व साझेदारी में आवेग, कटु वाणी और वैचारिक टकराव को शांत करता है (बृहत् पाराशर)।',
      'संतुलित ऊर्जा व पराक्रम: मंगल की उग्रता को शांत कर सही निर्णय क्षमता, उत्साह और शारीरिक स्फूर्ति प्रदान करता है।',
      'विवाह बाधा निवारण: विवाह प्रस्तावों व पारिवारिक सहमति में आने वाली अनावश्यक अड़चनों को दूर करने में सहायक होता है।',
    ],
  };
}

export function getKaalSarpRemedy(
  typeNameEn: string,
  typeNameHi: string,
  rahuHouse: number,
  isPartial: boolean,
): DoshaRemedy {
  return {
    titleEn: isPartial
      ? `Shastric Mitigation Protocol for Anshik ${typeNameEn} (Rahu H${rahuHouse})`
      : `Permanent Vedic Shanti Protocol for ${typeNameEn} (Rahu H${rahuHouse})`,
    titleHi: isPartial
      ? `आंशिक ${typeNameHi} के लिए शास्त्रीय शांति विधान (राहु भाव ${rahuHouse})`
      : `${typeNameHi} के लिए स्थायी वैदिक शांति विधान (राहु भाव ${rahuHouse})`,
    permanentPujaEn: isPartial
      ? 'Perform Vedic Rudrabhishek of Lord Shiva with milk, black sesame, and bilva leaves on Nag Panchami or a Shukla Paksha Monday, paired with Rahu–Ketu Shanti Path.'
      : 'Perform authentic one-time Vedic Kaal Sarp Shanti Vidhi (Sarpa Sukta Path, Rahu–Ketu Graha Shanti, and Rudrabhishek) at a Jyotirlinga (Trimbakeshwar, Mahakaleshwar, or Kalahasti) or under a qualified Vedic Acharya on Nag Panchami, Amavasya, or Shravan Monday.',
    permanentPujaHi: isPartial
      ? 'नाग पंचमी या शुक्ल पक्ष के सोमवार को दूध, काले तिल और बिल्वपत्र से भगवान शिव का वैदिक रुद्राभिषेक तथा राहु–केतु शांति पाठ संपन्न कराएँ।'
      : 'नाग पंचमी, अमावस्या या श्रावण सोमवार को त्र्यंबकेश्वर, महाकालेश्वर, श्रीकालहस्ती अथवा योग्य वैदिक आचार्य के सान्निध्य में सर्प सूक्त, राहु–केतु शांति एवं रुद्राभिषेक सहित स्थायी कालसर्प शांति विधान कराएँ।',
    vedicMantraDevanagari: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् । उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात् ॥',
    vedicMantraTranslit: 'Om Tryambakam Yajaamahe Sugandhim Pushtivardhanam | Urvaarukamiva Bandhanaan Mrityor Muksheeya Maamritaat (plus Rahu Beej: Om Bhraam Bhreem Bhraum Sah Raahave Namah)',
    japaCountEn: '18,000 Rahu Beej Japa + 17,000 Ketu Beej Japa during Shanti Anushthan; daily 108 Maha Mrityunjaya or "Om Namah Shivaya" Japa.',
    japaCountHi: 'शांति अनुष्ठान में 18,000 राहु बीज जप व 17,000 केतु बीज जप; दैनिक 108 बार महामृत्युंजय मंत्र या "ॐ नमः शिवाय" का जप।',
    daanCharityEn: 'On Saturdays or Nag Panchami, donate black sesame (til), whole urad dal, warm blankets, or silver/copper Nag-Nagin pair at a Shiva temple; feed birds and stray animals.',
    daanCharityHi: 'शनिवार या नाग पंचमी को काले तिल, साबुत उड़द, कंबल अथवा शिव मंदिर में चांदी/तांबे का नाग-नागिन जोड़ा अर्पित करें; पक्षियों व मूक प्राणियों को भोजन दें।',
    lifestyleNiyamaEn: 'Maintain strict integrity in speech and promises, avoid harming snakes or reptiles, keep sleeping and workspaces clutter-free, and cultivate calm meditation to dissolve obsessive anxiety.',
    lifestyleNiyamaHi: 'सत्यनिष्ठा व वचनबद्धता का पालन करें, सर्प व मूक जीवों को कष्ट न पहुँचाएँ, आवास स्वच्छ रखें तथा अनावश्यक मानसिक भ्रम दूर करने हेतु नियमित ध्यान करें।',
    scriptureRefEn: 'Skanda Purana (Naga Shanti), Rudrashtadhyayi & Classical Graha Shanti Vidhi',
    scriptureRefHi: 'स्कंद पुराण (नाग शांति), रुद्राष्टाध्यायी एवं शास्त्रीय ग्रह शांति विधि',
    reliefFocusEn: `Rahu–Ketu Nodal Axis (Anchored at House ${rahuHouse})`,
    reliefFocusHi: `राहु–केतु अक्ष (भाव ${rahuHouse} केंद्रित)`,
    outcomesEn: [
      'Mental Clarity & Reduced Anxiety: Pacifies sudden phobias, restless sleep/recurring dreams, and mental over-amplification attributed to Rahu–Ketu hemming (Skanda Purana).',
      'Breakthrough After Delays: Removes invisible eleventh-hour reversals in career advancement, visa/travel plans, or long-pending projects.',
      'Constructive Karmic Momentum: Harmonizes ambition with intuition so nodal concentration fuels disciplined long-term mastery.',
    ],
    outcomesHi: [
      'मानसिक स्पष्टता व भय मुक्ति: राहु–केतु अक्ष जनित अकारण चिंता, निद्रा बाधा और अनिर्णय की स्थिति को शांत करता है (स्कंद पुराण)।',
      'अंतिम चरण की बाधाओं से मुक्ति: कार्यक्षेत्र, यात्रा या महत्वपूर्ण योजनाओं में अंतिम क्षण पर आने वाले अवरोधों को कम करता है।',
      'सकारात्मक कर्मबल: महत्वाकांक्षा और विवेक के संतुलन से दीर्घकालिक स्थायी उन्नति का मार्ग प्रशस्त होता है।',
    ],
  };
}

export function getKemadrumaRemedy(): DoshaRemedy {
  return {
    titleEn: 'Permanent Chandra Bala & Kemadruma Shanti Protocol',
    titleHi: 'स्थायी चंद्र बल एवं केमद्रुम दोष शांति विधान',
    permanentPujaEn: 'Perform Chandra Graha Shanti and Purnima Rudrabhishek with raw cow milk and Ganga water on a Shukla Paksha Monday (especially Sharad or Guru Purnima). Worship Goddess Sri Maha Lakshmi alongside Lord Shiva (Somnath tradition).',
    permanentPujaHi: 'शुक्ल पक्ष के सोमवार अथवा पूर्णिमा को कच्चे गाय के दूध व गंगाजल से शिव रुद्राभिषेक तथा चंद्र ग्रह शांति कराएँ। भगवान शिव के साथ माता श्री महालक्ष्मी की उपासना करें।',
    vedicMantraDevanagari: 'ॐ श्रां श्रीं श्रौं सः चन्द्रमसे नमः ॥',
    vedicMantraTranslit: 'Om Shraam Shreem Shraum Sah Chandramase Namah',
    japaCountEn: '11,000 Japa (with Dashamsha Havan in Shukla Paksha); daily 108 recitations on Mondays + Sri Suktam on Fridays/Purnima.',
    japaCountHi: 'शुक्ल पक्ष में 11,000 जप व दशांश हवन; प्रत्येक सोमवार 108 जप तथा पूर्णिमा/शुक्रवार को श्री सूक्त का पाठ।',
    daanCharityEn: 'On Mondays or Purnima, donate raw rice, milk, curd, white cloth, or silver to needy families or mothers in distress.',
    daanCharityHi: 'सोमवार अथवा पूर्णिमा को कच्चा चावल, दूध, दही, सफेद वस्त्र अथवा चांदी जरूरतमंद परिवारों को दान करें।',
    lifestyleNiyamaEn: 'Serve and honor your mother and maternal elders, drink water from a silver vessel in the morning, maintain steady sleep rhythms, and avoid wasting water.',
    lifestyleNiyamaHi: 'माता व मातृपक्ष का आदर-सेवा करें, प्रातः चांदी के पात्र से जल पिएँ, नियमित निद्रा बनाए रखें तथा जल का अपव्यय न करें।',
    scriptureRefEn: 'Brihat Parashara Hora Shastra (Ch. 36) & Phaladeepika (Kemadruma Bhanga)',
    scriptureRefHi: 'बृहत् पाराशर होरा शास्त्र (अध्याय 36) एवं फलदीपिका',
    reliefFocusEn: 'Natal Moon, Manas (Mind) & 2nd/12th Financial Buffers',
    reliefFocusHi: 'जन्म चंद्रमा, मन एवं द्वितीय/द्वादश आर्थिक संचय',
    outcomesEn: [
      'Emotional Steadiness & Resilience: Eases episodes of inner loneliness, mood swings, and unsupported overwhelm (Phaladeepika Ch. 6).',
      'Liquid Cash-Flow Stability: Strengthens lunar nourishment so income consistency and personal savings buffers stabilize gradually.',
      'Improved Maternal & Domestic Peace: Enhances comfort at home and supportive bonding with mother, family, and trusted well-wishers.',
    ],
    outcomesHi: [
      'भावनात्मक स्थिरता एवं आत्मबल: मानसिक एकाकीपन, अस्थिर विचारों और निराशा की भावना को शांत करता है (फलदीपिका)।',
      'आर्थिक प्रवाह में स्थायित्व: आय के स्रोतों व संचित धन में आने वाले उतार-चढ़ाव को संतुलित करता है।',
      'गृह सुख व मातृ कृपा: पारिवारिक वातावरण में शांति और माता तथा हितैषियों से सहयोग भाव बढ़ता है।',
    ],
  };
}

export function getSadeSatiDhaiyaRemedy(
  phaseEn: string,
  phaseHi: string,
  houseFromMoon: number,
): DoshaRemedy {
  const isPeak = houseFromMoon === 1;
  return {
    titleEn: `Authentic Shani Shanti Protocol — ${phaseEn}`,
    titleHi: `शास्त्रीय शनि शांति विधान — ${phaseHi}`,
    permanentPujaEn: isPeak
      ? 'Perform Vedic Shani Graha Shanti with Dasharatha-krita Shani Stotra and Peepal tree (Ashwattha) lighting on 11 consecutive Saturdays. Recite Sundarkand on Saturdays and Tuesdays during Peak Sade Sati.'
      : 'Offer mustard-oil lamp (til/sarso deepak) under a Peepal tree after sunset on Saturdays and perform periodic Shani Tailabhishek + Hanuman Chalisa recitation throughout this transit phase.',
    permanentPujaHi: isPeak
      ? 'साढ़ेसाती के शिखर चरण में वैदिक शनि ग्रह शांति, दशरथकृत शनि स्तोत्र का पाठ तथा लगातार 11 शनिवार पीपल वृक्ष के नीचे दीपदान करें। शनिवार व मंगलवार सुंदरकांड का पाठ करें।'
      : 'प्रत्येक शनिवार सूर्यास्त के पश्चात पीपल वृक्ष के नीचे सरसों या तिल के तेल का दीपक जलाएँ तथा शनि तैलाभिषेक और हनुमान चालीसा का नियमित पाठ करें।',
    vedicMantraDevanagari: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः ॥',
    vedicMantraTranslit: 'Om Praam Preem Praum Sah Shanaishcharaaya Namah',
    japaCountEn: '23,000 Japa (completed via Shani Shanti Anushthan with Shami wood Dashamsha Havan); daily 108 Japa on Saturdays + Dasharatha Shani Stotra.',
    japaCountHi: 'शनि शांति अनुष्ठान में 23,000 जप व शमी समिधा से दशांश हवन; प्रत्येक शनिवार 108 जप एवं दशरथकृत शनि स्तोत्र पाठ।',
    daanCharityEn: 'On Saturdays, donate mustard oil, black urad dal, black sesame, footwear, or nutritious meals directly to laborers, sanitation workers, elderly, or physically challenged persons.',
    daanCharityHi: 'शनिवार को सरसों का तेल, काली उड़द, काले तिल, जूते-चप्पल अथवा ताजा भोजन श्रमिकों, सफाईकर्मियों, वृद्धों या दिव्यांग जनों को सीधे दान करें।',
    lifestyleNiyamaEn: 'Uphold strict punctuality, fair treatment of employees and subordinates, transparent finances, humble service, and patient perseverance without shortcuts.',
    lifestyleNiyamaHi: 'समयबद्धता, कर्मियों व सहायकों के प्रति न्यायपूर्ण व्यवहार, ईमानदार आजीविका और धैर्यपूर्ण परिश्रम को जीवन का स्थायी नियम बनाएँ।',
    scriptureRefEn: 'Skanda Purana (Dasharatha Shani Stotra) & BPHS Gochara Shanti',
    scriptureRefHi: 'स्कंद पुराण (दशरथकृत शनि स्तोत्र) एवं बृहत् पाराशर गोचर शांति',
    reliefFocusEn: `${phaseEn} (Lunar House ${houseFromMoon} Gochara)`,
    reliefFocusHi: `${phaseHi} (चंद्र से भाव ${houseFromMoon} गोचर)`,
    outcomesEn: [
      'Reduced Work & Health Friction: Softens chronic delays, musculoskeletal fatigue, and heavy responsibility stress during Shani transit (Skanda Purana).',
      'Fair Career Recognition: Protects earned reputation, prevents sudden workplace misunderstandings, and steadies long-term finances.',
      'Maturity & Lasting Foundations: Turns Saturn’s karmic testing into durable authority, disciplined habits, and respected longevity.',
    ],
    outcomesHi: [
      'कार्य व स्वास्थ्य अवरोधों में कमी: शनि गोचर के दौरान कार्य विलंब, शारीरिक थकान व अनावश्यक मानसिक दबाव को कम करता है।',
      'कर्मक्षेत्र में सम्मान रक्षा: परिश्रम का उचित फल, प्रतिष्ठा की सुरक्षा तथा आर्थिक निर्णयों में स्थिरता प्राप्त होती है।',
      'स्थायी नींव का निर्माण: धैर्य और अनुशासन से कठिन समय भी दीर्घकालिक सफलता व परिपक्वता में बदलता है।',
    ],
  };
}

export function getGandmoolRemedy(
  nakshatraIndex: number,
  nakshatraEn: string,
  nakshatraHi: string,
  pada: number,
  isAbhuktaMoola: boolean,
): DoshaRemedy {
  const deityMap: Record<number, { en: string; hi: string; mantraDev: string; mantraTr: string }> = {
    0: {
      en: 'Ashwini Kumaras & Lord Ganesha',
      hi: 'अश्विनी कुमार एवं श्री गणेश',
      mantraDev: 'ॐ अश्विनी कुमाराभ्यां नमः ॥ ॐ गं गणपतये नमः ॥',
      mantraTr: 'Om Ashwini Kumaaraabhyaam Namah | Om Gam Ganapataye Namah',
    },
    8: {
      en: 'Sarpa Devata & Lord Shiva',
      hi: 'सर्प देवता एवं भगवान शिव',
      mantraDev: 'ॐ नमो अस्तु सर्पेभ्यो ये के च पृथिवीमनु ॥ ॐ नमः शिवाय ॥',
      mantraTr: 'Om Namo Astu Sarpebhyo Ye Ke Cha Prithiveemanu | Om Namah Shivaya',
    },
    9: {
      en: 'Pitri Devata & Lord Vishnu',
      hi: 'पितृ देवता एवं भगवान विष्णु',
      mantraDev: 'ॐ पितृभ्यः स्वधायिभ्यः स्वधा नमः ॥ ॐ नमो भगवते वासुदेवाय ॥',
      mantraTr: 'Om Pitribhyah Swadhaayibhyah Swadhaa Namah | Om Namo Bhagavate Vaasudevaaya',
    },
    17: {
      en: 'Indra Devata & Lord Vishnu',
      hi: 'इंद्र देवता एवं भगवान विष्णु',
      mantraDev: 'ॐ त्रातारमिन्द्रमवितारमिन्द्रम् ॥ ॐ बुं बुधाय नमः ॥',
      mantraTr: 'Om Traataaram Indram Avitaaram Indram | Om Bum Budhaaya Namah',
    },
    18: {
      en: 'Nirriti Devata & Lord Ganesha / Shiva',
      hi: 'निरृति देवता एवं श्री गणेश / शिव',
      mantraDev: 'ॐ मातेव पुत्रं पृथिवी पुरीष्यम् ॥ ॐ गं गणपतये नमः ॥',
      mantraTr: 'Om Maateva Putram Prithivee Pureeshyam | Om Gam Ganapataye Namah',
    },
    26: {
      en: 'Pushan Devata & Lord Vishnu',
      hi: 'पूषा देवता एवं भगवान विष्णु',
      mantraDev: 'ॐ पूषन् तव व्रते वयम् ॥ ॐ नमो नारायणाय ॥',
      mantraTr: 'Om Pooshan Tava Vrate Vayam | Om Namo Naaraayanaaya',
    },
  };

  const spec = deityMap[nakshatraIndex] ?? deityMap[18];

  return {
    titleEn: `Permanent Mool / Gandanta Shanti Protocol (${nakshatraEn} Pada ${pada}${isAbhuktaMoola ? ' · Abhukta Moola' : ''})`,
    titleHi: `स्थायी गंडमूल नक्षत्र शांति विधान (${nakshatraHi} चरण ${pada}${isAbhuktaMoola ? ' · अभुक्त मूल' : ''})`,
    permanentPujaEn: `Perform the classical one-time Gandmool (Sattaisa) Nakshatra Shanti Puja when the Moon transits ${nakshatraEn} Nakshatra (traditionally on the 27th day after birth, or on any auspicious ${nakshatraEn} day later in life if missed). Includes Kalash Sthapana with 27-source water, 27-tree leaves, Saptamrittika, worship of ${spec.en}, and Nakshatra Havan.`,
    permanentPujaHi: `जब चंद्रमा पुनः ${nakshatraHi} नक्षत्र में आए (जन्म के 27वें दिन अथवा बाद में किसी भी शुभ ${nakshatraHi} नक्षत्र दिवस पर), तब एक बार शास्त्रीय गंडमूल (सत्ताईसा) शांति पूजा संपन्न कराएँ। इसमें 27 कुओं/तीर्थों का जल, 27 वृक्षों के पत्ते, सप्तमृत्तिका कलश, ${spec.hi} पूजन एवं नक्षत्र हवन सम्मिलित होता है।`,
    vedicMantraDevanagari: spec.mantraDev,
    vedicMantraTranslit: spec.mantraTr,
    japaCountEn: '1,008 or 11,000 recitations of the Nakshatra Devata Mantra during Mool Shanti; daily 108 recitations of Ganesha / Vishnu mantra.',
    japaCountHi: 'मूल शांति अनुष्ठान में 1,008 या 11,000 नक्षत्र देवता मंत्र जप; दैनिक 108 बार श्री गणेश या विष्णु मंत्र का जप।',
    daanCharityEn: `On ${nakshatraEn} Nakshatra day, donate grains (saptadhanya), ghee, white sesame, green moong or bronze utensil, and feed Vedic scholars or cows (Go-Seva).`,
    daanCharityHi: `${nakshatraHi} नक्षत्र के दिन सप्तधान्य, घी, सफेद तिल, हरी मूंग या कांस्य पात्र का दान करें तथा गौ-सेवा एवं ब्राह्मण भोजन कराएँ।`,
    lifestyleNiyamaEn: 'Practice gratitude and respectful conduct toward parents, elders, and teachers; plant and nurture native trees (especially sacred Vat, Peepal, or Neem).',
    lifestyleNiyamaHi: 'माता-पिता, गुरुजनों व बुजुर्गों के प्रति सदैव सम्मान व सेवाभाव रखें तथा पीपल, बरगद या नीम के वृक्ष लगाकर उनका संरक्षण करें।',
    scriptureRefEn: 'Shanti Kamalakara, Narada Samhita & Brihat Parashara (Gandanta Shanti)',
    scriptureRefHi: 'शांति कमलाकर, नारद संहिता एवं बृहत् पाराशर (गंडांत शांति)',
    reliefFocusEn: `Natal Moon Junction (${nakshatraEn} Pada ${pada}) & Family Lineage`,
    reliefFocusHi: `चंद्र नक्षत्र संधि (${nakshatraHi} चरण ${pada}) एवं पारिवारिक क्षेत्र`,
    outcomesEn: [
      'Harmonized Pada Protection: Neutralizes Rashi–Nakshatra Gandanta sensitivity impacting self, parents, or lineage harmony per Muhurta Chintamani.',
      'Health & Early-Life Settling: Supports calmer nervous vitality, improved sleep quality, and steady childhood/adult transition.',
      'Peace of Mind for Parents & Elders: Dissolves traditional anxiety around Nakshatra junctions through sacred 27-source purification.',
    ],
    outcomesHi: [
      'नक्षत्र संधि सुरक्षा: राशि–नक्षत्र गंडांत की संवेदनशीलता को शांत कर स्वयं, माता-पिता व कुल पक्ष के कष्टों का निवारण होता है।',
      'स्वास्थ्य व मानसिक संतुलन: स्नायविक शांति, उत्तम स्वास्थ्य एवं जीवन के संक्रमण काल में स्थिरता प्राप्त होती है।',
      'परिजनों को निश्चिंतता: 27 तीर्थ जल व मूल शांति से पारिवारिक कल्याण और शुभ संस्कार पुष्ट होते हैं।',
    ],
  };
}

export function getPitraDoshaRemedy(): DoshaRemedy {
  return {
    titleEn: 'Permanent Pitra Shanti & Ancestral Tarpan Protocol',
    titleHi: 'स्थायी पितृ दोष शांति एवं तर्पण विधान',
    permanentPujaEn: 'Perform authentic Tripindi Shraddha (at Gaya, Trimbakeshwar, Prayagraj, Varanasi, or Haridwar) or annual Pitru Paksha Mahalaya Shraddha with Pind Daan & Til-Tarpan. Offer water to the rising Sun (Surya Arghya) and water a Peepal tree on every Amavasya.',
    permanentPujaHi: 'गया, त्र्यंबकेश्वर, प्रयागराज, काशी अथवा हरिद्वार में एक बार शास्त्रीय त्रिपिंडी श्राद्ध संपन्न कराएँ तथा प्रत्येक पितृपक्ष में महालय श्राद्ध व तिल-तर्पण करें। प्रत्येक अमावस्या को पीपल में जल अर्पित करें एवं प्रातः सूर्य अर्घ्य दें।',
    vedicMantraDevanagari: 'ॐ पितृगणाय विद्महे जगत् धारिणे धीमहि तन्नो पितृ प्रचोदयात् ॥',
    vedicMantraTranslit: 'Om Pitriganaaya Vidmahe Jagat Dhaarine Dheemahi Tanno Pitri Prachodayaat',
    japaCountEn: 'Daily 11 or 21 recitations of Pitra Gayatri Mantra + Pitra Stotra (Markandeya Purana) on every Amavasya.',
    japaCountHi: 'दैनिक 11 या 21 बार पितृ गायत्री मंत्र तथा प्रत्येक अमावस्या को मार्कंडेय पुराणोक्त पितृ स्तोत्र का पाठ।',
    daanCharityEn: 'On every Amavasya and ancestral tithis, feed the needy (Anna Daan), offer food to cows, crows, and dogs (Pancha Bali), and donate warm clothes or footwear to elderly persons.',
    daanCharityHi: 'प्रत्येक अमावस्या व पितृ तिथि पर निर्धनों को अन्नदान करें, गाय-कौए-श्वान के लिए पंचबलि निकालें तथा बुजुर्गों को वस्त्र व भोजन दान करें।',
    lifestyleNiyamaEn: 'Honor living parents and elders sincerely, preserve family harmony, speak truthfully, and never neglect ancestral responsibilities.',
    lifestyleNiyamaHi: 'जीवित माता-पिता व वरिष्ठजनों की सच्चे हृदय से सेवा करें, पारिवारिक एकता बनाए रखें और पितरों के प्रति कृतज्ञता का भाव रखें।',
    scriptureRefEn: 'Garuda Purana, Markandeya Purana (Ruchi-krita Pitra Stotra) & Dharma Sindhu',
    scriptureRefHi: 'गरुड़ पुराण, मार्कंडेय पुराण (रुचिकृत पितृ स्तोत्र) एवं धर्मसिंधु',
    reliefFocusEn: '9th House (Dharma/Fortune), Pitru Karaka Sun & Family Lineage',
    reliefFocusHi: 'नवम भाव (भाग्य/धर्म), पितृकारक सूर्य एवं वंश परंपरा',
    outcomesEn: [
      'Unblocked Fortune & Lineage Blessings: Restores 9th-house grace, easing stalled promotions, family disputes, or hereditary property blocks (Garuda Purana).',
      'Clarity in Parenting & Elders’ Health: Strengthens intergenerational harmony and supportive blessings for progeny and household stability.',
      'Removal of Chronic Stagnation: Replaces inexplicable recurring setbacks with steady spiritual and material progress.',
    ],
    outcomesHi: [
      'भाग्य व पितृ कृपा की प्राप्ति: नवम भाव की बाधाएँ दूर होकर रुके कार्य, पदोन्नति और पैतृक मामलों में प्रगति होती है (गरुड़ पुराण)।',
      'पारिवारिक एकता व संतान सुख: परिवार में आपसी सद्भाव, वरिष्ठों का स्वास्थ्य व संतान पक्ष से शुभ समाचार मिलते हैं।',
      'अकारण अवरोधों की शांति: जीवन में बार-बार आने वाली अदृश्य रुकावटें कम होकर स्थिर उन्नति होती है।',
    ],
  };
}

export function getGrahanDoshaRemedy(hasSurya: boolean, hasChandra: boolean): DoshaRemedy {
  const focusEn = hasSurya && hasChandra
    ? 'Surya & Chandra Grahan'
    : hasSurya
    ? 'Surya Grahan (Sun–Node)'
    : 'Chandra Grahan (Moon–Node)';
  const focusHi = hasSurya && hasChandra
    ? 'सूर्य एवं चंद्र ग्रहण दोष'
    : hasSurya
    ? 'सूर्य ग्रहण दोष'
    : 'चंद्र ग्रहण दोष';

  return {
    titleEn: `Permanent ${focusEn} Shanti Protocol`,
    titleHi: `स्थायी ${focusHi} शांति विधान`,
    permanentPujaEn: hasSurya
      ? 'Perform Vedic Surya–Rahu/Ketu Graha Shanti Havan on a Shukla Paksha Sunday. Offer daily morning water (Arghya) to the rising Sun in a copper vessel and recite Aditya Hridaya Stotra.'
      : 'Perform Vedic Chandra–Rahu/Ketu Graha Shanti and Shiv Rudrabhishek with milk & Ganga water on a Shukla Paksha Monday. Worship Lord Shiva on Pradosh and Purnima.',
    permanentPujaHi: hasSurya
      ? 'शुक्ल पक्ष के रविवार को वैदिक सूर्य–राहु/केतु ग्रह शांति हवन संपन्न कराएँ। प्रतिदिन प्रातः तांबे के लोटे से उगते सूर्य को अर्घ्य दें तथा आदित्य हृदय स्तोत्र का पाठ करें।'
      : 'शुक्ल पक्ष के सोमवार को वैदिक चंद्र–राहु/केतु ग्रह शांति तथा दूध व गंगाजल से शिव रुद्राभिषेक कराएँ। प्रदोष एवं पूर्णिमा पर शिव आराधना करें।',
    vedicMantraDevanagari: hasSurya
      ? 'ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः ॥ ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः ॥'
      : 'ॐ श्रां श्रीं श्रौं सः चन्द्रमसे नमः ॥ ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः ॥',
    vedicMantraTranslit: hasSurya
      ? 'Om Hraam Hreem Hraum Sah Sooryaaya Namah | Om Bhraam Bhreem Bhraum Sah Raahave Namah'
      : 'Om Shraam Shreem Shraum Sah Chandramase Namah | Om Bhraam Bhreem Bhraum Sah Raahave Namah',
    japaCountEn: hasSurya
      ? '7,000 Surya Japa + 18,000 Rahu/Ketu Japa during Shanti; daily 108 Gayatri Mantra at sunrise.'
      : '11,000 Chandra Japa + 18,000 Rahu/Ketu Japa during Shanti; daily 108 Om Namah Shivaya.',
    japaCountHi: hasSurya
      ? 'शांति अनुष्ठान में 7,000 सूर्य जप व 18,000 राहु/केतु जप; प्रतिदिन सूर्योदय पर 108 गायत्री मंत्र।'
      : 'शांति अनुष्ठान में 11,000 चंद्र जप व 18,000 राहु/केतु जप; प्रतिदिन 108 बार ॐ नमः शिवाय।',
    daanCharityEn: 'During solar/lunar eclipses (post-eclipse snan) and on Sundays/Mondays, donate wheat, jaggery, raw rice, black sesame, or blankets to charitable kitchens.',
    daanCharityHi: 'सूर्य/चंद्र ग्रहण के पश्चात स्नान कर तथा रविवार/सोमवार को गेहूँ, गुड़, कच्चा चावल, काले तिल अथवा कंबल का दान करें।',
    lifestyleNiyamaEn: 'Avoid deception, ego-driven conflicts, or impulsive decisions during emotional lows; cultivate early-morning sunlight exposure and grounded pranayama.',
    lifestyleNiyamaHi: 'छल-कपट, अहंकार व भावावेश में निर्णय लेने से बचें; प्रातःकाल सूर्य प्रकाश और नियमित प्राणायाम को दिनचर्या में अपनाएँ।',
    scriptureRefEn: 'Brihat Parashara Hora Shastra (Graha Shanti) & Aditya Hridaya (Valmiki Ramayana)',
    scriptureRefHi: 'बृहत् पाराशर होरा शास्त्र (ग्रह शांति) एवं वाल्मीकि रामायण (आदित्य हृदय स्तोत्र)',
    reliefFocusEn: hasSurya && hasChandra ? 'Solar Vitality (Atma) & Lunar Peace (Manas)' : hasSurya ? 'Sun (Vitality, Authority, Father)' : 'Moon (Emotional Calm, Sleep, Focus)',
    reliefFocusHi: hasSurya && hasChandra ? 'सूर्य (आत्मबल/प्रतिष्ठा) एवं चंद्र (मन/शांति)' : hasSurya ? 'सूर्य (तेज, आत्मविश्वास, पिता/अधिकारी संबंध)' : 'चंद्र (मानसिक शांति, निद्रा, एकाग्रता)',
    outcomesEn: [
      'Clear Self-Confidence & Authority: Lifts nodal shadow over confidence, preventing misplaced self-doubt or misunderstood reputation with authorities (Aditya Hridaya).',
      'Calm Emotional Perception: Clears cognitive fog, stress sensitivity, and overthinking during lunar or solar transit triggers.',
      'Steadier Vitality & Direction: Supports ocular/cardiac wellness (Sun) or emotional equilibrium (Moon) with consistent focused action.',
    ],
    outcomesHi: [
      'आत्मविश्वास व प्रतिष्ठा में निखार: सूर्य/चंद्र पर राहु–केतु के आवरण को हटाकर स्पष्ट निर्णय व वरिष्ठ जनों से सहयोग दिलाता है।',
      'मानसिक भ्रम व तनाव मुक्ति: अनावश्यक शंका, भावनात्मक अस्थिरता और निद्रा दोष में शांति मिलती है।',
      'जीवन शक्ति व स्वास्थ्य संतुलन: नेत्र/हृदय तेज (सूर्य) अथवा मन की एकाग्रता (चंद्र) को सुदृढ़ करता है।',
    ],
  };
}

export function getShrapitDoshaRemedy(): DoshaRemedy {
  return {
    titleEn: 'Permanent Shrapit (Shani–Rahu) Dosha Shanti Protocol',
    titleHi: 'स्थायी श्रापित (शनि–राहु) दोष शांति विधान',
    permanentPujaEn: 'Perform combined Vedic Shani–Rahu Graha Shanti Anushthan with Maha Mrityunjaya Havan and Shiva Rudrabhishek on a Saturday (Shani Trayodashi or Amavasya). Light a sesame-oil lamp before Lord Shiva and Lord Hanuman every Saturday evening.',
    permanentPujaHi: 'शनि त्रयोदशी अथवा अमावस्या के शनिवार को महामृत्युंजय हवन व शिव रुद्राभिषेक सहित संयुक्त शनि–राहु ग्रह शांति अनुष्ठान संपन्न कराएँ। प्रत्येक शनिवार संध्या को शिव एवं हनुमान मंदिर में तिल के तेल का दीप प्रज्वलित करें।',
    vedicMantraDevanagari: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः ॥ ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः ॥',
    vedicMantraTranslit: 'Om Praam Preem Praum Sah Shanaishcharaaya Namah | Om Bhraam Bhreem Bhraum Sah Raahave Namah',
    japaCountEn: '23,000 Shani Japa + 18,000 Rahu Japa via Vedic Anushthan; daily 108 Maha Mrityunjaya Mantra or Hanuman Chalisa.',
    japaCountHi: 'वैदिक अनुष्ठान में 23,000 शनि जप व 18,000 राहु जप; दैनिक 108 महामृत्युंजय मंत्र या हनुमान चालीसा पाठ।',
    daanCharityEn: 'On Saturdays, offer cooked rice with black sesame, mustard oil, iron utensils, or warm clothing to elderly, orphaned, or underprivileged people; feed fish and cows.',
    daanCharityHi: 'शनिवार को काले तिल मिश्रित भोजन, सरसों का तेल, वस्त्र अथवा आवश्यक सामग्री वृद्धों व निर्धनों को दान करें; मछलियों व गायों को दाना-चारा दें।',
    lifestyleNiyamaEn: 'Practice unconditional forgiveness, refuse to hold grudges or speak curses, honor commitments ethically, and serve elders and the disabled with humility.',
    lifestyleNiyamaHi: 'क्षमाशीलता अपनाएँ, कटु वचन व द्वेष से मुक्त रहें, वचनबद्धता निभाएँ तथा असहाय व वरिष्ठ जनों की निस्वार्थ सेवा करें।',
    scriptureRefEn: 'Classical Graha Shanti Vidhi & Rudrashtadhyayi',
    scriptureRefHi: 'शास्त्रीय ग्रह शांति विधि एवं रुद्राष्टाध्यायी',
    reliefFocusEn: 'Saturn–Rahu Conjunction House & Karmic Discipline',
    reliefFocusHi: 'शनि–राहु युति भाव एवं कर्म क्षेत्र',
    outcomesEn: [
      'Easing of Unfair Delays & Fatigue: Softens the grinding friction of Saturn–Rahu pressure on health, morale, and long-term efforts (Rudrashtadhyayi).',
      'Freedom From Negative Patterns: Helps break cycles of miscommunication, betrayal by unreliable associates, or recurring financial leaks.',
      'Grounded Resilience: Channels Saturn’s persistence and Rahu’s ambition into ethical, sustainable career advancement.',
    ],
    outcomesHi: [
      'दीर्घ अवरोध व थकान से राहत: शनि–राहु युति के कारण कार्यक्षेत्र, स्वास्थ्य व मनोबल पर पड़ने वाले भारी दबाव को शांत करता है।',
      'नकारात्मक चक्र से मुक्ति: अविश्वसनीय लोगों से धोखे, गलतफहमियों और आकस्मिक धन हानि से सुरक्षा प्रदान करता है।',
      'नैतिक व स्थायी प्रगति: परिश्रम और दूरदृष्टि के समन्वय से विश्वसनीय व दीर्घकालिक सफलता मिलती है।',
    ],
  };
}

export function getGuruChandalRemedy(): DoshaRemedy {
  return {
    titleEn: 'Permanent Guru Chandal (Brihaspati–Rahu) Shanti Protocol',
    titleHi: 'स्थायी गुरु चांडाल (बृहस्पति–राहु) दोष शांति विधान',
    permanentPujaEn: 'Perform Vedic Brihaspati–Rahu Graha Shanti Puja with Vishnu Sahasranama Path and Peepal/Banana tree worship on a Shukla Paksha Thursday. Seek blessings of spiritual teachers and perform Guru Purnima charity.',
    permanentPujaHi: 'शुक्ल पक्ष के गुरुवार को विष्णु सहस्रनाम पाठ सहित वैदिक बृहस्पति–राहु ग्रह शांति पूजा संपन्न कराएँ तथा केले/पीपल वृक्ष का पूजन करें। गुरु पूर्णिमा पर आचार्य सम्मान व दान करें।',
    vedicMantraDevanagari: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः ॥',
    vedicMantraTranslit: 'Om Graam Greem Graum Sah Gurave Namah',
    japaCountEn: '19,000 Brihaspati Japa + 18,000 Rahu Japa (with Dashamsha Havan); daily 108 recitations on Thursdays + Vishnu Sahasranama.',
    japaCountHi: 'दशांश हवन सहित 19,000 बृहस्पति जप व 18,000 राहु जप; प्रत्येक गुरुवार 108 जप एवं विष्णु सहस्रनाम पाठ।',
    daanCharityEn: 'On Thursdays, donate chana dal (split chickpeas), turmeric, yellow cloth, books, or educational scholarships to sincere students and teachers.',
    daanCharityHi: 'गुरुवार को चना दाल, हल्दी, पीला वस्त्र, पुस्तकें अथवा शिक्षण सामग्री योग्य विद्यार्थियों व शिक्षकों को दान करें।',
    lifestyleNiyamaEn: 'Honor teachers, mentors, and elders; practice ethical speech, avoid cynicism or unethical shortcuts in finance/advisory roles, and study authentic philosophical texts regularly.',
    lifestyleNiyamaHi: 'गुरुजनों, आचार्यों व बड़ों का सम्मान करें, वाणी व आचरण शुद्ध रखें, अनैतिक लाभ से बचें तथा स्वाध्याय की नियमित आदत डालें।',
    scriptureRefEn: 'Brihat Parashara Hora Shastra (Brihaspati Shanti) & Vishnu Sahasranama',
    scriptureRefHi: 'बृहत् पाराशर होरा शास्त्र (बृहस्पति शांति) एवं विष्णु सहस्रनाम',
    reliefFocusEn: 'Jupiter (Wisdom, Teachers, Dharma, Wealth Growth)',
    reliefFocusHi: 'बृहस्पति (विवेक, गुरु कृपा, धर्म एवं धन वृद्धि)',
    outcomesEn: [
      'Restored Wisdom & Ethical Judgment: Clears Rahu-induced cynicism or hasty financial/advisory missteps, restoring Guru’s sattvic counsel (BPHS).',
      'Mentor & Academic Support: Attracts trustworthy teachers, guides, and clean growth in education, law, finance, or counseling.',
      'Domestic & Progeny Peace: Harmonizes household spiritual atmosphere and strengthens auspicious Jupiterian protection.',
    ],
    outcomesHi: [
      'सद्विचार व निर्णय शुद्धता: राहु जनित भ्रम या गलत सलाह/निवेश से बचाकर बृहस्पति के सात्विक विवेक को जाग्रत करता है।',
      'गुरु व शिक्षा में सहयोग: योग्य मार्गदर्शकों की प्राप्ति तथा शिक्षा, न्याय, परामर्श या वित्त क्षेत्र में स्वच्छ उन्नति होती है।',
      'पारिवारिक व संतान कल्याण: घर में सकारात्मक आध्यात्मिक वातावरण और गुरु बल की रक्षा प्राप्त होती है।',
    ],
  };
}

export function getMatchNadiRemedy(nadiName: string): DoshaRemedy {
  const nadiHi = nadiName === 'Adi' ? 'आदि' : nadiName === 'Madhya' ? 'मध्य' : 'अंत्य';
  return {
    titleEn: `Classical Nadi Dosha Nivarana Protocol (${nadiName} Nadi)`,
    titleHi: `शास्त्रीय नाड़ी दोष निवारण विधान (${nadiHi} नाड़ी)`,
    permanentPujaEn: 'Perform Vedic Nadi Dosha Nivarana Puja & Maha Mrityunjaya Anushthan (Sava Lakh or 11,000 Sankalpa Japa with Havan) before marriage, paired with Swarna-Nadi (gold serpent) & Kalash Sthapana.',
    permanentPujaHi: 'विवाह से पूर्व वैदिक नाड़ी दोष निवारण पूजा एवं महामृत्युंजय अनुष्ठान (हवन सहित) तथा स्वर्ण-नाड़ी व कलश स्थापना संपन्न कराएँ।',
    vedicMantraDevanagari: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् । उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात् ॥',
    vedicMantraTranslit: 'Om Tryambakam Yajaamahe Sugandhim Pushtivardhanam | Urvaarukamiva Bandhanaan Mrityor Muksheeya Maamritaat',
    japaCountEn: 'Joint Sankalpa of 11,000+ Maha Mrityunjaya Japa prior to marriage; daily 108 recitations for mutual vitality.',
    japaCountHi: 'विवाह पूर्व संयुक्त संकल्प से 11,000+ महामृत्युंजय जप; उत्तम स्वास्थ्य हेतु दैनिक 108 जप।',
    daanCharityEn: 'Donate grains equal to body weight or generous Anna Daan, cow (Go-Daan / Go-Seva), ghee, gold/silver, and cloth to deserving families as prescribed in Muhurta Chintamani.',
    daanCharityHi: 'मुहूर्त चिंतामणि के अनुसार अन्नदान, गौ-सेवा/गौदान, घी, स्वर्ण/रजत एवं वस्त्र का योग्य पात्र को दान करें।',
    lifestyleNiyamaEn: 'Undertake thorough modern medical/genetic compatibility screening together, maintain balanced Ayurvedic diet suited to both constitutions, and prioritize mutual health care.',
    lifestyleNiyamaHi: 'दोनों साथी आधुनिक स्वास्थ्य एवं आनुवंशिक जांच अवश्य कराएँ, संतुलित आहार-विहार अपनाएँ तथा एक-दूसरे के स्वास्थ्य का विशेष ध्यान रखें।',
    scriptureRefEn: 'Muhurta Chintamani (Vivaha Prakarana — Nadi Dosha Parihara)',
    scriptureRefHi: 'मुहूर्त चिंतामणि (विवाह प्रकरण — नाड़ी दोष परिहार)',
  };
}

export function getMatchBhakootRemedy(
  relLabel: string,
  bLord: VedicPlanetId,
  gLord: VedicPlanetId,
): DoshaRemedy {
  return {
    titleEn: `Classical Bhakoot (${relLabel}) Shanti Protocol`,
    titleHi: `शास्त्रीय भकूट (${relLabel}) दोष शांति विधान`,
    permanentPujaEn: `Perform Gauri–Shankar Puja and joint Graha Shanti for both Moon Rashi lords (${bLord} & ${gLord}) before marriage to harmonize emotional and domestic wavelength.`,
    permanentPujaHi: `विवाह पूर्व गौरी–शंकर पूजन तथा दोनों राशि स्वामियों (${PLANET_META[bLord].hi} एवं ${PLANET_META[gLord].hi}) की संयुक्त ग्रह शांति संपन्न कराएँ।`,
    vedicMantraDevanagari: 'ॐ गौरी शंकराय नमः ॥ ॐ श्रां श्रीं श्रौं सः चन्द्रमसे नमः ॥',
    vedicMantraTranslit: 'Om Gauri Shankaraaya Namah | Om Shraam Shreem Shraum Sah Chandramase Namah',
    japaCountEn: '108 daily recitations of Gauri–Shankar Mantra and Chandra Beej Mantra on Mondays & Fridays.',
    japaCountHi: 'सोमवार एवं शुक्रवार को 108 बार गौरी–शंकर मंत्र तथा चंद्र बीज मंत्र का जप।',
    daanCharityEn: 'Donate white sweets, rice, lentils, and festive attire to newlywed or needy couples on Purnima or auspicious Fridays.',
    daanCharityHi: 'पूर्णिमा या शुक्रवार को सफेद मिष्ठान, चावल, दाल एवं वस्त्र जरूरतमंद दंपतियों को दान करें।',
    lifestyleNiyamaEn: 'Establish transparent shared financial planning, communicate openly before misunderstandings grow, and practice mutual patience in family decisions.',
    lifestyleNiyamaHi: 'पारदर्शी आर्थिक नियोजन रखें, पारिवारिक निर्णयों में परस्पर संवाद व धैर्य को प्राथमिकता दें।',
    scriptureRefEn: 'Brihat Daivajna Ranjan & Muhurta Chintamani (Bhakoot Parihara)',
    scriptureRefHi: 'बृहत् दैवज्ञ रंजन एवं मुहूर्त चिंतामणि (भकूट परिहार)',
  };
}

export function getMatchMangalRemedy(activePartnerName: string): DoshaRemedy {
  return {
    titleEn: `Matchmaking Mangal Dosha Parihara (${activePartnerName})`,
    titleHi: `विवाह मंगल दोष परिहार विधान (${activePartnerName})`,
    permanentPujaEn: `Perform Vedic Mangal Shanti Puja (Bhat Puja / Mangala Graha Shanti with Dashamsha Havan) for ${activePartnerName} prior to marriage. In classical tradition, symbolic Kumbh Vivah / Vishnu Vivah is performed strictly under a learned Vedic Acharya when Mars in H7/H8 is completely unmitigated.`,
    permanentPujaHi: `विवाह से पूर्व ${activePartnerName} के लिए शास्त्रीय मंगल ग्रह शांति (भात पूजा व दशांश हवन) संपन्न कराएँ। 7वें/8वें भाव में पूर्णतः अखंडित मंगल होने पर योग्य वैदिक आचार्य के मार्गदर्शन में कुंभ विवाह या विष्णु विवाह विधान किया जाता है।`,
    vedicMantraDevanagari: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः ॥',
    vedicMantraTranslit: 'Om Kraam Kreem Kraum Sah Bhaumaaya Namah',
    japaCountEn: '10,000 Mangal Beej Japa + Mangal Chandika Stotra prior to marriage; Tuesday Hanuman Chalisa.',
    japaCountHi: 'विवाह पूर्व 10,000 मंगल बीज जप व मंगल चंडिका स्तोत्र पाठ; मंगलवार हनुमान चालीसा।',
    daanCharityEn: 'Donate red masoor dal, jaggery, copper items, and red cloth on Tuesdays for 11 consecutive weeks.',
    daanCharityHi: 'लगातार 11 मंगलवार को लाल मसूर दाल, गुड़, तांबे के पात्र और लाल वस्त्र का दान करें।',
    lifestyleNiyamaEn: 'Cultivate calm conflict resolution, respect each partner’s autonomy, and avoid letting anger dictate marital decisions.',
    lifestyleNiyamaHi: 'दांपत्य जीवन में शांत संवाद, परस्पर सम्मान और क्रोध पर नियंत्रण को स्थायी आचरण बनाएँ।',
    scriptureRefEn: 'Muhurta Chintamani & Brihat Parashara Hora Shastra (Kuja Dosha Parihara)',
    scriptureRefHi: 'मुहूर्त चिंतामणि एवं बृहत् पाराशर होरा शास्त्र (कुज दोष परिहार)',
  };
}
