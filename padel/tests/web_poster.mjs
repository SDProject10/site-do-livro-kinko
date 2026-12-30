// Concept pictures for the game page, taken from the browser version. MORE=./web_poster.mjs node tests/web_play.mjs desktop
export default async ({ p }) => {
  const hide = await p.addStyleTag({ content: '#hud,#menu,#keys,#ask,.hud,.pads{visibility:hidden!important}' });
  await p.setViewportSize({ width: 1920, height: 1080 });
  for (const [v, name] of [['arena', 'thumbnail-1'], ['sunset', 'thumbnail-2'], ['rooftop', 'thumbnail-3']]) {
    await p.evaluate(async v => { const { go, renderer, game } = padel; game.blind = false; go('play'); document.querySelector(`[data-act=venue][data-v=${v}]`).click(); go('home'); await new Promise(r => setTimeout(r, 2600)); }, v);
    await p.screenshot({ path: `docs/pictures/${name}.png` });
  }
  await p.setViewportSize({ width: 1024, height: 1024 });
  await p.evaluate(async () => { padel.go('racket'); await new Promise(r => setTimeout(r, 1200)); });
  await p.screenshot({ path: 'docs/pictures/icon.png' });
};
