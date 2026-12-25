// Canonical vector master -> native app icon, adaptive icon, splash and favicon.
// Run with the existing image tooling: node scripts/render-brand.cjs
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const root=path.resolve(__dirname,'..','assets');
const cobalt='#153BE6';
const svg=fs.readFileSync(path.join(root,'brand-mark.svg'),'utf8');
const full=svg.replace(/(<desc>.*?<\/desc>)/,'$1<rect width="1024" height="1024" fill="'+cobalt+'"/>');
const small=svg.replace('<g mask="url(#cutouts)">','<g transform="translate(164 164) scale(0.68)"><g mask="url(#cutouts)">').replace('</svg>','</g></svg>');
const render=s=>sharp(Buffer.from(s)).png();
(async()=>{
 await render(full).flatten({background:cobalt}).toFile(path.join(root,'icon.png'));
 await render(full).resize(48,48).flatten({background:cobalt}).toFile(path.join(root,'favicon.png'));
 await render(small).toFile(path.join(root,'adaptive-icon.png'));
 await render(small).toFile(path.join(root,'splash-icon.png'));
})().catch(err=>{console.error(err);process.exitCode=1});
