export const ROLES = Object.freeze({
  ROLE_ADMIN: "role_admin",
  TRAVELER: "traveler",
  AGENCY: "agency",
  GUIDE: "guide",
} as const);

export type Role = typeof ROLES[keyof typeof ROLES];

export const ALL_ROLES: Role[] = Object.values(ROLES);
