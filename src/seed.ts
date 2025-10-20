import { PrismaClient } from '@prisma/client';
import { sharedPackageData } from './domain/data/shared-package-data';

async function main() {
  const prisma = new PrismaClient();
  await prisma.$connect();

  for (const [styleName, tiers] of Object.entries(sharedPackageData)) {
    const style = await prisma.packageStyle.upsert({
      where: { name: styleName },
      create: { name: styleName },
      update: {},
    });

    for (const [tierName, tierData] of Object.entries(tiers)) {
      const tier = await prisma.packageTier.create({
        data: {
          name: tierName,
          styleId: style.id,
          installation: {
            create: {
              intDoor: tierData.installation.intDoor,
              extDoor: tierData.installation.extDoor,
              trimLF: tierData.installation.trimLF,
            },
          },
        },
      });

      for (const [key, comp] of Object.entries(tierData.components)) {
        await prisma.component.create({
          data: {
            key,
            name: comp.name,
            unit: comp.unit,
            price: comp.price,
            type: comp.type,
            category: comp.category,
            tierId: tier.id,
          },
        });
      }
    }
  }

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
