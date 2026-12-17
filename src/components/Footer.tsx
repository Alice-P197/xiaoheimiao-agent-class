import { CHAPTERS } from '../data/course';
import { Icon } from './Icon';
import { BrandMark } from './Sidebar';

const RESOURCES = [
  { label: 'Building effective agents', url: 'https://www.anthropic.com/engineering/building-effective-agents' },
  { label: 'Model Context Protocol', url: 'https://modelcontextprotocol.io/docs/getting-started/intro' },
  { label: 'Claude Code Docs', url: 'https://docs.claude.com/en/docs/claude-code/overview' },
  { label: 'DeepSeek Harness Docs', url: 'https://deepseek-harness.github.io/deepseek-harness/' },
  { label: 'Google Antigravity Docs', url: 'https://antigravity.google/docs/overview' },
  { label: 'OWASP LLM Top 10', url: 'https://genai.owasp.org/llm-top-10/' },
];

export function Footer() {
  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-brand">
            <div className="footer-brand-row">
              <BrandMark size={30} />
              <span>小黑喵 Agent 开发小课堂</span>
            </div>
            <p>五个阶段、二十个章节、五十四道代码题：从大模型到单智能体、多智能体、Harness 与客户端设计。</p>
          </div>

          <div className="footer-col footer-chapters">
            <div className="footer-col-title">课程章节</div>
            <ul>
              {CHAPTERS.map((ch) => (
                <li key={ch.id}>
                  <a href={`#/chapter/${ch.id}`}>
                    <span className="footer-ch-num">{String(ch.id).padStart(2, '0')}</span>
                    {ch.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <div className="footer-col-title">延伸阅读</div>
            <ul>
              {RESOURCES.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer noopener">
                    {r.label}
                    <Icon name="external" size={13} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 小黑喵 Agent 开发小课堂</span>
          <button type="button" className="footer-top-btn" onClick={toTop}>
            <Icon name="arrow-up" size={14} />
            返回顶部
          </button>
        </div>
      </div>
    </footer>
  );
}
