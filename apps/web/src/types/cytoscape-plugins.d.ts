/**
 * The layout extensions ship as plain UMD modules without bundled types.
 * They are only registered with Cytoscape (cytoscape.use), never called
 * directly, so a permissive declaration is accurate here.
 */
declare module 'cytoscape-fcose' {
  const extension: unknown;
  export default extension;
}

declare module 'cytoscape-dagre' {
  const extension: unknown;
  export default extension;
}
