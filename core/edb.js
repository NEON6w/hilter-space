const { storeData, getData } = require('./db')
const { norm } = require('./db')

const key = (botJid, chat, jid) => `econ::${norm(botJid)}::${chat}::${jid}`
const idxKey = (botJid, chat) => `econ::${norm(botJid)}::${chat}::__index`

async function ensureUser(botJid, chat, jid) {
    const k = key(botJid, chat, jid)
    const existing = await getData(k)
    if (existing) return existing
    const fresh = {
        wallet: 500, bank: 0, bankCapacity: 10000,
        loan: 0, lastDaily: 0, dailyStreak: 0,
        lastWork: 0, lastRob: 0, lastBeg: 0, lastCrime: 0,
        lastSlots: 0, lastLoan: 0,
        lastHunt: 0, lastMine: 0, lastFish: 0,
        inventory: [],
        portfolio: {}, businesses: [], pawned: [],
        vault: 0, lastVaultWithdraw: 0,
        insuranceExpires: 0,
        econJob: null, lastPayday: 0,
        lastRentCollect: 0,
        loanRepaidCount: 0, loanDefaultCount: 0,
        lastCharity: 0, lastBankruptcy: 0
    }
    await storeData(k, fresh)
    return fresh
}
async function saveUser(botJid, chat, jid, patch) {
    const cur = await ensureUser(botJid, chat, jid)
    const updated = { ...cur, ...patch }
    await storeData(key(botJid, chat, jid), updated)
    return updated
}
async function trackPlayer(botJid, chat, jid) {
    const ik = idxKey(botJid, chat)
    const idx = (await getData(ik)) || []
    if (!idx.includes(jid)) { idx.push(jid); await storeData(ik, idx) }
}
function cooldownLeft(last, ms) { const e = Date.now() - last; return e >= ms ? 0 : ms - e }
function formatCd(ms) {
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), min = Math.floor((s % 3600) / 60), sec = s % 60
    return (h > 0 ? h + 'h ' : '') + (min > 0 ? min + 'm ' : '') + sec + 's'
}

async function balance(jid, chat) { const u = await ensureUser(chat, jid); return { wallet: u.wallet, bank: u.bank, bankCapacity: u.bankCapacity } }
async function give(jid, chat, amount) { const u = await ensureUser(chat, jid); await saveUser(chat, jid, { wallet: u.wallet + amount }); return true }
async function deduct(jid, chat, amount) { const u = await ensureUser(chat, jid); await saveUser(chat, jid, { wallet: Math.max(0, u.wallet - amount) }); return true }
async function deposit(jid, chat, raw) {
    const u = await ensureUser(chat, jid)
    let amount = raw === 'all' ? u.wallet : parseInt(raw)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if (u.wallet < amount) return { noten: true }
    const space = u.bankCapacity - u.bank
    if (space <= 0) return { full: true }
    amount = Math.min(amount, space)
    await saveUser(chat, jid, { wallet: u.wallet - amount, bank: u.bank + amount })
    return { amount }
}
async function withdraw(jid, chat, raw) {
    const u = await ensureUser(chat, jid)
    let amount = raw === 'all' ? u.bank : parseInt(raw)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if (u.bank < amount) return { noten: true }
    await saveUser(chat, jid, { wallet: u.wallet + amount, bank: u.bank - amount })
    return { amount }
}
async function transfer(from, to, chat, amount) {
    const uf = await ensureUser(chat, from)
    if (uf.wallet < amount) return { insufficient: true }
    await ensureUser(chat, to)
    await saveUser(chat, from, { wallet: uf.wallet - amount })
    const ut = await ensureUser(chat, to)
    await saveUser(chat, to, { wallet: ut.wallet + amount })
    return { amount }
}

const DAILY_CD = 24 * 60 * 60 * 1000
async function daily(jid, chat, base = 1000) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastDaily, DAILY_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const sinceLast = Date.now() - u.lastDaily
    const streak = sinceLast <= DAILY_CD * 2 ? u.dailyStreak + 1 : 1
    const bonus = Math.min(streak * 0.05, 1)
    const amount = Math.floor(base * (1 + bonus))
    await saveUser(chat, jid, { wallet: u.wallet + amount, lastDaily: Date.now(), dailyStreak: streak })
    return { amount, streak }
}
async function getStreak(jid, chat) { const u = await ensureUser(chat, jid); return { count: u.dailyStreak, bonus: Math.min(u.dailyStreak * 5, 100) } }

