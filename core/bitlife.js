const { storeData, getData } = require('./db')
const { askAnyAI } = require('./aiservice')

const FIRST_NAMES_M = ['Alex','Sam','Jordan','Casey','Ethan','Noah','Liam','Mason','Lucas','Owen']
const FIRST_NAMES_F = ['Ava','Mia','Zoe','Ella','Grace','Chloe','Layla','Nora','Ruby','Sadie']
const LAST_NAMES = ['Reed','Carter','Bishop','Hale','Winters','Nolan','Vance','Cross','Blake','Sterling','Monroe','Fletcher']
const COUNTRIES = ['United States','United Kingdom','Nigeria','Canada','Germany','Brazil','India','Japan','South Africa','Australia']

const HIGHER_ED = {
    community: { label: 'Community College', years: 2, cost: 8000, smartsBonus: 15 },
    university: { label: 'University', years: 4, cost: 30000, smartsBonus: 25 },
    medical: { label: 'Medical School', years: 6, cost: 90000, smartsBonus: 40, requires: 'university' },
    law: { label: 'Law School', years: 3, cost: 70000, smartsBonus: 35, requires: 'university' }
}
const CAREERS = {
    none: { title: 'Unemployed', salary: 0, minSmarts: 0, minEdu: null },
    dishwasher: { title: 'Dishwasher', salary: 350, minSmarts: 3, minEdu: null },
    cashier: { title: 'Cashier', salary: 400, minSmarts: 5, minEdu: null },
    retailclerk: { title: 'Retail Clerk', salary: 450, minSmarts: 6, minEdu: null },
    barista: { title: 'Barista', salary: 500, minSmarts: 8, minEdu: null },
    deliverydriver: { title: 'Delivery Driver', salary: 600, minSmarts: 8, minEdu: null },
    carpenter: { title: 'Carpenter', salary: 950, minSmarts: 20, minEdu: null },
    mechanic: { title: 'Mechanic', salary: 900, minSmarts: 20, minEdu: null },
    plumber: { title: 'Plumber', salary: 1050, minSmarts: 22, minEdu: null },
    electrician: { title: 'Electrician', salary: 1100, minSmarts: 25, minEdu: null },
    chef: { title: 'Chef', salary: 1300, minSmarts: 30, minEdu: null },
    musician: { title: 'Musician', salary: 1200, minSmarts: 20, minEdu: null, volatile: true },
    athlete: { title: 'Professional Athlete', salary: 2000, minSmarts: 20, minEdu: null, volatile: true },
    actor: { title: 'Actor', salary: 1500, minSmarts: 25, minEdu: null, volatile: true },
    policeofficer: { title: 'Police Officer', salary: 1500, minSmarts: 35, minEdu: null },
    firefighter: { title: 'Firefighter', salary: 1600, minSmarts: 35, minEdu: null },
    paramedic: { title: 'Paramedic', salary: 1700, minSmarts: 40, minEdu: null },
    journalist: { title: 'Journalist', salary: 1800, minSmarts: 45, minEdu: 'university' },
    teacher: { title: 'Teacher', salary: 1600, minSmarts: 45, minEdu: 'university' },
    nurse: { title: 'Nurse', salary: 1900, minSmarts: 50, minEdu: 'university' },
    accountant: { title: 'Accountant', salary: 2200, minSmarts: 50, minEdu: 'university' },
    entrepreneur: { title: 'Entrepreneur', salary: 2500, minSmarts: 40, minEdu: null, volatile: true },
    architect: { title: 'Architect', salary: 3000, minSmarts: 60, minEdu: 'university' },
    engineer: { title: 'Engineer', salary: 3200, minSmarts: 65, minEdu: 'university' },
    softwaredev: { title: 'Software Developer', salary: 3500, minSmarts: 60, minEdu: 'university' },
    scientist: { title: 'Scientist', salary: 3800, minSmarts: 75, minEdu: 'university' },
    professor: { title: 'Professor', salary: 4200, minSmarts: 80, minEdu: 'university' },
    pilot: { title: 'Pilot', salary: 4500, minSmarts: 65, minEdu: 'university' },
    lawyer: { title: 'Lawyer', salary: 5000, minSmarts: 75, minEdu: 'law' },
    politician: { title: 'Politician', salary: 6000, minSmarts: 70, minEdu: 'university' },
    doctor: { title: 'Doctor', salary: 7000, minSmarts: 88, minEdu: 'medical' },
    surgeon: { title: 'Surgeon', salary: 9500, minSmarts: 92, minEdu: 'medical' },
    astronaut: { title: 'Astronaut', salary: 12000, minSmarts: 95, minEdu: 'medical' },
    ceo: { title: 'CEO', salary: 15000, minSmarts: 80, minEdu: 'university' },
    retired: { title: 'Retired', salary: 0, minSmarts: 0, minEdu: null }
}
const CAREER_LADDERS = {
    cashier: ['Cashier', 'Senior Cashier', 'Shift Supervisor', 'Assistant Store Manager', 'Store Manager'],
    retailclerk: ['Retail Clerk', 'Senior Clerk', 'Department Lead', 'Assistant Manager', 'Store Manager'],
    policeofficer: ['Police Officer', 'Senior Officer', 'Sergeant', 'Lieutenant', 'Captain', 'Police Chief'],
    firefighter: ['Firefighter', 'Senior Firefighter', 'Lieutenant', 'Captain', 'Battalion Chief', 'Fire Chief'],
    teacher: ['Teacher', 'Senior Teacher', 'Department Head', 'Vice Principal', 'Principal'],
    nurse: ['Nurse', 'Charge Nurse', 'Nurse Supervisor', 'Nurse Manager', 'Director of Nursing'],
    accountant: ['Junior Accountant', 'Accountant', 'Senior Accountant', 'Accounting Manager', 'Controller', 'CFO'],
    engineer: ['Junior Engineer', 'Engineer', 'Senior Engineer', 'Lead Engineer', 'Engineering Manager', 'VP of Engineering'],
    softwaredev: ['Junior Developer', 'Developer', 'Senior Developer', 'Tech Lead', 'Engineering Manager', 'VP of Engineering'],
    lawyer: ['Associate', 'Senior Associate', 'Junior Partner', 'Senior Partner', 'Managing Partner'],
    doctor: ['Resident', 'Attending Physician', 'Senior Physician', 'Department Head', 'Chief of Medicine']
}
const ASSETS = {
    bicycle: { label: 'Bicycle', price: 300, happiness: 5 },
    usedCar: { label: 'Used Car', price: 5000, happiness: 10 },
    newCar: { label: 'New Car', price: 25000, happiness: 20 },
    sportsCar: { label: 'Sports Car', price: 90000, happiness: 35 },
    apartment: { label: 'Apartment', price: 60000, happiness: 15 },
    house: { label: 'House', price: 200000, happiness: 30 },
    mansion: { label: 'Mansion', price: 2000000, happiness: 50 }
}
const CRIMES = {
    shoplift: { label: 'Shoplifting', minAge: 10, min: 100, max: 800, fail: 0.35, jailYears: [0, 1] },
    pickpocket: { label: 'Pickpocketing', minAge: 12, min: 200, max: 1200, fail: 0.40, jailYears: [0, 1] },
    burglary: { label: 'Burglary', minAge: 16, min: 1000, max: 5000, fail: 0.50, jailYears: [1, 3] },
    grandtheft: { label: 'Grand Theft Auto', minAge: 16, min: 3000, max: 15000, fail: 0.55, jailYears: [2, 5] },
    heist: { label: 'Armed Heist', minAge: 18, min: 8000, max: 40000, fail: 0.65, jailYears: [5, 15] }
}
const PETS = {
    dog: { label: 'Dog', price: 3000, happiness: 15 },
    cat: { label: 'Cat', price: 2000, happiness: 12 },
    parrot: { label: 'Parrot', price: 5000, happiness: 10 },
    horse: { label: 'Horse', price: 40000, happiness: 25 }
}
const INTERACTIONS = {
    talk: { label: 'Talked with', rel: 3, karma: 0 },
    praise: { label: 'Praised', rel: 5, karma: 1 },
    insult: { label: 'Insulted', rel: -10, karma: -2 },
    argue: { label: 'Argued with', rel: -12, karma: -1 },
    visit: { label: 'Visited', rel: 8, karma: 1 },
    gift: { label: 'Gave a gift to', rel: 10, karma: 2, cost: 200 },
    askmoney: { label: 'Asked for money', rel: -3, karma: 0 }
}
const SYNDICATE_RANKS = ['Associate', 'Soldier', 'Capo', 'Underboss', 'Boss']
const RANK_HITS_REQUIRED = [0, 3, 8, 15, 25]

