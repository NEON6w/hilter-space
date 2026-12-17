const sql_store = require('./sql')
const { db, connectDb, checkpoint, closeDb, dbPath } = require('./db')
const { GLOBAL, norm, scoped, setMany, wipe, get, set, del, all, storeData, getData, getAllData, deleteData } = require('./syncdb')
const warn = require('./W')

module.exports = {
    sql_store, db, connectDb, checkpoint, closeDb, dbPath,
    GLOBAL, norm, scoped, setMany, wipe, get, set, del, all,
    storeData, getData, getAllData, deleteData,
    warn
}
