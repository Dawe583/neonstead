/**
 * W28 — Static accessibility audit over the Wave 1 UI source.
 *
 * Read-only, deterministic source scan: no DOM execution, no browser claims.
 * Run via its own vitest (`audit.test.ts`) and summarised in `a11y-report.md`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Wave 1 UI lanes only; Wave 2-owned folders are excluded to keep the baseline stable. */
export const WAVE1_UI_DIRS = ['app', 'components', 'hud', 'journal', 'map', 'menus', 'panels', 'theme'] as const
export const WAVE1_UI_FILES = ['App.tsx', 'hudViewModel.ts', 'shell.css'] as const

export type A11yRule =
  | 'icon-button-label'
  | 'dialog-labelled'
  | 'dialog-modal'
  | 'live-region-value'
  | 'non-native-click'
  | 'focus-ring'
  | 'reduced-motion'
  | 'touch-target'

export type A11ySeverity = 'error' | 'warn' | 'info'

export interface A11yFinding {
  rule: A11yRule
  severity: A11ySeverity
  file: string
  line: number
  message: string
}

export interface A11yAuditReport {
  root: string
  filesScanned: number
  tsxFiles: number
  cssFiles: number
  findings: A11yFinding[]
  /** Presence of key patterns across scanned CSS files. */
  cssChecks: {
    filesWithFocusVisible: number
    filesWithReducedMotion: number
    filesWithTouchTarget: number
    cssFiles: number
  }
  /** Counts of scanned source constructs. */
  constructs: {
    iconButtons: number
    dialogs: number
    liveRegions: number
    nonNativeClick: number
  }
}

export const DEFAULT_UI_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))

function walk(dir: string, out: string[]): void {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(tsx|ts|css)$/.test(entry)) out.push(full)
  }
}

export function collectWave1Sources(root: string = DEFAULT_UI_ROOT): string[] {
  const files: string[] = []
  for (const file of WAVE1_UI_FILES) {
    const full = join(root, file)
    if (existsSync(full)) files.push(full)
  }
  for (const dir of WAVE1_UI_DIRS) walk(join(root, dir), files)
  return Array.from(new Set(files)).sort()
}

function lineOf(content: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) if (content.charCodeAt(i) === 10) line++
  return line
}

function tagMatches(content: string, regex: RegExp): Array<{ tag: string; index: number }> {
  const out: Array<{ tag: string; index: number }> = []
  for (const match of content.matchAll(regex)) {
    if (match.index !== undefined) out.push({ tag: match[0], index: match.index })
  }
  return out
}

