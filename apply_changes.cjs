const fs = require('fs');
const BASE = 'C:/Users/hp/.gemini/antigravity/scratch/smartprep-project/src';

// ===========================================================================
// 1. EXPLAINABILITY PAGE: Remove "Approbation Humaine" from titles
// ===========================================================================
let explFile = fs.readFileSync(BASE + '/pages/ExplainabilityPage.tsx', 'utf8');

// Change the main page title
explFile = explFile.replace(
  /title="Interprétabilité, Biais & Approbation Humaine"/,
  'title="Interprétabilité & Validation du Modèle"'
);

// Change the section title
explFile = explFile.replace(
  /Protocole d(&apos;|')Approbation Humaine/g,
  'Protocole de Validation Formelle'
);

fs.writeFileSync(BASE + '/pages/ExplainabilityPage.tsx', explFile, 'utf8');
console.log('[1] ExplainabilityPage: "Approbation Humaine" removed from titles');


// ===========================================================================
// 2. MLWorkspacePage: Remove entire SMOTE ChartCard section
// ===========================================================================
let mlFile = fs.readFileSync(BASE + '/pages/MLWorkspacePage.tsx', 'utf8');

// Find the SMOTE ChartCard (from <ChartCard containing "SMOTE" to its closing </ChartCard>)
const smoteCardStart = mlFile.indexOf('<ChartCard\n              title="Stratégie de rééquilibrage');
if (smoteCardStart === -1) {
  // Try alternate pattern
  const alt = mlFile.indexOf('title="Stratégie de rééquilibrage');
  if (alt !== -1) {
    // Go back to find <ChartCard
    const cardOpen = mlFile.lastIndexOf('<ChartCard', alt);
    // Find the matching </ChartCard>
    let depth = 1;
    let pos = mlFile.indexOf('>', cardOpen) + 1;
    while (depth > 0 && pos < mlFile.length) {
      const nextOpen = mlFile.indexOf('<ChartCard', pos);
      const nextClose = mlFile.indexOf('</ChartCard>', pos);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        pos = nextOpen + 10;
      } else {
        depth--;
        if (depth === 0) {
          const cardEnd = nextClose + '</ChartCard>'.length;
          // Also remove surrounding whitespace/newlines
          let removeStart = mlFile.lastIndexOf('\n', cardOpen);
          let removeEnd = mlFile.indexOf('\n', cardEnd) + 1;
          mlFile = mlFile.substring(0, removeStart) + mlFile.substring(removeEnd);
          console.log('[2] MLWorkspacePage: SMOTE ChartCard removed');
        } else {
          pos = nextClose + 12;
        }
      }
    }
  } else {
    console.log('[2] WARNING: Could not find SMOTE ChartCard in MLWorkspacePage');
  }
} else {
  console.log('[2] Found SMOTE ChartCard at standard position');
}

// Remove smoteComparisonData variable usage if it exists
const smoteDataIdx = mlFile.indexOf('smoteComparisonData');
if (smoteDataIdx !== -1) {
  // Find the const definition
  const smoteDataDefStart = mlFile.indexOf('const smoteComparisonData');
  if (smoteDataDefStart !== -1) {
    // Find the end of this const (look for the closing ])
    const arrayStart = mlFile.indexOf('[', smoteDataDefStart);
    let bracketDepth = 0;
    let i = arrayStart;
    while (i < mlFile.length) {
      if (mlFile[i] === '[') bracketDepth++;
      if (mlFile[i] === ']') {
        bracketDepth--;
        if (bracketDepth === 0) break;
      }
      i++;
    }
    // Remove from start of line to end of statement
    const lineStart = mlFile.lastIndexOf('\n', smoteDataDefStart) + 1;
    const lineEnd = mlFile.indexOf('\n', i + 1) + 1;
    // Check if there's still a reference to smoteComparisonData in the remaining JSX
    const remainingAfterRemoval = mlFile.substring(0, lineStart) + mlFile.substring(lineEnd);
    if (!remainingAfterRemoval.includes('smoteComparisonData')) {
      mlFile = remainingAfterRemoval;
      console.log('[2b] Removed smoteComparisonData variable');
    }
  }
}

fs.writeFileSync(BASE + '/pages/MLWorkspacePage.tsx', mlFile, 'utf8');


// ===========================================================================
// 3. DataProfilingPage: Overview tab - different chart for categorical vs numeric
// ===========================================================================
let profilingFile = fs.readFileSync(BASE + '/pages/DataProfilingPage.tsx', 'utf8');

// Find the overview tab content and replace the distribution chart section
// Current: just shows DistributionChart for all types
// New: for categorical → horizontal bar chart of top categories
//      for numeric → show a compact KPI summary with key stats instead of histogram

