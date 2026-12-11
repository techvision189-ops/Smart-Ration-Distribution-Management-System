import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Ticket,
  UserCheck,
  Users,
  Wheat,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { AuthUser, GovConnectionStatus, OfficialDistributionRecord } from '../types';
import { GovStatusBanner } from './GovStatusBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';
const JOWAR_IMG = '/src/assets/images/commodity_jowar_1796812990349.jpg';
const FAMILY_HERO_IMG = '/src/assets/images/customer_login_3d_family_1796954025473.jpg';

type CustomerTab =
  | 'overview'
  | 'schedule'
  | 'availability'
  | 'history'
  | 'notifications'
  | 'profile'
  | 'feedback';

interface CustomerDashboardProps {
  token: string;
  user: AuthUser;
  onLogout: () => void;
}

interface CommodityBreakdown {
  commodity: string;
  shopAllocated: number;
  shopRemaining: number;
  eligibleQuota: number;
  received: number;
  remainingEligible: number;
}

interface TimeSlotItem {
  id: number;
  schedule_id: number;
  shop_id: number;
  month_year: string;
  distribution_date: string;
  start_time: string;
  end_time: string;
  slot_label: string;
  max_tokens: number;
  booked_count: number;
  remaining_slots: number;
  status: 'Open' | 'Full' | 'Closed';
  schedule_status: string;
  schedule_announcement: string;
}

interface TokenBookingItem {
  id: number;
  token_code: string;
  token_number: number;
  shop_id: number;
  slot_id: number;
  month_year: string;
  booking_date: string;
  status: 'Booked' | 'Waiting' | 'Your Turn' | 'Completed' | 'Cancelled';
  people_ahead: number;
  estimated_wait_mins: number;
  cancelled_reason: string;
  created_at: string;
  distribution_date: string;
  slot_label: string;
  shop_code: string;
  shop_name: string;
  shop_address: string;
}

interface CustomerNotification {
  id: number;
  notif_type: 'schedule' | 'queue' | 'crowd' | 'token' | 'official_update' | 'forward';
  title: string;
  message: string;
  is_read: number;
  created_at: string;
  version_number?: number | null;
  gov_source_ref?: string | null;
  verification_status?: 'Verified' | 'Demonstration' | null;
}

interface CustomerDashboardData {
  currentMonth: string;
  today: string;
  govConnection: GovConnectionStatus;
  profile: {
    id: number;
    ration_card_no: string;
    card_type: 'AAY' | 'BPL' | 'APL';
    family_members: number;
    monthly_rice_kg: number;
    monthly_wheat_kg: number;
    monthly_jowar_kg: number;
    monthly_ragi_kg: number;
    monthly_sugar_kg: number;
    status: string;
    full_name: string;
    email: string;
    phone: string;
    district_name: string;
    taluk_name?: string;
    village_name: string;
    pincode: string;
    shop_code: string;
    shop_name: string;
    shop_address: string;
  };
  latestOfficialRecord?: (OfficialDistributionRecord & { customer_delivered_at?: string | null }) | null;
  unreadNotificationsCount?: number;
  shopStock: {
    month_year: string;
    allocated_rice_kg: number;
    allocated_wheat_kg: number;
    allocated_jowar_kg: number;
    allocated_ragi_kg: number;
    allocated_sugar_kg: number;
    distributed_rice_kg: number;
    distributed_wheat_kg: number;
    distributed_jowar_kg: number;
    distributed_ragi_kg: number;
    distributed_sugar_kg: number;
    remaining_rice_kg: number;
    remaining_wheat_kg: number;
    remaining_jowar_kg: number;
    remaining_ragi_kg: number;
    remaining_sugar_kg: number;
    updated_at: string | null;
  };
  rationStatus: 'Available' | 'Partially Distributed' | 'Fully Distributed';
  entitlementSummary: CommodityBreakdown[];
  hasReceivedRation: boolean;
  schedules: Array<{
    id: number;
    distribution_date: string;
    time_slot: string;
    status: string;
    notes: string;
    announcement?: string;
    published_by_name?: string;
  }>;
  timeSlots: TimeSlotItem[];
  myBookings: TokenBookingItem[];
  activeBooking: TokenBookingItem | null;
  liveQueue: {
    currently_serving_token: string | null;
    waiting_count: number;
    completed_count: number;
    is_crowded: boolean;
    crowd_message: string;
    avg_service_mins: number;
    advisories: Array<{ code: 'not_called' | 'approaching' | 'your_turn' | 'crowded'; message: string }>;
  };
  notifications: CustomerNotification[];
  history: Array<{
    id: number;
    month_year: string;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    status: string;
    remarks: string;
    distributed_at: string;
    shop_code: string;
    shop_name: string;
  }>;
  feedback: Array<{
    id: number;
    feedback_type: 'Feedback' | 'Complaint';
    rating: number;
    service_rating: number;
    queue_rating: number;
    category: string;
    subject: string;
    message: string;
    status: 'Open' | 'In Review' | 'Resolved';
    admin_response: string;
    created_at: string;
  }>;
}

interface ShopAvailabilityRow {
  shop_id: number;
  shop_code: string;
  shop_name: string;
  address: string;
  district_id: number;
  district_name: string;
  taluk_name?: string;
  village_name: string;
  verification_status?: string | null;
  allocated_rice_kg: number;
  allocated_wheat_kg: number;
  allocated_jowar_kg: number;
  allocated_ragi_kg: number;
  allocated_sugar_kg: number;
  remaining_rice_kg: number;
  remaining_wheat_kg: number;
  remaining_jowar_kg: number;
  remaining_ragi_kg: number;
  remaining_sugar_kg: number;
  updated_at: string | null;
  next_date: string | null;
  next_slot: string | null;
}

