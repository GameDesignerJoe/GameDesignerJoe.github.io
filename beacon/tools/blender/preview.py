# Second Spring: preview render for Joe to approve an asset before it ships.
# After an asset script has run:
#   pg = {"__file__": pp}; exec(compile(open(pp).read(), pp, "exec"), pg)
#   pg["preview"]([("boulder", [(x, y, scale_xy, scale_z, rot_deg), ...])], out_png)
# Builds a throwaway scene "SS_Preview" of linked copies (the asset scenes stay untouched): olive ground,
# a low warm sun from the key art's side, salmon-violet sky, camera at drone height. Approximate only:
# the game's two-value light is the real judge, but this shows shape, colour blocks and scale.
import bpy, math
from mathutils import Vector

def preview(items, out, size=(1280, 720), cam_dist=None, cam_h=2.2, look_h=None):
    sc = bpy.data.scenes.get("SS_Preview")
    if sc: bpy.data.scenes.remove(sc)
    sc = bpy.data.scenes.new("SS_Preview")
    obs = []
    for name, placements in items:
        src = bpy.data.objects[name]
        for (x, y, s, sz, rot) in placements:
            o = bpy.data.objects.new(f"pv_{name}", src.data)   # linked copy: same mesh, no edits to the asset
            o.location = (x, y, 0); o.scale = (s, s, sz); o.rotation_euler = (0, 0, math.radians(rot))
            sc.collection.objects.link(o); obs.append(o)
    # ground
    gm = bpy.data.meshes.get("pv_ground") or bpy.data.meshes.new("pv_ground")
    if not gm.vertices:
        gm.from_pydata([(-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0)], [], [(0, 1, 2, 3)])
    gmat = bpy.data.materials.get("pv_ground") or bpy.data.materials.new("pv_ground"); gmat.use_nodes = True
    gb = next(n for n in gmat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    gb.inputs["Base Color"].default_value = (.33, .30, .08, 1); gb.inputs["Roughness"].default_value = 1
    if not gm.materials: gm.materials.append(gmat)
    g = bpy.data.objects.new("pv_ground", gm); sc.collection.objects.link(g)
    # low warm sun (about 16:30), cool violet-salmon sky fill
    sd = bpy.data.lights.new("pv_sun", 'SUN'); sd.energy = 3.2; sd.color = (1, .82, .62); sd.angle = .02
    sun = bpy.data.objects.new("pv_sun", sd); sun.rotation_euler = (math.radians(66), 0, math.radians(-55)); sc.collection.objects.link(sun)
    w = bpy.data.worlds.get("pv_world") or bpy.data.worlds.new("pv_world"); w.use_nodes = True; sc.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (.62, .36, .40, 1); bg.inputs[1].default_value = .55
    # camera: frame everything from drone height, slightly off-axis
    lo = Vector((min(o.location.x - o.dimensions.x / 2 for o in obs), min(o.location.y for o in obs), 0))
    hi = Vector((max(o.location.x + o.dimensions.x / 2 for o in obs), max(o.location.y for o in obs), max(o.dimensions.z for o in obs)))
    c = (lo + hi) / 2; span = max(hi.x - lo.x, hi.z * 1.8)
    d = cam_dist or span * 1.15 + 4
    cd = bpy.data.cameras.new("pv_cam"); cd.lens = 40
    cam = bpy.data.objects.new("pv_cam", cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (c.x + d * .18, c.y - d, cam_h)
    tgt = Vector((c.x, c.y, look_h if look_h is not None else hi.z * .45))
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.resolution_x, r.resolution_y = size; r.resolution_percentage = 100
    try: r.engine = 'BLENDER_EEVEE_NEXT'
    except TypeError:
        try: r.engine = 'BLENDER_EEVEE'
        except TypeError: pass
    try: sc.view_settings.view_transform = 'Standard'   # no filmic wash: closer to the game's flat colour
    except TypeError: pass
    r.image_settings.file_format = 'PNG'; r.filepath = out
    win = bpy.context.window
    if not win:   # blender -b: no window to switch, render the scene directly
        bpy.ops.render.render(write_still=True, scene=sc.name); return out
    prev = win.scene; win.scene = sc
    try: bpy.ops.render.render(write_still=True, scene=sc.name)
    finally: win.scene = prev
    return out
