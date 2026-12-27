const STORAGE_KEY = "rps_game_state_v1";
const CHOICES = ["rock", "paper", "scissors"];
const CHOICE_META = {
    rock: { emoji: "✊", label: "Rock", beats: "scissors" },
    paper: { emoji: "✋", label: "Paper", beats: "rock" },
    scissors: { emoji: "✌️", label: "Scissors", beats: "paper" }
};
const WIN_TARGET_BO5 = 3;

const playerHand = document.getElementById("playerHand");
const computerHand = document.getElementById("computerHand");
const playerDisplay = document.getElementById("playerDisplay");
const computerDisplay = document.getElementById("computerDisplay");
const playerCard = document.getElementById("playerCard");
const computerCard = document.getElementById("computerCard");
const arena = document.querySelector(".arena");
const resultDisplay = document.getElementById("resultDisplay");
const resultReason = document.getElementById("resultReason");
const playerScoreDisplay = document.getElementById("playerScoreDisplay");
const tieScoreDisplay = document.getElementById("tieScoreDisplay");
const computerScoreDisplay = document.getElementById("computerScoreDisplay");
const streakDisplay = document.getElementById("streakDisplay");
const bestStreakDisplay = document.getElementById("bestStreakDisplay");
const winRateDisplay = document.getElementById("winRateDisplay");
const historyList = document.getElementById("historyList");
const matchBanner = document.getElementById("matchBanner");
const matchBannerText = document.getElementById("matchBannerText");
const playAgainBtn = document.getElementById("playAgainBtn");
const resetBtn = document.getElementById("resetBtn");
const soundToggle = document.getElementById("soundToggle");
const soundOnIcon = document.getElementById("soundOnIcon");
const soundOffIcon = document.getElementById("soundOffIcon");
const choiceButtons = document.querySelectorAll(".choice-btn");
const modeButtons = document.querySelectorAll(".mode-btn");

let audioCtx = null;

function createDefaultState() {
    return {
        playerScore: 0,
        computerScore: 0,
        ties: 0,
        streak: 0,
        bestStreak: 0,
        history: [],
        mode: "endless",
        soundEnabled: true,
        matchOver: false
    };
}

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return createDefaultState();
        const parsed = JSON.parse(saved);
        return {
            ...createDefaultState(),
            ...parsed,
            history: Array.isArray(parsed.history) ? parsed.history.slice(0, 10) : [],
            matchOver: false
        };
    } catch {
        return createDefaultState();
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            playerScore: state.playerScore,
            computerScore: state.computerScore,
            ties: state.ties,
            streak: state.streak,
            bestStreak: state.bestStreak,
            history: state.history,
            mode: state.mode,
            soundEnabled: state.soundEnabled
        }));
    } catch {
        // Ignore storage errors (e.g., private browsing limits)
    }
}

const state = loadState();

function playTone(outcome) {
    if (!state.soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    try {
        if (!audioCtx) {
            audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume();
        }

        const now = audioCtx.currentTime;
        const notes = outcome === "win"
            ? [523.25, 659.25, 783.99]
            : outcome === "loss"
                ? [349.23, 277.18]
                : [440, 440];

        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = outcome === "loss" ? "triangle" : "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);
            gain.gain.setValueAtTime(0.08, now + idx * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.18);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.19);
        });
    } catch {
        // Ignore audio errors
    }
}

function triggerPop(element) {
    element.classList.remove("pop");
    void element.offsetWidth;
    element.classList.add("pop");
}

function updateStatsUI() {
    playerScoreDisplay.textContent = state.playerScore;
    tieScoreDisplay.textContent = state.ties;
    computerScoreDisplay.textContent = state.computerScore;
    streakDisplay.textContent = state.streak;
    bestStreakDisplay.textContent = state.bestStreak;

    const total = state.playerScore + state.computerScore + state.ties;
    const rate = total === 0 ? 0 : Math.round((state.playerScore / total) * 100);
    winRateDisplay.textContent = `${rate}%`;

    historyList.textContent = "";
    if (state.history.length === 0) {
        const empty = document.createElement("span");
        empty.className = "history-empty";
        empty.textContent = "No rounds played yet";
        historyList.appendChild(empty);
    } else {
        state.history.forEach((item) => {
            const pill = document.createElement("span");
            pill.className = `history-pill ${item.outcome}`;
            pill.textContent = item.outcome === "win" ? "W" : item.outcome === "loss" ? "L" : "T";
            pill.title = `${CHOICE_META[item.player].label} vs ${CHOICE_META[item.computer].label}`;
            historyList.appendChild(pill);
        });
    }
}

function updateSoundUI() {
    soundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
    soundOnIcon.classList.toggle("hidden", !state.soundEnabled);
    soundOffIcon.classList.toggle("hidden", state.soundEnabled);
}

function updateModeUI() {
    modeButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });
}

function setChoicesDisabled(disabled) {
    choiceButtons.forEach((btn) => {
        btn.disabled = disabled;
    });
}

