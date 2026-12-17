const fs = require('fs');
const path = require('path');
const state = require('../lib/state');
const admins = require('../lib/admins');
const { getActiveSocket, isPairing, removeSession } = require('../core');
const cancel = { inline_keyboard: [[{ text: 'Cancel', callback_data: 'menu' }]] };
module.exports = {
  name: 'delpair', adminOnly: true,
  async execute(bot, msg, args) {
    const phone = (args[1] || '').trim();
    if (!/^\d{9,15}$/.test(phone)) return bot.sendMessage(msg.chat.id, '# Invalid number\n\nExample: `2348012345678`.');
    const jid = `${phone}@s.whatsapp.net`;
    const dir = path.join(__dirname, '../lib2/pairing', jid);
    if (!fs.existsSync(dir) && !getActiveSocket(jid) && !isPairing(jid)) return bot.sendMessage(msg.chat.id, `# Session not found\n\nNo session exists for \`${phone}\`.`);
    try { await removeSession(jid); return bot.sendMessage(msg.chat.id, `# Session removed\n\nThe session for \`${phone}\` was removed.`); }
    catch (error) { console.error('[TELEGRAM DELPAIR ERROR]', error); return bot.sendMessage(msg.chat.id, '# Removal failed\n\nThe session could not be removed.'); }
  },
  callbacks: { 'act:delpair': async (bot, q) => {
    if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
    state.set(q.from.id, 'delpair'); await bot.answerCallbackQuery(q.id).catch(() => {});
    await bot.editMessageText('# Remove a paired device\n\nSend the phone number you want to unlink, including country code. The session will be removed and should not reconnect.', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: cancel });
  } }
};
