import qrcode from '../vendor/qrcode.mjs'
import { QUESTIONS } from './questions.js'
import { genCode, genId, openRoom, roomUrl, parseJoinPayload, clampBroker } from './net.js'
import { playMusic, playSfx, playVoice, stopMusic, isMuted, setMuted, unlockAudio } from './audio.js'

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */

const ROUND_PLAN = [
  { name: 'Warm-Up', count: 5, correct: 100, wrong: -75, final: false },
  { name: 'Double Points', count: 5, correct: 200, wrong: -150, final: false },
  { name: 'Final Showdown', count: 3, correct: 300, wrong: -225, final: true }
]
const ROUNDS = ROUND_PLAN.reduce((total, round) => total + round.count, 0)
const MAX_PLAYERS = 20
const SNAP_MS = 200
const HEARTBEAT_MS = 900
const DISCONNECT_MS = 15000
const STALE_MS = 60000
const HOST_STALE_MS = 30000
const NUDGE_MS = 8000
const Q_INTRO_MS = 1500
const COUNTDOWN_MS = 3000
const BUZZ_MS = 3000
const TYPE_WINDOW_MS = 10000
const WAGER_MIN = 500
const REVEAL_MS = 2000
const CORRECT_REVEAL_MS = REVEAL_MS * 2
const NAME_KEY = 'diddly-name'
const PLAYER_KEY_PREFIX = 'diddly-player-'
const LETTERS = ['A', 'B', 'C', 'D']

/* ------------------------------------------------------------------ */
/* app state                                                           */
/* ------------------------------------------------------------------ */

const app = document.getElementById('app')

let session = null
let hostTimer = null
let screen = 'splash'
let menuMode = null
let pendingRoom = ''
let lastRenderKey = ''
let wakeLock = null
let scan = { active: false, stream: null, raf: 0, last: 0, onKey: null }
let voiceCueTimer = null
let suckerPickerOpen = false
const ui = { toastTimer: null }

function cueVoice(id, delay = 0) {
  if (voiceCueTimer) { clearTimeout(voiceCueTimer); voiceCueTimer = null }
  if (!delay) { playVoice(id); return }
  voiceCueTimer = setTimeout(() => {
    voiceCueTimer = null
    if (session && session.role === 'host') playVoice(id)
  }, delay)
}

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]))
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }
  return array
}

function toast(message) {
  const el = document.getElementById('toast')
  if (!el) return
  el.textContent = message
  el.hidden = false
  clearTimeout(ui.toastTimer)
  ui.toastTimer = setTimeout(() => { el.hidden = true }, 3200)
}

function saveName(name) {
  try { if (name) localStorage.setItem(NAME_KEY, name) } catch (e) {}
}

function loadName() {
  try { return localStorage.getItem(NAME_KEY) || '' } catch (e) { return '' }
}

function playerKey(code) {
  return PLAYER_KEY_PREFIX + String(code).toUpperCase()
}

function loadPlayerRecord(code) {
  try {
    const rec = JSON.parse(localStorage.getItem(playerKey(code)) || 'null')
    if (rec && rec.id && rec.name) return rec
  } catch (e) {}
  return null
}

function savePlayerRecord(code, name, id) {
  try {
    localStorage.setItem(playerKey(code), JSON.stringify({ name, id, at: Date.now() }))
  } catch (e) {}
}

function pickDeck() {
  const seen = new Set()
  const pool = []
  for (const item of shuffle(QUESTIONS.slice())) {
    const key = String(item.q || '').trim().toLowerCase().replace(/\s+/g, ' ')
    if (!key || seen.has(key)) continue
    seen.add(key)
    pool.push(item)
  }
  const deck = []
  let poolIndex = 0
  ROUND_PLAN.forEach((round, roundIndex) => {
    for (let i = 0; i < round.count; i++) {
      const item = pool[poolIndex]
      poolIndex++
      if (!item) return
      const choices = shuffle([item.correct, ...item.wrong])
      deck.push({
        category: item.category || 'General Knowledge',
        q: item.q,
        choices,
        correct: choices.indexOf(item.correct),
        roundIndex,
        roundName: round.name,
        roundNumber: roundIndex + 1,
        roundQuestion: i + 1,
        roundCount: round.count,
        correctPoints: round.correct,
        wrongPoints: round.wrong,
        isFinal: !!round.final
      })
    }
  })
  return deck
}

/* ------------------------------------------------------------------ */
/* wake lock                                                           */
/* ------------------------------------------------------------------ */

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen')
      wakeLock.addEventListener('release', () => { wakeLock = null })
    }
  } catch (e) {}
}

function releaseWakeLock() {
  try { if (wakeLock) wakeLock.release() } catch (e) {}
  wakeLock = null
}

/* ------------------------------------------------------------------ */
/* QR scanner (camera)                                                 */
/* ------------------------------------------------------------------ */

async function openScanner() {
  if (scan.active) return
  if (!window.jsQR) { toast('QR scanning is not available here. Type the room code instead.'); return }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('This browser cannot open the camera. Type the room code instead.')
    return
  }
  scan.active = true
  const el = document.createElement('div')
  el.id = 'scanner'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'Scan a room QR code')
  el.innerHTML = `
    <video id="scan-video" playsinline muted autoplay></video>
    <div class="scan-overlay">
      <div class="scan-copy"><strong>Scan the host's QR code</strong><span>Line the code up inside the frame</span></div>
      <div class="scan-frame" aria-hidden="true"></div>
      <button class="button coolBeans scan-cancel" data-scan-cancel>Cancel</button>
    </div>
    <canvas id="scan-canvas" hidden></canvas>`
  el.addEventListener('click', e => {
    if (e.target.closest('[data-scan-cancel]')) closeScanner()
  })
  document.body.appendChild(el)
  document.body.classList.add('scan-open')
  const onKey = e => { if (e.key === 'Escape') closeScanner() }
  document.addEventListener('keydown', onKey)
  scan.onKey = onKey
  try {
    scan.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    })
    if (!scan.active) {
      scan.stream.getTracks().forEach(t => t.stop())
      return
    }
    const video = document.getElementById('scan-video')
    video.srcObject = scan.stream
    await video.play()
    scan.raf = requestAnimationFrame(scanTick)
  } catch (err) {
    closeScanner()
    toast('Camera not available. Type the room code instead.')
  }
}

function scanTick() {
  if (!scan.active) return
  const now = Date.now()
  if (now - scan.last < 120) { scan.raf = requestAnimationFrame(scanTick); return }
  scan.last = now
  const video = document.getElementById('scan-video')
  const canvas = document.getElementById('scan-canvas')
  if (video && canvas && video.readyState >= 2 && video.videoWidth) {
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const found = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
      if (found) {
        const payload = parseJoinPayload(found.data)
        if (payload.code) {
          closeScanner()
          const codeEl = document.getElementById('code-input')
          if (codeEl) codeEl.value = payload.code
          toast('Joining room ' + payload.code)
          joinRoomAsPlayer({
            code: payload.code,
            broker: payload.broker,
            fixedBroker: payload.broker != null
          })
          return
        }
      }
    }
  }
  scan.raf = requestAnimationFrame(scanTick)
}

function closeScanner() {
  if (!scan.active && !document.getElementById('scanner')) return
  scan.active = false
  if (scan.raf) { cancelAnimationFrame(scan.raf); scan.raf = 0 }
  if (scan.stream) {
    try { scan.stream.getTracks().forEach(t => t.stop()) } catch (e) {}
    scan.stream = null
  }
  const el = document.getElementById('scanner')
  if (el) el.remove()
  document.body.classList.remove('scan-open')
  if (scan.onKey) { document.removeEventListener('keydown', scan.onKey); scan.onKey = null }
}

/* ------------------------------------------------------------------ */
/* QR display                                                          */
/* ------------------------------------------------------------------ */

function makeQrSvg(url, cellSize = 4) {
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  return qr.createSvgTag({ cellSize, margin: 2, scalable: true })
}

function drawInlineQr() {
  const box = document.getElementById('qr')
  if (!box || !session || session.role !== 'host') return
  if (!session.connected) {
    if (box.dataset.state !== 'waiting') {
      box.dataset.state = 'waiting'
      box.dataset.url = ''
      box.innerHTML = '<div class="qr-wait">Connecting...</div>'
    }
    return
  }
  const url = roomUrl(session.code, session.brokerIndex)
  if (box.dataset.url === url) return
  try {
    box.innerHTML = makeQrSvg(url, 4)
    box.dataset.url = url
    box.dataset.state = 'ready'
  } catch (e) {
    box.textContent = 'QR unavailable'
  }
}

