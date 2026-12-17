import Prism from 'prismjs';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-python';

const ALIASES: Record<string, string> = {
  py: 'python',
  python: 'python',
  js: 'javascript',
  javascript: 'javascript',
  json: 'json',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  yaml: 'yaml',
  yml: 'yaml',
};

export function escapeHtml(code: string): string {
  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function highlightCode(code: string, lang: string): string {
  const resolved = ALIASES[lang.toLowerCase()];
  const grammar = resolved ? Prism.languages[resolved] : undefined;
  if (!grammar) return escapeHtml(code);
  try {
    return Prism.highlight(code, grammar, resolved);
  } catch {
    return escapeHtml(code);
  }
}

export function languageLabel(lang: string): string {
  const map: Record<string, string> = {
    py: 'Python',
    python: 'Python',
    js: 'JavaScript',
    javascript: 'JavaScript',
    json: 'JSON',
    bash: 'Shell',
    sh: 'Shell',
    yaml: 'YAML',
    yml: 'YAML',
    text: 'Text',
    txt: 'Text',
  };
  return map[lang.toLowerCase()] ?? lang.toUpperCase();
}
