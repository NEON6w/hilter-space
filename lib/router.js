const handlers = new Map();
function register(callbacks = {}) {
  for (const [key, fn] of Object.entries(callbacks)) {
    if (typeof fn === 'function') handlers.set(key, fn);
  }
}
async function route(bot, query) {
  const data = String(query.data || '');
  let handler = handlers.get(data);
  if (!handler) {
    const prefix = data.split(':', 1)[0];
    handler = handlers.get(prefix);
    if (handler) query.callbackArgs = data.slice(prefix.length + 1).split(':');
  }
  if (!handler) {
    await bot.answerCallbackQuery(query.id).catch(() => {});
    return false;
  }
  await handler(bot, query);
  return true;
}
module.exports = { register, route };
