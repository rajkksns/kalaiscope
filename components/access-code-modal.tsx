'use client';

import { useState, useRef, useEffect, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useI18n } from '@/lib/hooks/use-i18n';
import { KalaiScopeLockup } from '@/components/brand/kalaiscope-lockup';
import { ArrowRight, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';

interface AccessCodeModalProps {
  open: boolean;
  onSuccess: () => void;
}

export function AccessCodeModal({ open, onSuccess }: AccessCodeModalProps) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code || loading) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/access-code/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });

      if (res.ok) {
        setSuccess(true);
        successTimerRef.current = setTimeout(onSuccess, 600);
      } else {
        setError(t('accessCode.error'));
        setCode('');
        inputRef.current?.focus();
      }
    } catch {
      setError(t('accessCode.error'));
      inputRef.current?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-testid="access-code-modal"
          className="dark fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-[#0c1814] text-[#f2f5ef]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          {/* Architectural ruled room grid behind threshold plate */}
          <div className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #8aa198 1px, transparent 1px), linear-gradient(to bottom, #8aa198 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />
            {/* Oversized cropped Tamil கலை chalk relief anchored at bottom-right */}
            <svg
              aria-hidden="true"
              viewBox="0 0 72 22"
              className="pointer-events-none absolute -bottom-8 -right-8 w-[420px] max-w-[75vw] text-[#f2f5ef] opacity-[0.035] fill-current"
            >
              <g>
                <path
                  transform="translate(1.68,17.2) scale(0.01025,-0.01025)"
                  d="M1751 347Q1751 262 1722.0 193.5Q1693 125 1640.5 77.0Q1588 29 1516.0 3.5Q1444 -22 1357 -22Q1336 -22 1311.0 -20.5Q1286 -19 1261.5 -15.5Q1237 -12 1214.5 -7.0Q1192 -2 1175 4V239Q1208 227 1248.0 218.5Q1288 210 1330 210Q1411 210 1445.5 246.0Q1480 282 1480 347Q1480 369 1474.5 394.0Q1469 419 1451.5 439.0Q1434 459 1401.5 472.5Q1369 486 1315 486H1142V450Q1142 338 1102.5 250.0Q1063 162 994.0 101.5Q925 41 830.5 9.5Q736 -22 626 -22Q514 -22 421.0 7.5Q328 37 261.0 91.5Q194 146 157.0 223.0Q120 300 120 395Q120 445 133.0 492.0Q146 539 173.5 579.5Q201 620 243.5 650.5Q286 681 344 698V1197H1578V958H1142V721H1330Q1391 721 1438.5 713.0Q1486 705 1523.0 692.5Q1560 680 1587.0 663.5Q1614 647 1634 630Q1696 576 1723.5 501.5Q1751 427 1751 347ZM887 486H516Q491 486 468.0 481.5Q445 477 427.5 465.5Q410 454 399.5 435.0Q389 416 389 387Q389 355 403.5 324.5Q418 294 447.5 269.5Q477 245 523.0 230.0Q569 215 632 215Q751 215 819.0 274.5Q887 334 887 457ZM887 958H597V721H887Z"
                />
                <path
                  transform="translate(21.12,17.2) scale(0.01025,-0.01025)"
                  d="M2011 45Q2041 102 2071.0 168.5Q2101 235 2125.0 306.0Q2149 377 2164.5 450.0Q2180 523 2180 594Q2180 689 2152.5 763.0Q2125 837 2075.5 888.0Q2026 939 1958.5 965.5Q1891 992 1811 992Q1784 992 1751.5 989.0Q1719 986 1695 979Q1785 890 1838.5 767.5Q1892 645 1892 491Q1892 380 1862.5 285.5Q1833 191 1777.5 123.0Q1722 55 1642.0 16.5Q1562 -22 1461 -22Q1355 -22 1274.0 19.0Q1193 60 1138.0 129.5Q1083 199 1055.0 290.0Q1027 381 1027 481Q1027 617 1078.5 740.0Q1130 863 1233 967Q1173 980 1106.5 986.0Q1040 992 981 992Q854 992 761.0 967.0Q668 942 603.0 903.5Q538 865 497.5 818.0Q457 771 434.5 727.5Q412 684 404.0 649.5Q396 615 396 600L402 599Q444 634 503.0 659.5Q562 685 636 685Q700 685 758.0 663.5Q816 642 860.0 599.5Q904 557 929.5 495.0Q955 433 955 352Q955 266 925.0 196.5Q895 127 844.0 78.5Q793 30 724.5 4.0Q656 -22 579 -22Q475 -22 392.0 23.0Q309 68 251.0 144.5Q193 221 161.5 322.0Q130 423 130 536Q130 702 197.0 831.5Q264 961 380.0 1049.0Q496 1137 652.5 1183.0Q809 1229 989 1229Q1040 1229 1096.5 1225.0Q1153 1221 1213.0 1210.5Q1273 1200 1334.5 1183.0Q1396 1166 1455 1140Q1533 1184 1624.5 1206.5Q1716 1229 1815 1229Q1951 1229 2067.0 1186.0Q2183 1143 2268.0 1062.0Q2353 981 2401.0 864.5Q2449 748 2449 601Q2449 529 2437.0 449.5Q2425 370 2402.5 289.0Q2380 208 2348.0 129.5Q2316 51 2276 -19ZM1455 899Q1414 864 1384.5 817.5Q1355 771 1336.0 719.5Q1317 668 1307.5 612.5Q1298 557 1298 504Q1298 445 1309.0 392.0Q1320 339 1341.0 298.5Q1362 258 1393.0 234.5Q1424 211 1465 211Q1504 211 1533.5 233.0Q1563 255 1583.0 292.0Q1603 329 1613.0 378.5Q1623 428 1623 484Q1623 540 1612.5 599.5Q1602 659 1581.0 714.0Q1560 769 1528.5 817.0Q1497 865 1455 899ZM697 340Q697 395 662.5 429.0Q628 463 572 463Q543 463 518.0 453.5Q493 444 473.5 427.5Q454 411 443.0 388.0Q432 365 432 337Q432 310 443.0 287.0Q454 264 472.5 246.5Q491 229 516.0 219.5Q541 210 569 210Q597 210 621.0 220.0Q645 230 661.5 247.0Q678 264 687.5 288.0Q697 312 697 340Z"
                />
                <path
                  transform="translate(47.76,17.2) scale(0.01025,-0.01025)"
                  d="M2081 603Q2081 477 2049.5 363.5Q2018 250 1953.5 164.5Q1889 79 1791.5 28.5Q1694 -22 1562 -22Q1457 -22 1383.5 2.0Q1310 26 1260.5 68.5Q1211 111 1181.5 167.5Q1152 224 1135.0 289.5Q1118 355 1110.0 425.5Q1102 496 1095 565Q1087 649 1074.5 726.0Q1062 803 1031.5 862.5Q1001 922 946.5 957.0Q892 992 800 992Q725 992 651.5 966.5Q578 941 519.5 891.5Q461 842 424.5 770.5Q388 699 388 608Q388 607 388.0 603.5Q388 600 389 592H395Q449 640 512.0 662.5Q575 685 639 685Q700 685 757.5 664.0Q815 643 859.0 601.5Q903 560 929.5 497.5Q956 435 956 352Q956 265 927.0 195.5Q898 126 847.5 78.0Q797 30 730.0 4.0Q663 -22 587 -22Q484 -22 399.5 24.0Q315 70 255.0 149.5Q195 229 162.5 336.0Q130 443 130 564Q130 728 187.5 852.5Q245 977 341.5 1060.5Q438 1144 563.5 1186.5Q689 1229 825 1229Q937 1229 1017.0 1202.0Q1097 1175 1152.5 1128.5Q1208 1082 1242.5 1020.0Q1277 958 1297.5 888.0Q1318 818 1328.0 744.5Q1338 671 1344 601Q1353 509 1362.0 438.0Q1371 367 1392.0 318.5Q1413 270 1452.0 244.5Q1491 219 1560 219Q1627 219 1675.0 243.5Q1723 268 1753.5 315.0Q1784 362 1798.0 430.5Q1812 499 1812 586Q1812 665 1800.5 737.0Q1789 809 1766.5 877.0Q1744 945 1710.5 1012.0Q1677 1079 1632 1147L1890 1218Q1992 1057 2036.5 903.5Q2081 750 2081 603ZM697 334Q697 391 664.0 426.5Q631 462 577 462Q550 462 526.5 452.5Q503 443 485.5 425.5Q468 408 458.0 384.0Q448 360 448 332Q448 304 457.5 280.0Q467 256 484.5 238.5Q502 221 525.0 211.0Q548 201 575 201Q602 201 624.5 211.0Q647 221 663.0 239.0Q679 257 688.0 281.0Q697 305 697 334Z"
                />
              </g>
            </svg>
          </div>

          {/* Asymmetric Lecture Hall Threshold Plate */}
          <motion.div
            className="relative z-10 mx-4 w-full max-w-2xl"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="ks-chalkboard grid grid-cols-1 overflow-hidden rounded-md border border-[#264237] shadow-[0_28px_60px_-24px_rgba(0,0,0,0.75)] md:grid-cols-[0.95fr_1.05fr]">
              {/* Left panel: Architectural hall doorplate */}
              <div className="flex flex-col justify-between border-b border-[#233d33] bg-[#0b1813]/85 p-6 md:border-b-0 md:border-r md:p-7">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#eab308]">
                    00 / THRESHOLD · ECE
                  </p>
                  <div className="mt-4">
                    <KalaiScopeLockup size="sm" showTamilBadge />
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="flex items-center gap-2.5 border-t border-[#233d33] pt-4">
                    <img
                      src="/avatars/teacher.png"
                      alt=""
                      aria-hidden="true"
                      className="size-8 shrink-0 rounded-sm object-cover ring-1 ring-[#eab308]/45"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#f2f5ef]">
                        Mr.Rajkumar KK
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#96aba2]">
                        ECE · SNS Institutions
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#96aba2]">{t('home.slogan')}</p>
                </div>
              </div>

              {/* Right panel: Chalk passkey slot */}
              <div className="flex flex-col justify-between p-6 md:p-7">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#2dd4bf]">
                    PASSKEY REQUIRED
                  </p>
                  <h1
                    id={titleId}
                    style={{ fontFamily: "var(--font-display, 'Source Serif 4', Georgia, serif)" }}
                    className="mt-2 text-2xl font-bold tracking-tight text-[#f2f5ef]"
                  >
                    {t('accessCode.title')}
                  </h1>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                    <div>
                      <label htmlFor={inputId} className="sr-only">
                        {t('accessCode.placeholder')}
                      </label>
                      <div className="relative">
                        <input
                          id={inputId}
                          ref={inputRef}
                          type={showCode ? 'text' : 'password'}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? errorId : undefined}
                          placeholder={t('accessCode.placeholder')}
                          value={code}
                          onChange={(e) => {
                            setCode(e.target.value);
                            if (error) setError('');
                          }}
                          className={`
                            w-full rounded-sm border bg-[#0b1713] px-3.5 py-3 pr-22 font-mono text-base sm:text-sm text-[#f2f5ef]
                            outline-none transition-colors placeholder:font-sans placeholder:text-[#789087]
                            focus:border-[#eab308] focus:ring-2 focus:ring-[#eab308]/25
                            ${error ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/25' : 'border-[#274439]'}
                          `}
                          disabled={loading || success}
                          autoComplete="off"
                        />
                        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                          <button
                            type="button"
                            data-testid="access-code-visibility-toggle"
                            aria-label={showCode ? 'Hide access code' : 'Show access code'}
                            aria-pressed={showCode}
                            onClick={() => {
                              setShowCode((prev) => !prev);
                              inputRef.current?.focus();
                            }}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-[#96aba2] transition-colors hover:bg-[#172b24] hover:text-[#f2f5ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                          >
                            {showCode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                          <button
                            type="submit"
                            aria-label={t('accessCode.title')}
                            disabled={!code || loading || success}
                            className={`
                              flex size-8 items-center justify-center rounded-sm transition-colors
                              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]
                              ${
                                code && !loading && !success
                                  ? 'cursor-pointer bg-[#eab308] text-[#101915] hover:bg-[#facc15]'
                                  : 'cursor-default bg-[#172b24] text-[#6d857b]'
                              }
                            `}
                          >
                            {loading ? (
                              <LoaderCircle className="size-4 animate-spin" />
                            ) : success ? (
                              <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                              >
                                <ShieldCheck className="size-4 text-[#101915]" />
                              </motion.div>
                            ) : (
                              <ArrowRight className="size-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <AnimatePresence mode="wait">
                      {error && (
                        <motion.p
                          id={errorId}
                          role="alert"
                          className="rounded-sm border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs font-medium text-[#fca5a5]"
                          initial={{ opacity: 0, y: -4, height: 0 }}
                          animate={{ opacity: 1, y: 0, height: 'auto' }}
                          exit={{ opacity: 0, y: -4, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          {error}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </form>
                </div>

                <p className="mt-6 border-t border-[#233d33] pt-3 font-mono text-[11px] text-[#789087]">
                  {t('accessCode.attribution')}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
