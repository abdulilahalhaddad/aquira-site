// The four pictures, one to a page. They are cut out, so the page's background
// shows around them. Files: assets/pictures/, made by tools/make-pictures.py.
//
// Each is an ordinary <img>. Where the browser can, scene.js draws the same
// picture on the <canvas> over it, so that it can answer the pointer.

function picture({ name, size, widths, sizes, alt, phone = "" }) {
  const [big, small] = widths;
  const file = (n, w) => `assets/pictures/${n}-${w}.webp`;
  return `<div class="scene ${name}" data-scene="${name}"
      data-base="${file(name, big)}" data-base-small="${file(name, small)}"
      data-aux="${file(name + "-aux", big)}" data-aux-small="${file(name + "-aux", small)}">
      <picture>${phone}<img src="${file(name, big)}" srcset="${file(name, small)} ${small}w, ${file(name, big)} ${big}w" sizes="${sizes}" width="${size[0]}" height="${size[1]}" decoding="async"
        alt="${alt}"></picture>
      <canvas aria-hidden="true"></canvas>
    </div>`;
}

export const block = picture({
  name: "home", size: [3072, 1728], widths: [3072, 1536], sizes: "(orientation: portrait) 170vw, 90vw",
  alt: "A block of city lifted out of the ground and drawn as a cutaway model. A bus drives along the main road at its front edge, a side street runs back between apartment buildings with roof gardens, and people sit outside a cafe. In the soil directly under the road runs one straight water main, with a patch of damp ground around a joint. A thin pipe leads from the main into the cellar of the corner building.",
});

export const street = picture({
  name: "street", size: [4744, 848], widths: [4096, 2048], sizes: "100vw",
  // Narrow screens get a shorter, taller piece of street.
  phone: `<source media="(max-width: 760px)" srcset="assets/pictures/street-phone-900.webp 900w, assets/pictures/street-phone-1536.webp 1536w" sizes="100vw" width="1536" height="999">`,
  alt: "A long, ordinary street seen from the side, with the ground beneath it cut away and a water main running its whole length. At one end a worker bends over a metal rod, listening to the road. The damp ground around the leaking joint is far away, near the other end, and nobody there has noticed.",
});

export const map = picture({
  name: "map", size: [2016, 1309], widths: [1980, 990], sizes: "(max-width: 760px) 100vw, 56vw",
  alt: "An unfolded paper map of a town, with small buildings and trees standing up out of it and thin blue water mains running along its streets. One large red pin stands in one street, on the main, where the paper is damp.",
});

export const table = picture({
  name: "table", size: [1805, 1480], widths: [1760, 880], sizes: "(max-width: 760px) 90vw, 50vw",
  alt: "Four people who look after water networks talking around a table outdoors: a repair worker, an engineer pointing at a map, an older operator with a coffee, a researcher taking notes. One chair is empty.",
});