function clamp(v) { return Math.max(0, Math.min(100, v)) }
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)] }
function decayPerson(person) { if (!person || !person.alive) return person; return { ...person, relationship: clamp((person.relationship ?? 60) - 1) } }
function makePerson(gender, minAge = 20, maxAge = 55, relationship = 60) {
    const first = gender === 'male' ? pick(FIRST_NAMES_M) : pick(FIRST_NAMES_F)
    return { name: first + ' ' + pick(LAST_NAMES), gender, age: rand(minAge, maxAge), alive: true, relationship }
}
function partnerGenderFor(life) {
    const o = (life.orientation || '').toLowerCase()
    if (o === 'gay' || o === 'lesbian') return life.gender
    if (o === 'bisexual' || o === 'pansexual' || o === 'asexual') return Math.random() < 0.5 ? 'male' : 'female'
    return life.gender === 'male' ? 'female' : 'male'
}
function currentTitle(life) {
    const ladder = CAREER_LADDERS[life.career]
    if (ladder) return ladder[life.promotionLevel || 0]
    return CAREERS[life.career]?.title || 'Unemployed'
}

async function ensureLife(jid) { return (await getData('life::' + jid)) || null }
async function saveLife(jid, patch) {
    const cur = (await ensureLife(jid)) || {}
    const updated = { ...cur, ...patch }
    await storeData('life::' + jid, updated)
    return updated
}

async function startLife(jid, opts = {}) {
    const gender = opts.gender || (Math.random() < 0.5 ? 'male' : 'female')
    let first, last
    if (opts.name) { const parts = opts.name.trim().split(/\s+/); first = parts[0]; last = parts[1] || pick(LAST_NAMES) }
    else { first = gender === 'male' ? pick(FIRST_NAMES_M) : pick(FIRST_NAMES_F); last = pick(LAST_NAMES) }
    const country = opts.country || pick(COUNTRIES)
    const city = opts.city || null
    let startingWealth
    if (opts.socioClass && ['poor', 'middle', 'wealthy'].includes(opts.socioClass)) startingWealth = opts.socioClass
    else { const wealthRoll = Math.random(); startingWealth = wealthRoll < 0.15 ? 'wealthy' : wealthRoll < 0.55 ? 'middle' : 'poor' }
    const familyMoney = startingWealth === 'wealthy' ? rand(50000, 200000) : startingWealth === 'middle' ? rand(5000, 30000) : rand(0, 2000)
    const father = makePerson('male', 22, 45, 100)
    const mother = makePerson('female', 20, 42, 100)
    const numSiblings = Math.random() < 0.5 ? 0 : rand(1, 3)
    const siblings = Array.from({ length: numSiblings }, () => makePerson(Math.random() < 0.5 ? 'male' : 'female', 0, 10, rand(40, 90)))
    const validIdentities = ['cisgender', 'non-binary', 'transgender', 'genderqueer']
    const genderIdentity = validIdentities.includes((opts.genderIdentity || '').toLowerCase()) ? opts.genderIdentity.toLowerCase() : 'cisgender'

    const life = {
        name: first + ' ' + last, gender, country, city, age: 0, alive: true,
        genderIdentity, orientation: opts.orientation || null,
        health: rand(75, 100), happiness: rand(70, 100), smarts: rand(15, 45), looks: rand(20, 80), discipline: rand(30, 70),
        karma: rand(40, 60), generosity: rand(30, 70), craziness: rand(10, 40),
        money: startingWealth === 'wealthy' ? rand(0, 500) : 0,
        familyMoney, startingWealth,
        education: { stage: 'none', gpa: 0, degree: null, inSchool: false, yearsLeft: 0, higherEd: null },
        career: 'none', yearsEmployed: 0, promotionLevel: 0, promotionsEarned: 0,
        relationshipStatus: 'single', partner: null, children: [], pets: [], friends: [], enemies: [], syndicate: null, divorceCount: 0,
        assets: [], criminalRecord: [], inPrison: false, prisonYearsLeft: 0,
        family: { father, mother, siblings, fatherInLaw: null, motherInLaw: null },
        pendingChoice: null, events: [], usedEventIndices: { child: [], teen: [], adult: [], senior: [] },
        deathAge: null, deathCause: null,
        inOrphanage: false, adopted: false, ranAway: false, kickedOut: false, will: null
    }
    await storeData('life::' + jid, life)
    return life
}
async function getLife(jid) { return ensureLife(jid) }
async function resetLife(jid) { await storeData('life::' + jid, null); return true }