function showQrFull() {
  if (!session || !session.code) return
  if (session.role === 'host' && !session.connected) { toast('Still connecting to the relay.'); return }
  const existing = document.getElementById('qr-full')
  if (existing) { existing.remove(); return }
  const broker = session.role === 'host' ? session.brokerIndex : session.broker
  let svg = ''
  try { svg = makeQrSvg(roomUrl(session.code, broker), 12) } catch (e) {}
  const el = document.createElement('div')
  el.id = 'qr-full'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'Room QR code')
  el.innerHTML = `
    <div class="qr-big">${svg || '<span class="qr-fallback">QR unavailable. Type the room code instead.</span>'}</div>
    <div class="qr-join-code">${esc(session.code)}</div>
    <div class="qr-close">Tap anywhere to close</div>`
  const onKey = e => {
    if (e.key === 'Escape') { el.remove(); document.removeEventListener('keydown', onKey) }
  }
  el.addEventListener('click', () => { el.remove(); document.removeEventListener('keydown', onKey) })
  document.addEventListener('keydown', onKey)
  document.body.appendChild(el)
}

function removeQrOverlay() {
  const el = document.getElementById('qr-full')
  if (el) el.remove()
}

/* ------------------------------------------------------------------ */
/* host state and rendering                                            */
/* ------------------------------------------------------------------ */

function createInitialState(code, hostId, hostName) {
  const now = Date.now()
  const deck = pickDeck()
  const players = {}
  players[hostId] = {
    id: hostId, name: hostName, score: 0, connected: true, lastSeen: now, joinedAt: now, suckerUsed: false
  }
  return {
    code,
    hostId,
    phase: 'lobby',
    players,
    questions: deck,
    roundCount: deck.length,
    qIndex: 0,
    removed: [false, false, false, false],
    wrongPlayers: [],
    buzz: {},
    choicesOpen: false,
    choiceRevealAt: 0,
    wagers: {},
    sucker: null,
    reveal: null,
    phaseEndsAt: 0,
    winnerId: null,
    winnerName: '',
    winnerScore: 0
  }
}

function snapshotFor() {
  if (!session || session.role !== 'host' || !session.state) return null
  const st = session.state
  const now = Date.now()
  const inRound = st.phase === 'countdown' || st.phase === 'qIntro' || st.phase === 'question' || st.phase === 'reveal'
  const cur = inRound ? st.questions[st.qIndex] : null
  const last = st.questions[Math.min(st.qIndex, st.questions.length - 1)] || null
  const roundInfo = cur || last
  const nextQ = st.questions[st.qIndex + 1] || null
  const buzz = {}
  if (st.phase === 'question' && st.buzz) {
    for (const [id, deadline] of Object.entries(st.buzz)) {
      const left = deadline - now
      if (left > 0) buzz[id] = left
    }
  }
  const isFinalQuestion = inRound && st.qIndex === st.roundCount - 1
  const players = Object.values(st.players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map(p => ({
      id: p.id,
      name: p.name,
      score: p.score,
      connected: !!p.connected,
      suckerUsed: !!p.suckerUsed,
      wager: isFinalQuestion ? (st.wagers && st.wagers[p.id] != null ? st.wagers[p.id] : Math.max(p.score, WAGER_MIN)) : null
    }))
  return {
    code: st.code,
    hostId: st.hostId,
    phase: st.phase,
    players,
    questionNumber: st.qIndex + 1,
    totalQuestions: st.roundCount,
    roundNumber: roundInfo ? roundInfo.roundNumber : 1,
    roundName: roundInfo ? roundInfo.roundName : ROUND_PLAN[0].name,
    totalRounds: ROUND_PLAN.length,
    roundQuestionNumber: roundInfo ? roundInfo.roundQuestion : 1,
    roundQuestionCount: roundInfo ? roundInfo.roundCount : ROUND_PLAN[0].count,
    isFinalRound: !!(roundInfo && roundInfo.isFinal),
    correctPoints: roundInfo ? roundInfo.correctPoints : ROUND_PLAN[0].correct,
    wrongPoints: roundInfo ? roundInfo.wrongPoints : ROUND_PLAN[0].wrong,
    nextRoundNumber: nextQ ? nextQ.roundNumber : null,
    nextRoundName: nextQ ? nextQ.roundName : null,
    nextIsFinal: !!(nextQ && nextQ.isFinal),
    nextCorrectPoints: nextQ ? nextQ.correctPoints : null,
    nextWrongPoints: nextQ ? nextQ.wrongPoints : null,
    countdown: st.phase === 'countdown' ? Math.max(1, Math.ceil(((st.phaseEndsAt || now) - now) / 1000)) : null,
    category: cur ? (cur.category || 'General Knowledge') : null,
    question: cur && st.phase !== 'qIntro' && st.phase !== 'countdown' ? { q: cur.q, choices: cur.choices.slice() } : null,
    removed: st.removed.slice(),
    wrongPlayers: (st.wrongPlayers || []).slice(),
    buzz,
    choicesOpen: !!st.choicesOpen,
    choiceRevealMs: st.phase === 'question' && !st.choicesOpen && st.choiceRevealAt ? Math.max(0, st.choiceRevealAt - now) : 0,
    isFinalQuestion,
    wagerMin: WAGER_MIN,
    sucker: st.sucker ? { byId: st.sucker.byId, byName: st.sucker.byName, targetId: st.sucker.targetId, targetName: st.sucker.targetName } : null,
    reveal: st.reveal && st.phase === 'reveal'
      ? {
          name: st.reveal.name,
          correct: st.reveal.correct,
          delta: st.reveal.delta,
          answer: st.reveal.correct ? (st.reveal.answer || null) : null,
          guess: st.reveal.guess || null,
          sucker: st.reveal.sucker || null,
          steal: st.reveal.steal || null,
          remainingMs: Math.max(0, (st.phaseEndsAt || now) - now)
        }
      : null,
    remainingMs: st.phaseEndsAt ? Math.max(0, st.phaseEndsAt - now) : null,
    winner: st.phase === 'winner'
      ? { id: st.winnerId, name: st.winnerName, score: st.winnerScore }
      : null
  }
}

function broadcast(force = false) {
  if (!session || session.role !== 'host' || !session.state) return
  const now = Date.now()
  if (!force && now - session.lastBroadcast < SNAP_MS) return
  session.lastBroadcast = now
  const snap = snapshotFor()
  if (session.net && session.connected) session.net.sendSnap(snap)
  session.snap = snap
  render()
}

function allPlayersDone(st) {
  const list = Object.values(st.players)
  if (!list.length) return false
  return list.every(p => st.wrongPlayers.includes(p.id) || (p.id !== st.hostId && p.connected === false))
}

function hostBuzz(playerId) {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'question' || !st.players[playerId]) return
  if (st.wrongPlayers.includes(playerId)) return
  if (st.sucker && st.sucker.targetId !== playerId) return
  if (Object.keys(st.buzz).length > 0) return
  st.buzz[playerId] = Date.now() + BUZZ_MS
  playSfx('sfx-tick', 0.7)
  broadcast(true)
}

function hostUseSucker(byId, targetId) {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'question' || st.sucker) return
  const by = st.players[byId]
  const target = st.players[targetId]
  if (!by || !target || byId === targetId) return
  if (by.suckerUsed || st.wrongPlayers.includes(byId) || st.wrongPlayers.includes(targetId)) return
  if (!st.buzz[byId] || Date.now() > st.buzz[byId]) return
  if (target.connected === false) return
  by.suckerUsed = true
  st.sucker = { byId, byName: by.name, targetId, targetName: target.name }
  st.buzz = {}
  st.buzz[targetId] = Date.now() + BUZZ_MS
  playSfx('sfx-tick')
  broadcast(true)
}

function applyAnswer(playerId, choice, typedText) {
  const st = session.state
  if (!st || st.phase !== 'question') return
  const p = st.players[playerId]
  if (!p) return
  if (st.sucker && st.sucker.targetId !== playerId) return
  const deadline = st.buzz && st.buzz[playerId]
  if (!deadline || Date.now() > deadline) return
  if (st.wrongPlayers.includes(playerId)) return
  const q = st.questions[st.qIndex]
  if (!q) return
  const choicesOpen = !!st.choicesOpen
  if (choicesOpen) {
    if (!Number.isInteger(choice) || choice < 0 || choice >= 4) return
    if (st.removed[choice]) return
  } else if (!String(typedText || '').trim()) {
    return
  }
  const sucker = st.sucker
  const suckerInfo = sucker ? { byId: sucker.byId, byName: sucker.byName, targetId: sucker.targetId, targetName: sucker.targetName } : null
  const isFinal = st.qIndex === st.roundCount - 1
  const stake = isFinal
    ? (st.wagers && st.wagers[playerId] != null ? st.wagers[playerId] : Math.max(p.score, WAGER_MIN))
    : q.correctPoints
  const winPoints = isFinal ? stake : q.correctPoints
  const losePoints = isFinal ? -stake : q.wrongPoints
  const correct = choicesOpen ? choice === q.correct : answerMatches(typedText, q.choices[q.correct])
  const guess = choicesOpen ? null : String(typedText || '').trim().slice(0, 60)
  if (correct) {
    p.score += winPoints
    st.reveal = { name: p.name, correct: true, delta: winPoints, answer: q.choices[q.correct], guess, sucker: suckerInfo, steal: null }
    playSfx('sfx-correct')
  } else {
    p.score += losePoints
    st.wrongPlayers.push(playerId)
    if (choicesOpen && Number.isInteger(choice)) st.removed[choice] = true
    let steal = null
    if (sucker) {
      const by = st.players[sucker.byId]
      if (by) {
        by.score += Math.abs(losePoints)
        steal = { name: by.name, delta: Math.abs(losePoints) }
      }
    }
    st.reveal = { name: p.name, correct: false, delta: losePoints, guess, sucker: suckerInfo, steal }
    playSfx('sfx-wrong')
  }
  st.sucker = null
  if (st.buzz) delete st.buzz[playerId]
  st.phase = 'reveal'
  st.phaseEndsAt = Date.now() + (correct ? CORRECT_REVEAL_MS : REVEAL_MS)
  broadcast(true)
}

