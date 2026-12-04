import { BRAND_NAME_EN, CHOPSTICKS, MARK, SPOON_HEAD, SPOON_STICK, SYMBOL_VIEWBOX, TAGLINE } from "./Wordmark";

// 처음 들어올 때 한 번 — 가운데에 수저가 놓이고, 심볼이 비켜서며 '먹킷 / MUKEAT' 이 펼쳐지고, 아래에 태그라인이 떠오른다 (약 2.7초 · 누르면 바로 넘어감)
// 2.3초에 화면이 아직 불러오는 중([data-loading])이면 다 그려질 때까지 남는다(최대 5초) — 실행 화면 뒤에 회색 틀 · 로딩이 한 번 더 나오지 않게 (65)
// 보일지는 그리기 전에 아래 스크립트가 정한다: 홈 화면 앱으로 열었거나 시작 · 홈 화면으로 들어온 세션의 첫 화면만
// 휴대폰 실행 화면은 빈 흰 화면(public/splash-512.png 투명) — 심볼은 이 애니메이션에서 처음 나온다
// 홈 화면 앱(standalone)은 페이지가 다 뜰 때까지 시스템 실행 화면(아이콘)이 덮는다 — 그 아래서 애니메이션이 다 지나가지 않게
// 멈춘 채(wait) 기다렸다가 load 뒤에 시작한다(늦어도 3초) (73)
// 지난 실행의 시간(화면 받기 · 불러옴 · 애니메이션 시작 · 끝)을 기기에 남긴다 — 설정 › 정보에서 실기기 숫자를 본다 (137)
export const SPLASH_SCRIPT = `try{var d=document.documentElement,s=sessionStorage,app=matchMedia("(display-mode: standalone)").matches;if(!s.getItem("mk_splash")&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(app||location.pathname==="/"||location.pathname==="/home")){s.setItem("mk_splash","1");var r={app:app},now=function(){return Math.round(performance.now())},sv=function(){try{var n=performance.getEntriesByType("navigation")[0];if(n){r.resp=Math.round(n.responseStart);r.load=Math.round(n.loadEventEnd)||undefined}r.at=Date.now();localStorage.setItem("mk_launch",JSON.stringify(r))}catch(e){}};addEventListener("pointerdown",function(){if(d.dataset.splash){r.skip=now();sv()}delete d.dataset.splash},{once:true});var t0,w=function(){if(!d.dataset.splash)return;if(Date.now()-t0<5000&&document.querySelector("[data-loading]"))return setTimeout(w,150);d.dataset.splash="out";r.out=now();sv();setTimeout(function(){delete d.dataset.splash},400)},go=function(){if(t0||!d.dataset.splash)return;t0=Date.now();r.go=now();d.dataset.splash="1";setTimeout(w,2300)};if(app){d.dataset.splash="wait";addEventListener("load",function(){requestAnimationFrame(go)},{once:true});setTimeout(go,3000)}else{d.dataset.splash="1";go()}}}catch(e){}`;

const m = MARK.lg;
const symbolWidth = Math.round(m.h * 0.7);

export function LaunchSplash() {
  return (
    <div className="launch-splash" aria-hidden="true" data-nosnippet>
      {/* 글자 로고(Wordmark) 와 같은 비율 — 심볼 높이 56 */}
      <div className="launch-lockup" style={{ gap: m.gap }}>
        <svg className="launch-symbol" height={m.h} width={symbolWidth} viewBox={SYMBOL_VIEWBOX}>
          <g className="launch-spoon">
            <path d={SPOON_STICK} />
            <ellipse {...SPOON_HEAD} />
          </g>
          {CHOPSTICKS.map((d, i) => (
            <path key={d} d={d} className="launch-chopstick" style={{ animationDelay: `${280 + i * 140}ms` }} />
          ))}
        </svg>
        <span className="launch-word" style={{ height: m.h }}>
          <span className="launch-ko" style={{ fontSize: m.ko, marginTop: m.nudge }}>
            먹킷
          </span>
          <span className="launch-en" style={{ fontSize: m.en }}>
            {BRAND_NAME_EN}
          </span>
        </span>
      </div>
      <span className="launch-tagline">
        <span className="launch-tagline-ko">{TAGLINE.ko}</span>
        <span className="launch-tagline-en">{TAGLINE.en}</span>
      </span>
    </div>
  );
}
