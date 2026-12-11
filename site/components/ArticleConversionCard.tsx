import Link from "next/link";
import { StartBuildButton } from "@/components/StartBuildButton";
import type { ArticleConversionKind, ConversionBoardCard } from "@/lib/editorial-conversion";
import styles from "@/app/(en)/resources/editorial.module.css";

export function ArticleConversionCard({
  kind,
  slug,
  variant,
  boards = [],
  includePrintLink = false,
  includePiMuseLink = false,
}: {
  kind: ArticleConversionKind;
  slug: string;
  variant: "sidebar" | "mobile";
  boards?: ConversionBoardCard[];
  includePrintLink?: boolean;
  includePiMuseLink?: boolean;
}) {
  const headingId = `conv-${variant}-${slug}`;

  if (kind === "3d-printing") {
    return (
      <section className={styles.convCard} aria-labelledby={headingId} data-conversion-kind="3d-printing">
        <p className={styles.convEyebrow}>3D printing tools</p>
        <h2 className={styles.convTitle} id={headingId}>
          Price your print or grab a stand
        </h2>
        <p className={styles.convDesc}>
          Compare online services, public libraries, makerspaces, and buying your own printer before you order.
        </p>
        <Link className={styles.convPrimaryCta} href="/tools/3d-print-cost-calculator">
          Open 3D print cost calculator
        </Link>
        <div className={styles.convToolList}>
          <Link className={styles.convToolLink} href="/muse#print">
            <span className={styles.convToolTitle}>Printable Muse stands (STL &amp; STEP)</span>
            <span className={styles.convToolDesc}>Free stand and enclosure files ready for any service or library.</span>
          </Link>
          <Link className={styles.convToolLink} href="/tools/muse-board-picker">
            <span className={styles.convToolTitle}>Pick a Muse board in 30 seconds</span>
            <span className={styles.convToolDesc}>Match a board to your desk, pocket, or wall setup.</span>
          </Link>
        </div>
      </section>
    );
  }

  if (kind === "field-guides") {
    return (
      <section className={styles.convCard} aria-labelledby={headingId} data-conversion-kind="field-guides">
        <p className={styles.convEyebrow}>Hardware tools</p>
        <h2 className={styles.convTitle} id={headingId}>
          Check hardware before you flash
        </h2>
        <p className={styles.convDesc}>
          Verify chips, find your USB serial port, or match a spare device to documented open firmware.
        </p>
        <div className={styles.convToolList}>
          <Link className={styles.convToolLink} href="/reverse-engineering">
            <span className={styles.convToolTitle}>Reverse-engineering library</span>
            <span className={styles.convToolDesc}>Teardowns, chip notes, and protocol references.</span>
          </Link>
          <Link className={styles.convToolLink} href="/tools/esp32-port-finder">
            <span className={styles.convToolTitle}>ESP32 USB port finder</span>
            <span className={styles.convToolDesc}>Identify macOS, Linux, and Windows ports and drivers.</span>
          </Link>
          <Link className={styles.convToolLink} href="/#scout">
            <span className={styles.convToolTitle}>Ask the hardware scout</span>
            <span className={styles.convToolDesc}>Find hackable or repurposable hardware for your project.</span>
          </Link>
          {includePiMuseLink ? (
            <Link className={styles.convToolLink} href="/muse/raspberry-pi-5">
              <span className={styles.convToolTitle}>Run Muse on Raspberry Pi 5</span>
              <span className={styles.convToolDesc}>Pair your Pi 5 with Meta&apos;s Muse Linux SDK.</span>
            </Link>
          ) : null}
        </div>
        <Link className={styles.convPrimaryCta} href="/#scout">
          Ask the hardware scout
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.convCard} aria-labelledby={headingId} data-conversion-kind="muse-boards">
      <p className={styles.convEyebrow}>Build this setup</p>
      <h2 className={styles.convTitle} id={headingId}>
        Recommended Muse boards
      </h2>
      <p className={styles.convDesc}>
        Get a verified parts list, store links, flash warnings, and agent-ready build steps.
      </p>
      <div className={styles.convBoardList}>
        {boards.map((board) => (
          <div className={styles.convBoard} key={board.deviceId}>
            <div className={styles.convBoardTop}>
              <Link className={styles.convBoardName} href={board.href}>
                {board.name}
              </Link>
              <span className={styles.convPrice}>{board.priceLabel}</span>
            </div>
            <p className={styles.convBoardNote}>{board.note}</p>
            <StartBuildButton
              deviceId={board.deviceId}
              source={`resource:${slug}`}
              label="Start build"
              className={styles.convStartBtn}
            />
          </div>
        ))}
      </div>
      <Link className={styles.convPrimaryCta} href="/tools/muse-board-picker">
        Pick your board in 30 seconds
      </Link>
      <Link className={styles.convSecondaryCta} href="/#start">
        Or open the interactive planner
      </Link>
      {includePrintLink ? (
        <Link className={styles.convSecondaryCta} href="/tools/3d-print-cost-calculator">
          Need a stand? 3D print cost calculator
        </Link>
      ) : null}
    </section>
  );
}
