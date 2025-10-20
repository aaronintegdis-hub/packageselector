import { QuotingService } from '../src/modules/quoting/quoting.service';
import { sharedPackageData } from '../src/domain/data/shared-package-data';

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

describe('QuotingService parity with HTML demo', () => {
  const service = new QuotingService();

  it('Traditional Essentials without install matches expected totals', () => {
    const result = service.calculateQuote(sharedPackageData, {
      style: 'Traditional',
      tier: 'Essentials',
      interiorDoors: 21,
      exteriorDoors: 3,
      sqFt: 2200,
      windows: 15,
      mainLivingSqFt: 800,
      includeInstallation: false,
      wasteFactorPct: 10,
      salesTaxPct: 9.5,
    });

    expect(round2(result.materialSubtotal)).toBeCloseTo(5448.9, 2);
    expect(round2(result.installCost)).toBe(0);
    expect(round2(result.taxAmount)).toBeCloseTo(517.6455, 2);
    expect(round2(result.total)).toBeCloseTo(5966.5455, 2);
  });

  it('Traditional Essentials with install matches expected totals', () => {
    const result = service.calculateQuote(sharedPackageData, {
      style: 'Traditional',
      tier: 'Essentials',
      interiorDoors: 21,
      exteriorDoors: 3,
      sqFt: 2200,
      windows: 15,
      mainLivingSqFt: 800,
      includeInstallation: true,
      wasteFactorPct: 10,
      salesTaxPct: 9.5,
    });

    expect(round2(result.materialSubtotal)).toBeCloseTo(5448.9, 2);
    expect(round2(result.installCost)).toBeCloseTo(10225.5, 2);
    expect(round2(result.taxAmount)).toBeCloseTo(1489.068, 2);
    expect(round2(result.total)).toBeCloseTo(17163.468, 2);
  });

  it('Traditional Select (with crown) without install matches expected totals', () => {
    const result = service.calculateQuote(sharedPackageData, {
      style: 'Traditional',
      tier: 'Select',
      interiorDoors: 21,
      exteriorDoors: 3,
      sqFt: 2200,
      windows: 15,
      mainLivingSqFt: 800,
      includeInstallation: false,
      wasteFactorPct: 10,
      salesTaxPct: 9.5,
    });

    expect(round2(result.materialSubtotal)).toBeCloseTo(12741.606184, 2);
    expect(round2(result.installCost)).toBe(0);
    expect(round2(result.taxAmount)).toBeCloseTo(1210.45258748, 2);
    expect(round2(result.total)).toBeCloseTo(13952.05877148, 2);
  });
});
