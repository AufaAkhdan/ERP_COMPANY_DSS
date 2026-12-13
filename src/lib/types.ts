export type RoleSlug = 'super_admin' | 'admin' | 'user';
export type PortalType = 'user' | 'admin';
export type CriterionType = 'Cost' | 'Benefit';

export type Permission =
  | 'spk:read'
  | 'spk:write'
  | 'criteria:delete'
  | 'dataset:reset'
  | 'export:run'
  | 'admin:access'
  | 'users:manage_all'
  | 'users:manage_basic'
  | 'settings:write'
  | 'logs:read_all'
  | 'logs:read_spk';

export interface AuthUser {
  id: number;
  roleId: number;
  role: RoleSlug;
  roleName: string;
  fullName: string;
  username: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface SessionInfo {
  sessionId: string;
  portal: PortalType;
  user: AuthUser;
}

export interface UserSessionRow {
  id: string;
  portal: PortalType;
  ipAddress: string;
  userAgent: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface Criterion {
  id: number;
  code: string;
  name: string;
  type: CriterionType;
  weight: number;
  description: string;
  isCore: boolean;
  sortOrder: number;
}

export interface Assumptions {
  id: number;
  users: number;
  kurs: number;
  minReviews: number;
  sensTargetCode: string;
  sensWeightUp: number;
  sensWeightDown: number;
}

export interface Alternative {
  id: number;
  code: string;
  name: string;
  pricePerUser: number;
  platformFeeMonthly: number;
  fixedFeeYearly: number;
  implMinMonths: number;
  implMaxMonths: number;
  companySizeIndex: number;
  easeOfUse: number;
  customerService: number;
  reviewCount: number;
  notes: string;
  capterraUrl: string;
  pricingUrl: string;
  extraScores?: Record<number, number>;
}

export interface SmartRow {
  alternative: Alternative;
  pricingModel: 'Open source' | 'Flat tahunan' | 'Platform + user' | 'Per user';
  meetsMinReviews: boolean;
  values: number[];
  utilities: number[];
  weighted: number[];
  score: number;
  rank: number;
  order: number;
  topContributors: Array<{ code: string; name: string; contribution: number }>;
}

export interface SmartResult {
  criteria: Criterion[];
  assumptions: Assumptions;
  weightSum: number;
  normalizedWeights: number[];
  mins: number[];
  maxs: number[];
  rows: SmartRow[];
  sorted: SmartRow[];
  qualifiedCount: number;
}

export interface SensitivityScenarioRow {
  alternativeId: number;
  code: string;
  name: string;
  baseRank: number;
  baseScore: number;
  upRank: number;
  upScore: number;
  upDelta: number;
  downRank: number;
  downScore: number;
  downDelta: number;
}

export interface SensitivityReport {
  targetCode: string;
  targetName: string;
  baseWeight: number;
  weightUp: number;
  weightDown: number;
  baseWinner: { id: number; code: string; name: string; score: number } | null;
  upWinner: { id: number; code: string; name: string; score: number } | null;
  downWinner: { id: number; code: string; name: string; score: number } | null;
  isUpStable: boolean;
  isDownStable: boolean;
  rows: SensitivityScenarioRow[];
}

export interface ActivityLogItem {
  id: number;
  userId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string;
  createdAt: string;
}

export interface SiteSettings {
  appTitle: string;
  caseStudy: string;
  academicFooter: string;
  publicRegisterEnabled: boolean;
  userLoginMaxAttempts: number;
  adminLoginMaxAttempts: number;
  lockoutMinutes: number;
}

export interface AdminUserListItem {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: RoleSlug;
  roleName: string;
  isActive: boolean;
  failedLoginCount: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}
