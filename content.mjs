// Everything the site says and shows, except the words of the Problem and
// Approach pages: those are in words/problem.md and words/approach.md.
// While `npm start` is running, saving a change here refreshes the page.

export const site = {
  name: "Aquira",
  email: "contact@aquiralab.com",
  // For search engines and link previews; not shown on the pages.
  description: "Aquira is working on finding hidden leaks in water networks from the surface.",
};

export const colors = {
  background: "#cbe0ea",
  ink: "#10293a",
};

export const home = {
  headline: "A world where leaks don't last.",
  line: "Aquira is working on finding hidden leaks in water networks from the surface.",
};

export const contact = {
  headline: "Talk to us.",
  line: "We are looking to talk with people who run, repair, survey or study water networks.",
};

// The running number on Problem.
export const count = {
  // Leaks worldwide, in cubic meters a year. The number runs on this alone:
  // 32 billion m³ a year is about 1,014,000 liters a second.
  // World Bank: https://blogs.worldbank.org/en/water/what-non-revenue-water-how-can-we-reduce-it-better-water-service
  cubicMetersPerYear: 32e9,

  // Shown instead of the running number to visitors who have asked their
  // device for reduced motion, or whose browser blocks scripts.
  still: "About a million liters every second",
  stillBeside: "of treated water, lost to leaking pipes worldwide",
};
