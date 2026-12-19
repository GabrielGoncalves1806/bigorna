extends SceneTree
# Importa cada arquivo com o mesmo código que o editor do Godot usa. Uso: godot --headless -s inspect.gd -- saida.json arq...
func _init():
	var a := OS.get_cmdline_user_args()
	var out := {}
	for p in a.slice(1):
		if p.begins_with("res://"): # já importado pelo editor
			var sc: Node = load(p).instantiate()
			var ms := {}
			walk(sc, Transform3D.IDENTITY, ms)
			out["godot_glb"] = {"meshes": ms}
			sc.free()
			continue
		var fbx := p.ends_with(".fbx")
		var doc: GLTFDocument = FBXDocument.new() if fbx else GLTFDocument.new()
		var st: GLTFState = FBXState.new() if fbx else GLTFState.new()
		var key := "godot_fbx" if fbx else "godot_glb"
		var err := doc.append_from_file(p, st)
		if err != OK:
			out[key] = {"error": error_string(err)}
			continue
		var root := doc.generate_scene(st)
		var meshes := {}
		walk(root, Transform3D.IDENTITY, meshes)
		out[key] = {"meshes": meshes}
		root.free()
	var f := FileAccess.open(a[0], FileAccess.WRITE)
	f.store_string(JSON.stringify(out, " "))
	f.close()
	quit()

func walk(n: Node, xf: Transform3D, res: Dictionary):
	if n is Node3D:
		xf = xf * n.transform
	var m = n.mesh if n is MeshInstance3D or n is ImporterMeshInstance3D else null
	if m:
		if m is ImporterMesh:
			m = m.get_mesh()
		var box := AABB()
		var first := true
		var tris := 0
		for s in m.get_surface_count():
			var arr: Array = m.surface_get_arrays(s)
			for v in arr[Mesh.ARRAY_VERTEX]:
				var w: Vector3 = xf * v
				box = AABB(w, Vector3.ZERO) if first else box.expand(w)
				first = false
			tris += (arr[Mesh.ARRAY_INDEX].size() if arr[Mesh.ARRAY_INDEX] else arr[Mesh.ARRAY_VERTEX].size()) / 3
		var mt: BaseMaterial3D = m.surface_get_material(0)
		var mat = null
		if mt:
			var c := mt.albedo_color.srgb_to_linear()
			var e := mt.emission.srgb_to_linear() if mt.emission_enabled else Color.BLACK
			mat = {"name": mt.resource_name, "color": [c.r, c.g, c.b], "rough": mt.roughness, "metal": mt.metallic,
				"alpha": mt.albedo_color.a, "emis": [e.r, e.g, e.b], "emisStr": mt.emission_energy_multiplier, "emisTex": mt.emission_texture != null,
				"tons": mt.albedo_texture != null}
		res[String(n.name)] = {"min": [box.position.x, box.position.y, box.position.z], "max": [box.end.x, box.end.y, box.end.z],
			"tris": tris, "mat": mat, "parent": String(n.get_parent().name) if n.get_parent() else null}
	for c in n.get_children():
		walk(c, xf, res)
