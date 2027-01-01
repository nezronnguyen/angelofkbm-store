import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { EmbedTemplate } from '@prisma/client';
import { parseColor } from '../../utils/brand';
import { isValidHttpUrl, safeJsonParse } from '../../utils/format';

export interface EmbedFieldDef {
  name: string;
  value: string;
  inline?: boolean;
}

export interface EmbedButtonDef {
  label: string;
  url: string;
  emoji?: string;
}

export function renderEmbedTemplate(template: EmbedTemplate): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const embed = new EmbedBuilder().setColor(parseColor(template.color));

  if (template.title) embed.setTitle(template.title);
  if (template.description) embed.setDescription(template.description.replace(/\\n/g, '\n'));
  if (isValidHttpUrl(template.thumbnailUrl)) embed.setThumbnail(template.thumbnailUrl!);
  if (isValidHttpUrl(template.bannerUrl)) embed.setImage(template.bannerUrl!);

  if (template.authorName) {
    embed.setAuthor({
      name: template.authorName,
      iconURL: isValidHttpUrl(template.authorIconUrl) ? template.authorIconUrl! : undefined,
    });
  }

  if (template.footerText) {
    embed.setFooter({
      text: template.footerText,
      iconURL: isValidHttpUrl(template.footerIconUrl) ? template.footerIconUrl! : undefined,
    });
  }

  if (template.includeTimestamp) {
    embed.setTimestamp();
  }

  const fields = safeJsonParse<EmbedFieldDef[]>(template.fieldsJson, []);
  for (const f of fields.slice(0, 25)) {
    if (f.name && f.value) {
      embed.addFields({ name: f.name.slice(0, 256), value: f.value.slice(0, 1024), inline: Boolean(f.inline) });
    }
  }

  const buttons = safeJsonParse<EmbedButtonDef[]>(template.buttonsJson, []);
  const components: ActionRowBuilder<ButtonBuilder>[] = [];
  if (buttons.length > 0) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    for (const b of buttons.slice(0, 5)) {
      if (b.label && isValidHttpUrl(b.url)) {
        const btn = new ButtonBuilder().setLabel(b.label.slice(0, 80)).setStyle(ButtonStyle.Link).setURL(b.url);
        if (b.emoji) btn.setEmoji(b.emoji);
        row.addComponents(btn);
      }
    }
    if (row.components.length > 0) components.push(row);
  }

  return { embeds: [embed], components };
}
