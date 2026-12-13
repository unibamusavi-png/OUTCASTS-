import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { createEmbed, successEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { TitanBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { getAutomodConfig, saveAutomodConfig, AUTOMOD_RULES, AUTOMOD_ACTIONS } from '../../services/automod/automodService.js';

const choices = (list) => list.map((v) => ({ name: v, value: v }));

export default {
    data: new SlashCommandBuilder()
        .setName("automod")
        .setDescription("Configure automatic message moderation")
        .addSubcommand((s) => s.setName("status").setDescription("Show the current automod settings"))
        .addSubcommand((s) =>
            s.setName("toggle").setDescription("Turn a rule on or off")
                .addStringOption((o) => o.setName("rule").setRequired(true).setDescription("Rule: spam, invites, words, mentions").addChoices(...choices(AUTOMOD_RULES)))
                .addBooleanOption((o) => o.setName("enabled").setRequired(true).setDescription("On or off")),
        )
        .addSubcommand((s) =>
            s.setName("action").setDescription("What happens to offenders")
                .addStringOption((o) => o.setName("action").setRequired(true).setDescription("delete, warn or timeout").addChoices(...choices(AUTOMOD_ACTIONS))),
        )
        .addSubcommand((s) =>
            s.setName("addword").setDescription("Add a blocked word")
                .addStringOption((o) => o.setName("word").setRequired(true).setMaxLength(50).setDescription("Word to block")),
        )
        .addSubcommand((s) =>
            s.setName("removeword").setDescription("Remove a blocked word")
                .addStringOption((o) => o.setName("word").setRequired(true).setMaxLength(50).setDescription("Word to unblock")),
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    category: "moderation",

    async execute(interaction) {
        if (!(await InteractionHelper.safeDefer(interaction))) {
            logger.warn('Automod interaction defer failed', { guildId: interaction.guildId, commandName: 'automod' });
            return;
        }

        const guildId = interaction.guildId;
        const sub = interaction.options.getSubcommand();
        const config = await getAutomodConfig(guildId);
        let embed;

        if (sub === 'status') {
            embed = createEmbed({
                title: 'AutoMod Settings',
                description: AUTOMOD_RULES.map((r) => `${config.rules[r] ? '✅' : '❌'} **${r}**`).join('\n'),
            }).addFields(
                { name: 'Action', value: config.action, inline: true },
                { name: 'Blocked words', value: config.words.length ? config.words.map((w) => `\`${w}\``).join(', ').slice(0, 1000) : 'None', inline: false },
            );
        } else if (sub === 'toggle') {
            const rule = interaction.options.getString('rule');
            const enabled = interaction.options.getBoolean('enabled');
            config.rules[rule] = enabled;
            await saveAutomodConfig(guildId, config);
            embed = successEmbed('AutoMod updated', `**${rule}** is now ${enabled ? 'on' : 'off'}.`);
        } else if (sub === 'action') {
            config.action = interaction.options.getString('action');
            await saveAutomodConfig(guildId, config);
            embed = successEmbed('AutoMod updated', `Offenders will get: **${config.action}**.`);
        } else {
            const word = interaction.options.getString('word').trim().toLowerCase();
            if (!word) {
                throw new TitanBotError('Empty word', ErrorTypes.USER_INPUT, 'Provide a word.');
            }
            if (sub === 'addword') {
                if (!config.words.includes(word)) config.words.push(word);
            } else {
                config.words = config.words.filter((w) => w !== word);
            }
            await saveAutomodConfig(guildId, config);
            embed = successEmbed('AutoMod updated', `${sub === 'addword' ? 'Blocked' : 'Unblocked'} \`${word}\`. Turn the **words** rule on to enforce it.`);
        }

        await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
    },
};
