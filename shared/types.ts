// Shared TypeScript types for Integrity Package Management
// These types can be imported from both server (NestJS) and client (Next.js)

export type StyleName = 'Traditional' | 'Modern' | 'Shaker';
export type TierName = 'Essentials' | 'Select' | 'Premium';

export type HardwareFinish =
  | 'satin_nickel'
  | 'aged_bronze'
  | 'matte_black'
  | 'satin_brass'
  | 'polished_chrome';

export type ComponentUnit = 'each' | 'LF' | 'perDoorSet';
export type ComponentType = 'interiorDoor' | 'exteriorDoor' | 'hardware';
export type ComponentCategory = 'baseboard' | 'casing' | 'crown' | 'generalTrim';

export interface SharedComponent {
  name: string;
  unit: ComponentUnit;
  price: number;
  type?: ComponentType;
  category?: ComponentCategory;
}

export interface SharedPackageTier {
  components: Record<string, SharedComponent>;
  installation: { intDoor: number; extDoor: number; trimLF: number };
  options?: { hardwareFinish?: HardwareFinish[] };
}

export type SharedPackageData = Record<StyleName, Record<TierName, SharedPackageTier>>;

export interface QuoteInput {
  style: StyleName;
  tier: TierName;
  hardwareFinish?: HardwareFinish;
  interiorDoors: number;
  exteriorDoors: number;
  sqFt: number;
  windows?: number;
  mainLivingSqFt?: number;
  includeInstallation?: boolean;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  projectZip: string;
  userRole: 'builder' | 'contractor' | 'homeowner' | 'other';
}

export interface QuoteSummary {
  materialSubtotal: number;
  installSubtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}
