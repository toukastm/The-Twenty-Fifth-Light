/* Mutable state that more than one module writes. ES module bindings are read-only for importers, so the handful of
   values that several systems change (started, nearT, guide, toastT…) live on this one object, set up by their owner. */
export const live = {};