const WORK_CD = 5 * 60 * 1000
const GATHER_CD = 30 * 60 * 1000
async function work(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastWork, WORK_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const amount = Math.floor(Math.random() * 2000) + 500
    await saveUser(chat, jid, { wallet: u.wallet + amount, lastWork: Date.now() })
    return { amount }
}
async function hunt(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastHunt, GATHER_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const amount = Math.floor(Math.random() * 800) + 200
    await saveUser(chat, jid, { wallet: u.wallet + amount, lastHunt: Date.now() })
    return { amount }
}
async function mine(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastMine, GATHER_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const amount = Math.floor(Math.random() * 1000) + 300
    await saveUser(chat, jid, { wallet: u.wallet + amount, lastMine: Date.now() })
    return { amount }
}
async function fish(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastFish, GATHER_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const amount = Math.floor(Math.random() * 600) + 150
    await saveUser(chat, jid, { wallet: u.wallet + amount, lastFish: Date.now() })
    return { amount }
}

const ROB_CD = 30 * 60 * 1000
async function rob(jid, chat, target) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastRob, ROB_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const t = await ensureUser(chat, target)
    if (t.wallet < 500) return { lowbal: true }
    await saveUser(chat, jid, { lastRob: Date.now() })
    if (Math.random() < 0.45) {
        let amount = Math.floor(t.wallet * (0.1 + Math.random() * 0.3))
        const insured = (t.insuranceExpires || 0) > Date.now()
        if (insured) amount = Math.floor(amount * 0.5)
        await saveUser(chat, target, { wallet: t.wallet - amount })
        const uu = await ensureUser(chat, jid)
        await saveUser(chat, jid, { wallet: uu.wallet + amount })
        const bountyPaid = await claimBounty(chat, target, jid)
        return { success: true, amount, insured, bountyPaid }
    }
    const fine = Math.floor(Math.random() * 1000) + 200
    const uu = await ensureUser(chat, jid)
    await saveUser(chat, jid, { wallet: Math.max(0, uu.wallet - fine) })
    return { success: false, fine }
}
const BEG_CD = 15 * 60 * 1000
async function beg(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastBeg, BEG_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    await saveUser(chat, jid, { lastBeg: Date.now() })
    if (Math.random() >= 0.6) return { success: false }
    const amount = Math.floor(Math.random() * 300) + 50
    const uu = await ensureUser(chat, jid)
    await saveUser(chat, jid, { wallet: uu.wallet + amount })
    return { success: true, amount }
}
const CRIME_CD = 45 * 60 * 1000
const CRIMES = {
    pickpocket: { name: 'Pickpocketing', min: 200, max: 1000, fail: 0.35 },
    shoplift: { name: 'Shoplifting', min: 300, max: 1500, fail: 0.40 },
    'break in': { name: 'Breaking In', min: 800, max: 3000, fail: 0.50 },
    heist: { name: 'Bank Heist', min: 2000, max: 8000, fail: 0.60 }
}
async function crime(jid, chat, text) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastCrime, CRIME_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const c = CRIMES[(text || '').toLowerCase().trim()]
    if (!c) return { invalidCrime: true }
    await saveUser(chat, jid, { lastCrime: Date.now() })
    if (Math.random() > c.fail) {
        const amount = Math.floor(Math.random() * (c.max - c.min)) + c.min
        const uu = await ensureUser(chat, jid)
        await saveUser(chat, jid, { wallet: uu.wallet + amount })
        return { success: true, crimeName: c.name, amount }
    }
    const fine = Math.floor(Math.random() * (c.max / 2)) + 100
    const uu = await ensureUser(chat, jid)
    await saveUser(chat, jid, { wallet: Math.max(0, uu.wallet - fine) })
    return { success: false, crimeName: c.name, fine }
}

