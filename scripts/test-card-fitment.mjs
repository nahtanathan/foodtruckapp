import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

// Render the actual RN components with React Native Web; no backend or customer data.
const { outputFiles } = await build({
  stdin: {
    contents: `import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { ComplianceScoreCard } from './src/components/cards/ComplianceScoreCard';
      import { ProgressCard } from './src/components/cards/ProgressCard';
      const data = score => ({score, missingItems: 0, overdueItems: 0, expiringSoonItems: 0,
        unknownItems: 0, failedItems: 0, validItems: 123});
      createRoot(document.getElementById('root')).render(<div style={{padding:20,display:'flex',flexDirection:'column',gap:16}}>
        {[0, 9, 99, 100].map(score => <ComplianceScoreCard key={score} breakdown={data(score)}
          subtitle={score === 100 ? 'Whole business' : 'Very long food truck location name'} />)}
        <ProgressCard label="Fire Inspection done" completed={123} total={456}/>
      </div>);`,
    resolveDir: process.cwd(), loader: 'tsx',
  },
  plugins: [{name:'rn-web',setup(b){
    b.onResolve({filter:/^react-native$/},()=>({path:'native-web',namespace:'fitment'}));
    b.onLoad({filter:/^native-web$/,namespace:'fitment'},()=>({
      contents:'export * from "react-native-web"; export const DynamicColorIOS = ({light}) => light;',
      resolveDir:process.cwd(),
    }));
  }}],
  bundle: true, platform: 'browser', format: 'iife', write: false,
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
try {
  for (const width of [280, 320, 375, 390, 430, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 1250 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setContent('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}</style></head><body><div id="root"></div></body></html>');
    await page.addScriptTag({ content: outputFiles[0].text });
    const labels = page.getByTestId('readiness-value');
    await labels.last().waitFor();
    assert.equal(await labels.count(), 4);
    for (const label of await labels.all()) {
      const result = await label.evaluate(el => {
        const range = document.createRange(); range.selectNodeContents(el);
        const rects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
        const textRect = range.getBoundingClientRect();
        const badge = el.parentElement.getBoundingClientRect();
        return { value: el.textContent, lines: new Set(rects.map(r => Math.round(r.top))).size,
          contained: textRect.left >= badge.left && textRect.right <= badge.right &&
            textRect.top >= badge.top && textRect.bottom <= badge.bottom };
      });
      assert.equal(result.lines, 1, `${width}px: ${result.value} wraps`);
      assert(result.contained, `${width}px: ${result.value} clipped`);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px horizontal overflow`);
    assert.deepEqual(errors, []);
    if (width === 320) await page.screenshot({path:'/tmp/permit-fitment-320.png',fullPage:true});
    await page.close();
  }
  console.log('Readiness: 24 one-line, contained badges across six viewport widths; no horizontal overflow.');
} finally { await browser.close(); }
