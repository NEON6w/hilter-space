const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const fence = text => String(text ?? '');

async function sendDraft(bot, params) {
  return bot._request('sendRichMessageDraft', {
    form: {
      chat_id: params.chat_id,
      draft_id: params.draft_id,
      rich_message: JSON.stringify({
        markdown: params.text
      }),
      ...(params.message_thread_id
        ? { message_thread_id: params.message_thread_id }
        : {})
    }
  });
}

class Streamer {
  constructor(bot, chatId, options = {}) {
    this.bot = bot;
    this.chatId = chatId;
    this.thread = options.messageThreadId;
    this.interval = options.interval ?? 650;

    this.draftId = Math.floor(
      Math.random() * 2147483647
    ) + 1;

    this.buf = '';
    this.shown = '';
    this.last = 0;
    this.done = false;
    this.live = true;
  }

  async thinking() {
    await this.bot
      .sendChatAction(this.chatId, 'typing')
      .catch(() => {});
  }

  async push(chunk) {
    if (this.done) return;

    this.buf = (this.buf + chunk).slice(0, 4000);

    const now = Date.now();

    if (now - this.last < this.interval) return;

    this.last = now;

    await this.flush();
  }

  async flush() {
    if (
      !this.live ||
      this.done ||
      this.buf === this.shown
    ) {
      return;
    }

    this.shown = this.buf;

    try {
      await sendDraft(this.bot, {
        chat_id: this.chatId,
        draft_id: this.draftId,
        text: this.shown,
        ...(this.thread
          ? { message_thread_id: this.thread }
          : {})
      });
    } catch (err) {
      this.live = false;
      console.error('[RICH DRAFT ERROR]', err.message);
    }
  }

  async finalize(text, parseMode = 'Markdown') {
    this.done = true;

    return this.bot.sendMessage(
      this.chatId,
      text ?? this.buf,
      {
        parse_mode: parseMode,
        link_preview_options: {
          is_disabled: true
        },
        ...(this.thread
          ? { message_thread_id: this.thread }
          : {})
      }
    );
  }
}

async function streamText(bot, chatId, text, options = {}) {
  const content = String(text ?? '');

  const streamer = new Streamer(bot, chatId, options);

  await streamer.thinking();

  for (const word of content.split(/(\s+)/)) {
    await streamer.push(word);
    await sleep(options.step ?? 45);
  }

  const output = options.final ??
    (options.fence === false ? content : fence(content));

  return streamer.finalize(
    output,
    options.parse_mode ?? 'Markdown'
  );
}

async function withThinking(bot, chatId, fn) {
  let stopped = false;

  const typingLoop = (async () => {
    while (!stopped) {
      await bot
        .sendChatAction(chatId, 'typing')
        .catch(() => {});

      await sleep(4500);
    }
  })();

  try {
    return await fn();
  } finally {
    stopped = true;
    await typingLoop;
  }
}

module.exports = {
  Streamer,
  streamText,
  withThinking,
  fence
};
