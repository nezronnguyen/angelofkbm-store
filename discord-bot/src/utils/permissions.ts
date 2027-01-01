import { Guild, GuildMember, PermissionFlagsBits, Role } from 'discord.js';
import { BotSettings } from '@prisma/client';
import { safeJsonParse } from './format';

export function getRoleIds(json?: string | null): string[] {
  const arr = safeJsonParse<unknown>(json, []);
  return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
}

export function isAdminMember(member: GuildMember | null | undefined, settings?: BotSettings | null): boolean {
  if (!member) return false;
  if (member.guild.ownerId === member.id) return true;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const adminRoleIds = getRoleIds(settings?.adminRoleIdsJson);
  return adminRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

export function isStaffMember(
  member: GuildMember | null | undefined,
  settings?: BotSettings | null,
  extraStaffRoleId?: string | null,
): boolean {
  if (!member) return false;
  if (isAdminMember(member, settings)) return true;
  const staffRoleIds = getRoleIds(settings?.staffRoleIdsJson);
  if (settings?.defaultStaffRoleId) staffRoleIds.push(settings.defaultStaffRoleId);
  if (extraStaffRoleId) staffRoleIds.push(extraStaffRoleId);
  return staffRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

export function isRecruitmentStaff(member: GuildMember | null | undefined, settings?: BotSettings | null): boolean {
  if (!member) return false;
  if (isAdminMember(member, settings)) return true;
  const recruitmentRoleIds = getRoleIds(settings?.recruitmentRoleIdsJson);
  return recruitmentRoleIds.some((roleId) => member.roles.cache.has(roleId));
}

export function validateRoleManageable(guild: Guild, role: Role, actor?: GuildMember | null): { ok: boolean; reason?: string } {
  const me = guild.members.me;
  if (!me) return { ok: false, reason: 'Không thể xác định quyền của bot trong server.' };
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return { ok: false, reason: 'Bot thiếu quyền Manage Roles.' };
  }
  if (role.managed) {
    return { ok: false, reason: `Role ${role.name} được quản lý bởi tích hợp ngoài và không thể gán thủ công.` };
  }
  if (role.id === guild.id) {
    return { ok: false, reason: 'Không thể gán hoặc gỡ role @everyone.' };
  }
  if (me.roles.highest.comparePositionTo(role) <= 0) {
    return { ok: false, reason: `Role ${role.name} cao hơn hoặc ngang bằng role cao nhất của bot.` };
  }
  if (actor && actor.id !== guild.ownerId && !actor.permissions.has(PermissionFlagsBits.Administrator)) {
    if (actor.roles.highest.comparePositionTo(role) <= 0) {
      return { ok: false, reason: `Bạn không thể thao tác với role ${role.name} vì cao hơn hoặc ngang role cao nhất của bạn.` };
    }
  }
  return { ok: true };
}

export function validateModerationHierarchy(
  moderator: GuildMember,
  target: GuildMember,
): { ok: boolean; reason?: string } {
  if (moderator.id === target.id) {
    return { ok: false, reason: 'Bạn không thể thực hiện hành động kiểm duyệt lên chính mình.' };
  }
  if (target.id === target.guild.ownerId) {
    return { ok: false, reason: 'Không thể thực hiện hành động kiểm duyệt lên Chủ sở hữu Server.' };
  }
  const me = target.guild.members.me;
  if (!me) return { ok: false, reason: 'Không thể kiểm tra quyền bot.' };
  if (me.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    return { ok: false, reason: 'Bot không đủ thứ bậc role để xử lý thành viên này.' };
  }
  if (moderator.id !== target.guild.ownerId && moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    return { ok: false, reason: 'Bạn không đủ thứ bậc role để xử lý thành viên này.' };
  }
  return { ok: true };
}
