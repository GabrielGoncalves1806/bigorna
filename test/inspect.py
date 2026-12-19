"""Importa cada arquivo no Blender e escreve o que chegou. Uso: blender -b -P inspect.py -- saida.json arq..."""
import bpy, json, sys
args = sys.argv[sys.argv.index("--") + 1:]
out = {}

def read():
    bpy.context.view_layer.update()
    res = {}
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        vs = [o.matrix_world @ v.co for v in o.data.vertices]
        m = o.data.materials[0] if o.data.materials else None
        mat = None
        if m:
            b = next((n for n in (m.node_tree.nodes if m.node_tree else []) if n.type == "BSDF_PRINCIPLED"), None)
            mat = {"name": m.name}
            if b:
                g = lambda k: b.inputs[k].default_value
                mat.update(color=list(g("Base Color"))[:3], rough=g("Roughness"), metal=g("Metallic"),
                           alpha=g("Alpha"), emis=list(g("Emission Color"))[:3], emisStr=g("Emission Strength"), emisTex=b.inputs["Emission Color"].is_linked, tons=b.inputs["Base Color"].is_linked)
        # volta pro eixo da ferramenta (Y pra cima)
        res[o.name] = {"min": [min(v.x for v in vs), min(v.z for v in vs), min(-v.y for v in vs)],
                       "max": [max(v.x for v in vs), max(v.z for v in vs), max(-v.y for v in vs)],
                       "tris": sum(len(p.vertices) - 2 for p in o.data.polygons), "mat": mat,
                       "parent": o.parent.name if o.parent else None}
    return res

def legacy(p):
    import addon_utils
    addon_utils.enable("io_scene_fbx")
    bpy.ops.import_scene.fbx(filepath=p)

for p in args[1:]:
    ways = {"glb": lambda: bpy.ops.import_scene.gltf(filepath=p)} if p.endswith(".glb") else \
           {"fbx_novo": lambda: bpy.ops.wm.fbx_import(filepath=p), "fbx_classico": lambda: legacy(p)}
    for name, fn in ways.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        try:
            fn()
            out[name] = {"meshes": read()}
        except Exception as e:
            out[name] = {"error": str(e).strip()[:300]}
json.dump(out, open(args[0], "w"), indent=1)
