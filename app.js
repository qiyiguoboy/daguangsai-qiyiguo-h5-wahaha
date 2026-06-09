const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const screens = {
  home: $("#homeScreen"),
  story: $("#storyScreen"),
  rules: $("#rulesScreen"),
  game: $("#gameScreen"),
  result: $("#resultScreen"),
};

const assets = {
  images: {
    playerNormal: "./player_normal.png",
    playerHappy: "./player_happy.png",
    playerSad: "./player_sad.png",
  },
  goodItems: [
    { src: "./product_green.png", type: "product", points: 3, heart: 0, label: "+3 可爱值" },
    { src: "./product_peach.png", type: "product", points: 3, heart: 0, label: "+3 可爱值" },
    { src: "./product_strawberry.png", type: "product", points: 3, heart: 0, label: "+3 可爱值" },
    { src: "./good_sun.png", type: "good", points: 1, heart: 0, label: "+1 营养值" },
    { src: "./good_calcium.png", type: "good", points: 1, heart: 0, label: "+1 钙能量" },
    { src: "./good_heart_star.png", type: "good", points: 1, heart: 1, label: "+1 童心" },
  ],
  badItems: [
    { src: "./bad_emo_soft.png", type: "bad", points: 0, heart: -1, label: "-1 童心" },
    { src: "./bad_homework_stack.png", type: "bad", points: 0, heart: -1, label: "-1 童心" },
    { src: "./bad_cloud_battery.png", type: "bad", points: 0, heart: -2, label: "-2 童心" },
    { src: "./bad_low_battery.png", type: "bad", points: 0, heart: -1, label: "-1 童心" },
  ],
};

const audio = {
  bgm: new Audio("./bgm.mp3"),
  collect: new Audio("./collect.wav"),
  bonus: new Audio("./bonus.mp3"),
  bad: new Audio("./bad.mp3"),
  success: new Audio("./success.mp3"),
  fail: new Audio("./fail.mp3"),
};

audio.bgm.loop = true;
audio.bgm.volume = 0.38;
audio.collect.volume = 0.56;
audio.bonus.volume = 0.48;
audio.bad.volume = 0.42;
audio.success.volume = 0.58;
audio.fail.volume = 0.48;

let muted = false;
let storyIndex = 0;
let storyTimers = [];
let animationFrame = 0;
let spawnTimer = 0;
let timeTimer = 0;
let gameStartedAt = 0;
let lastFrameAt = 0;
let score = 0;
let hearts = 5;
let timeLeft = 30;
let playerX = 0;
let isDragging = false;
let gameRunning = false;
let fallingItems = [];

const gameArea = $("#gameArea");
const player = $("#player");
const scoreText = $("#scoreText");
const heartText = $("#heartText");
const timeText = $("#timeText");
const comboText = $("#comboText");
const resultTitle = $("#resultTitle");
const resultText = $("#resultText");
const resultPlayer = $("#resultPlayer");
const resultKicker = $("#resultKicker");
const finalScore = $("#finalScore");
const flavorText = $("#flavorText");
const certificate = $("#certificate");
const certNo = $("#certNo");
const soundToggle = $("#soundToggle");

function showScreen(name) {
  Object.values(screens).forEach((screen) => screen.classList.remove("is-active"));
  screens[name].classList.add("is-active");
}

function playSound(sound) {
  if (muted || !sound) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

function startBgm() {
  if (muted) return;
  audio.bgm.play().catch(() => {});
}

function stopResultSounds() {
  audio.success.pause();
  audio.fail.pause();
  audio.success.currentTime = 0;
  audio.fail.currentTime = 0;
}

function setMuted(value) {
  muted = value;
  soundToggle.classList.toggle("is-muted", muted);
  soundToggle.textContent = muted ? "×" : "♪";
  if (muted) {
    Object.values(audio).forEach((sound) => sound.pause());
  } else {
    startBgm();
  }
}

function initStoryDots() {
  const dots = $("#storyDots");
  dots.innerHTML = "";
  $$(".comic-panel").forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `第${index + 1}格`);
    dot.addEventListener("click", () => setStory(index));
    dots.appendChild(dot);
  });
  setStory(0);
}

function clearStoryTimers() {
  storyTimers.forEach((timer) => window.clearTimeout(timer));
  storyTimers = [];
}

function setStory(index) {
  const panels = $$(".comic-panel");
  storyIndex = Math.max(0, Math.min(index, panels.length - 1));
  panels.forEach((panel, idx) => {
    panel.classList.toggle("is-current", idx === storyIndex);
    panel.classList.toggle("is-revealed", idx <= storyIndex);
    panel.setAttribute("aria-hidden", idx <= storyIndex ? "false" : "true");
  });
  $$("#storyDots button").forEach((dot, idx) => dot.classList.toggle("is-active", idx === storyIndex));
  $("#prevStoryBtn").style.visibility = storyIndex === 0 ? "hidden" : "visible";
  $("#nextStoryBtn").setAttribute("aria-label", storyIndex === panels.length - 1 ? "开始游戏" : "下一格");
}

