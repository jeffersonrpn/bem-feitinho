"use client";

import type { ReactNode } from "react";

import { useUndo } from "@/components/Undo/UndoProvider";
import { signInWithGoogle } from "@/lib/supabase/sign-in";

type SignInButtonProps = {
  className: string;
  /** For a short text that does not say how to sign in. */
  label?: string;
  children: ReactNode;
};

export function SignInButton({ className, label, children }: SignInButtonProps) {
  const { say } = useUndo();

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={() =>
        void signInWithGoogle().catch(() =>
          say({ text: "Não foi possível entrar. Tente novamente." }),
        )
      }
    >
      {children}
    </button>
  );
}
