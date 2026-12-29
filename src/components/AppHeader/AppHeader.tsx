"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import styles from "./AppHeader.module.css";

type AppHeaderProps = {
  isAuthenticated: boolean;
  hasDevice: boolean;
};

async function handleLogin() {
  const supabase = createSupabaseBrowserClient();
  const callbackUrl = new URL("/auth/callback", window.location.origin);

  await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl.toString() },
  });
}

export function AppHeader({ isAuthenticated, hasDevice }: AppHeaderProps) {
  const isHome = usePathname() === "/";

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        {isHome ? (
          <span className={styles.brand}>bem-feitinho</span>
        ) : (
          <Link href="/" className={styles.back}>
            <ArrowBackIosNewRoundedIcon fontSize="small" />
            {isAuthenticated ? "Meus projetos" : "Início"}
          </Link>
        )}

        {isAuthenticated ? (
          <Link
            href="/assistente"
            className={styles.assistant}
            aria-label={
              hasDevice
                ? "Assistente e conta, aparelho conectado"
                : "Assistente e conta, nenhum aparelho conectado"
            }
          >
            <Image src="/gatinho.png" alt="" width={50} height={42} unoptimized />
            <span className={hasDevice ? styles.connected : styles.dot} />
          </Link>
        ) : (
          <button
            type="button"
            className={styles.login}
            aria-label="Entrar com Google"
            onClick={() => void handleLogin()}
          >
            Entrar
          </button>
        )}
      </div>
    </header>
  );
}
