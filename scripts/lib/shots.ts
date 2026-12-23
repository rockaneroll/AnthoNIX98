interface Known {
  readonly id: string;
}

/**
 * The windows a copy added, and the file for the picture of each. The start of its name keeps it apart from the
 * other pictures, whatever a window is called.
 */
export const ownShots = (windows: readonly Known[], builtIn: readonly Known[]) =>
  windows
    .filter(({ id }) => !builtIn.some((known) => known.id === id))
    .map(({ id }) => ({ id, file: `window-${id}` }));