const CHILD_EVENTS = [
    { text: 'learned to ride a bike.', happiness: 8, looks: 2 },
    { text: 'got in trouble for coloring on the walls.', discipline: -3, happiness: 3 },
    { text: 'made a best friend at the playground.', happiness: 10 },
    { text: 'caught chickenpox.', health: -12 },
    { text: 'won a coloring contest at school.', happiness: 8, smarts: 3 },
    { text: 'was scared of the dark for a week.', happiness: -5 },
    { text: 'ate too much candy at Halloween.', health: -5, happiness: 8 },
    { text: 'lost a tooth and got money for it.', happiness: 6, money: 20 },
    { text: 'built a blanket fort in the living room.', happiness: 9 },
    { text: 'cried during the first day of school.', happiness: -6 },
    { text: 'learned to swim at the community pool.', health: 6, happiness: 7 },
    { text: 'got picked last for a game at recess.', happiness: -7 },
    { text: 'won a spelling bee at school.', smarts: 6, happiness: 8 },
    { text: 'broke a toy and blamed a sibling.', discipline: -5 },
    { text: 'helped a lost kid find their parents.', happiness: 8, discipline: 3 },
    { text: "had a nightmare and couldn't sleep.", happiness: -4, health: -2 },
    { text: 'planted a small garden with a parent.', happiness: 7, smarts: 2 },
    { text: 'got a bad grade on a test.', smarts: -1, happiness: -4 },
    { text: 'discovered a love for drawing.', happiness: 6, smarts: 2 },
    { text: 'talked back to a teacher and got in trouble.', discipline: -6 }
]
const TEEN_EVENTS = [
    { text: 'joined the school sports team.', health: 8, happiness: 10, looks: 5 },
    { text: 'got detention for skipping class.', discipline: -8, smarts: -2 },
    { text: 'had an awkward growth spurt.', looks: -5 },
    { text: 'aced a major exam.', smarts: 10, happiness: 5 },
    { text: 'got into a fight at school.', health: -10, discipline: -10 },
    { text: 'started working a part-time job.', money: 200 },
    { text: 'was voted class favorite.', happiness: 15, looks: 5 },
    { text: "got their driver's license.", happiness: 12 },
    { text: 'went to their first school dance.', happiness: 10 },
    { text: 'stayed up too late gaming before an exam.', smarts: -3, health: -4 },
    { text: 'joined the debate team.', smarts: 7, happiness: 5 },
    { text: 'got caught cheating on a test.', discipline: -10, smarts: -3 },
    { text: 'had their heart broken for the first time.', happiness: -12 },
    { text: 'started a small side hustle reselling sneakers.', money: 300 },
    { text: 'skipped a whole day of school.', discipline: -6 },
    { text: 'won a school talent show.', happiness: 12, looks: 4 },
    { text: 'got braces put on.', looks: -6, happiness: -3 },
    { text: 'started hitting the gym seriously.', health: 10, looks: 6 },
    { text: 'got suspended for a prank gone wrong.', discipline: -12, happiness: -8 },
    { text: 'tutored a younger student for extra cash.', money: 150, smarts: 3 }
]
const ADULT_EVENTS = [
    { text: 'got a flat tire on the way to work.', happiness: -5, money: -100 },
    { text: 'received a surprise bonus at work.', money: 1000, happiness: 10 },
    { text: 'caught a bad case of the flu.', health: -15 },
    { text: 'started a new hobby.', happiness: 10 },
    { text: 'had a minor car accident.', health: -10, money: -500 },
    { text: 'reconnected with an old friend.', happiness: 12 },
    { text: 'took a relaxing vacation.', happiness: 20, money: -1500 },
    { text: 'got a promotion review at work.', happiness: 8 },
    { text: 'moved to a new apartment.', happiness: 6, money: -800 },
    { text: 'started meal-prepping to save money.', money: 150, health: 4 },
    { text: 'got into a heated argument with a coworker.', happiness: -6 },
    { text: 'adopted a stray cat that wandered onto the porch.', happiness: 9 },
    { text: 'got scammed by an online seller.', money: -400, happiness: -8 },
    { text: 'finally paid off a nagging debt.', happiness: 10 },
    { text: 'threw a small dinner party for friends.', happiness: 9, money: -200 },
    { text: 'got a speeding ticket.', money: -250, happiness: -4 },
    { text: 'started therapy sessions to manage stress.', happiness: 8 },
    { text: 'won a small raffle at a community event.', money: 300, happiness: 6 },
    { text: 'had a health scare that turned out to be nothing.', happiness: -5 },
    { text: 'picked up a weekend side gig.', money: 400 }
]
const SENIOR_EVENTS = [
    { text: 'started experiencing joint pain.', health: -10 },
    { text: 'enjoyed a quiet weekend gardening.', happiness: 10 },
    { text: 'reminisced with old friends.', happiness: 15 },
    { text: 'had a health scare at the doctor.', health: -15, happiness: -10 },
    { text: 'spoiled the grandchildren.', happiness: 20, money: -300 },
    { text: 'took up painting as a pastime.', happiness: 10 },
    { text: 'attended a class reunion.', happiness: 12 },
    { text: 'started walking every morning.', health: 6 },
    { text: 'had trouble sleeping through the night.', health: -4, happiness: -3 },
    { text: 'wrote letters to old friends.', happiness: 8 },
    { text: 'got a new pair of reading glasses.', happiness: 3 },
    { text: "attended a grandchild's graduation.", happiness: 18 },
    { text: 'started a small vegetable garden.', health: 3, happiness: 6 },
    { text: "had a fall but wasn't seriously hurt.", health: -8, happiness: -5 },
    { text: 'took up a weekly card game with neighbors.', happiness: 9 },
    { text: 'celebrated a milestone wedding anniversary.', happiness: 15 }
]
const CHOICE_EVENTS = [
    { type: 'road_encounter', minAge: 16, text: 'ran into someone charming while out and about. They asked you out.' },
    { type: 'drunk_night', minAge: 18, text: 'had way too much to drink at a party.' },
    { type: 'job_offer', minAge: 18, text: 'was approached with an unexpected job offer.' },
    { type: 'street_fight', minAge: 14, text: 'was confronted by someone looking for trouble.' }
]

function eventsForAge(age) {
    if (age <= 10) return { pool: CHILD_EVENTS, key: 'child' }
    if (age <= 17) return { pool: TEEN_EVENTS, key: 'teen' }
    if (age <= 64) return { pool: ADULT_EVENTS, key: 'adult' }
    return { pool: SENIOR_EVENTS, key: 'senior' }
}
function pickUnused(pool, usedIndices) {
    const available = pool.map((_, i) => i).filter(i => !usedIndices.includes(i))
    const poolToUse = available.length ? available : pool.map((_, i) => i)
    const idx = poolToUse[Math.floor(Math.random() * poolToUse.length)]
    return { event: pool[idx], idx, resetHappened: !available.length }
}
function advanceSchool(age) {
    if (age === 5) return { stage: 'elementary', inSchool: true, yearsLeft: 6 }
    if (age === 11) return { stage: 'middle', inSchool: true, yearsLeft: 3 }
    if (age === 14) return { stage: 'high', inSchool: true, yearsLeft: 4 }
    return null
}
async function generateAiEvent(life) {
    try {
        const recentEvents = (life.events || []).slice(-6).join(' | ') || 'none yet'
        const prompt = 'Generate one random life event for a text life-sim game. Character: ' + life.name +
            ', age ' + life.age + ' turning ' + (life.age + 1) + ', ' + life.gender + ', health ' + life.health +
            '%, happiness ' + life.happiness + '%, smarts ' + life.smarts + '%, looks ' + life.looks + '%. Country: ' + life.country +
            '. Recent events, do not repeat these: ' + recentEvents +
            '. Reply with ONLY one line, this exact format, no explanation: TEXT|health:N|happiness:N|smarts:N|looks:N|discipline:N|money:N ' +
            '(each stat delta is an integer -15 to 15, money is a rupee delta -1000 to 1000, omit any stat with no change, TEXT is one short sentence in second-person past tense like "made a new friend at work.")'
        const out = await askAnyAI(prompt)
        if (!out) return null
        const [text, ...statParts] = out.trim().split('|')
        if (!text || text.length < 5 || text.length > 200) return null
        const event = { text: text.trim() }
        for (const part of statParts) {
            const [k, v] = part.split(':')
            const num = parseInt(v)
            if (['health', 'happiness', 'smarts', 'looks', 'discipline', 'money'].includes(k?.trim()) && !isNaN(num)) event[k.trim()] = Math.max(-1000, Math.min(1000, num))
        }
        return event
    } catch (e) { console.log('[bitlife] AI event generation failed:', e.message); return null }
}

