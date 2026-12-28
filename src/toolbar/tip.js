const api = window.annotator;
const tip = document.getElementById('tip');
const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

api.tip.onShow(({ label, keys }) => {
  tip.replaceChildren(make('span', '', label), ...keys.map((combo) => {
    const el = make('span', 'keys');
    el.append(...combo.map((k) => make('kbd', '', k)));
    return el;
  }));
  const { width, height } = tip.getBoundingClientRect();
  api.tip.size(width, height);
});
