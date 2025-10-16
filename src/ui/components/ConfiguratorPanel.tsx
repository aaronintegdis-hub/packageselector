import { ChangeEvent, useMemo, useState } from "react";
import {
  InMemoryPackageStore,
  StyleName,
  TierName,
  InstallationRates,
} from "../../data/packages";
import {
  EstimateBreakdown,
  EstimateParameters,
  calculateEstimate,
  createDefaultStore,
} from "../../pricing/calculateEstimate";

interface ComponentPriceChange {
  style: StyleName;
  tier: TierName;
  componentId: string;
  value: number;
}

interface InstallationRateChange {
  style: StyleName;
  tier: TierName;
  rateKey: keyof InstallationRates;
  value: number;
}

interface ConfiguratorPanelProps {
  store?: InMemoryPackageStore;
  defaultStyle?: StyleName;
  defaultTier?: TierName;
  demoProject?: EstimateParameters;
  onComponentPriceChange?: (change: ComponentPriceChange) => void;
  onInstallationRateChange?: (change: InstallationRateChange) => void;
}

const DEFAULT_PROJECT: EstimateParameters = {
  style: "Traditional",
  tier: "Essentials",
  interiorDoors: 18,
  exteriorDoors: 3,
  windows: 14,
  sqFt: 2400,
  includeInstallation: true,
  salesTaxRate: 0.0975,
};

export const ConfiguratorPanel = ({
  store,
  defaultStyle = "Traditional",
  defaultTier = "Essentials",
  demoProject = DEFAULT_PROJECT,
  onComponentPriceChange,
  onInstallationRateChange,
}: ConfiguratorPanelProps) => {
  const packageStore = useMemo(() => store ?? createDefaultStore(), [store]);
  const baseCatalog = useMemo(() => packageStore.getCatalog(), [packageStore]);
  const styles = Object.keys(baseCatalog) as StyleName[];

  const [style, setStyle] = useState<StyleName>(defaultStyle);
  const [tier, setTier] = useState<TierName>(defaultTier);
  const [version, setVersion] = useState(0);

  const tierData = useMemo(
    () => packageStore.getTier(style, tier),
    [packageStore, style, tier, version],
  );

  const currentDemoSelection = useMemo<EstimateParameters>(
    () => ({
      ...demoProject,
      style,
      tier,
    }),
    [demoProject, style, tier],
  );

  const previewEstimate: EstimateBreakdown = useMemo(
    () => calculateEstimate(packageStore, currentDemoSelection),
    [packageStore, currentDemoSelection, version],
  );

  const tiersForStyle = useMemo(() => Object.keys(baseCatalog[style]) as TierName[], [baseCatalog, style]);

  const handleComponentChange = (componentId: string) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = Number(event.target.value);
      packageStore.updateComponentPrice(style, tier, componentId, value);
      setVersion((prev) => prev + 1);
      onComponentPriceChange?.({ style, tier, componentId, value });
    };

  const handleInstallationChange = (rateKey: keyof InstallationRates) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = Number(event.target.value);
      packageStore.updateInstallationRate(style, tier, rateKey, value);
      setVersion((prev) => prev + 1);
      onInstallationRateChange?.({ style, tier, rateKey, value });
    };

  return (
    <section aria-label="Configurator panel" data-testid="configurator-panel">
      <header>
        <h2>Backend configurator</h2>
      </header>

      <label>
        Style
        <select value={style} onChange={(event) => setStyle(event.target.value as StyleName)}>
          {styles.map((styleOption) => (
            <option key={styleOption} value={styleOption}>
              {styleOption}
            </option>
          ))}
        </select>
      </label>

      <label>
        Tier
        <select value={tier} onChange={(event) => setTier(event.target.value as TierName)}>
          {tiersForStyle.map((tierOption) => (
            <option key={tierOption} value={tierOption}>
              {tierOption}
            </option>
          ))}
        </select>
      </label>

      <section aria-label="Component pricing">
        <h3>Component unit prices</h3>
        <ul>
          {Object.entries(tierData.components).map(([componentId, component]) => (
            <li key={componentId}>
              <label>
                {component.name}
                <input
                  type="number"
                  step={0.01}
                  min={0}
                  value={component.price}
                  data-testid={`component-input-${componentId}`}
                  onChange={handleComponentChange(componentId)}
                />
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Installation rates">
        <h3>Installation rates</h3>
        <label>
          Interior doors
          <input
            type="number"
            step={1}
            min={0}
            value={tierData.installation.intDoor}
            data-testid="installation-intDoor"
            onChange={handleInstallationChange("intDoor")}
          />
        </label>
        <label>
          Exterior doors
          <input
            type="number"
            step={1}
            min={0}
            value={tierData.installation.extDoor}
            data-testid="installation-extDoor"
            onChange={handleInstallationChange("extDoor")}
          />
        </label>
        <label>
          Trim (LF)
          <input
            type="number"
            step={0.01}
            min={0}
            value={tierData.installation.trimLF}
            data-testid="installation-trimLF"
            onChange={handleInstallationChange("trimLF")}
          />
        </label>
      </section>

      <footer>
        <h3>Preview estimate</h3>
        <p data-testid="preview-material">Material: ${previewEstimate.materialSubtotal.toFixed(2)}</p>
        <p data-testid="preview-installation">
          Installation: ${previewEstimate.installationSubtotal.toFixed(2)}
        </p>
        <p data-testid="preview-total">Total: ${previewEstimate.total.toFixed(2)}</p>
      </footer>
    </section>
  );
};

export default ConfiguratorPanel;
