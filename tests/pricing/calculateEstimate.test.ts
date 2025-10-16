import { describe, expect, it, beforeEach } from "vitest";
import { InMemoryPackageStore } from "../../src/data/packages";
import { calculateEstimate, createDefaultStore } from "../../src/pricing/calculateEstimate";

const baseSelection = {
  style: "Traditional" as const,
  tier: "Essentials" as const,
  interiorDoors: 20,
  exteriorDoors: 3,
  windows: 15,
  sqFt: 2200,
  includeInstallation: false,
  salesTaxRate: 0.0975,
};

describe("calculateEstimate", () => {
  let store: InMemoryPackageStore;

  beforeEach(() => {
    store = createDefaultStore();
  });

  it("calculates a material-only estimate for traditional essentials", () => {
    const result = calculateEstimate(store, baseSelection);

    expect(result.materialSubtotal).toBeCloseTo(5326.75, 2);
    expect(result.installationSubtotal).toBe(0);
    expect(result.salesTax).toBeCloseTo(519.36, 2);
    expect(result.total).toBeCloseTo(5846.1, 1);
  });

  it("adds installation costs when requested", () => {
    const result = calculateEstimate(store, {
      ...baseSelection,
      includeInstallation: true,
    });

    expect(result.materialSubtotal).toBeCloseTo(5326.75, 2);
    expect(result.installationSubtotal).toBeCloseTo(10103.75, 2);
    expect(result.salesTax).toBeCloseTo(1504.47, 2);
    expect(result.total).toBeCloseTo(16934.97, 2);
  });

  it("reflects backend configuration updates", () => {
    store.updateComponentPrice("Traditional", "Essentials", "int_door_trad_ess", 120);
    const result = calculateEstimate(store, baseSelection);

    // Price increase of $30 per interior door (20 doors)
    const expectedMaterial = 5326.75 + 30 * baseSelection.interiorDoors;
    expect(result.materialSubtotal).toBeCloseTo(expectedMaterial, 2);
    expect(result.total).toBeGreaterThan(5846.1);
  });
});
