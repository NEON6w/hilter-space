'use strict'
const axios = require('axios')

async function animeSearchImage(query) {
    const { data } = await axios.get('https://prexzyapis.com/anime/animesearch', { params: { query }, timeout: 15000 })
    const results = data?.data?.results
    return results?.length ? results[0] : null
}
async function mangaSearch(query) {
    const { data } = await axios.get('https://prexzyapis.com/anime/manga-search', { params: { query }, timeout: 15000 })
    return Array.isArray(data?.data) ? data.data : []
}
async function mangaHome() {
    const { data } = await axios.get('https://prexzyapis.com/anime/manga-home', { timeout: 15000 })
    return Array.isArray(data?.data) ? data.data : []
}

async function animeGenres() {
    const { data } = await axios.get('https://prexzyapis.com/anime/animekill-genres', { timeout: 15000 })
    const genres = data?.data?.data?.genres
    if (!genres) console.log('[animeGenres] unexpected shape, raw:', JSON.stringify(data).slice(0, 300))
    return genres || []
}
async function animeHome() {
    const { data } = await axios.get('https://prexzyapis.com/anime/animekill-home', { timeout: 15000 })
    const d = data?.data?.data
    if (!d) console.log('[animeHome] unexpected shape, raw:', JSON.stringify(data).slice(0, 300))
    return d || { topBannerAnime: [], topPickJapnese: [], topPickChinese: [] }
}
async function animeSchedule() {
    const { data } = await axios.get('https://prexzyapis.com/anime/animekill-schedule', { timeout: 15000 })
    const list = data?.data?.data?.animeSuggestions
    if (!list) console.log('[animeSchedule] unexpected shape, raw:', JSON.stringify(data).slice(0, 300))
    return list || []
}
async function animeDbSearch(query) {
    const { data } = await axios.get('https://prexzyapis.com/anime/animekill-search', { params: { query }, timeout: 15000 })
    const list = data?.data?.data?.animelist
    if (!list) console.log('[animeDbSearch] unexpected shape, raw:', JSON.stringify(data).slice(0, 300))
    return list || []
}

async function mangaRankTags() {
    const { data } = await axios.get('https://prexzyapis.com/anime/manga-rank-tags', { timeout: 15000 })
    return Array.isArray(data?.result) ? data.result : []
}
async function mangaRankFilters() {
    const { data } = await axios.get('https://prexzyapis.com/anime/manga-rank-filters', { timeout: 15000 })
    return Array.isArray(data?.result) ? data.result : []
}
async function mangaSuggestions(type) {
    const { data } = await axios.get('https://prexzyapis.com/anime/manga-suggestions', { params: { suggestion_type: type }, timeout: 15000 })
    return Array.isArray(data?.result) ? data.result : []
}

module.exports = { animeSearchImage, mangaSearch, mangaHome, animeGenres, animeHome, animeSchedule, animeDbSearch, mangaRankTags, mangaRankFilters, mangaSuggestions }
