// Full-screen video scenes. Any of Skip, Esc, Enter or Space ends one; so does a video that can't play.
export function play(name, caption) {
  return new Promise(done => {
    const box = document.createElement('div'), video = document.createElement('video');
    box.id = 'cutscene';
    video.src = `assets/video/${name}.mp4`;
    video.muted = video.playsInline = video.autoplay = true; // the game's own music and roars play over it
    const words = document.createElement('p'), skip = document.createElement('button');
    words.textContent = caption;
    skip.textContent = 'Skip';
    box.append(video, words, skip);
    document.body.append(box);
    let over = false, stalled = setTimeout(() => end(), 8000);
    const keys = e => {
      e.stopPropagation(); // the game hears nothing while the scene runs
      if (e.type === 'keydown' && ['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); end(); }
    };
    function end() {
      if (over) return;
      over = true;
      clearTimeout(stalled);
      removeEventListener('keydown', keys, true);
      video.pause();
      box.classList.add('gone');
      setTimeout(() => box.remove(), 500);
      done();
    }
    addEventListener('keydown', keys, true);
    skip.onclick = end;
    video.onended = video.onerror = end;
    video.onplaying = () => { clearTimeout(stalled); stalled = setTimeout(end, 9000); };
    video.play().catch(() => {});
  });
}
