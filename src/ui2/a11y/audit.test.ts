import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { runA11yAudit, collectWave1Sources, formatA11ySummary } from './auditSource'
import { meetsContrast } from './a11yUtilities'

describe('static Wave 1 UI a11y audit', () => {
  const report = runA11yAudit()

  it('scans real Wave 1 UI sources deterministically', () => {
    expect(report.filesScanned).toBeGreaterThan(40)
    expect(report.tsxFiles).toBeGreaterThan(20)
    expect(report.cssFiles).toBeGreaterThan(3)
    expect(report.root).toBe(join(process.cwd(), 'src/ui2'))
    expect(runA11yAudit().findings).toEqual(report.findings)
    expect(collectWave1Sources().length).toBe(report.filesScanned)
  })

  it('finds real dialog labelling on the Wave 1 HUD and menu surfaces', () => {
    expect(report.constructs.dialogs).toBeGreaterThan(0)
    expect(report.constructs.iconButtons).toBeGreaterThan(0)
    const errors = report.findings.filter(f => f.severity === 'error')
    for (const finding of errors) {
      expect(finding.message.length).toBeGreaterThan(10)
      expect(finding.line).toBeGreaterThan(0)
      expect(finding.file.startsWith('src/ui2/')).toBe(true)
    }
  })

  it('reports CSS check coverage and a readable summary', () => {
    expect(report.cssChecks.filesWithFocusVisible).toBeGreaterThan(0)
    expect(report.cssChecks.filesWithReducedMotion).toBeGreaterThan(0)
    const summary = formatA11ySummary(report)
    expect(summary).toContain(`${report.filesScanned} files`)
    expect(summary).toContain(`${report.findings.length} findings`)
  })

  it('checks the documented UI palette contrast', () => {
    // Wave 1 glass-panel text over dark card background.
    expect(meetsContrast('#f2e9d8', '#0e1220')).toBe(true)
    expect(meetsContrast('#e9bc6c', '#0e1220')).toBe(true)
  })
})
