import { DevicePicture } from "@/components/Device/DevicePicture";
import { DeviceScreen } from "@/components/Device/DeviceScreen";
import styles from "@/components/Device/device.module.css";
import { SignInButton } from "@/components/SignInButton";
import { PAIRING_CODE_TTL_MS } from "@/lib/assistant/credentials";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className={styles.page}>
        <h1>Conecte o seu gatinho</h1>
        <DevicePicture />
        <p>Entre na sua conta para ver aqui o tempo que você marca nele.</p>
        <SignInButton className={styles.main}>Entrar com Google</SignInButton>
      </main>
    );
  }

  const { data: devices } = await supabase
    .from("assistant_devices")
    .select("id, created_at")
    .order("created_at", { ascending: false });

  return (
    <DeviceScreen
      devices={devices?.map((device) => ({
        id: device.id,
        connectedAt: device.created_at,
      }))}
      userName={user.user_metadata?.name ?? user.email ?? "você"}
      codeMilliseconds={PAIRING_CODE_TTL_MS}
    />
  );
}
