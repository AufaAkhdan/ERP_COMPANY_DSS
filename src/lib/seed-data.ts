import type { Assumptions, CriterionType, Permission, RoleSlug } from './types';

export interface SeedRole {
  slug: RoleSlug;
  name: string;
  permissions: Permission[];
}

export interface SeedUser {
  role: RoleSlug;
  fullName: string;
  username: string;
  email: string;
  password: string;
  avatarUrl: string | null;
}

export interface SeedCriterion {
  code: string;
  name: string;
  type: CriterionType;
  weight: number;
  description: string;
  isCore: boolean;
  sortOrder: number;
}

export interface SeedAlternative {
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
}

export const SEED_ROLES: SeedRole[] = [
  {
    slug: 'admin',
    name: 'Admin',
    permissions: [
      'spk:read',
      'spk:write',
      'criteria:delete',
      'dataset:reset',
      'export:run',
      'admin:access',
      'users:manage_all',
      'settings:write',
      'logs:read_all',
      'periods:manage',
    ],
  },
  {
    slug: 'user',
    name: 'User',
    permissions: ['spk:read', 'export:run'],
  },
];

export const SEED_USERS: SeedUser[] = [
  {
    role: 'admin',
    fullName: 'Aufa Akhdan',
    username: 'admin',
    email: 'admin@spk-erp.local',
    password: '12345678',
    avatarUrl: '/avatars/aufa-akhdan.jpg',
  },
  {
    role: 'user',
    fullName: 'Manajer Produksi',
    username: 'manajer.pabrik',
    email: 'user@spk-erp.local',
    password: 'Manufaktur2026',
    avatarUrl: null,
  },
];

export const SEED_PERIOD = {
  code: '2026-Q4',
  name: 'Evaluasi ERP Manufaktur Q4 2026',
  startDate: '2026-10-01',
  endDate: '2026-12-31',
  status: 'active' as const,
  notes: 'Evaluasi utama 25 pengguna dengan kurs acuan Rp 18.379 / USD dan minimal 50 ulasan Capterra.',
  createdByName: 'Aufa Akhdan',
};

export const SEED_SETTINGS: Record<string, string> = {
  app_title: 'ERP·SMART: SPK Pemilihan Sistem ERP',
  case_study: 'Perusahaan manufaktur menengah (80 hingga 100 karyawan, 25 lisensi ERP)',
  academic_footer: 'Aufa Akhdan (NIM 251210031), Sistem Informasi FTI UMBY',
  public_register_enabled: 'true',
  user_login_max_attempts: '5',
  admin_login_max_attempts: '3',
  lockout_minutes: '15',
};

export const SEED_ASSUMPTIONS: Assumptions = {
  id: 1,
  users: 25,
  kurs: 18379,
  minReviews: 50,
  sensTargetCode: 'C1',
  sensWeightUp: 150,
  sensWeightDown: 50,
};

export const SEED_CRITERIA: SeedCriterion[] = [
  {
    code: 'C1',
    name: 'Biaya lisensi atau langganan per tahun (Juta Rp)',
    type: 'Cost',
    weight: 90,
    description: 'Biaya langganan tahunan 25 pengguna dikali kurs USD-IDR (juta Rp).',
    isCore: true,
    sortOrder: 1,
  },
  {
    code: 'C2',
    name: 'Estimasi waktu implementasi (bulan, titik tengah)',
    type: 'Cost',
    weight: 65,
    description: 'Titik tengah rentang durasi implementasi (bulan).',
    isCore: true,
    sortOrder: 2,
  },
  {
    code: 'C3',
    name: 'Kemudahan penggunaan (Capterra Ease of Use, 1 hingga 5)',
    type: 'Benefit',
    weight: 75,
    description: 'Sub-rating Ease of Use pengguna di Capterra (skala 1 hingga 5).',
    isCore: true,
    sortOrder: 3,
  },
  {
    code: 'C4',
    name: 'Dukungan vendor (Capterra Customer Service, 1 hingga 5)',
    type: 'Benefit',
    weight: 70,
    description: 'Sub-rating Customer Service pengguna di Capterra (skala 1 hingga 5).',
    isCore: true,
    sortOrder: 4,
  },
  {
    code: 'C5',
    name: 'Skalabilitas (indeks ukuran perusahaan maksimum, 1 hingga 5)',
    type: 'Benefit',
    weight: 80,
    description: 'Indeks kapasitas ukuran perusahaan: 1=<=50, 2=51-250, 3=251-1000, 4=1001-5000, 5=>5000.',
    isCore: true,
    sortOrder: 5,
  },
];

