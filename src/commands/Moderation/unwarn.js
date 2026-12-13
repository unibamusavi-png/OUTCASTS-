import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { successEmbed } from '../../utils/embeds.js';
import { logModerationAction } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { WarningService } from '../../services/moderation/warningService.js';
import { TitanBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName("unwarn")
        .setDescription("Remove a warning from a user")
        .addUserOption((o) =>
            o.setName("target").setRequired(true).setDescription("User to remove a warning from"),
        )
        .addIntegerOption((o) =>
            o
                .setName("number")
                .setMinValue(1)
                .setDescription("Warning number from /warnings (default: the latest warning)"),
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
    category: "moderation",

    async execute(interaction, config, client) {
        if (!(await InteractionHelper.safeDefer(interaction))) {
            logger.warn('Unwarn interaction defer failed', { guildId: interaction.guildId, commandName: 'unwarn' });
            return;
        }

        const target = interaction.options.getUser("target");
        const number = interaction.options.getInteger("number");
        const warnings = await WarningService.getWarnings(interaction.guildId, target.id);

        if (warnings.length === 0) {
            throw new TitanBotError(
                'No warnings to remove',
                ErrorTypes.USER_INPUT,
                `${target.tag} has no warnings.`,
            );
        }

        const index = number ? number - 1 : warnings.length - 1;
        const warning = warnings[index];
        if (!warning) {
            throw new TitanBotError(
                'Warning number out of range',
                ErrorTypes.USER_INPUT,
                `${target.tag} only has ${warnings.length} warning(s). Use /warnings to see them.`,
            );
        }

        await WarningService.removeWarning(interaction.guildId, target.id, warning.id);

        await logModerationAction({
            client,
            guild: interaction.guild,
            event: {
                action: "Warning Removed",
                target: `${target.tag} (${target.id})`,
                executor: `${interaction.user.tag} (${interaction.user.id})`,
                reason: warning.reason,
                metadata: {
                    userId: target.id,
                    moderatorId: interaction.user.id,
                    warningId: warning.id,
                    remainingWarns: warnings.length - 1,
                },
            },
        });

        await InteractionHelper.safeEditReply(interaction, {
            embeds: [
                successEmbed(
                    `Warning removed from ${target.tag}`,
                    `**Removed:** ${warning.reason}\n**Remaining warnings:** ${warnings.length - 1}`,
                ),
            ],
        });
    },
};
