import { useEffect, useRef } from 'react';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor } from '@codemirror/view';
import { history, historyKeymap, defaultKeymap, indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language';
import { tags } from '@lezer/highlight';

const codeTheme = EditorView.theme(
  {
    '&': {
      color: '#E7EEF6',
      backgroundColor: '#0B1622',
      fontSize: '13.5px',
    },
    '.cm-content': {
      fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
      padding: '16px 0 22px',
      caretColor: '#FFB454',
      lineHeight: '1.7',
    },
    '.cm-line': {
      padding: '0 18px 0 10px',
    },
    '.cm-gutters': {
      backgroundColor: '#0B1622',
      color: '#4E6680',
      border: 'none',
      paddingLeft: '10px',
      fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
      fontSize: '12px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 4px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(120, 160, 255, 0.07)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: '#A9C0DA',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(64, 115, 255, 0.32) !important',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#FFB454',
      borderLeftWidth: '2px',
    },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(120, 160, 255, 0.22)',
      outline: '1px solid rgba(140, 175, 255, 0.45)',
    },
    '.cm-scroller': {
      fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
      overflow: 'auto',
    },
  },
  { dark: true }
);

const codeHighlight = HighlightStyle.define([
  { tag: tags.comment, color: '#6B86A1', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword, tags.operatorKeyword], color: '#8FB4FF' },
  { tag: tags.string, color: '#B5E48C' },
  { tag: [tags.number, tags.bool, tags.null], color: '#FFB07A' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#FFD479' },
  { tag: [tags.definition(tags.variableName), tags.variableName], color: '#E7EEF6' },
  { tag: tags.propertyName, color: '#9FC3E8' },
  { tag: [tags.typeName, tags.className], color: '#7FDBCA' },
  { tag: [tags.operator, tags.punctuation, tags.separator], color: '#A9B8C9' },
  { tag: tags.invalid, color: '#FF7A6B' },
]);

interface Props {
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  ariaLabel?: string;
  lang?: 'javascript' | 'python';
}

export function CodeEditor({ value, onChange, onRun, ariaLabel = '代码编辑器', lang = 'javascript' }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        dropCursor(),
        indentUnit.of(lang === 'python' ? '    ' : '  '),
        EditorState.tabSize.of(lang === 'python' ? 4 : 2),
        lang === 'python' ? python() : javascript(),
        syntaxHighlighting(codeHighlight),
        codeTheme,
        EditorView.lineWrapping,
        Prec.highest(
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                onRunRef.current?.();
                return true;
              },
            },
          ])
        ),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.contentAttributes.of({
          'aria-label': ariaLabel,
          spellcheck: 'false',
          autocapitalize: 'off',
          autocorrect: 'off',
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  return <div className="editor-host" ref={hostRef} />;
}