const LOAN_CD = 24 * 60 * 60 * 1000
function computeCreditScore(u) {
    let score = 650
    score += (u.loanRepaidCount || 0) * 15
    score -= (u.loanDefaultCount || 0) * 60
    return Math.max(300, Math.min(850, score))
}
async function loan(jid, chat, amount) {
    const u = await ensureUser(chat, jid)
    const score = computeCreditScore(u)
    const maxLoan = 20000 + Math.floor((score - 300) * 200)
    if (isNaN(amount) || amount < 1000) return { tooLow: true }
    if (amount > maxLoan) return { tooHigh: true, maxLoan }
    if (u.loan > 0) return { hasLoan: true, loanAmount: u.loan }
    const left = cooldownLeft(u.lastLoan, LOAN_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const interest = Math.max(5, 20 - Math.floor((score - 300) / 30))
    const totalOwed = Math.floor(amount * (1 + interest / 100))
    await saveUser(chat, jid, { wallet: u.wallet + amount, loan: totalOwed, lastLoan: Date.now() })
    return { amount, interest, totalOwed }
}
async function payLoan(jid, chat, raw) {
    const u = await ensureUser(chat, jid)
    if (u.loan <= 0) return { noLoan: true }
    let amount = raw === 'all' ? Math.min(u.loan, u.wallet) : parseInt(raw)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if (u.wallet < amount) return { insufficient: true }
    const newLoan = Math.max(0, u.loan - amount)
    const patch = { wallet: u.wallet - amount, loan: newLoan }
    if (newLoan === 0) patch.loanRepaidCount = (u.loanRepaidCount || 0) + 1
    await saveUser(chat, jid, patch)
    return newLoan === 0 ? { fullPaid: true, amount } : { amount, remaining: newLoan }
}

const SLOTS_CD = 20 * 1000
const SLOT_SYMBOLS = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣']
async function slots(jid, chat, bet) {
    if (isNaN(bet) || bet < 100) return { invalid: true }
    const u = await ensureUser(chat, jid)
    if (u.wallet < bet) return { insufficient: true }
    const left = cooldownLeft(u.lastSlots, SLOTS_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const result = [0, 0, 0].map(() => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)])
    let winnings
    if (result[0] === result[1] && result[1] === result[2]) winnings = bet * 8
    else if (result[0] === result[1] || result[1] === result[2] || result[0] === result[2]) winnings = Math.floor(bet * 1.5)
    else winnings = -bet
    const newBalance = u.wallet + winnings
    await saveUser(chat, jid, { wallet: newBalance, lastSlots: Date.now() })
    return { result, winnings, newBalance }
}
async function gamble(jid, chat, amount) {
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    const u = await ensureUser(chat, jid)
    if (u.wallet < amount) return { insufficient: true }
    const win = Math.random() < 0.45
    const newBalance = win ? u.wallet + amount : u.wallet - amount
    await saveUser(chat, jid, { wallet: newBalance })
    return { win, amount, newBalance }
}
async function coinflip(jid, chat, choice, amount) {
    if (!['heads', 'tails'].includes(choice)) return { invalidChoice: true }
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    const u = await ensureUser(chat, jid)
    if (u.wallet < amount) return { insufficient: true }
    const result = Math.random() < 0.5 ? 'heads' : 'tails'
    const win = result === choice
    const newBalance = win ? u.wallet + amount : u.wallet - amount
    await saveUser(chat, jid, { wallet: newBalance })
    return { win, result, amount, newBalance }
}

async function lb(chat, count = 10) {
    const idx = (await getData('econ::' + chat + '::__index')) || []
    const arr = []
    for (const jid of idx) { const u = await getData(key(chat, jid)); if (u) arr.push({ userID: jid, wallet: u.wallet, bank: u.bank }) }
    arr.sort((a, b) => (b.wallet + b.bank) - (a.wallet + a.bank))
    return arr.slice(0, count)
}
async function getallUsers(chat) {
    const idx = (await getData('econ::' + chat + '::__index')) || []
    const arr = []
    for (const jid of idx) { const u = await getData(key(chat, jid)); if (u) arr.push({ userID: jid, wallet: u.wallet, bank: u.bank }) }
    return arr
}

