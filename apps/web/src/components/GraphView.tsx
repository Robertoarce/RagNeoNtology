import { useEffect, useMemo, useRef } from 'react';
import cytoscape, { type Core, type ElementDefinition, type LayoutOptions } from 'cytoscape';
import fcose from 'cytoscape-fcose';
import dagre from 'cytoscape-dagre';
import type { EdgeDTO, NodeDTO } from '../lib/api';
import { GROUP_COLORS } from '../lib/format';

let extensionsRegistered = false;
function ensureExtensions() {
  if (extensionsRegistered) return;
  cytoscape.use(fcose as unknown as cytoscape.Ext);
  cytoscape.use(dagre as unknown as cytoscape.Ext);
  extensionsRegistered = true;
}

export type LayoutName = 'fcose' | 'dagre' | 'concentric';

const SHAPES = new Set([
  'ellipse',
  'triangle',
  'rectangle',
  'round-rectangle',
  'cut-rectangle',
  'barrel',
  'rhomboid',
  'diamond',
  'pentagon',
  'hexagon',
  'round-hexagon',
  'octagon',
  'star',
  'tag',
  'vee',
]);

function toElements(nodes: NodeDTO[], edges: EdgeDTO[]): ElementDefinition[] {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const nodeElements = nodes.map((node) => {
    const color = GROUP_COLORS[node.group] ?? '#93a0b4';
    const degree = node.degree ?? 0;
    const size = Math.min(58, 20 + Math.sqrt(degree) * 7);
    return {
      data: {
        id: node.id,
        label: node.label.length > 30 ? `${node.label.slice(0, 29)}…` : node.label,
        fullLabel: node.label,
        group: node.group,
        color,
        shape: SHAPES.has(node.shape) ? node.shape : 'ellipse',
        size,
        degree,
        classLabel: node.classLabel,
      },
    } satisfies ElementDefinition;
  });

  const edgeElements = edges
    .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
    .map((edge) => ({
      data: {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        rel: edge.rel,
        weight: edge.weight ?? 0.5,
        derived: edge.derived ? 1 : 0,
      },
    })) satisfies ElementDefinition[];

  return [...nodeElements, ...edgeElements];
}

export interface GraphApi {
  fit: () => void;
  center: (id: string) => void;
  png: () => string;
}

export interface GraphViewProps {
  nodes: NodeDTO[];
  edges: EdgeDTO[];
  selectedId?: string | null;
  highlightIds?: string[];
  dimOthers?: boolean;
  layout?: LayoutName;
  showLabels?: boolean;
  onSelect?: (id: string | null) => void;
  className?: string;
  /** Increase for small previews. */
  compact?: boolean;
  fitPadding?: number;
  apiRef?: { current: GraphApi | null };
}

