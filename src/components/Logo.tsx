import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// The approved logo (2026-12-26): the Λ of Marcellus with Epopeia's three
// dots, then the name CΛNTO. Paths, not text, so it never waits for a font.
export const LAMBDA =
  "M2530 0V-4Q2532 -9 2533 -19Q2534 -29 2534 -37Q2534 -68 2526 -106Q2517 -143 2493 -199L2050 -1198L1622 -207Q1607 -170 1590 -126Q1573 -82 1573 -37Q1573 -25 1575 -16Q1577 -8 1579 -4V0H1374V-4Q1393 -23 1420 -72Q1447 -121 1479 -193L2052 -1465H2132L2675 -242Q2694 -199 2714 -159Q2735 -119 2753 -86Q2771 -54 2785 -32Q2799 -10 2804 -4V0Z";
const NAME =
  "M1221 -1214 1212 -1210Q1134 -1282 1024 -1325Q915 -1368 784 -1368Q658 -1368 553 -1328Q448 -1289 372 -1214Q297 -1139 255 -1030Q213 -921 213 -782Q213 -629 253 -496Q293 -364 372 -267Q451 -170 570 -114Q688 -59 846 -59Q903 -59 960 -71Q1017 -83 1070 -106Q1122 -130 1168 -164Q1215 -197 1253 -240L1264 -233L1184 -29Q1109 0 1018 16Q928 31 836 31Q651 31 498 -22Q344 -76 234 -174Q123 -272 62 -410Q0 -547 0 -715Q0 -810 24 -902Q49 -994 96 -1077Q143 -1160 212 -1230Q281 -1299 370 -1350Q458 -1401 564 -1430Q671 -1458 795 -1458Q988 -1458 1153 -1399Z M2530 0V-4Q2532 -9 2533 -19Q2534 -29 2534 -37Q2534 -68 2526 -106Q2517 -143 2493 -199L2050 -1198L1622 -207Q1607 -170 1590 -126Q1573 -82 1573 -37Q1573 -25 1575 -16Q1577 -8 1579 -4V0H1374V-4Q1393 -23 1420 -72Q1447 -121 1479 -193L2052 -1465H2132L2675 -242Q2694 -199 2714 -159Q2735 -119 2753 -86Q2771 -54 2785 -32Q2799 -10 2804 -4V0Z M2963 -1434 3993 -338V-1042Q3993 -1127 3991 -1190Q3989 -1254 3985 -1300Q3981 -1347 3976 -1378Q3970 -1409 3964 -1430V-1434H4142V-1430Q4136 -1409 4131 -1378Q4126 -1347 4122 -1300Q4118 -1254 4116 -1190Q4114 -1127 4114 -1042V20H4079L3049 -1075V-391Q3049 -306 3051 -242Q3053 -179 3057 -133Q3061 -87 3066 -56Q3071 -25 3077 -4V0H2899V-4Q2905 -25 2910 -56Q2916 -87 2920 -133Q2924 -179 2926 -242Q2928 -306 2928 -391V-1042Q2928 -1127 2926 -1190Q2924 -1254 2920 -1300Q2916 -1347 2910 -1378Q2905 -1409 2899 -1430V-1434Z M4812 -1346Q4694 -1346 4599 -1336Q4504 -1325 4435 -1313Q4355 -1298 4292 -1280L4321 -1442Q4333 -1441 4357 -1440Q4381 -1439 4410 -1438Q4440 -1437 4472 -1436Q4505 -1436 4534 -1436Q4563 -1435 4586 -1434Q4608 -1434 4618 -1434H5189Q5199 -1434 5222 -1434Q5244 -1435 5273 -1436Q5302 -1436 5334 -1436Q5367 -1437 5396 -1438Q5426 -1439 5450 -1440Q5474 -1441 5486 -1442L5515 -1280Q5451 -1298 5371 -1313Q5302 -1325 5207 -1336Q5112 -1346 4994 -1346V-391Q4994 -306 4996 -242Q4999 -179 5002 -133Q5006 -87 5012 -56Q5017 -25 5023 -4V0H4784V-4Q4790 -25 4795 -56Q4800 -87 4804 -133Q4808 -179 4810 -242Q4812 -306 4812 -391Z M6290 -1458Q6457 -1458 6598 -1404Q6740 -1349 6843 -1250Q6946 -1152 7004 -1014Q7062 -876 7062 -709Q7062 -614 7040 -522Q7018 -430 6976 -348Q6933 -266 6871 -196Q6809 -127 6730 -76Q6650 -26 6554 2Q6458 31 6347 31Q6180 31 6038 -22Q5897 -76 5794 -174Q5691 -272 5633 -410Q5575 -547 5575 -715Q5575 -810 5597 -902Q5619 -994 5662 -1077Q5704 -1160 5766 -1230Q5827 -1299 5906 -1350Q5986 -1401 6082 -1430Q6179 -1458 6290 -1458ZM6347 -59Q6458 -59 6550 -99Q6642 -139 6708 -215Q6775 -291 6812 -400Q6849 -510 6849 -649Q6849 -803 6814 -934Q6778 -1066 6708 -1162Q6638 -1259 6534 -1314Q6429 -1368 6290 -1368Q6179 -1368 6087 -1328Q5995 -1289 5928 -1214Q5862 -1139 5825 -1030Q5788 -921 5788 -782Q5788 -629 5823 -496Q5858 -364 5928 -267Q5998 -170 6103 -114Q6208 -59 6347 -59Z";

const DOTS = [1499, 2089, 2679];

/** Only the symbol. The letter follows `currentColor`; the dots are gold. */
export function LogoSymbol({ className, dots = "fill-gold" }: { className?: string; dots?: string }) {
  return (
    <svg viewBox="1354 -1475 1470 1885" aria-hidden className={cn("shrink-0", className)}>
      <path fill="currentColor" stroke="currentColor" strokeWidth={60} d={LAMBDA} />
      <g className={dots}>
        {DOTS.map((cx) => (
          <circle key={cx} cx={cx} cy={290} r={150} />
        ))}
      </g>
    </svg>
  );
}

/** Symbol + name. `onDark` is for the petróleo-noite menu and footers. */
export function Logo({
  onDark = false,
  compact = false,
  className,
}: {
  onDark?: boolean;
  /** Only the symbol (the narrow menu). */
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={t.app.name}
      className={cn(
        "inline-flex items-center gap-3",
        onDark ? "text-white" : "text-primary",
        className,
      )}
    >
      <LogoSymbol className="h-[47px] w-[37px]" dots={onDark ? "fill-gold-night" : "fill-gold"} />
      {!compact && (
        <svg viewBox="-10 -1475 7092 1520" aria-hidden className="h-[25px] w-[117px] shrink-0">
          <path fill="currentColor" d={NAME} />
        </svg>
      )}
    </span>
  );
}

/** The large Λ behind a strong band: decoration, hidden from screen readers. */
export function BigLambda({ className }: { className?: string }) {
  return (
    <svg
      viewBox="1354 -1475 1470 1485"
      aria-hidden
      className={cn("drift pointer-events-none absolute text-white/6", className)}
    >
      <path fill="currentColor" d={LAMBDA} />
    </svg>
  );
}
