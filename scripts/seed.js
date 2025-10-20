/*
 Seed script: normalize sharedPackageData into relational tables
 Usage:
  1) Set DATABASE_URL in your environment
  2) npx prisma generate
  3) npx prisma migrate dev
  4) node scripts/seed.js
*/

const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DATA_PATH = path.join(__dirname, '..', 'data', 'sharedPackageData.json');

function mapUnit(unit) {
  if (!unit) return 'EACH';
  const u = unit.toString();
  if (u === 'LF') return 'LF';
  if (u.toLowerCase() === 'each') return 'EACH';
  if (u === 'perDoorSet' || u.toLowerCase() === 'perdoorset') return 'PER_DOOR_SET';
  return 'EACH';
}

function isValidHardwareFinish(value) {
  return [
    'satin_nickel',
    'aged_bronze',
    'matte_black',
    'satin_brass',
    'polished_chrome'
  ].includes(value);
}

function mapTierSortOrder(name) {
  switch (name) {
    case 'Essentials': return 0;
    case 'Select': return 1;
    case 'Premium': return 2;
    default: return 0;
  }
}

async function upsertRole(name) {
  return prisma.role.upsert({
    where: { name },
    update: {},
    create: { name }
  });
}

async function main() {
  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  const shared = JSON.parse(raw);

  // Seed roles
  await Promise.all([
    upsertRole('ADMIN'),
    upsertRole('SALES'),
    upsertRole('ESTIMATOR'),
    upsertRole('VIEWER')
  ]);

  // Seed tiers
  const tierNames = ['Essentials', 'Select', 'Premium'];
  const tierRecords = {};
  for (const tName of tierNames) {
    const tier = await prisma.tier.upsert({
      where: { name: tName },
      update: { sortOrder: mapTierSortOrder(tName) },
      create: { name: tName, sortOrder: mapTierSortOrder(tName) }
    });
    tierRecords[tName] = tier;
  }

  for (const styleName of Object.keys(shared)) {
    const style = await prisma.packageStyle.upsert({
      where: { name: styleName },
      update: {},
      create: { name: styleName }
    });

    const tiersObj = shared[styleName];
    for (const tierName of Object.keys(tiersObj)) {
      const tier = tierRecords[tierName] || await prisma.tier.upsert({
        where: { name: tierName },
        update: {},
        create: { name: tierName, sortOrder: mapTierSortOrder(tierName) }
      });

      const tierData = tiersObj[tierName];

      const st = await prisma.styleTier.upsert({
        where: { styleId_tierId: { styleId: style.id, tierId: tier.id } },
        update: {
          installIntDoor: tierData.installation?.intDoor != null ? tierData.installation.intDoor.toString() : null,
          installExtDoor: tierData.installation?.extDoor != null ? tierData.installation.extDoor.toString() : null,
          installTrimLF: tierData.installation?.trimLF != null ? tierData.installation.trimLF.toString() : null,
        },
        create: {
          style: { connect: { id: style.id } },
          tier: { connect: { id: tier.id } },
          installIntDoor: tierData.installation?.intDoor != null ? tierData.installation.intDoor.toString() : null,
          installExtDoor: tierData.installation?.extDoor != null ? tierData.installation.extDoor.toString() : null,
          installTrimLF: tierData.installation?.trimLF != null ? tierData.installation.trimLF.toString() : null,
        }
      });

      // Hardware options
      const finishes = (tierData.options && Array.isArray(tierData.options.hardwareFinish)) ? tierData.options.hardwareFinish : [];
      for (const finish of finishes) {
        if (!isValidHardwareFinish(finish)) continue;
        await prisma.styleTierHardwareOption.upsert({
          where: { styleTierId_finish: { styleTierId: st.id, finish } },
          update: {},
          create: { styleTierId: st.id, finish }
        });
      }

      // Components and prices
      const comps = tierData.components || {};
      for (const code of Object.keys(comps)) {
        const c = comps[code];
        const unit = mapUnit(c.unit);
        const type = c.type || null;
        const category = c.category || null;

        const component = await prisma.component.upsert({
          where: { code },
          update: { name: c.name, unit, type, category },
          create: { code, name: c.name, unit, type, category }
        });

        await prisma.styleTierComponentPrice.upsert({
          where: { styleTierId_componentId: { styleTierId: st.id, componentId: component.id } },
          update: { price: c.price.toString() },
          create: { styleTierId: st.id, componentId: component.id, price: c.price.toString() }
        });
      }
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