function finishGame() {
  const st = session.state
  let best = null
  for (const p of Object.values(st.players)) {
    if (!best || p.score > best.score || (p.score === best.score && p.joinedAt < best.joinedAt)) best = p
  }
  st.winnerId = best ? best.id : null
  st.winnerName = best ? best.name : 'Nobody'
  st.winnerScore = best ? best.score : 0
  st.phase = 'winner'
  st.phaseEndsAt = 0
  st.reveal = null
  st.sucker = null
  st.wrongPlayers = []
  stopMusic()
  playSfx('sfx-winner', 0.4)
  cueVoice('voice-winner', 150)
  broadcast(true)
}

function advanceRound() {
  const st = session.state
  const finishedQ = st.questions[st.qIndex]
  const next = st.qIndex + 1
  if (next >= st.roundCount) { finishGame(); return }
  if (finishedQ && finishedQ.roundQuestion >= finishedQ.roundCount) {
    st.phase = 'recap'
    st.reveal = null
    st.sucker = null
    st.wrongPlayers = []
    st.phaseEndsAt = 0
    playSfx('sfx-round-advance', 0.4)
    cueVoice('voice-recap')
    broadcast(true)
    return
  }
  st.qIndex = next
  st.removed = [false, false, false, false]
  st.reveal = null
  st.sucker = null
  st.wrongPlayers = []
  st.buzz = {}
  st.choicesOpen = false
  st.choiceRevealAt = 0
  st.wagers = {}
  st.phase = 'qIntro'
  st.phaseEndsAt = Date.now() + Q_INTRO_MS
  const nextQ = st.questions[next]
  if (nextQ && nextQ.isFinal && nextQ.roundQuestion === 1) {
    playMusic('music-final')
    playSfx('sfx-final-start', 0.4)
    cueVoice('voice-final-round')
  } else {
    playSfx('sfx-round-advance')
  }
  broadcast(true)
}

function hostStartNextRound() {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'recap') return
  const next = st.qIndex + 1
  if (next >= st.roundCount) return
  st.qIndex = next
  st.removed = [false, false, false, false]
  st.reveal = null
  st.sucker = null
  st.wrongPlayers = []
  st.buzz = {}
  st.choicesOpen = false
  st.choiceRevealAt = 0
  st.wagers = {}
  for (const p of Object.values(st.players)) p.suckerUsed = false
  st.phase = 'countdown'
  st.phaseEndsAt = Date.now() + COUNTDOWN_MS
  st.countdownBeat = 0
  const nextQ = st.questions[next]
  if (nextQ && nextQ.isFinal) {
    playMusic('music-final')
    playSfx('sfx-final-start', 0.4)
    cueVoice('voice-final-round')
  } else {
    cueVoice('voice-round-2')
  }
  broadcast(true)
}

function normalizeAnswer(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the\s+/, '')
}

function answerMatches(input, correct) {
  const a = normalizeAnswer(input)
  const b = normalizeAnswer(correct)
  if (!a || !b) return false
  if (a === b) return true
  if (a.length >= 2 && b.startsWith(a + ' ')) return true
  if (b.length >= 2 && a.startsWith(b + ' ')) return true
  return false
}

function beginQuestion(st, now) {
  st.phase = 'question'
  st.phaseEndsAt = 0
  st.buzz = {}
  st.choicesOpen = false
  st.choiceRevealAt = now + TYPE_WINDOW_MS
  st.wagers = {}
  if (st.qIndex === st.roundCount - 1) {
    for (const p of Object.values(st.players)) {
      st.wagers[p.id] = Math.max(p.score, WAGER_MIN)
    }
  }
}

function hostTick() {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  const now = Date.now()

  if (st.phase === 'question' && st.buzz) {
    let timedOut = false
    for (const id of Object.keys(st.buzz)) {
      if (st.buzz[id] <= now) {
        delete st.buzz[id]
        if (!st.wrongPlayers.includes(id)) st.wrongPlayers.push(id)
        if (st.sucker && st.sucker.targetId === id) st.sucker = null
        timedOut = true
      }
    }
    if (timedOut) {
      playSfx('sfx-eliminated', 0.7)
      broadcast(true)
    }
  }
  if (st.phase === 'question' && allPlayersDone(st)) {
    advanceRound()
    return
  }
  if (st.phase === 'question' && !st.choicesOpen && st.choiceRevealAt && now >= st.choiceRevealAt && Object.keys(st.buzz).length === 0) {
    st.choicesOpen = true
    playSfx('sfx-round-advance', 0.45)
    broadcast(true)
  }
  if (st.phase === 'countdown' && st.phaseEndsAt) {
    if (now >= st.phaseEndsAt) {
      st.phase = 'qIntro'
      st.phaseEndsAt = now + Q_INTRO_MS
      broadcast(true)
    } else {
      const beat = Math.max(1, Math.ceil((st.phaseEndsAt - now) / 1000))
      if (beat !== st.countdownBeat) {
        st.countdownBeat = beat
        playSfx('sfx-tick')
        broadcast(true)
      }
    }
  } else if (st.phase === 'qIntro' && st.phaseEndsAt && now >= st.phaseEndsAt) {
    beginQuestion(st, now)
    broadcast(true)
  } else if (st.phase === 'reveal' && st.phaseEndsAt && now >= st.phaseEndsAt) {
    if (st.reveal && st.reveal.correct) {
      advanceRound()
    } else if (allPlayersDone(st) || st.removed.every(Boolean)) {
      advanceRound()
    } else {
      st.phase = 'question'
      st.reveal = null
      st.phaseEndsAt = 0
      for (const id of Object.keys(st.buzz || {})) st.buzz[id] += REVEAL_MS
      playSfx('sfx-eliminated')
      broadcast(true)
    }
  }

  let changed = false
  for (const p of Object.values(st.players)) {
    if (p.id === st.hostId) {
      if (!p.connected) { p.connected = true; changed = true }
      continue
    }
    const idle = now - p.lastSeen
    if (idle > STALE_MS) {
      delete st.players[p.id]
      if (st.buzz) delete st.buzz[p.id]
      if (st.sucker && st.sucker.targetId === p.id) st.sucker = null
      st.wrongPlayers = st.wrongPlayers.filter(id => id !== p.id)
      changed = true
    } else if (idle > DISCONNECT_MS && p.connected) {
      p.connected = false
      if (st.sucker && st.sucker.targetId === p.id) st.sucker = null
      changed = true
    }
  }
  if (changed) broadcast(true)

  if (session.connected && now - session.lastHeartbeat >= HEARTBEAT_MS) {
    session.lastHeartbeat = now
    session.net.sendSnap(snapshotFor())
    session.snap = snapshotFor()
    render()
  }
  if (session.connected && (st.phase === 'countdown' || st.phase === 'qIntro' || st.phase === 'reveal')) broadcast(false)
}

function hostIntent(msg, from) {
  if (!session || session.role !== 'host' || !session.state || !msg || !from) return
  const st = session.state
  const now = Date.now()
  const p = st.players[from]

  if (msg.type === 'join') {
    const name = String(msg.name || 'Guest').trim().slice(0, 24) || 'Guest'
    if (p) {
      p.name = name
      p.connected = true
      p.lastSeen = now
      session.net.sendSnap(snapshotFor(), from)
      broadcast(true)
      return
    }
    if (Object.keys(st.players).length >= MAX_PLAYERS) {
      session.net.sendEvent({ kind: 'room_full', max: MAX_PLAYERS }, from)
      return
    }
    st.players[from] = {
      id: from, name, score: 0, connected: true, lastSeen: now, joinedAt: now, suckerUsed: false
    }
    session.net.sendSnap(snapshotFor(), from)
    broadcast(true)
    return
  }

  if (!p) return
  if (msg.type === 'ping') {
    p.lastSeen = now
    if (!p.connected) { p.connected = true; broadcast(true) }
    return
  }
  if (msg.type === 'buzz') {
    p.lastSeen = now
    if (!p.connected) { p.connected = true; broadcast(true) }
    if (msg.qIndex != null && Number(msg.qIndex) !== st.qIndex) return
    hostBuzz(from)
    return
  }
  if (msg.type === 'answer') {
    p.lastSeen = now
    if (!p.connected) { p.connected = true; broadcast(true) }
    if (msg.qIndex != null && Number(msg.qIndex) !== st.qIndex) return
    applyAnswer(from, Number(msg.choice), msg.text != null ? String(msg.text) : null)
    return
  }
  if (msg.type === 'sucker') {
    p.lastSeen = now
    if (!p.connected) { p.connected = true; broadcast(true) }
    if (msg.qIndex != null && Number(msg.qIndex) !== st.qIndex) return
    hostUseSucker(from, String(msg.targetId || ''))
    return
  }
  if (msg.type === 'leave') {
    delete st.players[from]
    if (st.buzz) delete st.buzz[from]
    if (st.sucker && st.sucker.targetId === from) st.sucker = null
    st.wrongPlayers = st.wrongPlayers.filter(id => id !== from)
    broadcast(true)
  }
}

