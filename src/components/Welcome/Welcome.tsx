import Link from "next/link";

import { SignInButton } from "@/components/SignInButton";
import { calculators } from "@/domain/calculators";
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";

import styles from "./Welcome.module.css";

const DRAWINGS: Record<string, React.ReactNode> = {
  crochet: (
    <svg viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="38" cy="46" r="32" fill="#52b69a" />
      <path
        d="M12 34C32 28 52 40 64 64M20 20C40 22 60 38 69 54M7 52C26 46 42 58 50 76"
        stroke="#08664f"
        strokeWidth="4"
      />
      <path d="M78 6L46 40" stroke="#e8b83f" strokeWidth="6" />
      <path d="M66 60C80 66 72 80 82 80" stroke="#52b69a" strokeWidth="4" />
    </svg>
  ),
  tattoo: (
    <svg viewBox="0 0 84 84" aria-hidden="true">
      <g stroke="#8f352e" strokeWidth="4">
        <path
          d="M42 74C14 54 10 36 22 24C32 16 41 24 42 32C43 24 52 16 62 24C74 36 70 54 42 74Z"
          fill="#d45f56"
        />
        <path d="M6 50L78 38L74 56L10 66Z" fill="#fffcf2" />
      </g>
    </svg>
  ),
};

/** Where a price starts: only the type of work, and no account needed. */
export function Welcome({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <main className={styles.page}>
      <div>
        <h1>Quanto vale o que você fez?</h1>
        <p>
          Conte o que é. O preço aparece enquanto você responde
          {!isAuthenticated && ", sem precisar de conta"}.
        </p>
      </div>
      <div className={styles.types}>
        {calculators.map(({ id, name }) => (
          <Link key={id} href={`/calculadora/${getCalculatorRouteSegment(id)}`}>
            {DRAWINGS[id]}
            {name}
          </Link>
        ))}
      </div>
      {!isAuthenticated && (
        <SignInButton className={styles.signIn}>
          Já tenho projetos: entrar com Google
        </SignInButton>
      )}
    </main>
  );
}
