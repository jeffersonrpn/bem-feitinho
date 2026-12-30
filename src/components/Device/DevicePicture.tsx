import Image from "next/image";

import styles from "./device.module.css";

/** The assistant, with the code on its screen while it is being connected. */
export function DevicePicture({ code }: { code?: string }) {
  return (
    <div className={styles.device}>
      <div className={styles.screen}>
        <Image src="/gatinho.png" alt="" width={50} height={42} unoptimized />
        {/* It stays here empty, so that a new code is announced. */}
        <p aria-live="polite" className={styles.code}>
          {code}
        </p>
      </div>
    </div>
  );
}
