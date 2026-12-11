import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AlertCircle, CalendarCheck, Check, Copy, Download, Globe, QrCode, Smartphone } from 'lucide-react';
import { useRental } from '../context/RentalContext';
import { DraggableModal } from './DraggableModal';

interface QRCodeModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'all' | 'booking' | 'admin';
}

const SHARED_APP_URL = 'https://ais-pre-6gunhgagf5ijlqhpilgepe-249391339371.asia-east1.run.app';
const FIREBASE_HOSTING_URL = 'https://rooms-rental-pro-manage.web.app';

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ open, onClose, defaultTab = 'all' }) => {
  const { hotelProfile, publicCatalog, toast } = useRental();
  const displayTitle = publicCatalog?.hotelName || hotelProfile.hotelName;
  const systemTitle = (publicCatalog?.systemName || hotelProfile.systemName || 'Rooms Rental Manage').trim() || 'Rooms Rental Manage';

  const currentOrigin = useMemo(() => {
    if (typeof window === 'undefined') return FIREBASE_HOSTING_URL;
    return window.location.origin;
  }, []);

  const defaultBaseUrl = useMemo(() => {
    if (currentOrigin.includes('ais-dev-')) return FIREBASE_HOSTING_URL;
    return currentOrigin;
  }, [currentOrigin]);

  const [baseUrl, setBaseUrl] = useState<string>(defaultBaseUrl);

  const normalizedBaseUrl = useMemo(() => {
    const trimmed = baseUrl.trim().replace(/\/+$/, '');
    if (!trimmed) return defaultBaseUrl;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }, [baseUrl, defaultBaseUrl]);

  const bookingUrl = `${normalizedBaseUrl}/?booking=1`;
  const adminUrl = `${normalizedBaseUrl}/?portal=admin`;
  const isDevUrl = normalizedBaseUrl.includes('ais-dev-');

  const [bookingQr, setBookingQr] = useState('');
  const [adminQr, setAdminQr] = useState('');
  const [copiedKey, setCopiedKey] = useState<'booking' | 'admin' | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const opts: QRCode.QRCodeToDataURLOptions = {
      width: 320,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    };
    Promise.all([QRCode.toDataURL(bookingUrl, opts), QRCode.toDataURL(adminUrl, opts)])
      .then(([bData, aData]) => {
        if (!cancelled) {
          setBookingQr(bData);
          setAdminQr(aData);
        }
      })
      .catch(() => {
        // Ignore QR generation error
      });
    return () => {
      cancelled = true;
    };
  }, [open, bookingUrl, adminUrl]);

  const handleCopy = async (url: string, key: 'booking' | 'admin') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      toast('ສຳເນົາລິ້ງສຳເລັດແລ້ວ', 'success');
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      toast('ບໍ່ສາມາດສຳເນົາລິ້ງໄດ້', 'error');
    }
  };

  return (
    <DraggableModal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[70]"
      title="QR Code ຈອງຫ້ອງອອນລາຍ & ຕິດຕາມຜ່ານມືຖື"
      subtitle={`${displayTitle} · ${systemTitle}`}
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3 text-xs text-teal-900 flex items-start gap-2.5">
          <QrCode className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            ສະແກນ QR Code ດ້ານລຸ່ມເພື່ອເປີດໜ້າຈອງຫ້ອງອອນລາຍສຳລັບລູກຄ້າ ຫຼື ເຂົ້າລະບົບບໍລິຫານ ແລະ ຕິດຕາມຫ້ອງເຊົ່າຜ່ານໂທລະສັບສຳລັບເຈົ້າຂອງ/ຜູ້ຈັດການ.
          </p>
        </div>

        {/* URL Domain Selector */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Globe className="w-3.5 h-3.5 text-teal-700" />
              ເລືອກລິ້ງປາຍທາງຂອງ QR Code:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBaseUrl(FIREBASE_HOSTING_URL)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  normalizedBaseUrl === FIREBASE_HOSTING_URL
                    ? 'bg-teal-700 text-white'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Firebase Hosting
              </button>
              <button
                type="button"
                onClick={() => setBaseUrl(SHARED_APP_URL)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  normalizedBaseUrl === SHARED_APP_URL
                    ? 'bg-teal-700 text-white'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Shared App (AI Studio)
              </button>
              {currentOrigin !== SHARED_APP_URL && currentOrigin !== FIREBASE_HOSTING_URL && (
                <button
                  type="button"
                  onClick={() => setBaseUrl(currentOrigin)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    normalizedBaseUrl === currentOrigin
                      ? 'bg-teal-700 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  URL ປັດຈຸບັນ
                </button>
              )}
            </div>
          </div>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num text-slate-800 focus:border-teal-600 focus:outline-none"
          />
          {isDevUrl && (
            <p className="flex items-start gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                ລິ້ງ <span className="font-mono-num">ais-dev-...</span> ໃຊ້ໄດ້ສະເພາະໜ້າພັດທະນາ — ໃຫ້ເລືອກ <strong>Firebase Hosting</strong> (ຫຼັງ Deploy ຜ່ານໄຟລ໌ຕິດຕັ້ງ) ຫຼື <strong>Shared App</strong> (ຫຼັງກົດ Share ໃນ AI Studio).
              </span>
            </p>
          )}
        </div>

        <div className={`grid grid-cols-1 ${defaultTab === 'all' ? 'sm:grid-cols-2' : ''} gap-4`}>
          {(defaultTab === 'all' || defaultTab === 'booking') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center space-y-3 shadow-sm">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 bg-teal-50 px-3 py-1 rounded-lg">
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>QR ຈອງຫ້ອງອອນລາຍ (ສຳລັບລູກຄ້າ)</span>
              </div>
              <div className="w-48 h-48 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center">
                {bookingQr ? (
                  <img src={bookingQr} alt="QR Code ຈອງຫ້ອງອອນລາຍ" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-xs text-slate-400">ກຳລັງສ້າງ QR...</div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 break-all font-mono-num px-2">{bookingUrl}</p>
              <div className="w-full flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(bookingUrl, 'booking')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedKey === 'booking' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'booking' ? 'ສຳເນົາແລ້ວ' : 'ສຳເນົາລິ້ງ'}
                </button>
                {bookingQr && (
                  <a
                    href={bookingQr}
                    download="qr-booking-rooms-rental-manage.png"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    ດາວໂຫຼດ QR
                  </a>
                )}
              </div>
            </div>
          )}

          {(defaultTab === 'all' || defaultTab === 'admin') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center space-y-3 shadow-sm">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                <Smartphone className="w-3.5 h-3.5 text-amber-700" />
                <span>QR ຜູ້ບໍລິຫານ / ເຈົ້າຂອງຕິດຕາມທາງມືຖື</span>
              </div>
              <div className="w-48 h-48 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center">
                {adminQr ? (
                  <img src={adminQr} alt="QR Code ຜູ້ບໍລິຫານ" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-xs text-slate-400">ກຳລັງສ້າງ QR...</div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 break-all font-mono-num px-2">{adminUrl}</p>
              <div className="w-full flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(adminUrl, 'admin')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedKey === 'admin' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'admin' ? 'ສຳເນົາແລ້ວ' : 'ສຳເນົາລິ້ງ'}
                </button>
                {adminQr && (
                  <a
                    href={adminQr}
                    download="qr-admin-rooms-rental-manage.png"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    ດາວໂຫຼດ QR
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </DraggableModal>
  );
};
