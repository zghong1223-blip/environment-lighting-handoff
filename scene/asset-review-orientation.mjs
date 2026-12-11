import {Euler, MathUtils, Matrix4, Object3D, Quaternion, Vector3} from 'three';
import {applyAssetTransform, placementFor, rotateAssetVector, rotateWallPoint, rotationQuaternion} from './asset-placement.mjs';

const up = new Vector3(0, 1, 0);
const meshCache = new WeakMap();

// Keep scene-instance transforms out of the asset baseline. The input is the
// source GLTF scene, so even nested GLTF nodes are measured in asset space.
function geometryOf(root) {
    if (!root) return [];
    if (meshCache.has(root)) return meshCache.get(root);
    const meshes = [];
    function visit(node, parentMatrix) {
        if (!node.visible) return;
        const local = node.matrixAutoUpdate
            ? new Matrix4().compose(node.position, node.quaternion, node.scale)
            : node.matrix;
        const matrix = new Matrix4().multiplyMatrices(parentMatrix, local);
        const positions = node.geometry?.getAttribute('position');
        if (node.isMesh && positions?.count) meshes.push({node, positions, matrix});
        for (const child of node.children) visit(child, matrix);
    }
    visit(root, new Matrix4());
    meshCache.set(root, meshes);
    return meshes;
}

function vector(value) {
    if (typeof value === 'string') {
        const match = /^([+-]?)([xyz])$/i.exec(value.trim());
        if (match) {
            const v = new Vector3();
            v[match[2].toLowerCase()] = match[1] === '-' ? -1 : 1;
            return v;
        }
    }
    const v = value?.isVector3 ? value.clone() : Array.isArray(value) && value.length === 3 ? new Vector3(...value) : null;
    return v && v.toArray().every(Number.isFinite) && v.lengthSq() > 1e-12 ? v.normalize() : null;
}

function composeRotation(edit, adjustment) {
    const next = structuredClone(edit);
    const quaternion = new Quaternion(...rotationQuaternion(edit)).premultiply(adjustment).normalize();
    const euler = new Euler().setFromQuaternion(quaternion, 'XYZ');
    next.rotation = [euler.x, euler.y, euler.z].map(r => Math.round(MathUtils.radToDeg(r) * 1e6) / 1e6);
    return next;
}

export function rotateReviewQuarter(edit, quarterTurns) {
    return composeRotation(edit, new Quaternion().setFromAxisAngle(up, quarterTurns * Math.PI / 2));
}

export function faceReviewCamera(edit, direction) {
    const front = vector(direction);
    if (!front || Math.hypot(front.x, front.z) < .001) return structuredClone(edit);
    return composeRotation(edit, new Quaternion().setFromAxisAngle(up, -Math.atan2(front.x, front.z)));
}

function editedDirection(direction, edit) {
    return new Vector3(...rotateAssetVector(rotateWallPoint(direction.toArray(), edit), edit)).normalize();
}

function editMatrix(edit) {
    const wrapper = new Object3D();
    applyAssetTransform(wrapper, edit);
    wrapper.updateMatrix();
    return wrapper.matrix;
}

export function alignReviewSupport({model, edit, object}) {
    const next = structuredClone(edit);
    // Corner mounts use an authored attachment point, including any overhang.
    if ([17, 18].includes(Number(edit.buildid ?? model.buildid))) return next;
    const kind = placementFor(model, edit);
    const axis = kind === 'wall' ? 'z' : 'y';
    const top = kind === 'roof';
    let extreme = top ? -Infinity : Infinity;
    const point = new Vector3();
    const transform = editMatrix(edit);
    const extend = () => { extreme = top ? Math.max(extreme, point[axis]) : Math.min(extreme, point[axis]); };
    for (const {positions, matrix} of geometryOf(object)) {
        const combined = new Matrix4().multiplyMatrices(transform, matrix);
        for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(combined);
            extend();
        }
    }
    if (!Number.isFinite(extreme)) {
        const bounds = model.sourceBounds_m || model.bounds_m;
        if (!bounds) return next;
        for (const x of [bounds[0][0], bounds[1][0]])
            for (const y of [bounds[0][1], bounds[1][1]])
                for (const z of [bounds[0][2], bounds[1][2]]) {
                    point.set(x, y, z).applyMatrix4(transform);
                    extend();
                }
    }
    next.offset[axis === 'z' ? 2 : 1] -= extreme;
    return next;
}

