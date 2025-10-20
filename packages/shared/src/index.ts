export const constants = {
  appName: 'Integrity Pro-Ready',
  version: '0.1.0'
} as const;

export type PackageTier = 'basic' | 'standard' | 'pro';

export interface EstimateSummary {
  subtotal: number;
  tax: number;
  total: number;
}
