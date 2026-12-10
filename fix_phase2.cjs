const fs = require('fs');
const BASE = 'C:/Users/hp/.gemini/antigravity/scratch/smartprep-project';
let content = fs.readFileSync(BASE + '/src/pages/DataProfilingPage.tsx', 'utf8');

// 1. Remove the MiniModuleStepper block
const stepperStart = content.indexOf('{/* Internal Mini Stepper');
const stepperClose = content.indexOf('/>', stepperStart + 400);
let afterStepper = content.indexOf('\n', stepperClose) + 1;
// skip empty line after
if (content[afterStepper] === '\n' || content.substring(afterStepper, afterStepper+2) === '\r\n') {
  afterStepper = content.indexOf('\n', afterStepper) + 1;
}
content = content.substring(0, stepperStart) + content.substring(afterStepper);

// 2. Remove the Phase 1 conditional wrapper comments and opening
const phase1Comment = content.indexOf('PHASE 1');
if (phase1Comment !== -1) {
  // Find the start of the comment block (3 lines: comment open, text, comment close, conditional)
  let blockStart = content.lastIndexOf('{/* ===', phase1Comment);
  let lineStart = content.lastIndexOf('\n', blockStart) + 1;
  // Find the conditional line: {currentPhase === 'exploration' && (
  const condLine = content.indexOf('{currentPhase', blockStart);
  if (condLine === -1) {
    // Maybe it was already removed, check for the opening div
  } else {
    const afterCond = content.indexOf('\n', condLine) + 1;
    content = content.substring(0, lineStart) + content.substring(afterCond);
  }
}

// 3. Remove entire Phase 2 block (comment + section + closing wrapper)
const phase2Comment = content.indexOf('PHASE 2');
if (phase2Comment !== -1) {
  let blockStart = content.lastIndexOf('{/* ===', phase2Comment);
  let lineStart = content.lastIndexOf('\n', blockStart) + 1;
  
  // Find the end: </section> then newline then )}
  const sectionEnd = content.indexOf('</section>', phase2Comment);
  let endPos = content.indexOf('\n', sectionEnd) + 1;
  
  // Check for closing ')}' on next non-empty line
  let remaining = content.substring(endPos);
  let trimmed = remaining.trimStart();
  if (trimmed.startsWith(')}')) {
    let closingIdx = endPos + remaining.indexOf(')}') + 2;
    endPos = content.indexOf('\n', closingIdx) + 1;
  }
  
  content = content.substring(0, lineStart) + content.substring(endPos);
}

// 4. Remove the closing ')}' of Phase 1 wrapper (the one right before Phase 2 that we just removed)
// After removing Phase 2, there should be a stray ')}' from the Phase 1 conditional
// Find it right before the BOTTOM ACTION BUTTON comment
const bottomButton = content.indexOf('{/* BOTTOM ACTION BUTTON');
if (bottomButton !== -1) {
  // Look backwards for ')}'
  let searchArea = content.substring(Math.max(0, bottomButton - 200), bottomButton);
  let lastClosing = searchArea.lastIndexOf(')}');
  if (lastClosing !== -1) {
    let absPos = Math.max(0, bottomButton - 200) + lastClosing;
    // Check it's on its own line (just whitespace before it)
    let lineStart2 = content.lastIndexOf('\n', absPos) + 1;
    let lineContent = content.substring(lineStart2, absPos).trim();
    if (lineContent === '' || lineContent === ')}') {
      // This is the stray closing, remove the line
      let lineEnd2 = content.indexOf('\n', absPos) + 1;
      content = content.substring(0, lineStart2) + content.substring(lineEnd2);
    }
  }
}

fs.writeFileSync(BASE + '/src/pages/DataProfilingPage.tsx', content, 'utf8');
console.log('Done. Lines:', content.split('\n').length);
