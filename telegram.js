require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const forcejoin = require('./lib/forcejoin');
const router = require('./lib/router');
const { installRichMessages } = require('./lib/rich');
if (!process.env.BOT_TOKEN) throw new Error('BOT_TOKEN is missing from .env');
const bot = new TelegramBot(process.env.BOT_TOKEN, {
  polling: { interval: 300, autoStart: true, params: { allowed_updates: ['message', 'callback_query', 'chat_member'] } }
});
installRichMessages(bot);
const USERS_FILE = path.join(__dirname, 'users.json');
let users = new Set();
try {
  const data = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  if (Array.isArray(data)) users = new Set(data.map(String));
} catch { users = new Set(); }
let saveQueued = false;
function saveUsers() {
  if (saveQueued) return;
  saveQueued = true;
  setImmediate(() => {
    saveQueued = false;
    const temp = `${USERS_FILE}.tmp`;
    try {
      fs.writeFileSync(temp, JSON.stringify([...users], null, 2), { mode: 0o600 });
      fs.renameSync(temp, USERS_FILE);
    } catch (error) { console.error('[TELEGRAM USER STORE]', error.message); }
  });
}
bot.on('message', msg => {
  if (!msg.chat?.id) return;
  const id = String(msg.chat.id);
  if (!users.has(id)) { users.add(id); saveUsers(); }
});
bot.on('callback_query', async query => {
  try {
    if (await forcejoin.onCallback(bot, query)) return;
    await router.route(bot, query);
  } catch (error) {
    console.error('[TELEGRAM CALLBACK ERROR]', error);
    await bot.answerCallbackQuery(query.id, { text: 'Something went wrong. Try again.', show_alert: true }).catch(() => {});
  }
});
bot.on('chat_member', update => {
  try { forcejoin.onChatMember(update); }
  catch (error) { console.error('[CHAT MEMBER ERROR]', error); }
});
bot.on('polling_error', error => console.error('[TELEGRAM POLLING ERROR]', error.message));
bot.setMyCommands([
  { command: 'start', description: 'Open menu' }, { command: 'help', description: 'Show help' },
  { command: 'ping', description: 'Check response time' }, { command: 'status', description: 'Bot status' },
  { command: 'uptime', description: 'Bot uptime' }, { command: 'pair', description: 'Pair a device' },
  { command: 'delpair', description: 'Remove a paired device' }, { command: 'report', description: 'Report an issue' }
]).catch(error => console.error('[BOT COMMAND SETUP ERROR]', error.message));
module.exports = bot;
