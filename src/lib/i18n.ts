import { AppLanguage } from '../types/soilcare.ts';

export const TRANSLATIONS = {
  en: {
    brand: 'SoilCare',
    tagline: 'Healthy Soil, Better Crops, Brighter Future.',
    navHome: 'Home',
    navLabs: 'Find Labs',
    navServices: 'Services',
    navTrack: 'Track Sample',
    navReports: 'My Reports',
    navBook: 'Book Appointment',
    heroHeadline: 'Know Your Soil. Grow Smarter.',
    heroSubhead:
      'Connect with trusted soil-testing laboratories, schedule farm sample collection or lab visits, track testing in real time, and download verified Digital Soil Health Cards.',
    searchPlaceholder: 'Search by village, district, city, or PIN code...',
    searchBtn: 'Search Labs',
    howItWorksTitle: 'How SoilCare Works',
    featuredLabsTitle: 'Featured Soil Testing Laboratories',
    popularServicesTitle: 'Soil Testing Services',
    whySoilCareTitle: 'Why Farmers Choose SoilCare',
    testimonialsTitle: 'Farmer Voices (Demo Stories)',
    faqTitle: 'Frequently Asked Questions',
    signIn: 'Sign In',
    register: 'Register',
    dashboard: 'Dashboard',
    aiAssistantTitle: 'AI Soil Assistant',
    aiGreeting:
      'Ask me about soil pH, NPK nutrients, organic carbon, or attach your verified lab report for tailored crop guidance.',
  },
  kn: {
    brand: 'SoilCare',
    tagline: 'ಆರೋಗ್ಯಕರ ಮಣ್ಣು, ಉತ್ತಮ ಬೆಳೆ, ಉಜ್ವಲ ಭವಿಷ್ಯ.',
    navHome: 'ಮುಖಪುಟ',
    navLabs: 'ಪ್ರಯೋಗಾಲಯಗಳು',
    navServices: 'ಸೇವೆಗಳು',
    navTrack: 'ಮಾದರಿ ಟ್ರ್ಯಾಕ್',
    navReports: 'ನನ್ನ ವರದಿಗಳು',
    navBook: 'ಸಮಯ ಕಾಯ್ದಿರಿಸಿ',
    heroHeadline: 'ನಿಮ್ಮ ಮಣ್ಣನ್ನು ತಿಳಿಯಿರಿ. ಬುದ್ಧಿವಂತಿಕೆಯಿಂದ ಬೆಳೆಯಿರಿ.',
    heroSubhead:
      'ಪ್ರಮಾಣೀಕೃತ ಮಣ್ಣು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯಗಳನ್ನು ಹುಡುಕಿ, ಪರೀಕ್ಷೆ ಕಾಯ್ದಿರಿಸಿ, ಮಾದರಿ ಸ್ಥಿತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ ಮತ್ತು ಡಿಜಿಟಲ್ ಮಣ್ಣು ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಪಡೆಯಿರಿ.',
    searchPlaceholder: 'ಗ್ರಾಮ, ಜಿಲ್ಲೆ, ನಗರ ಅಥವಾ ಪಿನ್ ಕೋಡ್ ಹುಡುಕಿ...',
    searchBtn: 'ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ',
    howItWorksTitle: 'ಸಾಯಿಲ್‌ಕೇರ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    featuredLabsTitle: 'ಪ್ರಮುಖ ಮಣ್ಣು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯಗಳು',
    popularServicesTitle: 'ಮಣ್ಣು ಪರೀಕ್ಷಾ ಸೇವೆಗಳು',
    whySoilCareTitle: 'ರೈತರು ಸಾಯಿಲ್‌ಕೇರ್ ಏಕೆ ಆಯ್ಕೆ ಮಾಡುತ್ತಾರೆ',
    testimonialsTitle: 'ರೈತರ ಅನುಭವಗಳು (ಡೆಮೊ)',
    faqTitle: 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು',
    signIn: 'ಲಾಗಿನ್',
    register: 'ನೋಂದಣಿ',
    dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    aiAssistantTitle: 'AI ಮಣ್ಣು ಸಹಾಯಕ',
    aiGreeting:
      'ಮಣ್ಣಿನ pH, NPK ಪೋಷಕಾಂಶಗಳು, ಸಾವಯವ ಇಂಗಾಲದ ಬಗ್ಗೆ ಕೇಳಿ ಅಥವಾ ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ವರದಿಯನ್ನು ಲಗತ್ತಿಸಿ.',
  },
} as const;

export function t(lang: AppLanguage, key: keyof typeof TRANSLATIONS.en): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key];
}
