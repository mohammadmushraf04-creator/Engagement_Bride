// Background music: "Kun Faya Kun" (A.R. Rahman, Javed Ali, Mohit Chauhan, from the film Rockstar), streamed from the
// official T-Series upload through YouTube's player, which is kept out of sight. The gold music button plays and pauses it.
// The family chose this song (20 Dec 2026). It loops the stretch from start to end, in seconds; move these to play
// another part of the song.
export const SONG = { id: 'T94PHkuydcw', start: 128, end: 188 };

const $ = (s) => document.querySelector(s);
let player = null, wanted = false, paused = false;

function loadApi() {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(true);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(true); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  }).then((ok) => ok && new Promise((resolve) => {
    player = new window.YT.Player('yt-player', {
      host: 'https://www.youtube-nocookie.com',
      width: 200, height: 200, videoId: SONG.id,
      playerVars: { start: SONG.start, end: SONG.end, playsinline: 1, rel: 0, fs: 0, controls: 0, disablekb: 1, iv_load_policy: 3 },
      events: { onReady: () => resolve(true), onStateChange, onError: () => resolve(false) },
    });
  }));
}

function onStateChange(e) {
  const S = window.YT.PlayerState;
  // the muted warm-up play has started: it has done its job, so stop it here (or just turn the sound on if the
  // guest has tapped meanwhile) and keep it out of the music button's state
  if (warm === 'warming' && e.data === S.PLAYING) { finishWarm(); if (!wanted) return; }
  if (warm === 'warming' && !wanted) return;
  if (e.data === S.ENDED) { player.seekTo(SONG.start, true); player.playVideo(); return; }
  const playing = e.data === S.PLAYING || e.data === S.BUFFERING;
  const m = $('#music');
  m.setAttribute('aria-pressed', String(playing));
  m.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
}

// Start loading YouTube early so the song is ready by the time the drapes are opened.
export function initMusic() {
  $('#music').addEventListener('click', () => {
    if (player?.getPlayerState?.() === window.YT?.PlayerState.PLAYING) { wanted = false; paused = true; player.pauseVideo(); }
    else playMusic();
  });
  loadApi().then((ok) => {
    if (!ok) { $('#song').remove(); $('#music').remove(); return; }
    if (wanted) player.playVideo();
    else prebuffer();
  });
}

// Starting YouTube is the heavy part: it fetches the stream and spins up the video and audio decoders, and on a phone
// that work landed in the same moment as the curtain rising, so the opening stuttered. Do it ahead of time instead:
// play the song muted for a moment while the guest is still at the curtain, then pause it at the start of the loop.
// The tap then only has to resume a player that is already buffered. Browsers allow muted play without a tap.
let warm = 'no'; // 'no' | 'warming' | 'done'
function prebuffer() {
  if (warm !== 'no' || wanted) return;
  warm = 'warming';
  try { player.mute(); player.seekTo(SONG.start, true); player.playVideo(); } catch { warm = 'done'; return; }
  // if the browser refuses even muted play, give up quietly after a few seconds and leave the sound on
  setTimeout(() => { if (warm === 'warming') finishWarm(); }, 6000);
}
function finishWarm() {
  warm = 'done';
  try {
    if (!wanted) { player.pauseVideo(); player.seekTo(SONG.start, true); }
    player.unMute();
  } catch { /* the player is gone */ }
}

// Call from a tap or click: browsers only start sound after a user gesture. If one still refuses (iPhones often do
// for YouTube), the music button stays unpressed and the guest can tap it.
export function playMusic() {
  if (!$('#song')) return;
  wanted = true;
  paused = false;
  $('#music').hidden = false;
  if (warm === 'warming') { warm = 'done'; try { player.unMute(); } catch { /* not ready */ } }
  else player?.unMute?.();
  player?.playVideo?.();
}

// Show the music button without starting anything, e.g. after a deep link that skipped the drapes.
export function offerMusic() {
  if ($('#song')) $('#music').hidden = false;
}

// True once the guest has paused the music themselves; other sounds stay quiet too while it is paused.
export const musicPaused = () => paused;
