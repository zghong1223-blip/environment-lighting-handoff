import * as THREE from 'three';

export const NIGHT_READING_PROFILE = 'reading-room-night-v1';
export const nightReadingAO = {
    ambient_occlusion_intensity: .52,
    ambient_occlusion_radius: .18,
    ambient_occlusion_softness: 3,
};

// Keep the saved amount of light close to its reading distance. A lower
// near-field exponent approximates the slower rise from a shade or flame
// with finite size. The original cutoff still bounds the light to its area.
export function tuneNightLamp(light, item) {
    if (light.isPointLight) {
        light.decay = 1.32;
        light.intensity *= Math.pow(.72, light.decay-2);
        light.distance *= .89;
        light.shadow.camera.far = light.distance;
    }
    if (light.isSpotLight && item.id === 'arch') {
        light.castShadow = item.enabled;
        light.shadow.normalBias = .004;
        light.shadow.bias = -.00004;
    }
}

export function warmVisibleBulbs(root) {
    const materials = new Map();
    function warm(material) {
        if (material?.name !== 'Honey opal emission' || !material.emissive) return material;
        if (!materials.has(material)) {
            const bulb = material.clone();
            bulb.emissive.set('#ffad56');
            bulb.emissiveIntensity = Math.min(1.05, material.emissiveIntensity);
            materials.set(material, bulb);
        }
        return materials.get(material);
    }
    root.traverse(mesh=>{
        if (!mesh.isMesh) return;
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(warm) : warm(mesh.material);
    });
    return materials.values();
}

export function isReadingRoomNight(context, appearanceId) {
    return context?.table === '样板间表' && context.rowId === 19 && appearanceId === 'blackbox:2';
}
