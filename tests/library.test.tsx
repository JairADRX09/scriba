import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "../src/App";

vi.mock("../src/ipc", () => ({
  getAppInfo: async () => ({ version: "0.1.0", local: true }),
  api: {
    listWorlds: async () => [],
    createWorld: async () => null,
  },
}));

afterEach(cleanup);

test("opens the desktop library and navigates between creation modes", async () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "Mis mundos" })).toBeTruthy();
  expect(await screen.findByText("Scriba 0.1.0")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: /Con asistencia/ }));
  expect(
    screen.getByRole("heading", { name: "¿Cuál es tu idea?" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /← Mis mundos/ }));
  expect(screen.getByRole("button", { name: /En blanco/ })).toBeTruthy();
});
