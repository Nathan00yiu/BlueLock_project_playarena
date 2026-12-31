/**
 * Blue Lock "Impact Loader" intro transition — framework-free port.
 * Ported 1:1 from BlueLock_project/src/components/ImpactLoader.tsx.
 *
 * Timeline (ms):  0 LOCK -> 780 FLASH -> 1220 SLICE -> 1750 DONE (removed)
 * prefers-reduced-motion: skips the animation, done after 220ms.
 *
 * Usage:
 *   import { playImpactLoader } from "./impact-loader.js";
 *   playImpactLoader({ onComplete: () => startGame() });
 *   // or: await playImpactLoader();
 */
export function playImpactLoader(options = {}) {
  const {
    onComplete,
    labelInit = "BLUE LOCK // INITIALIZING",
    labelEngaged = "EGO LOCK // ENGAGED",
    ariaLabel = "Loading Blue Lock Ego Arena",
    zIndex = 9999,
  } = options;
  const reducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  injectStyles();
  const root = document.createElement("div");
  root.className = "bl-impact";
  root.setAttribute("role", "status");
  root.setAttribute("aria-label", ariaLabel);
  root.style.zIndex = String(zIndex);
  root.innerHTML = `
    <div class="bl-impact__blade bl-impact__blade--top"><div class="bl-impact__halftone"></div></div>
    <div class="bl-impact__blade bl-impact__blade--bottom"><div class="bl-impact__halftone"></div></div>
    <div class="bl-impact__beam"></div>
    <div class="bl-impact__speed"></div>
    <div class="bl-impact__center">
      <div class="bl-impact__reticle-wrap">
        <svg class="bl-impact__reticle" viewBox="0 0 160 160" fill="none">
          <polygon points="80,10 146,58 121,136 39,136 14,58" stroke="#00D1FF" stroke-width="2.2"
                   style="filter:drop-shadow(0 0 12px rgba(0,209,255,0.85))"/>
          <polygon points="80,22 134,62 114,126 46,126 26,62" stroke="#F5F5F5" stroke-width="0.9"
                   stroke-dasharray="6 4" opacity="0.7"/>
          <line x1="80" y1="0" x2="80" y2="28" stroke="#00D1FF" stroke-width="1.5"/>
          <line x1="80" y1="132" x2="80" y2="160" stroke="#00D1FF" stroke-width="1.5"/>
          <line x1="0" y1="80" x2="28" y2="80" stroke="#00D1FF" stroke-width="1.5"/>
          <line x1="132" y1="80" x2="160" y2="80" stroke="#00D1FF" stroke-width="1.5"/>
          <path d="M38 80 Q80 46 122 80 Q80 114 38 80 Z" stroke="#F5F5F5" stroke-width="1.8"
                fill="rgba(0,209,255,0.08)"/>
          <circle cx="80" cy="80" r="14" stroke="#00D1FF" stroke-width="2.2" fill="#050507"/>
          <circle cx="80" cy="80" r="5" fill="#00D1FF"/>
        </svg>
      </div>
      <div class="bl-impact__label">
        <span class="bl-impact__dot"></span>
        <span class="bl-impact__text"></span>
      </div>
    </div>`;
  const text = root.querySelector(".bl-impact__text");
  text.textContent = labelInit;
  document.body.appendChild(root);
  return new Promise((resolve) => {
    const timers = [];
    const finish = () => {
      root.remove();
      if (onComplete) onComplete();
      resolve();
    };
    if (reducedMotion) {
      timers.push(setTimeout(finish, 220));
      return;
    }
    timers.push(
      setTimeout(() => {
        root.dataset.phase = "flash";
        text.textContent = labelEngaged;
      }, 780)
    );
    timers.push(
      setTimeout(() => {
        root.dataset.phase = "slice";
        text.textContent = labelInit;
      }, 1220)
    );
    timers.push(setTimeout(finish, 1750));
  });
}
function injectStyles() {
  if (document.getElementById("bl-impact-styles")) return;
  const style = document.createElement("style");
  style.id = "bl-impact-styles";
  style.textContent = `
  .bl-impact { position: fixed; inset: 0; pointer-events: none; overflow: hidden; user-select: none; }
  .bl-impact__blade {
    position: absolute; inset: 0; background: #050507;
    transition: transform 500ms cubic-bezier(0.77, 0, 0.175, 1);
    transform: translate3d(0, 0, 0);
  }
  .bl-impact__blade--top    { clip-path: polygon(0 0, 100% 0, 100% 48%, 0 62%); }
  .bl-impact__blade--bottom { clip-path: polygon(0 62%, 100% 48%, 100% 100%, 0 100%); }
  .bl-impact[data-phase="slice"] .bl-impact__blade--top    { transform: translate3d(-10%, -105%, 0); }
  .bl-impact[data-phase="slice"] .bl-impact__blade--bottom { transform: translate3d(10%, 105%, 0); }
  .bl-impact__halftone {
    position: absolute; inset: 0; opacity: 0.4;
    background-image: radial-gradient(rgba(245,245,245,0.14) 0.75px, transparent 0.75px);
    background-size: 5px 5px;
  }
  .bl-impact__beam {
    position: absolute; left: -10%; top: 55%; width: 120%; height: 3px;
    background: #00D1FF; box-shadow: 0 0 24px #00D1FF, 0 0 60px #0066FF;
    transform: rotate(-6.5deg); transform-origin: center;
    opacity: 0; transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
  }
  .bl-impact[data-phase="flash"] .bl-impact__beam,
  .bl-impact[data-phase="slice"] .bl-impact__beam { opacity: 1; }
  .bl-impact__speed {
    position: absolute; inset: 0; opacity: 0;
    transition: opacity 200ms cubic-bezier(0.4, 0, 0.2, 1);
    background-image: repeating-linear-gradient(-16deg, transparent 0px, transparent 14px,
      rgba(0,209,255,0.22) 14px, rgba(0,209,255,0.22) 16px);
  }
  .bl-impact[data-phase="flash"] .bl-impact__speed { opacity: 0.9; }
  .bl-impact__center {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    opacity: 1; transform: scale(1);
    transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
  }
  .bl-impact[data-phase="slice"] .bl-impact__center { opacity: 0; transform: scale(1.25); }
  .bl-impact__reticle-wrap { position: relative; width: 128px; height: 128px; display: flex; align-items: center; justify-content: center; }
  @media (min-width: 768px) { .bl-impact__reticle-wrap { width: 160px; height: 160px; } }
  .bl-impact__reticle {
    width: 100%; height: 100%;
    transition: transform 200ms cubic-bezier(0.4, 0, 0.2, 1);
    animation: bl-reticle-pulse 1.1s ease-in-out infinite;
  }
  .bl-impact[data-phase="flash"] .bl-impact__reticle { animation: none; transform: scale(1.1); }
  @keyframes bl-reticle-pulse {
    0%, 100% { opacity: 0.85; transform: scale(1); }
    50%      { opacity: 1;    transform: scale(1.06); }
  }
  .bl-impact__label {
    margin-top: 20px; display: flex; align-items: center; gap: 12px;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px; letter-spacing: 0.28em; text-transform: uppercase;
  }
  .bl-impact__dot { display: inline-block; width: 8px; height: 8px; background: #00D1FF; box-shadow: 0 0 10px #00D1FF; }
  .bl-impact__text { color: rgba(245,245,245,0.9); }
  @media (prefers-reduced-motion: reduce) { .bl-impact__reticle { animation: none !important; } }
  `;
  document.head.appendChild(style);
}
