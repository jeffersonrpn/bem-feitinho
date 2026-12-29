import {
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";

import { calculators } from "@/domain/calculators";
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";

export function CalculatorSelector() {
  return (
    <Stack className="calculator-options" spacing={2}>
      <div>
        <Typography component="h2" variant="h3">
          O que você vai fazer?
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Escolha o tipo de trabalho que vamos calcular
        </Typography>
      </div>

      {calculators.map((calculator) => (
        <Card key={calculator.id}>
          <CardActionArea
            href={`/calculadora/${getCalculatorRouteSegment(calculator.id)}`}
          >
            <CardContent>
              <Typography variant="h5" component="h3">
                {calculator.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {calculator.description}
              </Typography>
            </CardContent>
          </CardActionArea>
        </Card>
      ))}
    </Stack>
  );
}