function clearArenaState() {
    arena.classList.remove("state-win", "state-loss", "state-tie");
    playerCard.classList.remove("winner", "loser");
    computerCard.classList.remove("winner", "loser");
    resultDisplay.classList.remove("greenText", "redText", "amberText");
}

function resetArenaVisuals() {
    clearArenaState();
    playerHand.textContent = "❔";
    computerHand.textContent = "❔";
    playerDisplay.textContent = "Waiting";
    computerDisplay.textContent = "Waiting";
    resultDisplay.textContent = "Choose your move to start!";
    resultReason.textContent = state.mode === "bo5"
        ? `Best of 5 — first to ${WIN_TARGET_BO5} wins the match.`
        : "Use buttons below or press R, P, or S on your keyboard.";
    matchBanner.classList.add("hidden");
    state.matchOver = false;
    setChoicesDisabled(false);
}

function resetGame(keepBestStreak = true) {
    state.playerScore = 0;
    state.computerScore = 0;
    state.ties = 0;
    state.streak = 0;
    if (!keepBestStreak) {
        state.bestStreak = 0;
    }
    state.history = [];
    state.matchOver = false;
    saveState();
    updateStatsUI();
    resetArenaVisuals();
}

function getReasonText(winnerChoice, loserChoice) {
    if (winnerChoice === "rock" && loserChoice === "scissors") return "Rock crushes Scissors.";
    if (winnerChoice === "paper" && loserChoice === "rock") return "Paper covers Rock.";
    return "Scissors cuts Paper.";
}

function checkMatchWinner() {
    if (state.mode !== "bo5") return;
    if (state.playerScore >= WIN_TARGET_BO5 || state.computerScore >= WIN_TARGET_BO5) {
        state.matchOver = true;
        setChoicesDisabled(true);
        const playerWonMatch = state.playerScore >= WIN_TARGET_BO5;
        matchBannerText.textContent = playerWonMatch
            ? `Champion! You won the match ${state.playerScore}–${state.computerScore}.`
            : `Good match! Computer won ${state.computerScore}–${state.playerScore}.`;
        matchBanner.classList.remove("hidden");
    }
}

function playGame(playerChoice) {
    if (state.matchOver || !CHOICE_META[playerChoice]) return;

    const computerChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    clearArenaState();

    playerHand.textContent = CHOICE_META[playerChoice].emoji;
    computerHand.textContent = CHOICE_META[computerChoice].emoji;
    playerDisplay.textContent = CHOICE_META[playerChoice].label;
    computerDisplay.textContent = CHOICE_META[computerChoice].label;
    triggerPop(playerHand);
    triggerPop(computerHand);

    let outcome = "tie";
    if (playerChoice === computerChoice) {
        outcome = "tie";
        state.ties += 1;
        state.streak = 0;
        arena.classList.add("state-tie");
        resultDisplay.textContent = "It's a Tie!";
        resultDisplay.classList.add("amberText");
        resultReason.textContent = `Both picked ${CHOICE_META[playerChoice].label}. Try again!`;
    } else if (CHOICE_META[playerChoice].beats === computerChoice) {
        outcome = "win";
        state.playerScore += 1;
        state.streak += 1;
        if (state.streak > state.bestStreak) {
            state.bestStreak = state.streak;
        }
        arena.classList.add("state-win");
        playerCard.classList.add("winner");
        computerCard.classList.add("loser");
        resultDisplay.textContent = "You Win!";
        resultDisplay.classList.add("greenText");
        resultReason.textContent = getReasonText(playerChoice, computerChoice);
    } else {
        outcome = "loss";
        state.computerScore += 1;
        state.streak = 0;
        arena.classList.add("state-loss");
        computerCard.classList.add("winner");
        playerCard.classList.add("loser");
        resultDisplay.textContent = "Computer Wins!";
        resultDisplay.classList.add("redText");
        resultReason.textContent = getReasonText(computerChoice, playerChoice);
    }

    state.history.unshift({ player: playerChoice, computer: computerChoice, outcome });
    if (state.history.length > 10) {
        state.history.pop();
    }

    playTone(outcome);
    updateStatsUI();
    checkMatchWinner();
    saveState();
}

choiceButtons.forEach((btn) => {
    btn.addEventListener("click", () => playGame(btn.dataset.choice));
});

modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === state.mode) return;
        state.mode = nextMode;
        updateModeUI();
        resetGame(true);
    });
});

soundToggle.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    updateSoundUI();
    saveState();
});

resetBtn.addEventListener("click", () => resetGame(true));
playAgainBtn.addEventListener("click", () => resetGame(true));

document.addEventListener("keydown", (event) => {
    if (event.target.matches("input, textarea")) return;
    const key = event.key.toLowerCase();
    if (key === "r") playGame("rock");
    else if (key === "p") playGame("paper");
    else if (key === "s") playGame("scissors");
    else if (key === "m") {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUI();
        saveState();
    }
});

// Initialize UI on load
updateModeUI();
updateSoundUI();
updateStatsUI();
resetArenaVisuals();
