import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAnnualCostMillions, computeSensitivity, computeSmart } from '../src/lib/smart-engine.ts';
import { SEED_ALTERNATIVES, SEED_ASSUMPTIONS, SEED_CRITERIA } from '../src/lib/seed-data.ts';
import { canManageUserTarget, canRoleUsePortal, hasPermission, normalizeRoleSlug } from '../src/lib/rbac.ts';
import {
  isValidHttpUrl,
  sanitizeNextPath,
  sanitizeSpreadsheetCell,
  validatePasswordStrength,
  validatePeriodPayload,
} from '../src/lib/validators.ts';
import { hashPassword, verifyPassword } from '../src/lib/crypto.ts';

const alternatives = SEED_ALTERNATIVES.map((a, idx) => ({ id: idx + 1, ...a, extraScores: {} }));
const criteria = SEED_CRITERIA.map((c, idx) => ({ id: idx + 1, ...c }));

test('SMART engine matches verified Excel calculations 1:1 (kurs Rp 18.379)', () => {
  const res = computeSmart(alternatives, criteria, SEED_ASSUMPTIONS);

  assert.equal(res.weightSum, 380);
  assert.equal(res.qualifiedCount, 15);
  assert.equal(res.sorted[0].alternative.code, 'A11');
  assert.equal(res.sorted[0].alternative.name, 'ERPNext');
  assert.equal(res.sorted[0].score, 0.72807);

  assert.equal(res.sorted[1].alternative.code, 'A15');
  assert.equal(res.sorted[1].alternative.name, 'Cetec ERP');
  assert.equal(res.sorted[1].score, 0.723684);

  const odoo = res.rows.find((r) => r.alternative.code === 'A1');
  assert.ok(odoo);
  assert.equal(Number(odoo.values[0].toFixed(2)), 171.48);

  const erpNextCost = computeAnnualCostMillions(alternatives[10], 25, 18379);
  assert.equal(erpNextCost, 0);
});

test('Sensitivity analysis confirms w1=50 flips #1 to Cetec ERP (0.723856)', () => {
  const sens = computeSensitivity(alternatives, criteria, SEED_ASSUMPTIONS);
  assert.equal(sens.targetCode, 'C1');
  assert.equal(sens.baseWinner?.code, 'A11');
  assert.equal(sens.upWinner?.code, 'A11');
  assert.equal(sens.isUpStable, true);
  assert.equal(sens.downWinner?.code, 'A15');
  assert.equal(sens.downWinner?.score, 0.723856);
  assert.equal(sens.isDownStable, false);
});

test('RBAC matrix enforces portal separation and merged 2-tier Admin/User access', () => {
  assert.equal(canRoleUsePortal('user', 'user'), true);
  assert.equal(canRoleUsePortal('user', 'admin'), false);
  assert.equal(canRoleUsePortal('admin', 'admin'), true);
  assert.equal(canRoleUsePortal('admin', 'user'), false);
  assert.equal(normalizeRoleSlug('super_admin'), 'admin');

  assert.equal(hasPermission('user', 'spk:write'), false);
  assert.equal(hasPermission('user', 'admin:access'), false);
  assert.equal(hasPermission('user', 'periods:manage'), false);

  assert.equal(hasPermission('admin', 'spk:write'), true);
  assert.equal(hasPermission('admin', 'dataset:reset'), true);
  assert.equal(hasPermission('admin', 'settings:write'), true);
  assert.equal(hasPermission('admin', 'periods:manage'), true);
  assert.equal(hasPermission('admin', 'logs:read_all'), true);

  assert.equal(canManageUserTarget('admin', 'user', 'toggle_active'), true);
  assert.equal(canManageUserTarget('admin', 'admin', 'toggle_active'), true);
  assert.equal(canManageUserTarget('admin', 'user', 'change_role'), true);
  assert.equal(canManageUserTarget('user', 'user', 'toggle_active'), false);
});

test('Period validator enforces code format, date range, and allowed status', () => {
  const valid = validatePeriodPayload({
    code: '2027-q1',
    name: 'Evaluasi ERP Q1 2027',
    startDate: '2027-01-01',
    endDate: '2027-03-31',
    status: 'draft',
    seedSource: 'clone',
    notes: 'Simulasi kuartal baru',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.code, '2027-Q1');
    assert.equal(valid.data.seedSource, 'clone');
  }

  const badDates = validatePeriodPayload({
    code: '2027-Q2',
    name: 'Tanggal Terbalik',
    startDate: '2027-06-30',
    endDate: '2027-04-01',
    status: 'draft',
  });
  assert.equal(badDates.ok, false);

  const badCode = validatePeriodPayload({
    code: 'A',
    name: 'Kode Terlalu Pendek',
    startDate: '2027-01-01',
    endDate: '2027-03-31',
    status: 'draft',
  });
  assert.equal(badCode.ok, false);
});

test('Security validators block open redirects, javascript URLs, and formula injection', () => {
  assert.equal(sanitizeNextPath('/alternatif/11?banding=15'), '/alternatif/11?banding=15');
  assert.equal(sanitizeNextPath('//evil.com'), '/');
  assert.equal(sanitizeNextPath('https://evil.com'), '/');
  assert.equal(sanitizeNextPath('/\\evil.com'), '/');

  assert.equal(isValidHttpUrl('https://www.capterra.com/p/123'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl(''), true);

  assert.equal(sanitizeSpreadsheetCell('=CMD|calc'), "'=CMD|calc");
  assert.equal(sanitizeSpreadsheetCell('+1+1'), "'+1+1");
  assert.equal(sanitizeSpreadsheetCell('ERPNext'), 'ERPNext');

  assert.notEqual(validatePasswordStrength('short1'), null);
  assert.notEqual(validatePasswordStrength('onlyletters'), null);
  assert.equal(validatePasswordStrength('Pabrik2026'), null);
});

test('scrypt password hashing and constant-time verification succeed cleanly', async () => {
  const hash = await hashPassword('SuperAdmin#2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(await verifyPassword('SuperAdmin#2026', hash), true);
  assert.equal(await verifyPassword('WrongPass123', hash), false);
});
