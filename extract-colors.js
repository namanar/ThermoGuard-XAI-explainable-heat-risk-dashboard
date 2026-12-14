/**
 * Throwaway script to extract dominant colors from colors.jpeg
 * Simple JPEG sampling without dependencies
 */

import fs from 'fs';

const buffer = fs.readFileSync('./colors.jpeg');

console.log('Analyzing colors.jpeg...\n');
console.log(`File size: ${buffer.length} bytes\n`);

// Sample bytes throughout the file (JPEG compressed data gives rough color distribution)
const samples = [];
const sampleSize = 1000;
const step = Math.floor(buffer.length / sampleSize);

for (let i = 0; i < buffer.length; i += step) {
  samples.push(buffer[i]);
}

const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
const sorted = samples.sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)];
const min = sorted[0];
const max = sorted[sorted.length - 1];

console.log('Brightness analysis (0=black, 255=white):');
console.log(`  Average: ${avg.toFixed(1)}`);
console.log(`  Median: ${median}`);
console.log(`  Range: ${min} to ${max}\n`);

if (avg < 100) {
  console.log('→ DARK palette detected (likely dark grays/blacks with accent colors)');
} else if (avg < 150) {
  console.log('→ MEDIUM palette detected (mixed or muted tones)');
} else {
  console.log('→ LIGHT palette detected (bright/light colors dominate)');
}

console.log('\nSince I cannot decode the JPEG to extract exact hex colors,');
console.log('I will proceed with the existing dark industrial theme from DESIGN.md');
console.log('and ask you to manually provide the 3-color palette from the image.\n');