async function ageUp(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.alive) return { dead: true }
    if (life.pendingChoice) return { pendingChoice: true, event: life.events[life.events.length - 1] }
    if (life.inPrison) return processPrisonYear(jid, life)

    const newAge = life.age + 1
    let health = life.health, happiness = life.happiness, smarts = life.smarts
    let looks = life.looks, discipline = life.discipline, money = life.money
    let karma = life.karma ?? 50, generosity = life.generosity ?? 50, craziness = life.craziness ?? 20
    let career = life.career, promotionLevel = life.promotionLevel || 0, promotionsEarned = life.promotionsEarned || 0
    let extraNote = null

    let education = { ...life.education }
    const newStage = advanceSchool(newAge)
    if (newStage) education = { ...education, ...newStage }
    if (education.inSchool && newAge > 5) {
        education.yearsLeft = Math.max(0, education.yearsLeft - 1)
        smarts = clamp(smarts + rand(2, 6))
        education.gpa = Math.min(4, Math.max(0, education.gpa + (Math.random() - 0.4) * 0.3))
        if (education.yearsLeft === 0 && education.stage === 'high') { education.inSchool = false; education.degree = 'high_school' }
    }
    if (education.higherEd?.inProgress) {
        const he = { ...education.higherEd }
        he.yearsLeft = Math.max(0, he.yearsLeft - 1)
        smarts = clamp(smarts + rand(3, 7))
        if (he.yearsLeft === 0) { education.degree = he.key; he.inProgress = false }
        education.higherEd = he
    }

    let family = { ...life.family }
    let parentInheritance = 0, parentInheritanceNote = null
    for (const k of ['father', 'mother']) {
        if (family[k]?.alive) {
            let updated = decayPerson({ ...family[k], age: family[k].age + 1 })
            const dc = updated.age > 70 ? (updated.age - 70) * 0.02 : 0
            if (Math.random() < dc) {
                updated = { ...updated, alive: false }
                if ((updated.relationship ?? 60) >= 50) { parentInheritance += rand(500, 5000); parentInheritanceNote = updated.name + "'s will included you." }
                else parentInheritanceNote = 'You were left out of ' + updated.name + "'s will."
            }
            family[k] = updated
        }
       }
    money += parentInheritance
    family.siblings = (family.siblings || []).map(s => s.alive ? decayPerson({ ...s, age: s.age + 1 }) : s)
    if (family.fatherInLaw) family.fatherInLaw = decayPerson({ ...family.fatherInLaw, age: family.fatherInLaw.age + 1 })
    if (family.motherInLaw) family.motherInLaw = decayPerson({ ...family.motherInLaw, age: family.motherInLaw.age + 1 })
    const friends = (life.friends || []).map(f => f.alive ? decayPerson({ ...f, age: f.age + 1 }) : f)

    let inOrphanage = life.inOrphanage || false
    if (!family.father?.alive && !family.mother?.alive && newAge < 18 && !life.adopted && !inOrphanage) inOrphanage = true

    let kickedOut = life.kickedOut || false
    const justKickedOut = newAge === 18 && !kickedOut && !inOrphanage && (((family.father?.relationship ?? 60) + (family.mother?.relationship ?? 60)) / 2) < 20
    if (justKickedOut) kickedOut = true

    const usedEventIndices = life.usedEventIndices || { child: [], teen: [], adult: [], senior: [] }
    let useChoice = newAge >= 14 && Math.random() < 0.12 && !justKickedOut
    let event, pendingChoice = null

    if (justKickedOut) {
        event = { text: 'Your relationship with your parents was so poor they kicked you out at 18. You are on your own now.', happiness: -15 }
    } else if (useChoice) {
        const candidates = CHOICE_EVENTS.filter(e => newAge >= e.minAge)
        event = pick(candidates)
        pendingChoice = { type: event.type, resolved: false }
    } else {
        let aiEvent = null
        if (Math.random() < 0.5) aiEvent = await generateAiEvent(life)
        if (aiEvent) event = aiEvent
        else {
            const { pool, key } = eventsForAge(newAge)
            const { event: chosen, idx, resetHappened } = pickUnused(pool, usedEventIndices[key] || [])
            event = chosen
            usedEventIndices[key] = resetHappened ? [idx] : [...(usedEventIndices[key] || []), idx]
        }
    }
    if (!pendingChoice) {
        health = clamp(health + (event.health || 0))
        happiness = clamp(happiness + (event.happiness || 0))
        smarts = clamp(smarts + (event.smarts || 0))
        looks = clamp(looks + (event.looks || 0))
        discipline = clamp(discipline + (event.discipline || 0))
        money += event.money || 0
    }
    if (newAge > 60) health = clamp(health - rand(0, 3))
    if (newAge > 40) looks = clamp(looks - rand(0, 1))

    let salary = 0
    let yearsEmployed = life.yearsEmployed
    if (newAge >= 18 && career !== 'none' && career !== 'retired') {
        const c = CAREERS[career]
        const ladder = CAREER_LADDERS[career]
        const multiplier = 1 + promotionLevel * 0.35
        salary = c.volatile ? Math.floor(c.salary * 12 * rand(50, 150) / 100) : Math.floor(c.salary * 12 * multiplier)
        money += salary
        yearsEmployed++

        const fireChance = Math.max(0.005, (0.03 - discipline / 4000) + (craziness / 3000))
        if (Math.random() < fireChance) {
            extraNote = 'Got fired from your job as ' + (ladder ? ladder[promotionLevel] : c.title) + '.'
            career = 'none'; promotionLevel = 0; yearsEmployed = 0
        } else if (ladder && promotionLevel < ladder.length - 1) {
            const promoChance = 0.08 + (smarts / 500) + (discipline / 500)
            if (Math.random() < promoChance) {
                promotionLevel++
                promotionsEarned++
                extraNote = 'Got promoted to ' + ladder[promotionLevel] + ' at work!'
            }
        }
    }

    if ((life.enemies || []).length > 0 && Math.random() < 0.1) {
        const enemy = pick(life.enemies)
        happiness = clamp(happiness - rand(3, 10))
        extraNote = (extraNote ? extraNote + ' ' : '') + enemy.name + ' spread a rumor about you.'
    }

    let partner = life.partner
    if (partner?.alive) {
        partner = decayPerson({ ...partner, age: partner.age + 1 })
        const dc = partner.age > 75 ? (partner.age - 75) * 0.02 : 0
        if (Math.random() < dc) partner = { ...partner, alive: false }
    }
    if (life.relationshipStatus === 'married' && family.fatherInLaw && family.motherInLaw) {
        const inLawAvg = ((family.fatherInLaw.relationship ?? 60) + (family.motherInLaw.relationship ?? 60)) / 2
        if (inLawAvg < 20 && Math.random() < 0.3) happiness = clamp(happiness - 8)
    }
    const children = (life.children || []).map(c => c.alive ? decayPerson({ ...c, age: c.age + 1 }) : c)

    let alive = true, deathCause = null
    const baseDeathChance = health <= 0 ? 1 : newAge > 70 ? (newAge - 70) * 0.025 : newAge > 50 ? 0.002 : 0.0005
    if (Math.random() < baseDeathChance) { alive = false; deathCause = health <= 0 ? 'declining health' : pick(['natural causes', 'a sudden illness', 'old age']) }

    let eventText = parentInheritanceNote ? event.text + ' ' + parentInheritanceNote : event.text
    if (extraNote) eventText += ' ' + extraNote

    const updated = await saveLife(jid, {
        age: newAge, health, happiness, smarts, looks, discipline, money, karma, generosity, craziness,
        career, promotionLevel, promotionsEarned, yearsEmployed,
        education, family, partner, children, friends, usedEventIndices,
        inOrphanage, kickedOut,
        alive, deathAge: alive ? null : newAge, deathCause, pendingChoice,
        events: [...(life.events || []).slice(-6), eventText]
    })

    return { life: updated, event: eventText, salary, alive, deathCause, pendingChoice }
}
async function processPrisonYear(jid, life) {
    const newAge = life.age + 1
    const prisonYearsLeft = Math.max(0, life.prisonYearsLeft - 1)
    const inPrison = prisonYearsLeft > 0
    const health = clamp(life.health - rand(2, 8))
    const happiness = clamp(life.happiness - rand(5, 12))
    const updated = await saveLife(jid, { age: newAge, prisonYearsLeft, inPrison, health, happiness })
    return { life: updated, event: inPrison ? 'Another year behind bars. ' + prisonYearsLeft + ' left.' : 'Released from prison.', alive: true, prisonRelease: !inPrison }
}

