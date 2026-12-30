import type { Metadata } from "next";
import { Bonbon, Nunito } from "next/font/google";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";

import { AppHeader } from "@/components/AppHeader/AppHeader";
import { UndoProvider } from "@/components/Undo/UndoProvider";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { AppThemeProvider } from "./theme-provider";
import "./globals.css";

const bonbon = Bonbon({
  variable: "--font-bonbon",
  weight: "400",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "bem feitinho",
  description: "Valorize o preço do seu feito à mão",
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { count: deviceCount } = user
    ? await supabase
        .from("assistant_devices")
        .select("id", { count: "exact", head: true })
    : { count: 0 };

  return (
    <html lang="pt-BR"
      className={`${bonbon.variable} ${nunito.variable}`}>
      <body suppressHydrationWarning>
        <AppRouterCacheProvider>
          <AppThemeProvider>
            <UndoProvider>
              <AppHeader
                isAuthenticated={Boolean(user)}
                hasDevice={Boolean(deviceCount)}
              />
              {children}
            </UndoProvider>
          </AppThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
