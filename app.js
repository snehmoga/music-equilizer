const audio = document.getElementById("audioPlayer");
const audioUpload = document.getElementById("audioUpload");
const playlistEl = document.getElementById("playlist");
const songCountEl = document.getElementById("songCount");

const trackTitleEl = document.getElementById("trackTitle");
const trackArtistEl = document.getElementById("trackArtist");
const audioStatusEl = document.getElementById("audioStatus");

const playPauseBtn = document.getElementById("playPauseBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const muteBtn = document.getElementById("muteBtn");
const shuffleBtn = document.getElementById("shuffleBtn");

const seekBar = document.getElementById("seekBar");
const volumeBar = document.getElementById("volumeBar");
const currentTimeEl = document.getElementById("currentTime");
const durationEl = document.getElementById("duration");

const bassControl = document.getElementById("bassControl");
const midControl = document.getElementById("midControl");
const trebleControl = document.getElementById("trebleControl");

const bassValue = document.getElementById("bassValue");
const midValue = document.getElementById("midValue");
const trebleValue = document.getElementById("trebleValue");

const queueInfo = document.getElementById("queueInfo");
const queueCurrent = document.getElementById("queueCurrent");
const queueNext = document.getElementById("queueNext");
const queueMode = document.getElementById("queueMode");

const canvas = document.getElementById("visualizer");
const ctx = canvas.getContext("2d");

let playlist = [];
let currentIndex = -1;
let isPlaying = false;
let isMuted = false;
let isShuffle = false;

let audioContext;
let sourceNode;
let analyser;
let bassFilter;
let midFilter;
let trebleFilter;
let gainNode;
let animationId;

const presetButtons = document.querySelectorAll(".preset-btn");

const presets = {
  flat: { bass: 0, mid: 0, treble: 0 },
  bassBoost: { bass: 12, mid: 2, treble: 4 },
  pop: { bass: 5, mid: 3, treble: 7 },
  rock: { bass: 7, mid: 5, treble: 6 },
  vocal: { bass: -2, mid: 8, treble: 5 },
  electronic: { bass: 9, mid: 1, treble: 10 }
};

function initAudioGraph() {
  if (audioContext) return;

  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  sourceNode = audioContext.createMediaElementSource(audio);

  bassFilter = audioContext.createBiquadFilter();
  bassFilter.type = "lowshelf";
  bassFilter.frequency.value = 200;
  bassFilter.gain.value = 0;

  midFilter = audioContext.createBiquadFilter();
  midFilter.type = "peaking";
  midFilter.frequency.value = 1000;
  midFilter.Q.value = 1;
  midFilter.gain.value = 0;

  trebleFilter = audioContext.createBiquadFilter();
  trebleFilter.type = "highshelf";
  trebleFilter.frequency.value = 3000;
  trebleFilter.gain.value = 0;

  gainNode = audioContext.createGain();
  gainNode.gain.value = volumeBar.value;

  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.82;

  sourceNode.connect(bassFilter);
  bassFilter.connect(midFilter);
  midFilter.connect(trebleFilter);
  trebleFilter.connect(gainNode);
  gainNode.connect(analyser);
  analyser.connect(audioContext.destination);

  resizeCanvas();
  drawVisualizer();
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}

window.addEventListener("resize", resizeCanvas);

function formatTime(seconds) {
  if (isNaN(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function sanitizeName(fileName) {
  return fileName.replace(/\.[^/.]+$/, "");
}

function updateQueueInfo() {
  const total = playlist.length;
  queueInfo.textContent = total ? `${currentIndex + 1} of ${total} loaded` : "Waiting for songs";
  queueCurrent.textContent = currentIndex >= 0 ? playlist[currentIndex].title : "None";

  if (total > 1 && currentIndex >= 0) {
    const nextIndex = isShuffle
      ? "Random"
      : playlist[(currentIndex + 1) % total]?.title || "None";
    queueNext.textContent = nextIndex;
  } else {
    queueNext.textContent = "None";
  }

  queueMode.textContent = isShuffle ? "Shuffle" : "Normal";
}

function renderPlaylist() {
  playlistEl.innerHTML = "";

  playlist.forEach((song, index) => {
    const li = document.createElement("li");
    li.className = `playlist-item ${index === currentIndex ? "active" : ""}`;
    li.innerHTML = `
      <div class="song-index">${String(index + 1).padStart(2, "0")}</div>
      <div class="song-text">
        <div class="song-title">${song.title}</div>
        <div class="song-sub">${song.artist}</div>
      </div>
    `;

    li.addEventListener("click", () => {
      loadTrack(index, true);
    });

    playlistEl.appendChild(li);
  });

  songCountEl.textContent = `${playlist.length} ${playlist.length === 1 ? "song" : "songs"}`;
  updateQueueInfo();
}

function loadTrack(index, autoplay = false) {
  if (!playlist[index]) return;

  currentIndex = index;
  const song = playlist[index];

  audio.src = song.url;
  trackTitleEl.textContent = song.title;
  trackArtistEl.textContent = song.artist;
  queueCurrent.textContent = song.title;
  audioStatusEl.textContent = "Loaded";

  renderPlaylist();

  if (autoplay) {
    playAudio();
  }
}

async function playAudio() {
  if (!playlist.length) return;

  initAudioGraph();

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  if (currentIndex === -1) {
    loadTrack(0, false);
  }

  try {
    await audio.play();
    isPlaying = true;
    playPauseBtn.textContent = "⏸";
    audioStatusEl.textContent = "Playing";
  } catch (error) {
    console.error("Playback failed:", error);
  }
}

function pauseAudio() {
  audio.pause();
  isPlaying = false;
  playPauseBtn.textContent = "▶";
  audioStatusEl.textContent = "Paused";
}

function togglePlayPause() {
  if (!playlist.length) return;

  if (isPlaying) {
    pauseAudio();
  } else {
    playAudio();
  }
}

function playNext() {
  if (!playlist.length) return;

  if (isShuffle && playlist.length > 1) {
    let randomIndex = currentIndex;
    while (randomIndex === currentIndex) {
      randomIndex = Math.floor(Math.random() * playlist.length);
    }
    loadTrack(randomIndex, true);
    return;
  }

  const nextIndex = (currentIndex + 1) % playlist.length;
  loadTrack(nextIndex, true);
}

function playPrev() {
  if (!playlist.length) return;

  const prevIndex = (currentIndex - 1 + playlist.length) % playlist.length;
  loadTrack(prevIndex, true);
}

function setPreset(presetName) {
  const preset = presets[presetName];
  if (!preset) return;

  bassControl.value = preset.bass;
  midControl.value = preset.mid;
  trebleControl.value = preset.treble;

  applyEQ();
  presetButtons.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.preset === presetName);
  });
}

function applyEQ() {
  const bass = Number(bassControl.value);
  const mid = Number(midControl.value);
  const treble = Number(trebleControl.value);

  if (bassFilter) bassFilter.gain.value = bass;
  if (midFilter) midFilter.gain.value = mid;
  if (trebleFilter) trebleFilter.gain.value = treble;

  bassValue.textContent = `${bass} dB`;
  midValue.textContent = `${mid} dB`;
  trebleValue.textContent = `${treble} dB`;
}

function updateSeekBar() {
  if (!audio.duration) return;
  const progress = (audio.currentTime / audio.duration) * 100;
  seekBar.value = progress;
  currentTimeEl.textContent = formatTime(audio.currentTime);
  durationEl.textContent = formatTime(audio.duration);
}

function seekAudio() {
  if (!audio.duration) return;
  const seekTo = (seekBar.value / 100) * audio.duration;
  audio.currentTime = seekTo;
}

function changeVolume() {
  const volume = Number(volumeBar.value);
  audio.volume = volume;
  if (gainNode) {
    gainNode.gain.value = volume;
  }

  if (volume > 0 && isMuted) {
    isMuted = false;
    muteBtn.textContent = "Mute";
  }
}

function toggleMute() {
  if (!audio) return;

  if (!isMuted) {
    audio.muted = true;
    isMuted = true;
    muteBtn.textContent = "Unmute";
  } else {
    audio.muted = false;
    isMuted = false;
    muteBtn.textContent = "Mute";
  }
}

function toggleShuffle() {
  isShuffle = !isShuffle;
  shuffleBtn.textContent = isShuffle ? "Shuffle On" : "Shuffle";
  updateQueueInfo();
}

function drawVisualizer() {
  if (!analyser) {
    animationId = requestAnimationFrame(drawVisualizer);
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  analyser.getByteFrequencyData(dataArray);

  ctx.clearRect(0, 0, width, height);

  // background glow
  const bgGradient = ctx.createLinearGradient(0, 0, 0, height);
  bgGradient.addColorStop(0, "rgba(255, 255, 255, 0.03)");
  bgGradient.addColorStop(1, "rgba(255, 255, 255, 0.01)");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  const barCount = 48;
  const step = Math.floor(bufferLength / barCount);
  const gap = 6;
  const barWidth = (width - gap * (barCount - 1)) / barCount;

  for (let i = 0; i < barCount; i++) {
    const value = dataArray[i * step] / 255;
    const barHeight = Math.max(8, value * (height - 20));
    const x = i * (barWidth + gap);
    const y = height - barHeight;

    const gradient = ctx.createLinearGradient(0, y, 0, height);
    gradient.addColorStop(0, "rgba(255, 79, 216, 0.95)");
    gradient.addColorStop(0.45, "rgba(255, 45, 85, 0.95)");
    gradient.addColorStop(1, "rgba(123, 97, 255, 0.95)");

    ctx.fillStyle = gradient;
    roundRect(ctx, x, y, barWidth, barHeight, 10, true, false);

    // top glow
    ctx.beginPath();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.arc(x + barWidth / 2, y + 2, Math.min(4, barWidth / 3), 0, Math.PI * 2);
    ctx.fill();
  }

  animationId = requestAnimationFrame(drawVisualizer);
}

function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  if (typeof radius === "number") {
    radius = { tl: radius, tr: radius, br: radius, bl: radius };
  }

  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + width - radius.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
  ctx.lineTo(x + width, y + height - radius.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
  ctx.lineTo(x + radius.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();

  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

audioUpload.addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;

  const newSongs = files.map((file) => ({
    title: sanitizeName(file.name),
    artist: "Local Audio",
    file,
    url: URL.createObjectURL(file)
  }));

  playlist.push(...newSongs);
  renderPlaylist();

  if (currentIndex === -1 && playlist.length) {
    loadTrack(0, false);
  }
});

playPauseBtn.addEventListener("click", togglePlayPause);
nextBtn.addEventListener("click", playNext);
prevBtn.addEventListener("click", playPrev);
muteBtn.addEventListener("click", toggleMute);
shuffleBtn.addEventListener("click", toggleShuffle);

seekBar.addEventListener("input", seekAudio);
volumeBar.addEventListener("input", changeVolume);

bassControl.addEventListener("input", applyEQ);
midControl.addEventListener("input", applyEQ);
trebleControl.addEventListener("input", applyEQ);

presetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setPreset(button.dataset.preset);
  });
});

audio.addEventListener("timeupdate", updateSeekBar);

audio.addEventListener("loadedmetadata", () => {
  durationEl.textContent = formatTime(audio.duration);
  updateSeekBar();
});

audio.addEventListener("ended", playNext);

audio.addEventListener("play", () => {
  isPlaying = true;
  playPauseBtn.textContent = "⏸";
  audioStatusEl.textContent = "Playing";
});

audio.addEventListener("pause", () => {
  isPlaying = false;
  playPauseBtn.textContent = "▶";
  if (audio.currentTime !== audio.duration) {
    audioStatusEl.textContent = "Paused";
  }
});

// initial defaults
audio.volume = Number(volumeBar.value);
setPreset("flat");
renderPlaylist();