async function respondToEvent(jid, choice) {
    const life = await ensureLife(jid)
    if (!life?.pendingChoice) return { noPending: true }
    const c = life.pendingChoice
    const yes = ['yes', 'y', 'ts', 'do it', 'sure'].includes((choice || '').toLowerCase().trim())

    if (c.type === 'road_encounter') {
        if (!yes) { await saveLife(jid, { pendingChoice: null }); return { outcome: 'You kept walking. No harm done.' } }
        const compatible = Math.random() < 0.55
        if (compatible && life.relationshipStatus === 'single') {
            const partner = makePerson(partnerGenderFor(life), Math.max(16, life.age - 3), life.age + 3, 50)
            await saveLife(jid, { pendingChoice: null, partner, relationshipStatus: 'dating', happiness: clamp(life.happiness + 15) })
            return { outcome: 'You hit it off with ' + partner.name + ' and started dating.' }
        }
        await saveLife(jid, { pendingChoice: null, happiness: clamp(life.happiness - 5) })
        return { outcome: 'Turned out you had nothing in common.' }
    }
    if (c.type === 'drunk_night') {
        await saveLife(jid, { pendingChoice: null })
        if (!yes) return { outcome: 'You called it a night early. Smart move.' }
        const roll = Math.random()
        if (roll < 0.2) { await saveLife(jid, { happiness: clamp(life.happiness - 10), health: clamp(life.health - 15) }); return { outcome: 'Woke up with a splitting headache. Rough morning.' } }
        if (roll < 0.35 && life.relationshipStatus === 'single') { await saveLife(jid, { relationshipStatus: 'complicated', happiness: clamp(life.happiness - 5) }); return { outcome: "Woke up next to someone you barely know. It's complicated now." } }
        return { outcome: 'Just a wild night out — no real consequences.' }
    }
    if (c.type === 'job_offer') {
        await saveLife(jid, { pendingChoice: null })
        if (!yes) return { outcome: 'You passed on the offer.' }
        const bonus = rand(500, 3000)
        await saveLife(jid, { money: life.money + bonus })
        return { outcome: 'Took the gig — earned an extra ₹' + bonus.toLocaleString() + '.' }
    }
    if (c.type === 'street_fight') {
        await saveLife(jid, { pendingChoice: null })
        if (!yes) { await saveLife(jid, { happiness: clamp(life.happiness - 5) }); return { outcome: 'You walked away. Bruised ego, nothing else.' } }
        const win = Math.random() < (0.4 + life.discipline / 250)
        if (win) { await saveLife(jid, { happiness: clamp(life.happiness + 10), discipline: clamp(life.discipline + 5) }); return { outcome: 'You held your ground and won the fight.' } }
        await saveLife(jid, { health: clamp(life.health - 20), happiness: clamp(life.happiness - 15) })
        return { outcome: 'Took a beating. That was a mistake.' }
    }
    await saveLife(jid, { pendingChoice: null })
    return { outcome: 'Moved on.' }
}

function resolveFamilyTarget(life, targetKey) {
    const key = (targetKey || '').toLowerCase().trim().replace(/[\s-]/g, '')
    if (key === 'father' || key === 'dad') return { path: 'father', person: life.family.father }
    if (key === 'mother' || key === 'mom') return { path: 'mother', person: life.family.mother }
    if (key === 'partner' || key === 'spouse') return { path: 'partner', person: life.partner }
    if (key === 'fatherinlaw') return { path: 'fatherInLaw', person: life.family.fatherInLaw }
    if (key === 'motherinlaw') return { path: 'motherInLaw', person: life.family.motherInLaw }
    const sibIdx = life.family.siblings.findIndex(s => s.name.toLowerCase().replace(/\s/g, '').includes(key))
    if (sibIdx !== -1) return { path: 'sibling:' + sibIdx, person: life.family.siblings[sibIdx] }
    const childIdx = (life.children || []).findIndex(c => c.name.toLowerCase().replace(/\s/g, '').includes(key))
    if (childIdx !== -1) return { path: 'child:' + childIdx, person: life.children[childIdx] }
    return null
}
async function applyFamilyDelta(jid, life, resolved, relDelta, moneyDelta = 0) {
    const { path, person } = resolved
    const newRel = clamp((person.relationship ?? 60) + relDelta)
    let patch = { money: life.money + moneyDelta }
    if (path === 'father') patch.family = { ...life.family, father: { ...person, relationship: newRel } }
    else if (path === 'mother') patch.family = { ...life.family, mother: { ...person, relationship: newRel } }
    else if (path === 'partner') patch.partner = { ...person, relationship: newRel }
    else if (path === 'fatherInLaw') patch.family = { ...life.family, fatherInLaw: { ...person, relationship: newRel } }
    else if (path === 'motherInLaw') patch.family = { ...life.family, motherInLaw: { ...person, relationship: newRel } }
    else if (path.startsWith('sibling:')) { const i = parseInt(path.split(':')[1]); const sibs = [...life.family.siblings]; sibs[i] = { ...person, relationship: newRel }; patch.family = { ...life.family, siblings: sibs } }
    else if (path.startsWith('child:')) { const i = parseInt(path.split(':')[1]); const kids = [...life.children]; kids[i] = { ...person, relationship: newRel }; patch.children = kids }
    return saveLife(jid, patch)
}
async function familyInteractWith(jid, targetKey, actionKey) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const resolved = resolveFamilyTarget(life, targetKey)
    if (!resolved || !resolved.person) return { notfound: true }
    if (!resolved.person.alive) return { deceased: true }
    const action = INTERACTIONS[actionKey]
    if (!action) return { invalidAction: true, options: Object.keys(INTERACTIONS) }

    if (actionKey === 'askmoney') {
        const rel = resolved.person.relationship ?? 60
        const willGive = Math.random() * 100 < rel
        if (willGive) { const amount = rand(50, 500); await applyFamilyDelta(jid, life, resolved, -3, amount); return { given: true, amount, relDelta: -3 } }
        await applyFamilyDelta(jid, life, resolved, -5, 0)
        return { given: false, relDelta: -5 }
    }
    if (action.cost) {
        if (life.money < action.cost) return { insufficient: true, cost: action.cost }
        const genBonus = Math.floor((life.generosity || 50) / 20)
        await applyFamilyDelta(jid, life, resolved, action.rel + genBonus, -action.cost)
        await saveLife(jid, { generosity: clamp((life.generosity || 50) + 2), karma: clamp((life.karma || 50) + action.karma) })
        return { label: action.label, target: resolved.person.name, relDelta: action.rel + genBonus }
    }
    await applyFamilyDelta(jid, life, resolved, action.rel, 0)
    if (action.karma) await saveLife(jid, { karma: clamp((life.karma || 50) + action.karma) })
    return { label: action.label, target: resolved.person.name, relDelta: action.rel }
}

