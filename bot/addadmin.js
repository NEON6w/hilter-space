const admins = require('../lib/admins');
const state = require('../lib/state');
const back = { inline_keyboard: [[{ text: 'Back', callback_data: 'panel' }]] };
module.exports = {
  name: 'addadmin', adminOnly: true,
  async execute(bot, msg, args) {
    const id = String(args[1] || '').trim();
    if (!/^\d+$/.test(id)) return bot.sendMessage(msg.chat.id, '# Invalid user ID\n\nSend a numeric Telegram user ID.', { reply_markup: back });
    if (!admins.add(id)) return bot.sendMessage(msg.chat.id, `# Already an admin\n\n\`${id}\` already has admin access.`, { reply_markup: back });
    return bot.sendMessage(msg.chat.id, `# Admin added\n\n\`${id}\` now has admin access.`, { reply_markup: back });
  },
  callbacks: { 'act:addadmin': async (bot, q) => {
    if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
    state.set(q.from.id, 'addadmin'); await bot.answerCallbackQuery(q.id).catch(() => {});
    await bot.editMessageText('# Add admin\n\nSend the numeric Telegram user ID. You can obtain it from a trusted Telegram ID utility.', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: back });
  } }
};
