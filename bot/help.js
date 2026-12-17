const { register } = require('../lib/router');
const HELP = `# HILTER help

/pair <number> — Pair a device
/delpair <number> — Remove a paired device
/ping — Check response time
/status — View bot status
/uptime — View runtime
/report <message> — Report an issue
/help — Show this guide`;
const GUIDE = `# Pairing guide

Send the phone number with its country code, without a plus sign or leading zero. HILTER will return a pairing code. In WhatsApp, open Settings → Linked devices → Link with phone number, then enter the code.`;
module.exports = {
  name: 'help',
  async execute(bot, msg) {
    return bot.sendMessage(msg.chat.id, `${HELP}

<tg-button-row><tg-button type="callback_data" style="primary" data="help:guide">Tutorial</tg-button></tg-button-row>`, { link_preview_options: { is_disabled: true } });
  },
  callbacks: {
    'help:guide': async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await bot.editMessageText(`${GUIDE}

<tg-button-row><tg-button type="callback_data" style="primary" data="help:back">Back</tg-button></tg-button-row>`, { chat_id: q.message.chat.id, message_id: q.message.message_id }); },
    'help:back': async (bot, q) => { await bot.answerCallbackQuery(q.id).catch(() => {}); await bot.editMessageText(`${HELP}

<tg-button-row><tg-button type="callback_data" style="primary" data="help:guide">Tutorial</tg-button></tg-button-row>`, { chat_id: q.message.chat.id, message_id: q.message.message_id }); }
  }
};