/* ------------------------------------------------------------------ */
/* host actions                                                        */
/* ------------------------------------------------------------------ */

function createRoom() {
  const nameEl = document.getElementById('name-input')
  const name = (nameEl && nameEl.value || '').trim().slice(0, 24) || 'Host'
  saveName(name)
  const code = genCode()
  const net = openRoom({ code, id: genId(), broker: 0, fixedBroker: false })
  session = {
    role: 'host',
    code,
    name,
    net,
    selfId: net.myId,
    brokerIndex: 0,
    connected: false,
    snap: null,
    state: null,
    lastBroadcast: 0,
    lastHeartbeat: 0
  }
  session.state = createInitialState(code, session.selfId, name)

  net.onIntent((msg, from) => hostIntent(msg, from))
  net.onSnap(() => {})
  net.onEvent(() => {})
  net.onOpen(broker => {
    if (!session || session.role !== 'host' || session.net !== net) return
    session.connected = true
    session.brokerIndex = clampBroker(broker)
    history.replaceState(null, '', '?room=' + code + '&b=' + session.brokerIndex)
    lastRenderKey = ''
    broadcast(true)
  })
  net.onClose(() => {
    if (!session || session.role !== 'host' || session.net !== net) return
    session.connected = false
    lastRenderKey = ''
    render()
  })

  if (hostTimer) clearInterval(hostTimer)
  hostTimer = setInterval(hostTick, 100)
  history.replaceState(null, '', '?room=' + code + '&b=0')
  requestWakeLock()
  unlockAudio()
  playMusic('music-lobby')
  cueVoice('voice-welcome')
  lastRenderKey = ''
  session.snap = snapshotFor()
  render()
}

function hostEveryoneHere() {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'lobby') return
  if (!session.connected) { toast('Still connecting to the relay.'); return }
  st.phase = 'instructions'
  broadcast(true)
}

function hostStartPlay() {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'instructions') return
  st.qIndex = 0
  st.removed = [false, false, false, false]
  st.reveal = null
  st.sucker = null
  st.wrongPlayers = []
  st.buzz = {}
  st.choicesOpen = false
  st.choiceRevealAt = 0
  st.wagers = {}
  for (const p of Object.values(st.players)) p.suckerUsed = false
  st.winnerId = null
  st.winnerName = ''
  st.winnerScore = 0
  st.phase = 'countdown'
  st.phaseEndsAt = Date.now() + COUNTDOWN_MS
  st.countdownBeat = 0
  playMusic('music-main')
  playSfx('sfx-start-riser', 0.35)
  cueVoice('voice-round-1', 600)
  broadcast(true)
}

function hostNewGame() {
  if (!session || session.role !== 'host' || !session.state) return
  const st = session.state
  if (st.phase !== 'winner') return
  for (const p of Object.values(st.players)) { p.score = 0; p.suckerUsed = false }
  st.questions = pickDeck()
  st.roundCount = st.questions.length
  st.qIndex = 0
  st.removed = [false, false, false, false]
  st.reveal = null
  st.sucker = null
  st.wrongPlayers = []
  st.winnerId = null
  st.winnerName = ''
  st.winnerScore = 0
  st.phase = 'lobby'
  st.phaseEndsAt = 0
  playMusic('music-lobby')
  cueVoice('voice-welcome')
  broadcast(true)
}

/* ------------------------------------------------------------------ */
/* player networking                                                   */
/* ------------------------------------------------------------------ */

function joinRoomAsPlayer(prefill = {}) {
  const nameEl = document.getElementById('name-input')
  const codeEl = document.getElementById('code-input')
  const params = new URLSearchParams(location.search)
  const name = (prefill.name || (nameEl && nameEl.value) || '').trim().slice(0, 24) || 'Guest'
  const code = String(prefill.code || (codeEl && codeEl.value) || '').trim().toUpperCase()
  if (code.length < 4) { toast('Enter the room code'); return }
  saveName(name)

  const rec = loadPlayerRecord(code)
  const myPlayerId = prefill.id || (rec && rec.id) || genId()
  const broker = prefill.broker != null
    ? clampBroker(prefill.broker)
    : (params.get('b') != null ? clampBroker(params.get('b')) : 0)
  const fixedBroker = prefill.fixedBroker != null
    ? !!prefill.fixedBroker
    : params.get('b') != null
  const net = openRoom({ code, id: myPlayerId, broker, fixedBroker })

  session = {
    role: 'player',
    code,
    name,
    net,
    selfId: myPlayerId,
    broker,
    snap: null,
    joined: false,
    hostGone: false,
    endedExplicitly: false,
    full: false,
    joinSlow: false,
    startedAt: Date.now(),
    lastSnapTime: 0,
    lastNudge: 0,
    netConnected: false,
    retry: null,
    ping: null,
    watch: null
  }
  savePlayerRecord(code, name, myPlayerId)
  closeScanner()
  history.replaceState(null, '', '?room=' + code + (broker ? '&b=' + broker : ''))

  net.onSnap(snap => applySnapshot(snap))
  net.onEvent(evt => {
    if (!session || session.role !== 'player' || !evt) return
    if (evt.kind === 'session_ended') {
      session.hostGone = true
      session.endedExplicitly = true
      lastRenderKey = ''
      render()
    } else if (evt.kind === 'room_full') {
      session.full = true
      if (session.retry) { clearInterval(session.retry); session.retry = null }
      lastRenderKey = ''
      render()
    }
  })
  net.onIntent(() => {})
  net.onOpen(() => {
    if (!session || session.role !== 'player' || session.net !== net) return
    session.netConnected = true
    playerSayHello()
    lastRenderKey = ''
    render()
  })
  net.onClose(() => {
    if (!session || session.role !== 'player' || session.net !== net) return
    session.netConnected = false
  })

  setTimeout(playerSayHello, 400)
  session.retry = setInterval(() => {
    if (!session || session.role !== 'player' || session.hostGone || session.full) return
    if (!session.joined) playerSayHello()
  }, 2500)
  session.ping = setInterval(() => {
    if (!session || session.role !== 'player' || session.hostGone || session.full) return
    session.net.sendIntent({ type: 'ping' }, session.snap && session.snap.hostId)
  }, 4000)
  session.watch = setInterval(checkHostAlive, 1000)
  lastRenderKey = ''
  render()
}

function playerSayHello() {
  if (!session || session.role !== 'player' || session.hostGone || session.full) return
  const msg = { type: 'join', name: session.name }
  if (session.snap && session.snap.hostId) session.net.sendIntent(msg, session.snap.hostId)
  else session.net.sendIntent(msg)
}

function applySnapshot(snap) {
  if (!session || session.role !== 'player' || session.full || !snap || typeof snap !== 'object') return
  if (session.hostGone && session.endedExplicitly) return
  if (session.hostGone) session.hostGone = false
  const wasJoined = session.joined
  session.snap = snap
  session.lastSnapTime = Date.now()
  session.joinSlow = false
  session.joined = Array.isArray(snap.players) && snap.players.some(p => p.id === session.selfId)
  if (wasJoined && !session.joined) playerSayHello()
  render()
}

function checkHostAlive() {
  if (!session || session.role !== 'player' || session.hostGone || session.full) return
  if (!session.joined) {
    if (!session.joinSlow && Date.now() - session.startedAt > 12000) {
      session.joinSlow = true
      lastRenderKey = ''
      render()
    }
    return
  }
  if (document.hidden || !session.lastSnapTime) return
  const stale = Date.now() - session.lastSnapTime
  if (stale < NUDGE_MS) return
  if (Date.now() - (session.lastNudge || 0) > 2500) {
    session.lastNudge = Date.now()
    playerSayHello()
  }
  if (stale > HOST_STALE_MS) {
    session.hostGone = true
    lastRenderKey = ''
    render()
  }
}

function resumePlayer() {
  if (!session || session.role !== 'player' || session.full) return
  if (session.endedExplicitly) return
  session.hostGone = false
  session.joinSlow = false
  session.lastSnapTime = Date.now()
  session.lastNudge = Date.now()
  playerSayHello()
  lastRenderKey = ''
  render()
}

/* ------------------------------------------------------------------ */
/* leaving                                                             */
/* ------------------------------------------------------------------ */

