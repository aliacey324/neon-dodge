const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const scoreLabel = document.querySelector("#score");
const bestLabel = document.querySelector("#best");
const sectorLabel = document.querySelector("#sector");
const levelLabel = document.querySelector("#level");
const shieldsLabel = document.querySelector("#shields");
const startButton = document.querySelector("#start-button");
const soundButton = document.querySelector(".sound-button");
const upgradeScreen = document.querySelector("#upgrade-screen");
const upgradeOptions = document.querySelector("#upgrade-options");
const buildChips = document.querySelector("#build-chips");
const evolutionAlert = document.querySelector("#evolution-alert");

const keys = new Set();
const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("neon-dodge-best") || 0),
  lives: 3,
  maxLives: 3,
  elapsed: 0,
  upgradeLevel: 0,
  nextUpgradeScore: 170,
  upgradePending: false,
  upgradeChoices: [],
  upgrades: { engine: 0, chrono: 0, shield: 0, phase: 0, score: 0, ascEngine: 0, ascChrono: 0, ascScore: 0 },
  evolved: { engine: false, chrono: false, shield: false, phase: false, score: false },
  moveMultiplier: 1,
  rockSpeedMultiplier: 1,
  invulnerabilityBonus: 0,
  scoreMultiplier: 1,
  lastTime: 0,
  spawnTimer: 0,
  width: 0,
  height: 0,
  pixelRatio: 1,
  player: { x: 0, y: 0, targetX: 0, radius: 13, invulnerable: 0 },
  rocks: [],
  particles: [],
  stars: [],
  sound: false,
};

bestLabel.textContent = formatScore(state.best);

function formatScore(value) {
  return String(Math.floor(value)).padStart(6, "0");
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  state.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  state.width = rect.width;
  state.height = rect.height;
  canvas.width = Math.round(rect.width * state.pixelRatio);
  canvas.height = Math.round(rect.height * state.pixelRatio);
  ctx.setTransform(state.pixelRatio, 0, 0, state.pixelRatio, 0, 0);
  if (!state.running) {
    state.player.x = state.width / 2;
    state.player.targetX = state.player.x;
    state.player.y = state.height - 56;
    makeStars();
    drawScene();
  }
}

function makeStars() {
  state.stars = Array.from({ length: Math.max(45, Math.floor(state.width * state.height / 5000)) }, () => ({
    x: Math.random() * state.width,
    y: Math.random() * state.height,
    size: Math.random() * 1.5 + 0.35,
    speed: Math.random() * 18 + 7,
    alpha: Math.random() * 0.6 + 0.2,
  }));
}