const SHOP = [
    { name: 'Fishing Rod', price: 2000, category: 'Tools', description: 'Improves fishing yields' },
    { name: 'Pickaxe', price: 2500, category: 'Tools', description: 'Improves mining yields' },
    { name: 'Hunting Rifle', price: 3000, category: 'Tools', description: 'Improves hunting yields' },
    { name: 'Lucky Charm', price: 5000, category: 'Tools', description: 'A small edge at the tables' },
    { name: 'Bulletproof Vest', price: 4000, category: 'Tools', description: 'Softens the blow when robbed' },
    { name: 'Fake ID', price: 6000, category: 'Tools', description: 'Lowers your crime fail chance' },
    { name: 'Smartphone', price: 3500, category: 'Electronics', description: 'Just a phone, but a nice one' },
    { name: 'Gaming PC', price: 25000, category: 'Electronics', description: 'For the grind, and the games' },
    { name: 'Home Theater System', price: 40000, category: 'Electronics', description: 'Movie nights hit different' },
    { name: 'Bicycle', price: 500, category: 'Vehicles', description: 'Zero fuel cost' },
    { name: 'Toyota Corolla', price: 45000, category: 'Vehicles', description: 'Reliable daily driver' },
    { name: 'Honda Civic', price: 55000, category: 'Vehicles', description: 'A modern classic' },
    { name: 'Ford Mustang GT', price: 120000, category: 'Vehicles', description: 'V8 rumble included' },
    { name: 'BMW M4', price: 220000, category: 'Vehicles', description: 'Sharp handling' },
    { name: 'Mercedes-Benz G63 AMG', price: 450000, category: 'Vehicles', description: 'Boxy, brutal, expensive' },
    { name: 'Range Rover Autobiography', price: 550000, category: 'Vehicles', description: 'Off-road luxury' },
    { name: 'Porsche 911 Turbo S', price: 900000, category: 'Vehicles', description: 'The benchmark sports car' },
    { name: 'Lamborghini Huracán', price: 2200000, category: 'Vehicles', description: 'Loud, low, Italian' },
    { name: 'Ferrari SF90 Stradale', price: 3800000, category: 'Vehicles', description: 'Hybrid hypercar territory' },
    { name: 'Rolls-Royce Phantom', price: 5500000, category: 'Vehicles', description: 'The definition of arriving in style' },
    { name: 'Bugatti Chiron', price: 15000000, category: 'Vehicles', description: 'Four-figure horsepower' },
    { name: 'Studio Apartment', price: 350000, category: 'Real Estate', description: 'Your first place, technically' },
    { name: 'Suburban House', price: 1200000, category: 'Real Estate', description: '4 bedrooms, a yard' },
    { name: 'Penthouse Suite', price: 8000000, category: 'Real Estate', description: 'Top floor, full skyline view' },
    { name: 'Beachfront Villa', price: 25000000, category: 'Real Estate', description: 'Wake up to the ocean' },
    { name: 'Private Island', price: 120000000, category: 'Real Estate', description: 'An entire island, yours alone' },
    { name: 'Gold Watch', price: 15000, category: 'Luxury', description: 'Pure flex, does nothing' },
    { name: 'Diamond Chain', price: 60000, category: 'Luxury', description: 'Shines under any light' },
    { name: 'Private Jet', price: 60000000, category: 'Luxury', description: 'Skip the airport lines forever' },
    { name: 'Mega Yacht', price: 200000000, category: 'Luxury', description: 'A house that floats' },
    { name: 'Global Real Estate Empire', price: 1000000000, category: 'Legacy', description: 'Own property on every continent — the ultimate grind' }
]
async function getShop() { return SHOP }
async function buyItem(jid, chat, query) {
    const idx = parseInt(query) - 1
    const item = (!isNaN(idx) && SHOP[idx]) ? SHOP[idx] : SHOP.find(i => i.name.toLowerCase() === query.toLowerCase())
    if (!item) return { notfound: true }
    const u = await ensureUser(chat, jid)
    if (u.wallet < item.price) return { insufficient: true }
    const inv = [...u.inventory]
    const existing = inv.find(i => i.name === item.name)
    if (existing) existing.quantity++
    else inv.push({ name: item.name, price: item.price, quantity: 1 })
    const newBalance = u.wallet - item.price
    await saveUser(chat, jid, { wallet: newBalance, inventory: inv })
    return { item, newBalance }
}
async function getInventory(jid, chat) { const u = await ensureUser(chat, jid); return u.inventory || [] }
async function sellItem(jid, chat, itemName, quantity = 1) {
    const u = await ensureUser(chat, jid)
    if (!u.inventory.length) return { noItems: true }
    const item = u.inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase())
    if (!item) return { notfound: true }
    if (item.quantity < quantity) return { insufficient: true, has: item.quantity }
    const sellPrice = Math.floor(item.price * 0.6 * quantity)
    item.quantity -= quantity
    const inv = u.inventory.filter(i => i.quantity > 0)
    const newBalance = u.wallet + sellPrice
    await saveUser(chat, jid, { wallet: newBalance, inventory: inv })
    return { itemName: item.name, quantity, sellPrice, newBalance }
}
async function useItem(jid, chat, text) {
    const u = await ensureUser(chat, jid)
    const item = u.inventory.find(i => i.name.toLowerCase() === text.toLowerCase())
    if (!item) return { notfound: true }
    item.quantity--
    const inv = u.inventory.filter(i => i.quantity > 0)
    await saveUser(chat, jid, { inventory: inv })
    return { item, effect: 'You feel a small edge kick in.', remaining: item.quantity }
}
async function giftItem(jid, chat, target, itemName, quantity = 1) {
    const u = await ensureUser(chat, jid)
    const item = u.inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase())
    if (!item) return { notfound: true }
    if (item.quantity < quantity) return { insufficient: true }
    item.quantity -= quantity
    const inv = u.inventory.filter(i => i.quantity > 0)
    await saveUser(chat, jid, { inventory: inv })
    const t = await ensureUser(chat, target)
    const tinv = [...t.inventory]
    const existing = tinv.find(i => i.name === item.name)
    if (existing) existing.quantity += quantity
    else tinv.push({ name: item.name, price: item.price, quantity })
    await saveUser(chat, target, { inventory: tinv })
    return { item }
}
async function adminAddBalance(jid, chat, amount) {
    const u = await ensureUser(chat, jid)
    const updated = await saveUser(chat, jid, { wallet: u.wallet + amount })
    return updated.wallet
}

