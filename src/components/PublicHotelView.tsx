import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';
import {
  DEFAULT_PUBLIC_FEATURES,
  DEFAULT_PUBLIC_SHOWCASE_TIERS,
  resolveAssetUrl,
  THAVONE_HOTEL_INFO,
} from '../constants/laos';
import { useRental } from '../context/RentalContext';
import type { PublicRoomTierSummary } from '../types/rental';
import { DraggableModal } from './DraggableModal';
import { PWAInstallButton } from './PWAInstallButton';
import { QRCodeModal } from './QRCodeModal';
import {
  deriveHotelContactLinks,
  findRoomContract,
  formatDateLao,
  formatKip,
  getEffectiveRoomRent,
  todayIso,
} from '../utils/rentalMath';

const FEATURE_ICONS = {
  wifi: Wifi,
  shield: ShieldCheck,
  sparkles: Sparkles,
  car: Car,
} as const;

function ImageWithFallback({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div className={`bg-stone-200 flex items-center justify-center text-stone-500 ${className || ''}`}>
        <Building2 className="w-10 h-10 opacity-40" />
      </div>
    );
  }
  return <img src={src} alt={alt} onError={() => setFailed(true)} className={className} />;
}

export function PublicHotelView() {
  const {
    accessStatus,
    setAppSurface,
    publicCatalog,
    hotelProfile,
    publicShowcase,
    rooms,
    contracts,
    tariffs,
    submitPublicBooking,
    toast,
  } = useRental();

  const hotelInfo = useMemo(() => {
    const source = accessStatus === 'ready' ? hotelProfile : publicCatalog || hotelProfile;
    const phones = (source?.phones || THAVONE_HOTEL_INFO.phones).trim();
    const links = deriveHotelContactLinks(phones, THAVONE_HOTEL_INFO.primaryPhoneTel, THAVONE_HOTEL_INFO.whatsappNumber);
    const rawFeatures = source?.features && source.features.length > 0 ? source.features : DEFAULT_PUBLIC_FEATURES;
    return {
      systemName: (source?.systemName || THAVONE_HOTEL_INFO.managementBrand).trim() || THAVONE_HOTEL_INFO.managementBrand,
      logoImage: resolveAssetUrl(source?.logoImage, '/app-logo.png'),
      hotelName: source?.hotelName || THAVONE_HOTEL_INFO.hotelName,
      tagline: source?.tagline || THAVONE_HOTEL_INFO.tagline,
      location: source?.location || THAVONE_HOTEL_INFO.location,
      phones,
      email: source?.email || THAVONE_HOTEL_INFO.email,
      checkInTime: source?.checkInTime || THAVONE_HOTEL_INFO.checkInTime,
      checkOutTime: source?.checkOutTime || THAVONE_HOTEL_INFO.checkOutTime,
      heroImage: resolveAssetUrl(source?.heroImage, THAVONE_HOTEL_INFO.heroImage),
      lobbyImage: resolveAssetUrl(source?.lobbyImage, THAVONE_HOTEL_INFO.lobbyImage),
      features: rawFeatures,
      primaryPhoneTel: links.primaryPhoneTel,
      whatsappNumber: links.whatsappNumber,
    };
  }, [accessStatus, hotelProfile, publicCatalog]);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('booking') === '1';
  });

  const liveTiers: PublicRoomTierSummary[] = useMemo(() => {
    const activeR = rooms.filter((r) => !r.deleted);
    if (accessStatus === 'ready') {
      const baseTiers =
        publicShowcase?.tiers && publicShowcase.tiers.length > 0
          ? publicShowcase.tiers
          : DEFAULT_PUBLIC_SHOWCASE_TIERS;
      const today = todayIso();
      return baseTiers.map((spec) => {
        const tokens =
          spec.matchTokens && spec.matchTokens.length > 0
            ? spec.matchTokens
            : [spec.key.toLowerCase()];
        const matchedRooms = activeR.filter((r) => {
          const rt = String(r.roomType || '').toLowerCase();
          return tokens.some((tok) => tok && rt.includes(tok.toLowerCase()));
        });
        const vacant = matchedRooms.filter((r) => !findRoomContract(contracts, r.room, today)).length;
        const monthlyPrices = matchedRooms
          .map((r) => getEffectiveRoomRent(r, tariffs.rentRate))
          .filter((p) => p > 0);
        const minMonthly =
          spec.pricePerMonth > 0
            ? spec.pricePerMonth
            : monthlyPrices.length > 0
              ? Math.min(...monthlyPrices)
              : tariffs.rentRate;
        const nightly = spec.pricePerNight || Math.max(120000, Math.round(minMonthly / 8 / 10000) * 10000);
        return {
          key: spec.key,
          title: spec.title,
          subtitle: spec.subtitle,
          total: matchedRooms.length,
          vacant,
          pricePerNight: nightly,
          pricePerMonth: minMonthly,
          beds: spec.beds,
          sizeLabel: spec.sizeLabel,
          amenities: spec.amenities || [],
          imageUrl: resolveAssetUrl(spec.imageUrl, THAVONE_HOTEL_INFO.heroImage),
          matchTokens: spec.matchTokens,
        };
      });
    }

    if (publicCatalog?.tiers && publicCatalog.tiers.length > 0) {
      return publicCatalog.tiers.map((tier) => ({
        ...tier,
        imageUrl: resolveAssetUrl(tier.imageUrl, THAVONE_HOTEL_INFO.heroImage),
      }));
    }

    return DEFAULT_PUBLIC_SHOWCASE_TIERS.map((spec) => ({
      key: spec.key,
      title: spec.title,
      subtitle: spec.subtitle,
      total: 0,
      vacant: 0,
      pricePerNight: spec.pricePerNight || 180000,
      pricePerMonth: spec.pricePerMonth,
      beds: spec.beds,
      sizeLabel: spec.sizeLabel,
      amenities: spec.amenities,
      imageUrl: resolveAssetUrl(spec.imageUrl, THAVONE_HOTEL_INFO.heroImage),
      matchTokens: spec.matchTokens,
    }));
  }, [accessStatus, publicShowcase, rooms, contracts, tariffs.rentRate, publicCatalog]);

  const [selectedTier, setSelectedTier] = useState(DEFAULT_PUBLIC_SHOWCASE_TIERS[0].key);
  const [monthsCount, setMonthsCount] = useState('1');
  const [checkIn, setCheckIn] = useState(todayIso());
  const [guestsCount, setGuestsCount] = useState('2');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingCode: string;
    roomType: string;
    guestName: string;
    guestPhone: string;
    checkIn: string;
    nightsOrMonths: number;
  } | null>(null);

  useEffect(() => {
    if (liveTiers.length > 0 && !liveTiers.some((t) => t.key === selectedTier)) {
      setSelectedTier(liveTiers[0].key);
    }
  }, [liveTiers, selectedTier]);

  const totalRoomsCount = useMemo(() => {
    const activeCount = rooms.filter((r) => !r.deleted).length;
    if (accessStatus === 'ready' && activeCount > 0) return activeCount;
    return publicCatalog?.totalRooms ?? 0;
  }, [accessStatus, rooms, publicCatalog]);

  const vacantRoomsCount = useMemo(() => {
    const activeR = rooms.filter((r) => !r.deleted);
    if (accessStatus === 'ready' && activeR.length > 0) {
      const today = todayIso();
      return activeR.filter((r) => !findRoomContract(contracts, r.room, today)).length;
    }
    return publicCatalog?.vacantRooms ?? 0;
  }, [accessStatus, rooms, contracts, publicCatalog]);

  const openManagementPortal = () => {
    setAppSurface(accessStatus === 'ready' ? 'admin' : 'auth');
  };

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const openBookingModal = (tierKey?: string) => {
    setMobileNavOpen(false);
    if (tierKey) {
      setSelectedTier(tierKey);
    } else if (liveTiers.length > 0 && !liveTiers.some((t) => t.key === selectedTier)) {
      setSelectedTier(liveTiers[0].key);
    }
    setConfirmedBooking(null);
    setBookingModalOpen(true);
  };

  const selectedTierSpec = useMemo(
    () => liveTiers.find((t) => t.key === selectedTier) || liveTiers[0],
    [liveTiers, selectedTier],
  );

  const estimatedTotal = useMemo(() => {
    if (!selectedTierSpec) return 0;
    const count = Math.max(1, Number(monthsCount) || 1);
    return selectedTierSpec.pricePerMonth * count;
  }, [selectedTierSpec, monthsCount]);

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!guestName.trim() || !guestPhone.trim()) {
      toast('ກະລຸນາປ້ອນຊື່ ແລະ ເບີໂທຕິດຕໍ່ຂອງທ່ານ', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const dur = Math.max(1, Number(monthsCount) || 1);
      const res = await submitPublicBooking({
        roomType: selectedTier,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim(),
        checkIn,
        nightsOrMonths: dur,
        stayUnit: 'month',
        guestsCount: Math.max(1, Number(guestsCount) || 1),
        notes: notes.trim(),
      });
      setConfirmedBooking({
        bookingCode: res.bookingCode,
        roomType: selectedTier,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        checkIn,
        nightsOrMonths: dur,
      });
      setGuestName('');
      setGuestPhone('');
      setGuestEmail('');
      setNotes('');
      toast(`ສົ່ງຄຳຂໍຈອງຫ້ອງສຳເລັດ (${res.bookingCode})`, 'success');
    } catch (err) {
      toast(`ບໍ່ສາມາດສົ່ງຄຳຂໍຈອງໄດ້: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-stone-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => scrollToSection('hero')}
            className="flex items-center gap-3 min-w-0 shrink-0 cursor-pointer text-left"
          >
            <img
              src={hotelInfo.logoImage}
              alt={hotelInfo.systemName}
              onError={(e) => {
                e.currentTarget.src = '/app-logo.png';
              }}
              className="w-9 h-9 rounded-lg object-cover shrink-0 shadow-sm bg-white"
            />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-stone-900 whitespace-nowrap">
                {hotelInfo.hotelName}
              </p>
              <p className="text-[11px] text-stone-500 whitespace-nowrap hidden sm:block truncate max-w-[240px]">
                {hotelInfo.location}
              </p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-stone-700">
            <button type="button" onClick={() => scrollToSection('hero')} className="hover:text-teal-800 whitespace-nowrap cursor-pointer">
              ໜ້າຫຼັກ
            </button>
            <button type="button" onClick={() => scrollToSection('rooms')} className="hover:text-teal-800 whitespace-nowrap cursor-pointer">
              ຫ້ອງພັກ
            </button>
            <button type="button" onClick={() => scrollToSection('atmosphere')} className="hover:text-teal-800 whitespace-nowrap cursor-pointer">
              ບັນຍາກາດ
            </button>
            <button type="button" onClick={() => scrollToSection('about')} className="hover:text-teal-800 whitespace-nowrap cursor-pointer">
              ກ່ຽວກັບພວກເຮົາ
            </button>
            <button type="button" onClick={() => openBookingModal()} className="hover:text-teal-800 whitespace-nowrap cursor-pointer">
              ຈອງຫ້ອງ
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold whitespace-nowrap cursor-pointer"
              title="QR Code ຈອງຫ້ອງອອນລາຍ & ຕິດຕາມຜ່ານມືຖື"
            >
              <QrCode className="w-3.5 h-3.5 text-teal-700" />
              <span className="hidden sm:inline">QR Code</span>
            </button>
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={openManagementPortal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              {accessStatus === 'ready' ? 'ເຂົ້າໜ້າຈັດການ' : 'ໜ້າຈັດການ'}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100"
              aria-label="Toggle Menu"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-2 text-sm font-semibold text-stone-700">
            <button type="button" onClick={() => scrollToSection('hero')} className="block w-full text-left py-1.5">
              ໜ້າຫຼັກ
            </button>
            <button type="button" onClick={() => scrollToSection('rooms')} className="block w-full text-left py-1.5">
              ຫ້ອງພັກ
            </button>
            <button type="button" onClick={() => scrollToSection('atmosphere')} className="block w-full text-left py-1.5">
              ບັນຍາກາດ
            </button>
            <button type="button" onClick={() => scrollToSection('about')} className="block w-full text-left py-1.5">
              ກ່ຽວກັບພວກເຮົາ
            </button>
            <button type="button" onClick={() => openBookingModal()} className="block w-full text-left py-1.5 text-teal-800">
              ຈອງຫ້ອງອອນລາຍ
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="hero" className="relative overflow-hidden border-b border-stone-200 bg-stone-900 text-white">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={hotelInfo.heroImage}
            alt={hotelInfo.hotelName}
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-950/90 via-stone-900/75 to-stone-900/35" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="space-y-6">
            <div className="space-y-1.5 overflow-x-auto">
              <p className="text-[11px] sm:text-sm font-semibold tracking-wide text-amber-300 whitespace-nowrap">
                ເຮືອນພັກ &amp; ຫ້ອງເຊົ່າ · {hotelInfo.location}
              </p>
              <p className="text-xs sm:text-base font-bold text-teal-200 whitespace-nowrap">
                ລະບົບບໍລິຫານ ຈັດການ ແລະ ຕິດຕາມຫ້ອງເຊົ່າ
              </p>
            </div>

            <div className="max-w-2xl space-y-6">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white">
                {hotelInfo.hotelName}
              </h1>
              <p className="text-base sm:text-lg text-stone-200 leading-relaxed">
                {hotelInfo.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openBookingModal()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  ຈອງຫ້ອງອອນລາຍ
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('rooms')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  ເບິ່ງຫ້ອງພັກທັງໝົດ
                </button>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-amber-300/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-100 text-sm font-semibold cursor-pointer transition-colors"
                >
                  <QrCode className="w-4 h-4 text-amber-300" />
                  QR ຈອງຫ້ອງ / ຕິດຕາມ
                </button>
              </div>

              <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs sm:text-sm text-stone-200 tabular-nums">
                {totalRoomsCount > 0 && (
                  <span>
                    ສະຖານະຫ້ອງວ່າງຕົວຈິງ:{' '}
                    <strong className="text-emerald-300 font-bold">
                      {vacantRoomsCount} / {totalRoomsCount} ຫ້ອງ
                    </strong>
                  </span>
                )}
                <span>
                  ເຊັກອິນ {hotelInfo.checkInTime} · ເຊັກເອົາ {hotelInfo.checkOutTime}
                </span>
                <span>{hotelInfo.phones}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core Hospitality Features (Editable in Settings) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-b border-stone-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {hotelInfo.features.map((item, idx) => {
            const fallbackKeys = ['wifi', 'shield', 'sparkles', 'car'] as const;
            const iconKey = item.iconKey || fallbackKeys[idx % 4];
            const Icon = FEATURE_ICONS[iconKey] || Sparkles;
            return (
              <div
                key={`${item.num}_${idx}`}
                className="bg-white border border-stone-200 rounded-xl p-6 space-y-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-teal-700/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-num font-bold text-amber-700">
                    {item.num || String(idx + 1).padStart(2, '0')}
                  </span>
                  <Icon className="w-5 h-5 text-teal-800" />
                </div>
                <h3 className="text-base font-extrabold text-stone-900">{item.title}</h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Room Types & Live Availability */}
      <section id="rooms" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold tracking-wider uppercase text-teal-800">
              ປະເພດຫ້ອງພັກ &amp; ອັດຕາຄ່າບໍລິການ
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 mt-1">
              ເລືອກຫ້ອງພັກທີ່ເໝາະສົມກັບທ່ານ
            </h2>
          </div>
          {totalRoomsCount > 0 && (
            <p className="text-xs sm:text-sm text-stone-600 font-medium tabular-nums">
              ອັບເດດຈາກລະບົບຫ້ອງພັກຕົວຈິງ · ວ່າງ {vacantRoomsCount} ຈາກ {totalRoomsCount} ຫ້ອງ
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {liveTiers.map((tier) => (
            <article
              key={tier.key}
              className="bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col hover:border-teal-700/60 hover:-translate-y-1 hover:shadow-md transition-all duration-200"
            >
              <div className="relative h-56 overflow-hidden bg-stone-100">
                <ImageWithFallback
                  src={tier.imageUrl}
                  alt={tier.title}
                  className="w-full h-full object-cover"
                />
                {tier.total > 0 && (
                  <div className="absolute bottom-3 left-3 bg-stone-950/80 text-white px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums">
                    {tier.vacant > 0 ? `ວ່າງ ${tier.vacant} ຫ້ອງ` : 'ເຕັມຊົ່ວຄາວ'} · ທັງໝົດ {tier.total}
                  </div>
                )}
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-stone-900">{tier.title}</h3>
                    <span className="text-xs font-mono-num text-stone-500 shrink-0">{tier.sizeLabel}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{tier.subtitle}</p>
                  <p className="text-xs text-stone-500 flex items-center gap-1.5">
                    <BedDouble className="w-3.5 h-3.5 text-teal-800 shrink-0" />
                    <span>{tier.beds}</span>
                  </p>
                  <p className="text-xs text-stone-600 pt-1 border-t border-stone-100">
                    {tier.amenities.join(' · ')}
                  </p>
                </div>

                <div className="pt-4 border-t border-stone-200 flex items-end justify-between gap-3">
                  <div className="tabular-nums">
                    <p className="text-xs text-stone-500">ອັດຕາຄ່າເຊົ່າລາຍເດືອນ</p>
                    <p className="text-lg font-extrabold text-teal-800 font-mono-num">
                      {formatKip(tier.pricePerMonth)}{' '}
                      <span className="text-xs font-normal text-stone-500">/ ເດືອນ</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBookingModal(tier.key)}
                    className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-teal-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    ຈອງຫ້ອງນີ້
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Atmosphere & About Us */}
      <section id="atmosphere" className="bg-stone-100/80 border-y border-stone-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-stone-200 bg-white">
              <ImageWithFallback
                src={hotelInfo.lobbyImage}
                alt={`ບັນຍາກາດພາຍໃນ ${hotelInfo.hotelName}`}
                className="w-full h-72 sm:h-96 object-cover"
              />
            </div>

            <div id="about" className="lg:col-span-5 space-y-5">
              <p className="text-xs font-bold tracking-wider uppercase text-amber-800">
                ບັນຍາກາດພາຍໃນ {hotelInfo.hotelName}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 leading-snug">
                ບໍລິການດ້ວຍຄວາມເປັນມິດ ແບບຄົນລາວ
              </h2>
              <p className="text-sm text-stone-600 leading-relaxed">
                {hotelInfo.hotelName} ຕັ້ງຢູ່ {hotelInfo.location} ໃກ້ແຫຼ່ງອຳນວຍຄວາມສະດວກ, ຕະຫຼາດ ແລະ ເສັ້ນທາງສັນຈອນຫຼັກ.
                ພວກເຮົາພ້ອມຕ້ອນຮັບຜູ້ທີ່ຊອກຫາຫ້ອງພັກ ແລະ ຫ້ອງເຊົ່າລາຍເດືອນທີ່ມີມາດຕະຖານ ສະຫງົບ ແລະ ປອດໄພ.
              </p>

              <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2 text-xs text-stone-700">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-teal-800 shrink-0" />
                  <span>{hotelInfo.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-teal-800 shrink-0" />
                  <span>ເວລາເຂົ້າພັກ (Check-in): {hotelInfo.checkInTime} · ເຊັກເອົາ: {hotelInfo.checkOutTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-teal-800 shrink-0" />
                  <span className="font-mono-num">{hotelInfo.phones}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Online Booking Call-To-Action Strip */}
      <section id="booking" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-bold tracking-wider uppercase text-teal-800">
              ຈອງຫ້ອງອອນລາຍ
            </p>
            <h2 className="text-2xl font-extrabold text-stone-900 mt-1">
              ສົນໃຈເຊົ່າຫ້ອງພັກ? ສົ່ງຄຳຂໍຈອງອອນລາຍໄດ້ທັນທີ
            </h2>
            <p className="text-sm text-stone-600 mt-2">
              ສົ່ງລາຍລະອຽດການເຂົ້າພັກເຂົ້າລະບົບຕ້ອນຮັບຂອງຫ້ອງເຊົ່າໂດຍກົງ ທີມງານຈະຕິດຕໍ່ຢືນຢັນຫ້ອງວ່າງໃຫ້ທ່ານທັນທີ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openBookingModal()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-sm font-bold cursor-pointer transition-colors"
            >
              <Calendar className="w-4 h-4" />
              ຈອງຫ້ອງອອນລາຍ
            </button>
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-teal-700" />
              QR Code
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-stone-950 text-stone-300 border-t border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <p className="text-base font-extrabold text-white">{hotelInfo.hotelName}</p>
            <p className="text-xs text-stone-400 leading-relaxed">{hotelInfo.tagline}</p>
            <p className="text-xs text-stone-400 flex items-start gap-2 pt-1">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{hotelInfo.location}</span>
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <p className="text-sm font-bold text-white mb-2">ຕິດຕໍ່ສອບຖາມ</p>
            <p className="flex items-center gap-2 font-mono-num">
              <Phone className="w-3.5 h-3.5 text-teal-400" />
              <a href={`tel:${hotelInfo.primaryPhoneTel}`} className="hover:text-white">
                {hotelInfo.phones}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-teal-400" />
              <a href={`mailto:${hotelInfo.email}`} className="hover:text-white">
                {hotelInfo.email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-teal-400" />
              <span>ເຂົ້າ {hotelInfo.checkInTime} · ອອກ {hotelInfo.checkOutTime}</span>
            </p>
          </div>

          <div className="space-y-3 flex flex-col items-start md:items-end justify-between">
            <button
              type="button"
              onClick={openManagementPortal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-white cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              ເຂົ້າໜ້າຈັດການ (ສຳລັບພະນັກງານ)
            </button>
            <p className="text-[11px] text-stone-500">
              {hotelInfo.systemName} · {hotelInfo.hotelName}
            </p>
          </div>
        </div>
      </footer>

      {/* Online Booking Modal (Monthly Rental) */}
      <DraggableModal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        maxWidthClass="max-w-2xl"
        zIndexClass="z-[70]"
        title="ຈອງຫ້ອງອອນລາຍ"
        subtitle={`${hotelInfo.hotelName} · ລະບົບຈອງຫ້ອງເຊົ່າລາຍເດືອນ`}
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            ສົ່ງລາຍລະອຽດການເຂົ້າພັກເຂົ້າລະບົບຕ້ອນຮັບຂອງຫ້ອງເຊົ່າໂດຍກົງ ທີມງານຈະຕິດຕໍ່ຢືນຢັນຫ້ອງວ່າງໃຫ້ທ່ານທັນທີ.
          </p>

          {confirmedBooking ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-extrabold text-emerald-950">
                    ສົ່ງຄຳຂໍຈອງຫ້ອງສຳເລັດແລ້ວ!
                  </h3>
                  <p className="text-xs text-emerald-800 mt-1">
                    ລະຫັດການຈອງຂອງທ່ານແມ່ນ{' '}
                    <strong className="font-mono-num text-sm">{confirmedBooking.bookingCode}</strong> ·
                    ທີມງານຈະກວດສອບ ແລະ ຕິດຕໍ່ກັບທີ່ເບີ {confirmedBooking.guestPhone} ໂດຍໄວ.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-emerald-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700 tabular-nums">
                <div>ປະເພດຫ້ອງ: <strong className="text-stone-900">{confirmedBooking.roomType}</strong></div>
                <div>ວັນເຂົ້າພັກ: <strong className="font-mono-num">{formatDateLao(confirmedBooking.checkIn)}</strong></div>
                <div>ຜູ້ຈອງ: <strong className="text-stone-900">{confirmedBooking.guestName}</strong></div>
                <div>
                  ໄລຍະເວລາ: <strong>{confirmedBooking.nightsOrMonths} ເດືອນ</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`https://wa.me/${hotelInfo.whatsappNumber}?text=${encodeURIComponent(
                    `ສະບາຍດີ ${hotelInfo.hotelName}, ຂ້ອຍໄດ້ສົ່ງການຈອງຫ້ອງອອນລາຍລະຫັດ ${confirmedBooking.bookingCode} (${confirmedBooking.roomType}) ເຂົ້າພັກວັນທີ ${confirmedBooking.checkIn} ໄລຍະ ${confirmedBooking.nightsOrMonths} ເດືອນ ຊື່ ${confirmedBooking.guestName} (${confirmedBooking.guestPhone}).`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  ສົ່ງຂໍ້ຄວາມຢືນຢັນທາງ WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  ຈອງຫ້ອງອື່ນເພີ່ມເຕີມ
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleBookingSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">ປະເພດຫ້ອງທີ່ຕ້ອງການ *</label>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm bg-white focus:outline-none focus:border-teal-700"
                >
                  {liveTiers.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.title} — {formatKip(t.pricePerMonth)}/ເດືອນ
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  ຈຳນວນເດືອນທີ່ຕ້ອງການເຊົ່າ *
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  required
                  value={monthsCount}
                  onChange={(e) => setMonthsCount(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm font-mono-num focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">ຊື່ ແລະ ນາມສະກຸນຜູ້ຈອງ *</label>
                <input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="ຊື່ແທ້ຂອງທ່ານ..."
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">ເບີໂທ / WhatsApp ຕິດຕໍ່ *</label>
                <input
                  required
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="020 XXXX XXXX"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm font-mono-num focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">ວັນທີເຂົ້າພັກ *</label>
                  <input
                    type="date"
                    required
                    min={todayIso()}
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">ຈຳນວນຜູ້ເຂົ້າພັກ</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">ອີເມວ (ຖ້າມີ)</label>
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">ຄຳຂໍເພີ່ມເຕີມ / ເວລາເດີນທາງຮອດ</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ເຊັ່ນ: ຕ້ອງການຫ້ອງຊັ້ນລຸ່ມ, ເຂົ້າພັກຕອນແລງ..."
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="md:col-span-2 bg-stone-50 border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-stone-600 tabular-nums">
                  <p>ປະເພດ: <strong className="text-stone-900">{selectedTierSpec?.title || selectedTier}</strong></p>
                  <p className="mt-0.5">
                    ຄ່າເຊົ່າໂດຍປະມານ ({Math.max(1, Number(monthsCount) || 1)} ເດືອນ):{' '}
                    <strong className="text-base font-extrabold text-teal-800 font-mono-num">
                      {formatKip(estimatedTotal)}
                    </strong>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-teal-800 hover:bg-teal-900 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  {submitting ? 'ກຳລັງສົ່ງຂໍ້ມູນ...' : 'ຢືນຢັນສົ່ງຄຳຂໍຈອງຫ້ອງ'}
                </button>
              </div>
            </form>
          )}
        </div>
      </DraggableModal>

      <QRCodeModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} defaultTab="all" />
    </div>
  );
}