function pointCloud(meshes, edit) {
    const points = [];
    const total = meshes.reduce((n, part) => n + part.positions.count, 0);
    const stride = Math.max(1, Math.ceil(total / 16000));
    const transform = editMatrix(edit);
    for (const {positions, matrix} of meshes) {
        const combined = new Matrix4().multiplyMatrices(transform, matrix);
        for (let i = 0; i < positions.count; i += stride) {
            points.push(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(combined));
        }
    }
    return points;
}

function limits(points) {
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate();
    for (const p of points) { lo.min(p); hi.max(p); }
    return {center: lo.clone().lerp(hi, .5), size: hi.clone().sub(lo), lo};
}

function horizontalCue(delta, size) {
    const axis = Math.abs(delta.x) > Math.abs(delta.z) ? 'x' : 'z';
    const other = axis === 'x' ? 'z' : 'x';
    if (size[axis] <= .001 || Math.abs(delta[axis]) < .16 * size[axis] ||
        Math.abs(delta[axis]) < Math.abs(delta[other]) * 1.7) return null;
    return new Vector3(...(axis === 'x' ? [Math.sign(delta.x), 0, 0] : [0, 0, Math.sign(delta.z)]));
}

function structuralFront(meshes, edit, name) {
    if (!meshes.length) return null;
    const points = pointCloud(meshes, edit);
    const bounds = limits(points);
    const transform = editMatrix(edit);
    // A named furniture part with a semantic front or rear is stronger evidence
    // than the aspect ratio of an unlabelled bounding box.
    for (const {node, matrix} of meshes) {
        const label = node.name.replace(/[_\-.]/g, ' ');
        const front = /(?:抽屉面板|柜门把手|马头|drawer front|front panel|horse head|cabinet handle)/i.test(label);
        const back = /(?:椅背|沙发靠背|chair back|backrest)/i.test(label);
        if (!front && !back) continue;
        node.geometry.computeBoundingBox();
        const center = node.geometry.boundingBox.getCenter(new Vector3()).applyMatrix4(matrix).applyMatrix4(transform);
        const cue = horizontalCue(center.sub(bounds.center).multiplyScalar(back ? -1 : 1), bounds.size);
        if (cue) return {direction: cue, message: '已按模型部件的位置识别正面'};
    }
    const horse = /摇马|木马|rocking horse/i.test(name);
    const seat = /椅|沙发|chair|sofa/i.test(name) && !/躺|凳|stool|chaise/i.test(name);
    if (!(horse || seat) || bounds.size.y < .001) return null;
    const top = points.filter(p => p.y > bounds.lo.y + .78 * bounds.size.y);
    if (top.length < 4) return null;
    const crown = limits(top);
    const cue = horizontalCue(crown.center.sub(bounds.center), bounds.size);
    if (!cue) return null;
    const axis = cue.x ? 'x' : 'z';
    // An upper section spanning the whole depth is not a distinguishable head or backrest.
    if (crown.size[axis] > .58 * bounds.size[axis]) return null;
    return {direction: seat ? cue.negate() : cue, message: horse ? '已按马头所在端归正' : '已按靠背所在端识别座面朝向'};
}

export async function suggestReviewOrientation({model, edit, object, name = '', reference}) {
    if (model.sharedAssetTransform || model.assetEdit?.rotation || model.assetEdit?.wallFace) {
        return {edit: structuredClone(edit), confidence: 'confirmed', message: '沿用已保存的资产朝向和挂点'};
    }
    const sources = [reference, model, object?.userData, ...geometryOf(object).map(({node}) => node.userData)].filter(Boolean);
    const axis = (...keys) => {
        for (const source of sources) for (const key of keys) {
            const result = vector(source[key]);
            if (result) return result;
        }
        return null;
    };
    let next = structuredClone(edit);
    const assetUp = axis('up', 'upAxis');
    if (assetUp) next = composeRotation(next, new Quaternion().setFromUnitVectors(editedDirection(assetUp, next), up));
    const front = axis('front', 'frontAxis', 'forwardAxis');
    const cue = front
        ? {direction: editedDirection(front, next), message: '已按资产标记的正面归正'}
        : structuralFront(geometryOf(object), next, name);
    const usable = cue && Math.hypot(cue.direction.x, cue.direction.z) >= .001;
    if (usable) next = faceReviewCamera(next, cue.direction);
    // Never silently discard an existing intentional offset. Explicit “贴面”
    // still works on previously edited models.
    if (!model.assetEdit) next = alignReviewSupport({model, edit: next, object});
    return {edit: next, confidence: usable ? 'high' : 'uncertain',
        message: usable ? cue.message : '正面待确认，可转向或将当前视角设为正面'};
}
