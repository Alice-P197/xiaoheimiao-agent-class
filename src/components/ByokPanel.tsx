import {
  BYOK_PRESETS,
  applyProvider,
  byokReady,
  type ByokProvider,
  type ByokSettings,
} from '../lib/byok';
import { Icon } from './Icon';

interface Props {
  value: ByokSettings;
  onChange: (next: ByokSettings) => void;
  onClear: () => void;
}

export function ByokPanel({ value, onChange, onClear }: Props) {
  const ready = byokReady(value);
  const preset = BYOK_PRESETS[value.provider];

  return (
    <section className="byok" id="byok-config" aria-labelledby="byok-title">
      <div className="byok-head">
        <div className="byok-head-copy">
          <div className="byok-kicker">模型接入 · BYOK</div>
          <h3 id="byok-title">用你自己的 API Key 驱动工作台</h3>
          <p>
            不填 Key 时使用内置演示引擎；填上自己的 Key 并启用后，工作台和下面的毕业内核会从浏览器直接请求你选择的模型接口。
            密钥只保存在当前浏览器，不会上传到本站服务器，也不会写进运行轨迹。
          </p>
        </div>
        <label className="byok-switch">
          <input
            type="checkbox"
            checked={value.enabled}
            onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
            aria-label="启用 BYOK 真实模型"
          />
          <span className="byok-switch-track" aria-hidden="true">
            <span />
          </span>
          <span className="byok-switch-text">{value.enabled ? '真实模型' : '演示引擎'}</span>
        </label>
      </div>

      <div className="byok-grid">
        <label className="byok-field">
          <span>服务商</span>
          <select
            value={value.provider}
            onChange={(e) => onChange(applyProvider(e.target.value as ByokProvider, value))}
          >
            {(Object.keys(BYOK_PRESETS) as ByokProvider[]).map((id) => (
              <option key={id} value={id}>
                {BYOK_PRESETS[id].label}
              </option>
            ))}
          </select>
          <small>{preset.hint}</small>
        </label>

        <label className="byok-field">
          <span>Base URL</span>
          <input
            type="url"
            value={value.baseUrl}
            onChange={(e) => onChange({ ...value, baseUrl: e.target.value })}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
          />
          <small>OpenAI 兼容接口的根地址，请求会发往 /chat/completions</small>
        </label>

        <label className="byok-field">
          <span>模型</span>
          <input
            type="text"
            value={value.model}
            onChange={(e) => onChange({ ...value, model: e.target.value })}
            placeholder="例如 gpt-4o-mini / deepseek-chat"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
          />
          <small>需要支持工具调用（function calling）</small>
        </label>

        <label className="byok-field byok-field--key">
          <span>API Key</span>
          <input
            type="password"
            value={value.apiKey}
            onChange={(e) => onChange({ ...value, apiKey: e.target.value })}
            placeholder="sk-…（只保存在本机浏览器）"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            aria-describedby="byok-key-note"
          />
          <small id="byok-key-note">只保存在当前浏览器；启用后随请求直接发送到你填写的 Base URL。</small>
        </label>
      </div>

      <div className="byok-foot">
        <label className="byok-remember">
          <input
            type="checkbox"
            checked={value.remember}
            onChange={(e) => onChange({ ...value, remember: e.target.checked })}
          />
          记住在这台设备（关闭则只在当前标签页有效）
        </label>
        <div className="byok-status" role="status">
          {value.enabled ? (
            ready ? (
              <span className="is-ok">
                <Icon name="circle-check" size={14} /> 已启用 · {value.model.trim()}
              </span>
            ) : (
              <span className="is-warn">
                <Icon name="alert" size={14} /> 请填写 Base URL、模型与 API Key
              </span>
            )
          ) : (
            <span>当前使用内置演示引擎，无需 Key</span>
          )}
        </div>
        {value.apiKey && (
          <button type="button" className="btn btn-outline btn-sm byok-clear" onClick={onClear}>
            <Icon name="x" size={13} />
            清除密钥
          </button>
        )}
      </div>

      {value.enabled && value.apiKey && (
        <p className="byok-tip">
          <Icon name="info" size={14} />
          如果提示无法连接模型接口，请检查网络，并确认该服务允许浏览器跨域（CORS）调用；本地 Ollama 需要先设置
          <code>OLLAMA_ORIGINS</code>。
        </p>
      )}
    </section>
  );
}
