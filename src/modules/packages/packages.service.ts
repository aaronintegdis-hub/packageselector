import { Injectable } from '@nestjs/common';
import { sharedPackageData } from '../../domain/data/shared-package-data';
import { PackageData } from '../../domain/types';

@Injectable()
export class PackagesService {
  // In a real app this would use Prisma to fetch from DB; for now, return in-memory seed
  listPackages(): PackageData {
    return sharedPackageData;
  }

  // Admin adjustments
  updateComponentPrice(style: string, tier: string, componentKey: string, price: number) {
    if (!sharedPackageData?.[style]?.[tier]?.components?.[componentKey]) {
      throw new Error('Component not found');
    }
    sharedPackageData[style][tier].components[componentKey].price = price;
    return sharedPackageData[style][tier].components[componentKey];
  }
}
