const state = require('../lib/state');
const { startpairing, isPairing, resetPairing } = require('../core');
const admins = require('../lib/admins');
const cancel = { inline_keyboard: [[{ text: 'Cancel', callback_data: 'menu' }]] };
async function runPair(bot, msg, phone) {
  const chatId = msg.chat.id;
  if (!/^\d{9,15}$/.test(phone)) return bot.sendMessage(chatId, `# Invalid number\n\nSend digits only, including the country code. Example: \`2348012345678\`.`);
  const jid = `${phone}@s.whatsapp.net`;
  if (isPairing(jid)) await resetPairing(jid);
  let delivered = false;
  const onCode = async raw => {
    if (delivered) return;
    delivered = true;
    if (!raw) return bot.sendMessage(chatId, '# Pairing failed\n\nNo code was returned. Try `/pair` again.');
    const shown = String(raw).replace(/\s+/g, '').match(/.{1,4}/g)?.join('-') || String(raw);
    return bot.sendMessage(chatId, `# Pairing code\n\n\`${shown}\`\n\nOpen WhatsApp → Settings → Linked devices → Link with phone number, then enter this code.`, {
      reply_markup: { inline_keyboard: [[{ text: 'Copy code', copy_text: { text: shown } }], [{ text: 'Generate new code', callback_data: `repair:${phone}` }], [{ text: 'Menu', callback_data: 'menu' }]] }
    });
  };
  try { await startpairing(jid, null, onCode, true); }
  catch (error) {
    console.error('[TELEGRAM PAIR ERROR]', error);
    if (!delivered) await bot.sendMessage(chatId, '# Pairing failed\n\nThe request could not be completed. Try again later.');
  }
}
module.exports = {
  name: 'pair', adminOnly: true,
  async execute(bot, msg, args) { return runPair(bot, msg, (args[1] || '').trim()); },
  callbacks: {
    'act:pair': async (bot, q) => {
      if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
      state.set(q.from.id, 'pair'); await bot.answerCallbackQuery(q.id).catch(() => {});
      await bot.editMessageText('# Pair a device\n\nSend the phone number in your next message, including country code. Use digits only, with no plus sign or leading zero. Example: `2348012345678`.', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: cancel });
    },
    repair: async (bot, q) => {
      if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
      const phone = q.callbackArgs?.[0] || '';
      await bot.answerCallbackQuery(q.id).catch(() => {});
      await runPair(bot, q.message, phone);
    }
  }
};
