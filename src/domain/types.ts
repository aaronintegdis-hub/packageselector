export type Unit = 'each' | 'LF' | 'perDoorSet';
export type ComponentType = 'interiorDoor' | 'exteriorDoor' | 'hardware' | undefined;
export type ComponentCategory = 'baseboard' | 'casing' | 'crown' | 'generalTrim' | undefined;

export interface ComponentDef {
  name: string;
  unit: Unit;
  price: number;
  type?: ComponentType;
  category?: ComponentCategory;
}

export interface InstallationRates {
  intDoor: number;
  extDoor: number;
  trimLF: number;
}

export interface TierData {
  components: Record<string, ComponentDef>;
  installation: InstallationRates;
  options?: { hardwareFinish?: string[] };
}

export interface PackageData {
  [style: string]: {
    [tier: string]: TierData;
  };
}

export interface QuoteInput {
  style: string;
  tier: string;
  interiorDoors: number;
  exteriorDoors: number;
  sqFt: number;
  windows: number;
  mainLivingSqFt?: number;
  includeInstallation?: boolean;
  wasteFactorPct?: number; // 0-100
  salesTaxPct?: number; // 0-100
}

export interface QuoteBreakdown {
  materialSubtotal: number;
  installCost: number;
  taxAmount: number;
  total: number;
  meta: {
    totalBaseLF: number;
    totalCasingLF: number;
    totalCrownLF: number;
  };
}
