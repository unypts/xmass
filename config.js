/* PERSONALISE THE GIFT HERE. Nothing else needs to change. */
window.CONFIG = {
  recipient: 'My love',                 // e.g. 'Anna'
  from: 'Peto',                         // e.g. 'Davit' (leave '' to omit)
  message: 'Thank you for this year arevs, du im kyanqi kavaguynn es. Merry Christmas.',
  coupon: { title: 'Qez lagauyny pupss', offer: 'I love you beyb smsm', valid: 'I wanna spend the rest of my live w u' },
  audio: {                          // replace these files with your own recordings (see README)
    fragments: Array.from({ length: 14 }, (_, i) => `audio/fragment-${String(i + 1).padStart(2, '0')}.mp3`),
    song: 'audio/complete-song.mp3'
  }
};
