/* Late-bound services.
   Modules are evaluated strictly in the order listed in src/main.js. A module may import anything that was evaluated
   before it. When a function has to reach something defined later (the wand asking the story who is on stage, say) it goes
   through `late`, which that later module fills in with provide(). Nothing here may be read while modules are loading. */
export const late = {};

export function provide(members) {
  Object.defineProperties(late, Object.getOwnPropertyDescriptors(members));
}
