window.annotator.present.onOutline(({ square, color, thickness }) => {
  document.body.classList.toggle('square', square);
  document.body.style.setProperty('--color', color);
  document.body.style.setProperty('--thickness', `${thickness}px`);
});