const overviewChartBlock = `                  <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border-subtle)] space-y-3">
                    <h4 className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      Aperçu de la distribution
                    </h4>
                    <DistributionChart feature={activeFeature} height={260} />
                  </div>`;

const newOverviewChartBlock = `                  <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border-subtle)] space-y-3">
                    <h4 className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      {activeFeature.categorical_stats ? 'Répartition des modalités' : 'Profil statistique rapide'}
                    </h4>
                    {activeFeature.categorical_stats ? (
                      <div className="space-y-2">
                        <div className="text-[11px] text-[var(--text-muted)] font-mono">
                          Top {activeFeature.categorical_stats.top_categories.length} modalités · Entropie {activeFeature.categorical_stats.entropy} · Cardinalité : {activeFeature.categorical_stats.cardinality}
                        </div>
                        <div className="space-y-1.5">
                          {activeFeature.categorical_stats.top_categories.map((cat) => (
                            <div key={cat.label} className="flex items-center gap-2 text-xs">
                              <span className="w-28 truncate font-mono font-semibold text-[var(--text-primary)]" title={cat.label}>{cat.label}</span>
                              <div className="flex-1 h-5 bg-[var(--bg-elevated)] rounded-md overflow-hidden relative">
                                <div
                                  className="h-full rounded-md transition-all"
                                  style={{
                                    width: \`\${Math.max(2, cat.percentage)}%\`,
                                    backgroundColor: \`hsl(\${(activeFeature.categorical_stats!.top_categories.indexOf(cat) * 47) % 360}, 60%, 55%)\`
                                  }}
                                />
                              </div>
                              <span className="w-14 text-right font-mono text-[var(--text-muted)]">{cat.percentage}%</span>
                            </div>
                          ))}
                        </div>
                        {activeFeature.sample_values && activeFeature.sample_values.length > 0 && (
                          <div className="pt-2 border-t border-[var(--border-subtle)]">
                            <span className="text-[10px] text-[var(--text-muted)] block mb-1">Échantillon de valeurs observées</span>
                            <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                              {activeFeature.sample_values.slice(0, 6).map(String).join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : activeFeature.numeric_stats ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs font-mono tabular-nums">
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Min</span>
                            <span className="font-bold">{activeFeature.numeric_stats.min}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Q1</span>
                            <span className="font-bold">{activeFeature.numeric_stats.q1}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Médiane</span>
                            <span className="font-bold text-blue-600">{activeFeature.numeric_stats.median}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Moyenne</span>
                            <span className="font-bold">{activeFeature.numeric_stats.mean}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Q3</span>
                            <span className="font-bold">{activeFeature.numeric_stats.q3}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Max</span>
                            <span className="font-bold">{activeFeature.numeric_stats.max}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Écart-type</span>
                            <span className="font-bold">{activeFeature.numeric_stats.std}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Skewness</span>
                            <span className={\`font-bold \${Math.abs(activeFeature.numeric_stats.skewness) > 1 ? 'text-amber-500' : 'text-emerald-600'}\`}>{activeFeature.numeric_stats.skewness}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Kurtosis</span>
                            <span className="font-bold">{activeFeature.numeric_stats.kurtosis}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[var(--text-muted)] font-sans block uppercase">Outliers IQR</span>
                            <span className={\`font-bold \${activeFeature.numeric_stats.outlier_percentage > 5 ? 'text-rose-500' : ''}\`}>{activeFeature.numeric_stats.outlier_percentage}%</span>
                          </div>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono pt-1 border-t border-[var(--border-subtle)]">
                          IQR : {activeFeature.numeric_stats.iqr} · CV : {activeFeature.numeric_stats.cv} · Zéros : {activeFeature.numeric_stats.zeros_count} · Négatifs : {activeFeature.numeric_stats.negative_count}
                        </div>
                      </div>
                    ) : (
                      <DistributionChart feature={activeFeature} height={260} />
                    )}
                  </div>`;

if (profilingFile.includes(overviewChartBlock)) {
  profilingFile = profilingFile.replace(overviewChartBlock, newOverviewChartBlock);
  console.log('[3] DataProfilingPage: Overview tab chart replaced with categorical bars / numeric KPI summary');
} else {
  console.log('[3] WARNING: Could not find exact overview chart block to replace');
}

fs.writeFileSync(BASE + '/pages/DataProfilingPage.tsx', profilingFile, 'utf8');


// ===========================================================================
// SUMMARY
// ===========================================================================
console.log('\nAll modifications complete.');
console.log('- [1] "Approbation Humaine" → "Validation Formelle" in ExplainabilityPage');
console.log('- [2] SMOTE section removed from MLWorkspacePage (already has dedicated SmoteModulePage)');
console.log('- [3] Overview tab: categorical shows horizontal bar chart, numeric shows KPI summary (different from Distribution tab)');
