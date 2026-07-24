import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import ActivityPage from "@/app/(dashboard)/activity/page";

const mockEvents = [
  {
    type: "task",
    id: "evt-1",
    action: "task.created",
    description: "Tarea creada: Implementar login",
    userId: "user-abc123",
    createdAt: new Date().toISOString(),
  },
  {
    type: "audit",
    id: "evt-2",
    action: "requirement.approved",
    description: "Requerimiento aprobado por revisor",
    userId: "user-def456",
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

const mockActiveTasks = [
  {
    id: "task-running-1",
    repositoryId: "repo-1",
    status: "running",
    createdBy: "user-abc123",
    updatedAt: new Date().toISOString(),
  },
];

describe("ActivityPage", () => {
  beforeEach(() => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          events: mockEvents,
          activeTasks: mockActiveTasks,
        },
      }),
    } as Response);
  });

  it("renderiza título y badge de tareas activas", async () => {
    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByText("Actividad")).toBeInTheDocument();
      // Badge appears twice (header + card title), check the badge specifically
      const badges = screen.getAllByText(/tareas activas/i);
      expect(badges.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("renderiza tareas activas con sus estados", async () => {
    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByText(/running/i)).toBeInTheDocument();
    });
  });

  it("renderiza historial de eventos", async () => {
    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByText("Tarea creada: Implementar login")).toBeInTheDocument();
      expect(screen.getByText("Requerimiento aprobado por revisor")).toBeInTheDocument();
    });
  });

  it("muestra estado vacío cuando no hay eventos ni tareas", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: { events: [], activeTasks: [] } }),
    } as Response);

    render(<ActivityPage />);

    await waitFor(() => {
      expect(screen.getByText("No hay tareas en ejecución")).toBeInTheDocument();
      expect(screen.getByText("No hay actividad reciente")).toBeInTheDocument();
    });
  });

  it("renderiza skeleton mientras carga", async () => {
    let resolveFetch: (value: Response) => void;
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.spyOn(global, "fetch").mockReturnValue(fetchPromise);

    render(<ActivityPage />);

    // Check for skeleton elements with animate-pulse class
    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);

    resolveFetch!({
      ok: true,
      json: async () => ({ data: { events: mockEvents, activeTasks: mockActiveTasks } }),
    } as Response);

    await waitFor(() => {
      expect(screen.getByText("Actividad")).toBeInTheDocument();
    });
  });
});