import { PackageData } from '../types';

export const sharedPackageData: PackageData = {
  Traditional: {
    Essentials: {
      components: {
        int_door_trad_ess: { name: "Carrara Int. Door 6'8\" HC", unit: 'each', price: 90.0, type: 'interiorDoor' },
        ext_door_trad_ess: { name: 'Steel Entry Door (Basic 6-Panel)', unit: 'each', price: 220.0, type: 'exteriorDoor' },
        base_trad_ess: { name: 'MDF Base 3 1/4" Colonial', unit: 'LF', price: 0.75, category: 'baseboard' },
        case_trad_ess: { name: 'MDF Casing 2 1/4" Colonial', unit: 'LF', price: 0.65, category: 'casing' },
        fjp_1x4_trad_ess: { name: '1x4 FJ Pine Primed (General)', unit: 'LF', price: 1.02, category: 'generalTrim' },
        hardware_trad_ess: { name: 'Hardware Set (Traditional Basic)', unit: 'perDoorSet', price: 20.0, type: 'hardware' }
      },
      installation: { intDoor: 75, extDoor: 150, trimLF: 2.5 },
      options: { hardwareFinish: ['satin_nickel', 'aged_bronze'] }
    },
    Select: {
      components: {
        int_door_trad_sel: { name: "Carrara Int. Door 6'8\" SC", unit: 'each', price: 130.0, type: 'interiorDoor' },
        ext_door_trad_sel: { name: 'Fiberglass Entry (Trad. 1/2 Lite)', unit: 'each', price: 475.0, type: 'exteriorDoor' },
        base_trad_sel: { name: 'Poplar Base 4 1/4" Colonial', unit: 'LF', price: 2.3, category: 'baseboard' },
        case_trad_sel: { name: 'Poplar Casing 3 1/4" Colonial', unit: 'LF', price: 2.1, category: 'casing' },
        crown_trad_sel: { name: 'Poplar Crown 3 1/4" (Optional)', unit: 'LF', price: 2.6, category: 'crown' },
        hardware_trad_sel: { name: 'Hardware Set (Traditional Mid)', unit: 'perDoorSet', price: 45.0, type: 'hardware' }
      },
      installation: { intDoor: 85, extDoor: 175, trimLF: 3.0 },
      options: { hardwareFinish: ['satin_nickel', 'aged_bronze', 'matte_black'] }
    },
    Premium: {
      components: {
        int_door_trad_prem: { name: "Carrara Int. Door 8'0\" SC", unit: 'each', price: 195.0, type: 'interiorDoor' },
        ext_door_trad_prem: { name: 'Premium FG Entry (Trad. Deco Glass)', unit: 'each', price: 850.0, type: 'exteriorDoor' },
        base_trad_prem: { name: 'Poplar Base 5 1/4" Sculpted', unit: 'LF', price: 3.75, category: 'baseboard' },
        case_trad_prem: { name: 'Poplar Casing 4 1/4" Sculpted', unit: 'LF', price: 3.25, category: 'casing' },
        crown_trad_prem: { name: 'Poplar Crown 5 1/4" (Included)', unit: 'LF', price: 4.2, category: 'crown' },
        hardware_trad_prem: { name: 'Hardware Set (Traditional Designer)', unit: 'perDoorSet', price: 80.0, type: 'hardware' }
      },
      installation: { intDoor: 100, extDoor: 220, trimLF: 3.75 },
      options: { hardwareFinish: ['satin_nickel', 'aged_bronze', 'satin_brass', 'matte_black'] }
    }
  },
  Modern: {
    Essentials: {
      components: {
        int_door_mod_ess: { name: 'Primed Slab Interior Door HC', unit: 'each', price: 85.0, type: 'interiorDoor' },
        ext_door_mod_ess: { name: 'Smooth FG Entry (No Lite)', unit: 'each', price: 280.0, type: 'exteriorDoor' },
        base_mod_ess: { name: 'MDF Base 3 1/2" Sq Edge', unit: 'LF', price: 0.7, category: 'baseboard' },
        case_mod_ess: { name: 'MDF Casing 2 1/2" Sq Edge', unit: 'LF', price: 0.6, category: 'casing' },
        hardware_mod_ess: { name: 'Hardware Set (Modern Basic)', unit: 'perDoorSet', price: 25.0, type: 'hardware' }
      },
      installation: { intDoor: 75, extDoor: 160, trimLF: 2.6 },
      options: { hardwareFinish: ['matte_black', 'satin_nickel'] }
    },
    Select: {
      components: {
        int_door_mod_sel: { name: 'Primed Slab Interior Door SC', unit: 'each', price: 120.0, type: 'interiorDoor' },
        ext_door_mod_sel: { name: 'Smooth FG Entry (Full Lite Frosted)', unit: 'each', price: 520.0, type: 'exteriorDoor' },
        base_mod_sel: { name: 'Poplar Base 4 1/2" Sq Edge', unit: 'LF', price: 2.4, category: 'baseboard' },
        case_mod_sel: { name: 'Poplar Casing 3 1/2" Sq Edge', unit: 'LF', price: 2.2, category: 'casing' },
        hardware_mod_sel: { name: 'Hardware Set (Modern Mid)', unit: 'perDoorSet', price: 50.0, type: 'hardware' }
      },
      installation: { intDoor: 85, extDoor: 185, trimLF: 3.1 },
      options: { hardwareFinish: ['matte_black', 'satin_nickel', 'satin_brass'] }
    },
    Premium: {
      components: {
        int_door_mod_prem: { name: "Primed Slab Interior Door 8'0\" SC", unit: 'each', price: 190.0, type: 'interiorDoor' },
        ext_door_mod_prem: { name: 'Premium Smooth FG Entry (Pivot Look)', unit: 'each', price: 950.0, type: 'exteriorDoor' },
        base_mod_prem: { name: 'Poplar Base 5 1/2" Sq Edge', unit: 'LF', price: 3.8, category: 'baseboard' },
        case_mod_prem: { name: 'Poplar Casing Minimalist', unit: 'LF', price: 3.3, category: 'casing' },
        hardware_mod_prem: { name: 'Hardware Set (Modern Designer)', unit: 'perDoorSet', price: 85.0, type: 'hardware' }
      },
      installation: { intDoor: 100, extDoor: 240, trimLF: 3.85 },
      options: { hardwareFinish: ['matte_black', 'satin_brass', 'polished_chrome'] }
    }
  },
  Shaker: {
    Essentials: {
      components: {
        int_door_shake_ess: { name: 'Monroe 2P Shaker HC', unit: 'each', price: 90.0, type: 'interiorDoor' },
        ext_door_shake_ess: { name: 'FG Entry (Craftsman 3-Lite Top)', unit: 'each', price: 380.0, type: 'exteriorDoor' },
        base_shake_ess: { name: 'FJP Base 3 1/4" Flat Stock', unit: 'LF', price: 1.15, category: 'baseboard' },
        case_shake_ess: { name: 'FJP Casing 2 1/4" Flat Stock', unit: 'LF', price: 1.05, category: 'casing' },
        hardware_shake_ess: { name: 'Hardware Set (Farmhouse Basic)', unit: 'perDoorSet', price: 23.0, type: 'hardware' }
      },
      installation: { intDoor: 75, extDoor: 155, trimLF: 2.55 },
      options: { hardwareFinish: ['matte_black', 'satin_nickel'] }
    },
    Select: {
      components: {
        int_door_shake_sel: { name: 'Rockport 5P Shaker SC', unit: 'each', price: 135.0, type: 'interiorDoor' },
        ext_door_shake_sel: { name: 'FG Entry (Shaker Style 6-Lite)', unit: 'each', price: 550.0, type: 'exteriorDoor' },
        base_shake_sel: { name: 'Poplar Base 5 1/4" Flat Stock', unit: 'LF', price: 2.5, category: 'baseboard' },
        case_shake_sel: { name: 'Poplar Casing 3 1/4" Flat Stock', unit: 'LF', price: 2.3, category: 'casing' },
        window_stool_shake_sel: { name: 'Poplar Window Stool 1x4 Flat (Opt)', unit: 'LF', price: 2.0, category: 'generalTrim' },
        hardware_shake_sel: { name: 'Hardware Set (Farmhouse Mid)', unit: 'perDoorSet', price: 48.0, type: 'hardware' }
      },
      installation: { intDoor: 85, extDoor: 180, trimLF: 3.05 },
      options: { hardwareFinish: ['matte_black', 'satin_nickel', 'aged_bronze'] }
    },
    Premium: {
      components: {
        int_door_shake_prem: { name: "Rockport 5P Shaker 8'0\" SC", unit: 'each', price: 200.0, type: 'interiorDoor' },
        ext_door_shake_prem: { name: 'Premium FG Entry (Shaker Sidelites)', unit: 'each', price: 1100.0, type: 'exteriorDoor' },
        base_shake_prem: { name: 'Poplar Base 7 1/4" Flat Stock', unit: 'LF', price: 4.0, category: 'baseboard' },
        case_shake_prem: { name: 'Poplar Casing Header Detail', unit: 'LF', price: 3.5, category: 'casing' },
        hardware_shake_prem: { name: 'Hardware Set (Farmhouse Designer)', unit: 'perDoorSet', price: 82.0, type: 'hardware' }
      },
      installation: { intDoor: 100, extDoor: 250, trimLF: 3.9 },
      options: { hardwareFinish: ['matte_black', 'satin_brass', 'satin_nickel'] }
    }
  }
};
