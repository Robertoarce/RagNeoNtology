import { CLASS_BY_ID } from '@supplygraph/ontology';
import type { GraphEdge, GraphNode } from '@supplygraph/ontology';
import { classToLabel, relToType } from '../graph/ids.js';
import type { EdgeDTO, NodeDTO } from './types.js';

export function toNodeDTO(node: GraphNode, degree?: number): NodeDTO {
  const cls = CLASS_BY_ID.get(node.type);
  const dto: NodeDTO = {
    id: node.id,
    type: node.type,
    classLabel: cls?.label ?? classToLabel(node.type),
    group: cls?.group ?? 'knowledge',
    shape: cls?.shape ?? 'ellipse',
    label: node.label,
    props: node.props,
  };
  if (node.description) dto.description = node.description;
  if (typeof degree === 'number') dto.degree = degree;
  return dto;
}

export function toEdgeDTO(edge: GraphEdge, label?: string, weight?: number): EdgeDTO {
  const type = relToType(edge.rel);
  const dto: EdgeDTO = {
    id: `${edge.from}|${edge.rel}|${edge.to}`,
    source: edge.from,
    target: edge.to,
    rel: edge.rel,
    type,
    label: label ?? edge.rel.split(':').pop() ?? edge.rel,
  };
  if (edge.props?.depth !== undefined) dto.derived = true;
  if (edge.props) dto.props = edge.props;
  if (typeof weight === 'number') dto.weight = weight;
  return dto;
}
