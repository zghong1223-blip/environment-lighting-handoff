import {Box3, MathUtils, Object3D, Quaternion, Vector3} from 'three';
import {TransformControls} from './TransformControls.js';

const degrees = MathUtils.radToDeg;
const up = new Vector3(0, 1, 0);

export function createPlacementTools({scene, camera, canvas, orbit, state, setRoomTool, focus, undo,
    rotateStep, move, setAngle, setScale, begin, update, end, cancel, invalidate}) {
    const toolbar = document.getElementById('placementTools');
    const properties = document.getElementById('placementProperties');
    const buttons = Object.fromEntries([...toolbar.querySelectorAll('[data-placement-tool]')]
        .map(button => [button.dataset.placementTool, button]));
    const get = id => document.getElementById(id);
    const feedback = get('placementFeedback');
    const angle = get('placementAngle');
    const scale = get('placementScale');
    const pivot = new Object3D();
    scene.add(pivot);
    const controls = new TransformControls(camera);
    controls.setSize(.72);
    const helper = controls.getHelper();
    scene.add(helper);
    let pointerId = null;
    let current = null;
    let mode = 'move';
    let initial;

    function displayNumber(input, value) {
        if (document.activeElement !== input || input.value === '') input.value = value;
    }

    function refresh() {
        const next = state();
        current = next;
        toolbar.hidden = !next.editable;
        properties.hidden = !next.editable || !next.count;
        for (const key of ['move','rotate','scale','focus','undo']) buttons[key].disabled = !next[key];
        for (const key of ['move','rotate','scale']) buttons[key].setAttribute('aria-pressed', String(mode === key));
        get('placementDuplicate').disabled = !next.duplicate;
        get('placementAsset').disabled = !next.asset;
        get('placementRemove').disabled = !next.remove;
        get('placementConfirm').disabled = !next.confirm;
        const step = get('placementRotateStep');
        step.disabled = !next.rotate;
        step.textContent = '转 '+next.step+'°';
        get('placementSelection').textContent = next.name || '';
        const record = next.record;
        angle.disabled = !record || !next.rotate;
        scale.disabled = !record || !next.scale;
        const angleLabel = get('placementAngleLabel');
        if (angleLabel) angleLabel.textContent = record?.support.kind === 'wall' ? '沿墙旋转（°）' : '水平旋转（°）';
        if (record) {
            const mm = number => Math.round(number * 1000);
            const roundedAngle = degrees(next.angle);
            displayNumber(angle, Number((MathUtils.euclideanModulo(roundedAngle + 180,360)-180).toFixed(2)));
            displayNumber(scale, Number((record.scale * 100).toFixed(2)));
            get('placementPosition').textContent = record.position.map(mm).join(' / ');
            const size = new Box3().setFromObject(next.object).getSize(new Vector3());
            get('placementDimensions').textContent = [size.x,size.z,size.y].map(mm).join(' × ');
        } else {
            angle.value = scale.value = '';
            get('placementPosition').textContent = get('placementDimensions').textContent = '—';
        }

        if (pointerId !== null) return;
        const gizmo = record && next.gizmo?.[mode] && next[mode] && next.editable;
        if (!gizmo) {
            if (controls.object) controls.detach();
            return;
        }
        const wall = record.support.kind === 'wall';
        const axis = next.normal;
        const wallAlongX = Math.abs(axis.x) < .5;
        // Translation stays in the current support plane. Rotation uses one ring
        // about its normal. Scale handles all apply the same scalar.
        controls.showX = mode === 'scale' || mode === 'move' && (!wall || wallAlongX);
        controls.showY = mode === 'scale' || (mode === 'move' ? wall : !wall);
        controls.showZ = mode === 'scale' || (mode === 'move' ? !wall || !wallAlongX : wall);
        controls.showXY = mode === 'move' && wall && wallAlongX;
        controls.showYZ = mode === 'move' && wall && !wallAlongX;
        controls.showXZ = mode === 'move' && !wall;
        controls.showE = controls.showXYZE = false;
        controls.setMode(({move:'translate',rotate:'rotate',scale:'scale'})[mode]);
        controls.setSpace(mode === 'rotate' ? 'local' : 'world');
        pivot.position.fromArray(record.position);
        pivot.quaternion.identity();
        if (mode === 'rotate' && wall) pivot.quaternion.setFromUnitVectors(new Vector3(0,0,1),axis);
        if (mode === 'scale') new Box3().setFromObject(next.object).getCenter(pivot.position);
        pivot.scale.setScalar(1);
        pivot.updateMatrixWorld(true);
        if (!controls.object) controls.attach(pivot);
        helper.updateMatrixWorld(true);
    }

    function choose(next) {
        if (!state()[next] || pointerId !== null) return;
        feedback.textContent = '';
        if (next === 'focus') { focus(); return; }
        if (next === 'undo') { undo(); return; }
        mode = next;
        setRoomTool(mode);
        if (mode === 'rotate' && (!current.record || !current.gizmo?.rotate)) rotateStep();
        if (mode === 'move' && !current.gizmo?.move && !current.record) move();
        refresh();
        invalidate();
    }

    for (const [key, button] of Object.entries(buttons)) button.onclick = () => choose(key);
    function commitField(input, apply) {
        input.onchange = () => {
            if (!Number.isFinite(input.valueAsNumber)) { input.blur(); refresh(); return; }
            feedback.textContent = apply(input.valueAsNumber) || '';
        };
        input.onkeydown = event => {
            if (event.key === 'Enter') { event.preventDefault(); input.blur(); }
            if (event.key === 'Escape') { event.stopPropagation(); input.value = ''; input.blur(); refresh(); }
        };
    }
    commitField(angle, setAngle); commitField(scale, setScale);
    for (const [target, action] of [
        ['placementDuplicate','duplicate'], ['placementAsset','editAsset'], ['placementRotateStep','rotate'],
        ['placementRemove','remove'], ['placementConfirm','confirm']
    ]) get(target).onclick = () => get(action).click();

    function pointer(event) {
        const rect = canvas.getBoundingClientRect();
        return {x:2*(event.clientX-rect.left)/rect.width-1,y:1-2*(event.clientY-rect.top)/rect.height,button:event.button};
    }

    // Capture on the stage before the existing canvas placement and orbit listeners.
    canvas.parentElement.addEventListener('pointerdown', event => {
        if (event.target !== canvas || !controls.object || !state()[mode] || pointerId !== null ||
            event.button !== 0 || event.shiftKey || event.ctrlKey || event.altKey) return;
        const p = pointer(event);
        controls.pointerHover(p);
        if (!controls.axis) return;
        controls.pointerDown(p);
        if (!controls.dragging) return;
        pointerId = event.pointerId;
        initial = {position:pivot.position.clone(), quaternion:pivot.quaternion.clone(),
            wall:current.record.support.kind === 'wall', normal:current.normal.clone()};
        begin();
        orbit.enabled = false;
        canvas.setPointerCapture(pointerId);
        event.stopImmediatePropagation();
        event.preventDefault();
    }, true);

    canvas.addEventListener('pointermove', event => {
        if (!controls.object) return;
        if (pointerId === event.pointerId) {
            controls.pointerMove(pointer(event));
            event.stopImmediatePropagation();
        } else if (pointerId === null) {
            controls.pointerHover(pointer(event));
        }
    }, true);

    controls.addEventListener('objectChange', () => {
        if (pointerId === null) return;
        let value;
        if (mode === 'move') {
            value = pivot.position.clone().sub(initial.position);
            value.addScaledVector(initial.normal,-value.dot(initial.normal));
        } else if (mode === 'rotate') {
            const local = new Quaternion().copy(initial.quaternion).invert().multiply(pivot.quaternion);
            value = 2 * Math.atan2(initial.wall ? local.z : local.y,local.w);
        } else {
            const ratios = pivot.scale.toArray();
            value = ratios.reduce((value, candidate) => Math.abs(candidate-1)>Math.abs(value-1) ? candidate : value, 1);
        }
        feedback.textContent = update(mode,value) || '';
    });

    function finish(event, aborted=false) {
        if (pointerId === null || event && pointerId !== event.pointerId) return;
        const id = pointerId;
        pointerId = null;
        controls.pointerUp({button:0});
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        orbit.enabled = true;
        feedback.textContent = (aborted ? cancel() : end()) || '';
        refresh();
        invalidate();
        event?.stopImmediatePropagation();
    }
    canvas.addEventListener('pointerup', event => finish(event), true);
    canvas.addEventListener('pointercancel', event => finish(event,true), true);
    canvas.addEventListener('lostpointercapture', event => finish(event,true), true);

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && pointerId !== null) {
            finish(null,true);
            event.preventDefault();event.stopImmediatePropagation();return;
        }
        if (!state().editable || event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]') ||
            event.target.closest?.('input,textarea,select,[contenteditable=true]') || pointerId !== null) return;
        const key = event.key.toLowerCase();
        const command = (event.ctrlKey || event.metaKey) && key === 'z' && !event.shiftKey ? 'undo'
            : !(event.ctrlKey || event.altKey || event.metaKey) && ({w:'move',e:'rotate',r:'scale',f:'focus'})[key];
        if (!command || !state()[command]) return;
        if (!event.repeat) choose(command);
        event.preventDefault();event.stopImmediatePropagation();
    }, true);

    return {refresh,helper,get dragging(){return pointerId !== null},get mode(){return mode},
        reset(){mode='move';feedback.textContent=''}, abort(){finish(null,true)}};
}