function leaveRoom() {
  if (!session) { screen = 'menu'; menuMode = null; lastRenderKey = ''; render(); return }
  const old = session
  try {
    if (old.net) {
      if (old.role === 'host') old.net.sendEvent({ kind: 'session_ended', reason: 'host_left' })
      else if (old.snap && old.snap.hostId) old.net.sendIntent({ type: 'leave' }, old.snap.hostId)
      else old.net.sendIntent({ type: 'leave' })
      const net = old.net
      setTimeout(() => { try { net.close() } catch (e) {} }, 250)
    }
  } catch (e) {}
  if (hostTimer) { clearInterval(hostTimer); hostTimer = null }
  if (voiceCueTimer) { clearTimeout(voiceCueTimer); voiceCueTimer = null }
  suckerPickerOpen = false
  if (old.role === 'player') {
    if (old.retry) clearInterval(old.retry)
    if (old.ping) clearInterval(old.ping)
    if (old.watch) clearInterval(old.watch)
    try { localStorage.removeItem(playerKey(old.code)) } catch (e) {}
  }
  releaseWakeLock()
  stopMusic()
  closeScanner()
  removeQrOverlay()
  session = null
  screen = 'menu'
  menuMode = null
  pendingRoom = ''
  lastRenderKey = ''
  history.replaceState(null, '', location.pathname)
  render()
}

async function copyLink() {
  if (!session) return
  const broker = session.role === 'host' ? session.brokerIndex : (session.broker || 0)
  const url = roomUrl(session.code, broker)
  try {
    await navigator.clipboard.writeText(url)
    toast('Invite link copied')
  } catch (e) {
    toast(url)
  }
}

/* ------------------------------------------------------------------ */
/* HTML templates                                                      */
/* ------------------------------------------------------------------ */

function topbarHtml(code, isHost) {
  return `<div class="topbar">
    <div class="room-badge">Room code: <strong>${esc(code)}</strong></div>
    <div class="topbar-actions">
      ${isHost ? `<button class="btn-ghost" data-action="toggle-sound">${isMuted() ? 'Sound off' : 'Sound on'}</button>` : ''}
      ${isHost ? '<button class="btn-ghost" data-action="copy-link">Copy link</button>' : ''}
      <button class="btn-ghost" data-action="leave">Leave</button>
    </div>
  </div>`
}

function playersHtml(players) {
  if (!players || !players.length) return ''
  return `<div class="players__wrapper">${players.map((p, i) => `
    <div class="players__item${p.connected === false ? ' offline' : ''}">
      <div class="players__number">Player ${i + 1}</div>
      <div class="players__name">${esc(p.name)}: ${p.score}</div>
    </div>`).join('')}</div>`
}

function answerButtonsHtml(snap, enabled) {
  const q = snap.question
  if (!q) return ''
  return `<div class="question__answer">${q.choices.map((choice, i) => {
    if (snap.removed && snap.removed[i]) return ''
    const dis = enabled ? '' : ' disabled'
    const right = snap.phase === 'reveal' && snap.reveal && snap.reveal.correct && snap.reveal.answer === choice
    return `<button class="question__answer-wrapper coolBeans${right ? ' correct-reveal' : ''}" data-action="answer" data-choice="${i}"${dis}>
      <div class="question__letter">${LETTERS[i]}:</div>
      <div class="question__answer-text">${esc(choice)}</div>
    </button>`
  }).join('')}</div>`
}

function modalHtml(snap) {
  if (snap.phase !== 'reveal' || !snap.reveal) return ''
  const r = snap.reveal
  let text
  if (r.correct) {
    text = `Correct! ${esc(r.name)} gets ${r.delta} points!`
    if (r.sucker) text += ` ${esc(r.sucker.byName)}'s sucker backfired!`
  } else if (r.steal) {
    text = `Incorrect! ${esc(r.name)} loses ${Math.abs(r.delta)} points, and ${esc(r.steal.name)} takes ${r.steal.delta}!`
  } else {
    text = `Incorrect! ${esc(r.name)} loses ${Math.abs(r.delta)} points!`
  }
  const guess = !r.correct && r.guess
    ? `<div class="modal-guess">Answered: <strong>${esc(r.guess)}</strong></div>`
    : ''
  const answer = r.correct && r.answer
    ? `<div class="modal-answer">The correct answer is <strong>${esc(r.answer)}</strong></div>`
    : ''
  return `<div class="modal" role="alert"><div class="modal-content ${r.correct ? 'is-correct' : 'is-wrong'}"><div class="modal-text">${text}</div>${guess}${answer}</div></div>`
}

function suckerLollipopHtml() {
  return `<span class="sucker-lollipop" aria-hidden="true"><span class="sucker-candy"></span><span class="sucker-stick"></span></span>`
}

function canUseSucker(snap) {
  if (!snap || snap.phase !== 'question' || snap.sucker) return false
  if (!snap.buzz || !(snap.buzz[session.selfId] > 0)) return false
  const me = (snap.players || []).find(p => p.id === session.selfId)
  if (!me || me.suckerUsed || (snap.wrongPlayers || []).includes(session.selfId)) return false
  return (snap.players || []).some(p => p.id !== session.selfId && p.connected !== false && !(snap.wrongPlayers || []).includes(p.id))
}

function suckerDockHtml(snap) {
  if (snap.phase !== 'question') return ''
  const me = (snap.players || []).find(p => p.id === session.selfId)
  if (!me) return ''
  const locked = (snap.wrongPlayers || []).includes(session.selfId)
  const used = !!me.suckerUsed
  const can = canUseSucker(snap)
  const activeId = snap.buzz ? (Object.keys(snap.buzz)[0] || null) : null
  const buzzed = activeId === session.selfId
  const label = used ? 'Sucker used' : (locked ? 'Sitting out' : (!buzzed ? (activeId ? 'Locked out' : 'Buzz in first') : 'Sucker'))
  let banner = ''
  if (snap.sucker) {
    banner = snap.sucker.targetId === session.selfId
      ? `<div class="sucker-banner is-target">${suckerLollipopHtml()}<span><strong>${esc(snap.sucker.byName)} suckered you!</strong> Pick an answer now.</span></div>`
      : `<div class="sucker-banner">${suckerLollipopHtml()}<span><strong>${esc(snap.sucker.byName)}</strong> used a sucker on <strong>${esc(snap.sucker.targetName)}</strong>. Waiting for their answer...</span></div>`
  }
  return `<div class="sucker-dock">
    ${banner}
    <button class="sucker-btn${can ? '' : ' unavailable'}" data-action="sucker"${can ? '' : ' disabled'}>${suckerLollipopHtml()}<span class="sucker-btn-label">${label}</span></button>
    ${locked ? '<div class="lockout-note">You\'re out for this question.</div>' : ''}
  </div>`
}

function suckerPickerHtml(snap) {
  const targets = (snap.players || []).filter(p => p.id !== session.selfId)
  const list = targets.length
    ? targets.map(p => {
        const out = p.connected === false || (snap.wrongPlayers || []).includes(p.id)
        return `<button class="sucker-target" data-action="sucker-target" data-target="${esc(p.id)}"${out ? ' disabled' : ''}>
          <span class="sucker-target-name">${esc(p.name)}${p.id === snap.hostId ? ' <span class="sucker-host-tag">Host</span>' : ''}</span>
          <span class="sucker-target-score">${p.score}${out ? ' · out' : ''}</span>
        </button>`
      }).join('')
    : '<p class="sucker-hint">No other players to target.</p>'
  return `<div class="sucker-overlay" role="dialog" aria-modal="true" aria-label="Choose a player to sucker">
    <div class="sucker-panel">
      <div class="sucker-picker-art">${suckerLollipopHtml()}</div>
      <h2 class="sucker-title">Who's getting the sucker?</h2>
      <p class="sucker-hint">They must answer this question. If they get it wrong, you take the points they lose.</p>
      <div class="sucker-targets">${list}</div>
      <button class="sucker-cancel coolBeans" data-action="sucker-cancel">Cancel</button>
    </div>
  </div>`
}

function splashHtml() {
  return `<div class="App splash-screen">
    <div class="eyebrow">Limbo Productions presents</div>
    <img class="logo-image animate__animated animate__fadeIn" src="assets/logo/LimboStudios.png" alt="Limbo Productions logo">
    <button class="button2 coolBeans" data-action="start-splash">Click to start</button>
  </div>`
}

function titleHtml() {
  return `<div class="App title-screen">
    <div class="title">
      <div class="hero-eyebrow">Phone party quiz · up to 20 players</div>
      <h1 class="animate__animated animate__fadeIn title__title">You Don't Know Diddly Squat</h1>
      <h3 class="title__sub">A multiplayer quiz show for the whole family!</h3>
      <button class="button coolBeans" data-action="to-menu">Let's Go!</button>
    </div>
  </div>`
}

