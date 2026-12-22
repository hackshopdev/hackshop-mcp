const board = ["board", "controller"];
const speaker = ["speaker"];

/**
 * The parts the voice assistant viewer shows at steps 2 to 10, in the order of the guide's steps.
 * Steps 3 to 5 use the loose board, before the case is built. Step 1 and the overview show everything.
 */
export const voiceParts = {
  2: ["plinth"],
  3: board,
  4: board,
  5: board,
  6: speaker,
  7: [...speaker, "spacers"],
  8: [...speaker, "spacers", ...board],
  9: [...speaker, "spacers", ...board, "screws"],
  10: [...speaker, "spacers", ...board, "screws", "plinth"],
};
