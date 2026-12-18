import type { Permission, PortalType, RoleSlug } from './types';

export const ROLE_PERMISSIONS: Record<RoleSlug, ReadonlySet<Permission>> = {
  admin: new Set<Permission>([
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
  ]),
  user: new Set<Permission>(['spk:read', 'export:run']),
};

export function normalizeRoleSlug(raw: string): RoleSlug {
  if (raw === 'admin' || raw === 'super_admin') return 'admin';
  return 'user';
}

export function hasPermission(role: RoleSlug, permission: Permission): boolean {
  return ROLE_PERMISSIONS[normalizeRoleSlug(role)]?.has(permission) ?? false;
}

export function isManagerRole(role: RoleSlug): boolean {
  return normalizeRoleSlug(role) === 'admin';
}

export function canRoleUsePortal(role: RoleSlug, portal: PortalType): boolean {
  const normalized = normalizeRoleSlug(role);
  if (portal === 'admin') return normalized === 'admin';
  return normalized === 'user';
}

export function canManageUserTarget(
  actorRole: RoleSlug,
  _targetRole: RoleSlug,
  _action: 'toggle_active' | 'change_role' | 'reset_password' | 'create',
): boolean {
  return normalizeRoleSlug(actorRole) === 'admin';
}

export function getRoleLabel(role: RoleSlug): string {
  return normalizeRoleSlug(role) === 'admin' ? 'Admin' : 'User';
}
