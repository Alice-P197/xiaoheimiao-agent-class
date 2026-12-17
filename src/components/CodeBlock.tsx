import { useEffect, useMemo, useRef, useState } from 'react';
import { highlightCode, languageLabel } from '../lib/highlight';
import { Icon } from './Icon';

export function CopyButton({ text, tip = '复制代码' }: { text: string; tip?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  const copy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={`icon-btn code-copy ${copied ? 'is-copied' : ''}`}
      onClick={copy}
      aria-label={copied ? '已复制' : tip}
      data-tip={copied ? '已复制' : tip}
    >
      <Icon name={copied ? 'check' : 'copy'} size={15} />
    </button>
  );
}

export function CodeBlock({ code, lang, title }: { code: string; lang: string; title?: string }) {
  const html = useMemo(() => highlightCode(code, lang), [code, lang]);
  const label = title ?? languageLabel(lang);
  return (
    <div className="codeblock">
      <div className="codeblock-bar">
        <span className="codeblock-title">{label}</span>
        <CopyButton text={code} />
      </div>
      <pre tabIndex={0} aria-label={label}>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
