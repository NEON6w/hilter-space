const CHANNELS = (process.env.FORCE_JOIN || '').split(',').map(x => x.trim()).filter(Boolean);
const TTL = 10 * 60 * 1000;
const MAX_CACHE = 10000;
const cache = new Map();
const MEMBER = new Set(['creator', 'administrator', 'member']);
function cacheSet(id, value) {
  if (cache.size >= MAX_CACHE && !cache.has(id)) cache.delete(cache.keys().next().value);
  cache.set(id, { ok: value, at: Date.now() });
}
async function isMember(bot, userId) {
  for (const channel of CHANNELS) {
    try {
      const member = await bot.getChatMember(channel, userId);
      if (!MEMBER.has(member.status) && !(member.status === 'restricted' && member.is_member)) return false;
    } catch (error) {
      console.error(`[FORCE JOIN] Could not check ${channel}:`, error.message);
      return false;
    }
  }
  return true;
}
function keyboard() {
  const rows = CHANNELS.map((channel, i) => [{
    text: `Join channel ${i + 1}`,
    url: channel.startsWith('@') ? `https://t.me/${channel.slice(1)}` : `https://t.me/${channel.replace(/^-100/, '')}`
  }]);
  rows.push([{ text: 'Verify membership', callback_data: 'fj:verify' }]);
  return { inline_keyboard: rows };
}
async function prompt(bot, chatId) {
  return bot.sendMessage(chatId,
    '# Membership required\n\nJoin the channel(s) below, then tap Verify membership.',
    { reply_markup: keyboard() });
}
async function guard(bot, msg) {
  if (!CHANNELS.length) return true;
  const uid = msg.from?.id;
  if (!uid) return false;
  const cached = cache.get(uid);
  if (cached && Date.now() - cached.at < TTL) {
    if (cached.ok) return true;
    await prompt(bot, msg.chat.id);
    return false;
  }
  const ok = await isMember(bot, uid);
  cacheSet(uid, ok);
  if (ok) return true;
  await prompt(bot, msg.chat.id);
  return false;
}
async function onCallback(bot, query) {
  if (query.data !== 'fj:verify') return false;
  const ok = await isMember(bot, query.from.id);
  cacheSet(query.from.id, ok);
  if (!ok) {
    await bot.answerCallbackQuery(query.id, { text: 'Membership not found yet.', show_alert: true });
    return true;
  }
  await bot.answerCallbackQuery(query.id, { text: 'Membership verified.' });
  if (query.message) await bot.deleteMessage(query.message.chat.id, query.message.message_id).catch(() => {});
  const start = require('../bot/start');
  await start.execute(bot, { chat: query.message.chat, from: query.from });
  return true;
}
function onChatMember(update) {
  const uid = update.new_chat_member?.user?.id;
  if (!uid) return;
  cache.delete(uid);
}
module.exports = { guard, onCallback, onChatMember, isMember };
