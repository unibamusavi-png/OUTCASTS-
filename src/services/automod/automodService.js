import { PermissionFlagsBits } from 'discord.js';
import { getFromDb, setInDb } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';
import { WarningService } from '../moderation/warningService.js';

export const AUTOMOD_RULES = ['spam', 'invites', 'words', 'mentions'];
export const AUTOMOD_ACTIONS = ['delete', 'warn', 'timeout'];

const DEFAULTS = {
    rules: { spam: false, invites: false, words: false, mentions: false },
    action: 'warn',
    words: [],
    mentionLimit: 5,
    spamLimit: 5,
    spamWindowSec: 5,
    timeoutMinutes: 10,
};

const INVITE_RE = /(discord\.gg|discord(?:app)?\.com\/invite)\/[a-z0-9-]+/i;
const configKey = (guildId) => `guild:${guildId}:automod`;
const recent = new Map(); // guildId:userId -> timestamps

export async function getAutomodConfig(guildId) {
    const stored = await getFromDb(configKey(guildId), {});
    return { ...DEFAULTS, ...stored, rules: { ...DEFAULTS.rules, ...(stored?.rules || {}) } };
}

export async function saveAutomodConfig(guildId, config) {
    await setInDb(configKey(guildId), config);
    return config;
}

export function detectViolation(message, config) {
    const content = message.content || '';
    if (config.rules.invites && INVITE_RE.test(content)) {
        return 'Posted a server invite link';
    }
    if (config.rules.words && config.words.length) {
        const lower = content.toLowerCase();
        if (config.words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower))) {
            return 'Used a blocked word';
        }
    }
    if (config.rules.mentions) {
        const count = message.mentions.users.size + message.mentions.roles.size;
        if (count >= config.mentionLimit) return `Mass mentions (${count})`;
    }
    if (config.rules.spam) {
        const k = `${message.guild.id}:${message.author.id}`;
        const now = Date.now();
        const list = (recent.get(k) || []).filter((t) => now - t < config.spamWindowSec * 1000);
        list.push(now);
        recent.set(k, list);
        if (list.length >= config.spamLimit) {
            recent.delete(k);
            return 'Spamming messages';
        }
    }
    return null;
}

/** Returns true when the message was handled (violation). */
export async function handleAutomod(message) {
    const member = message.member;
    if (!member || member.permissions.has(PermissionFlagsBits.ManageMessages)) return false;

    const config = await getAutomodConfig(message.guild.id);
    if (!Object.values(config.rules).some(Boolean)) return false;

    const reason = detectViolation(message, config);
    if (!reason) return false;

    await message.delete().catch(() => {});

    let note = `${message.author}, your message was removed: ${reason}.`;
    try {
        if (config.action === 'warn' || config.action === 'timeout') {
            const { totalCount } = await WarningService.addWarning({
                guildId: message.guild.id,
                userId: message.author.id,
                moderatorId: message.client.user.id,
                reason: `[AutoMod] ${reason}`,
            });
            note += ` Warning #${totalCount} recorded.`;
        }
        if (config.action === 'timeout' && member.moderatable) {
            await member.timeout(config.timeoutMinutes * 60 * 1000, `[AutoMod] ${reason}`);
            note += ` Timed out for ${config.timeoutMinutes} minutes.`;
        }
    } catch (error) {
        logger.error('Automod action failed', { error: error.message, guildId: message.guild.id });
    }

    const sent = await message.channel.send({ content: note, allowedMentions: { users: [message.author.id] } }).catch(() => null);
    if (sent) setTimeout(() => sent.delete().catch(() => {}), 8000);
    return true;
}
