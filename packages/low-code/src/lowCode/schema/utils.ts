import { useSchemaStore } from '.';

export function findParent(nodeId: string) {
  const node = useSchemaStore.getState().plainSchema[nodeId];
  return node?.parent;
}

export const getChildren = (nodeId: string) => {
  const node = useSchemaStore.getState().plainSchema[nodeId];
  return node?.children || [];
};

export function isRoot(nodeId: string) {
  return useSchemaStore.getState().schema.id === nodeId;
}

export function getNodeById(nodeId: string) {
  return useSchemaStore.getState().plainSchema[nodeId];
}

export function getSerializedSchema() {
  return useSchemaStore.getState().getSerializedSchema();
}

export function initialSchema(schema) {
  return useSchemaStore.getState().initialSchema(schema);
}
