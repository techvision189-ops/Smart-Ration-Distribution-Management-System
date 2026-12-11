import type { LangCode } from './types';

type DictEntry = { en: string; kn: string; hi: string };

export const TRANSLATIONS = {
  brandTitle: {
    en: 'Smart Ration Karnataka',
    kn: 'ಸ್ಮಾರ್ಟ್ ರೇಷನ್ ಕರ್ನಾಟಕ',
    hi: 'स्मार्ट राशन कर्नाटक',
  },
  brandShort: {
    en: 'Smart Ration',
    kn: 'ಸ್ಮಾರ್ಟ್ ರೇಷನ್',
    hi: 'स्मार्ट राशन',
  },
  signInRegister: {
    en: 'Sign In / Register',
    kn: 'ಲಾಗಿನ್ / ನೋಂದಣಿ',
    hi: 'लॉगिन / पंजीकरण',
  },
  signOut: {
    en: 'Sign Out',
    kn: 'ಹೊರಹೋಗಿ',
    hi: 'लॉग आउट',
  },
  navOverview: {
    en: 'Overview',
    kn: 'ಮುಖಪುಟ',
    hi: 'मुख्य पृष्ठ',
  },
  navCommodities: {
    en: 'Commodities',
    kn: 'ಧಾನ್ಯಗಳು',
    hi: 'अनाज विवरण',
  },
  navDistrictStock: {
    en: 'District Stock',
    kn: 'ಜಿಲ್ಲಾ ದಾಸ್ತಾನು',
    hi: 'जिला स्टॉक',
  },
  navPortalAccess: {
    en: 'Portal Access',
    kn: 'ಪೋರ್ಟಲ್ ಪ್ರವೇಶ',
    hi: 'पोर्टल प्रवेश',
  },
  heroBadge: {
    en: 'Karnataka Civic Supply Simulation · Demonstration Portal',
    kn: 'ಕರ್ನಾಟಕ ನಾಗರಿಕ ಸರಬರಾಜು ಮಾದರಿ · ಪ್ರದರ್ಶನ ಪೋರ್ಟಲ್',
    hi: 'कर्नाटक नागरिक आपूर्ति सिमुलेशन · डेमो पोर्टल',
  },
  heroTitle: {
    en: 'Smart Ration Distribution Management System',
    kn: 'ಸ್ಮಾರ್ಟ್ ರೇಷನ್ ವಿತರಣಾ ನಿರ್ವಹಣಾ ವ್ಯವಸ್ಥೆ',
    hi: 'स्मार्ट राशन वितरण प्रबंधन प्रणाली',
  },
  heroSubtitle: {
    en: 'Check monthly rice, wheat, jowar, ragi, and sugar allocations, book online ration tokens to avoid queues, hear voice guidance in your language, and track verified shop deliveries.',
    kn: 'ತಿಂಗಳ ಅಕ್ಕಿ, ಗೋಧಿ, ಜೋಳ, ರಾಗಿ ಮತ್ತು ಸಕ್ಕರೆ ಹಂಚಿಕೆಯನ್ನು ನೋಡಿ, ಸರದಿ ತಪ್ಪಿಸಲು ಆನ್‌ಲೈನ್ ಟೋಕನ್ ಬುಕ್ ಮಾಡಿ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಧ್ವನಿ ಮಾರ್ಗದರ್ಶನ ಕೇಳಿ ಮತ್ತು ವಿತರಣೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
    hi: 'मासिक चावल, गेहूं, ज्वार, रागी और चीनी का कोटा देखें, कतार से बचने के लिए ऑनलाइन टोकन बुक करें, अपनी भाषा में वॉइस गाइड सुनें और वितरण स्थिति देखें।',
  },
  openRolePortal: {
    en: 'Open Role Portal',
    kn: 'ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ',
    hi: 'पोर्टल खोलें',
  },
  viewAvailability: {
    en: 'View District Availability',
    kn: 'ಜಿಲ್ಲಾ ಲಭ್ಯತೆ ನೋಡಿ',
    hi: 'जिला उपलब्धता देखें',
  },
  demoDisclaimer: {
    en: 'Sample data for simulation and demonstration only — not official Government of Karnataka records.',
    kn: 'ಇದು ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ ಮಾದರಿ ಡೇಟಾ — ಕರ್ನಾಟಕ ಸರ್ಕಾರದ ಅಧಿಕೃತ ದಾಖಲೆಗಳಲ್ಲ.',
    hi: 'केवल प्रदर्शन के लिए नमूना डेटा — यह कर्नाटक सरकार का आधिकारिक रिकॉर्ड नहीं है।',
  },
  listenGuide: {
    en: 'Voice Guide',
    kn: 'ಧ್ವನಿ ಮಾರ್ಗದರ್ಶನ',
    hi: 'वॉइस गाइड',
  },
  stopVoice: {
    en: 'Stop Audio',
    kn: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
    hi: 'आवाज़ रोकें',
  },
  stepGuideTitle: {
    en: 'Easy 4-Step Guide for Citizens',
    kn: 'ನಾಗರಿಕರಿಗೆ ಸುಲಭ 4-ಹಂತದ ಮಾರ್ಗದರ್ಶಿ',
    hi: 'नागरिकों के लिए आसान 4-चरण गाइड',
  },
  step1: {
    en: '1. Sign In / Register Card',
    kn: '1. ಲಾಗಿನ್ / ಕಾರ್ಡ್ ನೋಂದಣಿ',
    hi: '1. लॉगिन / राशन कार्ड पंजीकरण',
  },
  step2: {
    en: '2. Check Monthly Quota',
    kn: '2. ತಿಂಗಳ ರೇಷನ್ ನೋಡಿ',
    hi: '2. मासिक राशन कोटा देखें',
  },
  step3: {
    en: '3. Book Time-Slot Token',
    kn: '3. ಟೋಕನ್ ಸಮಯ ಬುಕ್ ಮಾಡಿ',
    hi: '3. टाइम-स्लॉट टोकन बुक करें',
  },
  step4: {
    en: '4. Collect Ration & Rate',
    kn: '4. ರೇಷನ್ ಪಡೆದು ರೇಟಿಂಗ್ ನೀಡಿ',
    hi: '4. राशन प्राप्त कर रेटिंग दें',
  },
  kpiDistricts: {
    en: 'Sample Districts',
    kn: 'ಮಾದರಿ ಜಿಲ್ಲೆಗಳು',
    hi: 'नमूना जिले',
  },
  kpiShops: {
    en: 'Fair Price Shops',
    kn: 'ನ್ಯಾಯಬೆಲೆ ಅಂಗಡಿಗಳು',
    hi: 'राशन की दुकानें',
  },
  kpiBeneficiaries: {
    en: 'Active Beneficiaries',
    kn: 'ಸಕ್ರಿಯ ಫಲಾನುಭವಿಗಳು',
    hi: 'सक्रिय लाभार्थी',
  },
  kpiStockPool: {
    en: 'Monthly Stock Pool',
    kn: 'ತಿಂಗಳ ದಾಸ್ತಾನು ಸಂಗ್ರಹ',
    hi: 'मासिक स्टॉक पूल',
  },
  riceLabel: { en: 'Rice (Akki)', kn: 'ಅಕ್ಕಿ (Rice)', hi: 'चावल (Rice)' },
  wheatLabel: { en: 'Wheat (Godhi)', kn: 'ಗೋಧಿ (Wheat)', hi: 'गेहूं (Wheat)' },
  jowarLabel: { en: 'Jowar (Jola)', kn: 'ಜೋಳ (Jowar)', hi: 'ज्वार (Jowar)' },
  ragiLabel: { en: 'Ragi (Finger Millet)', kn: 'ರಾಗಿ (Ragi)', hi: 'रागी (Ragi)' },
  sugarLabel: { en: 'Sugar (Sakkare)', kn: 'ಸಕ್ಕರೆ (Sugar)', hi: 'चीनी (Sugar)' },
  // Roles
  roleCustomer: {
    en: 'Beneficiary (Customer)',
    kn: 'ಫಲಾನುಭವಿ (ಗ್ರಾಹಕ)',
    hi: 'लाभार्थी (ग्राहक)',
  },
  roleShopOwner: {
    en: 'Ration Shop Owner',
    kn: 'ರೇಷನ್ ಅಂಗಡಿ ಮಾಲೀಕ',
    hi: 'राशन दुकान मालिक',
  },
  roleAdmin: {
    en: 'Admin',
    kn: 'ಆಡಳಿತಾಧಿಕಾರಿ (Admin)',
    hi: 'प्रशासक (Admin)',
  },
  beneficiaryPortal: {
    en: 'Beneficiary Portal',
    kn: 'ಫಲಾನುಭವಿ ಪೋರ್ಟಲ್',
    hi: 'लाभार्थी पोर्टल',
  },
  shopOwnerConsole: {
    en: 'Shop Owner Console',
    kn: 'ಅಂಗಡಿ ಮಾಲೀಕರ ವಿಭಾಗ',
    hi: 'दुकान मालिक कंसोल',
  },
  adminConsole: {
    en: 'Administrator Console',
    kn: 'ಆಡಳಿತ ವಿಭಾಗ',
    hi: 'प्रशासक कंसोल',
  },
  // Customer tabs
  tabMyRation: {
    en: 'My Ration & Quota',
    kn: 'ನನ್ನ ರೇಷನ್ ಮತ್ತು ಕೋಟಾ',
    hi: 'मेरा राशन और कोटा',
  },
  tabShopStock: {
    en: 'District & Shop Stock',
    kn: 'ಜಿಲ್ಲಾ ಮತ್ತು ಅಂಗಡಿ ದಾಸ್ತಾನು',
    hi: 'जिला और दुकान स्टॉक',
  },
  tabTokenBooking: {
    en: 'Schedule & Smart Token',
    kn: 'ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಟೋಕನ್',
    hi: 'समय सारणी और स्मार्ट टोकन',
  },
  tabHistory: {
    en: 'History & Tokens',
    kn: 'ವಿತರಣೆ ಮತ್ತು ಟೋಕನ್ ಇತಿಹಾಸ',
    hi: 'इतिहास और टोकन रिकॉर्ड',
  },
  tabFeedback: {
    en: 'Ratings & Feedback',
    kn: 'ರೇಟಿಂಗ್ ಮತ್ತು ದೂರುಗಳು',
    hi: 'रेटिंग और प्रतिक्रिया',
  },
  // Shop Owner tabs
  tabAssignedStock: {
    en: 'Assigned & Shop Stock',
    kn: 'ಹಂಚಿಕೆ ಮತ್ತು ಅಂಗಡಿ ದಾಸ್ತಾನು',
    hi: 'आवंटित और दुकान स्टॉक',
  },
  tabDistribute: {
    en: 'Distribute Ration',
    kn: 'ರೇಷನ್ ವಿತರಿಸಿ',
    hi: 'राशन वितरण',
  },
  tabCorrections: {
    en: 'Correction Requests',
    kn: 'ತಿದ್ದುಪಡಿ ವಿನಂತಿಗಳು',
    hi: 'सुधार अनुरोध',
  },
  tabShopScheduleQueue: {
    en: 'Schedule & Smart Tokens',
    kn: 'ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಟೋಕನ್ ಸರದಿ',
    hi: 'समय सारणी और स्मार्ट टोकन',
  },
  tabMonthlyReport: {
    en: 'Monthly Reports',
    kn: 'ತಿಂಗಳ ವರದಿಗಳು',
    hi: 'मासिक रिपोर्ट',
  },
  // Admin tabs
  tabAdminOverview: { en: 'Overview', kn: 'ಸಾರಾಂಶ', hi: 'अवलोकन' },
  tabAdminLocations: { en: 'Districts & Villages', kn: 'ಜಿಲ್ಲೆ ಮತ್ತು ಗ್ರಾಮಗಳು', hi: 'जिले और गाँव' },
  tabAdminShops: { en: 'Ration Shops', kn: 'ರೇಷನ್ ಅಂಗಡಿಗಳು', hi: 'राशन की दुकानें' },
  tabAdminBeneficiaries: { en: 'Beneficiaries', kn: 'ಫಲಾನುಭವಿಗಳು', hi: 'लाभार्थी' },
  tabAdminStock: { en: 'Immutable Stock', kn: 'ಬದಲಾಯಿಸಲಾಗದ ದಾಸ್ತಾನು', hi: 'लॉक किया स्टॉक' },
  tabAdminCorrections: { en: 'Stock Corrections', kn: 'ದಾಸ್ತಾನು ತಿದ್ದುಪಡಿ', hi: 'स्टॉक सुधार' },
  tabAdminSchedules: { en: 'Schedules', kn: 'ವೇಳಾಪಟ್ಟಿ', hi: 'समय सारणी' },
  tabAdminTokens: { en: 'Token & Queue Monitor', kn: 'ಟೋಕನ್ ಮತ್ತು ಸರದಿ', hi: 'टोकन और कतार निगरानी' },
  tabAdminReports: { en: 'Reports', kn: 'ವರದಿಗಳು', hi: 'रिपोर्ट' },
  tabAdminFeedback: { en: 'Feedback & Ratings', kn: 'ದೂರು ಮತ್ತು ರೇಟಿಂಗ್', hi: 'प्रतिक्रिया और रेटिंग' },

  // Smart Token & Queue Messages
  bookTokenTitle: {
    en: 'Smart Online Token Booking',
    kn: 'ಸ್ಮಾರ್ಟ್ ಆನ್‌ಲೈನ್ ಟೋಕನ್ ಬುಕಿಂಗ್',
    hi: 'स्मार्ट ऑनलाइन टोकन बुकिंग',
  },
  bookTokenSub: {
    en: 'Select an open distribution date & time slot to reserve your unique token and skip long queues.',
    kn: 'ಉದ್ದನೆಯ ಸರದಿಯನ್ನು ತಪ್ಪಿಸಲು ಲಭ್ಯವಿರುವ ದಿನಾಂಕ ಮತ್ತು ಸಮಯದ ಸ್ಲಾಟ್ ಆಯ್ಕೆ ಮಾಡಿ ಟೋಕನ್ ಪಡೆಯಿರಿ.',
    hi: 'लंबी कतारों से बचने के लिए उपलब्ध तिथि और समय स्लॉट चुनकर अपना टोकन बुक करें।',
  },
  selectSlotBtn: {
    en: 'Book Token for Slot',
    kn: 'ಈ ಸಮಯಕ್ಕೆ ಟೋಕನ್ ಬುಕ್ ಮಾಡಿ',
    hi: 'स्लॉट के लिए टोकन बुक करें',
  },
  cancelTokenBtn: {
    en: 'Cancel Token',
    kn: 'ಟೋಕನ್ ರದ್ದುಗೊಳಿಸಿ',
    hi: 'टोकन रद्द करें',
  },
  slotFullLabel: {
    en: 'Slot Full',
    kn: 'ಸ್ಲಾಟ್ ಭರ್ತಿಯಾಗಿದೆ',
    hi: 'स्लॉट भरा है',
  },
  yourActiveToken: {
    en: 'Your Confirmed Token',
    kn: 'ನಿಮ್ಮ ದೃಢೀಕೃತ ಟೋಕನ್',
    hi: 'आपका पक्का टोकन',
  },
  peopleAheadLabel: {
    en: 'People Ahead',
    kn: 'ಮುಂದಿರುವ ಜನರು',
    hi: 'आगे प्रतीक्षारत लोग',
  },
  estimatedWaitLabel: {
    en: 'Estimated Wait Time',
    kn: 'ಅಂದಾಜು ಕಾಯುವ ಸಮಯ',
    hi: 'अनुमानित प्रतीक्षा समय',
  },
  currentlyServingLabel: {
    en: 'Currently Serving',
    kn: 'ಪ್ರಸ್ತುತ ಸೇವೆ',
    hi: 'वर्तमान में चल रहा टोकन',
  },
  waitingQueueLabel: {
    en: 'Waiting in Queue',
    kn: 'ಸರದಿಯಲ್ಲಿ ಕಾಯುತ್ತಿರುವವರು',
    hi: 'कतार में प्रतीक्षा',
  },
  completedTokensLabel: {
    en: 'Completed Tokens',
    kn: 'ಪೂರ್ಣಗೊಂಡ ಟೋಕನ್‌ಗಳು',
    hi: 'पूर्ण टोकन',
  },
  notificationsTitle: {
    en: 'Shop Notices & Queue Alerts',
    kn: 'ಅಂಗಡಿ ಸೂಚನೆಗಳು ಮತ್ತು ಸರದಿ ಎಚ್ಚರಿಕೆಗಳು',
    hi: 'दुकान सूचनाएं और कतार अलर्ट',
  },
  markAllRead: {
    en: 'Mark Read',
    kn: 'ಓದಿದ್ದೇವೆ',
    hi: 'पढ़ा हुआ चिह्नित करें',
  },
  crowdAdvisoryLabel: {
    en: 'The ration shop is currently crowded. Please follow your token timing.',
    kn: 'ರೇಷನ್ ಅಂಗಡಿಯಲ್ಲಿ ಸದ್ಯ ಜನಸಂದಣಿ ಇದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಟೋಕನ್ ಸಮಯವನ್ನು ಅನುಸರಿಸಿ.',
    hi: 'राशन की दुकान पर अभी भीड़ है। कृपया अपने टोकन के समय का पालन करें।',
  },
  tokenNotCalledMsg: {
    en: 'Your token is not yet called. Please arrive at your scheduled time.',
    kn: 'ನಿಮ್ಮ ಟೋಕನ್ ಇನ್ನೂ ಕರೆಯಲಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಗದಿತ ಸಮಯಕ್ಕೆ ಬನ್ನಿ.',
    hi: 'आपका टोकन अभी नहीं बुलाया गया है। कृपया अपने निर्धारित समय पर आएं।',
  },
  turnApproachingMsg: {
    en: 'Your turn is approaching.',
    kn: 'ನಿಮ್ಮ ಸರದಿ ಹತ್ತಿರ ಬರುತ್ತಿದೆ.',
    hi: 'आपकी बारी आने वाली है।',
  },
  yourTurnNowMsg: {
    en: 'Your turn is active now. Please proceed to the counter with your ration card.',
    kn: 'ಈಗ ನಿಮ್ಮ ಸರದಿ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ರೇಷನ್ ಕಾರ್ಡ್‌ನೊಂದಿಗೆ ಕೌಂಟರ್‌ಗೆ ಬನ್ನಿ.',
    hi: 'अब आपकी बारी है। कृपया अपने राशन कार्ड के साथ काउंटर पर जाएं।',
  },
  // Feedback & Multi-ratings
  overallRatingLabel: {
    en: 'Overall Ration Experience',
    kn: 'ಒಟ್ಟಾರೆ ರೇಷನ್ ಅನುಭವ',
    hi: 'समग्र राशन अनुभव',
  },
  serviceRatingLabel: {
    en: 'Shop Service & Staff Rating',
    kn: 'ಅಂಗಡಿ ಸೇವೆ ಮತ್ತು ಸಿಬ್ಬಂದಿ ರೇಟಿಂಗ್',
    hi: 'दुकान सेवा और स्टाफ रेटिंग',
  },
  queueRatingLabel: {
    en: 'Queue & Token Management Rating',
    kn: 'ಸರದಿ ಮತ್ತು ಟೋಕನ್ ನಿರ್ವಹಣೆ ರೇಟಿಂಗ್',
    hi: 'कतार और टोकन प्रबंधन रेटिंग',
  },
  reviewLockedNotice: {
    en: 'Distribution ratings unlock automatically after your shop marks at least one monthly ration delivery as Received. Complaints can be submitted anytime.',
    kn: 'ನಿಮ್ಮ ಅಂಗಡಿ ಕನಿಷ್ಠ ಒಂದು ತಿಂಗಳ ರೇಷನ್ ವಿತರಣೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿದ ನಂತರವೇ ರೇಟಿಂಗ್ ಸಲ್ಲಿಸಬಹುದು. ದೂರುಗಳನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಸಲ್ಲಿಸಬಹುದು.',
    hi: 'दुकान द्वारा कम से कम एक मासिक राशन वितरण "प्राप्त" चिह्नित करने के बाद ही रेटिंग अनलॉक होती है। शिकायत कभी भी दर्ज की जा सकती है।',
  },
  // Monthly report labels
  reportTitle: {
    en: 'Monthly Ration Delivery & Token Report',
    kn: 'ತಿಂಗಳ ರೇಷನ್ ವಿತರಣೆ ಮತ್ತು ಟೋಕನ್ ವರದಿ',
    hi: 'मासिक राशन वितरण और टोकन रिपोर्ट',
  },
  totalRegisteredCustomers: {
    en: 'Total Registered Cards',
    kn: 'ಒಟ್ಟು ನೋಂದಾಯಿತ ಕಾರ್ಡ್‌ಗಳು',
    hi: 'कुल पंजीकृत कार्ड',
  },
  receivedCustomers: {
    en: 'Ration Received',
    kn: 'ರೇಷನ್ ಪಡೆದವರು',
    hi: 'राशन प्राप्त',
  },
  notReceivedCustomers: {
    en: 'Not Received / Pending',
    kn: 'ಪಡೆಯದವರು / ಬಾಕಿ',
    hi: 'प्राप्त नहीं / शेष',
  },
  cancelledTokensLabel: {
    en: 'Cancelled Tokens',
    kn: 'ರದ್ದಾದ ಟೋಕನ್‌ಗಳು',
    hi: 'रद्द टोकन',
  },
  publishScheduleTitle: {
    en: 'Publish Monthly Distribution Schedule & Time Slots',
    kn: 'ತಿಂಗಳ ರೇಷನ್ ವಿತರಣಾ ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಸಮಯ ಪ್ರಕಟಿಸಿ',
    hi: 'मासिक वितरण समय सारणी और स्लॉट प्रकाशित करें',
  },
  publishScheduleBtn: {
    en: 'Publish Schedule & Notify Customers',
    kn: 'ವೇಳಾಪಟ್ಟಿ ಪ್ರಕಟಿಸಿ ಮತ್ತು ಗ್ರಾಹಕರಿಗೆ ತಿಳಿಸಿ',
    hi: 'समय सारणी प्रकाशित करें और ग्राहकों को सूचित करें',
  },
  readOnlyNotice: {
    en: 'Read-Only Stock Protection Active',
    kn: 'ದಾಸ್ತಾನು ತಿದ್ದುಪಡಿ ರಕ್ಷಣೆ ಸಕ್ರಿಯವಾಗಿದೆ',
    hi: 'स्टॉक रीड-ओनली सुरक्षा सक्रिय',
  },
  govStatusDisconnected: {
    en: 'Government Data Connection Not Available — Showing Separately Labelled Demonstration Data',
    kn: 'ಸರ್ಕಾರಿ ಡೇಟಾ ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ — ಪ್ರತ್ಯೇಕವಾಗಿ ಗುರುತಿಸಿದ ಪ್ರದರ್ಶನ ಡೇಟಾ ತೋರಿಸಲಾಗುತ್ತಿದೆ',
    hi: 'सरकारी डेटा कनेक्शन उपलब्ध नहीं है — अलग से चिह्नित डेमो डेटा दिखाया जा रहा है',
  },
  govStatusConnected: {
    en: 'Official Karnataka Food & Civil Supplies Feed Connected',
    kn: 'ಕರ್ನಾಟಕ ಆಹಾರ ಮತ್ತು ನಾಗರಿಕ ಸರಬರಾಜು ಅಧಿಕೃತ ಸಂಪರ್ಕ ಸಕ್ರಿಯವಾಗಿದೆ',
    hi: 'आधिकारिक कर्नाटक खाद्य एवं नागरिक आपूर्ति फ़ीड जुड़ा हुआ है',
  },
  talukLabel: {
    en: 'Taluk',
    kn: 'ತಾಲೂಕು',
    hi: 'तालुक',
  },
  tabAdminOfficialForward: {
    en: 'Official Gov Sync & Forward',
    kn: 'ಸರ್ಕಾರಿ ಸಿಂಕ್ ಮತ್ತು ಫಾರ್ವರ್ಡ್',
    hi: 'सरकारी सिंक और फॉरवर्ड',
  },
  tabAdminAuditLogs: {
    en: 'Security & Audit Logs',
    kn: 'ಭದ್ರತೆ ಮತ್ತು ಆಡಿಟ್ ದಾಖಲೆಗಳು',
    hi: 'सुरक्षा और ऑडिट लॉग',
  },
  tabShopOfficialNotices: {
    en: 'Official Notices & Forward',
    kn: 'ಅಧಿಕೃತ ಸೂಚನೆಗಳು ಮತ್ತು ಫಾರ್ವರ್ಡ್',
    hi: 'आधिकारिक सूचनाएं और फॉरवर्ड',
  },
  syncGovApiBtn: {
    en: 'Sync Official Gov API',
    kn: 'ಅಧಿಕೃತ ಸರ್ಕಾರಿ API ಸಿಂಕ್ ಮಾಡಿ',
    hi: 'आधिकारिक सरकारी API सिंक करें',
  },
  forwardToShopBtn: {
    en: 'Forward to Shop Owner',
    kn: 'ಅಂಗಡಿ ಮಾಲೀಕರಿಗೆ ಕಳುಹಿಸಿ',
    hi: 'दुकान मालिक को फॉरवर्ड करें',
  },
  forwardToCustomersBtn: {
    en: 'Forward Exact Details to Shop Customers',
    kn: 'ಗ್ರಾಹಕರಿಗೆ ನಿಖರ ವಿವರಗಳನ್ನು ಕಳುಹಿಸಿ',
    hi: 'ग्राहकों को सटीक विवरण फॉरवर्ड करें',
  },
  officialScheduleReadOnlyNotice: {
    en: 'Official distribution dates, start/closing timings, quantities, and announcements come strictly from Official Gov API sync and Admin forwarding (Read-Only / No Edit / No Delete).',
    kn: 'ಅಧಿಕೃತ ವಿತರಣಾ ದಿನಾಂಕ, ಸಮಯ, ಪ್ರಮಾಣ ಮತ್ತು ಪ್ರಕಟಣೆಗಳು ಸರ್ಕಾರಿ API ಮತ್ತು ಆಡಳಿತ ರವಾನೆಯಿಂದ ಮಾತ್ರ ಬರುತ್ತವೆ (ತಿದ್ದುಪಡಿ ಅಥವಾ ಅಳಿಸುವಿಕೆ ಇಲ್ಲ).',
    hi: 'आधिकारिक वितरण तिथि, समय, मात्रा और घोषणाएं केवल सरकारी API सिंक और एडमिन फॉरवर्डिंग से आती हैं (बदलाव या हटाना वर्जित)।',
  },
  maskedCardLabel: {
    en: 'Masked Ration Card',
    kn: 'ರಕ್ಷಿತ ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ',
    hi: 'सुरक्षित राशन कार्ड नंबर',
  },
  deliveryStatusLabel: {
    en: 'Delivery & Read Status',
    kn: 'ವಿತರಣೆ ಮತ್ತು ಓದಿದ ಸ್ಥಿತಿ',
    hi: 'वितरण और पठन स्थिति',
  },
} as const satisfies Record<string, DictEntry>;

export type TranslationKey = keyof typeof TRANSLATIONS;

export function t(lang: LangCode, key: TranslationKey): string {
  return TRANSLATIONS[key][lang] || TRANSLATIONS[key].en;
}
