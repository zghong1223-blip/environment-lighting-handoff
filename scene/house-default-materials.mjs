// Keys match the material targets in share. A layout stores only its own paint.
export function housePalette(row) {
 if (!row) return undefined;
 const embedded = JSON.parse(row.housedata).defaultMaterials;
 if (embedded != null) return embedded;
 return typeof row.defaultmaterials === 'string' && row.defaultmaterials
  ? JSON.parse(row.defaultmaterials) : row.defaultmaterials;
}

export function resolveHouseFinishes(layers, palette, painted) {
 const result = {...painted};
 for (const layer of layers) {
  if (layer.walls?.length) {
   if (palette.wallExterior) result['wallExterior:'+layer.id] ??= palette.wallExterior;
   if (palette.wallInterior) {
    for (const wall of layer.walls) result['wall:'+layer.id+':'+wall.id] ??= palette.wallInterior;
   }
  } else if (layer.kind !== 'outdoor' && layer.cells?.length) {
   const top = 'floorTop:'+layer.id, side = 'floorSide:'+layer.id;
   // A different floor SKU supplies its own edge, even when it has no paired edge.
   if (palette.floorSide && (result[top] == null || result[top] === palette.floorTop)) {
    result[side] ??= palette.floorSide;
   }
   if (palette.floorTop) result[top] ??= palette.floorTop;
  }
 }
 return result;
}
