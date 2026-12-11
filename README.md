# 19 号夜读展厅 · 可运行场景

这个分支提供「魔法新的」19 号房间、套装 2 的 Three.js r186 场景。布局含 80 个摆放实例，模型、材质、天空六面图和浏览器渲染模块随分支提供。

## 在 Mac 上打开

```sh
git clone --depth 1 --single-branch --branch scene/room-19 https://github.com/zghong1223-blip/environment-lighting-handoff.git room19-lighting
cd room19-lighting
python3 serve.py
```

服务启动后，在支持 WebGL 2 的浏览器打开 [19 号展厅](http://127.0.0.1:8765/)。首次打开会加载模型、编译着色器并采样室内探针。需要更换端口时可用 `python3 serve.py --port 8900`。服务只读取本地文件。

## 修改灯光与复拍

- 月光主灯在 `scene/showroom-lighting.js`，室内反弹探针在 `scene/showroom-room-bounce.mjs`，夜读模式的灯具参数在 `scene/night-reading-render.mjs`。
- 要调整保存的套装配置，可编辑 `scene/api/data.json` 里「套装表」ID 2 的 `configsource`。19 号房间的摆放记录位于同一文件的「样板间表」。
- 两个对照机位 `interior`、`textiles` 的相机位置、目标点、视场角、曝光和采样区域记录在 [baseline.json](evidence/baseline.json)。复拍时在静止机位等 `scene.userData.roomBounce` 为 `ready`，再按 1440 × 785 截取画布。
- 该快照用于展厅观察、修改本地渲染源码和复拍。线上资产管理、共享表写入与其他房间未包含在此分支。


# Environment lighting handoff

A one-room WebGL study for a remote rendering review. Start with the two moonlight frames, then read the findings and proposed tests below. Everything needed to review the observations travels with this repository.

| Moonlight enabled — saved observation view | Main moonlight disabled — controlled preview |
| --- | --- |
| ![Window, fireplace and worktable with the moon key on](evidence/moon-on.jpg) | ![Same camera and exposure with the moon key off](evidence/moon-off.jpg) |

[Floor textiles and sofa](evidence/floor.jpg) · [Camera poses, sample regions and image checksums](evidence/baseline.json)

## Two experiments to run first

**Align reflections with the night window.** The window looks into a blue forest. The material environment currently uses six sRGB images loaded from a daylight set and filtered with PMREM. Lowering the environment intensity dims their contribution while retaining the original bright directions. Try a night environment with one opening oriented to match the actual window. Keep camera, direct lights, exposure and roughness fixed. Compare the window-shaped highlights on leather and brass from two angles.

**Check which surfaces the diffuse probes capture.** The capture scene contains instanced elements from the fixed room shell. The final wallpaper, wood panelling and timber floor are placed finish objects. This creates a testable mismatch between the surfaces seen by the camera and those sampled for bounce. Inspect a probe's six faces or its mesh inventory before changing the lighting. Run a second capture using the visible finishes in place of their overlapping proxy faces. Look for a local change in reflected colour near the hearth and bookcase.

These are independent hypotheses. The images below establish how the existing direct key behaves. They do not isolate either hypothesis.

## What the images show

The camera and capture parameters match across 80 placed objects. The entrance view is 1440 × 785, with a 55° vertical field of view and an exposure multiplier of 0.88. The off image disables the main window-directed spotlight and leaves the secondary window light and practical lamps active. The values are median display-encoded luma on a 0–255 scale, computed from JPEG RGB with weights 0.2126, 0.7152 and 0.0722. They describe the displayed image. Use a calibrated linear capture to measure radiance.

| Same image region | Moon on | Moon off | Interpretation |
| --- | ---: | ---: | --- |
| Coffee table | 74.47 | 25.91 | The key already reaches this surface. Raising it would change the table substantially. |
| Leather sofa | 31.05 | 30.28 | This patch responds weakly to the direct key. Test reflection direction and a second camera angle. |
| Exterior through window | 45.97 | 46.12 | The backdrop remains essentially stable in this comparison. |
| Upper archive wall | 21.65 | 21.65 | A useful reference region for separate sky and bounce experiments. |

## Verified renderer baseline

The deployed renderer uses Three.js r186. The room-specific night profile applies to sample 19 with appearance set 2. Configuration positions are centimetres; the runtime maps a configuration point to Three.js space as `(x,z,y)/100`. Full camera poses and the settings actually used are in the [baseline](evidence/baseline.json).

| Source module and symbol | Current behaviour |
| --- | --- |
| `showroom-lighting.js` · `createShowroomLighting`, `applyBlackbox` | Six daylight PNG faces feed PMREM and the PBR environment. Night profile uses AgX and sRGB output. The main shadow-casting spot has intensity 55, a 41° half-angle and an 8.7 m range. |
| `blackbox-lights.mjs` · `createBlackboxLights` | Sky hemisphere intensity is configured at 0.45 and multiplied by 0.83 in this profile. The environment intensity is 0.20. A material environment change can alter both specular and diffuse response. |
| `showroom-room-bounce.mjs` · `rebuildCapture`, `rebuildLocal` | A 3 × 2 × 3 grid samples fixed interior and wall shell meshes. Each probe captures six 8 px faces. Four practical sources are eligible: the arch auxiliary spot, floor lamp, fireplace and reading lamp. Their capture strength multiplier is 0.19; the main moon spot is outside this list. Uncovered capture directions see black to control double-counting. Interaction or a hidden page can pause sampling. |
| `night-reading-render.mjs` · `tuneNightLamp` | Point-source decay is artist-adjusted to 1.32, with gain compensation. The arch auxiliary spot enables shadowing. Preserve those conditions for baseline comparisons. |
| `showroom-ao.js` · `createShowroomAO` | Half-float beauty target, GTAO and OutputPass. Night AO settings are 0.52 intensity, 0.18 m radius and softness 3. Glass and selected transparent surfaces are excluded. The interactive path can render directly, so colour and post-processing need testing both during and after orbit. |
| `blackbox-cosmos.mjs`, `blackbox-experience.mjs` | Visible sky and lighting are configured separately. Keep their orientation and update timing consistent when introducing a night environment. |

## Translating UE5 environment lighting into this renderer

| UE5 concept | Practical browser equivalent and decision |
| --- | --- |
| Sky Atmosphere and sun/moon | Establish a shared celestial direction, visible backdrop and environment-map orientation. For one window, a fixed night sky and the existing shadowed key are sufficient for the first test. Dynamic scattering becomes valuable if time of day or outdoor travel becomes part of the scene. [Epic Sky Atmosphere](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine?application_version=5.5) |
| Sky Light and sky visibility | UE can capture or accept a cubemap, with different occlusion mechanisms by mobility and rendering path. The current hemisphere has directional colour but little positional variation inside the room. Test a window-to-interior sky-visibility gradient driven by opening visibility or spatial samples. A cutaway room needs a closed lighting proxy with the real window opening. [Epic Sky Light](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-lights-in-unreal-engine?application_version=5.5) |
| Lumen diffuse GI | Screen traces, scene tracing and a surface cache let UE reuse material and lighting information for indirect light. Transfer the idea of sampling the visible surfaces and amortizing updates. Movable furniture can sample the room grid; changing a wall finish, opening or key source should invalidate its dependent capture. Furniture motion and higher-order dynamic bounce remain approximations. [Epic Lumen technical details](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine?application_version=5.5) |
| Volumetric Lightmaps | Spatial irradiance samples used by movable actors are a closer comparison to the current grid. Test corner leakage and interpolation around the window and hearth before increasing density. The web grid is sampled at runtime. [Epic Volumetric Lightmaps](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-lightmaps-in-unreal-engine?application_version=5.5) |
| Reflections | Start with a night PMREM. If nearby objects still reflect the wrong opening, try one static local cubemap around the seating area. Record its position, orientation and volume. Evaluate box projection for near-wall parallax; mirrors need a dedicated treatment. [Epic Reflection Captures](https://dev.epicgames.com/documentation/en-us/unreal-engine/reflections-captures-in-unreal-engine?application_version=5.5) · [Three.js PMREM](https://threejs.org/docs/pages/PMREMGenerator.html) |
| Shadows and ambient occlusion | Use the key and window geometry for the broad pattern, then inspect bias and update behaviour. Use GTAO for short-range contact around legs and textile edges. Excessive radius or strength creates dark outlines on books and rugs. Check still and moving views separately. [Epic Post Process Effects](https://dev.epicgames.com/documentation/en-us/unreal-engine/post-process-effects-in-unreal-engine?application_version=5.5) |
| Volumetric fog | Light shafts depend on participating media, scattering and visibility. If a shaft still adds value, trial a bounded region at the window with scene-depth and frame occlusion. Compare head-on and side views for clipping. Disable the effect first on a lower performance tier. [Epic Volumetric Fog](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-fog-in-unreal-engine?application_version=5.5) |
| Exposure, grading and bloom | UE volumes blend settings by priority, radius and weight. For a single room, fix exposure and use the existing profile during calibration. If a camera later crosses indoors and outdoors, evaluate metering and adaptation lag. Match an 18% grey reference before comparing AgX with a UE filmic result. Trial selective bloom in linear HDR before the final display transform and judge lamp-shade texture and bright halos. [Epic Auto Exposure](https://dev.epicgames.com/documentation/en-us/unreal-engine/auto-exposure-in-unreal-engine?application_version=5.5) · [Three.js OutputPass](https://threejs.org/docs/pages/OutputPass.html) |

## Controlled review sequence

1. **Night environment.** Compare the existing environment, a window-aligned night environment and zero environment intensity. Keep the hemisphere enabled in all three. Use a chrome sphere, a mid-roughness sphere and a matte grey sample in the same location. Calibrate the diffuse grey response and shoot again after orbiting 30°. Retain the candidate if reflective highlights track the opening while fabric and neutral paper remain readable.
2. **Diffuse capture.** Record the capture inventory, compare fixed shell against final architectural finishes, then isolate the fireplace. Wait until the probe state reaches `ready` in every trial. Record support for `EXT_color_buffer_float` and `OES_texture_float_linear`. Reject a change that creates light through a solid wall, self-illumination during furniture dragging or long stalls after editing.
3. **Sky visibility and local reflections.** Test sky-only illumination at the window and in a closed corner, then test a local reflection volume separately. Orbit the sofa. The window reflected on the leather should stay in a plausible direction. Broad exterior light spilling through a cutaway wall points to missing capture occluders.
4. **Post-processing.** Test bloom, bounded fog and exposure adaptation individually on the selected light rig. Compare the entry camera, a near-window angle, the reverse view, and an orbit that stops. Keep the change only if paper and shade detail survives and there is no colour or brightness jump on stopping.

## Mac review brief

Rank the first two experiments. For each, identify the smallest change that could disprove the hypothesis, its acceptance criterion and a likely confounder. State what the supplied images prove, what the source audit supports and what requires a fresh capture. In particular, check mixed diffuse/specular response to PMREM, cutaway sky leakage, capture materials and the idle versus interactive post-process paths.

If a renderer is available, record Mac model, GPU, OS, browser, viewport size, DPR, SDR/HDR state and probe readiness. Time cold start, warm start and probe completion separately. Record median and P95 frame time both while idle and while orbiting. Compare one variable at a time. A baseline Mac/Safari run and a matched UE reference render are still open.

The evidence is self-contained and can be reviewed offline. The repository carries the study and its evidence; the interactive scene application is a separate project.
