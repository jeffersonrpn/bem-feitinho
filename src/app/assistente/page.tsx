import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from "@mui/material";

import { logoutAction } from "@/app/actions/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { DisconnectDeviceButton } from "./DisconnectDeviceButton";
import { PairingCode } from "./PairingCode";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Container maxWidth="sm" className="history-page">
        <Typography variant="h2" component="h1">
          Assistente
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Entre com o Google para conectar o seu aparelho.
        </Typography>
      </Container>
    );
  }

  const { data: devices, error } = await supabase
    .from("assistant_devices")
    .select("id, created_at")
    .order("created_at", { ascending: false });

  return (
    <Container maxWidth="sm" className="history-page">
      <Stack spacing={2}>
        <Box>
          <Typography variant="h2" component="h1">
            Assistente
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Cronometre o trabalho no aparelho e use o tempo na calculadora.
          </Typography>
        </Box>

        <PairingCode />

        <Typography variant="h5" component="h2">
          Aparelhos conectados
        </Typography>

        {error && (
          <Alert severity="error">
            Não foi possível carregar seus aparelhos.
          </Alert>
        )}

        {devices?.length === 0 && (
          <Typography color="text.secondary">
            Nenhum aparelho conectado.
          </Typography>
        )}

        {devices?.map((device) => (
          <Card key={device.id}>
            <CardContent>
              <Typography>
                Conectado em{" "}
                {new Intl.DateTimeFormat("pt-BR", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "America/Sao_Paulo",
                }).format(new Date(device.created_at))}
              </Typography>
              <DisconnectDeviceButton deviceId={device.id} />
            </CardContent>
          </Card>
        ))}

        <Box component="form" action={logoutAction} sx={{ pt: 2 }}>
          <Typography color="text.secondary">
            Você entrou como {user.user_metadata.name ?? user.email}.
          </Typography>
          <Button type="submit">Sair da conta</Button>
        </Box>
      </Stack>
    </Container>
  );
}