const STOCKS = {
    TWTR: { name: 'Twitter Corp', base: 50 }, APLC: { name: 'Applec Inc', base: 180 },
    GOGL: { name: 'Gogol LLC', base: 140 }, AMZE: { name: 'Amaze Co', base: 130 },
    TSLM: { name: 'Teslum Motors', base: 250 }, NFLZ: { name: 'Netflex', base: 400 }
}
const STOCK_TICK_MS = 5 * 60 * 1000
async function getStockState() {
    let state = await getData('stockmarket')
    if (!state) { state = {}; for (const sym of Object.keys(STOCKS)) state[sym] = { price: STOCKS[sym].base, lastTick: Date.now() }; await storeData('stockmarket', state) }
    let changed = false
    for (const sym of Object.keys(STOCKS)) {
        const s = state[sym]
        const ticks = Math.floor((Date.now() - s.lastTick) / STOCK_TICK_MS)
        if (ticks > 0) {
            for (let i = 0; i < Math.min(ticks, 12); i++) { const pct = (Math.random() - 0.48) * 0.06; s.price = Math.max(1, Math.round(s.price * (1 + pct))) }
            s.lastTick = Date.now(); changed = true
        }
    }
    if (changed) await storeData('stockmarket', state)
    return state
}
async function getStocks() { const state = await getStockState(); return Object.entries(STOCKS).map(([sym, meta]) => ({ symbol: sym, name: meta.name, price: state[sym].price })) }
async function buyStock(jid, chat, symbol, shares) {
    const sym = symbol.toUpperCase()
    if (!STOCKS[sym]) return { notfound: true }
    if (isNaN(shares) || shares <= 0) return { invalid: true }
    const state = await getStockState()
    const cost = state[sym].price * shares
    const u = await ensureUser(chat, jid)
    if (u.wallet < cost) return { insufficient: true, cost }
    const portfolio = { ...(u.portfolio || {}) }
    portfolio[sym] = (portfolio[sym] || 0) + shares
    await saveUser(chat, jid, { wallet: u.wallet - cost, portfolio })
    return { sym, shares, cost, price: state[sym].price }
}
async function sellStock(jid, chat, symbol, shares) {
    const sym = symbol.toUpperCase()
    if (!STOCKS[sym]) return { notfound: true }
    const u = await ensureUser(chat, jid)
    const owned = (u.portfolio || {})[sym] || 0
    if (isNaN(shares) || shares <= 0) return { invalid: true }
    if (owned < shares) return { insufficient: true, owned }
    const state = await getStockState()
    const proceeds = state[sym].price * shares
    const portfolio = { ...(u.portfolio || {}) }
    portfolio[sym] = owned - shares
    if (portfolio[sym] <= 0) delete portfolio[sym]
    await saveUser(chat, jid, { wallet: u.wallet + proceeds, portfolio })
    return { sym, shares, proceeds, price: state[sym].price }
}
async function getPortfolio(jid, chat) {
    const u = await ensureUser(chat, jid)
    const state = await getStockState()
    return Object.entries(u.portfolio || {}).map(([sym, shares]) => ({ sym, shares, price: state[sym]?.price || 0, value: shares * (state[sym]?.price || 0) }))
}

