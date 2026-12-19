extends SceneTree
# Lê as animações de um GLB como o editor do Godot lê. Uso: godot --headless -s anim.gd -- saida.json arquivo.glb tempo
func _init():
	var a := OS.get_cmdline_user_args()
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	var out := {}
	if doc.append_from_file(a[1], st) == OK:
		var root := doc.generate_scene(st)
		for pl in root.find_children("*", "AnimationPlayer", true, false):
			for nm in pl.get_animation_list():
				var an: Animation = pl.get_animation(nm)
				var tr := {}
				for i in an.get_track_count():
					var k := String(an.track_get_path(i)).get_file()
					if not tr.has(k): tr[k] = {}
					if an.track_get_type(i) == Animation.TYPE_ROTATION_3D:
						var q := an.rotation_track_interpolate(i, float(a[2]))
						tr[k]["q"] = [q.x, q.y, q.z, q.w]
					elif an.track_get_type(i) == Animation.TYPE_POSITION_3D:
						var p := an.position_track_interpolate(i, float(a[2]))
						tr[k]["p"] = [p.x, p.y, p.z]
				out[nm] = {"len": an.length, "loop": an.loop_mode, "tracks": tr}
		root.free()
	var f := FileAccess.open(a[0], FileAccess.WRITE)
	f.store_string(JSON.stringify(out))
	f.close()
	quit()
