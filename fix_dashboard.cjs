const fs = require('fs');
const f = 'C:/Users/hp/.gemini/antigravity/scratch/smartprep-project/src/pages/DashboardPage.tsx';
let c = fs.readFileSync(f, 'utf8');
c = c.replace('la station de profilage (Phase 1 & 2)', "l'analyse exploratoire (EDA)");
fs.writeFileSync(f, c, 'utf8');
console.log('Done');