const BUSINESSES = [
    { key: 'foodcart', name: 'Food Cart', price: 8000, hourlyIncome: 150 },
    { key: 'carwash', name: 'Car Wash', price: 30000, hourlyIncome: 500 },
    { key: 'laundromat', name: 'Laundromat', price: 70000, hourlyIncome: 1000 },
    { key: 'gasstation', name: 'Gas Station', price: 300000, hourlyIncome: 4000 },
    { key: 'apartmentcomplex', name: 'Apartment Complex', price: 2000000, hourlyIncome: 25000 }
]
async function getBusinesses() { return BUSINESSES }
async function buyBusiness(jid, chat, key) {
    const biz = BUSINESSES.find(b => b.key === key)
    if (!biz) return { notfound: true, options: BUSINESSES.map(b => b.key) }
    const u = await ensureUser(chat, jid)
    if (u.wallet < biz.price) return { insufficient: true }
    if ((u.businesses || []).find(o => o.key === key)) return { alreadyOwned: true }
    const owned = [...(u.businesses || []), { key, boughtAt: Date.now(), lastCollect: Date.now() }]
    await saveUser(chat, jid, { wallet: u.wallet - biz.price, businesses: owned })
    return { biz }
}
async function collectBusinessIncome(jid, chat) {
    const u = await ensureUser(chat, jid)
    const owned = u.businesses || []
    if (!owned.length) return { none: true }
    let total = 0
    const updated = owned.map(o => {
        const biz = BUSINESSES.find(b => b.key === o.key)
        const hours = Math.min((Date.now() - o.lastCollect) / (60 * 60 * 1000), 24)
        total += Math.floor(biz.hourlyIncome * hours)
        return { ...o, lastCollect: Date.now() }
    })
    if (total <= 0) return { none: true, waitMore: true }
    await saveUser(chat, jid, { wallet: u.wallet + total, businesses: updated })
    return { total }
}
async function collectRent(jid, chat) {
    const u = await ensureUser(chat, jid)
    const rentables = (u.inventory || []).filter(i => SHOP.find(s => s.name === i.name && s.category === 'Real Estate'))
    if (!rentables.length) return { none: true }
    const hours = Math.min((Date.now() - (u.lastRentCollect || 0)) / (60 * 60 * 1000), 24)
    if (hours < 1) return { tooSoon: true, cdL: formatCd((60 * 60 * 1000) - (Date.now() - (u.lastRentCollect || 0))) }
    let total = 0
    for (const item of rentables) { const shopItem = SHOP.find(s => s.name === item.name); total += Math.floor(shopItem.price * 0.0004) * item.quantity * Math.floor(hours) }
    await saveUser(chat, jid, { wallet: u.wallet + total, lastRentCollect: Date.now() })
    return { total, propertyCount: rentables.length }
}

