const admins = require('../lib/admins');
const MENU_IMAGE_URL = 'https://files.catbox.moe/3kdfo8.jpg';
const DEV_URL = process.env.DEV_URL || 'https://t.me/neon_owns_the_world';
const menuText = `# HILTER DOMAIN

## Multifunctional WhatsApp bot

Welcome to HILTER Domain.

HILTER manages multiple WhatsApp sessions from one Telegram bot. Pair a device once and keep it linked until you remove it.

## Get started

Use Pair device to link a number. Use Status or Uptime to inspect the runtime. Open Guide if you need help.

**Created by Hillcrest Techies**`;
const panelText = `# Admin panel

## Operator management

Add or remove operators. Operators can pair devices, remove sessions and view status. The owner is always an admin.`;
const guideText = `# HILTER pairing guide

1. Tap Pair device.
2. Send the number with its country code.
3. Wait for HILTER to generate your code.
4. Open WhatsApp Settings, then Linked devices.
5. Select Link with phone number and enter the code.

**Note:** Pairing codes expire. Generate a new one if necessary.`;
function button(text, callback, style = 'primary') { return `<tg-button type="callback_data" style="${style}" data="${callback}">${text}</tg-button>`; }
function row(...items) { return `<tg-button-row>\n${items.join('\n')}\n</tg-button-row>`; }
function markup(isAdmin) {
  const rows = [row(button('Uptime', 'act:uptime'), button('Ping', 'act:ping')), row(button('Status', 'act:status'), button('Report', 'act:report')), row(button('Pair device', 'act:pair')), row(button('Delpair', 'act:delpair', 'danger')), row(button('Guide', 'guide'))];
  if (isAdmin) rows.push(row(button('Admin panel', 'panel')));
  rows.push(`<tg-button-row><tg-button type="url" style="primary" url="${DEV_URL}">Contact dev</tg-button></tg-button-row>`);
  return rows.join('\n');
}
function buildMenu(isAdmin) {
  const image = /^https:\/\/\S+$/i.test(MENU_IMAGE_URL) ? `![](${MENU_IMAGE_URL})\n\n` : '';
  return `${image}${menuText}\n\n${markup(isAdmin)}`;
}
async function edit(bot, q, text) { return bot.editMessageText(text, { chat_id: q.message.chat.id, message_id: q.message.message_id, link_preview_options: { is_disabled: true } }); }
module.exports = {
  name: 'start',
  async execute(bot, msg) { return bot.sendMessage(msg.chat.id, buildMenu(admins.isAdmin(msg.from.id)), { link_preview_options: { is_disabled: true } }); },
  callbacks: {
    menu: async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await edit(bot, q, buildMenu(admins.isAdmin(q.from.id))); },
    panel: async (bot, q) => {
      if (!admins.isAdmin(q.from.id)) return bot.answerCallbackQuery(q.id, { text: 'Admins only.', show_alert: true });
      await bot.answerCallbackQuery(q.id).catch(() => {});
      await edit(bot, q, `${panelText}\n\n${row(button('Add admin', 'act:addadmin'), button('Remove admin', 'act:deladmin', 'danger'))}\n${row(button('Status', 'act:status'), button('Back', 'menu'))}`);
    },
    guide: async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await edit(bot, q, `${guideText}\n\n${row(button('Pair device', 'act:pair'))}\n${row(button('Back', 'menu'))}`); }
  }
};
