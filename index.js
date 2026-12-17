require('dotenv').config();
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const chalk = require('chalk');
const waEvents = new EventEmitter();
const DEV_URL = process.env.DEV_URL || 'https://t.me/neon_owns_the_world';
let bot;
try {
  bot = require('./telegram');
  const admins = require('./lib/admins');
  const forcejoin = require('./lib/forcejoin');
  const router = require('./lib/router');
  const state = require('./lib/state');
  const commands = new Map();
  const commandsPath = path.join(__dirname, 'bot');
  for (const file of fs.readdirSync(commandsPath).filter(name => name.endsWith('.js'))) {
    try {
      const command = require(path.join(commandsPath, file));
      if (!command?.name || typeof command.execute !== 'function') {
        console.warn(chalk.yellow(`[TELEGRAM] Skipping invalid handler: ${file}`));
        continue;
      }
      commands.set(command.name.toLowerCase(), command);
      if (command.callbacks) router.register(command.callbacks);
    } catch (error) { console.error(chalk.red(`[TELEGRAM COMMAND ERROR] ${file}`), error); }
  }
  console.log(chalk.green(`[TELEGRAM] Loaded ${commands.size} command handlers`));
  function sendTelegram(chatId, text, options = {}) {
    return bot.sendMessage(chatId, text, { ...options });
  }
  bot.on('message', async msg => {
    if (!msg.text || !msg.from) return;
    const pendingAction = state.get(msg.from.id);
    if (pendingAction && !msg.text.startsWith('/')) {
      state.clear(msg.from.id);
      const handler = commands.get(pendingAction);
      if (!handler) return;
      if (handler.adminOnly && !admins.isAdmin(msg.from.id)) {
        return sendTelegram(msg.chat.id, '# Access denied\n\nThis action is for admins only.');
      }
      try { await handler.execute(bot, msg, ['', msg.text.trim()], sendTelegram); }
      catch (error) {
        console.error('[TELEGRAM PENDING ERROR]', error);
        await sendTelegram(msg.chat.id, '# Error\n\nThe requested action failed.');
      }
      return;
    }
    if (!msg.text.startsWith('/')) return;
    const args = msg.text.trim().split(/\s+/);
    const name = args[0].slice(1).split('@')[0].toLowerCase();
    const command = commands.get(name);
    if (!command) return sendTelegram(msg.chat.id, '# Unknown command\n\nUse /help to see available commands.');
    if (!(await forcejoin.guard(bot, msg))) return;
    if (command.adminOnly && !admins.isAdmin(msg.from.id)) {
      return sendTelegram(msg.chat.id, '# Access denied\n\nThis command is for admins only.');
    }
    try { await command.execute(bot, msg, args, sendTelegram); }
    catch (error) {
      console.error(`[TELEGRAM ${name.toUpperCase()} ERROR]`, error);
      await sendTelegram(msg.chat.id, '# Error\n\nThe command could not be completed.');
    }
  });
  console.log(chalk.blue('[TELEGRAM] Command handler ready.'));
} catch (error) {
  console.error(chalk.red('[TELEGRAM STARTUP ERROR]'), error);
}
process.on('unhandledRejection', error => console.error('[UNHANDLED REJECTION]', error));
process.on('uncaughtException', error => console.error('[UNCAUGHT EXCEPTION]', error));

let autoLoadPairs;
let startpairing;
let getAllActiveSockets;

try {
  const core = require('./core');

  autoLoadPairs = core.autoLoadPairs;
  startpairing = core.startpairing;
  getAllActiveSockets = core.getAllActiveSockets;

  waEvents.on('whatsapp-connected', async ({ sock, jid }) => {
    console.log(
      chalk.green(`WhatsApp session connected: ${jid}`)
    );

    setTimeout(async () => {
      try {
        const { sendConnectedMessage } = require('./core');

        await sendConnectedMessage(sock);
      } catch (err) {
        console.error(
          chalk.red('[WHATSAPP CONNECTED MESSAGE ERROR]'),
          err.message
        );
      }
    }, 3000);
  });

  console.log(
    chalk.magenta('📱 WhatsApp bot initializing (multi-session)...')
  );

  if (typeof autoLoadPairs === 'function') {
    autoLoadPairs(waEvents);
  } else {
    console.warn(
      chalk.yellow('[WHATSAPP] autoLoadPairs is unavailable.')
    );
  }

} catch (err) {
  console.error(
    chalk.red('[WHATSAPP STARTUP ERROR]'),
    err
  );
}

module.exports = {
  startpairing,
  getAllActiveSockets
};
