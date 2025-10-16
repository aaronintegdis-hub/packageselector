import { ChangeEvent, useMemo, useState } from "react";
import {
  InMemoryPackageStore,
  StyleName,
  TierName,
} from "../../data/packages";
import {
  EstimateBreakdown,
  EstimateParameters,
  calculateEstimate,
  createDefaultStore,
} from "../../pricing/calculateEstimate";

interface EstimatorWizardProps {
  store?: InMemoryPackageStore;
  onEstimateCalculated?: (estimate: EstimateBreakdown) => void;
}

interface SelectionState extends Omit<EstimateParameters, "salesTaxRate"> {
  salesTaxRate?: number;
}

const DEFAULT_SELECTION: SelectionState = {
  style: "Traditional",
  tier: "Essentials",
  interiorDoors: 20,
  exteriorDoors: 3,
  windows: 15,
  sqFt: 2200,
  mainLivingSqFt: 800,
  includeInstallation: false,
  salesTaxRate: 0.0975,
};

const StepIndicator = ({ currentStep }: { currentStep: number }) => (
  <p aria-live="polite" data-testid="wizard-progress">
    Step {currentStep + 1} of 3
  </p>
);

export const EstimatorWizard = ({ store, onEstimateCalculated }: EstimatorWizardProps) => {
  const catalogStore = useMemo(() => store ?? createDefaultStore(), [store]);
  const catalog = useMemo(() => catalogStore.getCatalog(), [catalogStore]);
  const styles = Object.keys(catalog) as StyleName[];

  const [step, setStep] = useState(0);
  const [selection, setSelection] = useState<SelectionState>(DEFAULT_SELECTION);
  const [estimate, setEstimate] = useState<EstimateBreakdown | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tiersForStyle = Object.keys(catalog[selection.style]) as TierName[];

  const updateSelection = (patch: Partial<SelectionState>) => {
    setSelection((prev) => ({ ...prev, ...patch }));
  };

  const nextStep = () => {
    if (step === 0 && !selection.style) {
      setError("Select a style to continue.");
      return;
    }
    setError(null);
    setStep((prev) => Math.min(prev + 1, 2));
  };

  const prevStep = () => {
    setError(null);
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const handleNumberInput = (field: keyof SelectionState) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = Number(event.target.value);
      updateSelection({ [field]: Number.isFinite(value) ? value : 0 } as Partial<SelectionState>);
    };

  const handleSubmit = () => {
    setError(null);
    try {
      const result = calculateEstimate(catalogStore, selection);
      setEstimate(result);
      onEstimateCalculated?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to calculate estimate");
    }
  };

  return (
    <section aria-label="Estimator wizard" data-testid="estimator-wizard">
      <StepIndicator currentStep={step} />
      {step === 0 && (
        <div>
          <h2>Select a package style</h2>
          <div role="radiogroup" aria-label="Package style">
            {styles.map((style) => (
              <label key={style} style={{ display: "block", marginBottom: 8 }}>
                <input
                  type="radio"
                  name="style"
                  value={style}
                  checked={selection.style === style}
                  onChange={() => updateSelection({ style: style as StyleName, tier: "Essentials" })}
                />
                {style}
              </label>
            ))}
          </div>
          <h3>Choose a tier</h3>
          <div role="radiogroup" aria-label="Package tier">
            {tiersForStyle.map((tier) => (
              <label key={tier} style={{ display: "block", marginBottom: 8 }}>
                <input
                  type="radio"
                  name="tier"
                  value={tier}
                  checked={selection.tier === tier}
                  onChange={() => updateSelection({ tier: tier as TierName })}
                />
                {tier}
              </label>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <h2>Project details</h2>
          <label>
            Interior doors
            <input
              type="number"
              min={0}
              value={selection.interiorDoors}
              onChange={handleNumberInput("interiorDoors")}
            />
          </label>
          <label>
            Exterior doors
            <input
              type="number"
              min={0}
              value={selection.exteriorDoors}
              onChange={handleNumberInput("exteriorDoors")}
            />
          </label>
          <label>
            Windows
            <input
              type="number"
              min={0}
              value={selection.windows}
              onChange={handleNumberInput("windows")}
            />
          </label>
          <label>
            Heated square footage
            <input
              type="number"
              min={500}
              value={selection.sqFt}
              onChange={handleNumberInput("sqFt")}
            />
          </label>
          <label>
            Main living square footage
            <input
              type="number"
              min={0}
              value={selection.mainLivingSqFt}
              onChange={handleNumberInput("mainLivingSqFt")}
            />
          </label>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2>Finish & calculate</h2>
          <label style={{ display: "block", margin: "12px 0" }}>
            <input
              type="checkbox"
              checked={Boolean(selection.includeInstallation)}
              onChange={(event) => updateSelection({ includeInstallation: event.target.checked })}
            />
            Include installation pricing
          </label>
          <label>
            Sales tax rate (decimal)
            <input
              type="number"
              min={0}
              step={0.0001}
              value={selection.salesTaxRate ?? DEFAULT_SELECTION.salesTaxRate}
              onChange={(event) => updateSelection({ salesTaxRate: Number(event.target.value) })}
            />
          </label>
          <button type="button" onClick={handleSubmit} data-testid="calculate-estimate">
            Calculate estimate
          </button>
          {estimate && (
            <article aria-label="Estimate result" data-testid="estimate-result">
              <p>
                Material: <strong>${estimate.materialSubtotal.toFixed(2)}</strong>
              </p>
              <p>
                Installation: <strong>${estimate.installationSubtotal.toFixed(2)}</strong>
              </p>
              <p>
                Tax: <strong>${estimate.salesTax.toFixed(2)}</strong>
              </p>
              <p>
                Total: <strong>${estimate.total.toFixed(2)}</strong>
              </p>
            </article>
          )}
        </div>
      )}

      <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
        <button type="button" onClick={prevStep} disabled={step === 0}>
          Previous
        </button>
        {step < 2 ? (
          <button type="button" onClick={nextStep}>
            Next
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
      </div>

      {error && (
        <p role="alert" style={{ color: "#b3261e" }}>
          {error}
        </p>
      )}
    </section>
  );
};

export default EstimatorWizard;
