const admins = require('../lib/admins');
const state = require('../lib/state');
const back = { inline_keyboard: [[{ text: 'Back', callback_data: 'panel' }]] };
module.exports = {
  name: 'deladmin', adminOnly: true,
  async execute(bot, msg, args) {
    const id = String(args[1] || '').trim();
    if (!/^\d+$/.test(id)) return bot.sendMessage(msg.chat.id, '# Invalid user ID\n\nSend a numeric Telegram user ID.', { reply_markup: back });
    if (id === admins.owner()) return bot.sendMessage(msg.chat.id, '# Action blocked\n\nThe owner cannot be removed.', { reply_markup: back });
    admins.remove(id);
    return bot.sendMessage(msg.chat.id, `# Admin removed\n\n\`${id}\` no longer has admin access.`, { reply_markup: back });
  },
  callbacks: { 'act:deladmin': async (bot, q) => {
    if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
    state.set(q.from.id, 'deladmin'); await bot.answerCallbackQuery(q.id).catch(() => {});
    await bot.editMessageText('# Remove admin\n\nSend the numeric Telegram user ID to revoke. The owner cannot be removed.', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: back });
  } }
};
