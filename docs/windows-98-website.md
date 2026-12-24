# How to make a Windows 98 style website

There are two ways. Copy a finished desktop and put your own words in, which takes a few minutes, or build the look yourself from the measurements below. This page has both, for a personal website or a portfolio.

## The short way: copy this desktop

You need a GitHub account and nothing on your computer.

1. On [AnthoNIX98](https://github.com/rockaneroll/AnthoNIX98), press **Use this template**, then **Create a new repository**. Make it public: a free account can publish only a public one.
2. Open `site.config.ts` in your copy and press the pencil. Change `name`, `title` and `description`, and write `about`, `links` and the facts of the assistant about yourself. Commit it.
3. Open **Settings → Pages** and choose **GitHub Actions** as the source.
4. Open **Actions → pages** and press **Run workflow**.

A few minutes later your desktop is at `https://<you>.github.io/<repository>/`. What else you can change is in [settings.md](settings.md), a window of your own in [windows.md](windows.md), and your own songs in [music.md](music.md). An AI agent can do all of it: open your copy in one and say "make this desktop mine".

## The long way: build the look yourself

Five things make a page look like 1998. None of them needs a library.

### 1. Every edge is four lines

A raised button or window has a light line on its top and left and a dark one on its bottom and right, two pixels deep. Windows had [a name for each](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getsyscolor): highlight, light, shadow and dark shadow. In CSS they are four shadows inside the box, so they take no room in the layout:

```css
.raised {
  background: #c0c0c0;
  box-shadow:
    inset -1px -1px #000000,
    inset 1px 1px #ffffff,
    inset -2px -2px #808080,
    inset 2px 2px #dfdfdf;
}

.sunken {
  background: #ffffff;
  box-shadow:
    inset -1px -1px #ffffff,
    inset 1px 1px #808080,
    inset -2px -2px #dfdfdf,
    inset 2px 2px #000000;
}
```

A button is `.raised`, and while it is pressed its lines are turned round. A text field is `.sunken`. There are no rounded corners and no soft shadows anywhere.

### 2. Few colours, and flat

| Part             | Colour                                  |
| ---------------- | --------------------------------------- |
| Desktop          | `#008080`                               |
| Windows, buttons | `#c0c0c0`                               |
| Active title bar | `#000080` on the left to a lighter blue |
| Idle title bar   | `#808080`                               |
| Selected text    | `#ffffff` on `#000080`                  |

This desktop uses `#d4d0c8` for its windows, a warmer grey. All of its colours are in [`tokens.css`](../src/styles/tokens.css).

### 3. Small letters, and pixels that stay square

Text is about 11 to 13 pixels, in Tahoma with Geneva or Verdana behind it. Give a phone 16 pixels, or it zooms in when somebody types.

Draw icons on a grid of 16 by 16 and show them at two or three times that. For a picture, `image-rendering: pixelated` keeps the edges hard. Here each icon is 16 lines of letters that become an SVG, as in [`pixel.ts`](../src/icons/pixel.ts), so there is no picture to load.

### 4. Windows that move

One listener for the mouse, a pen and a finger is enough, because pointer events cover all three:

```js
bar.addEventListener('pointerdown', (down) => {
  if (down.target.closest('button')) return;
  bar.setPointerCapture(down.pointerId);
  const { offsetLeft, offsetTop } = frame;
  const move = (now) => {
    frame.style.left = `${offsetLeft + now.clientX - down.clientX}px`;
    frame.style.top = `${Math.max(0, offsetTop + now.clientY - down.clientY)}px`;
  };
  bar.addEventListener('pointermove', move);
  bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), {
    once: true,
  });
});
```

The frame is `position: absolute`, and the bar needs `touch-action: none`, or the phone scrolls instead. Keep the title bar inside the screen, so that no window gets lost, and put the window that was pressed last on top.

### 5. The things that are easy to forget

- **The keyboard.** Use real buttons and links. Then Tab, Enter and a screen reader work without more code.
- **A phone.** A title bar of 22 pixels is too low for a finger; make it 44 or more there.
- **Less motion and high contrast.** Respect `prefers-reduced-motion`. In `forced-colors` the four lines are gone, so give buttons a border there.
- **Readers without scripts.** A desktop built by a script is an empty page to many programs that read the web for an AI. In [a count by Vercel](https://vercel.com/blog/the-rise-of-the-ai-crawler) from December 2024, the ones of OpenAI, Anthropic, Meta and Perplexity ran no JavaScript, while those of Google and Apple did. Put your name, what you do and your links in the HTML itself. This desktop does it for you, from `site.config.ts`.

## What to leave out

The look is free to use, but the files of Windows are not yours to publish: its icons, wallpapers, sounds and games belong to Microsoft or to others. Draw your own, or take ones with a licence that allows it. Nothing in this repository was copied from Windows, and [`assets.json`](../assets.json) says where each picture and song came from.

## Other places to start

- [98.css](https://github.com/jdan/98.css) is a style sheet under the MIT licence that gives plain HTML this look. It ships no JavaScript: take it when you want the buttons and windows on a page of your own, and not a desktop.
- [98](https://github.com/1j01/98) recreates the whole system with many of its programs. Its README says that it is not yet licensed, so look, but ask before you copy.
- [WIN98-template](https://github.com/pollygon-dev/WIN98-template) is a desktop in one HTML, one CSS and one JavaScript file, under the Unlicense.

Windows is a trademark of Microsoft. This project is not affiliated with it.
