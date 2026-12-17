const messageCache = new Map();
const MAX_CACHE = 2000;
function cacheSet(key, value) {
  if (messageCache.size >= MAX_CACHE && !messageCache.has(key)) messageCache.delete(messageCache.keys().next().value);
  messageCache.set(key, value);
}

function cleanButtonText(value) {
  return String(value || '')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0E\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripOuterFence(value) {
  return String(value ?? '').replace(
    /^\s*```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```\s*$/,
    '$1'
  );
}

function buttonStyle(button, label) {
  const action = `${button.callback_data || ''} ${label}`.toLowerCase();

  return /del|delete|remove|cancel|unlink|logout/.test(action)
    ? 'danger'
    : 'primary';
}

function keyboardToHTML(markup) {
  const rows = markup?.inline_keyboard;

  if (!Array.isArray(rows)) return '';

  return rows.map(row => {
    const buttons = row.map(button => {
      const label = escapeHTML(cleanButtonText(button.text));
      const style = buttonStyle(button, label);

      if (button.callback_data !== undefined) {
        return `<tg-button type="callback_data" style="${style}" data="${escapeHTML(button.callback_data)}">${label}</tg-button>`;
      }

      if (button.url) {
        return `<tg-button type="url" style="${style}" url="${escapeHTML(button.url)}">${label}</tg-button>`;
      }

      if (button.copy_text?.text !== undefined) {
        return `<tg-button type="copy_text" text="${escapeHTML(button.copy_text.text)}">${label}</tg-button>`;
      }

      if (button.web_app?.url) {
        return `<tg-button type="web_app" style="${style}" url="${escapeHTML(button.web_app.url)}">${label}</tg-button>`;
      }

      if (button.switch_inline_query !== undefined) {
        return `<tg-button type="switch_inline_query" style="${style}" query="${escapeHTML(button.switch_inline_query)}">${label}</tg-button>`;
      }

      if (button.switch_inline_query_current_chat !== undefined) {
        return `<tg-button type="switch_inline_query_current_chat" style="${style}" query="${escapeHTML(button.switch_inline_query_current_chat)}">${label}</tg-button>`;
      }

      return '';
    }).filter(Boolean).join('\n');

    return buttons
      ? `<tg-button-row>\n${buttons}\n</tg-button-row>`
      : '';
  }).filter(Boolean).join('\n');
}

function prepareContent(text, options = {}) {
  const cleanText = stripOuterFence(text);
  const keyboard = keyboardToHTML(options.reply_markup);

  const content = keyboard
    ? `${cleanText}\n\n${keyboard}`
    : cleanText;

  if (options.parse_mode === 'HTML') {
    return { html: content };
  }

  return { markdown: content };
}

function cacheKey(chatId, messageId) {
  return `${chatId}:${messageId}`;
}

function remember(chatId, message, text, options = {}) {
  if (!chatId || !message?.message_id) return;

  cacheSet(cacheKey(chatId, message.message_id), {
    text: stripOuterFence(text),
    mode: options.parse_mode === 'HTML' ? 'HTML' : 'Markdown'
  });
}

function allowedSendOptions(options = {}) {
  const allowed = [
    'message_thread_id',
    'direct_messages_topic_id',
    'disable_notification',
    'protect_content',
    'business_connection_id',
    'link_preview_options',
    'reply_parameters',
    'message_effect_id',
    'allow_paid_broadcast'
  ];

  const result = {};

  for (const key of allowed) {
    if (options[key] !== undefined) {
      result[key] = options[key];
    }
  }

  return result;
}

function installRichMessages(bot) {
  const originalEditReplyMarkup = bot.editMessageReplyMarkup.bind(bot);

  bot.sendMessage = async (chatId, text, options = {}) => {
    const richMessage = prepareContent(text, options);

    const result = await bot._request('sendRichMessage', {
      form: {
        chat_id: chatId,
        rich_message: JSON.stringify(richMessage),
        ...allowedSendOptions(options)
      }
    });

    remember(chatId, result, text, options);

    return result;
  };

  bot.editMessageText = async (text, options = {}) => {
    const richMessage = prepareContent(text, options);

    const form = {
      rich_message: JSON.stringify(richMessage)
    };

    const allowed = [
      'chat_id',
      'message_id',
      'inline_message_id',
      'business_connection_id',
      'link_preview_options'
    ];

    for (const key of allowed) {
      if (options[key] !== undefined) {
        form[key] = options[key];
      }
    }

    const result = await bot._request('editMessageText', { form });

    if (options.chat_id && options.message_id) {
      remember(
        options.chat_id,
        { message_id: options.message_id },
        text,
        options
      );
    }

    return result;
  };

  bot.editMessageReplyMarkup = async (markup, options = {}) => {
    const key = cacheKey(options.chat_id, options.message_id);
    const cached = messageCache.get(key);

    if (!cached) {
      return originalEditReplyMarkup(markup, options);
    }

    return bot.editMessageText(cached.text, {
      chat_id: options.chat_id,
      message_id: options.message_id,
      parse_mode: cached.mode,
      reply_markup: markup
    });
  };

  bot.rich = {
    send: (chatId, text, options = {}) =>
      bot.sendMessage(chatId, text, options),

    edit: (chatId, messageId, text, options = {}) =>
      bot.editMessageText(text, {
        chat_id: chatId,
        message_id: messageId,
        ...options
      })
  };

  return bot;
}

module.exports = {
  installRichMessages,
  prepareContent,
  keyboardToHTML,
  cleanButtonText,
  stripOuterFence
};
