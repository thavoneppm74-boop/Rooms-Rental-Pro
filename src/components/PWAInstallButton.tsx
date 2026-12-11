import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Laptop, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'compact';
  className?: string;
  showWhenInstalled?: boolean;
}

const FIREBASE_HOSTING_URL = 'https://rooms-rental-pro-manage.web.app';

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = '',
  showWhenInstalled = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);

  const standaloneUrl = useMemo(() => {
    if (typeof window === 'undefined') return FIREBASE_HOSTING_URL;
    return window.location.origin;
  }, []);

  if (isInstalled) {
    if (!showWhenInstalled) return null;
    return (
      <div
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ${
          variant === 'sidebar' ? 'w-full' : ''
        } ${className}`}
      >
        <Laptop className="w-3.5 h-3.5 shrink-0" />
        <span>ຕິດຕັ້ງເປັນແອັບແລ້ວ</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap ${
          variant === 'sidebar'
            ? 'w-full px-3 py-1.5 text-xs'
            : variant === 'compact'
              ? 'px-2.5 py-1.5 text-xs'
              : 'px-3 py-1.5 text-xs'
        } ${className}`}
        title="ຕິດຕັ້ງແອັບລົງໜ້າຈໍ (PWA)"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>ຕິດຕັ້ງແອັບ</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 font-semibold hover:bg-teal-100 transition-colors cursor-pointer whitespace-nowrap ${
            variant === 'sidebar'
              ? 'w-full px-3 py-1.5 text-xs'
              : 'px-3 py-1.5 text-xs'
          } ${className}`}
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>ຕິດຕັ້ງໃສ່ໜ້າຈໍ</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
            <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-bold text-slate-900">ຕິດຕັ້ງແອັບເທິງ iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-slate-600 list-decimal pl-5">
                <li>
                  ກົດປຸ່ມ <strong className="text-slate-900">Share (ແບ່ງປັນ)</strong> ຢູ່ແຖບດ້ານລຸ່ມຂອງ Safari.
                </li>
                <li>
                  ເລື່ອນລົງ ແລ້ວເລືອກ <strong className="text-slate-900">Add to Home Screen (ເພີ່ມໃສ່ໜ້າຈໍຫຼັກ)</strong>.
                </li>
                <li>
                  ກົດ <strong className="text-slate-900">Add (ເພີ່ມ)</strong> ເພື່ອສ້າງໄອຄ້ອນແອັບ.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                ປິດໜ້າຕ່າງ
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowDesktopGuide(true)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 font-semibold hover:bg-teal-100 transition-colors cursor-pointer whitespace-nowrap ${
          variant === 'sidebar'
            ? 'w-full px-3 py-1.5 text-xs'
            : variant === 'compact'
              ? 'px-2.5 py-1.5 text-xs'
              : 'px-3 py-1.5 text-xs'
        } ${className}`}
        title="ວິທີຕິດຕັ້ງລົງໂນດບຸກ / ມືຖື"
      >
        <Laptop className="w-3.5 h-3.5 shrink-0" />
        <span>ຕິດຕັ້ງລົງຄອມ/ມືຖື</span>
      </button>

      {showDesktopGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img src="/app-logo.png" alt="Rooms Rental Manage" className="w-8 h-8 rounded-lg object-cover border border-slate-200" />
                <h3 className="text-base font-bold text-slate-900">ຕິດຕັ້ງ Rooms Rental Manage</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDesktopGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 space-y-2 text-xs text-teal-900">
              <p className="font-bold">1. ຕິດຕັ້ງຜ່ານບລາວເຊີທັນທີ (Windows / Mac ໂນດບຸກ)</p>
              <p className="leading-relaxed">
                ກົດປຸ່ມດ້ານລຸ່ມເພື່ອເປີດໜ້າເຕັມໃນ Chrome ຫຼື Edge ແລ້ວກົດໄອຄ້ອນ <strong className="text-teal-950">Install (ຮູບຈໍຄອມ + ລູກສອນລົງ)</strong> ທີ່ມຸມຂວາຂອງແຖບ URL (ຫຼື Safari on Mac: <strong className="text-teal-950">File → Add to Dock</strong>) ເພື່ອສ້າງໄອຄ້ອນລົງໜ້າຈໍ ແລະ Taskbar ໄດ້ເລີຍ.
              </p>
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>ເປີດແທັບເຕັມເພື່ອຕິດຕັ້ງແອັບ</span>
              </a>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs text-slate-700">
              <p className="font-bold text-slate-900">2. ຫຼື ຕິດຕັ້ງຜ່ານໄຟລ໌ໂຄງການທີ່ດາວໂຫຼດ</p>
              <p className="leading-relaxed">
                ຖ້າທ່ານດາວໂຫຼດໂຟລເດີໂຄງການລົງເຄື່ອງ, ສາມາດດັບເບີ້ນຄລິກ <span className="font-mono-num font-semibold text-slate-900">Install-Rooms-Rental-Manage.bat</span> (Windows) ຫຼື <span className="font-mono-num font-semibold text-slate-900">Install-Rooms-Rental-Manage.command</span> (Mac) ເພື່ອ Deploy ຂຶ້ນ Firebase Hosting ແລະ ສ້າງຊອດຄັດໄອຄ້ອນໃສ່ Desktop / Taskbar ອັດຕະໂນມັດ.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowDesktopGuide(false)}
              className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              ປິດໜ້າຕ່າງ
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>ໂໝດອອບໄລນ໌ — ກຳລັງໃຊ້ຂໍ້ມູນທີ່ບັນທຶກໄວ້ຊົ່ວຄາວ</span>
    </div>
  );
};
