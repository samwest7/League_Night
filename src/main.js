// League Night entry: the rules engine lives in src/engine (no DOM), the screens in src/ui.
import './ui/report.js'; // first: hears errors from the very first line
import './ui/app.js';

// the page starts as html.boot (only the dark backdrop shows); drop it once the first screen is drawn
requestAnimationFrame(() => document.documentElement.classList.remove('boot'));
