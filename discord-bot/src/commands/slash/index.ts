import { Collection } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { productCommands } from '../../modules/products/productCommands';
import { orderSlashCommands } from '../../modules/orders/orderCommands';
import { leaderboardSlashCommands } from '../../modules/leaderboard/leaderboardCommands';
import { feedbackCommands } from '../../modules/feedback/feedbackCommands';
import { recruitmentCommands } from '../../modules/recruitment/recruitmentCommands';
import { staffCommands } from '../../modules/staff/staffCommands';
import { autoRoleCommands } from '../../modules/autorole/autoRoleCommands';
import { announcementCommands } from '../../modules/announcements/announcementCommands';
import { embedBuilderCommands } from '../../modules/embedBuilder/embedBuilderCommands';
import { moderationCommands } from '../../modules/moderation/moderationCommands';
import { antiRaidCommand } from '../../modules/antiraid/antiRaidService';
import { fivemCommands } from '../../modules/fivem/fivemCommands';
import { adminConfigCommands } from '../../modules/config/adminCommands';

export function getAllSlashCommands(): SlashCommand[] {
  return [
    ...productCommands,
    ...orderSlashCommands,
    ...leaderboardSlashCommands,
    ...feedbackCommands,
    ...recruitmentCommands,
    ...staffCommands,
    ...autoRoleCommands,
    ...announcementCommands,
    ...embedBuilderCommands,
    ...moderationCommands,
    antiRaidCommand,
    ...fivemCommands,
    ...adminConfigCommands,
  ];
}

export function buildSlashCommandCollection(): Collection<string, SlashCommand> {
  const collection = new Collection<string, SlashCommand>();
  for (const cmd of getAllSlashCommands()) {
    const name = cmd.data.name;
    if (collection.has(name)) {
      throw new Error(`Duplicate slash command registered: /${name}`);
    }
    collection.set(name, cmd);
  }
  return collection;
}
