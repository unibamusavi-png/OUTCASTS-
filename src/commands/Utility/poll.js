import { SlashCommandBuilder } from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { TitanBotError, ErrorTypes } from '../../utils/errorHandler.js';

const NUMBERS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

const builder = new SlashCommandBuilder()
    .setName("poll")
    .setDescription("Create a reaction poll (leave options empty for yes/no)")
    .addStringOption((o) => o.setName("question").setRequired(true).setMaxLength(250).setDescription("The poll question"));
for (let i = 1; i <= 5; i++) {
    builder.addStringOption((o) => o.setName(`option${i}`).setMaxLength(100).setDescription(`Option ${i}`));
}

export default {
    data: builder,
    category: "utility",

    async execute(interaction) {
        if (!(await InteractionHelper.safeDefer(interaction))) {
            logger.warn('Poll interaction defer failed', { guildId: interaction.guildId, commandName: 'poll' });
            return;
        }

        const question = interaction.options.getString("question");
        const options = [1, 2, 3, 4, 5]
            .map((i) => interaction.options.getString(`option${i}`))
            .filter(Boolean);

        if (options.length === 1) {
            throw new TitanBotError('Poll needs 2+ options', ErrorTypes.USER_INPUT, 'Give at least two options, or none for a yes/no poll.');
        }

        const yesNo = options.length === 0;
        const reactions = yesNo ? ['✅', '❌'] : NUMBERS.slice(0, options.length);
        const description = yesNo ? '✅ Yes\n❌ No' : options.map((o, i) => `${NUMBERS[i]} ${o}`).join('\n');

        const embed = createEmbed({ title: `📊 ${question}`, description })
            .setFooter({ text: `Poll by ${interaction.user.tag}` });

        const message = await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
        const sent = message?.react ? message : await interaction.fetchReply().catch(() => null);
        if (!sent) return;
        for (const r of reactions) {
            await sent.react(r).catch((e) => logger.warn('Poll reaction failed', { error: e.message }));
        }
    },
};
