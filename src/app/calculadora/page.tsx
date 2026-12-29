import { Container } from "@mui/material";

import { CalculatorSelector } from "@/components/Price/CalculatorSelector";

export default function CalculatorSelectionPage() {
  return (
    <Container maxWidth="sm" sx={{ pt: 2, pb: 4 }}>
      <CalculatorSelector />
    </Container>
  );
}
