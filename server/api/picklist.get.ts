export default defineEventHandler((e) => buildPicklist(String(getQuery(e).dag || todayStr())))