const JOBS = [
    { key: 'intern', title: 'Intern', salary: 500 }, { key: 'clerk', title: 'Clerk', salary: 900 },
    { key: 'analyst', title: 'Analyst', salary: 1800 }, { key: 'manager', title: 'Manager', salary: 3200 },
    { key: 'director', title: 'Director', salary: 6000 }
]
async function getJobs() { return JOBS }
async function applyEconJob(jid, chat, key) {
    const job = JOBS.find(j => j.key === key)
    if (!job) return { notfound: true, options: JOBS.map(j => j.key) }
    await saveUser(chat, jid, { econJob: key, lastPayday: Date.now() })
    return { job }
}
async function resignEconJob(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (!u.econJob) return { noJob: true }
    await saveUser(chat, jid, { econJob: null })
    return { done: true }
}
async function getJobInfo(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (!u.econJob) return null
    const job = JOBS.find(j => j.key === u.econJob)
    return { title: job.title, salary: job.salary }
}
const PAYDAY_CD = 12 * 60 * 60 * 1000
async function claimPayday(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (!u.econJob) return { noJob: true }
    const left = cooldownLeft(u.lastPayday || 0, PAYDAY_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const job = JOBS.find(j => j.key === u.econJob)
    await saveUser(chat, jid, { wallet: u.wallet + job.salary, lastPayday: Date.now() })
    return { amount: job.salary, title: job.title }
}

async function buyLotteryTicket(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (u.wallet < 200) return { insufficient: true }
    const win = Math.random() < 0.02
    const prize = win ? 200 * (Math.floor(Math.random() * 40) + 10) : 0
    await saveUser(chat, jid, { wallet: u.wallet - 200 + prize })
    return { win, prize }
}
async function scratchCard(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (u.wallet < 50) return { insufficient: true }
    const roll = Math.random()
    let prize = 0
    if (roll < 0.05) prize = 500
    else if (roll < 0.35) prize = Math.floor(Math.random() * 80) + 20
    await saveUser(chat, jid, { wallet: u.wallet - 50 + prize })
    return { prize }
}

async function placeBounty(jid, chat, target, amount) {
    const u = await ensureUser(chat, jid)
    if (isNaN(amount) || amount < 500) return { invalid: true }
    if (u.wallet < amount) return { insufficient: true }
    const key = 'bounty::' + chat + '::' + target
    const existing = (await getData(key)) || 0
    await storeData(key, existing + amount)
    await saveUser(chat, jid, { wallet: u.wallet - amount })
    return { amount, total: existing + amount }
}
async function checkBounty(chat, target) { return (await getData('bounty::' + chat + '::' + target)) || 0 }
async function claimBounty(chat, target, claimerJid) {
    const key = 'bounty::' + chat + '::' + target
    const amount = (await getData(key)) || 0
    if (amount <= 0) return 0
    await storeData(key, 0)
    await give(claimerJid, chat, amount)
    return amount
}

async function pawnItem(jid, chat, itemName) {
    const u = await ensureUser(chat, jid)
    const item = u.inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase())
    if (!item) return { notfound: true }
    const shopItem = SHOP.find(s => s.name === item.name)
    const pawnPrice = Math.floor(shopItem.price * 0.4)
    const inv = [...u.inventory]
    const idx = inv.findIndex(i => i.name === item.name)
    inv[idx] = { ...inv[idx], quantity: inv[idx].quantity - 1 }
    if (inv[idx].quantity <= 0) inv.splice(idx, 1)
    const pawned = [...(u.pawned || []), { name: item.name, price: shopItem.price, pawnPrice, expiresAt: Date.now() + 48 * 60 * 60 * 1000 }]
    await saveUser(chat, jid, { wallet: u.wallet + pawnPrice, inventory: inv, pawned })
    return { item: shopItem.name, pawnPrice }
}
async function reclaimPawn(jid, chat, itemName) {
    const u = await ensureUser(chat, jid)
    const pawned = u.pawned || []
    const idx = pawned.findIndex(p => p.name.toLowerCase() === itemName.toLowerCase())
    if (idx === -1) return { notfound: true }
    const entry = pawned[idx]
    if (Date.now() > entry.expiresAt) { await saveUser(chat, jid, { pawned: pawned.filter((_, i) => i !== idx) }); return { expired: true } }
    const buybackPrice = Math.floor(entry.pawnPrice * 1.25)
    if (u.wallet < buybackPrice) return { insufficient: true, buybackPrice }
    const inv = [...u.inventory]
    const existing = inv.find(i => i.name === entry.name)
    if (existing) existing.quantity++
    else inv.push({ name: entry.name, price: entry.price, quantity: 1 })
    await saveUser(chat, jid, { wallet: u.wallet - buybackPrice, inventory: inv, pawned: pawned.filter((_, i) => i !== idx) })
    return { item: entry.name, buybackPrice }
}

async function donate(jid, chat, amount) {
    const u = await ensureUser(chat, jid)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if (u.wallet < amount) return { insufficient: true }
    const key = 'charitypool::' + chat
    const pool = (await getData(key)) || 0
    await storeData(key, pool + amount)
    await saveUser(chat, jid, { wallet: u.wallet - amount })
    return { amount, pool: pool + amount }
}
const CHARITY_CD = 6 * 60 * 60 * 1000
async function claimCharity(jid, chat) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastCharity || 0, CHARITY_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    const key = 'charitypool::' + chat
    const pool = (await getData(key)) || 0
    if (pool <= 0) return { empty: true }
    const share = Math.min(pool, Math.floor(Math.random() * 500) + 100)
    await storeData(key, pool - share)
    await saveUser(chat, jid, { wallet: u.wallet + share, lastCharity: Date.now() })
    return { share }
}

