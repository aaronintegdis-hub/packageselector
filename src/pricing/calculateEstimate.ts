import {
  InMemoryPackageStore,
  PackageTier,
  StyleName,
  TierName,
  initialPackageCatalog,
  ComponentDefinition,
  ComponentCategory,
} from "../data/packages";

export interface EstimateParameters {
  style: StyleName;
  tier: TierName;
  interiorDoors: number;
  exteriorDoors: number;
  windows: number;
  sqFt: number;
  mainLivingSqFt?: number;
  includeInstallation?: boolean;
  salesTaxRate?: number; // expressed as decimal (e.g. 0.0975 for 9.75%)
  wasteFactor?: number; // decimal representation (0.1 => 10%)
}

export interface EstimateBreakdown {
  materialSubtotal: number;
  installationSubtotal: number;
  salesTax: number;
  total: number;
  linearFootage: {
    baseboard: number;
    casing: number;
    crown: number;
    generalTrim: number;
  };
  doorCounts: {
    interior: number;
    exterior: number;
  };
}

const DEFAULT_SALES_TAX_RATE = 0.0975;
const DEFAULT_WASTE_FACTOR = 0.1;

const LINEAR_DEFAULTS: Record<ComponentCategory, (params: EstimateParameters) => number> = {
  baseboard: (params) => params.sqFt * (1 + (params.wasteFactor ?? DEFAULT_WASTE_FACTOR)),
  casing: (params) =>
    ((params.interiorDoors * 17 + params.exteriorDoors * 20 + params.windows * 17) *
      (1 + (params.wasteFactor ?? DEFAULT_WASTE_FACTOR))),
  crown: (params) => {
    const mainLiving = params.mainLivingSqFt ?? params.sqFt * 0.35;
    if (mainLiving <= 0) {
      return 0;
    }
    return (
      Math.max(0, 4 * Math.sqrt(mainLiving)) *
      1.2 *
      (1 + (params.wasteFactor ?? DEFAULT_WASTE_FACTOR))
    );
  },
  generalTrim: (params) =>
    params.sqFt * 0.05 * (1 + (params.wasteFactor ?? DEFAULT_WASTE_FACTOR)),
};

const WINDOW_STOOL_LINEAR_FEET = (params: EstimateParameters) =>
  params.windows * 4 * (1 + (params.wasteFactor ?? DEFAULT_WASTE_FACTOR));

const isInteriorDoor = (component: ComponentDefinition) => component.type === "interiorDoor";
const isExteriorDoor = (component: ComponentDefinition) => component.type === "exteriorDoor";
const isHardware = (component: ComponentDefinition) => component.type === "hardware";

const shouldApplyCrown = (tier: TierName, component: ComponentDefinition) => {
  if (component.category !== "crown") return false;
  if (tier === "Premium") return true;
  return tier === "Select" && component.price > 0;
};

const getLinearFeetQuantity = (
  component: ComponentDefinition,
  params: EstimateParameters,
  tier: TierName,
): number => {
  if (component.unit !== "LF" || !component.category) {
    return 0;
  }

  if (component.category === "crown" && !shouldApplyCrown(tier, component)) {
    return 0;
  }

  if (component.category === "generalTrim" && /window stool/i.test(component.name)) {
    return WINDOW_STOOL_LINEAR_FEET(params);
  }

  const calculator = LINEAR_DEFAULTS[component.category];
  return calculator ? calculator(params) : 0;
};

const sumComponentCosts = (
  tier: PackageTier,
  params: EstimateParameters,
  tierName: TierName,
): {
  material: number;
  linearFootage: EstimateBreakdown["linearFootage"];
} => {
  let material = 0;
  const linearFootage = {
    baseboard: 0,
    casing: 0,
    crown: 0,
    generalTrim: 0,
  };

  const wasteFactor = params.wasteFactor ?? DEFAULT_WASTE_FACTOR;
  const interiorDoors = Math.max(0, params.interiorDoors);
  const exteriorDoors = Math.max(0, params.exteriorDoors);

  Object.values(tier.components).forEach((component) => {
    if (isInteriorDoor(component)) {
      material += component.price * interiorDoors;
      return;
    }

    if (isExteriorDoor(component)) {
      material += component.price * exteriorDoors;
      return;
    }

    if (isHardware(component)) {
      material += component.price * (interiorDoors + exteriorDoors);
      return;
    }

    if (component.unit === "LF" && component.category) {
      const quantity = getLinearFeetQuantity(component, params, tierName);
      linearFootage[component.category] += quantity;
      material += component.price * quantity;
      return;
    }

    if (component.unit === "LF") {
      const quantity = params.sqFt * (1 + wasteFactor);
      material += component.price * quantity;
    }
  });

  return { material, linearFootage };
};

const calculateInstallationSubtotal = (
  tier: PackageTier,
  params: EstimateParameters,
  linearFootageTotals: EstimateBreakdown["linearFootage"],
): number => {
  if (!params.includeInstallation) {
    return 0;
  }

  const { intDoor, extDoor, trimLF } = tier.installation;
  const doors = tier.components;
  const interiorCount = Math.max(0, params.interiorDoors);
  const exteriorCount = Math.max(0, params.exteriorDoors);

  const totalTrimLF =
    linearFootageTotals.baseboard +
    linearFootageTotals.casing +
    linearFootageTotals.crown +
    linearFootageTotals.generalTrim;

  const interiorDoorCount = Object.values(doors).some(isInteriorDoor) ? interiorCount : 0;
  const exteriorDoorCount = Object.values(doors).some(isExteriorDoor) ? exteriorCount : 0;

  return (
    interiorDoorCount * intDoor +
    exteriorDoorCount * extDoor +
    totalTrimLF * trimLF
  );
};

export const calculateEstimate = (
  store: InMemoryPackageStore,
  params: EstimateParameters,
): EstimateBreakdown => {
  const tier = store.getTier(params.style, params.tier);
  const salesTaxRate = params.salesTaxRate ?? DEFAULT_SALES_TAX_RATE;
  const includeInstallation = params.includeInstallation ?? false;
  const normalizedParams: EstimateParameters = {
    ...params,
    includeInstallation,
    salesTaxRate,
    mainLivingSqFt: params.mainLivingSqFt ?? params.sqFt * 0.35,
    wasteFactor: params.wasteFactor ?? DEFAULT_WASTE_FACTOR,
  };

  const { material, linearFootage } = sumComponentCosts(tier, normalizedParams, params.tier);
  const installationSubtotal = includeInstallation
    ? calculateInstallationSubtotal(tier, normalizedParams, linearFootage)
    : 0;

  const preTaxTotal = material + installationSubtotal;
  const salesTax = preTaxTotal * salesTaxRate;
  const total = preTaxTotal + salesTax;

  return {
    materialSubtotal: material,
    installationSubtotal,
    salesTax,
    total,
    linearFootage,
    doorCounts: {
      interior: Math.max(0, normalizedParams.interiorDoors),
      exterior: Math.max(0, normalizedParams.exteriorDoors),
    },
  };
};

export const createDefaultStore = () => new InMemoryPackageStore(initialPackageCatalog);