export function GraphView({
  nodes,
  edges,
  selectedId = null,
  highlightIds,
  dimOthers = false,
  layout = 'fcose',
  showLabels = true,
  onSelect,
  className = '',
  compact = false,
  fitPadding = 40,
  apiRef,
}: GraphViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  /** Set once the user pans or wheel-zooms; stops auto-fit from fighting them. */
  const userMovedRef = useRef(false);
  const fitPaddingRef = useRef(fitPadding);
  fitPaddingRef.current = fitPadding;

  const elements = useMemo(() => toElements(nodes, edges), [nodes, edges]);
  const highlightKey = highlightIds?.join(',') ?? '';

  // Create the instance once.
  useEffect(() => {
    ensureExtensions();
    if (!containerRef.current) return;
    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      wheelSensitivity: 0.18,
      minZoom: 0.15,
      maxZoom: 3,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            'background-opacity': 0.16,
            'border-width': 1.4,
            'border-color': 'data(color)',
            shape: 'data(shape)' as never,
            width: 'data(size)',
            height: 'data(size)',
            label: 'data(label)',
            'font-family': 'JetBrains Mono Variable, monospace',
            'font-size': compact ? 6 : 7.5,
            color: '#b8c0cc',
            'text-valign': 'bottom',
            'text-halign': 'center',
            'text-margin-y': 5,
            'text-outline-width': 2,
            'text-outline-color': '#080a0e',
            'text-outline-opacity': 1,
            'overlay-opacity': 0,
            'transition-property': 'background-opacity, border-width, border-color, opacity',
            'transition-duration': 160,
          },
        },
        {
          selector: 'node[degree >= 6]',
          style: { 'background-opacity': 0.24, 'border-width': 1.8 },
        },
        {
          selector: 'node.is-selected',
          style: {
            'background-opacity': 0.65,
            'border-width': 2.6,
            'border-color': '#d8ff3e',
            color: '#ffffff',
            'font-weight': 600,
            'z-index': 30,
          },
        },
        {
          selector: 'node.is-hover',
          style: { 'background-opacity': 0.4, 'border-width': 2.2, 'z-index': 20 },
        },
        {
          selector: 'node.is-dim',
          style: { opacity: 0.18 },
        },
        {
          selector: 'node.is-match',
          style: { 'border-width': 2.4, 'border-color': '#ffffff', 'background-opacity': 0.55, 'z-index': 25 },
        },
        {
          selector: 'edge',
          style: {
            width: 'mapData(weight, 0, 1, 0.5, 1.5)',
            'line-color': '#39414d',
            'target-arrow-color': '#39414d',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.6,
            'curve-style': 'bezier',
            'control-point-step-size': 26,
            opacity: 0.75,
            'overlay-opacity': 0,
            'transition-property': 'line-color, opacity, width',
            'transition-duration': 160,
          },
        },
        {
          selector: 'edge[derived = 1]',
          style: { 'line-style': 'dashed', 'line-dash-pattern': [4, 4], opacity: 0.5 },
        },
        {
          selector: 'edge.is-selected',
          style: { 'line-color': '#d8ff3e', 'target-arrow-color': '#d8ff3e', opacity: 1, width: 1.8 },
        },
        {
          selector: 'edge.is-dim',
          style: { opacity: 0.07 },
        },
        {
          selector: 'edge.is-path',
          style: { 'line-color': '#d8ff3e', 'target-arrow-color': '#d8ff3e', opacity: 1, width: 2.2 },
        },
        {
          selector: 'node.is-path',
          style: { 'border-width': 2.4, 'border-color': '#d8ff3e', 'background-opacity': 0.6 },
        },
        {
          selector: 'node.is-hidden-label',
          style: { label: '' },
        },
      ],
      layout: { name: 'preset' },
    });

    cy.on('tap', 'node', (event) => {
      onSelectRef.current?.(event.target.id() as string);
    });
    cy.on('tap', (event) => {
      if (event.target === cy) onSelectRef.current?.(null);
    });
    cy.on('mouseover', 'node', (event) => {
      event.target.addClass('is-hover');
      containerRef.current?.style.setProperty('cursor', 'pointer');
    });
    cy.on('mouseout', 'node', (event) => {
      event.target.removeClass('is-hover');
      containerRef.current?.style.setProperty('cursor', 'grab');
    });
    cy.on('mouseover', 'edge', (event) => {
      event.target.animate({ style: { opacity: 1, width: 2 } }, { duration: 120 });
    });
    cy.on('mouseout', 'edge', (event) => {
      event.target.animate({ style: { opacity: 0.75 } }, { duration: 120 });
    });

    cyRef.current = cy;

    if (apiRef) {
      apiRef.current = {
        fit: () => cy.fit(undefined, 40),
        center: (id: string) => {
          const node = cy.getElementById(id);
          if (node.length) cy.animate({ center: { eles: node }, zoom: 1.4 }, { duration: 320 });
        },
        png: () => cy.png({ full: true, scale: 2, bg: '#080a0e' }),
      };
    }

    const observer = new ResizeObserver(() => {
      if (!containerRef.current) return;
      if (containerRef.current.clientWidth < 40 || containerRef.current.clientHeight < 40) return;
      cy.resize();
      // Until the user takes control, keep the view fitted to the panel. This is
      // what fixes the "tiny cluster in the corner" first-paint case, where the
      // panel had no measurable box when the layout first ran.
      if (!userMovedRef.current) cy.fit(undefined, fitPaddingRef.current);
    });
    observer.observe(containerRef.current);

    const markMoved = () => {
      userMovedRef.current = true;
    };
    containerRef.current.addEventListener('wheel', markMoved, { passive: true });
    containerRef.current.addEventListener('mousedown', markMoved);

    return () => {
      observer.disconnect();
      cy.destroy();
      cyRef.current = null;
    };
  }, [compact]);

  // Replace elements and lay out. Deferred by a frame so Cytoscape measures the
  // real container box (the panel is sized by flexbox), then refitted once the
  // layout settles.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().remove();
    cy.add(elements);
    userMovedRef.current = false;
    if (!elements.length) return;

    const options: LayoutOptions =
      layout === 'dagre'
        ? ({
            name: 'dagre',
            rankDir: 'LR',
            nodeSep: 46,
            rankSep: 90,
            edgeSep: 12,
            animate: true,
            animationDuration: 420,
            fit: true,
            padding: fitPadding,
          } as LayoutOptions)
        : layout === 'concentric'
          ? ({
              name: 'concentric',
              concentric: (node: cytoscape.NodeSingular) => node.degree(),
              levelWidth: () => 3,
              minNodeSpacing: 22,
              animate: true,
              animationDuration: 420,
              fit: true,
              padding: fitPadding,
            } as unknown as LayoutOptions)
          : ({
              name: 'fcose',
              quality: 'proof',
              animate: false,
              randomize: true,
              fit: true,
              padding: fitPadding,
              nodeSeparation: 110,
              idealEdgeLength: 140,
              nodeRepulsion: 18000,
              gravity: 0.1,
              numIter: 3000,
              packComponents: true,
            } as unknown as LayoutOptions);

    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
      cy.resize();
      const instance = cy.layout(options);
      instance.one('layoutstop', () => {
        if (!cancelled) cy.fit(undefined, fitPadding);
      });
      instance.run();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [elements, layout, fitPadding, compact]);

  // Labels toggle.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().toggleClass('is-hidden-label', !showLabels);
  }, [showLabels, elements]);

  // Selection + highlight.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass('is-selected is-dim is-match is-path');
      if (selectedId) {
        const node = cy.getElementById(selectedId);
        if (node.length) node.addClass('is-selected');
        node.connectedEdges().addClass('is-selected');
      }
      if (highlightKey) {
        const ids = highlightKey.split(',');
        for (const id of ids) {
          const node = cy.getElementById(id);
          if (node.length) node.addClass('is-match');
        }
      }
      if (dimOthers) {
        const keep = new Set<string>([...(highlightKey ? highlightKey.split(',') : []), selectedId ?? '']);
        cy.nodes().forEach((node) => {
          if (!keep.has(node.id())) node.addClass('is-dim');
        });
        cy.edges().forEach((edge) => {
          if (!keep.has(edge.source().id()) && !keep.has(edge.target().id())) edge.addClass('is-dim');
        });
      }
    });
  }, [selectedId, highlightKey, dimOthers, elements]);

  return <div ref={containerRef} className={`h-full w-full ${className}`} />;
}

/** Imperative helpers exposed through a ref-like object for toolbars. */
export function graphControls(container: HTMLDivElement | null) {
  return {
    fit: () => container?.dispatchEvent(new CustomEvent('graph:fit')),
  };
}
