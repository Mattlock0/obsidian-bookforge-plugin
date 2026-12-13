// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { mountChart } from "../src/continuity/chart";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it.each([
  { count: 1, numbers: [0.5, 1] },
  { count: 6, numbers: [1.5, 2, 6] },
])("renders flat continuity history across $count scenes and releases the chart", async ({ count, numbers }) => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(280);
  const host = document.body.appendChild(document.createElement("div"));
  const buttons = numbers.map(() => document.createElement("button"));
  const { unmount } = mountChart(host, [
    { id: "stream", color: "red", data: numbers.map((number) => ({ number, value: 5 })), buttons },
  ], count);
  try {
    await vi.waitFor(() => expect(buttons.every((button) => host.contains(button))).toBe(true));
    const x = buttons.map((button) => Number(button.parentElement?.getAttribute("x")));
    expect(x[0]).toBeGreaterThan(0);
    expect(x[1]).toBeGreaterThan(x[0]);
    if (numbers.length > 2) expect(x[2] - x[1]).toBeCloseTo(8 * (x[1] - x[0]));
    expect(host.querySelector(".recharts-line-curve")).toBeTruthy();
    await vi.waitFor(() => expect(Array.from(host.querySelectorAll(".recharts-surface text"), (e) => e.textContent)).toContain("0"));
    expect(host.innerHTML).not.toContain("NaN");
  } finally {
    unmount();
  }
  expect(host.childElementCount).toBe(0);
});
