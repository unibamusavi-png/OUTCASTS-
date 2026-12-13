import { getFromDb, setInDb, deleteFromDb } from '../utils/database.js';

const key = (guildId, userId) => `guild:${guildId}:afk:${userId}`;

export async function setAfk(guildId, userId, reason) {
    const data = { reason, since: Date.now() };
    await setInDb(key(guildId, userId), data);
    return data;
}

export async function getAfk(guildId, userId) {
    return getFromDb(key(guildId, userId), null);
}

export async function clearAfk(guildId, userId) {
    await deleteFromDb(key(guildId, userId));
}