export const SEED_ALTERNATIVES: SeedAlternative[] = [
  {
    code: 'A1',
    name: 'Odoo (Standard)',
    pricePerUser: 31.1,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 1,
    implMaxMonths: 4,
    companySizeIndex: 2,
    easeOfUse: 4.0,
    customerService: 3.9,
    reviewCount: 1341,
    notes: 'Harga resmi odoo.com (Standard)',
    capterraUrl: 'https://www.capterra.com/compare/135618-214667/Odoo-vs-SAP-Business-One',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/open-source-erp',
  },
  {
    code: 'A2',
    name: 'SAP Business One',
    pricePerUser: 95,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 3,
    implMaxMonths: 6,
    companySizeIndex: 3,
    easeOfUse: 3.9,
    customerService: 4.0,
    reviewCount: 346,
    notes: 'ERP SAP untuk UKM',
    capterraUrl: 'https://www.capterra.com/compare/135618-214667/Odoo-vs-SAP-Business-One',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A3',
    name: 'Oracle NetSuite',
    pricePerUser: 99,
    platformFeeMonthly: 999,
    fixedFeeYearly: 0,
    implMinMonths: 4,
    implMaxMonths: 9,
    companySizeIndex: 4,
    easeOfUse: 4.0,
    customerService: 3.8,
    reviewCount: 2085,
    notes: 'Cloud dengan biaya platform dasar 999 USD per bulan',
    capterraUrl: 'https://www.capterra.com/compare/135757-212111/NetSuite-vs-Dynamics-365-Business-Central',
    pricingUrl: 'https://www.erpresearch.com/pricing/oracle-netsuite',
  },
  {
    code: 'A4',
    name: 'Dynamics 365 Business Central',
    pricePerUser: 80,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 2,
    implMaxMonths: 6,
    companySizeIndex: 3,
    easeOfUse: 3.8,
    customerService: 3.8,
    reviewCount: 211,
    notes: 'Terintegrasi Microsoft 365',
    capterraUrl: 'https://www.capterra.com/compare/135757-212111/NetSuite-vs-Dynamics-365-Business-Central',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A5',
    name: 'Acumatica Cloud ERP',
    pricePerUser: 0,
    platformFeeMonthly: 0,
    fixedFeeYearly: 25000,
    implMinMonths: 4,
    implMaxMonths: 8,
    companySizeIndex: 3,
    easeOfUse: 4.2,
    customerService: 4.1,
    reviewCount: 243,
    notes: 'Cloud berbasis resource tanpa batas pengguna',
    capterraUrl: 'https://www.capterra.com/compare/96371-135618/Acumatica-Cloud-ERP-vs-Odoo',
    pricingUrl: 'https://www.erpresearch.com/en-us/acumatica-overview',
  },
  {
    code: 'A6',
    name: 'SAP S/4HANA Cloud (Public)',
    pricePerUser: 180,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 3,
    implMaxMonths: 6,
    companySizeIndex: 4,
    easeOfUse: 3.8,
    customerService: 4.0,
    reviewCount: 361,
    notes: 'Kelas enterprise, edisi cloud publik',
    capterraUrl: 'https://www.capterra.com/compare/152293-213927/SAP-S-4HANA-vs-Sage-X3',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A7',
    name: 'Epicor Kinetic',
    pricePerUser: 100,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 5,
    implMaxMonths: 10,
    companySizeIndex: 4,
    easeOfUse: 3.6,
    customerService: 3.3,
    reviewCount: 185,
    notes: 'Spesialis manufaktur',
    capterraUrl: 'https://www.capterra.com/compare/157279-249741/Dynamics-365-vs-Kinetic',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A8',
    name: 'Sage X3',
    pricePerUser: 100,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 4,
    implMaxMonths: 9,
    companySizeIndex: 4,
    easeOfUse: 4.3,
    customerService: 4.2,
    reviewCount: 180,
    notes: 'Manufaktur proses',
    capterraUrl: 'https://www.capterra.com/p/213927/Sage-X3/',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A9',
    name: 'SYSPRO ERP',
    pricePerUser: 75,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 3,
    implMaxMonths: 6,
    companySizeIndex: 3,
    easeOfUse: 4.0,
    customerService: 4.2,
    reviewCount: 105,
    notes: 'Manufaktur dan distribusi',
    capterraUrl: 'https://www.capterra.com/compare/6963-227232/SYSPRO-ERP-vs-Sage-100cloud',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A10',
    name: 'MRPeasy',
    pricePerUser: 49,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 1,
    implMaxMonths: 3,
    companySizeIndex: 2,
    easeOfUse: 4.4,
    customerService: 4.5,
    reviewCount: 173,
    notes: 'MRP cloud untuk pabrik kecil',
    capterraUrl: 'https://www.capterra.com/compare/127382-134177/Cetec-ERP-vs-MRPEasy',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A11',
    name: 'ERPNext',
    pricePerUser: 0,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 1,
    implMaxMonths: 3,
    companySizeIndex: 2,
    easeOfUse: 4.5,
    customerService: 4.1,
    reviewCount: 140,
    notes: 'Open source self-hosted dengan lisensi gratis',
    capterraUrl: 'https://www.capterra.com/compare/164441-213927/ERPNext-vs-Sage-X3',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/open-source-erp',
  },
  {
    code: 'A12',
    name: 'Priority ERP',
    pricePerUser: 60,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 3,
    implMaxMonths: 6,
    companySizeIndex: 3,
    easeOfUse: 4.2,
    customerService: 4.0,
    reviewCount: 60,
    notes: 'Manufaktur dan distribusi',
    capterraUrl: 'https://www.capterra.com/p/142289/Priority-Software/',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A13',
    name: 'Sage 300',
    pricePerUser: 75,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 4,
    implMaxMonths: 8,
    companySizeIndex: 3,
    easeOfUse: 3.8,
    customerService: 3.8,
    reviewCount: 228,
    notes: 'Multi-entitas on-premise atau hybrid',
    capterraUrl: 'https://www.capterra.com/compare/180283-213927/Sage-300cloud-vs-Sage-X3',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A14',
    name: 'Sage 100',
    pricePerUser: 55,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 3,
    implMaxMonths: 6,
    companySizeIndex: 2,
    easeOfUse: 3.9,
    customerService: 3.8,
    reviewCount: 414,
    notes: 'On-premise untuk UKM',
    capterraUrl: 'https://www.capterra.com/compare/6963-227232/SYSPRO-ERP-vs-Sage-100cloud',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
  {
    code: 'A15',
    name: 'Cetec ERP',
    pricePerUser: 50,
    platformFeeMonthly: 0,
    fixedFeeYearly: 0,
    implMinMonths: 1,
    implMaxMonths: 3,
    companySizeIndex: 2,
    easeOfUse: 4.5,
    customerService: 4.5,
    reviewCount: 53,
    notes: 'MRP cloud untuk job shop',
    capterraUrl: 'https://www.capterra.com/compare/127382-134177/Cetec-ERP-vs-MRPEasy',
    pricingUrl: 'https://www.erpresearch.com/erp-pricing/per-user-pricing',
  },
];
