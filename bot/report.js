const state = require('../lib/state');
const admins = require('../lib/admins');
const cancel = { inline_keyboard: [[{ text: 'Cancel', callback_data: 'menu' }]] };
module.exports = {
  name: 'report',
  async execute(bot, msg, args) {
    const report = args.slice(1).join(' ').trim();
    if (!report) return bot.sendMessage(msg.chat.id, '# Missing report\n\nSend the issue after `/report`.');
    const owner = admins.owner();
    if (!owner) return bot.sendMessage(msg.chat.id, '# Report unavailable\n\nThe bot owner is not configured.');
    const user = msg.from;
    const safe = report.slice(0, 3000);
    const text = `# New report\n\n**From:** ${(user.first_name || '')} ${(user.last_name || '')}\n**Username:** @${user.username || 'not set'}\n**User ID:** \`${user.id}\`\n\n**Message:**\n${safe}`;
    try { await bot.sendMessage(owner, text); }
    catch (error) { console.error('[TELEGRAM REPORT ERROR]', error); return bot.sendMessage(msg.chat.id, '# Report failed\n\nThe owner could not be reached.'); }
    return bot.sendMessage(msg.chat.id, '# Report sent\n\nYour report was forwarded to the owner.', { reply_markup: { inline_keyboard: [[{ text: 'Back', callback_data: 'menu' }]] } });
  },
  callbacks: { 'act:report': async (bot, q) => {
    state.set(q.from.id, 'report'); await bot.answerCallbackQuery(q.id).catch(() => {});
    await bot.editMessageText('# Report an issue\n\nSend one message describing what went wrong. Include the affected session number only if necessary.', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: cancel });
  } }
};
