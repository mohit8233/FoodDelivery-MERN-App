// DPDP Act 2023 / DPDP Rules 2025 technical setup (not legal advice).
export const PRIVACY_POLICY_VERSION = process.env.PRIVACY_POLICY_VERSION || '2026-12-26-v1';
export const grievanceEmail = () => process.env.GRIEVANCE_EMAIL || process.env.MAIL_FROM || 'grievance@example.com';
export const dataFiduciaryName = () => process.env.DATA_FIDUCIARY_NAME || 'FoodDelivery';
