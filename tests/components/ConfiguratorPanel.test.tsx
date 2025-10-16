import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ConfiguratorPanel } from "../../src/ui/components/ConfiguratorPanel";

const readTotal = () => {
  const text = screen.getByTestId("preview-total").textContent ?? "$0";
  return Number(text.replace(/[^0-9.]/g, ""));
};

describe("ConfiguratorPanel", () => {
  it("recalculates preview totals when component pricing changes", async () => {
    render(<ConfiguratorPanel />);

    const initialTotal = readTotal();
    const input = screen.getByTestId("component-input-int_door_trad_ess");
    await userEvent.clear(input);
    await userEvent.type(input, "150");

    const updatedTotal = readTotal();
    expect(updatedTotal).toBeGreaterThan(initialTotal);
  });

  it("responds to installation rate adjustments", async () => {
    render(<ConfiguratorPanel />);

    const initialTotal = readTotal();
    const installInput = screen.getByTestId("installation-intDoor");
    await userEvent.clear(installInput);
    await userEvent.type(installInput, "180");

    const updatedTotal = readTotal();
    expect(updatedTotal).toBeGreaterThan(initialTotal);
  });
});