function menuHtml() {
  return `<div class="App menu-screen home-screen">
    <div class="home-grid">
      <div class="menu__wrapper">
        <div class="hero-eyebrow">Phone party quiz · up to 20 players</div>
        <h1 class="menu__top">You Don't Know <span class="accent">Diddly Squat</span></h1>
        <p class="hero-lede">A multiplayer quiz show for the whole family. Host on any screen, join with a room code or QR on your phone.</p>
        <div class="steps">
          <div><b>1</b> Host or join from any screen</div>
          <div><b>2</b> Warm-Up, Double Points, Final Showdown</div>
          <div><b>3</b> Pick the right answer to score</div>
          <div><b>4</b> Highest score wins the show</div>
        </div>
      </div>
      <div class="home-panel panel">
        <button class="button coolBeans button__host" data-action="menu-host">Host a Game</button>
        <button class="button coolBeans button__join-room" data-action="menu-join">Join a Game</button>
        <p class="hint">No app needed. Host on a laptop or TV, play on your phone.</p>
      </div>
    </div>
  </div>`
}

function hostFormHtml() {
  return `<div class="App form-screen home-screen host-screen">
    <button class="back-link" data-action="back-menu">&larr; Back</button>
    <div class="form-grid">
      <div class="form-hero">
        <div class="hero-eyebrow">Running the game?</div>
        <h1 class="animate__animated animate__fadeIn screen__title">Host Settings</h1>
        <p class="hero-lede">A room code and QR will be created for you.</p>
      </div>
      <div class="form-panel panel">
        <label class="form-label" for="name-input">Enter your name:</label>
        <input id="name-input" class="text-input" type="text" maxlength="24" autocomplete="off" placeholder="Host" value="${esc(loadName())}">
        <button class="button coolBeans" data-action="create-room">Create Room</button>
      </div>
    </div>
  </div>`
}

function joinFormHtml() {
  return `<div class="App form-screen home-screen join-form">
    <button class="back-link" data-action="back-menu">&larr; Back</button>
    <div class="form-grid">
      <div class="form-hero">
        <div class="hero-eyebrow">Got a room code?</div>
        <h1 class="animate__animated animate__fadeIn screen__title">Join a Room</h1>
        <p class="hero-lede">No app needed. Point your camera at the host's screen or type the room code to jump in.</p>
      </div>
      <div class="form-panel panel">
        <label class="form-label" for="name-input">Enter your name:</label>
        <input id="name-input" class="text-input" type="text" maxlength="24" autocomplete="off" placeholder="Guest" value="${esc(loadName())}">
        <label class="form-label" for="code-input">Enter the room code:</label>
        <input id="code-input" class="text-input code-input" type="text" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABCDEF" value="${esc(pendingRoom || '')}">
        <div class="form-actions">
          <button class="button coolBeans" data-action="join-room">Join Room</button>
          <button class="button coolBeans secondary" data-action="scan-qr">Scan QR</button>
        </div>
      </div>
    </div>
  </div>`
}

function hostLobbyHtml(snap) {
  const ready = session.connected && snap.players.length >= 1
  return `<div class="App lobby-screen">
    ${topbarHtml(snap.code, true)}
    <h1 class="animate__animated animate__lightSpeedInRight screen__title">Host Lobby</h1>
    <div class="lobby-grid">
      <div class="lobby-left">
        <h2 class="lobby-subtitle">Scan to join</h2>
        <button id="qr" class="qr-box" data-action="show-qr" aria-label="Show the full-size room QR code"></button>
        <div class="lobby-code-label">or enter room code</div>
        <div class="lobby-code animate__animated animate__flash">${esc(snap.code)}</div>
        <p class="hint">${session.connected ? 'Tap the QR to open it full screen.' : 'Connecting to relay...'}</p>
      </div>
      <div class="lobby-right">
        <h2 class="lobby-subtitle">Who's playing?</h2>
        ${playersHtml(snap.players)}
        <button class="button coolBeans" data-action="everyone-here" ${ready ? '' : 'disabled'}>Everyone's here!</button>
      </div>
    </div>
    <p class="wake-note">Keep this tab open and awake. Reloading ends the game for everyone.</p>
  </div>`
}

function instructionsHtml(snap, isHost) {
  return `<div class="App instructions-screen">
    ${topbarHtml(snap.code, isHost)}
    <div class="instructions-inner">
      <div class="instructions__wrapper">
        <h1 class="animate__animated animate__jackInTheBox instructions__title">Instructions</h1>
      </div>
      <div class="instructions__wrapper-question">
        <div class="instructions__question">It's a multiple choice quiz show! Pick correct answers, get points!</div>
        <div class="instructions__rounds">Three rounds: Warm-Up, Double Points, then the Final Showdown. Later rounds are worth more points! Tap Buzz In when a question appears. The first person to buzz locks everyone else out and has 3 seconds to answer. For the first 10 seconds the choices are hidden, so buzz in and type your answer. If nobody buzzes, the choices appear after 10 seconds. The last question is a final wager: all your points, or 500 if you have less.</div>
        <div class="instructions__sucker">${suckerLollipopHtml()}<span><strong>Sucker power:</strong> everyone gets one lollipop each round. Force another player to answer, and if they're wrong, you take the points they lose!</span></div>
        <div class="question__answer-wrapper sample"><div class="question__letter">A:</div><div class="question__answer-text">Ah. I see...</div></div>
        <div class="question__answer-wrapper sample"><div class="question__letter">B:</div><div class="question__answer-text">Ingenious.</div></div>
        <div class="question__answer-wrapper sample"><div class="question__letter">C:</div><div class="question__answer-text">What a concept!</div></div>
        <div class="question__answer-wrapper sample"><div class="question__letter">D:</div><div class="question__answer-text">I've seen this game before...</div></div>
      </div>
      ${isHost
        ? '<button class="button coolBeans" data-action="start-play">OKAY, let\'s play</button>'
        : '<p class="hint">Waiting for the host to start...</p>'}
    </div>
    ${playersHtml(snap.players)}
  </div>`
}

function countdownHtml(snap, isHost) {
  const kicker = snap.isFinalRound
    ? 'Final Round'
    : `Round ${snap.roundNumber} of ${snap.totalRounds}`
  const roundLine = `${snap.roundName} · +${snap.correctPoints} correct · ${snap.wrongPoints} wrong`
  return `<div class="App intro-screen countdown-screen${snap.isFinalRound ? ' final-round' : ''}">
    ${topbarHtml(snap.code, isHost)}
    ${playersHtml(snap.players)}
    <div class="question-intro countdown-intro">
      <div class="round-kicker${snap.isFinalRound ? ' final' : ''}">${kicker}</div>
      <div class="countdown-round-name">${esc(snap.roundName)}</div>
      <div class="countdown__number" aria-live="assertive">${snap.countdown || 3}</div>
      <div class="round-line">${esc(roundLine)}</div>
    </div>
  </div>`
}

function qIntroHtml(snap, isHost) {
  const kicker = snap.isFinalRound
    ? 'Final Round'
    : `Round ${snap.roundNumber} of ${snap.totalRounds}`
  const roundLine = snap.isFinalQuestion
    ? `Final Wager · all your points · minimum ${snap.wagerMin}`
    : `${snap.roundName} · +${snap.correctPoints} correct · ${snap.wrongPoints} wrong`
  return `<div class="App intro-screen${snap.isFinalRound ? ' final-round' : ''}">
    ${topbarHtml(snap.code, isHost)}
    ${playersHtml(snap.players)}
    <div class="question-intro">
      <div class="round-kicker${snap.isFinalRound ? ' final' : ''}">${kicker}</div>
      ${snap.category ? `<div class="category-chip${snap.isFinalQuestion ? ' is-wager' : ''}">${snap.isFinalQuestion ? 'Final Wager Category' : 'Category'}: <strong>${esc(snap.category)}</strong></div>` : ''}
      <h1 class="animate__animated animate__jackInTheBox question-intro__title">${snap.isFinalQuestion ? 'Final Wager' : `Question ${snap.questionNumber}`}</h1>
      <div class="round-line">${esc(roundLine)}</div>
    </div>
  </div>`
}

