// 앱 안에서 지나온 경로 — 뒤로가기가 앱 밖으로 나가지 않게 판단하는 데만 쓴다
const KEY = "nav-stack";
const LENGTH_KEY = "nav-length";

function read(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function write(stack: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-50)));
  } catch {
    // 저장소를 못 쓰면 뒤로가기는 대체 경로로 간다
  }
}

// grew: 브라우저 기록이 한 칸 늘었나 — 안 늘었으면(replace · Suspense 안 redirect) 맨 위를 바꿔 넣는다 (180)
// 늘지 않은 이동을 쌓으면 기록보다 앱 기록이 길어져 뒤로가 앱 밖으로 나갔다
export function recordPath(path: string, grew = true) {
  const stack = read();
  if (stack.at(-1) === path) return;
  if (stack.at(-2) === path) stack.pop();
  else if (!grew && stack.length > 0) stack[stack.length - 1] = path;
  else stack.push(path);
  write(stack);
}

// 지난번 본 브라우저 기록 길이와 견줘 늘었는지 — 처음이면 늘었다고 본다
export function historyGrew(): boolean {
  const now = window.history.length;
  let before: number | null = null;
  try {
    const saved = sessionStorage.getItem(LENGTH_KEY);
    before = saved === null ? null : Number(saved);
    sessionStorage.setItem(LENGTH_KEY, String(now));
  } catch {
    // 저장소를 못 쓰면 늘었다고 본다(지금과 같은 동작)
  }
  return before === null || now > before;
}

// 시작(로그인) 화면 — 로그인 뒤 뒤로가기가 이 화면으로 돌아오지 않게 기록을 비운다 (160)
export function clearPaths() {
  write([]);
}

// 외부(소셜 로그인 등)를 거쳐 도착한 화면 — 여기서 앱 기록을 새로 시작해 뒤로가기가 외부 페이지로 가지 않게
export function restartAt(path: string) {
  write([path]);
}

// 뒤로 대신 상위 화면으로 바꿔 들어갈 때 — 지금 화면을 기록에서 빼야 다음 뒤로가기가 앱 밖으로 나가지 않는다 (158)
// 빼지 않으면 [지금, 상위]로 쌓여, 상위 화면의 뒤로가 브라우저 뒤로(로그인 페이지 등)가 되어 다시 이 화면으로 돌아왔다
export function forgetCurrent() {
  write(read().slice(0, -1));
}

export function canGoBack(): boolean {
  // 홈 화면 앱을 다시 열면 저장소는 남고 브라우저 기록은 비는 일이 있다 — 기록이 하나뿐이면 뒤로 갈 곳이 없다 (158)
  if (typeof window !== "undefined" && window.history.length <= 1) return false;
  return read().length > 1;
}