export function CustomerDashboard({ token, user, onLogout }: CustomerDashboardProps) {
  const { lang, tr } = useLanguage();
  const [tab, setTab] = useState<CustomerTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [availability, setAvailability] = useState<ShopAvailabilityRow[]>([]);
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [selectedSlotDate, setSelectedSlotDate] = useState<string>('All');

  const [fbType, setFbType] = useState<'Feedback' | 'Complaint'>('Feedback');
  const [fbRating, setFbRating] = useState<number>(5);
  const [fbServiceRating, setFbServiceRating] = useState<number>(5);
  const [fbQueueRating, setFbQueueRating] = useState<number>(5);
  const [fbCategory, setFbCategory] = useState('Stock Availability');
  const [fbSubject, setFbSubject] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const [smsPopup, setSmsPopup] = useState<{ title: string; body: string; time: string } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [dash, avail] = await Promise.all([
        apiFetch<CustomerDashboardData>('/api/customer/dashboard', { token }),
        apiFetch<{ shops: ShopAvailabilityRow[] }>('/api/customer/availability', { token }),
      ]);
      setData(dash);
      setAvailability(avail.shops);
      if (!dash.hasReceivedRation) {
        setFbType('Complaint');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load beneficiary data.');
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const districtsList = useMemo(() => {
    const names = Array.from(new Set(availability.map((s) => s.district_name)));
    return ['All', ...names];
  }, [availability]);

  const filteredAvailability = useMemo(() => {
    if (districtFilter === 'All') return availability;
    return availability.filter((s) => s.district_name === districtFilter);
  }, [availability, districtFilter]);

  const slotDates = useMemo(() => {
    if (!data) return ['All'];
    const dates = Array.from(new Set(data.timeSlots.map((s) => s.distribution_date)));
    return ['All', ...dates];
  }, [data]);

  const filteredTimeSlots = useMemo(() => {
    if (!data) return [];
    if (selectedSlotDate === 'All') return data.timeSlots;
    return data.timeSlots.filter((s) => s.distribution_date === selectedSlotDate);
  }, [data, selectedSlotDate]);

  const unreadNotifications = useMemo(
    () => (data ? data.notifications.filter((n) => n.is_read === 0).length : 0),
    [data]
  );

  async function handleBookSlot(slotId: number) {
    setError('');
    setBanner('');
    setSmsPopup(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ booking: { token_code: string; booking_date: string } }>('/api/customer/tokens/book', {
        method: 'POST',
        token,
        body: { slotId },
      });
      setBanner(
        lang === 'kn'
          ? `ಟೋಕನ್ ${res.booking.token_code} (${res.booking.booking_date}) ದೃಢೀಕರಿಸಲಾಗಿದೆ.`
          : lang === 'hi'
            ? `टोकन ${res.booking.token_code} (${res.booking.booking_date}) सफलतापूर्वक बुक हो गया।`
            : `Smart Token ${res.booking.token_code} confirmed for ${res.booking.booking_date}.`
      );
      setSmsPopup({
        title: 'Govt of Karnataka FCS - SMS & WhatsApp Alert Received',
        body: `Smart Token Confirmed: ${res.booking.token_code} for ${res.booking.booking_date}. Please present this SMS token at your Fair Price Shop queue.`,
        time: new Date().toLocaleTimeString(),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book token.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelToken(bookingId: number) {
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/customer/tokens/${bookingId}/cancel`, {
        method: 'POST',
        token,
        body: { reason: 'Cancelled before scheduled time slot' },
      });
      setBanner(
        lang === 'kn'
          ? 'ಟೋಕನ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ನೀವು ಈಗ ಬೇರೆ ಸಮಯವನ್ನು ಬುಕ್ ಮಾಡಬಹುದು.'
          : lang === 'hi'
            ? 'टोकन रद्द कर दिया गया। अब आप दूसरा उपलब्ध स्लॉट चुन सकते हैं।'
            : 'Token booking cancelled. You may now select another open time slot.'
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel token.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkNotificationsRead(notificationId?: number) {
    try {
      await apiFetch('/api/customer/notifications/read', {
        method: 'PATCH',
        token,
        body: notificationId ? { notificationId } : {},
      });
      await loadAll();
    } catch {
      // ignore non-fatal read error
    }
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      await apiFetch('/api/customer/feedback', {
        method: 'POST',
        token,
        body: {
          feedbackType: fbType,
          rating: fbRating,
          serviceRating: fbServiceRating,
          queueRating: fbQueueRating,
          category: fbCategory,
          subject: fbSubject,
          message: fbMessage,
        },
      });
      setFbSubject('');
      setFbMessage('');
      setFbRating(5);
      setFbServiceRating(5);
      setFbQueueRating(5);
      setBanner(
        lang === 'kn'
          ? 'ನಿಮ್ಮ ರೇಟಿಂಗ್ ಮತ್ತು ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ.'
          : lang === 'hi'
            ? 'आपकी रेटिंग और प्रतिक्रिया सफलतापूर्वक जमा कर दी गई है।'
            : 'Your multi-category rating and feedback have been submitted.'
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  const navItems: Array<{
    id: CustomerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: tr('tabMyRation'), icon: LayoutDashboard },
    { id: 'schedule', label: tr('tabTokenBooking'), icon: Ticket },
    { id: 'availability', label: tr('tabShopStock'), icon: Store },
    { id: 'history', label: tr('tabHistory'), icon: History },
    { id: 'notifications', label: tr('notificationsTitle'), icon: Bell, badge: unreadNotifications },
    { id: 'profile', label: 'Profile', icon: UserCheck },
    { id: 'feedback', label: tr('tabFeedback'), icon: MessageSquare },
  ];

  const overviewVoiceText = useMemo(() => {
    if (!data) return '';
    if (lang === 'kn') {
      return `ನಮಸ್ಕಾರ ${data.profile.full_name}. ನಿಮ್ಮ ${data.profile.card_type} ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ${data.profile.ration_card_no}. ಈ ತಿಂಗಳ ನಿಮ್ಮ ರೇಷನ್ ಕೋಟಾ: ಅಕ್ಕಿ ${data.profile.monthly_rice_kg} ಕೆಜಿ, ಗೋಧಿ ${data.profile.monthly_wheat_kg} ಕೆಜಿ, ಜೋಳ ${data.profile.monthly_jowar_kg} ಕೆಜಿ, ರಾಗಿ ${data.profile.monthly_ragi_kg} ಕೆಜಿ ಮತ್ತು ಸಕ್ಕರೆ ${data.profile.monthly_sugar_kg} ಕೆಜಿ. ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ: ${data.rationStatus}.`;
    }
    if (lang === 'hi') {
      return `नमस्ते ${data.profile.full_name}। आपका ${data.profile.card_type} राशन कार्ड नंबर ${data.profile.ration_card_no} है। इस महीने आपका कोटा है: चावल ${data.profile.monthly_rice_kg} किलो, गेहूं ${data.profile.monthly_wheat_kg} किलो, ज्वार ${data.profile.monthly_jowar_kg} किलो, रागी ${data.profile.monthly_ragi_kg} किलो और चीनी ${data.profile.monthly_sugar_kg} किलो।`;
    }
    return `Hello ${data.profile.full_name}. Your ${data.profile.card_type} card ${data.profile.ration_card_no} is linked to ${data.profile.shop_name}. Your monthly quota is ${data.profile.monthly_rice_kg} kg rice, ${data.profile.monthly_wheat_kg} kg wheat, ${data.profile.monthly_jowar_kg} kg jowar, ${data.profile.monthly_ragi_kg} kg ragi, and ${data.profile.monthly_sugar_kg} kg sugar. Monthly status is ${data.rationStatus}.`;
  }, [data, lang]);

  const tokenVoiceText = useMemo(() => {
    if (!data) return '';
    const active = data.activeBooking;
    const sched = data.schedules[0];
    if (lang === 'kn') {
      const tokenPart = active
        ? `ನಿಮ್ಮ ಸಕ್ರಿಯ ಟೋಕನ್ ${active.token_code}. ಸ್ಥಿತಿ ${active.status}. ನಿಮ್ಮ ಮುಂದೆ ${active.people_ahead} ಜನರು ಇದ್ದಾರೆ. ಅಂದಾಜು ಕಾಯುವ ಸಮಯ ${active.estimated_wait_mins} ನಿಮಿಷಗಳು.`
        : 'ನೀವು ಇನ್ನೂ ಟೋಕನ್ ಬುಕ್ ಮಾಡಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಲಭ್ಯವಿರುವ ದಿನಾಂಕ ಮತ್ತು ಸಮಯದ ಸ್ಲಾಟ್ ಆಯ್ಕೆ ಮಾಡಿ ಟೋಕನ್ ಬುಕ್ ಮಾಡಿ.';
      const crowdPart = data.liveQueue.is_crowded ? tr('crowdAdvisoryLabel') : '';
      return `${tokenPart} ${sched ? `ಮುಂದಿನ ವಿತರಣಾ ದಿನಾಂಕ ${sched.distribution_date}, ಸಮಯ ${sched.time_slot}.` : ''} ${crowdPart}`;
    }
    if (lang === 'hi') {
      const tokenPart = active
        ? `आपका सक्रिय टोकन ${active.token_code} है। स्थिति ${active.status} है। आपके आगे ${active.people_ahead} लोग हैं। अनुमानित प्रतीक्षा समय ${active.estimated_wait_mins} मिनट है।`
        : 'आपने अभी तक टोकन बुक नहीं किया है। कृपया नीचे उपलब्ध तिथि और समय स्लॉट चुनकर टोकन बुक करें।';
      const crowdPart = data.liveQueue.is_crowded ? tr('crowdAdvisoryLabel') : '';
      return `${tokenPart} ${sched ? `अगली वितरण तिथि ${sched.distribution_date}, समय ${sched.time_slot} है।` : ''} ${crowdPart}`;
    }
    const tokenPart = active
      ? `Your active token is ${active.token_code}. Current status is ${active.status}. There are ${active.people_ahead} people ahead of you, with an estimated wait time of ${active.estimated_wait_mins} minutes.`
      : 'You do not have an active token yet. Select an open distribution date and time slot below to reserve your token number.';
    const crowdPart = data.liveQueue.is_crowded ? tr('crowdAdvisoryLabel') : '';
    return `${tokenPart} ${sched ? `Next scheduled window is ${sched.distribution_date}, ${sched.time_slot}.` : ''} ${crowdPart}`;
  }, [data, lang, tr]);

  const translateAdvisory = (code: string, fallback: string) => {
    if (code === 'not_called') return tr('tokenNotCalledMsg');
    if (code === 'approaching') return tr('turnApproachingMsg');
    if (code === 'your_turn') return tr('yourTurnNowMsg');
    if (code === 'crowded') return tr('crowdAdvisoryLabel');
    return fallback;
  };

  const fiveCommodities = useMemo(() => {
    if (!data) return [];
    const lookup = (name: string) =>
      data.entitlementSummary.find((c) => c.commodity.toLowerCase().includes(name.toLowerCase()));
    return [
      {
        key: 'Rice',
        label: tr('riceLabel'),
        quota: data.profile.monthly_rice_kg,
        available: data.shopStock.remaining_rice_kg,
        received: lookup('Rice')?.received ?? 0,
        remainingEligible: lookup('Rice')?.remainingEligible ?? data.profile.monthly_rice_kg,
        img: RICE_IMG,
        badge: 'Staple Grain',
      },
      {
        key: 'Wheat',
        label: tr('wheatLabel'),
        quota: data.profile.monthly_wheat_kg,
        available: data.shopStock.remaining_wheat_kg,
        received: lookup('Wheat')?.received ?? 0,
        remainingEligible: lookup('Wheat')?.remainingEligible ?? data.profile.monthly_wheat_kg,
        img: WHEAT_IMG,
        badge: 'Fortified Grain',
      },
      {
        key: 'Jowar',
        label: tr('jowarLabel'),
        quota: data.profile.monthly_jowar_kg,
        available: data.shopStock.remaining_jowar_kg,
        received: lookup('Jowar')?.received ?? 0,
        remainingEligible: lookup('Jowar')?.remainingEligible ?? data.profile.monthly_jowar_kg,
        img: JOWAR_IMG,
        badge: 'Millet Reserve',
      },
      {
        key: 'Ragi',
        label: 'Ragi (Finger Millet)',
        quota: data.profile.monthly_ragi_kg,
        available: data.shopStock.remaining_ragi_kg,
        received: lookup('Ragi')?.received ?? 0,
        remainingEligible: lookup('Ragi')?.remainingEligible ?? data.profile.monthly_ragi_kg,
        img: null as string | null,
        badge: 'Nutri-Millet',
      },
      {
        key: 'Sugar',
        label: 'Refined Sugar',
        quota: data.profile.monthly_sugar_kg,
        available: data.shopStock.remaining_sugar_kg,
        received: lookup('Sugar')?.received ?? 0,
        remainingEligible: lookup('Sugar')?.remainingEligible ?? data.profile.monthly_sugar_kg,
        img: null as string | null,
        badge: 'Essential Item',
      },
    ];
  }, [data, tr]);

  const currentCustomerName = data?.profile.full_name || user.full_name;
  const currentCardNo = data?.profile.ration_card_no || user.ration_card_no || '—';
  const rawCustomerId = data?.profile.id || user.beneficiary_id || null;
  const formattedCustomerId = rawCustomerId ? `CUST-${String(rawCustomerId).padStart(4, '0')}` : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071b14] via-[#0d2820] to-[#04110c] text-[#fffdf5] flex flex-col relative overflow-x-hidden">
      {/* Ambient 3D Lighting Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 right-1/4 w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[140px]" />
        <div className="absolute bottom-0 left-1/4 w-[480px] h-[480px] rounded-full bg-emerald-500/10 blur-[140px]" />
      </div>

      {/* Golden Top Accent Bar */}
      <div className="relative z-30 h-1.5 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_2px_12px_rgba(251,191,36,0.45)]" />

      <div className="relative z-10 flex-1 flex">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* 3D Dark Forest Green Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-[275px] bg-gradient-to-b from-[#081d16] via-[#0c261d] to-[#061510] text-[#fffdf5] flex flex-col border-r border-amber-400/20 shadow-[12px_0_40px_rgba(0,0,0,0.45)] transform transition-transform duration-300 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Crest */}
          <div className="p-5 border-b border-amber-400/20 flex items-center justify-between bg-[#061812]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-[#071b14] flex items-center justify-center shadow-[0_6px_18px_rgba(251,191,36,0.35)] shrink-0">
                <Wheat className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-[#fffdf5] text-sm tracking-tight truncate">
                  {tr('brandShort')}
                </p>
                <p className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider mt-0.5 truncate">
                  {tr('beneficiaryPortal')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden text-amber-200/80 hover:text-white p-1.5 rounded-lg bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3D Mini Ration Card Badge in Sidebar */}
          {data && (
            <div className="mx-3 mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-[#143c2f] to-[#0b251d] border border-amber-400/30 shadow-[0_12px_25px_rgba(0,0,0,0.35)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-amber-300 tracking-wide truncate">
                  {data.profile.ration_card_no}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 font-bold text-[10px]">
                  {data.profile.card_type}
                </span>
              </div>
              <p className="font-semibold text-[#fffdf5] truncate">{data.profile.full_name}</p>
              {formattedCustomerId && (
                <p className="font-mono text-[11px] font-bold text-amber-200/95">
                  Customer ID: {formattedCustomerId}
                </p>
              )}
              <p className="text-emerald-200/80 text-[11px]">
                {data.profile.family_members} Members · {data.profile.shop_code}
              </p>
              <p className="text-amber-100/70 text-[11px] truncate">
                {data.profile.district_name} · {data.profile.taluk_name || '-'}
              </p>
            </div>
          )}

          {/* Sidebar Navigation */}
          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto mt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 text-left ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 text-[#071b14] shadow-[0_10px_24px_rgba(251,191,36,0.3)] translate-x-0.5'
                      : 'text-emerald-100/85 hover:bg-[#143a2e]/80 hover:text-amber-200 border border-transparent hover:border-amber-400/20'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#071b14]' : 'text-amber-300'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums ${
                        active ? 'bg-[#071b14] text-amber-300' : 'bg-amber-400 text-[#071b14]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Footer / Logout */}
          <div className="p-4 border-t border-amber-400/20 bg-[#061711]/80 text-xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 font-bold shrink-0">
                {(currentCustomerName || 'C').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#fffdf5] truncate">{currentCustomerName}</p>
                <p className="text-emerald-200/70 truncate text-[11px]">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#1a4939] to-[#13382b] hover:from-red-700 hover:to-red-800 border border-amber-400/30 hover:border-red-400/50 text-[#fffdf5] font-semibold transition-all duration-200 shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-300" />
              <span>{tr('signOut')}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* 3D Top Bar */}
          <header className="sticky top-0 z-20 bg-[#0a231b]/90 backdrop-blur-xl border-b border-amber-400/25 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl border border-amber-400/30 bg-[#12372b] text-amber-300 hover:bg-[#1a4939]"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 hidden sm:block" />
                  <h1 className="font-display font-black tracking-wide text-base sm:text-xl text-[#fffdf5] truncate">
                    CUSTOMER DASHBOARD
                  </h1>
                </div>
                <div className="text-[11px] sm:text-xs text-emerald-200/80 flex items-center gap-1.5">
                  <span>{tr('roleCustomer')}</span>
                  <span className="text-amber-400/70">/</span>
                  <span className="font-semibold text-amber-300">
                    {navItems.find((n) => n.id === tab)?.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              {data && <SpeakButton text={tab === 'schedule' ? tokenVoiceText : overviewVoiceText} compact />}
              <LanguageSwitcher authToken={token} dark />
              {data && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#12372b] border border-amber-400/25 text-xs text-amber-200">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-mono font-semibold">{data.currentMonth}</span>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6 animate-fade-in">
            {/* 3D WELCOME SECTION */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12382b] via-[#0e2d22] to-[#081d16] border border-amber-400/35 p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
              <div className="absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-300 text-[11px] font-bold tracking-wider uppercase">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Welcome to Smart Ration Distribution Management System</span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#fffdf5] tracking-tight">
                      {currentCustomerName}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#fffdf5]/10 border border-amber-300/40 font-mono text-xs sm:text-sm font-bold text-amber-300">
                      <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                      {currentCardNo}
                    </span>
                    {formattedCustomerId && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-400/15 border border-emerald-300/35 font-mono text-xs font-bold text-emerald-200">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
                        {formattedCustomerId}
                      </span>
                    )}
                  </div>

                  {data && (
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-100/90">
                      <span className="inline-flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-amber-400" />
                        <strong className="text-[#fffdf5]">{data.profile.shop_code}</strong> — {data.profile.shop_name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        {data.profile.district_name} · {data.profile.taluk_name || '-'} · {data.profile.village_name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold border ${
                          data.rationStatus === 'Fully Distributed'
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                            : data.rationStatus === 'Partially Distributed'
                              ? 'bg-amber-400/20 border-amber-400/40 text-amber-200'
                              : 'bg-white/10 border-white/25 text-[#fffdf5]'
                        }`}
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        {data.currentMonth}: {data.rationStatus}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right-side Quick Visual Card */}
                <div className="lg:col-span-4 flex items-center gap-4 bg-[#071b14]/70 border border-amber-400/25 rounded-2xl p-3.5 shadow-inner backdrop-blur-md">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-amber-300/35 shrink-0 shadow-lg">
                    <ResilientImage
                      src={FAMILY_HERO_IMG}
                      alt="Smart Ration Beneficiary Portal"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Quick Actions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('schedule')}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] text-xs font-extrabold shadow-md hover:brightness-105 transition"
                      >
                        {data?.activeBooking ? `Token: ${data.activeBooking.token_code}` : 'Book Token'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('notifications')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#fffdf5] text-xs font-semibold border border-amber-400/30 transition"
                      >
                        Alerts ({unreadNotifications})
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Government Feed Status Banner */}
            {data && (
              <div className="rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.3)]">
                <GovStatusBanner govConnection={data.govConnection} />
              </div>
            )}

            {/* Status / Feedback Alerts */}
            {banner && (
              <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-400/40 text-xs sm:text-sm font-medium text-emerald-100 flex items-center gap-3 shadow-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{banner}</span>
              </div>
            )}
            {error && (
              <div className="p-4 rounded-2xl bg-red-950/90 border border-red-400/40 text-xs sm:text-sm font-medium text-red-100 flex items-center gap-3 shadow-lg">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Loading State */}
            {!data && !error && (
              <div className="rounded-3xl bg-[#0e2d22]/80 border border-amber-400/25 p-12 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                <p className="text-sm font-semibold text-amber-200">Loading your ration card & monthly quota...</p>
              </div>
            )}

            {/* ==================== TAB: OVERVIEW ==================== */}
            {tab === 'overview' && data && (
              <div className="space-y-6">
                {/* Row 1: MY RATION CARD (3D Digital Card) + LIVE TOKEN / QUICK SUMMARY */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* MY RATION CARD */}
                  <div className="lg:col-span-7 group bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#f1efe2] text-[#071b14] rounded-3xl border border-amber-300/70 p-6 shadow-[0_22px_50px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                    <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-amber-400/20 blur-2xl pointer-events-none" />
                    <div className="relative z-10 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-900/15">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0e3427] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-lg">
                            <CreditCard className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                              MY RATION CARD
                            </p>
                            <h3 className="text-lg font-display font-extrabold text-[#071b14]">
                              {data.profile.full_name}
                            </h3>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-[#0e3427] text-amber-300 font-mono text-xs font-bold shadow">
                            {data.profile.ration_card_no}
                          </span>
                          <span className="px-3 py-1 rounded-xl bg-amber-400 text-[#071b14] text-xs font-extrabold shadow">
                            {data.profile.card_type} Category
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                          <p className="text-slate-500 font-medium">Card Category</p>
                          <p className="font-display font-bold text-[#071b14] text-sm mt-0.5">
                            {data.profile.card_type} Household
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                          <p className="text-slate-500 font-medium flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-emerald-700" />
                            Family Members
                          </p>
                          <p className="font-mono font-bold text-[#071b14] text-sm mt-0.5">
                            {data.profile.family_members} Members
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                          <p className="text-slate-500 font-medium">Shop Code</p>
                          <p className="font-mono font-bold text-emerald-900 text-sm mt-0.5">
                            {data.profile.shop_code}
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                          <p className="text-slate-500 font-medium">Card Status</p>
                          <p className="font-bold text-emerald-700 text-sm mt-0.5">{data.profile.status}</p>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#0e3427]/5 border border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                            Assigned Fair Price Shop
                          </p>
                          <p className="font-display font-bold text-[#071b14] text-sm mt-0.5">
                            {data.profile.shop_code} — {data.profile.shop_name}
                          </p>
                          <p className="text-slate-600 mt-0.5">{data.profile.shop_address}</p>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-slate-500">Region</p>
                          <p className="font-semibold text-[#071b14]">
                            {data.profile.district_name} · {data.profile.taluk_name || '-'}
                          </p>
                          <p className="text-slate-600">
                            {data.profile.village_name} ({data.profile.pincode})
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: BOOK RATION TOKEN QUICK CARD + NOTIFICATIONS PREVIEW */}
                  <div className="lg:col-span-5 flex flex-col gap-5">
                    {/* Book Ration Token Summary Card */}
                    <div className="bg-gradient-to-br from-[#143c2f] to-[#0b261d] border border-amber-400/35 rounded-3xl p-5 shadow-[0_20px_45px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
                            <Ticket className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                              BOOK RATION TOKEN
                            </p>
                            <h3 className="font-display font-bold text-[#fffdf5] text-sm">
                              {data.profile.shop_code} Live Queue
                            </h3>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('schedule')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] text-xs font-extrabold shadow hover:brightness-105 transition"
                        >
                          <span>{data.activeBooking ? 'Manage' : tr('selectSlotBtn')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="p-2.5 rounded-xl bg-[#071b14]/70 border border-amber-400/20">
                          <p className="text-[10px] text-emerald-200/75">{tr('currentlyServingLabel')}</p>
                          <p className="font-mono font-bold text-amber-300 text-xs mt-1 truncate">
                            {data.liveQueue.currently_serving_token || '—'}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#071b14]/70 border border-amber-400/20">
                          <p className="text-[10px] text-emerald-200/75">{tr('waitingQueueLabel')}</p>
                          <p className="font-mono font-bold text-[#fffdf5] text-base mt-0.5 tabular-nums">
                            {data.liveQueue.waiting_count}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#071b14]/70 border border-amber-400/20">
                          <p className="text-[10px] text-emerald-200/75">{tr('completedTokensLabel')}</p>
                          <p className="font-mono font-bold text-emerald-300 text-base mt-0.5 tabular-nums">
                            {data.liveQueue.completed_count}
                          </p>
                        </div>
                      </div>

                      {data.activeBooking ? (
                        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <p className="text-emerald-200 font-semibold">{tr('yourActiveToken')}</p>
                            <p className="font-mono font-extrabold text-amber-300 text-base">
                              {data.activeBooking.token_code}
                            </p>
                            <p className="text-emerald-100/80 text-[11px]">
                              {data.activeBooking.distribution_date} · {data.activeBooking.slot_label}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#071b14] font-bold text-[11px]">
                              {data.activeBooking.status}
                            </span>
                            <p className="text-emerald-100/80 text-[11px] mt-1 font-mono">
                              Ahead: {data.activeBooking.people_ahead} (~{data.activeBooking.estimated_wait_mins}m)
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-emerald-100/80 bg-[#071b14]/60 border border-amber-400/20 rounded-xl p-3">
                          No active token booked for {data.currentMonth} yet. Open Book Ration Token to pick your slot.
                        </p>
                      )}
                    </div>

                    {/* Notifications Quick Card */}
                    <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/60 rounded-3xl p-5 shadow-[0_18px_40px_rgba(0,0,0,0.4)] hover:-translate-y-1 transition-all duration-300 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-emerald-800" />
                          <h3 className="font-display font-extrabold text-sm text-[#071b14]">
                            NOTIFICATIONS ({unreadNotifications} unread)
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('notifications')}
                          className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline"
                        >
                          Open Inbox
                        </button>
                      </div>
                      {data.notifications.slice(0, 2).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 rounded-2xl border text-xs ${
                            n.is_read === 0
                              ? 'bg-amber-50 border-amber-300/70'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#071b14] truncate">{n.title}</span>
                            <span className="font-mono text-[10px] text-slate-500 shrink-0">{n.created_at}</span>
                          </div>
                          <p className="text-slate-700 mt-1 line-clamp-2">{n.message}</p>
                        </div>
                      ))}
                      {data.notifications.length === 0 && (
                        <p className="text-xs text-slate-600">No shop announcements or alerts yet.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Official Monthly Distribution Verification Notice */}
                {data.latestOfficialRecord && (
                  <div className="bg-gradient-to-br from-[#12382b] to-[#0b231b] border border-amber-400/35 rounded-3xl p-5 shadow-[0_18px_42px_rgba(0,0,0,0.4)] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                        <h3 className="font-display font-bold text-[#fffdf5] text-sm">
                          Official Monthly Distribution Notice ({data.latestOfficialRecord.month_year} · v
                          {data.latestOfficialRecord.version_number})
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                            data.latestOfficialRecord.verification_status === 'Verified'
                              ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                              : 'bg-amber-400/20 border-amber-300/40 text-amber-200'
                          }`}
                        >
                          {data.latestOfficialRecord.verification_status === 'Verified'
                            ? 'Verified Gov Feed'
                            : 'Demonstration Baseline'}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-amber-200/80">
                        Ref: {data.latestOfficialRecord.gov_source_ref}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-[#071b14]/65 border border-amber-400/20 rounded-2xl p-3.5">
                      <div>
                        <p className="text-emerald-200/70">Official Date & Hours</p>
                        <p className="font-mono font-semibold text-[#fffdf5] mt-0.5">
                          {data.latestOfficialRecord.distribution_date} · {data.latestOfficialRecord.start_time}–
                          {data.latestOfficialRecord.end_time}
                        </p>
                      </div>
                      <div>
                        <p className="text-emerald-200/70">Source Retrieved</p>
                        <p className="font-mono text-amber-200 mt-0.5">{data.latestOfficialRecord.retrieved_at}</p>
                      </div>
                      <div>
                        <p className="text-emerald-200/70">Dispatch Chain Status</p>
                        <p className="font-semibold text-[#fffdf5] mt-0.5">
                          {data.latestOfficialRecord.customer_delivered_at
                            ? `Forwarded & Delivered (${data.latestOfficialRecord.customer_delivered_at})`
                            : data.latestOfficialRecord.shop_forwarded_at
                              ? `Forwarded by Shop (${data.latestOfficialRecord.shop_forwarded_at})`
                              : data.latestOfficialRecord.admin_forwarded_at
                                ? 'Dispatched by Admin to Shop'
                                : 'Synced from Source'}
                        </p>
                      </div>
                      <div>
                        <p className="text-emerald-200/70">Shop Unread Alerts</p>
                        <button
                          type="button"
                          onClick={() => setTab('notifications')}
                          className="font-bold text-amber-300 hover:text-amber-200 mt-0.5 underline"
                        >
                          {unreadNotifications} unread · View Alerts
                        </button>
                      </div>
                    </div>

                    {data.latestOfficialRecord.announcement && (
                      <p className="text-xs text-amber-100/90">
                        <span className="font-bold text-amber-300">Official Announcement:</span>{' '}
                        {data.latestOfficialRecord.announcement}
                      </p>
                    )}
                  </div>
                )}

                {/* MONTHLY RATION ALLOCATION: 5 Commodity Cards + Real-Data Visual Progress Chart */}
                <section className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                        MONTHLY RATION ALLOCATION ({data.currentMonth})
                      </p>
                      <h3 className="text-xl sm:text-2xl font-display font-extrabold text-[#fffdf5]">
                        Rice, Wheat, Jowar, Ragi & Sugar Entitlements
                      </h3>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#12372b] border border-amber-400/25 text-xs text-amber-200">
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                      <span>Verified Card Quota</span>
                    </div>
                  </div>

                  {/* 5 3D Commodity Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {fiveCommodities.map((item) => {
                      const sufficient = item.available >= item.remainingEligible;
                      return (
                        <div
                          key={item.key}
                          className="group bg-gradient-to-br from-[#fffdf5] to-[#f2f5ed] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.4)] hover:-translate-y-1.5 hover:shadow-[0_24px_50px_rgba(251,191,36,0.28)] transition-all duration-300 flex flex-col"
                        >
                          {item.img ? (
                            <div className="h-32 overflow-hidden border-b border-emerald-900/10 relative">
                              <ResilientImage
                                src={item.img}
                                alt={item.label}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                              <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#071b14]/85 text-amber-300 text-[10px] font-bold">
                                {item.badge}
                              </span>
                            </div>
                          ) : (
                            <div className="h-32 bg-gradient-to-br from-[#143c2f] via-[#1b4d3e] to-[#0c261d] border-b border-amber-400/30 p-4 flex flex-col justify-between relative overflow-hidden">
                              <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-amber-400/20 blur-lg" />
                              <span className="self-start px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold">
                                {item.badge}
                              </span>
                              <div className="flex items-center justify-between">
                                <Package className="w-8 h-8 text-amber-300" />
                                <span className="font-mono font-black text-2xl text-[#fffdf5] tabular-nums">
                                  {item.quota} kg
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                            <div>
                              <h4 className="font-display font-extrabold text-[#071b14] text-sm">{item.label}</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                Received: <span className="font-mono font-bold text-emerald-700">{item.received} kg</span>
                              </p>
                            </div>

                            <div className="space-y-1.5 text-xs pt-2 border-t border-emerald-900/10">
                              <div className="flex justify-between">
                                <span className="text-slate-600">Monthly Quota</span>
                                <span className="font-mono font-extrabold text-[#071b14] tabular-nums">
                                  {item.quota} kg
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-600">Shop Stock</span>
                                <span
                                  className={`font-mono font-bold tabular-nums ${
                                    sufficient ? 'text-emerald-700' : 'text-red-700'
                                  }`}
                                >
                                  {item.available} kg
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Real-Data Allocation Visualization + Detailed Read-Only Table */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Real-Data Allocation Progress Chart */}
                    <div className="lg:col-span-5 bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/30 rounded-3xl p-5 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BarChart3 className="w-5 h-5 text-amber-300" />
                          <h4 className="font-display font-bold text-[#fffdf5] text-sm">
                            Monthly Entitlement vs Received
                          </h4>
                        </div>
                        <span className="text-[11px] font-mono text-amber-200">{data.currentMonth}</span>
                      </div>

                      <div className="space-y-3.5">
                        {data.entitlementSummary.map((item) => {
                          const pct =
                            item.eligibleQuota > 0
                              ? Math.min(100, Math.round((item.received / item.eligibleQuota) * 100))
                              : 0;
                          return (
                            <div key={item.commodity} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#fffdf5]">{item.commodity}</span>
                                <span className="font-mono text-amber-200 tabular-nums">
                                  {item.received} / {item.eligibleQuota} kg ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[#061510] border border-amber-400/20 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Full Allocation Table */}
                    <div className="lg:col-span-7 bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/60 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                      <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0e3427]/5">
                        <div>
                          <h4 className="font-display font-extrabold text-[#071b14] text-sm">
                            Shop Allocation vs Personal Entitlement ({data.currentMonth})
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Live comparison against your assigned Fair Price Shop stock.
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 shrink-0">
                          <Lock className="w-3.5 h-3.5" />
                          Read-Only
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                              <th className="py-3 px-4">Commodity</th>
                              <th className="py-3 px-4 text-right">Shop Alloc</th>
                              <th className="py-3 px-4 text-right">Shop Rem</th>
                              <th className="py-3 px-4 text-right">Your Quota</th>
                              <th className="py-3 px-4 text-right">Received</th>
                              <th className="py-3 px-4 text-right">Remaining</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-900/10">
                            {data.entitlementSummary.map((item) => (
                              <tr key={item.commodity} className="hover:bg-amber-50/70 transition-colors">
                                <td className="py-3 px-4 font-bold text-[#071b14]">{item.commodity}</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                                  {item.shopAllocated} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                                  {item.shopRemaining} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#071b14]">
                                  {item.eligibleQuota} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                                  {item.received} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-extrabold text-amber-700">
                                  {item.remainingEligible} kg
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* ==================== TAB: SHOP AVAILABILITY ==================== */}
            {tab === 'availability' && (
              <div className="space-y-5">
                <div className="bg-gradient-to-br from-[#12382b] to-[#0b231b] border border-amber-400/30 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_18px_40px_rgba(0,0,0,0.4)]">
                  <div>
                    <h2 className="font-display font-extrabold text-[#fffdf5] text-lg">
                      Shop-Wise Allocation & Availability Across Districts & Villages
                    </h2>
                    <p className="text-xs text-emerald-100/80 mt-0.5">
                      Allocated vs remaining Rice, Wheat, Jowar, Ragi, and Sugar across Fair Price Shops.
                    </p>
                  </div>
                  <select
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    aria-label="Filter by district"
                    className="px-4 py-2.5 text-xs font-bold border border-amber-400/40 rounded-xl bg-[#071b14] text-amber-200 focus:ring-2 focus:ring-amber-400"
                  >
                    {districtsList.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All Districts' : d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/60 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3.5 px-4">Fair Price Shop</th>
                          <th className="py-3.5 px-4">District · {tr('talukLabel')} · Village</th>
                          <th className="py-3.5 px-4 text-right">Rice (Rem/Alloc)</th>
                          <th className="py-3.5 px-4 text-right">Wheat (Rem/Alloc)</th>
                          <th className="py-3.5 px-4 text-right">Jowar (Rem/Alloc)</th>
                          <th className="py-3.5 px-4 text-right">Ragi (Rem/Alloc)</th>
                          <th className="py-3.5 px-4 text-right">Sugar (Rem/Alloc)</th>
                          <th className="py-3.5 px-4">Next Schedule</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {filteredAvailability.map((s) => (
                          <tr key={s.shop_id} className="hover:bg-amber-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs text-emerald-800">{s.shop_code}</span> · {s.shop_name}
                                {s.verification_status && (
                                  <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                                    {s.verification_status}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-600">{s.address}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {s.district_name} · {s.taluk_name || '-'} · {s.village_name}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-emerald-700 font-bold">{s.remaining_rice_kg}</span>
                              <span className="text-slate-500"> / {s.allocated_rice_kg} kg</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-amber-700 font-bold">{s.remaining_wheat_kg}</span>
                              <span className="text-slate-500"> / {s.allocated_wheat_kg} kg</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-[#071b14] font-bold">{s.remaining_jowar_kg}</span>
                              <span className="text-slate-500"> / {s.allocated_jowar_kg} kg</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-[#071b14] font-bold">{s.remaining_ragi_kg}</span>
                              <span className="text-slate-500"> / {s.allocated_ragi_kg} kg</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-[#071b14] font-bold">{s.remaining_sugar_kg}</span>
                              <span className="text-slate-500"> / {s.allocated_sugar_kg} kg</span>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              {s.next_date ? (
                                <span>
                                  <span className="font-mono font-bold text-[#071b14]">{s.next_date}</span> ·{' '}
                                  {s.next_slot}
                                </span>
                              ) : (
                                'Not scheduled'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: BOOK RATION TOKEN & LIVE QUEUE ==================== */}
            {tab === 'schedule' && data && (
              <div className="space-y-6">
                {/* Visual Step Guide + Voice Guidance Header */}
                <div className="bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_18px_40px_rgba(0,0,0,0.4)]">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                      BOOK RATION TOKEN
                    </p>
                    <h2 className="text-xl font-display font-extrabold text-[#fffdf5] mt-0.5">
                      {tr('bookTokenTitle')}
                    </h2>
                    <p className="text-xs text-emerald-100/85 mt-0.5">{tr('bookTokenSub')}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-3 text-xs font-semibold">
                      <span className="px-3 py-1 rounded-xl bg-[#071b14]/80 border border-amber-400/30 text-amber-200">
                        1. Pick Date & Time Slot
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                      <span className="px-3 py-1 rounded-xl bg-[#071b14]/80 border border-amber-400/30 text-amber-200">
                        2. Get Unique Token
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                      <span className="px-3 py-1 rounded-xl bg-[#071b14]/80 border border-amber-400/30 text-amber-200">
                        3. Watch Live Turn & Wait Time
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                      <span className="px-3 py-1 rounded-xl bg-[#071b14]/80 border border-amber-400/30 text-amber-200">
                        4. Collect Ration
                      </span>
                    </div>
                  </div>
                  <SpeakButton text={tokenVoiceText} />
                </div>

                {/* Live Advisories & Active Token Booking Confirmation Card */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-5 sm:p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Live Queue & Token Confirmation — {data.profile.shop_code}
                      </h3>
                      <Store className="w-5 h-5 text-emerald-800" />
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                        <p className="text-xs text-slate-600">{tr('currentlyServingLabel')}</p>
                        <p className="text-sm font-mono font-extrabold text-[#071b14] mt-1 tabular-nums truncate">
                          {data.liveQueue.currently_serving_token || '—'}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                        <p className="text-xs text-slate-600">{tr('waitingQueueLabel')}</p>
                        <p className="text-xl font-mono font-extrabold text-amber-700 mt-1 tabular-nums">
                          {data.liveQueue.waiting_count}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                        <p className="text-xs text-slate-600">{tr('completedTokensLabel')}</p>
                        <p className="text-xl font-mono font-extrabold text-emerald-700 mt-1 tabular-nums">
                          {data.liveQueue.completed_count}
                        </p>
                      </div>
                    </div>

                    {data.liveQueue.advisories.map((adv) => (
                      <div
                        key={adv.code}
                        className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-start gap-2.5 ${
                          adv.code === 'crowded' || adv.code === 'your_turn'
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        }`}
                      >
                        <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{translateAdvisory(adv.code, adv.message)}</span>
                      </div>
                    ))}

                    {data.activeBooking ? (
                      <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0e3427] to-[#174636] text-[#fffdf5] border border-amber-400/50 shadow-lg space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                              {tr('yourActiveToken')}
                            </p>
                            <p className="text-2xl font-mono font-black text-[#fffdf5] mt-0.5">
                              {data.activeBooking.token_code}
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-amber-400 text-[#071b14] text-xs font-extrabold">
                            {data.activeBooking.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-amber-400/20">
                          <div>
                            <p className="text-emerald-200/75">Date & Slot</p>
                            <p className="font-mono font-bold text-[#fffdf5]">
                              {data.activeBooking.distribution_date} · {data.activeBooking.slot_label}
                            </p>
                          </div>
                          <div>
                            <p className="text-emerald-200/75">Shop</p>
                            <p className="font-semibold text-[#fffdf5]">
                              {data.activeBooking.shop_code} · {data.activeBooking.shop_name}
                            </p>
                          </div>
                          <div>
                            <p className="text-emerald-200/75">{tr('peopleAheadLabel')}</p>
                            <p className="font-mono font-extrabold text-amber-300 text-sm tabular-nums">
                              {data.activeBooking.people_ahead}
                            </p>
                          </div>
                          <div>
                            <p className="text-emerald-200/75">{tr('estimatedWaitLabel')}</p>
                            <p className="font-mono font-extrabold text-amber-300 text-sm tabular-nums">
                              ~{data.activeBooking.estimated_wait_mins} mins (Estimated)
                            </p>
                          </div>
                        </div>

                        {(data.activeBooking.status === 'Booked' || data.activeBooking.status === 'Waiting') && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleCancelToken(data.activeBooking!.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-red-950 bg-red-100 hover:bg-white rounded-xl transition disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5 text-red-700" />
                            {tr('cancelTokenBtn')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                        No active token booked for {data.currentMonth} yet. Choose a distribution date and open time
                        slot below to generate your unique token.
                      </div>
                    )}
                  </div>

                  {/* Published Shop Schedules */}
                  <div className="lg:col-span-5 bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/30 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)] flex flex-col">
                    <div className="px-5 py-4 border-b border-amber-400/20 flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-amber-300" />
                      <h3 className="font-display font-bold text-[#fffdf5] text-sm">
                        Published Schedule — {data.profile.shop_code}
                      </h3>
                    </div>
                    <div className="divide-y divide-amber-400/15 max-h-[420px] overflow-y-auto">
                      {data.schedules.map((sc) => (
                        <div key={sc.id} className="px-5 py-4">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-sm font-bold text-amber-300">{sc.distribution_date}</span>
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                sc.status === 'Active'
                                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {sc.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#fffdf5] mt-1">{sc.time_slot}</p>
                          {sc.announcement && (
                            <p className="text-xs text-amber-200 font-medium mt-1.5">
                              Announcement: {sc.announcement}
                            </p>
                          )}
                          {sc.notes && <p className="text-xs text-emerald-100/75 mt-1">{sc.notes}</p>}
                        </div>
                      ))}
                      {data.schedules.length === 0 && (
                        <div className="p-6 text-center text-xs text-emerald-100/70">
                          No schedule announcements published yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Available Time Slots Grid with Date Selector */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0e3427]/5">
                    <div>
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Select Available Distribution Date & Time Slot — {data.profile.shop_code}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Each ration card may hold one active booking per month. Full slots cannot be booked.
                      </p>
                    </div>
                    <select
                      value={selectedSlotDate}
                      onChange={(e) => setSelectedSlotDate(e.target.value)}
                      aria-label="Filter time slots by distribution date"
                      className="px-3.5 py-2 text-xs font-bold border border-emerald-900/20 rounded-xl bg-white text-[#071b14] shadow-sm"
                    >
                      {slotDates.map((d) => (
                        <option key={d} value={d}>
                          {d === 'All' ? 'All Distribution Dates' : `Date: ${d}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
                    {filteredTimeSlots.map((sl) => {
                      const isFull = sl.status === 'Full' || sl.remaining_slots <= 0;
                      const isClosed = sl.status === 'Closed';
                      const alreadyBookedThisSlot = data.activeBooking?.slot_id === sl.id;
                      const blockedByExisting = Boolean(data.activeBooking) && !alreadyBookedThisSlot;

                      return (
                        <div
                          key={sl.id}
                          className="border border-emerald-900/15 rounded-2xl p-4 flex flex-col justify-between space-y-3 bg-white shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-extrabold text-[#071b14]">
                                {sl.distribution_date}
                              </span>
                              <span
                                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                  alreadyBookedThisSlot
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isFull || isClosed
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {alreadyBookedThisSlot ? 'Your Slot' : isFull ? tr('slotFullLabel') : sl.status}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-[#0e3427] mt-1.5">{sl.slot_label}</p>
                            <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                              Remaining: {sl.remaining_slots} / {sl.max_tokens} tokens
                            </p>
                            {sl.schedule_announcement && (
                              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2 mt-2">
                                {sl.schedule_announcement}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={submitting || isFull || isClosed || Boolean(data.activeBooking)}
                            onClick={() => handleBookSlot(sl.id)}
                            className={`w-full py-2.5 px-3 text-xs font-extrabold rounded-xl transition-all ${
                              alreadyBookedThisSlot
                                ? 'bg-emerald-700 text-white opacity-95'
                                : isFull || isClosed || blockedByExisting
                                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  : 'bg-gradient-to-r from-[#0e3427] to-[#1b4d3e] text-amber-300 hover:brightness-110 shadow-md'
                            }`}
                          >
                            {alreadyBookedThisSlot
                              ? `Booked (${data.activeBooking?.token_code})`
                              : blockedByExisting
                                ? 'Active Token Exists'
                                : isFull
                                  ? tr('slotFullLabel')
                                  : isClosed
                                    ? 'Closed'
                                    : tr('selectSlotBtn')}
                          </button>
                        </div>
                      );
                    })}
                    {filteredTimeSlots.length === 0 && (
                      <div className="col-span-full py-8 text-center text-sm text-slate-500">
                        No open distribution slots published for your shop yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: DISTRIBUTION HISTORY ==================== */}
            {tab === 'history' && data && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                      DISTRIBUTION HISTORY
                    </p>
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Monthly Ration Distribution Records
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3.5 px-4">Month & Date</th>
                          <th className="py-3.5 px-4">Fair Price Shop</th>
                          <th className="py-3.5 px-4 text-right">Items & Quantities Received</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.history.map((h) => (
                          <tr key={h.id} className="hover:bg-amber-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-mono font-bold text-[#071b14]">{h.month_year}</div>
                              <div className="font-mono text-[11px] text-slate-500">{h.distributed_at || '—'}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-800">
                              <span className="font-mono text-xs font-semibold text-emerald-800">{h.shop_code}</span> ·{' '}
                              {h.shop_name}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold text-[#071b14]">
                              {h.rice_kg}kg Rice · {h.wheat_kg}kg Wheat · {h.jowar_kg}kg Jowar · {h.ragi_kg || 0}kg
                              Ragi · {h.sugar_kg || 0}kg Sugar
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  h.status === 'Received'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {h.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">{h.remarks || '—'}</td>
                          </tr>
                        ))}
                        {data.history.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                              No distribution records found yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">Token Booking History</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3.5 px-4">Token</th>
                          <th className="py-3.5 px-4">Date & Slot</th>
                          <th className="py-3.5 px-4">Shop</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.myBookings.map((bk) => (
                          <tr key={bk.id} className="hover:bg-amber-50/70 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs font-bold text-[#071b14]">
                              {bk.token_code}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              <span className="font-mono font-semibold text-[#071b14]">{bk.distribution_date}</span> ·{' '}
                              {bk.slot_label}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              <span className="font-mono">{bk.shop_code}</span> · {bk.shop_name}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-xs font-bold ${
                                  bk.status === 'Completed'
                                    ? 'text-emerald-700'
                                    : bk.status === 'Cancelled'
                                      ? 'text-red-700'
                                      : bk.status === 'Your Turn'
                                        ? 'text-amber-700'
                                        : 'text-slate-800'
                                }`}
                              >
                                {bk.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              {(bk.status === 'Booked' || bk.status === 'Waiting') && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelToken(bk.id)}
                                  className="text-xs font-bold text-red-700 hover:text-red-800 underline"
                                >
                                  {tr('cancelTokenBtn')}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {data.myBookings.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-sm text-slate-500">
                              No online token bookings recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: NOTIFICATIONS ==================== */}
            {tab === 'notifications' && data && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-wrap items-center justify-between gap-2 bg-[#0e3427]/5">
                    <div className="flex items-center gap-2.5">
                      <Bell className="w-5 h-5 text-emerald-800" />
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                          NOTIFICATIONS
                        </p>
                        <h3 className="font-display font-extrabold text-[#071b14] text-base">
                          {tr('notificationsTitle')}
                        </h3>
                      </div>
                    </div>
                    {unreadNotifications > 0 && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotificationsRead()}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0e3427] text-amber-300 text-xs font-bold hover:brightness-110 transition"
                      >
                        {tr('markAllRead')} ({unreadNotifications})
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-emerald-900/10">
                    {data.notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-5 py-4 transition-colors ${
                          n.is_read === 0 ? 'bg-amber-50/80' : 'bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#071b14]">{n.title}</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase">
                              {n.notif_type.replace('_', ' ')}
                            </span>
                            {n.version_number && (
                              <span className="px-2 py-0.5 rounded border border-slate-200 bg-white font-mono text-[11px] text-slate-700">
                                v{n.version_number}
                                {n.gov_source_ref ? ` · ${n.gov_source_ref}` : ''}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-mono text-slate-500">{n.created_at}</span>
                            {n.is_read === 0 ? (
                              <button
                                type="button"
                                onClick={() => handleMarkNotificationsRead(n.id)}
                                className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline"
                              >
                                Mark Read
                              </button>
                            ) : (
                              <span className="text-xs text-emerald-700 font-semibold">Read</span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 mt-1.5 leading-relaxed">{n.message}</p>
                      </div>
                    ))}
                    {data.notifications.length === 0 && (
                      <div className="p-8 text-center text-sm text-slate-500">
                        No monthly ration announcements or token alerts yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: PROFILE ==================== */}
            {tab === 'profile' && data && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-900/15">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0e3427] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-lg">
                        <UserCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">PROFILE</p>
                        <h3 className="text-xl font-display font-extrabold text-[#071b14]">
                          {data.profile.full_name}
                        </h3>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
                      Status: {data.profile.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                      <p className="text-slate-500 flex items-center gap-1.5 text-xs">
                        <CreditCard className="w-3.5 h-3.5 text-emerald-700" />
                        Ration Card Number
                      </p>
                      <p className="font-mono font-bold text-[#071b14] mt-1">{data.profile.ration_card_no}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                      <p className="text-slate-500 flex items-center gap-1.5 text-xs">
                        <Award className="w-3.5 h-3.5 text-emerald-700" />
                        Card Type & Family Count
                      </p>
                      <p className="font-bold text-[#071b14] mt-1">
                        {data.profile.card_type} · {data.profile.family_members} Members
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                      <p className="text-slate-500 flex items-center gap-1.5 text-xs">
                        <Mail className="w-3.5 h-3.5 text-emerald-700" />
                        Registered Email
                      </p>
                      <p className="font-semibold text-[#071b14] mt-1 truncate">{data.profile.email}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                      <p className="text-slate-500 flex items-center gap-1.5 text-xs">
                        <Phone className="w-3.5 h-3.5 text-emerald-700" />
                        Registered Mobile
                      </p>
                      <p className="font-mono font-semibold text-[#071b14] mt-1">{data.profile.phone || '—'}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/10 shadow-sm sm:col-span-2">
                      <p className="text-slate-500 flex items-center gap-1.5 text-xs">
                        <Store className="w-3.5 h-3.5 text-emerald-700" />
                        Mapped Fair Price Shop & Address
                      </p>
                      <p className="font-bold text-[#071b14] mt-1">
                        {data.profile.shop_code} — {data.profile.shop_name}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {data.profile.shop_address} · {data.profile.district_name} ·{' '}
                        {data.profile.taluk_name || '-'} · {data.profile.village_name} ({data.profile.pincode})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Permitted Settings Card (Language Preference Persistence) */}
                <div className="lg:col-span-4 bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-5 h-fit">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                      ACCOUNT PREFERENCES
                    </p>
                    <h3 className="text-lg font-display font-bold text-[#fffdf5] mt-1">
                      Preferred Portal Language
                    </h3>
                    <p className="text-xs text-emerald-100/80 mt-1">
                      Update your saved display and audio guidance language immediately across sessions.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#071b14]/70 border border-amber-400/25 space-y-3">
                    <p className="text-xs font-semibold text-amber-200">Select Language (Saved to Account)</p>
                    <LanguageSwitcher authToken={token} dark />
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/25 text-xs text-amber-100/90 leading-relaxed">
                    <p className="font-bold text-amber-300 mb-1 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Verified Card Security
                    </p>
                    Ration card numbers, family member counts, and assigned Fair Price Shops are government-verified
                    records. Contact your Fair Price Shop owner or District Admin to request official corrections.
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: FEEDBACK & MULTI-CATEGORY RATINGS ==================== */}
            {tab === 'feedback' && data && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSubmitFeedback}
                  className="lg:col-span-5 bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-4 h-fit"
                >
                  <div>
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Submit Rating, Feedback or Complaint
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {data.hasReceivedRation
                        ? 'Your ration delivery is recorded — rate overall experience, shop service, and queue management.'
                        : tr('reviewLockedNotice')}
                    </p>
                  </div>

                  {!data.hasReceivedRation && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium">
                      {tr('reviewLockedNotice')}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-[#071b14] mb-1.5">Submission Type</label>
                    <div className="flex gap-1.5 p-1 bg-emerald-950/10 rounded-xl">
                      {(['Feedback', 'Complaint'] as const).map((typeOpt) => {
                        const locked = typeOpt === 'Feedback' && !data.hasReceivedRation;
                        return (
                          <button
                            key={typeOpt}
                            type="button"
                            disabled={locked}
                            onClick={() => setFbType(typeOpt)}
                            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
                              fbType === typeOpt
                                ? 'bg-[#0e3427] text-amber-300 shadow-sm'
                                : locked
                                  ? 'text-slate-400 cursor-not-allowed'
                                  : 'text-slate-700 hover:text-[#071b14]'
                            }`}
                          >
                            {typeOpt} {locked ? '🔒' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(
                    [
                      { label: tr('overallRatingLabel'), val: fbRating, setter: setFbRating },
                      { label: tr('serviceRatingLabel'), val: fbServiceRating, setter: setFbServiceRating },
                      { label: tr('queueRatingLabel'), val: fbQueueRating, setter: setFbQueueRating },
                    ] as const
                  ).map((group) => (
                    <div key={group.label}>
                      <label className="block text-xs font-bold text-[#071b14] mb-1">
                        {group.label} ({group.val} / 5)
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => group.setter(star)}
                            aria-label={`${group.label} ${star} out of 5`}
                            className="p-1.5 rounded-xl border border-emerald-900/15 bg-white hover:bg-amber-50 transition-colors"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= group.val ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div>
                    <label className="block text-xs font-bold text-[#071b14] mb-1">Category</label>
                    <select
                      value={fbCategory}
                      onChange={(e) => setFbCategory(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-emerald-900/20 rounded-xl bg-white"
                    >
                      <option value="Stock Availability">Stock Availability</option>
                      <option value="Weighing & Quality">Weighing & Quality</option>
                      <option value="Shop Timing">Shop Timing</option>
                      <option value="Queue Management">Queue Management</option>
                      <option value="Appreciation">Appreciation</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#071b14] mb-1">Subject</label>
                    <input
                      type="text"
                      required
                      value={fbSubject}
                      onChange={(e) => setFbSubject(e.target.value)}
                      placeholder="Brief summary"
                      className="w-full px-3 py-2.5 text-sm border border-emerald-900/20 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#071b14] mb-1">Comments & Details</label>
                    <textarea
                      required
                      rows={3}
                      value={fbMessage}
                      onChange={(e) => setFbMessage(e.target.value)}
                      placeholder="Describe your ration experience, comments, or complaint..."
                      className="w-full px-3 py-2.5 text-sm border border-emerald-900/20 rounded-xl bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-extrabold text-amber-300 bg-gradient-to-r from-[#0e3427] to-[#1b4d3e] rounded-xl hover:brightness-110 disabled:opacity-60 shadow-lg transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Submitting...' : 'Submit Rating & Feedback'}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-4">
                  <h3 className="font-display font-bold text-[#fffdf5] text-base">
                    Previously Submitted Feedback
                  </h3>
                  {data.feedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/60 rounded-3xl p-5 shadow-[0_16px_35px_rgba(0,0,0,0.35)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600">
                          <span className="font-bold text-[#071b14]">{fb.feedback_type || 'Feedback'}</span>
                          <span className="mx-1.5">·</span>
                          <span>{fb.category}</span>
                          <span className="mx-1.5">·</span>
                          <span>{fb.created_at}</span>
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            fb.status === 'Resolved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : fb.status === 'In Review'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {fb.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display font-extrabold text-[#071b14]">{fb.subject}</h4>
                        <div className="flex items-center gap-3 text-xs font-mono text-slate-700 tabular-nums">
                          <span>Overall: {fb.rating || 5}/5 ★</span>
                          <span>Service: {fb.service_rating || fb.rating || 5}/5</span>
                          <span>Queue: {fb.queue_rating || fb.rating || 5}/5</span>
                        </div>
                      </div>
                      <p className="text-sm text-slate-700">{fb.message}</p>
                      {fb.admin_response && (
                        <div className="mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                          <span className="font-bold">Admin Response: </span>
                          {fb.admin_response}
                        </div>
                      )}
                    </div>
                  ))}
                  {data.feedback.length === 0 && (
                    <div className="bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/30 rounded-3xl p-8 text-center text-sm text-emerald-100/80">
                      You have not submitted any complaints or feedback yet.
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Live SMS & WhatsApp Token Booking Popup */}
      {smsPopup && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#0a231b] border border-amber-400/50 rounded-3xl p-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-[#fffdf5] space-y-2.5 animate-fade-in">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>{smsPopup.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setSmsPopup(null)}
              aria-label="Close alert"
              className="text-amber-200 hover:text-white text-xs font-bold px-2 py-0.5 rounded-lg bg-white/10"
            >
              ✕
            </button>
          </div>
          <p className="text-xs text-emerald-50 font-mono leading-relaxed bg-[#061510] p-3 rounded-2xl border border-amber-400/25">
            {smsPopup.body}
          </p>
          <div className="flex items-center justify-between text-[11px] text-amber-200/80">
            <span>Delivered via SMS & WhatsApp</span>
            <span>{smsPopup.time}</span>
          </div>
        </div>
      )}
    </div>
  );
}