async function enrollHigherEd(jid, key) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const program = HIGHER_ED[key]
    if (!program) return { notfound: true, options: Object.keys(HIGHER_ED) }
    if (life.education.stage !== 'high' || life.education.inSchool) return { needHighSchool: true }
    if (life.education.degree !== 'high_school' && !life.education.higherEd) return { needHighSchoolDegree: true }
    if (program.requires && life.education.degree !== program.requires) return { needsPrereq: true, prereq: program.requires }
    if (life.money + life.familyMoney < program.cost) return { tooExpensive: true, cost: program.cost }
    const moneyLeft = life.money - program.cost
    await saveLife(jid, {
        money: moneyLeft < 0 ? 0 : moneyLeft,
        familyMoney: moneyLeft < 0 ? life.familyMoney + moneyLeft : life.familyMoney,
        education: { ...life.education, higherEd: { key, inProgress: true, yearsLeft: program.years } }
    })
    return { program }
}
async function applyJob(jid, careerKey) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.alive) return { dead: true }
    if (life.age < 16) return { tooYoung: true }
    const career = CAREERS[careerKey]
    if (!career) return { notfound: true, options: Object.keys(CAREERS).filter(k => k !== 'none' && k !== 'retired') }
    if (life.smarts < career.minSmarts) return { notSmart: true, required: career.minSmarts }
    if (career.minEdu && life.education.degree !== career.minEdu) return { needsDegree: true, degree: career.minEdu }
    await saveLife(jid, { career: careerKey, yearsEmployed: 0, promotionLevel: 0 })
    return { career }
}
async function quitJob(jid) { const life = await ensureLife(jid); if (!life) return { noLife: true }; await saveLife(jid, { career: 'none', yearsEmployed: 0, promotionLevel: 0 }); return { quit: true } }
async function buyAsset(jid, key) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const asset = ASSETS[key]
    if (!asset) return { notfound: true, options: Object.keys(ASSETS) }
    if (life.money < asset.price) return { insufficient: true }
    await saveLife(jid, { money: life.money - asset.price, happiness: clamp(life.happiness + asset.happiness), assets: [...life.assets, { key, label: asset.label, boughtAtAge: life.age }] })
    return { asset }
}
async function sellAsset(jid, key) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const idx = life.assets.findIndex(a => a.key === key)
    if (idx === -1) return { notfound: true }
    const asset = ASSETS[key]
    const sellPrice = Math.floor(asset.price * 0.5)
    const assets = [...life.assets]; assets.splice(idx, 1)
    await saveLife(jid, { money: life.money + sellPrice, assets })
    return { sellPrice }
}
async function commitCrime(jid, crimeKey) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.inPrison) return { inPrison: true }
    const crime = CRIMES[crimeKey]
    if (!crime) return { notfound: true, options: Object.keys(CRIMES) }
    if (life.age < crime.minAge) return { tooYoung: true, required: crime.minAge }
    const caught = Math.random() < crime.fail
    const karma = clamp((life.karma ?? 50) - rand(2, 8))
    const craziness = clamp((life.craziness ?? 20) + rand(1, 5))
    if (!caught) {
        const amount = rand(crime.min, crime.max)
        await saveLife(jid, { money: life.money + amount, karma, craziness, criminalRecord: [...life.criminalRecord, { crime: crime.label, age: life.age, caught: false }] })
        return { success: true, amount }
    }
    const jailYears = rand(crime.jailYears[0], crime.jailYears[1])
    if (jailYears === 0) {
        const fine = Math.floor(crime.max * 0.3)
        await saveLife(jid, { money: Math.max(0, life.money - fine), karma, craziness, criminalRecord: [...life.criminalRecord, { crime: crime.label, age: life.age, caught: true, jailYears: 0 }] })
        return { success: false, fine, jailYears: 0 }
    }
    await saveLife(jid, { inPrison: true, prisonYearsLeft: jailYears, karma, craziness, criminalRecord: [...life.criminalRecord, { crime: crime.label, age: life.age, caught: true, jailYears }] })
    return { success: false, jailYears }
}
async function dateSomeone(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.relationshipStatus === 'married') return { alreadyMarried: true }
    if (life.age < 16) return { tooYoung: true }
    const success = Math.random() < 0.5
    if (!success) { await saveLife(jid, { happiness: clamp(life.happiness - 5) }); return { rejected: true } }
    const partner = makePerson(partnerGenderFor(life), Math.max(16, life.age - 4), life.age + 4, 50)
    await saveLife(jid, { relationshipStatus: 'dating', partner, happiness: clamp(life.happiness + 10) })
    return { success: true, partner }
}
async function propose(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.relationshipStatus !== 'dating') return { notDating: true }
    if (life.money < 2000) return { tooBroke: true }
    const accepted = Math.random() < 0.7
    if (!accepted) { await saveLife(jid, { relationshipStatus: 'single', partner: null, happiness: clamp(life.happiness - 20) }); return { rejected: true } }
    const fatherInLaw = makePerson('male', 45, 70, 60)
    const motherInLaw = makePerson('female', 43, 68, 60)
    await saveLife(jid, { relationshipStatus: 'married', money: life.money - 2000, happiness: clamp(life.happiness + 25), family: { ...life.family, fatherInLaw, motherInLaw } })
    return { accepted: true, partner: life.partner }
}
async function divorce(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.relationshipStatus !== 'married') return { notMarried: true }
    const split = Math.floor(life.money * 0.5)
    await saveLife(jid, { relationshipStatus: 'single', partner: null, money: life.money - split, happiness: clamp(life.happiness - 15), family: { ...life.family, fatherInLaw: null, motherInLaw: null }, divorceCount: (life.divorceCount || 0) + 1 })
    return { split }
}
async function breakup(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.relationshipStatus !== 'dating' && life.relationshipStatus !== 'complicated') return { notInRelationship: true }
    await saveLife(jid, { relationshipStatus: 'single', partner: null, happiness: clamp(life.happiness - 8) })
    return { done: true }
}
async function haveChild(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!['married', 'dating'].includes(life.relationshipStatus)) return { needsPartner: true }
    if (life.age < 18) return { tooYoung: true }
    const child = { ...makePerson(Math.random() < 0.5 ? 'male' : 'female', 0, 0, 100) }
    await saveLife(jid, { children: [...life.children, child], happiness: clamp(life.happiness + 15), money: life.money - 500 })
    return { child }
}
async function goToGym(jid) { const life = await ensureLife(jid); if (!life) return { noLife: true }; if (life.money < 50) return { insufficient: true }; await saveLife(jid, { health: clamp(life.health + 10), looks: clamp(life.looks + 5), money: life.money - 50 }); return { done: true } }
async function seeDoctor(jid) { const life = await ensureLife(jid); if (!life) return { noLife: true }; if (life.money < 200) return { insufficient: true }; await saveLife(jid, { health: clamp(life.health + 20), money: life.money - 200 }); return { done: true } }
async function studyExtra(jid) { const life = await ensureLife(jid); if (!life) return { noLife: true }; await saveLife(jid, { smarts: clamp(life.smarts + 5), happiness: clamp(life.happiness - 3) }); return { done: true } }
async function partyNight(jid) { const life = await ensureLife(jid); if (!life) return { noLife: true }; if (life.money < 100) return { insufficient: true }; await saveLife(jid, { happiness: clamp(life.happiness + 15), health: clamp(life.health - 5), money: life.money - 100 }); return { done: true } }
async function buyPet(jid, key) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const pet = PETS[key]
    if (!pet) return { notfound: true, options: Object.keys(PETS) }
    if (life.money < pet.price) return { insufficient: true }
    await saveLife(jid, { money: life.money - pet.price, happiness: clamp(life.happiness + pet.happiness), pets: [...(life.pets || []), { key, label: pet.label, gotAtAge: life.age }] })
    return { pet }
}
async function goOnVacation(jid, destination) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const cost = 2000
    if (life.money < cost) return { insufficient: true, cost }
    const bonus = rand(10, 20)
    await saveLife(jid, { money: life.money - cost, happiness: clamp(life.happiness + bonus) })
    return { destination: destination || 'somewhere nice', bonus }
}
async function retire(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.age < 55) return { tooYoung: true, required: 55 }
    if (life.career === 'none' || life.career === 'retired') return { noCareer: true }
    const career = CAREERS[life.career]
    const multiplier = 1 + (life.promotionLevel || 0) * 0.35
    const pension = Math.floor(career.salary * 12 * multiplier * Math.min(life.yearsEmployed, 20) * 0.5)
    await saveLife(jid, { career: 'retired', yearsEmployed: 0, promotionLevel: 0, money: life.money + pension, happiness: clamp(life.happiness + 20) })
    return { pension }
}

