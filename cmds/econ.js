const { hilter, getData, storeData, extractPhone } = require('../core')
const edb = require('../core/edb')

const fmt = (n) => Number(n).toLocaleString('en-US')
const econCheck = async (chat) => { const edata = (await getData('econ')) || []; return edata.includes(chat) }
const box = (title, lines) => '_*' + title + '*_\n' + lines.join('\n')

hilter({ cmd: 'economy|econ', desc: 'toggle the economy game for this chat', fromMe: true, type: 'economy' }, async (m, text) => {
    try {
        let edata = (await getData('econ')) || []
        const chat = m.chat
        if (text?.toLowerCase() === 'off') {
            if (!edata.includes(chat)) return m.reply('_economy is already off here_')
            edata = edata.filter(id => id !== chat)
            await storeData('econ', edata)
            return m.reply('_economy switched off_')
        }
        if (edata.includes(chat)) return m.reply('_economy is already running here_')
        edata.push(chat)
        await storeData('econ', edata)
        return m.reply('_economy is now live — type !bal to check your starting balance_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'bal|wallet', desc: '[economy] check balance', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const target = m.quoted?.sender || m.mentionedJid?.[0] || m.sender
        const b = await edb.balance(target, m.chat)
        return m.reply(box('BALANCE', ['Wallet: ₹' + fmt(b.wallet), 'Bank: ₹' + fmt(b.bank) + '/₹' + fmt(b.bankCapacity), 'Net Worth: ₹' + fmt(b.wallet + b.bank)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'daily', desc: '[economy] claim your daily coins', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const d = await edb.daily(m.sender, m.chat, 1000)
        if (d.cd) return m.reply('_already claimed — back in ' + d.cdL + '_')
        const bal = await edb.balance(m.sender, m.chat)
        return m.reply(box('DAILY CLAIMED', ['Claimed: ₹' + fmt(d.amount), 'Wallet: ₹' + fmt(bal.wallet), 'Streak: ' + d.streak + ' day(s)']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'dep|deposit', desc: '[economy] deposit into bank', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        if (!text) return m.reply('_usage: !deposit <amount|all>_')
        const r = await edb.deposit(m.sender, m.chat, text.toLowerCase() === 'all' ? 'all' : text)
        if (r.invalid) return m.reply('_not a valid amount_')
        if (r.noten) return m.reply('_wallet too light for that_')
        if (r.full) return m.reply('_bank is at capacity_')
        const b = await edb.balance(m.sender, m.chat)
        return m.reply(box('DEPOSITED', ['Amount: ₹' + fmt(r.amount), 'Wallet: ₹' + fmt(b.wallet), 'Bank: ₹' + fmt(b.bank) + '/₹' + fmt(b.bankCapacity)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'with|withdraw', desc: '[economy] withdraw from bank', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        if (!text) return m.reply('_usage: !withdraw <amount|all>_')
        const r = await edb.withdraw(m.sender, m.chat, text.toLowerCase() === 'all' ? 'all' : text)
        if (r.noten) return m.reply('_not enough in the bank_')
        if (r.invalid) return m.reply('_invalid amount_')
        const b = await edb.balance(m.sender, m.chat)
        return m.reply(box('WITHDRAWN', ['Amount: ₹' + fmt(r.amount), 'Wallet: ₹' + fmt(b.wallet), 'Bank: ₹' + fmt(b.bank) + '/₹' + fmt(b.bankCapacity)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'give|pay|transfer', desc: '[economy] send money to someone', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone, with an amount_')
        const cleanedText = (text || '').replace(/@\d+/g, '').trim()
        const amount = parseInt(cleanedText.match(/\d+/)?.[0])
        if (isNaN(amount) || amount <= 0) return m.reply('_provide a valid amount_')
        if (extractPhone(target) === extractPhone(m.sender)) return m.reply("_you can't pay yourself_")
        const r = await edb.transfer(m.sender, target, m.chat, amount)
        if (r.insufficient) return m.reply('_not enough to send that much_')
        const b = await edb.balance(m.sender, m.chat)
        return m.client.sendMessage(m.chat, { text: box('SENT', ['Amount: ₹' + fmt(amount), 'To: @' + target.split('@')[0], 'Your Balance: ₹' + fmt(b.wallet)]), mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'work', desc: '[economy] work a shift', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.work(m.sender, m.chat)
        if (r.cd) return m.reply('_still on shift cooldown — back in ' + r.cdL + '_')
        return m.reply(box('SHIFT DONE', ['Earned: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'hunt', desc: '[economy] go hunting', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.hunt(m.sender, m.chat)
        if (r.cd) return m.reply('_still recovering — back in ' + r.cdL + '_')
        return m.reply(box('HUNT COMPLETE', ['Sold for: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'mine', desc: '[economy] go mining', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.mine(m.sender, m.chat)
        if (r.cd) return m.reply('_pickaxe needs a rest — back in ' + r.cdL + '_')
        return m.reply(box('MINE COMPLETE', ['Sold for: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'fish', desc: '[economy] go fishing', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.fish(m.sender, m.chat)
        if (r.cd) return m.reply("_fish aren't biting — back in " + r.cdL + '_')
        return m.reply(box('CATCH LANDED', ['Sold for: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'beg', desc: '[economy] beg for spare change', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.beg(m.sender, m.chat)
        if (r.cd) return m.reply('_already begged recently — back in ' + r.cdL + '_')
        if (!r.success) return m.reply('_got ignored completely_')
        return m.reply(box('COIN TOSSED YOUR WAY', ['Received: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'rob', desc: '[economy] attempt to rob someone', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone to rob_')
        if (extractPhone(target) === extractPhone(m.sender)) return m.reply("_you can't rob yourself_")
        const r = await edb.rob(m.sender, m.chat, target)
        if (r.cd) return m.reply('_laying low — wait ' + r.cdL + '_')
        if (r.lowbal) return m.reply('_target has under ₹500 — not worth it_')
        if (r.success) return m.client.sendMessage(m.chat, { text: box('ROBBERY SUCCESS', ['Stolen: ₹' + fmt(r.amount), 'From: @' + target.split('@')[0]]), mentions: [target] }, { quoted: m })
        return m.reply(box('CAUGHT', ['Fine: ₹' + fmt(r.fine)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'crime', desc: '[economy] attempt a crime', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.crime(m.sender, m.chat, text)
        if (r.cd) return m.reply('_cops are watching — wait ' + r.cdL + '_')
        if (r.invalidCrime) return m.reply('_options: pickpocket, shoplift, break in, heist_')
        if (r.success) return m.reply(box('CRIME SUCCESS', [r.crimeName, 'Earned: ₹' + fmt(r.amount)]))
        return m.reply(box('CRIME FAILED', [r.crimeName, 'Fine: ₹' + fmt(r.fine)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'bankrob', desc: '[economy] high-risk solo bank job', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.crime(m.sender, m.chat, 'heist')
        if (r.cd) return m.reply('_still cooling down — wait ' + r.cdL + '_')
        if (r.success) return m.reply(box('BANK HIT', ['Looted: ₹' + fmt(r.amount)]))
        return m.reply(box('ARRESTED', ['Bail: ₹' + fmt(r.fine)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'slots', desc: '[economy] slot machine', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.slots(m.sender, m.chat, parseInt(text))
        if (r.invalid) return m.reply('_usage: !slots <amount> — min ₹100_')
        if (r.insufficient) return m.reply('_not enough in wallet_')
        if (r.cd) return m.reply('_cooldown — wait ' + r.cdL + '_')
        return m.reply(box('SLOTS', [r.result.join('  '), (r.winnings >= 0 ? 'Won' : 'Lost') + ': ₹' + fmt(Math.abs(r.winnings)), 'Balance: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'gamble', desc: '[economy] gamble a fixed amount — no cooldown', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const r = await edb.gamble(m.sender, m.chat, parseInt(text))
        if (r.invalid) return m.reply('_usage: !gamble <amount>_')
        if (r.insufficient) return m.reply('_not enough money_')
        return m.reply(box(r.win ? 'WON' : 'LOST', [(r.win ? 'Won' : 'Lost') + ': ₹' + fmt(r.amount), 'Balance: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'coinflip', desc: '[economy] heads or tails bet — no cooldown', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const [choiceRaw, amountRaw] = (text || '').split(' ')
        const r = await edb.coinflip(m.sender, m.chat, choiceRaw?.toLowerCase(), parseInt(amountRaw))
        if (r.invalidChoice) return m.reply('_usage: !coinflip heads/tails <amount>_')
        if (r.invalid) return m.reply('_enter a valid amount_')
        if (r.insufficient) return m.reply('_not enough money_')
        return m.reply(box('LANDED: ' + r.result.toUpperCase(), [(r.win ? 'Won' : 'Lost') + ': ₹' + fmt(r.amount), 'Balance: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'flip|doubleornothing|don', desc: '[economy] all-in double or nothing', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const b = await edb.balance(m.sender, m.chat)
        if (b.wallet <= 0) return m.reply('_nothing in wallet to bet_')
        const r = await edb.gamble(m.sender, m.chat, b.wallet)
        if (r.insufficient) return m.reply('_not enough money_')
        return m.reply(box(r.win ? 'DOUBLED' : 'WIPED OUT', ['Balance: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'blackjack|bj', desc: '[economy] play blackjack', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const bet = parseInt(text)
        if (isNaN(bet) || bet < 100) return m.reply('_usage: !blackjack <amount> — min ₹100_')
        const b = await edb.balance(m.sender, m.chat)
        if (b.wallet < bet) return m.reply('_not enough in wallet_')
        const cards = ['2','3','4','5','6','7','8','9','10','J','Q','K','A']
        const values = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,J:10,Q:10,K:10,A:11 }
        const deal = () => cards[Math.floor(Math.random() * cards.length)]
        const handValue = (hand) => { let val = hand.reduce((s, c) => s + values[c], 0); let aces = hand.filter(c => c === 'A').length; while (val > 21 && aces > 0) { val -= 10; aces-- } return val }
        const playerHand = [deal(), deal()], dealerHand = [deal(), deal()]
        let pVal = handValue(playerHand), dVal = handValue(dealerHand)
        while (dVal < 17) { dealerHand.push(deal()); dVal = handValue(dealerHand) }
        let outcome, delta
        if (pVal > 21) { outcome = 'BUST'; delta = -bet }
        else if (dVal > 21) { outcome = 'DEALER BUST — YOU WIN'; delta = bet }
        else if (pVal > dVal) { outcome = 'YOU WIN'; delta = bet }
        else if (pVal === dVal) { outcome = 'PUSH'; delta = 0 }
        else { outcome = 'DEALER WINS'; delta = -bet }
        if (delta > 0) await edb.give(m.sender, m.chat, delta)
        else if (delta < 0) await edb.deduct(m.sender, m.chat, Math.abs(delta))
        const nb = await edb.balance(m.sender, m.chat)
        return m.reply(box('BLACKJACK', ['You: ' + playerHand.join(' ') + ' (' + pVal + ')', 'Dealer: ' + dealerHand.join(' ') + ' (' + dVal + ')', outcome, 'Balance: ₹' + fmt(nb.wallet)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'dice|roll', desc: '[economy] guess the dice roll — no cooldown', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const [guessRaw, betRaw] = (text || '').split(' ')
        const guess = parseInt(guessRaw), bet = parseInt(betRaw)
        if (isNaN(guess) || guess < 1 || guess > 6 || isNaN(bet) || bet < 100) return m.reply('_usage: !dice <1-6> <amount> — win pays 5x_')
        const b = await edb.balance(m.sender, m.chat)
        if (b.wallet < bet) return m.reply('_not enough in wallet_')
        const rolled = Math.floor(Math.random() * 6) + 1
        const win = rolled === guess
        if (win) await edb.give(m.sender, m.chat, bet * 4)
        else await edb.deduct(m.sender, m.chat, bet)
        const nb = await edb.balance(m.sender, m.chat)
        return m.reply(box('ROLLED: ' + rolled, [win ? 'Won: ₹' + fmt(bet * 5) : 'Lost: ₹' + fmt(bet), 'Balance: ₹' + fmt(nb.wallet)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'rps', desc: '[economy] rock paper scissors bet', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const [choiceRaw, betRaw] = (text || '').split(' ')
        const expand = { r: 'rock', p: 'paper', s: 'scissors' }
        const pick = expand[choiceRaw?.toLowerCase()] || choiceRaw?.toLowerCase()
        const bet = parseInt(betRaw)
        if (!['rock','paper','scissors'].includes(pick) || isNaN(bet) || bet < 100) return m.reply('_usage: !rps <rock/paper/scissors> <amount>_')
        const b = await edb.balance(m.sender, m.chat)
        if (b.wallet < bet) return m.reply('_not enough in wallet_')
        const options = ['rock','paper','scissors']
        const botPick = options[Math.floor(Math.random() * 3)]
        let result = pick === botPick ? 'tie' : ((pick === 'rock' && botPick === 'scissors') || (pick === 'paper' && botPick === 'rock') || (pick === 'scissors' && botPick === 'paper')) ? 'win' : 'lose'
        if (result === 'win') await edb.give(m.sender, m.chat, bet)
        else if (result === 'lose') await edb.deduct(m.sender, m.chat, bet)
        const nb = await edb.balance(m.sender, m.chat)
        return m.reply(box('You: ' + pick + ' | Bot: ' + botPick, [result === 'win' ? 'Won ₹' + fmt(bet) : result === 'tie' ? 'Tie' : 'Lost ₹' + fmt(bet), 'Balance: ₹' + fmt(nb.wallet)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'shop', desc: '[economy] view the shop', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const shop = await edb.getShop()
        const categories = {}
        shop.forEach((item, i) => { const cat = item.category || 'Other'; if (!categories[cat]) categories[cat] = []; categories[cat].push({ ...item, index: i + 1 }) })
        const wanted = text?.trim()
        const cats = wanted ? Object.keys(categories).filter(c => c.toLowerCase() === wanted.toLowerCase()) : Object.keys(categories)
        if (wanted && !cats.length) return m.reply('_no category "' + wanted + '" — options: ' + Object.keys(categories).join(', ') + '_')
        let msg = '_*SHOP*_' + (wanted ? '' : '\n_!shop <category> to filter — ' + Object.keys(categories).join(', ') + '_') + '\n\n'
        for (const cat of cats) msg += '_*' + cat + '*_\n' + categories[cat].map(item => item.index + '. ' + item.name + ' — ₹' + fmt(item.price) + '\n   ' + item.description).join('\n') + '\n\n'
        return m.reply(msg.trim() + '\n\n_Use !buy <name or number>_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'buy', desc: '[economy] buy a shop item', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        if (!text) return m.reply('_usage: !buy <item name or number>_')
        const r = await edb.buyItem(m.sender, m.chat, text)
        if (r.notfound) return m.reply("_that item doesn't exist_")
        if (r.insufficient) return m.reply('_not enough money_')
        return m.reply(box('PURCHASED', [r.item.name, 'Paid: ₹' + fmt(r.item.price), 'Left: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'sell', desc: '[economy] sell an inventory item', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !sell <item name> [quantity]_')
        const args = text.split(' ')
        const quantity = !isNaN(args[args.length - 1]) ? parseInt(args.pop()) : 1
        const r = await edb.sellItem(m.sender, m.chat, args.join(' '), quantity)
        if (r.noItems) return m.reply('_inventory is empty_')
        if (r.notfound) return m.reply("_you don't own that_")
        if (r.insufficient) return m.reply('_you only have ' + r.has + ' of that_')
        return m.reply(box('SOLD', [r.itemName + ' x' + r.quantity, 'Got: ₹' + fmt(r.sellPrice) + ' (60% value)', 'Balance: ₹' + fmt(r.newBalance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'inv|inventory', desc: '[economy] view inventory', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const inv = await edb.getInventory(m.sender, m.chat)
        if (!inv.length) return m.reply('_inventory is empty_')
        return m.reply(box('INVENTORY', inv.map((item, i) => (i + 1) + '. ' + item.name + ' x' + item.quantity)))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'use', desc: '[economy] use an inventory item', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !use <item name>_')
        const r = await edb.useItem(m.sender, m.chat, text)
        if (r.notfound) return m.reply("_you don't have that item_")
        return m.reply(box('ITEM USED', [r.item.name, r.effect, 'Left: ' + r.remaining]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'gift', desc: '[economy] gift an item to someone', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone_')
        if (extractPhone(target) === extractPhone(m.sender)) return m.reply("_can't gift yourself_")
        const args = (text || '').replace(/@\d+/g, '').trim().split(' ')
        const quantity = !isNaN(args[args.length - 1]) ? parseInt(args.pop()) : 1
        const itemName = args.join(' ')
        if (!itemName) return m.reply('_specify an item name_')
        const r = await edb.giftItem(m.sender, m.chat, target, itemName, quantity)
        if (r.notfound) return m.reply("_you don't have that item_")
        if (r.insufficient) return m.reply('_not enough of that item_')
        return m.client.sendMessage(m.chat, { text: box('GIFTED', [r.item.name + ' x' + quantity, 'To: @' + target.split('@')[0]]), mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'loan', desc: '[economy] take a loan', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        if (!text) return m.reply('_usage: !loan <amount> — min ₹1000, max scales with credit_')
        const r = await edb.loan(m.sender, m.chat, parseInt(text))
        if (r.tooLow) return m.reply('_minimum loan is ₹1000_')
        if (r.tooHigh) return m.reply('_max loan for your credit score is ₹' + fmt(r.maxLoan) + '_')
        if (r.hasLoan) return m.reply('_pay off your loan of ₹' + fmt(r.loanAmount) + ' first_')
        if (r.cd) return m.reply('_loan cooldown — back in ' + r.cdL + '_')
        return m.reply(box('LOAN APPROVED', ['Received: ₹' + fmt(r.amount), 'Interest: ' + r.interest + '%', 'Owed: ₹' + fmt(r.totalOwed)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'payloan', desc: '[economy] pay back your loan', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !payloan <amount|all>_')
        const r = await edb.payLoan(m.sender, m.chat, text.toLowerCase() === 'all' ? 'all' : text)
        if (r.noLoan) return m.reply('_no active loan_')
        if (r.insufficient) return m.reply('_not enough in wallet_')
        if (r.invalid) return m.reply('_invalid amount_')
        if (r.fullPaid) return m.reply('_loan fully cleared — paid ₹' + fmt(r.amount) + '_')
        return m.reply('_paid ₹' + fmt(r.amount) + ' — still owe ₹' + fmt(r.remaining) + '_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'lb|leaderboard|top', desc: '[economy] richest users', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const top = await edb.lb(m.chat, parseInt(text) || 10)
        if (!top.length) return m.reply('_no one has any money yet_')
        const mentions = []
        const lines = top.map((u, i) => { mentions.push(u.userID); return (['🥇','🥈','🥉'][i] || (i + 1) + '.') + ' @' + u.userID.split('@')[0] + ': ₹' + fmt(u.wallet + u.bank) })
        return m.client.sendMessage(m.chat, { text: box('LEADERBOARD', lines), mentions }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'rich|richest', desc: '[economy] richest user', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const [top] = await edb.lb(m.chat, 1)
        if (!top) return m.reply('_no users yet_')
        return m.client.sendMessage(m.chat, { text: box('RICHEST', ['@' + top.userID.split('@')[0], '₹' + fmt(top.wallet + top.bank)]), mentions: [top.userID] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'poor|poorest|broke', desc: '[economy] poorest user', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const all = await edb.getallUsers(m.chat)
        if (!all.length) return m.reply('_no users yet_')
        const poorest = all.sort((a, b) => (a.wallet + a.bank) - (b.wallet + b.bank))[0]
        return m.client.sendMessage(m.chat, { text: box('POOREST', ['@' + poorest.userID.split('@')[0], '₹' + fmt(poorest.wallet + poorest.bank)]), mentions: [poorest.userID] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'streak', desc: '[economy] check daily streak', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const s = await edb.getStreak(m.sender, m.chat)
        return m.reply(box('STREAK', [s.count + ' day(s)', 'Bonus: +' + s.bonus + '%']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'networth|nw', desc: '[economy] full net worth breakdown', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0] || m.sender
        const b = await edb.balance(target, m.chat)
        const inv = await edb.getInventory(target, m.chat)
        const invValue = Math.floor(inv.reduce((s, i) => s + i.price * i.quantity * 0.6, 0))
        return m.reply(box('NET WORTH', ['Wallet: ₹' + fmt(b.wallet), 'Bank: ₹' + fmt(b.bank), 'Items: ₹' + fmt(invValue), 'Total: ₹' + fmt(b.wallet + b.bank + invValue)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'heist', desc: '[economy] group heist (mention partners) — no cooldown', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const crew = [m.sender, ...(m.mentionedJid || []).filter(u => u !== m.sender)].slice(0, 4)
        if (crew.length < 2) return m.reply('_mention at least one partner_')
        const success = Math.random() < (0.3 + crew.length * 0.1)
        const totalLoot = Math.floor(Math.random() * 50000) + 10000
        const perShare = Math.floor(totalLoot / crew.length)
        const lines = []
        for (const member of crew) {
            const tag = '@' + member.split('@')[0]
            if (success) { await edb.give(member, m.chat, perShare); lines.push(tag + ': +₹' + fmt(perShare)) }
            else { const fine = Math.floor(Math.random() * 1000) + 200; await edb.deduct(member, m.chat, fine); lines.push(tag + ': -₹' + fmt(fine)) }
        }
        return m.client.sendMessage(m.chat, { text: box(success ? 'HEIST SUCCESS' : 'HEIST FAILED', lines), mentions: crew }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'tax', desc: '[economy] pay forced tax to a top earner', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const b = await edb.balance(m.sender, m.chat)
        if (b.wallet < 500) return m.reply('_too broke to tax_')
        const taxed = Math.floor(b.wallet * 0.1)
        const [recipient] = (await edb.lb(m.chat, 3)).filter(u => u.userID !== m.sender)
        await edb.deduct(m.sender, m.chat, taxed)
        if (recipient) await edb.give(recipient.userID, m.chat, taxed)
        return m.reply('_taxed ₹' + fmt(taxed) + (recipient ? ' → @' + recipient.userID.split('@')[0] : '') + '_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'profile|econprofile', desc: '[economy] full economy profile', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0] || m.sender
        const b = await edb.balance(target, m.chat)
        const streak = await edb.getStreak(target, m.chat)
        const inv = await edb.getInventory(target, m.chat)
        const invValue = Math.floor(inv.reduce((s, i) => s + i.price * i.quantity * 0.6, 0))
        return m.reply(box('PROFILE', ['Wallet: ₹' + fmt(b.wallet), 'Bank: ₹' + fmt(b.bank), 'Items: ' + inv.length + ' (~₹' + fmt(invValue) + ')', 'Streak: ' + streak.count + 'd (+' + streak.bonus + '%)']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'addbal', desc: "[owner] add currency to a user's balance", fromMe: true, type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here — turn it on with !economy first_")
        const target = m.quoted?.sender || m.mentionedJid?.[0] || m.sender
        const amount = parseInt((text || '').replace(/@\d+/g, '').match(/\d+/)?.[0])
        if (isNaN(amount) || amount <= 0) return m.reply('_usage: !addbal <amount> — reply/mention optional, defaults to yourself_')
        const newBalance = await edb.adminAddBalance(target, m.chat, amount)
        return m.client.sendMessage(m.chat, { text: box('BALANCE ADJUSTED', ['Target: @' + target.split('@')[0], 'Added: ₹' + fmt(amount), 'New wallet: ₹' + fmt(newBalance)]), mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'stocks|market', desc: '[economy] view simulated stock prices', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const stocks = await edb.getStocks(); return m.reply(box('STOCK MARKET', stocks.map(s => s.symbol + ' — ' + s.name + ' — ₹' + fmt(s.price))) + '\n_!buystock <SYM> <shares>_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'buystock', desc: '[economy] buy shares — usage: !buystock <SYM> <shares>', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        const [sym, sharesRaw] = (text || '').split(' ')
        const r = await edb.buyStock(m.sender, m.chat, sym || '', parseInt(sharesRaw))
        if (r.notfound) return m.reply('_unknown symbol — check !stocks_')
        if (r.invalid) return m.reply('_usage: !buystock <SYM> <shares>_')
        if (r.insufficient) return m.reply('_need ₹' + fmt(r.cost) + '_')
        return m.reply(box('BOUGHT', [r.shares + ' shares of ' + r.sym + ' @ ₹' + fmt(r.price), 'Total: ₹' + fmt(r.cost)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'sellstock', desc: '[economy] sell shares — usage: !sellstock <SYM> <shares>', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const [sym, sharesRaw] = (text || '').split(' ')
        const r = await edb.sellStock(m.sender, m.chat, sym || '', parseInt(sharesRaw))
        if (r.notfound) return m.reply('_unknown symbol_')
        if (r.invalid) return m.reply('_usage: !sellstock <SYM> <shares>_')
        if (r.insufficient) return m.reply('_you only own ' + r.owned + ' shares_')
        return m.reply(box('SOLD', [r.shares + ' shares of ' + r.sym + ' @ ₹' + fmt(r.price), 'Proceeds: ₹' + fmt(r.proceeds)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'portfolio', desc: '[economy] view your stock holdings', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const rows = await edb.getPortfolio(m.sender, m.chat)
        if (!rows.length) return m.reply('_you own no stock — !stocks to browse_')
        const total = rows.reduce((s, r) => s + r.value, 0)
        return m.reply(box('PORTFOLIO', rows.map(r => r.sym + ': ' + r.shares + ' shares — ₹' + fmt(r.value))) + '\n_Total: ₹' + fmt(total) + '_')
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'businesses', desc: '[economy] view businesses for sale', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const list = await edb.getBusinesses(); return m.reply(box('BUSINESSES', list.map(b => b.key + ' — ' + b.name + ' — ₹' + fmt(b.price) + ' (₹' + fmt(b.hourlyIncome) + '/hr)')) + '\n_!buybusiness <key>_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'buybusiness', desc: '[economy] buy a business', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        await edb.trackPlayer(m.chat, m.sender)
        if (!text) return m.reply('_usage: !buybusiness <key> — see !businesses_')
        const r = await edb.buyBusiness(m.sender, m.chat, text.toLowerCase().trim())
        if (r.notfound) return m.reply('_options: ' + r.options.join(', ') + '_')
        if (r.insufficient) return m.reply('_not enough money_')
        if (r.alreadyOwned) return m.reply('_you already own that business_')
        return m.reply(box('ACQUIRED', [r.biz.name, 'Earns ₹' + fmt(r.biz.hourlyIncome) + '/hr — !collect']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'collect', desc: '[economy] collect income from your businesses', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const r = await edb.collectBusinessIncome(m.sender, m.chat)
        if (r.none && r.waitMore) return m.reply('_nothing accrued yet — check back soon_')
        if (r.none) return m.reply('_you own no businesses_')
        return m.reply(box('COLLECTED', ['Income: ₹' + fmt(r.total)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'rent', desc: '[economy] collect rent from owned real estate', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const r = await edb.collectRent(m.sender, m.chat)
        if (r.none) return m.reply('_you own no real estate — check !shop Real Estate_')
        if (r.tooSoon) return m.reply('_too soon — wait ' + r.cdL + '_')
        return m.reply(box('RENT COLLECTED', ['From ' + r.propertyCount + ' propert' + (r.propertyCount === 1 ? 'y' : 'ies'), 'Total: ₹' + fmt(r.total)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'jobs', desc: '[economy] view economy job listings', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const list = await edb.getJobs(); return m.reply(box('JOBS', list.map(j => j.key + ' — ' + j.title + ' — ₹' + fmt(j.salary) + '/payday')) + '\n_!applyjob <key>_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'applyjob', desc: '[economy] apply for an economy job', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !applyjob <key> — see !jobs_')
        const r = await edb.applyEconJob(m.sender, m.chat, text.toLowerCase().trim())
        if (r.notfound) return m.reply('_options: ' + r.options.join(', ') + '_')
        return m.reply(box('HIRED', [r.job.title, 'Claim pay every 12h with !payday']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'resign', desc: '[economy] quit your economy job', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.resignEconJob(m.sender, m.chat); if (r.noJob) return m.reply('_you have no job_'); return m.reply('_resigned_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'payday', desc: '[economy] claim your economy job salary', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const r = await edb.claimPayday(m.sender, m.chat)
        if (r.noJob) return m.reply('_you have no job — see !jobs_')
        if (r.cd) return m.reply('_not yet — wait ' + r.cdL + '_')
        return m.reply(box('PAYDAY', [r.title, 'Received: ₹' + fmt(r.amount)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'jobinfo', desc: '[economy] view your current economy job', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const info = await edb.getJobInfo(m.sender, m.chat); if (!info) return m.reply('_you have no job — see !jobs_'); return m.reply(box('CURRENT JOB', [info.title, 'Salary: ₹' + fmt(info.salary) + '/payday'])) } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'lottery', desc: '[economy] buy a lottery ticket — ₹200', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); await edb.trackPlayer(m.chat, m.sender); const r = await edb.buyLotteryTicket(m.sender, m.chat); if (r.insufficient) return m.reply('_need ₹200_'); return m.reply(r.win ? box('JACKPOT', ['Won: ₹' + fmt(r.prize)]) : '_no luck this time_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'scratch', desc: '[economy] scratchcard — ₹50', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.scratchCard(m.sender, m.chat); if (r.insufficient) return m.reply('_need ₹50_'); return m.reply(r.prize > 0 ? ('_won ₹' + fmt(r.prize) + '_') : '_nothing this time_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'bounty', desc: '[economy] place a bounty — mention/reply + amount', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone, with an amount_')
        const amount = parseInt((text || '').replace(/@\d+/g, '').match(/\d+/)?.[0])
        const r = await edb.placeBounty(m.sender, m.chat, target, amount)
        if (r.invalid) return m.reply('_minimum bounty is ₹500_')
        if (r.insufficient) return m.reply('_not enough money_')
        return m.client.sendMessage(m.chat, { text: box('BOUNTY PLACED', ['On: @' + target.split('@')[0], 'Total pot: ₹' + fmt(r.total)]), mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'bountycheck', desc: '[economy] check the bounty on someone', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone_')
        const amount = await edb.checkBounty(m.chat, target)
        return m.client.sendMessage(m.chat, { text: 'Bounty on @' + target.split('@')[0] + ': ₹' + fmt(amount), mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'pawn', desc: '[economy] pawn an item for quick cash (48h to reclaim)', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !pawn <item name>_')
        const r = await edb.pawnItem(m.sender, m.chat, text)
        if (r.notfound) return m.reply("_you don't own that_")
        return m.reply(box('PAWNED', [r.item, 'Received: ₹' + fmt(r.pawnPrice), '48h to reclaim with !unpawn']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'unpawn', desc: '[economy] reclaim a pawned item', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        if (!text) return m.reply('_usage: !unpawn <item name>_')
        const r = await edb.reclaimPawn(m.sender, m.chat, text)
        if (r.notfound) return m.reply('_nothing pawned by that name_')
        if (r.expired) return m.reply('_the reclaim window expired — item lost_')
        if (r.insufficient) return m.reply('_need ₹' + fmt(r.buybackPrice) + ' to reclaim_')
        return m.reply(box('RECLAIMED', [r.item, 'Paid: ₹' + fmt(r.buybackPrice)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'donate', desc: "[economy] donate to this chat's charity pool", type: 'economy' }, async (m, text) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.donate(m.sender, m.chat, parseInt(text)); if (r.invalid) return m.reply('_usage: !donate <amount>_'); if (r.insufficient) return m.reply('_not enough money_'); return m.reply('_donated ₹' + fmt(r.amount) + ' — pool now ₹' + fmt(r.pool) + '_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'charity', desc: '[economy] claim a random share from the charity pool', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.claimCharity(m.sender, m.chat); if (r.cd) return m.reply('_wait ' + r.cdL + '_'); if (r.empty) return m.reply('_pool is empty — !donate to fill it_'); return m.reply('_received ₹' + fmt(r.share) + ' from the pool_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'trade', desc: '[economy] offer an item for sale — mention/reply + item + price', type: 'economy' }, async (m, text) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const target = m.quoted?.sender || m.mentionedJid?.[0]
        if (!target) return m.reply('_reply to or mention someone_')
        const parts = (text || '').replace(/@\d+/g, '').trim().split(' ')
        const price = parseInt(parts.pop())
        const itemName = parts.join(' ')
        if (!itemName || isNaN(price)) return m.reply('_usage: !trade @user <item> <price>_')
        const r = await edb.proposeTrade(m.sender, target, m.chat, itemName, price)
        if (r.notfound) return m.reply("_you don't own that item_")
        return m.client.sendMessage(m.chat, { text: '@' + target.split('@')[0] + ', ' + m.sender.split('@')[0] + ' offers ' + r.item + ' for ₹' + fmt(r.price) + '. Reply !accepttrade within 10 minutes.', mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'accepttrade', desc: '[economy] accept a pending trade offer made to you', type: 'economy' }, async (m) => {
    try {
        if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_")
        const r = await edb.acceptTrade(m.sender, m.chat)
        if (r.none) return m.reply('_no pending trade offer for you_')
        if (r.expired) return m.reply('_that offer expired_')
        if (r.insufficient) return m.reply('_not enough money_')
        if (r.itemGone) return m.reply('_the seller no longer has that item_')
        return m.reply(box('TRADE COMPLETE', [r.item + ' for ₹' + fmt(r.price)]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'insurance', desc: '[economy] buy 24h rob/crime insurance — ₹5000', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.buyInsurance(m.sender, m.chat); if (r.insufficient) return m.reply('_need ₹5000_'); return m.reply('_insured for ' + r.expiresIn + ' — halves losses if robbed_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'insurancestatus', desc: '[economy] check remaining insurance time', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const active = await edb.hasInsurance(m.sender, m.chat); return m.reply(active ? '_insurance active_' : '_no active insurance — !insurance to buy_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'vaultdep', desc: '[economy] deposit into your vault (locked savings)', type: 'economy' }, async (m, text) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); if (!text) return m.reply('_usage: !vaultdep <amount|all>_'); const r = await edb.vaultDeposit(m.sender, m.chat, text.toLowerCase() === 'all' ? 'all' : text); if (r.invalid) return m.reply('_invalid amount_'); if (r.insufficient) return m.reply('_not enough in wallet_'); return m.reply('_deposited ₹' + fmt(r.amount) + ' — vault: ₹' + fmt(r.vault) + '_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'vaultwith', desc: '[economy] withdraw from your vault (6h cooldown)', type: 'economy' }, async (m, text) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); if (!text) return m.reply('_usage: !vaultwith <amount|all>_'); const r = await edb.vaultWithdraw(m.sender, m.chat, text.toLowerCase() === 'all' ? 'all' : text); if (r.cd) return m.reply('_vault is locked — wait ' + r.cdL + '_'); if (r.invalid) return m.reply('_invalid amount_'); if (r.insufficient) return m.reply('_not enough in vault_'); return m.reply('_withdrew ₹' + fmt(r.amount) + '_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'vault', desc: '[economy] view your vault balance', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const balAmount = await edb.getVaultBalance(m.sender, m.chat); return m.reply('_vault: ₹' + fmt(balAmount) + '_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'creditscore', desc: '[economy] view your credit score', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const score = await edb.getCreditScore(m.sender, m.chat); return m.reply('_credit score: ' + score + '/850 — better scores unlock bigger, cheaper loans_') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'bankrupt', desc: '[economy] file bankruptcy — wipes debt, costs your bank and inventory', type: 'economy' }, async (m) => {
    try { if (!(await econCheck(m.chat))) return m.reply("_economy isn't active here_"); const r = await edb.fileBankruptcy(m.sender, m.chat); if (r.noDebt) return m.reply('_you have no debt to clear_'); if (r.cd) return m.reply('_can only file once every 7 days — wait ' + r.cdL + '_'); return m.reply('_bankruptcy filed — debt cleared, bank and inventory wiped, credit score hit_') } catch (e) { return m.sendErr(e) }
})
