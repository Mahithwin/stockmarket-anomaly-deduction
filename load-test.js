// load-test.js — run from project root: node load-test.js
// Tests the detection pipeline under 1,000 virtual symbol contexts.
// No network involved — pure in-process CPU/memory measurement.

const { initSymbol, ingestTick } = require('./backend/src/detection/pipeline');

const SYMBOL_COUNT = 1000;
const TICKS_PER_SYMBOL = 200;
const BASE_PRICE = 2450;
const SIM_START = new Date('2026-05-04T09:15:00+05:30').getTime();
const SIM_STEP_MS = 1000;

function cfgFor(i) {
  return i % 2 === 0
    ? { strategy: 'spike', thresholdPercent: 3, windowSec: 30 }
    : { strategy: 'movingAverage', deviationPercent: 5, sampleSize: 10 };
}

function makeTick(symbol, i) {
  const noise = (Math.random() - 0.5) * 2;
  const price = BASE_PRICE + noise * i * 0.01;
  return {
    SYMBOL: symbol,
    TS: new Date(SIM_START + i * SIM_STEP_MS).toISOString(),
    LTP: parseFloat(price.toFixed(2)),
  };
}

console.log('\nInitialising ' + SYMBOL_COUNT + ' symbol contexts...');
const t0Init = Date.now();
for (var i = 0; i < SYMBOL_COUNT; i++) {
  initSymbol('LOAD_' + i, cfgFor(i));
}
console.log('Init: ' + (Date.now() - t0Init) + 'ms');

const heapBefore = process.memoryUsage().heapUsed / 1024 / 1024;

console.log(
  '\nPumping ' + TICKS_PER_SYMBOL + ' ticks x ' + SYMBOL_COUNT +
  ' symbols = ' + (TICKS_PER_SYMBOL * SYMBOL_COUNT) + ' total ticks...'
);

const t0 = Date.now();
var totalTicks = 0;

for (var t = 0; t < TICKS_PER_SYMBOL; t++) {
  for (var s = 0; s < SYMBOL_COUNT; s++) {
    ingestTick(makeTick('LOAD_' + s, t), null);
    totalTicks++;
  }
}

const elapsed = Date.now() - t0;
const heapAfter = process.memoryUsage().heapUsed / 1024 / 1024;
const throughput = Math.round(totalTicks / (elapsed / 1000));

console.log('\n--- Results -------------------------------------------');
console.log('  Total ticks processed : ' + totalTicks.toLocaleString());
console.log('  Elapsed               : ' + elapsed + 'ms');
console.log('  Throughput            : ' + throughput.toLocaleString() + ' ticks/sec');
console.log('  Heap before           : ' + heapBefore.toFixed(1) + ' MB');
console.log('  Heap after            : ' + heapAfter.toFixed(1) + ' MB');
console.log('  Heap delta            : ' + (heapAfter - heapBefore).toFixed(1) + ' MB');
console.log('-------------------------------------------------------\n');