async function attemptAdoption(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.inOrphanage) return { notInOrphanage: true }
    const success = Math.random() < 0.4
    if (!success) return { rejected: true }
    const newFather = makePerson('male', 25, 50, 65)
    const newMother = makePerson('female', 23, 48, 65)
    const newLast = pick(LAST_NAMES)
    const newName = life.name.split(' ')[0] + ' ' + newLast
    await saveLife(jid, { name: newName, inOrphanage: false, adopted: true, family: { ...life.family, father: newFather, mother: newMother }, happiness: clamp(life.happiness + 15) })
    return { success: true, father: newFather, mother: newMother, name: newName }
}
async function runAwayFromOrphanage(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.inOrphanage) return { notInOrphanage: true }
    await saveLife(jid, { inOrphanage: false, ranAway: true, happiness: clamp(life.happiness - 10), health: clamp(life.health - 5), discipline: clamp(life.discipline - 5) })
    return { done: true }
}

function getRibbons(life) {
    const ribbons = []
    if ((life.money || 0) >= 1000000) ribbons.push({ name: 'Rich', desc: 'Accumulated over ₹1,000,000' })
    if ((life.smarts || 0) >= 90) ribbons.push({ name: 'Genius', desc: 'Reached 90+ smarts' })
    if ((life.looks || 0) >= 90) ribbons.push({ name: 'Stunning', desc: 'Reached 90+ looks' })
    if ((life.karma ?? 50) >= 85) ribbons.push({ name: 'Saint', desc: 'Kept karma above 85' })
    if ((life.karma ?? 50) <= 15) ribbons.push({ name: 'Cunning', desc: 'Let karma sink below 15' })
    const livingKids = (life.children || []).filter(c => c.alive).length
    const famPeople = [life.family?.father, life.family?.mother, ...(life.family?.siblings || [])].filter(p => p?.alive)
    const famAvg = famPeople.length ? famPeople.reduce((s, p) => s + (p.relationship ?? 60), 0) / famPeople.length : 0
    if (livingKids >= 2 && famAvg >= 75) ribbons.push({ name: 'Family Guy', desc: '2+ children and strong family bonds' })
    if ((life.criminalRecord || []).length >= 10) ribbons.push({ name: 'Deadly', desc: 'Committed 10+ crimes' })
    if ((life.criminalRecord || []).some(c => c.jailYears >= 5)) ribbons.push({ name: 'Ex-Con', desc: 'Served serious prison time' })
    if (life.syndicate && life.syndicate.rank >= 4) ribbons.push({ name: 'Boss', desc: 'Rose to the top of a crime syndicate' })
    if ((life.divorceCount || 0) >= 2) ribbons.push({ name: 'Heartbreaker', desc: '2+ divorces' })
    if ((life.promotionsEarned || 0) >= 3) ribbons.push({ name: 'Climber', desc: '3+ career promotions' })
    if (life.deathAge >= 90) ribbons.push({ name: 'Long Life', desc: 'Lived to 90 or beyond' })
    return ribbons
}

async function setWill(jid, heirName, charityPercent) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const pct = isNaN(charityPercent) ? 0 : Math.max(0, Math.min(100, charityPercent))
    await saveLife(jid, { will: { heirName: heirName || null, charityPercent: pct } })
    return { heirName, charityPercent: pct }
}
function defaultEducationForAge(age) {
    if (age < 5) return { stage: 'none', gpa: 0, degree: null, inSchool: false, yearsLeft: 0, higherEd: null }
    if (age < 11) return { stage: 'elementary', gpa: 3, degree: null, inSchool: true, yearsLeft: 11 - age, higherEd: null }
    if (age < 14) return { stage: 'middle', gpa: 3, degree: null, inSchool: true, yearsLeft: 14 - age, higherEd: null }
    if (age < 18) return { stage: 'high', gpa: 3, degree: null, inSchool: true, yearsLeft: 18 - age, higherEd: null }
    return { stage: 'high', gpa: 3, degree: 'high_school', inSchool: false, yearsLeft: 0, higherEd: null }
}
function getObituary(life) {
    const livingChildren = (life.children || []).filter(c => c.alive)
    return { name: life.name, age: life.deathAge, cause: life.deathCause, netWorth: life.money, livingChildren: livingChildren.map(c => c.name), ribbons: getRibbons(life) }
}
async function chooseHeir(jid, childName) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.alive) return { stillAlive: true }
    const livingChildren = (life.children || []).filter(c => c.alive)
    if (!livingChildren.length) return { noHeirs: true }
    const target = childName ? livingChildren.find(c => c.name.toLowerCase().includes(childName.toLowerCase())) : livingChildren[0]
    if (!target) return { notfound: true, options: livingChildren.map(c => c.name) }

    const will = life.will || {}
    let inheritance = 0
    if (will.heirName && target.name.toLowerCase().includes(will.heirName.toLowerCase())) {
        const charityCut = Math.floor((life.money || 0) * ((will.charityPercent || 0) / 100))
        inheritance = (life.money || 0) - charityCut
    } else if (!will.heirName) {
        inheritance = Math.floor((life.money || 0) / livingChildren.length)
    }

    const siblings = livingChildren.filter(c => c.name !== target.name).map(c => ({ ...c, relationship: 60 }))
    const newLife = {
        name: target.name, gender: target.gender, country: life.country, city: life.city, age: target.age, alive: true,
        genderIdentity: target.gender, orientation: null,
        health: rand(70, 100), happiness: rand(60, 90), smarts: rand(20, 60), looks: rand(30, 80), discipline: rand(30, 70),
        karma: 50, generosity: 50, craziness: rand(10, 40),
        money: inheritance, familyMoney: 0, startingWealth: inheritance > 20000 ? 'wealthy' : inheritance > 2000 ? 'middle' : 'poor',
        education: defaultEducationForAge(target.age),
        career: 'none', yearsEmployed: 0, promotionLevel: 0, promotionsEarned: 0,
        relationshipStatus: 'single', partner: null, children: [], pets: [], friends: [], enemies: [], syndicate: null, divorceCount: 0,
        assets: [], criminalRecord: [], inPrison: false, prisonYearsLeft: 0,
        family: {
            father: { name: life.name, gender: life.gender, age: life.deathAge, alive: false, relationship: 80 },
            mother: life.partner && life.partner.alive ? { ...life.partner, relationship: 70 } : makePerson(life.gender === 'male' ? 'female' : 'male', 20, 42, 60),
            siblings, fatherInLaw: null, motherInLaw: null
        },
        pendingChoice: null, events: ['inherited a life following ' + life.name + "'s passing."], usedEventIndices: { child: [], teen: [], adult: [], senior: [] },
        deathAge: null, deathCause: null, inOrphanage: false, adopted: false, ranAway: false, kickedOut: false, will: null
    }
    await storeData('life::' + jid, newLife)
    return { newLife, inheritance }
}