function drawBackground(delta = 0) {
  const gradient = ctx.createLinearGradient(0, 0, 0, state.height);
  gradient.addColorStop(0, "#0d1225");
  gradient.addColorStop(1, "#080b17");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, state.width, state.height);

  for (const star of state.stars) {
    if (state.running) {
      star.y += star.speed * delta;
      if (star.y > state.height) {
        star.y = 0;
        star.x = Math.random() * state.width;
      }
    }
    ctx.globalAlpha = star.alpha;
    ctx.fillStyle = "#b8c7ff";
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  const glow = ctx.createRadialGradient(state.width / 2, state.height * 0.55, 10, state.width / 2, state.height * 0.55, state.width * 0.58);
  glow.addColorStop(0, "rgba(58, 75, 158, .10)");
  glow.addColorStop(1, "rgba(10, 13, 27, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, state.width, state.height);
}

function drawPlayer() {
  const { x, y, radius, invulnerable } = state.player;
  if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "#69f7e5";
  ctx.shadowBlur = 19;
  ctx.beginPath();
  ctx.moveTo(0, -radius - 5);
  ctx.lineTo(radius * 0.82, radius);
  ctx.lineTo(0, radius * 0.56);
  ctx.lineTo(-radius * 0.82, radius);
  ctx.closePath();
  const ship = ctx.createLinearGradient(0, -radius, 0, radius);
  ship.addColorStop(0, "#effffb");
  ship.addColorStop(.55, "#6cf6e3");
  ship.addColorStop(1, "#587aff");
  ctx.fillStyle = ship;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#10162a";
  ctx.beginPath();
  ctx.ellipse(0, -1, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff9cde";
  ctx.globalAlpha = .8;
  ctx.beginPath();
  ctx.moveTo(-4, radius * .75);
  ctx.lineTo(0, radius + 10 + Math.random() * 5);
  ctx.lineTo(4, radius * .75);
  ctx.fill();
  ctx.restore();
}

function drawRock(rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rotation);
  ctx.shadowColor = rock.color;
  ctx.shadowBlur = 13;
  ctx.beginPath();
  for (let i = 0; i < rock.points.length; i += 1) {
    const angle = (i / rock.points.length) * Math.PI * 2;
    const radius = rock.radius * rock.points[i];
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(31, 31, 57, .95)";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = rock.color;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(-rock.radius * .2, -rock.radius * .1, rock.radius * .23, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(156, 132, 255, .19)";
  ctx.fill();
  ctx.restore();
}

function drawScene(delta = 0) {
  drawBackground(delta);
  state.rocks.forEach(drawRock);
  drawParticles(delta);
  drawPlayer();
}

function drawParticles(delta) {
  for (const particle of state.particles) {
    particle.life -= delta;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function burst(x, y, color, amount = 15) {
  for (let i = 0; i < amount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 140;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: Math.random() * 2.5 + 1,
      color,
      life: .35 + Math.random() * .55,
      maxLife: .9,
    });
  }
}

function spawnRock() {
  const comet = state.elapsed > 12 && Math.random() < Math.min(.34, state.elapsed / 125);
  const radius = comet ? 8 + Math.random() * 9 : 12 + Math.random() * 17;
  const colors = ["#9d87ff", "#65eee0", "#ff79b9"];
  state.rocks.push({
    x: radius + Math.random() * (state.width - radius * 2),
    y: -radius - 4,
    radius,
    speed: (95 + Math.random() * 65 + Math.min(state.elapsed * 3.2, 225)) *
      state.rockSpeedMultiplier * (comet ? 1.65 : 1),
    drift: (Math.random() - .5) * (comet ? 115 : 75),
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - .5) * 2.5,
    color: colors[Math.floor(Math.random() * colors.length)],
    points: Array.from({ length: 8 }, () => .72 + Math.random() * .5),
  });
}

function update(delta) {
  state.elapsed += delta;
  state.score += delta * 12 * state.scoreMultiplier;
  scoreLabel.textContent = formatScore(state.score);
  sectorLabel.textContent = String(Math.floor(state.elapsed / 18) + 1).padStart(2, "0");
  levelLabel.textContent = `LV ${String(state.upgradeLevel + 1).padStart(2, "0")}`;

  if (state.score >= state.nextUpgradeScore) {
    showUpgradeChoice();
    return;
  }

  const player = state.player;
  const direction = Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
  if (direction) player.targetX += direction * 330 * state.moveMultiplier * delta;
  player.targetX = Math.max(player.radius + 5, Math.min(state.width - player.radius - 5, player.targetX));
  player.x += (player.targetX - player.x) * Math.min(1, delta * 13);
  player.invulnerable = Math.max(0, player.invulnerable - delta);

  state.spawnTimer -= delta;
  const spawnInterval = Math.max(.23, .9 - state.elapsed * .0085);
  if (state.spawnTimer <= 0) {
    spawnRock();
    state.spawnTimer = spawnInterval * (.7 + Math.random() * .65);
  }

  for (const rock of state.rocks) {
    rock.y += rock.speed * delta;
    rock.x += rock.drift * delta;
    rock.rotation += rock.spin * delta;
    if (player.invulnerable <= 0 && Math.hypot(rock.x - player.x, rock.y - player.y) < rock.radius + player.radius * .55) {
      rock.hit = true;
      player.invulnerable = 1.15 + state.invulnerabilityBonus;
      state.lives -= 1;
      burst(player.x, player.y, "#6cf6e3", 25);
      updateShields();
      playTone(110, .16, "sawtooth");
      if (state.lives <= 0) {
        finishGame();
        return;
      }
    }
  }
  state.rocks = state.rocks.filter((rock) => !rock.hit && rock.y < state.height + rock.radius + 10);
}

function updateShields() {
  shieldsLabel.innerHTML = Array.from({ length: state.maxLives }, (_, index) =>
    `<span class="${index >= state.lives ? "lost" : ""}">◆</span>`
  ).join(" ");
}

const upgradeCatalog = [
  {
    id: "engine",
    icon: "➤",
    name: "기동 엔진",
    description: "좌우 이동 속도 +20%",
    max: 3,
    apply: () => { state.moveMultiplier += .2; },
    evolutionName: "초공간 엔진",
    evolutionDescription: "이동 속도가 추가로 크게 증가합니다.",
    evolve: () => { state.moveMultiplier += .35; },
  },
  {
    id: "chrono",
    icon: "◷",
    name: "시간 왜곡",
    description: "운석 속도 12% 감소",
    max: 3,
    apply: () => { state.rockSpeedMultiplier *= .88; },
    evolutionName: "영겁의 장막",
    evolutionDescription: "운석 속도가 추가로 22% 감소합니다.",
    evolve: () => { state.rockSpeedMultiplier *= .78; },
  },
  {
    id: "shield",
    icon: "⬡",
    name: "보조 실드",
    description: "최대 실드 +1, 즉시 회복",
    max: 2,
    apply: () => {
      state.maxLives += 1;
      state.lives += 1;
      updateShields();
    },
    evolutionName: "프리즘 실드",
    evolutionDescription: "최대 실드가 1칸 더 늘고 즉시 충전됩니다.",
    evolve: () => {
      state.maxLives += 1;
      state.lives += 1;
      updateShields();
    },
  },
  {
    id: "phase",
    icon: "✧",
    name: "페이즈 코어",
    description: "피격 후 무적 시간 +0.35초",
    max: 3,
    apply: () => { state.invulnerabilityBonus += .35; },
    evolutionName: "퀀텀 페이즈",
    evolutionDescription: "피격 후 무적 시간이 추가로 0.9초 늘어납니다.",
    evolve: () => { state.invulnerabilityBonus += .9; },
  },
  {
    id: "score",
    icon: "↗",
    name: "오버클럭",
    description: "생존 점수 획득량 +25%",
    max: 3,
    apply: () => { state.scoreMultiplier += .25; },
    evolutionName: "골든 오버클럭",
    evolutionDescription: "생존 점수 획득량이 추가로 50% 증가합니다.",
    evolve: () => { state.scoreMultiplier += .5; },
  },
];

const ascensionCatalog = [
  {
    id: "ascEngine", icon: "➤", name: "초월 기동", description: "이동 속도 +12%",
    max: Infinity, repeatable: true, apply: () => { state.moveMultiplier += .12; },
  },
  {
    id: "ascChrono", icon: "◷", name: "초월 시간", description: "운석 속도 6% 감소",
    max: Infinity, repeatable: true, apply: () => { state.rockSpeedMultiplier *= .94; },
  },
  {
    id: "ascScore", icon: "↗", name: "초월 점수", description: "점수 획득량 +15%",
    max: Infinity, repeatable: true, apply: () => { state.scoreMultiplier += .15; },
  },
];

function showUpgradeChoice() {
  state.running = false;
  state.upgradePending = true;
  let available = upgradeCatalog.filter((upgrade) => state.upgrades[upgrade.id] < upgrade.max);
  if (!available.length) available = ascensionCatalog;
  state.upgradeChoices = available.sort(() => Math.random() - .5).slice(0, 3);
  upgradeOptions.innerHTML = state.upgradeChoices.map((upgrade, index) => {
    const nextRank = state.upgrades[upgrade.id] + 1;
    const description = !upgrade.repeatable && nextRank === upgrade.max
      ? `${upgrade.description} · MAX 랭크에서 진화`
      : upgrade.description;
    const maxRank = upgrade.repeatable ? "∞" : upgrade.max;
    return `
      <button class="upgrade-card" type="button" data-upgrade-index="${index}" aria-label="${index + 1}번 ${upgrade.name}: ${upgrade.description}">
        <span class="upgrade-card-top"><span class="upgrade-icon">${upgrade.icon}</span><span class="upgrade-rank">RANK ${nextRank} / ${maxRank}</span></span>
        <strong>${upgrade.name}</strong>
        <p>${description}</p>
        <span class="upgrade-select-hint">SELECT ${index + 1}</span>
      </button>`;
  }).join("");
  upgradeOptions.querySelectorAll(".upgrade-card").forEach((button) => {
    button.addEventListener("click", () => selectUpgrade(Number(button.dataset.upgradeIndex)));
  });
  upgradeScreen.classList.add("active");
  upgradeOptions.querySelector(".upgrade-card")?.focus();
}

function selectUpgrade(index) {
  if (!state.upgradePending) return;
  const upgrade = state.upgradeChoices[index];
  if (!upgrade) return;
  upgrade.apply();
  state.upgrades[upgrade.id] += 1;
  if (state.upgrades[upgrade.id] === upgrade.max && !state.evolved[upgrade.id]) {
    upgrade.evolve();
    state.evolved[upgrade.id] = true;
    showEvolution(upgrade);
  }
  state.upgradeLevel += 1;
  state.nextUpgradeScore += 210 + state.upgradeLevel * 65;
  levelLabel.textContent = `LV ${String(state.upgradeLevel + 1).padStart(2, "0")}`;
  state.upgradePending = false;
  updateBuildChips();
  upgradeScreen.classList.remove("active");
  state.running = true;
  state.lastTime = performance.now();
  requestAnimationFrame(frame);
  playTone(660, .12, "sine");
}

function updateBuildChips() {
  const active = [...upgradeCatalog, ...ascensionCatalog].filter((upgrade) => state.upgrades[upgrade.id] > 0);
  if (!active.length) {
    buildChips.innerHTML = '<span class="build-empty">업그레이드를 선택하세요</span>';
    return;
  }
  buildChips.innerHTML = active.map((upgrade) => {
    const evolved = state.evolved[upgrade.id];
    const label = evolved
      ? `${upgrade.icon} ${upgrade.evolutionName} · EVO`
      : `${upgrade.icon} ${upgrade.name} ${state.upgrades[upgrade.id]}/${upgrade.repeatable ? "∞" : upgrade.max}`;
    return `<span class="build-chip ${evolved ? "evolved" : ""}">${label}</span>`;
  }).join("");
}

function showEvolution(upgrade) {
  document.querySelector("#evolution-name").textContent = `SKILL EVOLVED · ${upgrade.evolutionName}`;
  document.querySelector("#evolution-description").textContent = upgrade.evolutionDescription;
  evolutionAlert.classList.add("show");
  window.clearTimeout(showEvolution.timer);
  showEvolution.timer = window.setTimeout(() => evolutionAlert.classList.remove("show"), 3200);
  playTone(880, .22, "triangle");
}

function frame(time) {
  if (!state.running) return;
  const delta = Math.min((time - state.lastTime) / 1000 || 0, .04);
  state.lastTime = time;
  update(delta);
  drawScene(delta);
  if (state.running) requestAnimationFrame(frame);
}

function startGame() {
  state.score = 0;
  state.lives = 3;
  state.maxLives = 3;
  state.elapsed = 0;
  state.upgradeLevel = 0;
  state.nextUpgradeScore = 170;
  state.upgradePending = false;
  state.upgrades = { engine: 0, chrono: 0, shield: 0, phase: 0, score: 0, ascEngine: 0, ascChrono: 0, ascScore: 0 };
  state.evolved = { engine: false, chrono: false, shield: false, phase: false, score: false };
  state.moveMultiplier = 1;
  state.rockSpeedMultiplier = 1;
  state.invulnerabilityBonus = 0;
  state.scoreMultiplier = 1;
  state.spawnTimer = .4;
  state.rocks = [];
  state.particles = [];
  state.player.x = state.width / 2;
  state.player.targetX = state.player.x;
  state.player.y = state.height - 56;
  state.player.invulnerable = 0;
  scoreLabel.textContent = formatScore(0);
  sectorLabel.textContent = "01";
  levelLabel.textContent = "LV 01";
  updateShields();
  updateBuildChips();
  evolutionAlert.classList.remove("show");
  upgradeScreen.classList.remove("active");
  overlay.classList.add("hidden");
  state.running = true;
  state.lastTime = performance.now();
  requestAnimationFrame(frame);
  playTone(520, .08, "sine");
}

function finishGame() {
  state.running = false;
  state.upgradePending = false;
  upgradeScreen.classList.remove("active");
  burst(state.player.x, state.player.y, "#ff79b9", 34);
  if (state.score > state.best) {
    state.best = Math.floor(state.score);
    localStorage.setItem("neon-dodge-best", String(state.best));
    bestLabel.textContent = formatScore(state.best);
  }
  document.querySelector("#overlay-kicker").textContent = "RUN ENDED";
  document.querySelector("#overlay-title").innerHTML = "아쉽다.<br /><span>한 번 더?</span>";
  document.querySelector("#overlay-description").innerHTML =
    `이번 점수 <strong style="color:#6cf6e3">${formatScore(state.score)}</strong> · 최고 기록 <strong style="color:#c2b2ff">${formatScore(state.best)}</strong><br />운석은 잠깐도 기다려주지 않아요.`;
  document.querySelector("#button-label").textContent = "다시 도전";
  document.querySelector("#key-hint").innerHTML = "PRESS <kbd>ENTER</kbd> TO PLAY AGAIN";
  overlay.classList.remove("hidden");
  drawScene(0);
  playTone(180, .3, "triangle");
}

function playTone(frequency, duration, type) {
  if (!state.sound) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const audio = new AudioContextClass();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(.035, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
  oscillator.onended = () => audio.close();
}

function moveToPointer(event) {
  const rect = canvas.getBoundingClientRect();
  state.player.targetX = Math.max(
    state.player.radius + 5,
    Math.min(state.width - state.player.radius - 5, event.clientX - rect.left)
  );
}

startButton.addEventListener("click", startGame);
canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  moveToPointer(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || event.buttons > 0) moveToPointer(event);
});
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (state.upgradePending && /^[1-3]$/.test(key)) selectUpgrade(Number(key) - 1);
  else if (key === "enter" && !state.running && !state.upgradePending) startGame();
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resizeCanvas);
soundButton.addEventListener("click", () => {
  state.sound = !state.sound;
  soundButton.setAttribute("aria-pressed", String(state.sound));
  soundButton.innerHTML = `SOUND <span>${state.sound ? "ON" : "OFF"}</span>`;
  if (state.sound) playTone(660, .08, "sine");
});

resizeCanvas();
updateShields();
