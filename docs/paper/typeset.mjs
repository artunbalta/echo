/**
 * The paper as a page: fills the blanks (fill.mjs), puts the figures in and sets it with pandoc and XeLaTeX.
 *
 *   node docs/paper/typeset.mjs            docs/paper/PAPER.pdf, refused while a number is missing
 *   node docs/paper/typeset.mjs --with-gaps   with the missing ones still in double brackets, and said so on top
 *
 * Needs pandoc and xelatex on the computer; nothing is fetched. The figures come from figures.py.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
execFileSync(process.execPath, [join(HERE, 'fill.mjs'), ...(process.argv.includes('--with-gaps') ? ['--with-gaps'] : [])], { stdio: 'inherit' });
let text = readFileSync(join(HERE, 'PAPER.md'), 'utf8').replace(/<!--[\s\S]*?-->\n?/g, '');
const title = /^# (.+)$/m.exec(text)?.[1] ?? 'Paper';
text = text.replace(/^# .+\n/m, '');
// the headings carry their own numbers; the abstract is set apart; figures as drawings and not as pictures of them
text = text.replace(/(!\[[^\]]*\]\(figures\/\d)\.png\)/g, '$1.pdf){width=100%}');
// what stands under a table belongs to it: the words first
text = text.replace(/((?:^\|.*\n)+)\n(Table \d+\. .+)\n/gm, (_, rows, says) => `${rows}\n: ${says}\n`);
text = text.replace(/(\d) %/g, '$1\u00a0%');
// every work a paragraph of its own
text = text.replace(/(## References\n\n.+\n\n)([\s\S]+)$/, (_, over, works) => `${over}\\begingroup\\footnotesize\\raggedright\\setlength\\parskip{2pt}\\setlength\\leftskip{1.4em}\\setlength\\parindent{-1.4em}\n\n${works.trim().replace(/\n/g, '\n\n')}\n\n\\endgroup\n`);
// δ_y, p_c and e^(...) as they are written by hand; not in code, and not in the names of missing numbers
text = text.split(/(`[^`\n]*`|\[\[[^\]]*\]\])/).map((t, i) => i % 2 ? t : t.replace(/([A-Za-zα-ωΣ])_([a-z])(?![a-z])/g, '$1~$2~').replace(/\^\(([^)\s]+)\)/g, '^$1^').replace(/′/g, '`{\\sym\\char"2032}`{=latex}')).join('');
const TICK = '`';
const head = String.raw`
\usepackage{booktabs,longtable,array}
\setmainfont{Times New Roman}
\setmathfont{STIX Two Math}
\newfontfamily\sym{STIX Two Math}
\def\newunicodechar#1#2{\catcode${TICK}#1=\active \begingroup\lccode${TICK}~=${TICK}#1 \lowercase{\endgroup\def~}{#2}}
${[...'⟨⟩∘Σ∇√∈≤≥≠≈∝−×′⁻ᵢⱼₖ₀₁₂‖∞←→²³¹⁰⁴ηαβγδεθκλμνπρστφχψωΔΓΛΦΨΩℋ∫∂∑∏·±'].map((c) => `\\newunicodechar{${c}}{{\\sym ${c}}}`).join('\n')}
\newunicodechar{ᵀ}{\textsuperscript{T}}
\makeatletter\long\def\@makecaption#1#2{\vskip 6pt{\small\raggedright #2\par}\vskip 4pt}\makeatother
\usepackage{titlesec}
\titleformat{\section}{\normalfont\large\bfseries}{}{0pt}{}
\titleformat{\subsection}{\normalfont\normalsize\bfseries}{}{0pt}{}
\titlespacing*{\section}{0pt}{2.2ex plus .6ex}{.8ex}
\titlespacing*{\subsection}{0pt}{1.6ex plus .4ex}{.5ex}
\setlength{\parskip}{.55ex plus .2ex}\setlength{\parindent}{0pt}
\usepackage{float}\floatplacement{figure}{htbp}\renewcommand\topfraction{.9}\renewcommand\textfraction{.08}\renewcommand\floatpagefraction{.85}
\widowpenalty=10000\clubpenalty=10000
`;
const tmp = mkdtempSync(join(tmpdir(), 'paper-'));
try {
  writeFileSync(join(tmp, 'head.tex'), head), writeFileSync(join(tmp, 'paper.md'), text);
  execFileSync('pandoc', [join(tmp, 'paper.md'), '-s', '-t', 'latex', '-f', 'markdown-auto_identifiers+pipe_tables-yaml_metadata_block', '-H', join(tmp, 'head.tex'), '-M', `title=${title}`, '-V', 'fontsize=10pt', '-V', 'geometry:a4paper,margin=24mm', '-V', 'colorlinks=false', '-o', join(tmp, 'paper.tex')], { stdio: 'inherit' });
  // pandoc's long tables can run over the end of a page that has a figure on it. These are short: each is one block, words and all
  const TABLE = /\\begin\{longtable\}\[\]\{([\s\S]*?@\{\})\}\n(?:\\caption\{([\s\S]*?)\}\\tabularnewline\n)?([\s\S]*?)\\endfirsthead[\s\S]*?\\endlastfoot\n([\s\S]*?)\\end\{longtable\}/g;
  let tables = 0;
  const tex = readFileSync(join(tmp, 'paper.tex'), 'utf8').replace(TABLE, (_, columns, says, over, rows) => (tables++, String.raw`\par\medskip\noindent\begin{minipage}{\linewidth}{\small\raggedright ` + (says ?? '') + String.raw`\par}\vskip 5pt\begin{tabular}{` + columns + `}\n${over}${rows}` + String.raw`\bottomrule\end{tabular}\end{minipage}\par\medskip`));
  if (tables !== (text.match(/^: Table \d+\./gm) ?? []).length || tex.includes('{longtable}[')) throw new Error(`${tables} tables were set as one block, and there are others`);
  writeFileSync(join(tmp, 'paper.tex'), tex);
  for (let again = 0; again < 2; again++) execFileSync('xelatex', ['-interaction=nonstopmode', '-halt-on-error', `-output-directory=${tmp}`, join(tmp, 'paper.tex')], { stdio: ['ignore', 'ignore', 'inherit'], cwd: HERE });
  copyFileSync(join(tmp, 'paper.pdf'), join(HERE, 'PAPER.pdf'));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log('docs/paper/PAPER.pdf');
