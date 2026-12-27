import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { MapNode } from "../../data/graph";

export type PartData = Pick<MapNode, "name" | "kind" | "state">;
export type PartFlowNode = Node<PartData, "part">;

/** One part as the map draws it: its name, its kind, and its health as a colour and in words. */
export function PartNode({ data }: NodeProps<PartFlowNode>) {
  return (
    <div className="map-node" data-state={data.state}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <span className="map-node-name">{data.name}</span>
      <span className="map-node-meta">
        {data.kind} · <span className="health">{data.state}</span>
      </span>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}
