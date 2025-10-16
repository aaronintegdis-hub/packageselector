import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EstimatorWizard } from "../../src/ui/components/EstimatorWizard";

const extractCurrency = (text: string) => Number(text.replace(/[^0-9.]/g, ""));

describe("EstimatorWizard", () => {
  it("advances through the wizard and calculates an estimate", async () => {
    const handleEstimate = vi.fn();
    render(<EstimatorWizard onEstimateCalculated={handleEstimate} />);

    // Step 0 -> Step 1
    expect(screen.getByTestId("wizard-progress")).toHaveTextContent("Step 1 of 3");
    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    // Modify some project details
    const interiorInput = screen.getByLabelText(/Interior doors/i);
    await userEvent.clear(interiorInput);
    await userEvent.type(interiorInput, "18");

    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    // Final step - toggle installation and calculate
    await userEvent.click(screen.getByLabelText(/Include installation/i));
    await userEvent.click(screen.getByText(/calculate estimate/i));

    await waitFor(() => expect(handleEstimate).toHaveBeenCalledTimes(1));

    const totalText = screen.getByTestId("estimate-result").textContent ?? "";
    expect(extractCurrency(totalText)).toBeGreaterThan(0);
  });
});
