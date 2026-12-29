// Pure HTML views and inline SVG icon set for EURO HAUL.
import { fmtMoney, levelInfo } from './config.js';

const P = {
  sound: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7"/><path d="M19 6a8.5 8.5 0 010 12"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 00.34 1.88l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.88-.34 1.7 1.7 0 00-1.03 1.56V21a2 2 0 11-4 0v-.09A1.7 1.7 0 007.9 19.3a1.7 1.7 0 00-1.88.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 003.7 15a1.7 1.7 0 00-1.56-1.03H2a2 2 0 110-4h.09A1.7 1.7 0 003.7 8.9a1.7 1.7 0 00-.34-1.88l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 008.1 3.7h.08A1.7 1.7 0 009.2 2.1V2a2 2 0 114 0v.09a1.7 1.7 0 001.03 1.56 1.7 1.7 0 001.88-.34l.06-.06a2 2 0 112.83 2.83l-.06.06a1.7 1.7 0 00-.34 1.88v.08a1.7 1.7 0 001.56 1.03H22a2 2 0 110 4h-.09A1.7 1.7 0 0019.4 15z"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.2 9a2.9 2.9 0 115.4 1.5c-.8 1.1-2.6 1.5-2.6 3"/><circle cx="12" cy="17.3" r=".7" fill="currentColor" stroke="none"/>',
  career: '<path d="M8 7h8a2 2 0 012 2v9a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2z"/><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M10 12h4M10 15.5h4"/>',
  free: '<path d="M5 20l3-13 4 5 3-8 4 16"/><circle cx="12" cy="10" r="1" fill="currentColor" stroke="none"/>',
  garage: '<path d="M14.5 4.5a5 5 0 00-5.9 6.7L3 16.8V21h4.2l5.6-5.6a5 5 0 006.7-5.9l-3 3-3.4-.6-.6-3.4 3-3z"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".8" fill="currentColor" stroke="none"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  truck: '<path d="M2.5 16.5V6.5h11v10M13.5 9.5h4l3 3.5v3.5h-7"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  home: '<path d="M4 11l8-7 8 7v8.5a1 1 0 01-1 1h-4.5V15h-5v5.5H5a1 1 0 01-1-1z"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" stroke="none"/>',
  camera: '<path d="M3.5 8.5h3.2L8.5 6h7l1.8 2.5h3.2v10h-17z"/><circle cx="12" cy="13.2" r="3.2"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7"/>',
  reset: '<path d="M4 4v6h6"/><path d="M5.2 15a8 8 0 102-8.5L4 10"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  warning: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 9.5v5"/><circle cx="12" cy="17.2" r=".8" fill="currentColor" stroke="none"/>',
  cargo: '<path d="M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8L12 12.5 20.5 8M12 12.5v8"/>',
  indL: '<path d="M15 5l-7 7 7 7"/>',
  indR: '<path d="M9 5l7 7-7 7"/>',
  horn: '<path d="M4 10v4h4l5 3.5v-11L8 10H4z"/><path d="M16 9.2a4.2 4.2 0 010 5.6M18.8 6.5a8 8 0 010 11"/>',
  recover: '<path d="M4 11a8 8 0 111.8 5.2"/><path d="M4 5v6h6"/><circle cx="12" cy="14" r="1.6"/>',
  high: '<path d="M12 3.5a5.5 5.5 0 015.5 5.5c0 3.5-5.5 11-5.5 11S6.5 12.5 6.5 9A5.5 5.5 0 0112 3.5z"/><path d="M9.5 9h5"/>',
  fuel: '<path d="M4 20V5a1 1 0 011-1h7a1 1 0 011 1v15M3 20h11M5.5 8h6v4h-6zM13 8h2l3 3v6.5a1.5 1.5 0 01-3 0V11"/>',
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
};