function startStoryAuto() {
  clearStoryTimers();
  const panels = $$(".comic-panel");
  panels.forEach((panel) => {
    panel.classList.remove("is-current", "is-revealed");
    panel.setAttribute("aria-hidden", "true");
  });
  void $("#comicTrack").offsetWidth;
  setStory(0);
  const panelDelay = 1800;
  panels.slice(1).forEach((_, index) => {
    storyTimers.push(window.setTimeout(() => setStory(index + 1), (index + 1) * panelDelay));
  });
  storyTimers.push(window.setTimeout(() => showScreen("rules"), panels.length * panelDelay + 1200));
}

function nextStory() {
  if (storyIndex >= $$(".comic-panel").length - 1) {
    showScreen("rules");
    return;
  }
  setStory(storyIndex + 1);
}

function updateHud() {
  scoreText.textContent = String(score);
  timeText.textContent = String(timeLeft);
  heartText.textContent = "♥".repeat(Math.max(0, hearts)) || "0";
}

function setPlayerState(state) {
  if (state === "happy") {
    player.src = assets.images.playerHappy;
  } else if (state === "sad") {
    player.src = assets.images.playerSad;
  } else {
    player.src = assets.images.playerNormal;
  }
}

function setPlayerPosition(x) {
  const rect = gameArea.getBoundingClientRect();
  const width = player.offsetWidth || 96;
  const min = width * 0.5 + 4;
  const max = rect.width - width * 0.5 - 4;
  playerX = Math.max(min, Math.min(max, x));
  player.style.left = `${playerX}px`;
}

function pointerToGameX(event) {
  const point = event.touches ? event.touches[0] : event;
  const rect = gameArea.getBoundingClientRect();
  return point.clientX - rect.left;
}

function clearFallingItems() {
  fallingItems.forEach((item) => item.el.remove());
  fallingItems = [];
}

function randomItemConfig() {
  const pool = Math.random() < 0.68 ? assets.goodItems : assets.badItems;
  return pool[Math.floor(Math.random() * pool.length)];
}

function spawnItem() {
  if (!gameRunning) return;
  const config = randomItemConfig();
  const rect = gameArea.getBoundingClientRect();
  const el = document.createElement("img");
  el.className = `falling-item ${config.type}`;
  el.src = config.src;
  el.alt = "";
  const size = config.type === "product" ? 78 : 58;
  const x = Math.random() * Math.max(20, rect.width - size - 20) + 10;
  const speed = 128 + Math.random() * 82 + (30 - timeLeft) * 2.2;
  el.style.left = `${x}px`;
  el.style.top = "-90px";
  gameArea.appendChild(el);
  fallingItems.push({
    el,
    ...config,
    x,
    y: -90,
    size,
    speed,
    rotate: Math.random() * 20 - 10,
  });
}

function rectsOverlap(a, b) {
  const insetA = 10;
  const insetB = 12;
  return !(
    a.right - insetA < b.left + insetB ||
    a.left + insetA > b.right - insetB ||
    a.bottom - insetA < b.top + insetB ||
    a.top + insetA > b.bottom - insetB
  );
}

function showCombo(text, good = true) {
  comboText.textContent = text;
  comboText.style.color = good ? "#ff72a9" : "#6d87a4";
  comboText.classList.remove("show");
  void comboText.offsetWidth;
  comboText.classList.add("show");
}

function collectItem(item) {
  score = Math.max(0, score + item.points);
  hearts = Math.max(0, Math.min(5, hearts + item.heart));
  updateHud();

  if (item.type === "bad") {
    setPlayerState("sad");
    showCombo(item.label, false);
    playSound(audio.bad);
    if (navigator.vibrate) navigator.vibrate(40);
  } else {
    setPlayerState("happy");
    showCombo(item.label, true);
    playSound(audio.bonus);
  }

  window.setTimeout(() => {
    if (gameRunning) setPlayerState("normal");
  }, 340);

  item.el.remove();
  fallingItems = fallingItems.filter((falling) => falling !== item);

}

