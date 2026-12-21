// Host-only audio playback for the Diddly Squat EDM pack.
// Music and sound effects are never triggered on player phones.

const FILES = {
  'music-lobby': 'audio/music-lobby.mp3',
  'music-main': 'audio/music-main.mp3',
  'music-final': 'audio/music-final.mp3',
  'sfx-start-riser': 'audio/sfx-start-riser.mp3',
  'sfx-correct': 'audio/sfx-correct.mp3',
  'sfx-wrong': 'audio/sfx-wrong.mp3',
  'sfx-eliminated': 'audio/sfx-eliminated.mp3',
  'sfx-round-advance': 'audio/sfx-round-advance.mp3',
  'sfx-final-start': 'audio/sfx-final-start.mp3',
  'sfx-winner': 'audio/sfx-winner.mp3',
  'sfx-tick': 'audio/sfx-tick.mp3'
}

const MUSIC_VOLUME = 0.55
const SFX_VOLUME = 0.8
const MUTE_KEY = 'diddly-muted'

const musicEls = {}
const sfxEls = {}
let currentMusicId = null
let unlocked = false
let muted = loadMuted()

function loadMuted() {
  try { return localStorage.getItem(MUTE_KEY) === '1' } catch (e) { return false }
}

function saveMuted() {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0') } catch (e) {}
}

function getMusic(id) {
  if (!musicEls[id]) {
    const el = new Audio(FILES[id])
    el.loop = true
    el.preload = 'auto'
    el.volume = MUSIC_VOLUME
    musicEls[id] = el
  }
  return musicEls[id]
}

function getSfx(id) {
  if (!sfxEls[id]) {
    const el = new Audio(FILES[id])
    el.loop = false
    el.preload = 'auto'
    el.volume = SFX_VOLUME
    sfxEls[id] = el
  }
  return sfxEls[id]
}

function start(el) {
  try {
    const p = el.play()
    if (p && p.catch) p.catch(() => {})
  } catch (e) {}
}

export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  Object.keys(FILES).forEach(id => {
    if (id.startsWith('music-')) getMusic(id)
    else getSfx(id)
  })
}

export function isMuted() {
  return muted
}

export function setMuted(value) {
  muted = !!value
  saveMuted()
  if (muted) {
    Object.values(musicEls).forEach(el => { try { el.pause() } catch (e) {} })
  } else if (currentMusicId) {
    start(getMusic(currentMusicId))
  }
}

export function playMusic(id) {
  if (!FILES[id]) return
  const prev = currentMusicId
  currentMusicId = id
  Object.keys(musicEls).forEach(key => {
    if (key !== id) {
      const el = musicEls[key]
      try { el.pause(); el.currentTime = 0 } catch (e) {}
    }
  })
  if (muted) return
  const el = getMusic(id)
  if (el.paused) {
    if (prev !== id) { try { el.currentTime = 0 } catch (e) {} }
    start(el)
  }
}

export function stopMusic() {
  currentMusicId = null
  Object.values(musicEls).forEach(el => { try { el.pause() } catch (e) {} })
}

export function playSfx(id) {
  if (!FILES[id] || muted) return
  const el = getSfx(id)
  try { el.currentTime = 0 } catch (e) {}
  start(el)
}
