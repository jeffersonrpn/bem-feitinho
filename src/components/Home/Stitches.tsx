import styles from "./home.module.css";

const SECONDS_PER_STITCH = 15 * 60;

/** Work time drawn as crochet: one stitch for every 15 minutes. */
export function Stitches({ seconds }: { seconds: number }) {
  if (seconds <= 0) {
    return null;
  }

  // The style limits the height, so more stitches than this never show.
  const count = Math.min(
    200,
    Math.max(1, Math.round(seconds / SECONDS_PER_STITCH)),
  );

  return (
    <span className={styles.stitches} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <svg key={index} width="14" height="15" viewBox="0 0 14 15">
          <path d="M2 2 L7 12 L12 2" />
        </svg>
      ))}
    </span>
  );
}
