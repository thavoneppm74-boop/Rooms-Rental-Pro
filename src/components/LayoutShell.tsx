import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  ChevronDown,
  CreditCard,
  Droplets,
  ExternalLink,
  FileText,
  Gauge,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  QrCode,
  Receipt,
  Settings,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { resolveAssetUrl, ROLE_LABELS } from '../constants/laos';
import { useRental } from '../context/RentalContext';
import type { ModuleKey } from '../types/rental';
import {
  computeAnchoredBillingPeriod,
  findRoomContract,
  formatDateLao,
  formatNum,
  formatPhoneLao,
  monthNow,
  normalizeRoomKey,
  resolveStartingMetersForBill,
  toNum,
} from '../utils/rentalMath';
import { PWAInstallButton } from './PWAInstallButton';
import { QRCodeModal } from './QRCodeModal';

const NAV_ITEMS: { key: ModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'ພາບລວມ & ລາຍງານ', icon: LayoutDashboard },
  { key: 'rooms', label: 'ຫ້ອງ & ອຸປະກອນ', icon: Home },
  { key: 'tenants', label: 'ຂໍ້ມູນຜູ້ເຊົ່າ', icon: Users },
  { key: 'contracts', label: 'ສັນຍາເຊົ່າ', icon: FileText },
  { key: 'bills', label: 'ບິນ & ຮັບເງິນ', icon: Receipt },
  { key: 'repairs', label: 'ສ້ອມແປງ', icon: Wrench },
  { key: 'finance', label: 'ບັນຊີການເງິນ', icon: CreditCard },
  { key: 'publicRooms', label: 'ຈັດການຫ້ອງພັກ', icon: Building2 },
  { key: 'notifications', label: 'ແຈ້ງເຕືອນຫ້ອງ', icon: Bell },
  { key: 'settings', label: 'ຕັ້ງຄ່າ & ສິດຜູ້ໃຊ້', icon: Settings },
];

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    activeView,
    setActiveView,
    hasPerm,
    logout,
    rooms,
    tenants,
    contracts,
    bills,
    systemAlerts,
    bookings,
    hotelProfile,
    setAppSurface,
    openNotificationComposer,
    saveQuickMeterReading,
    toast,
  } = useRental();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertPopoverOpen, setAlertPopoverOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const brandName = (hotelProfile.systemName || 'Rooms Rental Manage').trim() || 'Rooms Rental Manage';
  const brandLogo = resolveAssetUrl(hotelProfile.logoImage, '/app-logo.png');

  // Quick 2-box room + meter entry state
  const activeRooms = useMemo(
    () =>
      rooms
        .filter((r) => !r.deleted)
        .sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true })),
    [rooms],
  );
  const [selectedRoomKey, setSelectedRoomKey] = useState('');
  const [meterPopoverOpen, setMeterPopoverOpen] = useState(false);
  const [qFrom, setQFrom] = useState('');
  const [qTo, setQTo] = useState('');
  const [qWaterAfter, setQWaterAfter] = useState('');
  const [qElecAfter, setQElecAfter] = useState('');
  const [savingMeter, setSavingMeter] = useState(false);

  useEffect(() => {
    if (activeRooms.length === 0) {
      setSelectedRoomKey('');
      return;
    }
    const stillValid = activeRooms.some((r) => normalizeRoomKey(r.room) === normalizeRoomKey(selectedRoomKey));
    if (!stillValid) {
      const firstOccupied = activeRooms.find((r) => Boolean(findRoomContract(contracts, r.room)));
      setSelectedRoomKey((firstOccupied || activeRooms[0]).room);
    }
  }, [activeRooms, contracts, selectedRoomKey]);

  const selectedRoomObj = useMemo(
    () => activeRooms.find((r) => normalizeRoomKey(r.room) === normalizeRoomKey(selectedRoomKey)),
    [activeRooms, selectedRoomKey],
  );
  const selectedContract = useMemo(
    () => (selectedRoomObj ? findRoomContract(contracts, selectedRoomObj.room) : undefined),
    [contracts, selectedRoomObj],
  );
  const selectedTenant = useMemo(
    () =>
      selectedContract
        ? tenants.find((t) => !t.deleted && t.id === selectedContract.tenantId)
        : undefined,
    [tenants, selectedContract],
  );
  const selectedRoomPhone = formatPhoneLao(selectedContract?.phone || selectedTenant?.phone || '');

  const roomDraftBills = useMemo(() => {
    if (!selectedRoomObj) return [];
    const rKey = normalizeRoomKey(selectedRoomObj.room);
    return bills
      .filter((b) => !b.deleted && normalizeRoomKey(b.room) === rKey)
      .sort((a, b) => String(b.periodFrom || '').localeCompare(String(a.periodFrom || '')));
  }, [bills, selectedRoomObj]);

  const activeDraftBill = useMemo(
    () => roomDraftBills.find((b) => b.billStatus === 'draft'),
    [roomDraftBills],
  );

  const defaultPeriod = useMemo(() => {
    if (activeDraftBill?.periodFrom && activeDraftBill?.periodTo) {
      return {
        periodFrom: activeDraftBill.periodFrom,
        periodTo: activeDraftBill.periodTo,
      };
    }
    const computed = computeAnchoredBillingPeriod({
      moveIn: selectedContract?.moveIn,
      targetMonth: monthNow(),
      prevBillsForRoom: roomDraftBills,
    });
    return { periodFrom: computed.periodFrom, periodTo: computed.periodTo };
  }, [activeDraftBill, selectedContract?.moveIn, roomDraftBills]);

  const startingMeters = useMemo(() => {
    if (!selectedRoomObj) return { waterBefore: 0, electricityBefore: 0 };
    if (activeDraftBill) {
      return {
        waterBefore: toNum(activeDraftBill.waterBefore),
        electricityBefore: toNum(activeDraftBill.electricityBefore),
      };
    }
    return resolveStartingMetersForBill({
      bills,
      room: selectedRoomObj.room,
      periodFrom: qFrom || defaultPeriod.periodFrom,
      contract: selectedContract,
    });
  }, [selectedRoomObj, activeDraftBill, bills, qFrom, defaultPeriod.periodFrom, selectedContract]);

  // Sync quick meter inputs when changing selected room or opening popover
  useEffect(() => {
    setQFrom(defaultPeriod.periodFrom);
    setQTo(defaultPeriod.periodTo);
    const wVal = activeDraftBill ? toNum(activeDraftBill.waterAfter) : startingMeters.waterBefore;
    const eVal = activeDraftBill ? toNum(activeDraftBill.electricityAfter) : startingMeters.electricityBefore;
    setQWaterAfter(String(wVal));
    setQElecAfter(String(eVal));
  }, [selectedRoomObj?.id, activeDraftBill?.id, defaultPeriod.periodFrom, defaultPeriod.periodTo, startingMeters.waterBefore, startingMeters.electricityBefore]);

  const canQuickMeter = hasPerm('bills', 'create') || hasPerm('bills', 'edit');

  const handleSaveQuickMeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomObj || savingMeter) return;
    setSavingMeter(true);
    try {
      const res = await saveQuickMeterReading({
        room: selectedRoomObj.room,
        periodFrom: qFrom || defaultPeriod.periodFrom,
        periodTo: qTo || defaultPeriod.periodTo,
        waterAfter: toNum(qWaterAfter),
        electricityAfter: toNum(qElecAfter),
      });
      toast(
        res.created
          ? `ສ້າງບິນຮ່າງຫ້ອງ ${selectedRoomObj.room} ແລະ ບັນທຶກກົງເຕີແລ້ວ`
          : `ອັບເດດກົງເຕີຫ້ອງ ${selectedRoomObj.room} ເຂົ້າບິນຮ່າງແລ້ວ`,
        'success',
      );
      setMeterPopoverOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'ບໍ່ສາມາດບັນທຶກກົງເຕີໄດ້', 'error');
    } finally {
      setSavingMeter(false);
    }
  };

  const visibleNav = NAV_ITEMS.filter((item) => hasPerm(item.key, 'view'));
  const currentNav = NAV_ITEMS.find((n) => n.key === activeView);
  const urgentCount = systemAlerts.filter((a) => a.priority !== 'normal').length;
  const pendingBookingsCount = bookings.filter((b) => !b.deleted && b.status === 'pending').length;

  const renderQuickMeterPanel = () => (
    <div className="flex flex-wrap sm:flex-nowrap items-stretch gap-2 w-full sm:w-auto">
      {/* Box 1: Room selector + Tenant name + Phone + Billing Period */}
      <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 min-w-0 flex-1 sm:flex-initial">
        <select
          value={selectedRoomObj?.room || ''}
          onChange={(e) => setSelectedRoomKey(e.target.value)}
          className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-extrabold text-teal-800 focus:outline-none focus:border-teal-600 cursor-pointer shrink-0"
          title="ເລືອກຫ້ອງເພື່ອເບິ່ງຂໍ້ມູນ ແລະ ປ້ອນກົງເຕີ"
        >
          {activeRooms.map((r) => (
            <option key={r.id} value={r.room}>
              ຫ້ອງ {r.room}
            </option>
          ))}
        </select>
        <div className="min-w-0 text-[11px] leading-tight">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 truncate">
            <span className="truncate">{selectedContract?.tenantName || 'ຫ້ອງວ່າງ'}</span>
            {selectedRoomPhone && (
              <span className="inline-flex items-center gap-0.5 text-teal-700 font-mono-num font-semibold shrink-0">
                <Phone className="w-2.5 h-2.5" />
                {selectedRoomPhone}
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 font-mono-num truncate mt-0.5">
            ຮອບ: {formatDateLao(defaultPeriod.periodFrom)} – {formatDateLao(defaultPeriod.periodTo)}
          </p>
        </div>
      </div>

      {/* Box 2: Clickable Water/Electricity Meter Button & Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMeterPopoverOpen((v) => !v)}
          className={`h-full inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            meterPopoverOpen
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-teal-50/80 hover:bg-teal-100 text-teal-900 border-teal-200'
          }`}
          title="ກົດເພື່ອປ້ອນເລກກົງເຕີນ້ຳ-ໄຟທ້າຍຮອບລົງບິນຮ່າງ"
        >
          <Gauge className={`w-4 h-4 shrink-0 ${meterPopoverOpen ? 'text-white' : 'text-teal-700'}`} />
          <div className="text-left leading-tight">
            <p className="text-[11px] font-bold">ປ້ອນກົງເຕີນ້ຳ-ໄຟ</p>
            <p className={`text-[10px] font-mono-num ${meterPopoverOpen ? 'text-teal-100' : 'text-teal-700'}`}>
              ນ້ຳ {formatNum(qWaterAfter)} · ໄຟ {formatNum(qElecAfter)}
            </p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
        </button>

        {meterPopoverOpen && selectedRoomObj && (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-900/25 sm:bg-transparent"
              onClick={() => setMeterPopoverOpen(false)}
            />
            <form
              onSubmit={handleSaveQuickMeter}
              className="fixed inset-x-3 top-20 sm:inset-x-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    ບັນທຶກກົງເຕີທ້າຍຮອບ — ຫ້ອງ {selectedRoomObj.room}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedContract?.tenantName || 'ຫ້ອງວ່າງ'} · {activeDraftBill ? 'ອັບເດດບິນຮ່າງ' : 'ສ້າງບິນຮ່າງໃໝ່'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMeterPopoverOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">ເລີ່ມຮອບ</label>
                  <input
                    type="date"
                    required
                    value={qFrom}
                    onChange={(e) => setQFrom(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">ທ້າຍຮອບ</label>
                  <input
                    type="date"
                    required
                    value={qTo}
                    onChange={(e) => setQTo(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-2.5 space-y-1">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-sky-900">
                    <Droplets className="w-3.5 h-3.5 text-sky-600" />
                    ກົງເຕີນ້ຳລ້າສຸດ
                  </label>
                  <input
                    type="number"
                    min={startingMeters.waterBefore}
                    step="any"
                    required
                    value={qWaterAfter}
                    onChange={(e) => setQWaterAfter(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-sky-300 bg-white text-sm font-bold font-mono-num text-slate-900"
                  />
                  <p className="text-[10px] text-sky-800 font-mono-num">
                    ເກົ່າ {formatNum(startingMeters.waterBefore)} · ໃຊ້{' '}
                    {formatNum(Math.max(0, toNum(qWaterAfter) - startingMeters.waterBefore))} ໜ່ວຍ
                  </p>
                </div>

                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 space-y-1">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-amber-900">
                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                    ກົງເຕີໄຟລ້າສຸດ
                  </label>
                  <input
                    type="number"
                    min={startingMeters.electricityBefore}
                    step="any"
                    required
                    value={qElecAfter}
                    onChange={(e) => setQElecAfter(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-sm font-bold font-mono-num text-slate-900"
                  />
                  <p className="text-[10px] text-amber-800 font-mono-num">
                    ເກົ່າ {formatNum(startingMeters.electricityBefore)} · ໃຊ້{' '}
                    {formatNum(Math.max(0, toNum(qElecAfter) - startingMeters.electricityBefore))} ໜ່ວຍ
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMeterPopoverOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  ປິດ
                </button>
                <button
                  type="submit"
                  disabled={savingMeter}
                  className="px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingMeter ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກລົງບິນຮ່າງ'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-slate-50 flex print:h-auto print:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:h-screen bg-white border-r border-slate-200 no-print">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <img
            src={brandLogo}
            alt={brandName}
            onError={(e) => {
              e.currentTarget.src = '/app-logo.png';
            }}
            className="w-9 h-9 rounded-lg object-cover shrink-0 shadow-sm bg-white"
          />
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 truncate">{brandName}</p>
            <p className="text-[11px] text-slate-500 truncate">{hotelProfile.hotelName}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === 'notifications' && urgentCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-xs font-bold tabular-nums">
                    {urgentCount}
                  </span>
                )}
                {item.key === 'contracts' && pendingBookingsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold tabular-nums">
                    {pendingBookingsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
              {currentUser?.photoUrl ? (
                <img src={currentUser.photoUrl} alt={currentUser.displayName} className="w-full h-full object-cover" />
              ) : (
                (currentUser?.displayName || 'U').slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{currentUser?.displayName}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {currentUser ? ROLE_LABELS[currentUser.role] : ''}
              </p>
            </div>
          </div>
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => setAppSurface('public')}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            ໄປເບິ່ງແວບໄຊທ໌ຫ້ອງແຖວ
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ອອກຈາກລະບົບ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-full bg-white h-full flex flex-col border-r border-slate-200">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={brandLogo}
                  alt={brandName}
                  onError={(e) => {
                    e.currentTarget.src = '/app-logo.png';
                  }}
                  className="w-7 h-7 rounded-md object-cover shrink-0 bg-white"
                />
                <span className="font-bold text-slate-900 text-sm truncate">{brandName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveView(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive ? 'bg-teal-50 text-teal-800 font-semibold' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.key === 'notifications' && urgentCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-xs font-bold">
                        {urgentCount}
                      </span>
                    )}
                    {item.key === 'contracts' && pendingBookingsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold">
                        {pendingBookingsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              <PWAInstallButton variant="sidebar" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAppSurface('public');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-teal-200 bg-teal-50 text-xs font-semibold text-teal-800"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                ໄປເບິ່ງແວບໄຊທ໌ຫ້ອງແຖວ
              </button>
              <button
                type="button"
                onClick={logout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                ອອກຈາກລະບົບ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              {currentNav?.label}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canQuickMeter && activeRooms.length > 0 && (
              <div className="hidden md:flex items-center">{renderQuickMeterPanel()}</div>
            )}

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              title="QR Code ຈອງຫ້ອງອອນລາຍ & ຕິດຕາມຜ່ານມືຖື"
            >
              <QrCode className="w-4 h-4 text-teal-700" />
              <span className="hidden xl:inline">QR Code</span>
            </button>

            <PWAInstallButton variant="compact" className="hidden sm:inline-flex" />

            {hasPerm('notifications', 'view') && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAlertPopoverOpen((v) => !v)}
                  className="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <Bell className={`w-4 h-4 ${urgentCount > 0 ? 'text-red-600' : 'text-slate-500'}`} />
                  <span className="hidden xl:inline">ແຈ້ງເຕືອນ</span>
                  {systemAlerts.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold tabular-nums">
                      {systemAlerts.length}
                    </span>
                  )}
                </button>

                {alertPopoverOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        ແຈ້ງເຕືອນລະບົບ ({systemAlerts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAlertPopoverOpen(false);
                          setActiveView('notifications');
                        }}
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        ເປີດສູນແຈ້ງເຕືອນ →
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {systemAlerts.length === 0 ? (
                        <div className="p-4 text-xs text-slate-500 text-center">ບໍ່ມີລາຍການແຈ້ງເຕືອນຄ້າງ</div>
                      ) : (
                        systemAlerts.slice(0, 8).map((al) => (
                          <div key={al.id} className="p-3 hover:bg-slate-50">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">{al.title}</p>
                              <span
                                className={`text-[10px] font-bold shrink-0 px-1.5 py-0.5 rounded ${
                                  al.priority === 'urgent'
                                    ? 'bg-red-100 text-red-700'
                                    : al.priority === 'warning'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {al.priority === 'urgent' ? 'ດ່ວນ' : al.priority === 'warning' ? 'ເຕືອນ' : 'ແຈ້ງ'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{al.description}</p>
                            {hasPerm('notifications', 'create') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAlertPopoverOpen(false);
                                  openNotificationComposer({
                                    rooms: [al.room],
                                    category: al.category,
                                    priority: al.priority,
                                    title: al.title,
                                    message: al.suggestedMessage,
                                    relatedEntityType: al.relatedEntityType,
                                    relatedEntityId: al.relatedEntityId,
                                  });
                                }}
                                className="mt-1.5 text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                              >
                                ສົ່ງແຈ້ງເຕືອນຫາຫ້ອງ {al.room} →
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto print:overflow-visible">
          {canQuickMeter && activeRooms.length > 0 && (
            <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 no-print">
              {renderQuickMeterPanel()}
            </div>
          )}
          <div className="p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</div>
        </main>
      </div>

      <QRCodeModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} />
    </div>
  );
}