async function joinSyndicate(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (life.age < 18) return { tooYoung: true }
    if (life.syndicate) return { alreadyIn: true }
    if (!life.criminalRecord || !life.criminalRecord.length) return { needsRecord: true }
    const acceptChance = 0.3 + ((50 - (life.karma ?? 50)) / 150) + ((life.craziness ?? 20) / 200)
    if (Math.random() > acceptChance) return { rejected: true }
    await saveLife(jid, { syndicate: { rank: 0, hits: 0, joinedAtAge: life.age } })
    return { joined: true }
}
async function leaveSyndicate(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.syndicate) return { notIn: true }
    const buyout = Math.floor(life.money * 0.2)
    await saveLife(jid, { syndicate: null, money: Math.max(0, life.money - buyout) })
    return { left: true, buyout }
}
async function doHit(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.syndicate) return { notIn: true }
    if (life.inPrison) return { inPrison: true }
    const fail = Math.max(0.15, 0.55 - (life.syndicate.rank * 0.07))
    const caught = Math.random() < fail
    const karma = clamp((life.karma ?? 50) - rand(5, 15))
    if (!caught) {
        const payout = rand(3000, 6000) * (life.syndicate.rank + 1)
        const hits = life.syndicate.hits + 1
        await saveLife(jid, { money: life.money + payout, karma, syndicate: { ...life.syndicate, hits } })
        return { success: true, payout, hits }
    }
    const jailYears = rand(3, 10)
    await saveLife(jid, { inPrison: true, prisonYearsLeft: jailYears, karma, criminalRecord: [...life.criminalRecord, { crime: 'Contract Hit', age: life.age, caught: true, jailYears }] })
    return { success: false, jailYears }
}
async function rankUpSyndicate(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.syndicate) return { notIn: true }
    const nextRank = life.syndicate.rank + 1
    if (nextRank >= SYNDICATE_RANKS.length) return { maxRank: true }
    if (life.syndicate.hits < RANK_HITS_REQUIRED[nextRank]) return { notEnoughHits: true, needed: RANK_HITS_REQUIRED[nextRank], has: life.syndicate.hits }
    await saveLife(jid, { syndicate: { ...life.syndicate, rank: nextRank } })
    return { newRank: SYNDICATE_RANKS[nextRank] }
}
async function attemptEscape(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    if (!life.inPrison) return { notInPrison: true }
    const successChance = 0.15 + ((life.craziness ?? 20) / 300) + ((life.discipline ?? 50) / 500)
    if (Math.random() < successChance) {
        await saveLife(jid, { inPrison: false, prisonYearsLeft: 0, criminalRecord: [...life.criminalRecord, { crime: 'Prison Escape', age: life.age, caught: false }] })
        return { success: true }
    }
    const addedYears = rand(2, 6)
    await saveLife(jid, { prisonYearsLeft: life.prisonYearsLeft + addedYears })
    return { success: false, addedYears }
}

async function makeFriend(jid) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const friends = life.friends || []
    if (friends.length >= 10) return { tooMany: true }
    const friend = makePerson(Math.random() < 0.5 ? 'male' : 'female', Math.max(0, life.age - 3), life.age + 3, 55)
    await saveLife(jid, { friends: [...friends, friend] })
    return { friend }
}
async function friendInteract(jid, name, actionKey) {
    const life = await ensureLife(jid)
    if (!life) return { noLife: true }
    const friends = life.friends || []
    const idx = friends.findIndex(f => f.name.toLowerCase().replace(/\s/g, '').includes((name || '').toLowerCase().replace(/\s/g, '')))
    if (idx === -1) return { notfound: true }
    const friend = friends[idx]
    if (!friend.alive) return { deceased: true }
    const action = INTERACTIONS[actionKey]
    if (!action) return { invalidAction: true, options: Object.keys(INTERACTIONS) }

    if (actionKey === 'askmoney') {
        const rel = friend.relationship ?? 55
        const willGive = Math.random() * 100 < rel
        const updatedFriends = [...friends]
        if (willGive) {
            const amount = rand(30, 300)
            updatedFriends[idx] = { ...friend, relationship: clamp(rel - 3) }
            await saveLife(jid, { friends: updatedFriends, money: life.money + amount })
            return { given: true, amount }
        }
        updatedFriends[idx] = { ...friend, relationship: clamp(rel - 5) }
        await saveLife(jid, { friends: updatedFriends })
        return { given: false }
    }

    if (action.cost && life.money < action.cost) return { insufficient: true, cost: action.cost }
    const newRel = clamp((friend.relationship ?? 55) + action.rel)
    if (newRel <= 0) {
        const updatedFriends = friends.filter((_, i) => i !== idx)
        const enemies = [...(life.enemies || []), { ...friend, relationship: 0, reason: action.label }]
        await saveLife(jid, { friends: updatedFriends, enemies, money: life.money - (action.cost || 0), karma: clamp((life.karma ?? 50) + (action.karma || 0)) })
        return { becameEnemy: true, target: friend.name }
    }
    const updatedFriends = [...friends]
    updatedFriends[idx] = { ...friend, relationship: newRel }
    let patch = { friends: updatedFriends, money: life.money - (action.cost || 0) }
    if (action.karma) patch.karma = clamp((life.karma ?? 50) + action.karma)
    await saveLife(jid, patch)
    return { label: action.label, target: friend.name, relDelta: action.rel }
}

module.exports = {
    CAREERS, HIGHER_ED, ASSETS, CRIMES, PETS, INTERACTIONS, CAREER_LADDERS, SYNDICATE_RANKS,
    startLife, getLife, resetLife, ageUp, respondToEvent,
    enrollHigherEd, applyJob, quitJob, currentTitle,
    buyAsset, sellAsset, commitCrime,
    dateSomeone, propose, divorce, breakup, haveChild,
    goToGym, seeDoctor, studyExtra, partyNight,
    buyPet, goOnVacation, retire,
    familyInteractWith, attemptAdoption, runAwayFromOrphanage,
    setWill, getObituary, chooseHeir,
    joinSyndicate, leaveSyndicate, doHit, rankUpSyndicate, attemptEscape,
    makeFriend, friendInteract,
    getRibbons
}