function updateGame(now) {
  if (!gameRunning) return;
  if (!lastFrameAt) lastFrameAt = now;
  const delta = Math.min(0.04, (now - lastFrameAt) / 1000);
  lastFrameAt = now;

  const playerRect = player.getBoundingClientRect();
  const areaRect = gameArea.getBoundingClientRect();
  fallingItems.slice().forEach((item) => {
    item.y += item.speed * delta;
    item.rotate += 18 * delta;
    item.el.style.top = `${item.y}px`;
    item.el.style.transform = `rotate(${item.rotate}deg)`;

    const itemRect = item.el.getBoundingClientRect();
    if (rectsOverlap(itemRect, playerRect)) {
      collectItem(item);
      return;
    }
    if (itemRect.top > areaRect.bottom + 20) {
  item.el.remove();
  fallingItems = fallingItems.filter((falling) => falling !== item);

  if (hearts <= 0) {
    endGame(false);
  }
}
  });

  animationFrame = requestAnimationFrame(updateGame);
}

function startGame() {
  stopResultSounds();
  showScreen("game");
  clearFallingItems();
  score = 0;
  hearts = 5;
  timeLeft = 30;
  gameRunning = true;
  lastFrameAt = 0;
  gameStartedAt = Date.now();
  setPlayerState("normal");
  updateHud();
  window.setTimeout(() => {
    const rect = gameArea.getBoundingClientRect();
    setPlayerPosition(rect.width / 2);
  }, 30);
  spawnItem();
  spawnTimer = window.setInterval(spawnItem, 620);
  timeTimer = window.setInterval(() => {
    timeLeft = Math.max(0, 30 - Math.floor((Date.now() - gameStartedAt) / 1000));
    updateHud();
    if (timeLeft <= 0) {
      endGame(score >= 30 && hearts > 0);
    }
  }, 200);
  animationFrame = requestAnimationFrame(updateGame);
}

function endGame(success) {
  if (!gameRunning) return;
  gameRunning = false;
  window.clearInterval(spawnTimer);
  window.clearInterval(timeTimer);
  window.cancelAnimationFrame(animationFrame);

  const flavor = score >= 38 ? "草莓味" : score >= 30 ? "蜜桃味" : "原味";
  finalScore.textContent = String(score);
  flavorText.textContent = flavor;
  certNo.textContent = `AD-30-${String(Math.max(score, 1) * 7 + hearts * 13).padStart(3, "0")}`;
  certificate.classList.remove("is-visible");

  if (success) {
    screens.result.classList.remove("is-fail");
    resultKicker.textContent = "挑战成功";
    resultTitle.textContent = "童心补给成功！";
    resultText.textContent = "你是今日天选AD人。陪你酸酸甜甜，懂你可可爱爱。";
    resultPlayer.src = assets.images.playerHappy;
    playSound(audio.success);
  } else {
    screens.result.classList.add("is-fail");
    resultKicker.textContent = "挑战失败";
    resultTitle.textContent = "童心电量不足啦";
    resultText.textContent = "快喝一瓶AD钙奶，重新变回可爱大人。";
    resultPlayer.src = assets.images.playerSad;
    playSound(audio.fail);
  }

  window.setTimeout(() => showScreen("result"), 520);
}

function bindGameInput() {
  gameArea.addEventListener("pointerdown", (event) => {
    if (!gameRunning) return;
    isDragging = true;
    gameArea.setPointerCapture(event.pointerId);
    setPlayerPosition(pointerToGameX(event));
  });
  gameArea.addEventListener("pointermove", (event) => {
    if (!gameRunning || !isDragging) return;
    setPlayerPosition(pointerToGameX(event));
  });
  gameArea.addEventListener("pointerup", () => {
    isDragging = false;
  });
  gameArea.addEventListener("pointercancel", () => {
    isDragging = false;
  });

  window.addEventListener("keydown", (event) => {
    if (!gameRunning) return;
    if (event.key === "ArrowLeft") setPlayerPosition(playerX - 34);
    if (event.key === "ArrowRight") setPlayerPosition(playerX + 34);
  });

  window.addEventListener("resize", () => {
    if (screens.game.classList.contains("is-active")) {
      const rect = gameArea.getBoundingClientRect();
      setPlayerPosition(Math.min(playerX || rect.width / 2, rect.width - 40));
    }
  });
}

$("#startStoryBtn").addEventListener("click", () => {
  startBgm();
  playSound(audio.collect);
  showScreen("story");
  startStoryAuto();
});

$("#prevStoryBtn").addEventListener("click", () => setStory(storyIndex - 1));
$("#nextStoryBtn").addEventListener("click", nextStory);
$("#beginGameBtn").addEventListener("click", () => {
  startBgm();
  startGame();
});
$("#retryBtn").addEventListener("click", startGame);
$("#certBtn").addEventListener("click", () => {
  certificate.classList.add("is-visible");
  playSound(audio.collect);
});
soundToggle.addEventListener("click", () => setMuted(!muted));

initStoryDots();
bindGameInput();
updateHud();

document.addEventListener(
  "touchmove",
  (event) => {
    if (screens.game.classList.contains("is-active")) event.preventDefault();
  },
  { passive: false },
);
