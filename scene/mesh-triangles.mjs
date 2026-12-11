// GLTFLoader normalizes triangle strips and fans to triangle lists.
export function meshTriangles(mesh) {
 if (!mesh.isMesh || !mesh.geometry) return 0;
 const {index, attributes, drawRange} = mesh.geometry;
 const total = index?.count ?? attributes.position?.count ?? 0;
 const count = Math.max(0, Math.min(total - Math.max(0, drawRange.start), drawRange.count));
 return Math.floor(count / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
}
