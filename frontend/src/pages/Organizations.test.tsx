import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../components/Toast";
import Organizations from "./Organizations";

const ORGS = [
  { id: 1, name: "Harbour Spa", website: "", industry: "Hotels", notes: "", created_at: "", contact_count: 1, open_deal_count: 0, open_value_cents: 0 },
];

test("Add organization opens the side panel from the full page", async () => {
  const fetchMock = vi.fn().mockImplementation(async () => ({ ok: true, status: 200, json: async () => ORGS }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(
    <StrictMode><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/organizations"]}>
        <ToastProvider>
          <Organizations />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider></StrictMode>,
  );
  await screen.findByRole("link", { name: "Harbour Spa" });
  await user.click(screen.getByRole("button", { name: "Add organization" }));
  expect(await screen.findByRole("heading", { name: "Add organization" })).toBeInTheDocument();
  // Opening the panel must not set off a stream of API calls.
  expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(2);
}, 10_000);
