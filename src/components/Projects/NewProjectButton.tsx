"use client";

import AddRoundedIcon from "@mui/icons-material/AddRounded";
import { MenuItem, TextField } from "@mui/material";
import { useRouter } from "next/navigation";

import { createProject } from "@/app/actions/projects";
import { FormDialog } from "@/components/FormDialog/FormDialog";
import { calculators } from "@/domain/calculators";

export function NewProjectButton() {
  const router = useRouter();

  return (
    <FormDialog
      trigger={{
        children: "Novo projeto",
        variant: "contained",
        startIcon: <AddRoundedIcon />,
      }}
      title="Novo projeto"
      submitLabel="Criar projeto"
      errorMessage="Não foi possível criar o projeto. Tente novamente."
      onSubmit={async (form) => {
        const name = String(form.get("name")).trim();

        if (!name) {
          return "Informe um nome para o projeto.";
        }

        const id = await createProject(name, String(form.get("calculator")));
        router.push(`/projetos/${id}`);
      }}
    >
      <TextField
        autoFocus
        fullWidth
        name="name"
        label="Nome do projeto"
        slotProps={{ htmlInput: { maxLength: 120 } }}
      />
      <TextField
        select
        fullWidth
        name="calculator"
        label="Tipo de trabalho"
        defaultValue="crochet"
        helperText="Os projetos de crochê aparecem no assistente."
      >
        {calculators.map((calculator) => (
          <MenuItem key={calculator.id} value={calculator.id}>
            {calculator.name}
          </MenuItem>
        ))}
      </TextField>
    </FormDialog>
  );
}
