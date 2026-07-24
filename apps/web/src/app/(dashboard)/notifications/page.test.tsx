import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import NotificationsPage from "@/app/(dashboard)/notifications/page";

const mockNotifications = [
  {
    id: "notif-1",
    type: "task_completed",
    title: "Tarea completada",
    body: "La tarea abc123 se completó exitosamente",
    read: false,
    resourceType: "task",
    resourceId: "task-abc123",
    createdAt: new Date().toISOString(),
  },
  {
    id: "notif-2",
    type: "task_failed",
    title: "Tarea fallida",
    body: "La tarea def456 falló",
    read: true,
    resourceType: "task",
    resourceId: "task-def456",
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

describe("NotificationsPage", () => {
  beforeEach(() => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          data: mockNotifications,
          unread: 1,
        },
      }),
    } as Response);
  });

  it("renderiza título y badge de no leídas", async () => {
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notificaciones")).toBeInTheDocument();
      expect(screen.getByText("1 sin leer")).toBeInTheDocument();
    });
  });

  it("renderiza lista de notificaciones", async () => {
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Tarea completada")).toBeInTheDocument();
      expect(screen.getByText("Tarea fallida")).toBeInTheDocument();
      expect(screen.getByText("La tarea abc123 se completó exitosamente")).toBeInTheDocument();
    });
  });

  it("muestra botón para marcar notificación como leída", async () => {
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Tarea completada")).toBeInTheDocument();
    });

    // First notification (unread) should have a check button
    const checkButtons = screen.getAllByRole("button", { name: "" });
    expect(checkButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("muestra botón para marcar todo como leído", async () => {
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText(/sin leer/i)).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /marcar todo leído/i })).toBeInTheDocument();
  });

  it("muestra estado vacío cuando no hay notificaciones", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          data: [],
          unread: 0,
        },
      }),
    } as Response);

    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("No tenés notificaciones")).toBeInTheDocument();
    });
  });
});