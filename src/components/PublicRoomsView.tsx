import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Edit3,
  Globe,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_PUBLIC_SHOWCASE_TIERS,
  PRESET_ROOM_IMAGES,
  resolveAssetUrl,
} from '../constants/laos';
import { useRental } from '../context/RentalContext';
import type { PublicRoomShowcaseItem } from '../types/rental';
import {
  compressImageToDataUrl,
  findRoomContract,
  formatKip,
  todayIso,
  toNum,
} from '../utils/rentalMath';
import { DraggableModal } from './DraggableModal';
import { FormattedNumberInput } from './FormattedNumberInput';

export function PublicRoomsView() {
  const {
    firebaseUser,
    publicShowcase,
    rooms,
    contracts,
    loadedSettingIds,
    hasPerm,
    upsertDoc,
    confirmDialog,
    toast,
    setAppSurface,
  } = useRental();

  const canEdit = hasPerm('publicRooms', 'edit') || hasPerm('settings', 'edit');
  const canCreate = hasPerm('publicRooms', 'create') || canEdit;
  const canDelete = hasPerm('publicRooms', 'delete') || canEdit;

  const tiers = useMemo(
    () =>
      publicShowcase.tiers && publicShowcase.tiers.length > 0
        ? publicShowcase.tiers
        : DEFAULT_PUBLIC_SHOWCASE_TIERS,
    [publicShowcase.tiers],
  );

  const liveStatsByKey = useMemo(() => {
    const activeR = rooms.filter((r) => !r.deleted);
    const today = todayIso();
    const resolveTierKey = (roomTypeStr: string): string => {
      const lower = String(roomTypeStr || '').toLowerCase();
      const matched = tiers.find((spec) => {
        const tokens =
          spec.matchTokens && spec.matchTokens.length > 0
            ? spec.matchTokens
            : [spec.key.toLowerCase(), spec.title.toLowerCase()];
        return tokens.some((tok) => tok && lower.includes(tok.toLowerCase()));
      });
      return matched ? matched.key : tiers[0]?.key || 'Standard';
    };

    const map = new Map<string, { total: number; vacant: number }>();
    for (const t of tiers) {
      const matched = activeR.filter((r) => resolveTierKey(r.roomType) === t.key);
      const vacant = matched.filter((r) => !findRoomContract(contracts, r.room, today)).length;
      map.set(t.key, { total: matched.length, vacant });
    }
    return map;
  }, [rooms, contracts, tiers]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [fKey, setFKey] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fSubtitle, setFSubtitle] = useState('');
  const [fMonthly, setFMonthly] = useState('1200000');
  const [fBeds, setFBeds] = useState('');
  const [fSize, setFSize] = useState('');
  const [fAmenities, setFAmenities] = useState('');
  const [fMatchTokens, setFMatchTokens] = useState('');
  const [fImageUrl, setFImageUrl] = useState(PRESET_ROOM_IMAGES[0].url);
  const [saving, setSaving] = useState(false);

  const persistTiers = async (nextTiers: PublicRoomShowcaseItem[], summary: string) => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await upsertDoc(
        'settings',
        'publicShowcase',
        {
          kind: 'publicShowcase',
          tiers: nextTiers.map((t) => ({
            key: String(t.key || '').trim().slice(0, 80),
            title: String(t.title || '').trim().slice(0, 150),
            subtitle: String(t.subtitle || '').trim().slice(0, 500),
            pricePerMonth: Math.max(0, toNum(t.pricePerMonth)),
            pricePerNight: Math.max(0, toNum(t.pricePerNight || Math.round(toNum(t.pricePerMonth) / 8))),
            beds: String(t.beds || '').trim().slice(0, 120),
            sizeLabel: String(t.sizeLabel || '').trim().slice(0, 40),
            amenities: t.amenities.map((a) => String(a).trim()).filter(Boolean).slice(0, 12),
            imageUrl: String(t.imageUrl || PRESET_ROOM_IMAGES[0].url).trim().slice(0, 140000),
            matchTokens: t.matchTokens.map((m) => String(m).trim()).filter(Boolean).slice(0, 12),
          })),
          updatedByUid: firebaseUser.uid,
        },
        !loadedSettingIds.includes('publicShowcase'),
        { module: 'publicRooms', action: 'update', summary },
      );
      toast('ອັບເດດລາຍການຫ້ອງພັກໜ້າເວັບສຳເລັດແລ້ວ', 'success');
    } catch (err) {
      toast(`ບໍ່ສາມາດບັນທຶກໄດ້: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openAddModal = () => {
    setEditingIndex(null);
    setFKey('');
    setFTitle('');
    setFSubtitle('');
    setFMonthly('1200000');
    setFBeds('1 ຕຽງໃຫຍ່ Queen');
    setFSize('24 ຕມ.');
    setFAmenities('Wi-Fi ຟຣີ, ແອເຢັນ, ຕູ້ເຢັນ, ເຄື່ອງເຮັດນ້ຳອຸ່ນ');
    setFMatchTokens('');
    setFImageUrl(PRESET_ROOM_IMAGES[0].url);
    setModalOpen(true);
  };

  const openEditModal = (tier: PublicRoomShowcaseItem, idx: number) => {
    setEditingIndex(idx);
    setFKey(tier.key);
    setFTitle(tier.title);
    setFSubtitle(tier.subtitle);
    setFMonthly(String(tier.pricePerMonth || 0));
    setFBeds(tier.beds);
    setFSize(tier.sizeLabel);
    setFAmenities((tier.amenities || []).join(', '));
    setFMatchTokens((tier.matchTokens || []).join(', '));
    setFImageUrl(resolveAssetUrl(tier.imageUrl, PRESET_ROOM_IMAGES[0].url));
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 60000, 85000);
      setFImageUrl(dataUrl);
      toast('ອັບໂຫຼດຮູບຫ້ອງສຳເລັດ', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'ຮູບພາບໃຫຍ່ເກີນໄປ', 'error');
    }
  };

  const handleSaveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeTitle = fTitle.trim();
    if (!safeTitle) {
      toast('ກະລຸນາປ້ອນຊື່ປະເພດຫ້ອງພັກ', 'error');
      return;
    }
    const safeKey = fKey.trim() || safeTitle.split('(')[0].trim() || `Tier ${tiers.length + 1}`;
    const monthly = Math.max(0, toNum(fMonthly));
    const amenitiesArr = fAmenities
      .split(/[,|\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const tokensArr = (fMatchTokens || safeKey)
      .split(/[,|\n]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const nextItem: PublicRoomShowcaseItem = {
      key: safeKey,
      title: safeTitle,
      subtitle: fSubtitle.trim(),
      pricePerMonth: monthly,
      pricePerNight: Math.max(120000, Math.round(monthly / 8 / 10000) * 10000),
      beds: fBeds.trim() || '1 ຕຽງນອນ',
      sizeLabel: fSize.trim() || '24 ຕມ.',
      amenities: amenitiesArr,
      imageUrl: fImageUrl.trim() || PRESET_ROOM_IMAGES[0].url,
      matchTokens: tokensArr.length > 0 ? tokensArr : [safeKey.toLowerCase()],
    };

    const nextTiers = [...tiers];
    if (editingIndex !== null && editingIndex >= 0 && editingIndex < nextTiers.length) {
      nextTiers[editingIndex] = nextItem;
      await persistTiers(nextTiers, `ແກ້ໄຂຫ້ອງໜ້າເວັບ: ${safeTitle}`);
    } else {
      if (nextTiers.length >= 30) {
        toast('ສາມາດເພີ່ມໄດ້ສູງສຸດ 30 ລາຍການ', 'error');
        return;
      }
      nextTiers.push(nextItem);
      await persistTiers(nextTiers, `ເພີ່ມຫ້ອງໜ້າເວັບໃໝ່: ${safeTitle}`);
    }
    setModalOpen(false);
  };

  const handleDeleteTier = async (idx: number) => {
    const target = tiers[idx];
    if (!target) return;
    if (tiers.length <= 1) {
      toast('ຕ້ອງມີຢ່າງໜ້ອຍ 1 ລາຍການສະແດງຢູ່ໜ້າເວັບ', 'error');
      return;
    }
    const ok = await confirmDialog({
      title: 'ລຶບລາຍການຫ້ອງພັກໜ້າເວັບ',
      message: `ຕ້ອງການລຶບ "${target.title}" ອອກຈາກໜ້າເວັບອອນລາຍບໍ?`,
      confirmLabel: 'ລຶບ',
      danger: true,
    });
    if (!ok) return;
    const nextTiers = tiers.filter((_, i) => i !== idx);
    await persistTiers(nextTiers, `ລຶບຫ້ອງໜ້າເວັບ: ${target.title}`);
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= tiers.length) return;
    const nextTiers = [...tiers];
    const [moved] = nextTiers.splice(idx, 1);
    nextTiers.splice(targetIdx, 0, moved);
    await persistTiers(nextTiers, `ຈັດລຽງລຳດັບຫ້ອງໜ້າເວັບ: ${moved.title}`);
  };

  const handleResetDefaults = async () => {
    const ok = await confirmDialog({
      title: 'ຄືນຄ່າລາຍການຫ້ອງເລີ່ມຕົ້ນ',
      message: 'ຕ້ອງການຄືນຄ່າລາຍການຫ້ອງພັກ 6 ແບບເລີ່ມຕົ້ນບໍ?',
      confirmLabel: 'ຄືນຄ່າເລີ່ມຕົ້ນ',
    });
    if (!ok) return;
    await persistTiers(DEFAULT_PUBLIC_SHOWCASE_TIERS, 'ຄືນຄ່າລາຍການຫ້ອງໜ້າເວັບເລີ່ມຕົ້ນ 6 ແບບ');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">ຈັດການຫ້ອງພັກ (ສຳລັບສະແດງໜ້າເວັບ)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ເພີ່ມ, ລຶບ, ປ່ຽນຮູບພາບ, ລາຄາລາຍເດືອນ ແລະ ລາຍລະອຽດຂອງ "ປະເພດຫ້ອງພັກ &amp; ອັດຕາຄ່າບໍລິການ" ທີ່ສະແດງຢູ່ໜ້າເວັບອອນລາຍ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAppSurface('public')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-teal-700" />
            ໄປເບິ່ງແວບໄຊທ໌ຫ້ອງແຖວ
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResetDefaults()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ຄືນຄ່າ 6 ແບບເລີ່ມຕົ້ນ
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              disabled={saving}
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              ເພີ່ມປະເພດຫ້ອງພັກ
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {tiers.map((tier, idx) => {
          const stats = liveStatsByKey.get(tier.key) || { total: 0, vacant: 0 };
          return (
            <article
              key={`${tier.key}-${idx}`}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="relative h-48 bg-slate-100 overflow-hidden">
                <img
                  src={resolveAssetUrl(tier.imageUrl, PRESET_ROOM_IMAGES[0].url)}
                  alt={tier.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-slate-900/80 text-white px-2.5 py-1 rounded-md text-[11px] font-bold font-mono-num">
                  #{idx + 1} · {tier.key}
                </div>
                {stats.total > 0 && (
                  <div className="absolute bottom-3 left-3 bg-emerald-900/85 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold tabular-nums">
                    ວ່າງ {stats.vacant} / ທັງໝົດ {stats.total} ຫ້ອງ
                  </div>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">{tier.title}</h3>
                    <span className="text-xs font-mono-num text-slate-500 shrink-0">{tier.sizeLabel}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{tier.subtitle}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <BedDouble className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>{tier.beds}</span>
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(tier.amenities || []).map((am, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-500">ລາຄາລາຍເດືອນ:</span>
                    <span className="text-base font-extrabold text-teal-800 font-mono-num">
                      {formatKip(tier.pricePerMonth)} <span className="text-xs font-normal text-slate-500">/ ເດືອນ</span>
                    </span>
                  </div>

                  {canEdit && (
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || saving}
                          onClick={() => void handleMove(idx, -1)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          title="ຍ້າຍຂຶ້ນ"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tiers.length - 1 || saving}
                          onClick={() => void handleMove(idx, 1)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          title="ຍ້າຍລົງ"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(tier, idx)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          ແກ້ໄຂ
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleDeleteTier(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <DraggableModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
        title={editingIndex !== null ? 'ແກ້ໄຂລາຍການຫ້ອງພັກໜ້າເວັບ' : 'ເພີ່ມປະເພດຫ້ອງພັກໜ້າເວັບ'}
        subtitle="ຂໍ້ມູນທີ່ບັນທຶກຈະສະແດງຢູ່ໜ້າເວັບອອນລາຍ ແລະ ຟອມຈອງຫ້ອງທັນທີ"
      >
        <form onSubmit={handleSaveTier} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ຊື່ສະແດງປະເພດຫ້ອງ *</label>
              <input
                required
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                placeholder="ເຊັ່ນ: Standard (ຫ້ອງມາດຕະຖານ)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ລະຫັດໝວດຫ້ອງ (Key)</label>
              <input
                value={fKey}
                onChange={(e) => setFKey(e.target.value)}
                placeholder="ເຊັ່ນ: Standard"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ອັດຕາຄ່າເຊົ່າ / ເດືອນ (₭) *</label>
              <FormattedNumberInput
                min={0}
                required
                value={fMonthly}
                onValueChange={setFMonthly}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-num"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ຂະໜາດຫ້ອງ</label>
                <input
                  value={fSize}
                  onChange={(e) => setFSize(e.target.value)}
                  placeholder="24 ຕມ."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ປະເພດຕຽງ</label>
                <input
                  value={fBeds}
                  onChange={(e) => setFBeds(e.target.value)}
                  placeholder="1 ຕຽງໃຫຍ່"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ຄຳອະທິບາຍຫ້ອງ</label>
            <textarea
              rows={2}
              value={fSubtitle}
              onChange={(e) => setFSubtitle(e.target.value)}
              placeholder="ລາຍລະອຽດຈຸດເດັ່ນຂອງຫ້ອງ..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ສິ່ງອຳນວຍຄວາມສະດວກ (ຂັ້ນດ້ວຍຈຸດ ,)
              </label>
              <input
                value={fAmenities}
                onChange={(e) => setFAmenities(e.target.value)}
                placeholder="Wi-Fi ຟຣີ, ແອເຢັນ, ຕູ້ເຢັນ"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ຄຳຄົ້ນຈັບຄູ່ປະເພດຫ້ອງຈິງ (ຂັ້ນດ້ວຍ ,)
              </label>
              <input
                value={fMatchTokens}
                onChange={(e) => setFMatchTokens(e.target.value)}
                placeholder="standard, ທຳມະດາ, ມາດຕະຖານ"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">ຮູບພາບຫ້ອງພັກ</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                <span>ອັບໂຫຼດຮູບໃໝ່</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="h-28 rounded-lg overflow-hidden border border-slate-200 bg-white">
                <img
                  src={resolveAssetUrl(fImageUrl, PRESET_ROOM_IMAGES[0].url)}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <input
                  value={fImageUrl.startsWith('data:') ? '' : fImageUrl}
                  onChange={(e) => setFImageUrl(e.target.value)}
                  placeholder={fImageUrl.startsWith('data:') ? 'ກຳລັງໃຊ້ຮູບທີ່ອັບໂຫຼດຈາກເຄື່ອງ' : 'ຫຼື ວາງ URL ຮູບພາບ...'}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_ROOM_IMAGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setFImageUrl(preset.url)}
                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-teal-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              ຍົກເລີກ
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກຂໍ້ມູນຫ້ອງພັກ'}
            </button>
          </div>
        </form>
      </DraggableModal>
    </div>
  );
}
