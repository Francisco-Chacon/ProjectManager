import React from "react";
import { render, screen } from "@testing-library/react";
import { TaskProgress } from "@/components/tasks/task-progress";

describe("TaskProgress", () => {
  it("muestra todas las etapas completadas en estado success sin spinner", () => {
    render(<TaskProgress status="success" />);

    const checks = document.querySelectorAll(".border-green-500");
    expect(checks.length).toBe(6);
    expect(document.querySelectorAll(".animate-spin").length).toBe(0);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "6");
  });

  it("marca el paso fallido con error en estado failed", () => {
    render(<TaskProgress status="failed" />);

    const errors = document.querySelectorAll(".border-red-500");
    expect(errors.length).toBe(1);
    expect(screen.getByText(/Falló/i)).toBeInTheDocument();
    expect(document.querySelectorAll(".animate-spin").length).toBe(0);
  });

  it("muestra spinner solo en el paso activo cuando la tarea está en progreso", () => {
    render(<TaskProgress status="running" />);

    expect(document.querySelectorAll(".animate-spin").length).toBe(1);
    expect(document.querySelectorAll(".border-green-500").length).toBe(2);
    expect(screen.getByText("En cola")).toBeInTheDocument();
    expect(screen.getByText("Preparando")).toBeInTheDocument();
    expect(screen.getByText("Ejecutando")).toBeInTheDocument();
  });

  it("no muestra spinner en estado queued aunque no haya avanzado", () => {
    render(<TaskProgress status="queued" />);

    expect(document.querySelectorAll(".animate-spin").length).toBe(1);
    expect(document.querySelectorAll(".border-green-500").length).toBe(0);
  });

  it("muestra la sección cancelado en estado cancelled", () => {
    render(<TaskProgress status="cancelled" />);

    expect(screen.getByText("Cancelado")).toBeInTheDocument();
    expect(document.querySelectorAll(".animate-spin").length).toBe(0);
  });
});