const { getAllActiveSockets } = require('../core');
const admins = require('../lib/admins');
const back = { inline_keyboard: [[{ text: 'Back', callback_data: 'menu' }]] };
function body() {
  let sessions = 0;
  try { const all = getAllActiveSockets(); sessions = all instanceof Map ? all.size : Array.isArray(all) ? all.length : 0; } catch {}
  return `# HILTER status

**State:** Online
**Active WhatsApp sessions:** \`${sessions}\`
**Memory:** \`${(process.memoryUsage().rss / 1048576).toFixed(1)} MB\`
**Uptime:** \`${Math.floor(process.uptime())} seconds\`
**Node.js:** \`${process.version}\`
**Access:** \`${admins.owner() ? 'Owner configured' : 'Owner not configured'}\``;
}
module.exports = { name: 'status', adminOnly: true, async execute(bot, msg) { return bot.sendMessage(msg.chat.id, body(), { reply_markup: back }); }, callbacks: { 'act:status': async (bot, q) => { if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true }); await bot.answerCallbackQuery(q.id).catch(() => {}); await bot.editMessageText(body(), { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: back }); } } };
