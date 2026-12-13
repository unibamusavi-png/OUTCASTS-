import { SlashCommandBuilder } from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName("userinfo")
        .setDescription("Show information about a user")
        .addUserOption((o) => o.setName("target").setDescription("User to look up (default: you)")),
    category: "utility",

    async execute(interaction) {
        if (!(await InteractionHelper.safeDefer(interaction))) {
            logger.warn('Userinfo interaction defer failed', { guildId: interaction.guildId, commandName: 'userinfo' });
            return;
        }

        const user = interaction.options.getUser("target") || interaction.user;
        const member = interaction.options.getMember("target") || (user.id === interaction.user.id ? interaction.member : null);
        const ts = (d) => `<t:${Math.floor(d.getTime() / 1000)}:F> (<t:${Math.floor(d.getTime() / 1000)}:R>)`;

        const embed = createEmbed({
            title: `User Info: ${user.tag}`,
            description: `${user} ${user.bot ? '(bot)' : ''}`,
        })
            .setThumbnail(user.displayAvatarURL({ size: 256 }))
            .addFields(
                { name: 'ID', value: user.id, inline: true },
                { name: 'Account created', value: ts(user.createdAt), inline: false },
            );

        if (member) {
            const roles = member.roles.cache
                .filter((r) => r.id !== interaction.guildId)
                .sort((a, b) => b.position - a.position)
                .map((r) => r.toString());
            embed.addFields(
                { name: 'Joined server', value: member.joinedAt ? ts(member.joinedAt) : 'Unknown', inline: false },
                { name: 'Nickname', value: member.nickname || 'None', inline: true },
                {
                    name: `Roles (${roles.length})`,
                    value: roles.length ? roles.slice(0, 20).join(' ') + (roles.length > 20 ? ' ...' : '') : 'None',
                    inline: false,
                },
            );
        } else {
            embed.addFields({ name: 'Server member', value: 'Not in this server', inline: true });
        }

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    },
};