function gameScreenHtml(snap, isHost) {
  const q = snap.question
  const roundLabel = snap.isFinalRound
    ? `Final Round: ${snap.roundName}`
    : `Round ${snap.roundNumber}: ${snap.roundName}`
  const me = (snap.players || []).find(p => p.id === session.selfId)
  const meLocked = (snap.wrongPlayers || []).includes(session.selfId)
  const activeBuzzId = snap.buzz ? (Object.keys(snap.buzz)[0] || null) : null
  const meBuzzed = activeBuzzId === session.selfId
  const choicesOpen = !!snap.choicesOpen
  const waitingOnSucker = !!(snap.sucker && snap.sucker.targetId !== session.selfId)
  const canAnswer = snap.phase === 'question' && !meLocked && meBuzzed && !waitingOnSucker
  const showBuzz = snap.phase === 'question' && !meLocked && !activeBuzzId && !snap.sucker
  const showTyped = canAnswer && !choicesOpen
  const buzzLeft = meBuzzed ? snap.buzz[session.selfId] : 0
  const activeBuzzer = activeBuzzId ? (snap.players || []).find(p => p.id === activeBuzzId) : null
  const lockBanner = snap.phase === 'question' && !meBuzzed && activeBuzzId && !snap.sucker
    ? `<div class="buzz-status"><strong>${esc(activeBuzzer ? activeBuzzer.name : 'A player')}</strong> buzzed in first! Waiting for their answer...</div>`
    : ''
  const choiceLeft = snap.choiceRevealMs || 0
  const showChoiceCountdown = snap.phase === 'question' && !choicesOpen && !activeBuzzId && choiceLeft > 0
  const wagerBanner = snap.isFinalQuestion && me
    ? `<div class="wager-banner">
        <div class="wager-banner__head">
          <span class="wager-banner__tag">Final Wager</span>
          ${snap.category ? `<span class="wager-banner__category">Category: <strong>${esc(snap.category)}</strong></span>` : ''}
        </div>
        <div class="wager-banner__body">Correct adds <strong>${me.wager}</strong> points, wrong loses them. Your wager: <strong>${me.wager}</strong> (all your points, min ${snap.wagerMin}).</div>
      </div>`
    : ''
  return `<div class="App game-screen${snap.isFinalRound ? ' final-round' : ''}">
    ${topbarHtml(snap.code, isHost)}
    ${playersHtml(snap.players)}
    <div class="question__wrapper">
      ${q ? `
        <div class="question-number"><span class="round-chip${snap.isFinalRound ? ' final' : ''}">${esc(roundLabel)}</span> Question ${snap.questionNumber} of ${snap.totalQuestions} · ${snap.isFinalQuestion ? 'Final Wager' : `+${snap.correctPoints} / ${snap.wrongPoints}`}</div>
        <span class="question">${esc(q.q)}</span>
        ${wagerBanner}
        ${lockBanner}
        ${showChoiceCountdown ? `<div class="choice-countdown" data-choice-deadline="${Date.now() + choiceLeft}">Multiple choice unlocks in <strong class="choice-countdown__secs">${(choiceLeft / 1000).toFixed(1)}s</strong><span class="choice-countdown__hint">Buzz in to type your answer now</span></div>` : ''}
        ${snap.phase === 'question' && meBuzzed ? `<div class="buzz-timer" data-buzz-deadline="${Date.now() + buzzLeft}" data-buzz-total="${BUZZ_MS}">
          <div class="buzz-timer__row"><span>You buzzed in first · ${choicesOpen ? 'Pick an answer' : 'Type your answer'} · <span class="buzz-timer__secs">${(buzzLeft / 1000).toFixed(1)}s</span></span></div>
          <div class="buzz-timer__track"><div class="buzz-timer__fill" style="width:${Math.min(100, (buzzLeft / BUZZ_MS) * 100)}%"></div></div>
        </div>` : ''}
        ${choicesOpen ? answerButtonsHtml(snap, canAnswer) : ''}
        ${showTyped ? `<div class="typed-answer">
          <label class="typed-answer__label" for="typed-answer-input">Type your answer</label>
          <div class="typed-answer__row">
            <input id="typed-answer-input" class="typed-answer__input" type="text" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your answer...">
            <button class="typed-answer__submit coolBeans" data-action="submit-typed">Submit</button>
          </div>
          <div class="typed-answer__hint">Multiple choice appears after 10 seconds if nobody buzzes.</div>
        </div>` : ''}
        ${showBuzz ? `<button class="buzz-in" data-action="buzz">
          <span class="buzz-in__title">Buzz In!</span>
          <span class="buzz-in__hint">${choicesOpen ? 'First buzz wins. Pick your answer in 3 seconds.' : 'First buzz wins. Type your answer in 3 seconds.'}</span>
        </button>` : ''}
        ${suckerDockHtml(snap)}
      ` : '<p class="hint">Get ready...</p>'}
    </div>
    ${modalHtml(snap)}
    ${suckerPickerOpen ? suckerPickerHtml(snap) : ''}
  </div>`
}

function recapHtml(snap, isHost) {
  const ranked = snap.players.slice().sort((a, b) => b.score - a.score)
  const topScore = ranked.length ? ranked[0].score : 0
  const nextLabel = snap.nextIsFinal
    ? 'Start the Final Showdown'
    : `Start Round ${snap.nextRoundNumber}: ${esc(snap.nextRoundName)}`
  return `<div class="App recap-screen">
    ${topbarHtml(snap.code, isHost)}
    <h1 class="animate__animated animate__flip screen__title recap-title">Round ${snap.roundNumber} Complete!</h1>
    <div class="recap-subtitle">${esc(snap.roundName)} scores</div>
    <div class="recap-table" role="list">
      ${ranked.map((p, i) => `
        <div class="recap-row${i === 0 && p.score === topScore && p.score > 0 ? ' leader' : ''}${p.id === session.selfId ? ' me' : ''}" role="listitem">
          <div class="recap-rank">${i + 1}</div>
          <div class="recap-name">${esc(p.name)}</div>
          <div class="recap-score">${p.score}</div>
        </div>`).join('')}
    </div>
    ${isHost
      ? `<button class="button coolBeans" data-action="next-round">${nextLabel}</button>`
      : `<p class="hint">Waiting for the host to start ${snap.nextIsFinal ? 'the Final Showdown' : 'the next round'}...</p>`}
  </div>`
}

function winnerHtml(snap, isHost) {
  const w = snap.winner || { name: '', score: 0 }
  const ranked = (snap.players || []).slice().sort((a, b) => b.score - a.score)
  return `<div class="App winner-screen">
    ${topbarHtml(snap.code, isHost)}
    <div class="winner__wrapper">
      <h1 class="animate__animated animate__flip winner__number">Congrats!</h1>
      <div class="winner__name">${esc(w.name)}</div>
      <div class="winner__score">${w.score}</div>
    </div>
    <div class="winner-scores">
      <h2 class="winner-scores__title">Final Scores</h2>
      <div class="recap-table" role="list">
        ${ranked.map((p, i) => `
          <div class="recap-row${w.id && p.id === w.id ? ' leader' : ''}${p.id === session.selfId ? ' me' : ''}" role="listitem">
            <div class="recap-rank">${i + 1}</div>
            <div class="recap-name">${esc(p.name)}${p.id === session.selfId ? ' <span class="you-tag">You</span>' : ''}</div>
            <div class="recap-score">${p.score}</div>
          </div>`).join('')}
      </div>
    </div>
    ${isHost
      ? '<button class="button coolBeans" data-action="new-game">Start a New Game</button>'
      : '<p class="hint">Waiting for the host to start a new game...</p>'}
  </div>`
}

function playerLobbyHtml(snap) {
  return `<div class="App player-lobby">
    ${topbarHtml(snap.code, false)}
    <div class="join__wrapper">
      <h1 class="animate__animated animate__rotateInDownLeft join__left">Who's playing?</h1>
      <div class="join__right">
        <h4 class="join__room-title">Room code:</h4>
        <div class="animate__animated animate__flash join__room">${esc(snap.code)}</div>
      </div>
    </div>
    ${playersHtml(snap.players)}
    <p class="hint">Waiting for the host to start...</p>
  </div>`
}

function connectingHtml() {
  return `<div class="App connect-screen">
    ${topbarHtml(session.code, false)}
    <div class="panel message-card">
      <div class="eyebrow">Joining room</div>
      <h1 class="screen__title">Joining room...</h1>
      <div class="lobby-code">${esc(session.code)}</div>
      <p class="hint">${session.joinSlow
        ? 'Still trying to reach the host. Make sure the host tab is open and the code is right.'
        : 'Looking for the host...'}</p>
      <button class="button coolBeans" data-action="leave">Cancel</button>
    </div>
  </div>`
}

function hostGoneHtml() {
  return `<div class="App connect-screen">
    <div class="panel message-card">
      <div class="eyebrow">Session ended</div>
      <h1 class="screen__title">Host left</h1>
      <p class="hint">This session has ended.</p>
      <button class="button coolBeans" data-action="leave">Back to Menu</button>
    </div>
  </div>`
}

function fullHtml() {
  return `<div class="App connect-screen">
    <div class="panel message-card">
      <div class="eyebrow">Room full</div>
      <h1 class="screen__title">This room is full</h1>
      <p class="hint">This room already has ${MAX_PLAYERS} players.</p>
      <button class="button coolBeans" data-action="leave">Back to Menu</button>
    </div>
  </div>`
}

/* ------------------------------------------------------------------ */
/* rendering                                                           */
/* ------------------------------------------------------------------ */

function stripTiming(obj) {
  if (!obj) return obj
  return {
    ...obj,
    remainingMs: 0,
    choiceRevealMs: 0,
    buzz: obj.buzz ? Object.keys(obj.buzz).sort() : null,
    reveal: obj.reveal ? { ...obj.reveal, remainingMs: 0 } : null
  }
}

