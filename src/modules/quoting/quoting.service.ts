import { Injectable } from '@nestjs/common';
import { PackageData, QuoteBreakdown, QuoteInput } from '../../domain/types';

@Injectable()
export class QuotingService {
  constructor() {}

  calculateQuote(packages: PackageData, input: QuoteInput): QuoteBreakdown {
    const {
      style,
      tier,
      interiorDoors,
      exteriorDoors,
      sqFt,
      windows,
      mainLivingSqFt,
      includeInstallation,
      wasteFactorPct = 10,
      salesTaxPct = 9.75,
    } = input;

    const tierData = packages?.[style]?.[tier];
    if (!tierData) {
      throw new Error(`Package not found for style=${style} tier=${tier}`);
    }

    const components = tierData.components || {};
    const wf = (wasteFactorPct || 0) / 100;
    const taxRate = (salesTaxPct || 0) / 100;

    const numIntDoors = Math.max(0, Math.floor(interiorDoors || 0));
    const numExtDoors = Math.max(0, Math.floor(exteriorDoors || 0));
    const numWindows = Math.max(0, Math.floor(windows || 0));
    const sqft = Math.max(0, sqFt || 0);
    const livingSqFt = mainLivingSqFt && mainLivingSqFt > 0 ? mainLivingSqFt : sqft * 0.35;

    let materialSubtotal = 0;

    for (const compId of Object.keys(components)) {
      const comp = components[compId];
      const price = comp.price || 0;
      let quantity = 0;

      switch (comp.type) {
        case 'interiorDoor':
          quantity = numIntDoors;
          break;
        case 'exteriorDoor':
          quantity = numExtDoors;
          break;
        case 'hardware':
          quantity = numIntDoors + numExtDoors;
          break;
      }

      if (quantity === 0 && comp.unit === 'LF') {
        switch (comp.category) {
          case 'baseboard':
            quantity = sqft * 1.0 * (1 + wf);
            break;
          case 'casing':
            quantity = (numIntDoors * 17 + numExtDoors * 20 + numWindows * 17) * (1 + wf);
            break;
          case 'crown': {
            let crownIsApplicable = false;
            if (tier === 'Premium') crownIsApplicable = true;
            else if (tier === 'Select' && price > 0) crownIsApplicable = true;
            if (crownIsApplicable) {
              quantity = Math.max(0, 4 * Math.sqrt(livingSqFt)) * 1.2 * (1 + wf);
            }
            break;
          }
          case 'generalTrim':
            if (comp.name.toLowerCase().includes('window stool'))
              quantity = numWindows * 4 * (1 + wf);
            else quantity = sqft * 0.05 * (1 + wf);
            break;
        }
      }

      if (quantity > 0) materialSubtotal += price * quantity;
    }

    let installCost = 0;
    if (includeInstallation) {
      const installRates = tierData.installation || { intDoor: 0, extDoor: 0, trimLF: 0 };

      let totalTrimLFForInstall = 0;
      for (const compId of Object.keys(components)) {
        const comp = components[compId];
        if (comp.unit !== 'LF') continue;
        let trimQuantity = 0;
        switch (comp.category) {
          case 'baseboard':
            trimQuantity = sqft * 1.0 * (1 + wf);
            break;
          case 'casing':
            trimQuantity = (numIntDoors * 17 + numExtDoors * 20 + numWindows * 17) * (1 + wf);
            break;
          case 'crown': {
            let crownIsApplicable = false;
            const price = comp.price;
            if (tier === 'Premium') crownIsApplicable = true;
            else if (tier === 'Select' && price > 0) crownIsApplicable = true;
            if (crownIsApplicable) {
              trimQuantity = Math.max(0, 4 * Math.sqrt(livingSqFt)) * 1.2 * (1 + wf);
            }
            break;
          }
          case 'generalTrim':
            if (comp.name.toLowerCase().includes('window stool')) trimQuantity = numWindows * 4 * (1 + wf);
            else trimQuantity = sqft * 0.05 * (1 + wf);
            break;
        }
        totalTrimLFForInstall += trimQuantity;
      }

      installCost += installRates.intDoor * numIntDoors;
      installCost += installRates.extDoor * numExtDoors;
      installCost += installRates.trimLF * totalTrimLFForInstall;
    }

    let total = materialSubtotal + installCost;
    const taxAmount = total * taxRate;
    total += taxAmount;

    // compute meta values for reporting
    const totalBaseLF = sqft * 1.0 * (1 + wf);
    const totalCasingLF = (numIntDoors * 17 + numExtDoors * 20 + numWindows * 17) * (1 + wf);
    let totalCrownLF = 0;
    if (tier === 'Premium') totalCrownLF = Math.max(0, 4 * Math.sqrt(livingSqFt)) * 1.2 * (1 + wf);
    else {
      // Select tier includes crown only if priced > 0
      const crownComp = Object.values(components).find((c) => c.category === 'crown');
      if (crownComp && crownComp.price > 0) {
        totalCrownLF = Math.max(0, 4 * Math.sqrt(livingSqFt)) * 1.2 * (1 + wf);
      }
    }

    return {
      materialSubtotal,
      installCost,
      taxAmount,
      total,
      meta: { totalBaseLF, totalCasingLF, totalCrownLF },
    };
  }
}
