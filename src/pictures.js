// What each picture does with the pointer: on every page the water brightens
// near it, and the block on Home turns a little. See scene.js for the options.
(function () {
  "use strict";
  // Positions are fractions of the picture, from its top left corner.
  var PICTURES = {
    home: {
      view: "home", size: [3072, 1728], parallax: 0.011, glow: [0.24, 0.7, 0.66],
      lens: { radius: 0.3, soft: 0.8 }, rest: [0.72, 0.76],
      // On touch screens the light travels along the main and back.
      drift: [[0.52, 0.86], [0.62, 0.81], [0.72, 0.76], [0.84, 0.69], [0.96, 0.63], [0.84, 0.69], [0.72, 0.76], [0.62, 0.81]],
    },
    street: { view: "problem", size: [4744, 848], glow: [0.24, 0.7, 0.66], lens: { radius: 0.75, soft: 0.9 }, rest: [0.811, 0.83] },
    map: { view: "approach", size: [2016, 1309], glow: [0.1, 0.75, 0.8], lens: { radius: 0.42, soft: 0.9 }, rest: [0.6, 0.49] },
    table: { view: "contact", size: [1805, 1480], glow: [0.1, 0.5, 0.55], lens: { radius: 0.4, soft: 0.9 }, rest: [0.5, 0.55] },
  };
  var narrow = window.matchMedia("(max-width: 760px)");

  // A picture is set up when its page is first opened. On a narrow screen all
  // but Home stay plain pictures: there is no pointer there.
  function open() {
    for (var name in PICTURES) {
      var o = PICTURES[name];
      if (o.view !== document.documentElement.dataset.view || o.made || (narrow.matches && name !== "home")) continue;
      var box = document.querySelector('[data-scene="' + name + '"]');
      var small = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) < 1500;
      o.base = small ? box.dataset.baseSmall : box.dataset.base;
      o.aux = small ? box.dataset.auxSmall : box.dataset.aux;
      o.made = true;
      window.aquiraScene(box, o);
    }
  }
  document.addEventListener("aquira:view", open);
  narrow.addEventListener("change", open);
  open();
})();