export function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export function fmtRemain(hours) {
  const total = Math.max(0, Math.ceil(hours * 60));
  const h = Math.floor(total / 60), m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function fmtRemainSigned(hours) {
  if (hours < 0) return `-${fmtRemain(-hours)}`;
  return fmtRemain(hours);
}

export function ticketHTML(job) {
  return `<button class="job-ticket" data-action="start-job" data-job-id="${job.id}" aria-label="${job.from.jp}から${job.to.jp}へ ${job.cargo.name} ${fmtMoney(job.base)}">
    <div class="jt-top">
      <div class="jt-route"><span>${job.from.code}</span><span class="arr">→</span><span class="code-dest">${job.to.code}</span></div>
      <div class="jt-payout">${fmtMoney(job.base)}</div>
    </div>
    <div class="jt-mid">
      <span class="jt-meta"><b>${job.cargo.name}</b><span>${job.weight.toFixed(1)} t</span><span>·</span><span>${job.distKm} km</span></span>
      <span class="jt-time">期限 ${job.deadlineHours}h</span>
    </div>
    <div class="jt-mid" style="margin-top:6px">
      <span class="jt-tag ${job.general ? 'general' : ''}">${job.tag}</span>
      <span class="jt-time">${job.from.jp} → ${job.to.jp}</span>
    </div>
  </button>`;
}

export function jobRowHTML(job) {
  return `<article class="job-row">
    <div>
      <div class="jr-route">
        <span class="jr-code">${job.from.country}</span>
        <div class="jr-cities"><span>${job.from.code}</span><span class="arr">→</span><span class="to">${job.to.code}</span></div>
      </div>
      <div class="jr-names">${job.from.jp} → ${job.to.jp} · ${job.from.company}</div>
    </div>
    <div class="jr-info">
      <div class="row"><b>${job.cargo.name}</b><span>${job.weight.toFixed(1)} t</span><span class="jt-tag ${job.general ? 'general' : ''}">${job.tag}</span></div>
      <div class="row"><span>${job.distKm} km</span><span>·</span><span>期限 ${job.deadlineHours} 時間</span><span>·</span><span>XP +${job.xp}</span></div>
    </div>
    <div class="jr-pay">
      <b>${fmtMoney(job.base)}</b>
      <small>時間ボーナス最大 +${fmtMoney(job.timeBonus)}</small>
      <button class="m-btn primary" data-action="start-job" data-job-id="${job.id}">この荷物を運ぶ</button>
    </div>
  </article>`;
}

export function jobCardHTML(job, phase) {
  if (!job) return '';
  const loading = phase === 'loading';
  return `<div class="jc-head">
      <span class="jc-phase ${loading ? '' : 'deliver'}"><i></i>${loading ? '積み込みへ' : '配送中'}</span>
      <span class="jc-time" data-jc="time">残り --:--</span>
    </div>
    <div class="jc-route">
      <div class="jc-city"><small>${job.from.code}</small><b>${job.from.jp}</b></div>
      <span class="jc-road">→</span>
      <div class="jc-city"><small>${job.to.code}</small><b>${job.to.jp}</b></div>
    </div>
    <div class="jc-cargo">
      <span class="dot" style="background:${job.cargo.color}"></span><b>${job.cargo.name}</b><span>${job.weight.toFixed(1)} t</span>
      <span class="jt-tag ${job.general ? 'general' : ''}">${job.tag}</span>
    </div>
    <div class="jc-progress"><i data-jc="progress"></i></div>
    <div class="jc-foot"><span data-jc="info">${loading ? `${job.from.company} で積み込み` : `${job.distKm} km · ${job.to.company}`}</span><b>${fmtMoney(job.base)}</b></div>`;
}

export function freeJobCardHTML(city) {
  return `<div class="jc-head">
      <span class="jc-phase free"><i></i>フリードライブ</span>
      <span class="jc-time" data-jc="time"></span>
    </div>
    <div class="jc-free-title">自由走行モード</div>
    <p class="jc-free-desc">5つの都市を結ぶ環状高速を自由に走行できます。配送の仕事はメインメニューのジョブボードから。</p>
    <div class="jc-free-foot"><span>現在の拠点</span><b>${city.jp} ${city.code}</b></div>`;
}

export function jobsModalHTML(jobs, profile, city, afterComplete) {
  return `<div class="modal-card wide">
    <div class="m-head">
      <div>
        <div class="m-eyebrow">CAREER BOARD</div>
        <h2 class="m-title">ジョブボード</h2>
        <p class="m-sub">荷物を選んで配送を開始しましょう。まず会社の配送センターで積み込み、その後、目的地の配送センターへ向かいます。</p>
      </div>
      <button class="m-close" data-action="close-modal" aria-label="閉じる">${icon('close')}</button>
    </div>
    <div class="jobs-context">
      <span class="city-pill"><span class="code">${city.code}</span>${city.jp} · ${city.country}</span>
      <small>${afterComplete ? '配送完了 — 新しい案件を選べます' : `現在地の配送拠点 · 配送完了 ${profile.deliveries} 件`}</small>
    </div>
    <div class="job-list">${jobs.map(jobRowHTML).join('')}</div>
    <div class="jobs-note">${icon('info')}<span>積み込み・荷降ろしは、配送エリア内でトラックを完全に停止すると自動で始まります。期限を守り、接触なしで届けるとボーナスを獲得できます。</span></div>
  </div>`;
}

export function garageModalHTML(profile, city, paints) {
  const info = levelInfo(profile.xp);
  return `<div class="modal-card">
    <div class="m-head">
      <div>
        <div class="m-eyebrow">FLEET GARAGE</div>
        <h2 class="m-title">ガレージ</h2>
        <p class="m-sub">愛車のボディカラーを変更できます。カラーは即座にトレーラーのラッピングにも反映されます。</p>
      </div>
      <button class="m-close" data-action="close-modal" aria-label="閉じる">${icon('close')}</button>
    </div>
    <div class="garage-stats">
      <div class="gs-cell"><small>所持金</small><b>${fmtMoney(profile.money)}</b></div>
      <div class="gs-cell"><small>配送完了</small><b>${profile.deliveries} <span style="font-size:13px;font-family:var(--jp);font-weight:500;color:var(--muted)">件</span></b></div>
      <div class="gs-cell"><small>総走行距離</small><b>${Math.round(profile.distanceKm).toLocaleString('en-US')} <span style="font-size:13px;font-family:var(--jp);font-weight:500;color:var(--muted)">km</span></b></div>
      <div class="gs-cell"><small>ドライバーランク</small><b class="jp">${info.title}</b></div>
      <div class="gs-cell"><small>レベル</small><b>Lv.${info.level}</b></div>
      <div class="gs-cell"><small>現在の拠点</small><b>${city.code}</b></div>
    </div>
    <div style="margin-top:18px">
      <div class="paint-head"><b>ボディカラー</b><small>${paints.length} 色 · いつでも無料で変更可能</small></div>
      <div class="paint-grid">
        ${paints.map(p => `<button class="paint-swatch ${p.hex.toLowerCase() === String(profile.paint).toLowerCase() ? 'active' : ''}" data-action="paint" data-hex="${p.hex}" aria-pressed="${p.hex.toLowerCase() === String(profile.paint).toLowerCase()}">
          <span class="chip" style="background:${p.hex}"></span>
          <span class="pname"><b>${p.name}</b><small>${p.en}</small></span>
        </button>`).join('')}
      </div>
    </div>
    <div class="m-actions"><button class="m-btn primary" data-action="close-modal">完了</button></div>
  </div>`;
}

export function settingsModalHTML(profile, backLabel) {
  return `<div class="modal-card narrow">
    <div class="m-head">
      <div>
        <div class="m-eyebrow">SETTINGS</div>
        <h2 class="m-title">設定</h2>
        <p class="m-sub">サウンドや運転操作を自分好みに調整できます。</p>
      </div>
      <button class="m-close" data-action="close-modal" aria-label="閉じる">${icon('close')}</button>
    </div>
    <div class="set-list">
      <div class="set-row">
        <div class="lbl"><b>サウンド</b><small>エンジン音・ホーン・環境音を再生します</small></div>
        <button class="switch ${profile.muted ? '' : 'on'}" id="set-sound" role="switch" aria-checked="${!profile.muted}" aria-label="サウンド切替"></button>
      </div>
      <div class="set-row">
        <div class="lbl"><b>マスター音量</b><small>エンジン音や警告音の大きさ</small></div>
        <div class="range-wrap"><input type="range" id="set-volume" min="0" max="100" step="1" value="${Math.round(profile.volume * 100)}" aria-label="マスター音量"><output id="set-volume-out">${Math.round(profile.volume * 100)}%</output></div>
      </div>
      <div class="set-row">
        <div class="lbl"><b>ステアリング感度</b><small>ハンドルの反応の鋭さ（標準 100%）</small></div>
        <div class="range-wrap"><input type="range" id="set-steer" min="60" max="140" step="5" value="${Math.round(profile.steerSens * 100)}" aria-label="ステアリング感度"><output id="set-steer-out">${Math.round(profile.steerSens * 100)}%</output></div>
      </div>
      <div class="set-row">
        <div class="lbl"><b>セーブデータ</b><small>所持金・レベル・配送履歴・カラーを初期化します</small></div>
        <button class="m-btn danger" id="btn-reset-save" style="min-height:38px;padding:0 13px;font-size:12px">リセット</button>
      </div>
    </div>
    <div class="m-actions"><button class="m-btn primary" data-action="close-modal">${backLabel || '完了'}</button></div>
  </div>`;
}

export function helpModalHTML() {
  return `<div class="modal-card wide">
    <div class="m-head">
      <div>
        <div class="m-eyebrow">DRIVER HANDBOOK</div>
        <h2 class="m-title">あそびかた</h2>
        <p class="m-sub">EURO HAUL は、5つのヨーロッパ都市をめぐる環状高速で貨物を届ける3Dトラック配送シミュレーターです。</p>
      </div>
      <button class="m-close" data-action="close-modal" aria-label="閉じる">${icon('close')}</button>
    </div>
    <div class="help-grid">
      <div class="help-block">
        <h3>キーボード操作</h3>
        <div class="ctrl-list">
          <div class="ctrl-line"><span>アクセル</span><span class="keys"><kbd>W</kbd><kbd>↑</kbd></span></div>
          <div class="ctrl-line"><span>ブレーキ / バック</span><span class="keys"><kbd>S</kbd><kbd>↓</kbd></span></div>
          <div class="ctrl-line"><span>ステアリング</span><span class="keys"><kbd>A</kbd><kbd>D</kbd><kbd>←</kbd><kbd>→</kbd></span></div>
          <div class="ctrl-line"><span>ハンドブレーキ</span><span class="keys"><kbd>SPACE</kbd></span></div>
          <div class="ctrl-line"><span>ウインカー（左 / 右）</span><span class="keys"><kbd>Q</kbd><kbd>E</kbd></span></div>
          <div class="ctrl-line"><span>ホーン</span><span class="keys"><kbd>H</kbd></span></div>
          <div class="ctrl-line"><span>カメラ切替</span><span class="keys"><kbd>C</kbd></span></div>
          <div class="ctrl-line"><span>ハイビーム切替</span><span class="keys"><kbd>F</kbd></span></div>
          <div class="ctrl-line"><span>車線に復帰</span><span class="keys"><kbd>R</kbd></span></div>
          <div class="ctrl-line"><span>一時停止</span><span class="keys"><kbd>ESC</kbd></span></div>
        </div>
      </div>
      <div class="help-block">
        <h3>配送の流れ</h3>
        <ol class="help-steps">
          <li><b>ジョブを選ぶ：</b>メインメニューまたはジョブボードから、荷物と目的地を選びます。</li>
          <li><b>積み込み：</b>青いルートに沿って出発都市の配送センターへ入り、黄色い枠内でトラックを停めます。停車が 1.1 秒続くと積み込み完了です。</li>
          <li><b>配送：</b>高速道路へ合流し、環状線を進みます。右側のミニマップとコンパス、路面のルート表示が目的地を示します。</li>
          <li><b>荷降ろし：</b>目的地の配送センターで停車すると荷降ろしが始まり、報酬と XP を獲得します。</li>
        </ol>
      </div>
      <div class="help-block">
        <h3>運転のコツ</h3>
        <div class="ctrl-list">
          <div class="ctrl-line"><span>制限速度は 100 km/h（都市付近は 80 km/h）。カーブでは手前でブレーキを。</span></div>
          <div class="ctrl-line"><span>路外やガードレールに接触すると大きく減速します。落ち着いてハンドルを戻しましょう。</span></div>
          <div class="ctrl-line"><span>トレーラーはカーブで内側に大きく膨らみます。交差点や配送センターへの進入はゆっくりと。</span></div>
          <div class="ctrl-line"><span>接触ゼロで届けると安全運転ボーナス、早着なら時間ボーナスを獲得できます。</span></div>
        </div>
      </div>
      <div class="help-block">
        <h3>タッチ操作</h3>
        <div class="ctrl-list">
          <div class="ctrl-line"><span>画面左下の矢印でステアリング、右下のペダルでアクセルとブレーキ。</span></div>
          <div class="ctrl-line"><span>その上の小さなボタンでウインカー、ホーン、カメラ、ハイビーム、車線復帰を操作できます。</span></div>
          <div class="ctrl-line"><span>右上の一時停止ボタンから、設定・ヘルプ・メニューへ移動できます。</span></div>
          <div class="ctrl-line"><span>スマートフォンは縦向き・横向きの両方に対応しています。</span></div>
        </div>
      </div>
    </div>
    <div class="m-actions"><button class="m-btn primary" data-action="close-modal">了解</button></div>
  </div>`;
}

export function pauseModalHTML(job, phase, profile) {
  const summary = job
    ? `<div class="pause-summary"><span class="ps-icon">${icon('truck')}</span><div><b>${job.from.code} → ${job.to.code} · ${job.cargo.name} ${job.weight.toFixed(1)} t</b><small>${phase === 'loading' ? '積み込み先へ移動中' : '配送中'} · ${fmtMoney(job.base)}</small></div></div>`
    : `<div class="pause-summary"><span class="ps-icon">${icon('truck')}</span><div><b>フリードライブ</b><small>自由走行中 · 所持金 ${fmtMoney(profile.money)}</small></div></div>`;
  return `<div class="modal-card narrow">
    <div class="m-head">
      <div>
        <div class="m-eyebrow">PAUSED</div>
        <h2 class="m-title">一時停止</h2>
      </div>
      <button class="m-close" data-action="close-modal" aria-label="再開">${icon('close')}</button>
    </div>
    ${summary}
    <div class="pause-menu">
      <button class="m-btn primary" data-action="close-modal">${icon('play')}ドライブを再開<span class="arrow">→</span></button>
      <button class="m-btn" data-action="open-settings">${icon('settings')}設定<span class="arrow">→</span></button>
      <button class="m-btn" data-action="open-help">${icon('help')}あそびかた<span class="arrow">→</span></button>
      <button class="m-btn danger" data-action="menu">${icon('home')}メインメニューへ戻る<span class="arrow">→</span></button>
    </div>
    ${job ? '<p class="m-sub" style="margin-top:12px;text-align:center;font-size:11px">※ メインメニューへ戻ると、進行中の配送は中断されます。</p>' : ''}
  </div>`;
}

export function completeModalHTML(job, result, profile, levelUp, newLevel, newTitle) {
  const zeroSafety = result.collisions > 0;
  return `<div class="modal-card complete-card">
    <div class="complete-badge">${icon('check')}</div>
    <div class="m-eyebrow" style="justify-content:center">DELIVERY COMPLETE</div>
    <h2 class="m-title">配送完了</h2>
    <p class="m-sub">${job.to.company} に貨物を無事に納品しました。</p>
    <div class="complete-route"><span>${job.from.code}</span><span class="arr">→</span><span class="to">${job.to.code}</span></div>
    <div class="payout-box">
      <div class="payout-total"><small>今回の報酬</small><b>${fmtMoney(result.total)}</b></div>
      <div class="payout-lines">
        <div class="payout-line"><span>基本報酬</span><b>${fmtMoney(job.base)}</b></div>
        <div class="payout-line ${result.timeBonus > 0 ? 'plus' : ''}"><span>時間ボーナス</span><b>+${fmtMoney(result.timeBonus)}</b></div>
        <div class="payout-line ${result.safetyBonus > 0 ? 'plus' : ''}"><span>安全運転ボーナス</span><b>${result.safetyBonus > 0 ? '+' + fmtMoney(result.safetyBonus) : zeroSafety ? '接触あり' : '—'}</b></div>
        ${result.latePenalty > 0 ? `<div class="payout-line minus"><span>遅延ペナルティ</span><b>-${fmtMoney(result.latePenalty)}</b></div>` : ''}
      </div>
    </div>
    <div class="complete-xp">
      <span>獲得 XP</span><span class="xp-chip">+${result.xp} XP</span>
      <span>·</span><span>${job.cargo.name} ${job.weight.toFixed(1)} t / ${job.distKm} km</span>
    </div>
    ${levelUp ? `<div class="levelup-banner">★ LEVEL UP — Lv.${newLevel} ${newTitle}</div>` : ''}
    <div class="m-actions">
      <button class="m-btn primary" data-action="next-job">${icon('next')}次の仕事を探す</button>
      <button class="m-btn ghost" data-action="menu">${icon('home')}メインメニュー</button>
    </div>
  </div>`;
}
