import type { ReactNode } from 'react';
import type { Block } from '../lib/markdown';
import { LAB_BY_ID } from '../data/labs';
import { ClientGallery } from './ClientGallery';
import { CodeBlock } from './CodeBlock';
import { Diagram } from './Diagrams';
import { Icon } from './Icon';
import { Lab } from './Lab';

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

export function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_RE).filter((part) => part !== '');
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index}>{renderInline(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={index} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, url] = link;
      const external = /^https?:\/\//.test(url);
      return (
        <a
          key={index}
          href={url}
          {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
        >
          {label}
          {external && <Icon name="external" size={13} />}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

const CALLOUT_META: Record<string, { label: string; icon: 'bulb' | 'alert' | 'info' }> = {
  insight: { label: '洞察', icon: 'bulb' },
  warning: { label: '注意', icon: 'alert' },
  note: { label: '笔记', icon: 'info' },
};

export interface BlocksProps {
  blocks: Block[];
  chapterId: number;
  drafts: Record<string, string>;
  solvedLabs: Set<string>;
  onDraftChange: (labId: string, code: string) => void;
  onSolveLab: (labId: string, chapterId: number) => void;
}

export function Blocks({ blocks, chapterId, drafts, solvedLabs, onDraftChange, onSolveLab }: BlocksProps) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'p':
            return <p key={index}>{renderInline(block.text)}</p>;
          case 'h3':
            return <h3 key={index}>{renderInline(block.text)}</h3>;
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';
            return (
              <Tag key={index} className={block.ordered ? 'prose-ol' : 'prose-ul'}>
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </Tag>
            );
          }
          case 'code':
            return <CodeBlock key={index} code={block.code} lang={block.lang} title={block.title} />;
          case 'callout': {
            const meta = CALLOUT_META[block.tone] ?? CALLOUT_META.note;
            return (
              <aside key={index} className={`callout callout--${block.tone}`}>
                <div className="callout-head">
                  <span className="callout-icon">
                    <Icon name={meta.icon} size={16} />
                  </span>
                  <span className="callout-label">{meta.label}</span>
                  {block.title && <span className="callout-title">{block.title}</span>}
                </div>
                <div className="callout-body">
                  {block.paragraphs.map((para, i) => (
                    <p key={i}>{renderInline(para)}</p>
                  ))}
                </div>
              </aside>
            );
          }
          case 'case':
            return (
              <aside key={index} className="case" aria-label={`典型应用：${block.title}`}>
                <div className="case-head">
                  <span className="case-label">
                    <Icon name="book" size={14} />
                    典型应用
                  </span>
                  <h3 className="case-title">{block.title}</h3>
                </div>
                <dl className="case-items">
                  {block.items.map((item, i) => (
                    <div key={i} className="case-item">
                      {item.label && <dt>{item.label}</dt>}
                      <dd>{renderInline(item.text)}</dd>
                    </div>
                  ))}
                </dl>
              </aside>
            );
          case 'table':
            return (
              <div key={index} className="table-wrap" tabIndex={0} role="region" aria-label="对比表格">
                <table className="data-table">
                  <thead>
                    <tr>
                      {block.headers.map((h, i) => (
                        <th key={i} scope="col">
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {block.headers.map((_, c) => (
                          <td key={c}>{renderInline(row[c] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'gallery':
            return <ClientGallery key={index} />;
          case 'diagram':
            return <Diagram key={index} name={block.name} caption={block.caption} />;
          case 'lab': {
            const lab = LAB_BY_ID[block.labId];
            if (!lab) return null;
            const hasDraft = Object.prototype.hasOwnProperty.call(drafts, lab.id);
            return (
              <Lab
                key={lab.id}
                lab={lab}
                initialCode={hasDraft ? drafts[lab.id] : lab.starter}
                solved={solvedLabs.has(lab.id)}
                onDraftChange={(code) => onDraftChange(lab.id, code)}
                onSolved={() => onSolveLab(lab.id, chapterId)}
              />
            );
          }
          default:
            return null;
        }
      })}
    </>
  );
}
