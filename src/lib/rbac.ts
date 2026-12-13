import type { Permission, PortalType, RoleSlug } from './types';

export const ROLE_PERMISSIONS: Record<RoleSlug, ReadonlySet<Permission>> = {
  super_admin: new Set<Permission>([
    'spk:read',
    'spk:write',
    'criteria:delete',
    'dataset:reset',
    'export:run',
    'admin:access',
    'users:manage_all',
    'users:manage_basic',
    'settings:write',
    'logs:read_all',
    'logs:read_spk',
  ]),
  admin: new Set<Permission>([
    'spk:read',
    'spk:write',
    'export:run',
    'admin:access',
    'users:manage_basic',
    'logs:read_spk',
  ]),
  user: new Set<Permission>(['spk:read', 'export:run']),
};

export function hasPermission(role: RoleSlug, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function isManagerRole(role: RoleSlug): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function canRoleUsePortal(role: RoleSlug, portal: PortalType): boolean {
  if (portal === 'admin') return role === 'super_admin' || role === 'admin';
  return role === 'user';
}

export function canManageUserTarget(
  actorRole: RoleSlug,
  targetRole: RoleSlug,
  action: 'toggle_active' | 'change_role' | 'reset_password' | 'create',
): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') {
    return action === 'toggle_active' && targetRole === 'user';
  }
  return false;
}

export function getRoleLabel(role: RoleSlug): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  return 'User';
}