function render() {
  let html = ''

  if (!session) {
    if (screen === 'title') html = titleHtml()
    else if (screen === 'menu') {
      if (menuMode === 'host') html = hostFormHtml()
      else if (menuMode === 'join') html = joinFormHtml()
      else html = menuHtml()
    } else html = splashHtml()
    app.innerHTML = html
    lastRenderKey = ''
    return
  }

  if (session.role === 'host') {
    const snap = snapshotFor()
    session.snap = snap
    if (suckerPickerOpen && !canUseSucker(snap)) suckerPickerOpen = false
    const key = JSON.stringify({
      snap: stripTiming(snap),
      connected: session.connected,
      broker: session.brokerIndex,
      picker: suckerPickerOpen
    })
    if (key === lastRenderKey) return
    lastRenderKey = key
    switch (snap.phase) {
      case 'instructions': html = instructionsHtml(snap, true); break
      case 'countdown': html = countdownHtml(snap, true); break
      case 'qIntro': html = qIntroHtml(snap, true); break
      case 'question':
      case 'reveal': html = gameScreenHtml(snap, true); break
      case 'recap': html = recapHtml(snap, true); break
      case 'winner': html = winnerHtml(snap, true); break
      default: html = hostLobbyHtml(snap)
    }
    app.innerHTML = html
    if (snap.phase === 'lobby') drawInlineQr()
    focusTypedInput()
    return
  }

  // player
  if (suckerPickerOpen && !canUseSucker(session.snap)) suckerPickerOpen = false
  const key = JSON.stringify({
    snap: stripTiming(session.snap),
    flags: [session.joined, session.hostGone, session.full, session.joinSlow, session.netConnected],
    picker: suckerPickerOpen
  })
  if (key === lastRenderKey) return
  lastRenderKey = key

  if (session.full) html = fullHtml()
  else if (session.hostGone) html = hostGoneHtml()
  else if (!session.snap) html = connectingHtml()
  else {
    const snap = session.snap
    switch (snap.phase) {
      case 'lobby': html = playerLobbyHtml(snap); break
      case 'instructions': html = instructionsHtml(snap, false); break
      case 'countdown': html = countdownHtml(snap, false); break
      case 'qIntro': html = qIntroHtml(snap, false); break
      case 'question':
      case 'reveal': html = gameScreenHtml(snap, false); break
      case 'recap': html = recapHtml(snap, false); break
      case 'winner': html = winnerHtml(snap, false); break
      default: html = connectingHtml()
    }
  }
  app.innerHTML = html
  focusTypedInput()
}

function focusTypedInput() {
  const el = document.getElementById('typed-answer-input')
  if (!el || el.disabled) return
  el.focus({ preventScroll: true })
}

/* ------------------------------------------------------------------ */
/* actions                                                             */
/* ------------------------------------------------------------------ */

function submitTypedAnswer() {
  if (!session) return
  const input = document.getElementById('typed-answer-input')
  const text = input ? input.value.trim() : ''
  if (!text) { toast('Type an answer first'); return }
  if (session.role === 'host') {
    if (session.state && session.state.phase === 'question') applyAnswer(session.selfId, null, text)
    return
  }
  const snap = session.snap
  if (!snap || snap.phase !== 'question' || snap.choicesOpen) return
  if ((snap.wrongPlayers || []).includes(session.selfId)) return
  session.net.sendIntent({
    type: 'answer',
    qIndex: snap.questionNumber - 1,
    text
  }, snap.hostId)
  if (input) input.disabled = true
}

function submitAnswer(choice) {
  if (!session) return
  if (session.role === 'host') {
    if (session.state && session.state.phase === 'question') applyAnswer(session.selfId, choice)
    return
  }
  const snap = session.snap
  if (!snap || snap.phase !== 'question') return
  if (snap.removed && snap.removed[choice]) return
  if ((snap.wrongPlayers || []).includes(session.selfId)) return
  if (snap.sucker && snap.sucker.targetId !== session.selfId) return
  session.net.sendIntent({
    type: 'answer',
    qIndex: snap.questionNumber - 1,
    choice
  }, snap.hostId)
}

function handleAction(action, el) {
  switch (action) {
    case 'start-splash':
      screen = 'title'; lastRenderKey = ''; render(); break
    case 'to-menu':
      screen = 'menu'; menuMode = null; lastRenderKey = ''; render(); break
    case 'menu-host':
      menuMode = 'host'; render(); break
    case 'menu-join':
      menuMode = 'join'; render(); break
    case 'back-menu':
      menuMode = null; pendingRoom = ''; lastRenderKey = ''; render(); break
    case 'create-room':
      createRoom(); break
    case 'join-room':
      joinRoomAsPlayer(); break
    case 'scan-qr':
      openScanner(); break
    case 'show-qr':
      showQrFull(); break
    case 'copy-link':
      copyLink(); break
    case 'toggle-sound':
      setMuted(!isMuted())
      lastRenderKey = ''
      render()
      break
    case 'everyone-here':
      hostEveryoneHere(); break
    case 'start-play':
      hostStartPlay(); break
    case 'new-game':
      hostNewGame(); break
    case 'next-round':
      hostStartNextRound(); break
    case 'sucker': {
      const snap = session && session.role === 'host' ? snapshotFor() : (session && session.snap)
      if (canUseSucker(snap)) {
        suckerPickerOpen = true
        lastRenderKey = ''
        render()
      }
      break
    }
    case 'sucker-cancel':
      suckerPickerOpen = false
      lastRenderKey = ''
      render()
      break
    case 'sucker-target': {
      if (!session || !el) break
      const targetId = el.dataset.target || ''
      suckerPickerOpen = false
      if (session.role === 'host') {
        hostUseSucker(session.selfId, targetId)
      } else if (session.snap) {
        session.net.sendIntent({
          type: 'sucker',
          qIndex: session.snap.questionNumber - 1,
          targetId
        }, session.snap.hostId)
        lastRenderKey = ''
        render()
      }
      break
    }
    case 'buzz': {
      if (!session) break
      if (session.role === 'host') {
        hostBuzz(session.selfId)
      } else if (session.snap && session.snap.phase === 'question') {
        session.net.sendIntent({
          type: 'buzz',
          qIndex: session.snap.questionNumber - 1
        }, session.snap.hostId)
      }
      break
    }
    case 'answer':
      if (el) submitAnswer(Number(el.dataset.choice)); break
    case 'submit-typed':
      submitTypedAnswer(); break
    case 'leave':
      leaveRoom(); break
  }
}

app.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]')
  if (!btn) return
  if (btn.disabled) return
  handleAction(btn.dataset.action, btn)
})

app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input')) return
  if (e.target.id === 'typed-answer-input') {
    e.preventDefault()
    submitTypedAnswer()
    return
  }
  const form = e.target.closest('.form-screen')
  if (!form) return
  e.preventDefault()
  if (form.classList.contains('join-form')) joinRoomAsPlayer()
  else if (form.classList.contains('host-screen')) createRoom()
})

/* ------------------------------------------------------------------ */
/* boot and listeners                                                  */
/* ------------------------------------------------------------------ */

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return
  if (session && session.role === 'player') resumePlayer()
  if (session && session.role === 'host' && !wakeLock) requestWakeLock()
})

window.addEventListener('focus', () => {
  if (session && session.role === 'player') resumePlayer()
})

function updateBuzzClocks() {
  const nodes = document.querySelectorAll('[data-buzz-deadline]')
  for (const el of nodes) {
    const deadline = Number(el.dataset.buzzDeadline) || 0
    const total = Number(el.dataset.buzzTotal) || BUZZ_MS
    const left = Math.max(0, deadline - Date.now())
    const secs = el.querySelector('.buzz-timer__secs')
    const fill = el.querySelector('.buzz-timer__fill')
    if (secs) secs.textContent = (left / 1000).toFixed(1) + 's'
    if (fill) fill.style.width = Math.min(100, (left / total) * 100) + '%'
    el.classList.toggle('is-low', left <= 2000)
  }
  const choiceNodes = document.querySelectorAll('[data-choice-deadline]')
  for (const el of choiceNodes) {
    const deadline = Number(el.dataset.choiceDeadline) || 0
    const left = Math.max(0, deadline - Date.now())
    const secs = el.querySelector('.choice-countdown__secs')
    if (secs) secs.textContent = (left / 1000).toFixed(1) + 's'
    el.classList.toggle('is-urgent', left <= 3000)
  }
}

setInterval(updateBuzzClocks, 80)

function boot() {
  const params = new URLSearchParams(location.search)
  const room = (params.get('room') || '').trim().toUpperCase()
  if (room && room.length >= 4) {
    pendingRoom = room
    const rec = loadPlayerRecord(room)
    if (rec && rec.id && rec.name) {
      joinRoomAsPlayer({
        code: room,
        name: rec.name,
        id: rec.id,
        broker: params.get('b'),
        fixedBroker: params.get('b') != null
      })
      return
    }
    screen = 'menu'
    menuMode = 'join'
  } else {
    screen = 'splash'
    menuMode = null
  }
  render()
}

boot()