async function proposeTrade(fromJid, toJid, chat, itemName, price) {
    const u = await ensureUser(chat, fromJid)
    const item = u.inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase())
    if (!item) return { notfound: true }
    await storeData('trade::' + chat + '::' + toJid, { from: fromJid, item: item.name, price, createdAt: Date.now() })
    return { item: item.name, price }
}
async function acceptTrade(toJid, chat) {
    const key = 'trade::' + chat + '::' + toJid
    const trade = await getData(key)
    if (!trade) return { none: true }
    if (Date.now() - trade.createdAt > 10 * 60 * 1000) { await storeData(key, null); return { expired: true } }
    const buyer = await ensureUser(chat, toJid)
    if (buyer.wallet < trade.price) return { insufficient: true }
    const seller = await ensureUser(chat, trade.from)
    const sellerItem = seller.inventory.find(i => i.name === trade.item)
    if (!sellerItem || sellerItem.quantity < 1) { await storeData(key, null); return { itemGone: true } }
    const sellerInv = [...seller.inventory]
    const sIdx = sellerInv.findIndex(i => i.name === trade.item)
    sellerInv[sIdx] = { ...sellerInv[sIdx], quantity: sellerInv[sIdx].quantity - 1 }
    if (sellerInv[sIdx].quantity <= 0) sellerInv.splice(sIdx, 1)
    await saveUser(chat, trade.from, { wallet: seller.wallet + trade.price, inventory: sellerInv })
    const buyerInv = [...buyer.inventory]
    const existing = buyerInv.find(i => i.name === trade.item)
    if (existing) existing.quantity++
    else buyerInv.push({ name: trade.item, price: sellerItem.price, quantity: 1 })
    await saveUser(chat, toJid, { wallet: buyer.wallet - trade.price, inventory: buyerInv })
    await storeData(key, null)
    return { item: trade.item, price: trade.price, from: trade.from }
}

const INSURANCE_PRICE = 5000, INSURANCE_DURATION = 24 * 60 * 60 * 1000
async function buyInsurance(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (u.wallet < INSURANCE_PRICE) return { insufficient: true }
    await saveUser(chat, jid, { wallet: u.wallet - INSURANCE_PRICE, insuranceExpires: Date.now() + INSURANCE_DURATION })
    return { expiresIn: formatCd(INSURANCE_DURATION) }
}
async function hasInsurance(jid, chat) { const u = await ensureUser(chat, jid); return (u.insuranceExpires || 0) > Date.now() }

const VAULT_WITHDRAW_CD = 6 * 60 * 60 * 1000
async function vaultDeposit(jid, chat, raw) {
    const u = await ensureUser(chat, jid)
    let amount = raw === 'all' ? u.wallet : parseInt(raw)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if (u.wallet < amount) return { insufficient: true }
    await saveUser(chat, jid, { wallet: u.wallet - amount, vault: (u.vault || 0) + amount })
    return { amount, vault: (u.vault || 0) + amount }
}
async function vaultWithdraw(jid, chat, raw) {
    const u = await ensureUser(chat, jid)
    const left = cooldownLeft(u.lastVaultWithdraw || 0, VAULT_WITHDRAW_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    let amount = raw === 'all' ? (u.vault || 0) : parseInt(raw)
    if (isNaN(amount) || amount <= 0) return { invalid: true }
    if ((u.vault || 0) < amount) return { insufficient: true }
    await saveUser(chat, jid, { wallet: u.wallet + amount, vault: (u.vault || 0) - amount, lastVaultWithdraw: Date.now() })
    return { amount }
}
async function getVaultBalance(jid, chat) { const u = await ensureUser(chat, jid); return u.vault || 0 }

async function getCreditScore(jid, chat) { const u = await ensureUser(chat, jid); return computeCreditScore(u) }

const BANKRUPT_CD = 7 * 24 * 60 * 60 * 1000
async function fileBankruptcy(jid, chat) {
    const u = await ensureUser(chat, jid)
    if (u.loan <= 0) return { noDebt: true }
    const left = cooldownLeft(u.lastBankruptcy || 0, BANKRUPT_CD)
    if (left > 0) return { cd: true, cdL: formatCd(left) }
    await saveUser(chat, jid, { loan: 0, inventory: [], bank: 0, loanDefaultCount: (u.loanDefaultCount || 0) + 1, lastBankruptcy: Date.now() })
    return { done: true }
}

module.exports = {
    ensureUser, trackPlayer,
    balance, give, deduct, deposit, withdraw, transfer,
    daily, getStreak,
    work, hunt, mine, fish,
    rob, beg, crime,
    loan, payLoan,
    slots, gamble, coinflip,
    lb, getallUsers,
    getShop, buyItem, getInventory, sellItem, useItem, giftItem,
    adminAddBalance,
    getStocks, buyStock, sellStock, getPortfolio,
    getBusinesses, buyBusiness, collectBusinessIncome, collectRent,
    getJobs, applyEconJob, resignEconJob, getJobInfo, claimPayday,
    buyLotteryTicket, scratchCard,
    placeBounty, checkBounty, claimBounty,
    pawnItem, reclaimPawn,
    donate, claimCharity,
    proposeTrade, acceptTrade,
    buyInsurance, hasInsurance,
    vaultDeposit, vaultWithdraw, getVaultBalance,
    getCreditScore, fileBankruptcy
}
