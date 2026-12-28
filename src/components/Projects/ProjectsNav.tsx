import { Tab, Tabs } from "@mui/material";

type ProjectsNavProps = {
  current: "/projetos" | "/historico";
};

export function ProjectsNav({ current }: ProjectsNavProps) {
  return (
    <Tabs
      component="nav"
      role="navigation"
      value={current}
      variant="fullWidth"
      aria-label="Projetos e cálculos"
    >
      <Tab component="a" href="/projetos" value="/projetos" label="Projetos" />
      <Tab component="a" href="/historico" value="/historico" label="Cálculos" />
    </Tabs>
  );
}
