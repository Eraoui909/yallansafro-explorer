export const ROLES = Object.freeze({
  ROLE_ADMIN: "role_admin",
  ROLE_TRAVELER: "role_traveler",
  ROLE_AGENCY: "role_agency",
  ROLE_GUIDE: "role_guide",
} as const);

export type Role = typeof ROLES[keyof typeof ROLES];

export const ALL_ROLES: Role[] = Object.values(ROLES);
