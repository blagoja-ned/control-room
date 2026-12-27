import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { MapNode } from "../../data/graph";
import { STATE_LABELS } from "../../data/words";

export type PartData = Pick<MapNode, "name" | "state">;
export type PartFlowNode = Node<PartData, "part">;

/** One part as the map draws it: a ring in its health's colour, its name, and its health in words. */
export function PartNode({ data }: NodeProps<PartFlowNode>) {
  return (
    <div className="map-node" data-state={data.state}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <span className="map-node-ring" aria-hidden="true" />
      <span className="map-node-text">
        <span className="map-node-name">{data.name}</span>
        <span className="map-node-meta">
          <span className="health">{STATE_LABELS[data.state]}</span>
        </span>
      </span>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}
