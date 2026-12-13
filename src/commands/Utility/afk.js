import { SlashCommandBuilder } from 'discord.js';
import { successEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { setAfk } from '../../services/afkService.js';

export default {
    data: new SlashCommandBuilder()
        .setName("afk")
        .setDescription("Set yourself as AFK. People who mention you are told why.")
        .addStringOption((o) => o.setName("reason").setMaxLength(200).setDescription("Why you are away")),
    category: "utility",

    async execute(interaction) {
        if (!(await InteractionHelper.safeDefer(interaction))) {
            logger.warn('AFK interaction defer failed', { guildId: interaction.guildId, commandName: 'afk' });
            return;
        }
        const reason = interaction.options.getString("reason") || "AFK";
        await setAfk(interaction.guildId, interaction.user.id, reason);
        await InteractionHelper.safeEditReply(interaction, {
            embeds: [successEmbed('You are now AFK', `**Reason:** ${reason}\nSend any message to come back.`)],
            allowedMentions: { parse: [] },
        });
    },
};
