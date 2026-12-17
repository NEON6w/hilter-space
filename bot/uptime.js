function format(ms) {
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400), hours = Math.floor(total % 86400 / 3600), mins = Math.floor(total % 3600 / 60), secs = total % 60;
  return [days && `${days}d`, hours && `${hours}h`, mins && `${mins}m`, `${secs}s`].filter(Boolean).join(' ');
}
const back = { inline_keyboard: [[{ text: 'Back', callback_data: 'menu' }]] };
const body = () => `# Uptime

**Alive for:** \`${format(process.uptime() * 1000)}\``;
module.exports = { name: 'uptime', async execute(bot, msg) { return bot.sendMessage(msg.chat.id, body(), { reply_markup: back }); }, callbacks: { 'act:uptime': async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await bot.editMessageText(body(), { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: back }); } } };
