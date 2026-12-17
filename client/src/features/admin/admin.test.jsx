import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AuthProvider } from "../../app/AuthContext";
import ProtectedRoute from "../../app/ProtectedRoute";
import AdminAgentsPage from "./AdminAgentsPage";
import TicketDetailPage from "../../pages/TicketDetailPage";
import http from "../../api/http";

vi.mock("../../api/http", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
  getErrorMessage: (error) => error.response?.data?.error?.message || "Something went wrong.",
}));

function renderPage(path, user) {
  http.get.mockImplementation((url) => {
    if (url === "/auth/me") return Promise.resolve({ data: { data: { user } } });
    if (url === "/users/agents") return Promise.resolve({ data: { data: { agents: [] } } });
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<h1>Dashboard</h1>} />
            <Route path="/tickets/:id" element={<TicketDetailPage />} />
            <Route element={<ProtectedRoute roles={["Admin"]} />}>
              <Route path="/admin/agents" element={<AdminAgentsPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("Admin agent management", () => {
  beforeEach(() => vi.clearAllMocks());

  test("redirects Customers away from the Admin route", async () => {
    renderPage("/admin/agents", { id: "c1", name: "Rae", role: "Customer" });
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Support agents" })).not.toBeInTheDocument();
  });

  test("lets Admin create an Agent and shows a safe handoff notice", async () => {
    const user = userEvent.setup();
    renderPage("/admin/agents", { id: "a1", name: "Admin", role: "Admin" });
    http.post.mockResolvedValue({ data: { data: { user: { role: "Agent" } } } });

    await user.type(await screen.findByLabelText("Name"), "Sam Agent");
    await user.type(screen.getByLabelText("Email"), "sam@example.com");
    await user.type(screen.getByLabelText("Temporary password"), "another-strong-password");
    await user.click(screen.getByRole("button", { name: "Create Agent" }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith("/users/agents", {
      name: "Sam Agent",
      email: "sam@example.com",
      password: "another-strong-password",
    }));
    expect(await screen.findByRole("status")).toHaveTextContent("secure channel");
  });

  test("lets Admin assign a ticket to an active Agent", async () => {
    const user = userEvent.setup();
    const ticketId = "0123456789abcdef01234567";
    const agent = { _id: "abcdef0123456789abcdef01", name: "Sam Agent", email: "sam@example.com" };
    const ticket = {
      _id: ticketId,
      title: "Test ticket",
      description: "A longer description for the ticket.",
      category: "Technical",
      priority: "High",
      status: "Open",
      createdBy: { name: "Customer" },
      assignedTo: null,
      updatedAt: new Date().toISOString(),
    };
    http.get.mockImplementation((url) => {
      if (url === "/auth/me") return Promise.resolve({ data: { data: { user: { id: "a1", name: "Admin", role: "Admin" } } } });
      if (url === `/tickets/${ticketId}`) return Promise.resolve({ data: { data: { ticket } } });
      if (url.endsWith("/comments")) return Promise.resolve({ data: { data: { comments: [] } } });
      if (url.endsWith("/activity")) return Promise.resolve({ data: { data: { activities: [] } } });
      if (url === "/users/agents") return Promise.resolve({ data: { data: { agents: [agent] } } });
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
    http.patch.mockResolvedValue({
      data: { data: { ticket: { ...ticket, assignedTo: agent } } },
    });

    render(
      <MemoryRouter initialEntries={[`/tickets/${ticketId}`]}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/tickets/:id" element={<TicketDetailPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await screen.findByRole("option", { name: /Sam Agent/ });
    await user.selectOptions(screen.getByLabelText("Assign to Agent"), agent._id);
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith(`/tickets/${ticketId}/assignment`, { agentId: agent._id }));
  });
});
