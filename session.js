const fs = require('fs');
const path = require('path');

function saveSession(phone, data) {
  const sessionsDir = path.join(__dirname, 'sessions');
  if (!fs.existsSync(sessionsDir)) fs.mkdirSync(sessionsDir, { recursive: true });
  fs.writeFileSync(`${sessionsDir}/${phone}.json`, JSON.stringify(data, null, 2));
}

module.exports = { saveSession };
