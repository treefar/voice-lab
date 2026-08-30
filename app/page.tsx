"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type AppGate, resolveHealthState } from "@/lib/client-state";
import { isVoiceFileTooLarge } from "@/lib/limits";

/** 官方把每段至少 10 秒列為下限。 */
const MIN_SECONDS = 10;

/** S2 系列的方括號情緒標記，直接寫在台詞裡。 */
const EMOTIONS = [
  { tag: "[happy]", label: "開心" },
  { tag: "[sad]", label: "難過" },
  { tag: "[angry]", label: "生氣" },
  { tag: "[excited]", label: "興奮" },
  { tag: "[calm]", label: "平靜" },
  { tag: "[whispering]", label: "耳語" },
];

const LS_MODEL = "voicelab.model.v1";

function probeDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = "metadata";
    a.onloadedmetadata = () => {
      const d = a.duration;
      if (Number.isFinite(d) && d > 0) resolve(d);
      else reject(new Error("讀不到長度"));
    };
    a.onerror = () => reject(new Error("瀏覽器無法解碼這個音檔"));
    a.src = url;
  });
}

export default function Page() {
  const [gate, setGate] = useState<AppGate>("checking");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginErr, setLoginErr] = useState<string | null>(null);

  // 建模
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [sampleUrl, setSampleUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [durationErr, setDurationErr] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [modelId, setModelId] = useState("");
  const [modelTitle, setModelTitle] = useState("");

  // 生成
  const [text, setText] = useState("聽起來像我的話就成功了。");
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(0);
  const [temperature, setTemperature] = useState(0.7);
  const [topP, setTopP] = useState(0.7);
  const [format, setFormat] = useState("mp3");
  const [generating, setGenerating] = useState(false);
  const [genErr, setGenErr] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  const taRef = useRef<HTMLTextAreaElement>(null);

  const refreshHealth = useCallback(async (): Promise<AppGate> => {
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as {
        authenticated?: boolean;
        accessConfigured?: boolean;
        fishConfigured?: boolean;
      };
      const next = resolveHealthState(response.status, body);
      setGate(next);
      return next;
    } catch {
      setGate("unavailable");
      return "unavailable";
    }
  }, []);

  useEffect(() => {
    let alive = true;

    async function boot() {
      let saved: { id?: string; title?: string } | null = null;
      try {
        const raw = localStorage.getItem(LS_MODEL);
        if (raw) saved = JSON.parse(raw) as { id?: string; title?: string };
      } catch {
        /* localStorage 讀不到就算了，不影響功能 */
      }

      const nextGate = await refreshHealth();

      if (!alive) return;
      if (nextGate === "ready" && saved?.id) {
        setModelId(saved.id);
        setModelTitle(saved.title ?? "");
      }
    }

    void boot();
    return () => {
      alive = false;
    };
  }, [refreshHealth]);

  // 換檔或離開時回收 object URL，避免記憶體累積
  useEffect(() => () => { if (sampleUrl) URL.revokeObjectURL(sampleUrl); }, [sampleUrl]);
  useEffect(() => () => { if (resultUrl) URL.revokeObjectURL(resultUrl); }, [resultUrl]);

  const onPick = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0] ?? null;
      setCreateErr(null);
      setDuration(null);
      setDurationErr(null);
      setSampleUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
      setFile(f);
      if (!f) return;

      const url = URL.createObjectURL(f);
      setSampleUrl(url);
      if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 60));

      try {
        setDuration(await probeDuration(url));
      } catch {
        setDurationErr("瀏覽器讀不出這個檔案的長度。檔案還是可以送出，但長度由 Fish Audio 那邊判斷。");
      }
    },
    [title],
  );

  const tooShort = duration !== null && duration < MIN_SECONDS;
  const fileTooLarge = file ? isVoiceFileTooLarge(file.size) : false;
  const canCreate = Boolean(file) && consent && !tooShort && !fileTooLarge && title.trim().length > 0 && !creating;

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginErr(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "登入失敗。");
      setPassword("");
      await refreshHealth();
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : String(err));
    } finally {
      setLoggingIn(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setGate("locked");
    setPassword("");
    setResultUrl(null);
  }

  async function createModel() {
    setCreating(true);
    setCreateErr(null);
    try {
      const fd = new FormData();
      fd.append("voice", file as File);
      fd.append("title", title.trim());
      const res = await fetch("/api/model", { method: "POST", body: fd });
      const j = (await res.json()) as { id?: string; title?: string; error?: string };
      if (res.status === 401) setGate("locked");
      if (!res.ok || !j.id) throw new Error(j.error ?? `建模失敗（${res.status}）`);
      setModelId(j.id);
      setModelTitle(j.title ?? title.trim());
      try {
        localStorage.setItem(LS_MODEL, JSON.stringify({ id: j.id, title: j.title }));
      } catch {
        /* 存不進去不影響這一輪使用 */
      }
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }

  function insertTag(tag: string) {
    const ta = taRef.current;
    if (!ta) {
      setText((t) => t + tag);
      return;
    }
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    setText(text.slice(0, s) + tag + text.slice(e));
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + tag.length, s + tag.length);
    });
  }

  async function generate() {
    setGenerating(true);
    setGenErr(null);
    setResultUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          reference_id: modelId.trim(),
          format,
          speed,
          volume,
          temperature,
          top_p: topP,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401) setGate("locked");
        throw new Error(j.error ?? `生成失敗（${res.status}）`);
      }
      const blob = await res.blob();
      setResultUrl(URL.createObjectURL(blob));
    } catch (err) {
      setGenErr(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  }

  const blocked = gate !== "ready";
  const showWorkspace = gate === "ready" || gate === "missing-key";

  return (
    <div className="wrap">
      <header className="hero">
        <div>
          <a className="home-link" href="https://treefar.link/">← treefar.link</a>
          <p className="eyebrow">VOICE LAB</p>
          <h1>配音實驗室</h1>
          <p className="lede">
            上傳自己的聲音、輸入台詞、下載成品。金鑰只留在伺服器端，生成固定使用免費的{" "}
            <code>s2.1-pro-free</code>。
          </p>
        </div>
        {(gate === "ready" || gate === "missing-key") && (
          <button className="ghost compact" type="button" onClick={logout}>登出</button>
        )}
      </header>

      {gate === "checking" && (
        <div className="status">
          <span className="dot" />
          <div>正在連線到安全伺服器…</div>
        </div>
      )}
      {gate === "ready" && (
        <div className="status ok">
          <span className="dot ok" />
          <div>安全連線完成，可以開始配音。</div>
        </div>
      )}
      {gate === "locked" && (
        <section className="login-card" aria-labelledby="login-title">
          <div className="lock-icon" aria-hidden="true">●</div>
          <div>
            <p className="eyebrow">PRIVATE TOOL</p>
            <h2 id="login-title">請輸入配音實驗室密碼</h2>
            <p className="login-copy">這道門會保護 Fish Audio 金鑰與語音生成額度。</p>
          </div>
          <form className="login-form" onSubmit={login}>
            <label htmlFor="access-password">存取密碼</label>
            <div className="login-row">
              <input
                id="access-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
              <button type="submit" disabled={loggingIn || !password}>
                {loggingIn ? "驗證中…" : "進入實驗室"}
              </button>
            </div>
            {loginErr && <div className="err" role="alert">{loginErr}</div>}
          </form>
        </section>
      )}
      {gate === "missing-key" && (
        <div className="status bad">
          <span className="dot bad" />
          <div style={{ flex: 1 }}>
            <b>伺服器還沒設定 FISH_API_KEY，配音功能暫停。</b>
            <div className="setup">
              <ol>
                <li>
                  到 <code>https://fish.audio/app/api-keys/</code> 建立一把金鑰。
                </li>
                <li>
                  在伺服器環境變數或本機 <code>.env.local</code> 寫入：
                  <pre>FISH_API_KEY=你的金鑰</pre>
                </li>
                <li>
                  存檔後<b>重新啟動</b>開發伺服器。環境變數不會熱更新。
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}
      {gate === "server-setup" && (
        <div className="status bad">
          <span className="dot bad" />
          <div>
            <b>伺服器尚未完成安全設定。</b>
            <p className="hint">部署端必須同時設定 VOICELAB_ACCESS_PASSWORD 與 FISH_API_KEY。</p>
          </div>
        </div>
      )}
      {gate === "unavailable" && (
        <div className="status bad" role="alert">
          <span className="dot bad" />
          <div>目前連不上配音伺服器，請稍後重新整理。</div>
        </div>
      )}

      {showWorkspace && <>
      {/* 步驟一：上傳與建模 */}
      <section className={`card${blocked ? " dim" : ""}`}>
        <h2>
          <span className={`n${modelId ? " done" : ""}`}>1</span>建立你的聲音模型
        </h2>
        <p className="desc">
          上傳一段自己的錄音。至少 {MIN_SECONDS} 秒，一到兩分鐘效果更好。模型一律建成 private。
        </p>

        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>我擁有此聲音，或已取得聲音本人的明確授權。</span>
        </label>

        <div style={{ marginTop: 15 }}>
          <label>聲音樣本（WAV、MP3、M4A、OPUS，網頁版上限 4 MB）</label>
          <input type="file" accept=".wav,.mp3,.m4a,.opus,audio/*" onChange={onPick} />
        </div>

        {fileTooLarge && (
          <p className="hint bad">檔案超過 4 MB。請轉成 MP3、M4A 或 OPUS，再保留 60 到 120 秒內容。</p>
        )}

        {sampleUrl && (
          <>
            <audio controls src={sampleUrl} />
            {duration !== null && (
              <p className={`hint ${tooShort ? "bad" : "ok"}`}>
                長度 {duration.toFixed(1)} 秒
                {tooShort
                  ? `　不足 ${MIN_SECONDS} 秒，無法建模。請換一段更長的錄音。`
                  : "　符合下限。"}
              </p>
            )}
            {durationErr && <p className="hint bad">{durationErr}</p>}
          </>
        )}

        <div style={{ marginTop: 15 }}>
          <label>模型名稱（Fish Audio 的必填欄位，缺了會回 422）</label>
          <input
            type="text"
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：我的聲音 2026-08"
          />
        </div>

        <div className="row">
          <button onClick={createModel} disabled={!canCreate}>
            {creating ? "建立中…" : "建立聲音模型"}
          </button>
          {!consent && <span className="hint">要先勾選授權確認。</span>}
        </div>

        {createErr && <div className="err">{createErr}</div>}

        {modelId && (
          <p className="hint ok" style={{ marginTop: 14 }}>
            目前使用的模型：{modelTitle || "（未命名）"}　<span className="mono">{modelId}</span>
          </p>
        )}
      </section>

      {/* 步驟二：或用現成聲線 */}
      <section className={`card${blocked ? " dim" : ""}`}>
        <h2>
          <span className="n">2</span>或者，直接用現成聲線
        </h2>
        <p className="desc">
          不想用自己的聲音就跳過步驟一。到 fish.audio 的聲音庫試聽，把該聲音的 ID 貼進來。
        </p>
        <label>Voice / Model ID</label>
        <input
          type="text"
          value={modelId}
          onChange={(e) => {
            setModelId(e.target.value);
            setModelTitle("");
          }}
          placeholder="貼上 ID，或留空使用預設聲音"
        />
        <p className="hint">留空的話會用 Fish Audio 的預設聲音，不會用到你的模型。</p>
      </section>

      {/* 步驟三：生成 */}
      <section className={`card${blocked ? " dim" : ""}`}>
        <h2>
          <span className="n">3</span>輸入台詞並生成
        </h2>
        <p className="desc">情緒標記直接寫在台詞裡，寫在哪一句前面就影響那一句。</p>

        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="要唸的內容。也可以貼英文文章，聲音身分會保留。"
        />

        <div className="row" style={{ marginTop: 10 }}>
          {EMOTIONS.map((em) => (
            <button key={em.tag} className="chip" onClick={() => insertTag(em.tag)} type="button">
              {em.label} {em.tag}
            </button>
          ))}
        </div>

        <div className="grid" style={{ marginTop: 20 }}>
          <div>
            <label>語速（官方 0.5–2.0）</label>
            <div className="slider">
              <input
                type="range" min={0.5} max={2} step={0.05}
                value={speed} onChange={(e) => setSpeed(Number(e.target.value))}
              />
              <span className="val">{speed.toFixed(2)}</span>
            </div>
          </div>
          <div>
            <label>音量 dB（官方未公布範圍）</label>
            <div className="slider">
              <input
                type="range" min={-20} max={20} step={1}
                value={volume} onChange={(e) => setVolume(Number(e.target.value))}
              />
              <span className="val">{volume > 0 ? `+${volume}` : volume}</span>
            </div>
          </div>
          <div>
            <label>表現變化 temperature（0–1）</label>
            <div className="slider">
              <input
                type="range" min={0} max={1} step={0.05}
                value={temperature} onChange={(e) => setTemperature(Number(e.target.value))}
              />
              <span className="val">{temperature.toFixed(2)}</span>
            </div>
          </div>
          <div>
            <label>多樣性 top_p（0–1）</label>
            <div className="slider">
              <input
                type="range" min={0} max={1} step={0.05}
                value={topP} onChange={(e) => setTopP(Number(e.target.value))}
              />
              <span className="val">{topP.toFixed(2)}</span>
            </div>
          </div>
          <div>
            <label>輸出格式</label>
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="mp3">MP3</option>
              <option value="wav">WAV</option>
              <option value="opus">OPUS</option>
            </select>
          </div>
        </div>

        <div className="row">
          <button onClick={generate} disabled={generating || !text.trim()}>
            {generating ? "生成中…" : resultUrl ? "重新生成" : "生成語音"}
          </button>
          {resultUrl && (
            <a href={resultUrl} download={`voice-lab.${format}`}>
              <button className="ghost" type="button">下載 {format.toUpperCase()}</button>
            </a>
          )}
        </div>

        {genErr && <div className="err">{genErr}</div>}
        {resultUrl && <audio controls src={resultUrl} />}
      </section>
      </>}
    </div>
  );
}
