import {
  ChatInputCommandInteraction,
  Client,
  Message,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';
import { PrismaClient } from '@prisma/client';

export interface BotContext {
  client: Client;
  prisma: PrismaClient;
  startedAt: Date;
  webhookPort: number;
  webhookRunning: boolean;
}

export type SlashCommandDefinition =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder
  | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;

export interface SlashCommand {
  data: SlashCommandDefinition;
  execute: (interaction: ChatInputCommandInteraction, ctx: BotContext) => Promise<void>;
}

export interface PrefixCommand {
  name: string;
  prefix: string;
  aliases?: string[];
  description: string;
  execute: (message: Message, args: string[], ctx: BotContext) => Promise<void>;
}
