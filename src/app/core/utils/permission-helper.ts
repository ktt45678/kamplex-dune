import { UserPermission } from '../enums';
import type { Role, UserDetails } from '../models';
import { toHexColor } from './number-helper';

export function hasGrantedPermission(user: UserDetails | null | undefined, ...permissions: UserPermission[]): boolean {
  if (!user) return false;
  if (user.owner) return true;
  const granted = user.granted;
  if (!granted?.length) return false;
  return granted.includes(UserPermission.ADMINISTRATOR) || permissions.some(p => granted.includes(p));
}

export function highestRolePosition(user: UserDetails | null | undefined): number {
  if (user?.owner) return 0;
  if (!user?.roles?.length) return Infinity;
  return Math.min(...user.roles.map(role => role.position));
}

export function canEditRole(user: UserDetails | null | undefined, role: Role): boolean {
  return !!user?.owner || highestRolePosition(user) < role.position;
}

export function editablePermissionBits(user: UserDetails | null | undefined): number {
  if (user?.owner)
    return Object.values(UserPermission).filter(v => typeof v === 'number').reduce((all, bit) => all | bit, 0);
  return (user?.granted ?? []).reduce((all, bit) => all | bit, 0);
}

export function roleColorHex(color: number | null | undefined): string | null {
  return color ? toHexColor(color) : null;
}
