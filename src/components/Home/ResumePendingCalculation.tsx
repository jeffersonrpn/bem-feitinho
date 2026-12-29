"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { PENDING_CALCULATION_KEY } from "@/lib/pending-calculation";

/**
 * After the Google login, the person lands here. A calculation that was being
 * saved is finished by the calculator, so it goes back there.
 */
export function ResumePendingCalculation() {
  const router = useRouter();

  useEffect(() => {
    if (sessionStorage.getItem(PENDING_CALCULATION_KEY)) {
      router.replace("/calculadora");
    }
  }, [router]);

  return null;
}
