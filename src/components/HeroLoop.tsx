import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

interface Step {
  kind: 'model' | 'tool' | 'final';
  kindLabel: string;
  title: string;
  detail: string;
  meta: string;
}

const STEPS: Step[] = [
  {
    kind: 'model',
    kindLabel: '模型',
    title: '理解目标，选择工具',
    detail: '→ lookup_order({ "id": "A-1042" })',
    meta: 'turn 1',
  },
  {
    kind: 'tool',
    kindLabel: '工具',
    title: '查询订单服务',
    detail: '← { "status": "delivered", "days_since_delivery": 3 }',
    meta: '只读',
  },
  {
    kind: 'model',
    kindLabel: '模型',
    title: '核对退款政策',
    detail: '→ check_refund_policy({ "category": "数码", "days": 3 })',
    meta: 'turn 2',
  },
  {
    kind: 'tool',
    kindLabel: '工具',
    title: '规则引擎返回',
    detail: '← { "eligible": true, "rule": "7 天无理由退货" }',
    meta: '只读',
  },
  {
    kind: 'final',
    kindLabel: '回答',
    title: '生成可核验的回答',
    detail: '订单 A-1042 已签收 3 天，符合 7 天无理由退货条件，可以发起退款。',
    meta: 'final',
  },
];

export function HeroLoop() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion.current) return;
    const timer = window.setTimeout(() => {
      setStarted(true);
      setPlaying(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (step >= STEPS.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  const togglePlay = () => {
    setStarted(true);
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= STEPS.length - 1) {
      setStep(0);
      setPlaying(!reduceMotion.current);
    } else {
      setPlaying(true);
    }
  };

  const nextStep = () => {
    setStarted(true);
    setPlaying(false);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const restart = () => {
    setStarted(true);
    setStep(0);
    setPlaying(!reduceMotion.current);
  };

  const jumpTo = (index: number) => {
    setStarted(true);
    setPlaying(false);
    setStep(index);
  };

  const atEnd = step === STEPS.length - 1;
  const statusLabel = playing ? '运行中' : atEnd && started ? '已完成' : started ? '已暂停' : '就绪';

  return (
    <div className="hero-console" role="group" aria-label="Agent 运行轨迹演示">
      <div className="hc-bar">
        <div className="hc-title">
          <span className={`hc-live ${playing ? 'is-on' : ''}`} aria-hidden="true" />
          <span className="hc-title-text">runtime trace</span>
          <span className="hc-path">refund-assistant</span>
        </div>
        <div className="hc-controls">
          <button
            type="button"
            className="hc-btn"
            onClick={togglePlay}
            aria-label={playing ? '暂停演示' : '播放演示'}
            data-tip={playing ? '暂停' : atEnd ? '重播' : '播放'}
          >
            <Icon name={playing ? 'pause' : atEnd ? 'reset' : 'play'} size={14} />
          </button>
          <button type="button" className="hc-btn" onClick={nextStep} aria-label="下一步" data-tip="下一步">
            <Icon name="step" size={14} />
          </button>
          <button type="button" className="hc-btn" onClick={restart} aria-label="重新开始" data-tip="重新开始">
            <Icon name="reset" size={14} />
          </button>
        </div>
      </div>

      <div className="hc-task">
        <span className="hc-task-label">任务</span>
        <span className="hc-task-text">订单 A-1042 可以退款吗？</span>
        <span className="hc-task-cursor" aria-hidden="true" />
      </div>

      <ol className="hc-steps">
        {STEPS.map((s, i) => {
          const state = i < step ? 'done' : i === step ? 'active' : 'todo';
          return (
            <li key={s.title} className={`hc-step is-${state}`}>
              <button
                type="button"
                className="hc-step-btn"
                onClick={() => jumpTo(i)}
                aria-current={i === step ? 'step' : undefined}
                aria-label={`步骤 ${i + 1}：${s.title}`}
              >
                <span className="hc-index">{String(i + 1).padStart(2, '0')}</span>
                <span className={`hc-tag hc-tag--${s.kind}`}>{s.kindLabel}</span>
                <span className="hc-step-title">{s.title}</span>
                <span className="hc-step-meta">
                  {state === 'done' ? <Icon name="check" size={14} /> : s.meta}
                </span>
              </button>
              {state === 'active' && (
                <div className="hc-detail">
                  <pre>{s.detail}</pre>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="hc-foot">
        <div className="hc-progress" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>
        <div className="hc-status">
          <span>{statusLabel}</span>
          <span className="hc-status-sep" aria-hidden="true" />
          <span>
            步骤 {step + 1}/{STEPS.length}
          </span>
        </div>
      </div>
    </div>
  );
}