export function runA11yAudit(opts: { root?: string; files?: readonly string[] } = {}): A11yAuditReport {
  const root = opts.root ?? DEFAULT_UI_ROOT
  const files = (opts.files ? [...opts.files] : collectWave1Sources(root)).sort()
  const findings: A11yFinding[] = []
  let tsxFiles = 0
  let cssFiles = 0
  let filesWithFocusVisible = 0
  let filesWithReducedMotion = 0
  let filesWithTouchTarget = 0
  const constructs = { iconButtons: 0, dialogs: 0, liveRegions: 0, nonNativeClick: 0 }

  for (const file of files) {
    const rel = relative(join(root, '..', '..'), file).replace(/\\/g, '/')
    const content = readFileSync(file, 'utf8')

    if (file.endsWith('.css')) {
      cssFiles++
      if (/:focus-visible/.test(content)) filesWithFocusVisible++
      if (/prefers-reduced-motion/.test(content)) filesWithReducedMotion++
      if (/min-(height|width)\s*:\s*(4[4-9]px|5\dpx|2\.75rem|3rem)|clamp\([^)]*4[4-9]px/.test(content)) {
        filesWithTouchTarget++
      }
      const hasButtonRule = /(\bbutton\b|\.nc-btn\b|\[role=["']button["']\]|\.n3d-m-btn\b)/.test(content)
      if (hasButtonRule && !/:focus-visible|:focus\b/.test(content)) {
        findings.push({
          rule: 'focus-ring',
          severity: 'warn',
          file: rel,
          line: 1,
          message: 'CSS styles buttons without an explicit :focus-visible / :focus indicator.',
        })
      }
      if (/animation\s*:|transition\s*:|@keyframes/.test(content) && !/prefers-reduced-motion/.test(content)) {
        findings.push({
          rule: 'reduced-motion',
          severity: 'info',
          file: rel,
          line: 1,
          message: 'CSS declares animation or transition without a prefers-reduced-motion guard.',
        })
      }
      if (hasButtonRule && !/min-(height|width)\s*:\s*(4[4-9]px|5\dpx|2\.75rem|3rem)|clamp\([^)]*4[4-9]px/.test(content)) {
        findings.push({
          rule: 'touch-target',
          severity: 'info',
          file: rel,
          line: 1,
          message: 'CSS styles buttons without a declared >=44px minimum target dimension.',
        })
      }
      continue
    }

    if (!file.endsWith('.tsx')) continue
    tsxFiles++

    for (const { tag, index } of tagMatches(content, /<IconButton\b[\s\S]*?>/g)) {
      constructs.iconButtons++
      if (!/aria-label\s*=|aria-labelledby\s*=/.test(tag)) {
        findings.push({
          rule: 'icon-button-label',
          severity: 'error',
          file: rel,
          line: lineOf(content, index),
          message: 'IconButton has no aria-label or aria-labelledby.',
        })
      }
    }

    for (const { tag, index } of tagMatches(content, /<[^>]*\brole=["']dialog["'][\s\S]*?>/g)) {
      constructs.dialogs++
      if (!/aria-label\s*=|aria-labelledby\s*=/.test(tag)) {
        findings.push({
          rule: 'dialog-labelled',
          severity: 'error',
          file: rel,
          line: lineOf(content, index),
          message: 'Dialog has no accessible label (aria-label / aria-labelledby).',
        })
      }
      if (!/aria-modal=["']true["']/.test(tag)) {
        findings.push({
          rule: 'dialog-modal',
          severity: 'warn',
          file: rel,
          line: lineOf(content, index),
          message: 'Dialog does not declare aria-modal="true".',
        })
      }
    }

    for (const { tag, index } of tagMatches(content, /<[^>]*\baria-live\s*=/g)) {
      constructs.liveRegions++
      if (!/aria-live\s*=\s*["'](polite|assertive)["']/.test(tag)) {
        findings.push({
          rule: 'live-region-value',
          severity: 'warn',
          file: rel,
          line: lineOf(content, index),
          message: 'aria-live should be "polite" or "assertive" for announced updates.',
        })
      }
    }

    for (const { tag, index } of tagMatches(content, /<(div|span)\b[^>]*\bonClick\s*=/g)) {
      constructs.nonNativeClick++
      findings.push({
        rule: 'non-native-click',
        severity: 'warn',
        file: rel,
        line: lineOf(content, index),
        message: 'onClick on a non-interactive element needs keyboard role/handler or a native button.',
      })
    }
  }

  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule))
  return {
    root,
    filesScanned: files.length,
    tsxFiles,
    cssFiles,
    findings,
    cssChecks: {
      filesWithFocusVisible,
      filesWithReducedMotion,
      filesWithTouchTarget,
      cssFiles,
    },
    constructs,
  }
}

/** Compact deterministic summary line for CLI/test reporting. */
export function formatA11ySummary(report: A11yAuditReport): string {
  const counts = new Map<A11yRule, number>()
  for (const f of report.findings) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1)
  const parts = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([rule, count]) => `${rule}=${count}`)
  return [
    `${report.filesScanned} files (${report.tsxFiles} tsx, ${report.cssFiles} css)`,
    `${report.findings.length} findings`,
    ...parts,
  ].join(' · ')
}
