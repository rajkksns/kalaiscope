'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

type LockupSize = 'sm' | 'md' | 'lg';

interface KalaiScopeMarkProps {
  className?: string;
}

interface KalaiScopeLockupProps {
  size?: LockupSize;
  showTamilBadge?: boolean;
  heading?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<
  LockupSize,
  {
    mark: string;
    wordmark: string;
    gap: string;
    pillText: string;
  }
> = {
  sm: {
    mark: 'size-9',
    wordmark: 'text-xl',
    gap: 'gap-2.5',
    pillText: 'text-[11px] px-2.5 py-0.5',
  },
  md: {
    mark: 'size-11',
    wordmark: 'text-2xl md:text-3xl',
    gap: 'gap-3',
    pillText: 'text-xs px-3 py-1',
  },
  lg: {
    mark: 'size-12 md:size-14',
    wordmark: 'text-3xl md:text-[2.5rem]',
    gap: 'gap-3.5',
    pillText: 'text-xs md:text-[13px] px-3 py-1',
  },
};

export function KalaiScopeMark({ className }: KalaiScopeMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ks-bg-${uid}`;
  const waveId = `ks-wave-${uid}`;

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 select-none', className)}
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#171133" />
          <stop offset="55%" stopColor="#2c1669" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id={waveId} x1="20" y1="64" x2="108" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#60a5fa" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="120" height="120" rx="28" fill={`url(#${bgId})`} />
      <rect
        x="5"
        y="5"
        width="118"
        height="118"
        rx="27"
        stroke="#8b5cf6"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <circle cx="64" cy="64" r="42" stroke="#c4b5fd" strokeOpacity="0.22" strokeWidth="2" />

      <g fillOpacity="0.92">
        <polygon points="64,20 75,39 64,46 53,39" fill="#a78bfa" />
        <polygon points="102,42 91,61 79,55 80,41" fill="#3b82f6" />
        <polygon points="102,86 80,87 79,73 91,67" fill="#10b981" />
        <polygon points="64,108 53,89 64,82 75,89" fill="#f59e0b" />
        <polygon points="26,86 37,67 49,73 48,87" fill="#06b6d4" />
        <polygon points="26,42 48,41 49,55 37,61" fill="#f43f5e" />
      </g>

      <circle
        cx="64"
        cy="64"
        r="24"
        fill="#110c27"
        fillOpacity="0.88"
        stroke="#c4b5fd"
        strokeOpacity="0.32"
        strokeWidth="1.5"
      />

      <path
        d="M 22 65 L 38 65 C 44 65 47 38 53 38 C 59 38 62 90 68 90 C 74 90 78 49 84 49 C 89 49 92 65 98 65 L 106 65"
        stroke={`url(#${waveId})`}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 22 65 L 38 65 C 44 65 47 38 53 38 C 59 38 62 90 68 90 C 74 90 78 49 84 49 C 89 49 92 65 98 65 L 106 65"
        stroke="#ffffff"
        strokeOpacity="0.92"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KalaiScopeLockup({
  size = 'md',
  showTamilBadge = true,
  heading = false,
  className,
}: KalaiScopeLockupProps) {
  const scale = SIZE_CLASSES[size];

  return (
    <div dir="ltr" className={cn('inline-flex flex-wrap items-center gap-2.5 select-none', className)}>
      {heading ? (
        <h1 className="sr-only">KalaiScope</h1>
      ) : (
        <span className="sr-only">KalaiScope</span>
      )}

      <div aria-hidden="true" className={cn('inline-flex items-center', scale.gap)}>
        <KalaiScopeMark className={scale.mark} />
        <span
          style={{ fontFamily: "var(--font-display, 'Source Serif 4', Georgia, serif)" }}
          className={cn(
            'font-bold tracking-tight leading-none text-foreground',
            scale.wordmark,
          )}
        >
          KalaiScope
        </span>
      </div>

      {showTamilBadge && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex items-center rounded-full border border-violet-400/30 bg-[#5b21b6] dark:bg-[#6d28d9] text-[#f5f3ff] shadow-2xs',
            scale.pillText,
          )}
        >
          <svg
            viewBox="0 0 72 22"
            className="h-[1.05em] w-auto fill-current"
            aria-hidden="true"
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
        </span>
      )}
    </div>
  );
}
