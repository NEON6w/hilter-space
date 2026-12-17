const back = { inline_keyboard: [[{ text: 'Back', callback_data: 'menu' }]] };
function result(ms) { return `# Pong

**API response:** \`${ms} ms\``; }
module.exports = {
  name: 'ping',
  async execute(bot, msg) {
    const started = Date.now();
    const sent = await bot.sendMessage(msg.chat.id, '# Measuring response time…');
    await bot.editMessageText(result(Date.now() - started), { chat_id: msg.chat.id, message_id: sent.message_id, reply_markup: back });
  },
  callbacks: {
    'act:ping': async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await bot.editMessageText(result(Date.now() - q.message.date * 1000), { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: back }); }
  }
};
