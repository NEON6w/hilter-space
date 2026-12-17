const { getData, storeData } = require('./db')
const { norm } = require('./db')
const MAX_ENTRIES_PER_CHAT = 5000

const key = (botJid, chatId) => 'msghistory::' + norm(botJid) + '::' + chatId

async function logMessage(botJid, chatId, entry) {
    const k = key(botJid, chatId)
    const list = (await getData(k)) || []
    list.push(entry)
    if (list.length > MAX_ENTRIES_PER_CHAT) list.splice(0, list.length - MAX_ENTRIES_PER_CHAT)
    await storeData(k, list)
}
async function getHistory(botJid, chatId, limit = 99999) {
    const list = (await getData(key(botJid, chatId))) || []
    return list.slice(-limit)
}

module.exports = { logMessage, getHistory }
