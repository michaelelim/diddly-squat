// Host-only audio playback for the Diddly Squat EDM pack and announcer voices.
// Music, sound effects and voices are never triggered on player phones.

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
  'sfx-tick': 'audio/sfx-tick.mp3',
  'voice-welcome': 'audio/voice-welcome.mp3',
  'voice-round-1': 'audio/voice-round-1.mp3',
  'voice-round-2': 'audio/voice-round-2.mp3',
  'voice-final-round': 'audio/voice-final-round.mp3',
  'voice-recap': 'audio/voice-recap.mp3',
  'voice-winner': 'audio/voice-winner.mp3'
}

const MUSIC_VOLUME = 0.55
const MUSIC_DUCK_VOLUME = 0.22
const SFX_VOLUME = 0.8
const VOICE_VOLUME = 1
const MUTE_KEY = 'diddly-muted'

const musicEls = {}
const sfxEls = {}
const voiceEls = {}
let currentMusicId = null
let activeVoice = null
let duckedMusic = null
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

function getVoice(id) {
  if (!voiceEls[id]) {
    const el = new Audio(FILES[id])
    el.loop = false
    el.preload = 'auto'
    el.volume = VOICE_VOLUME
    voiceEls[id] = el
  }
  return voiceEls[id]
}

function start(el) {
  try {
    const p = el.play()
    if (p && p.catch) p.catch(() => {})
  } catch (e) {}
}

function restoreMusicVolume() {
  if (duckedMusic) {
    try { duckedMusic.volume = MUSIC_VOLUME } catch (e) {}
    duckedMusic = null
  }
}

function stopVoice() {
  if (activeVoice) {
    try {
      activeVoice.pause()
      activeVoice.currentTime = 0
    } catch (e) {}
    activeVoice = null
  }
  restoreMusicVolume()
}

export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  Object.keys(FILES).forEach(id => {
    if (id.startsWith('music-')) getMusic(id)
    else if (id.startsWith('voice-')) getVoice(id)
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
    Object.values(sfxEls).forEach(el => { try { el.pause(); el.currentTime = 0 } catch (e) {} })
    stopVoice()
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
    el.volume = activeVoice && currentMusicId === id && duckedMusic === el ? MUSIC_DUCK_VOLUME : MUSIC_VOLUME
    start(el)
  }
}

export function stopMusic() {
  currentMusicId = null
  stopVoice()
  Object.values(musicEls).forEach(el => {
    try { el.pause(); el.volume = MUSIC_VOLUME } catch (e) {}
  })
}

export function playSfx(id, volumeScale = 1) {
  if (!FILES[id] || muted) return
  const el = getSfx(id)
  el.volume = Math.max(0, Math.min(1, SFX_VOLUME * volumeScale))
  try { el.currentTime = 0 } catch (e) {}
  start(el)
}

export function playVoice(id) {
  if (!FILES[id] || muted) return
  stopVoice()
  const el = getVoice(id)
  activeVoice = el
  try { el.currentTime = 0 } catch (e) {}
  if (currentMusicId) {
    const music = musicEls[currentMusicId]
    if (music) {
      duckedMusic = music
      try { music.volume = MUSIC_DUCK_VOLUME } catch (e) {}
    }
  }
  const done = () => {
    if (activeVoice === el) {
      activeVoice = null
      restoreMusicVolume()
    }
  }
  el.onended = done
  el.onerror = done
  start(el)
}
