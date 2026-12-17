import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AuthProvider } from "../../app/AuthContext";
import ProtectedRoute from "../../app/ProtectedRoute";
import LoginPage from "../../pages/LoginPage";
import http from "../../api/http";

vi.mock("../../api/http", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getErrorMessage: (error) => error.response?.data?.error?.message || "Something went wrong.",
}));

function renderRoutes(path = "/dashboard") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<h1>Customer dashboard</h1>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("authentication routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("redirects unauthenticated visitors to sign in", async () => {
    http.get.mockRejectedValue({ response: { status: 401 } });
    renderRoutes();
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  test("signs in and returns to a protected route", async () => {
    const user = userEvent.setup();
    const customer = { id: "customer-1", name: "Rae", role: "Customer" };
    http.get.mockRejectedValue({ response: { status: 401 } });
    http.post.mockResolvedValue({ data: { data: { user: customer } } });
    renderRoutes("/login");

    await user.type(await screen.findByLabelText("Email"), "rae@example.com");
    await user.type(screen.getByLabelText("Password"), "a-secure-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Customer dashboard" })).toBeInTheDocument());
    expect(http.post).toHaveBeenCalledWith("/auth/login", {
      email: "rae@example.com",
      password: "a-secure-password",
    });
  });
});
