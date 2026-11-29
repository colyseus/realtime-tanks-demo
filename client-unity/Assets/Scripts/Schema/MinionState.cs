// 
// THIS FILE HAS BEEN GENERATED AUTOMATICALLY
// DO NOT CHANGE IT MANUALLY UNLESS YOU KNOW WHAT YOU'RE DOING
// 
// GENERATED USING @colyseus/schema 4.0.19
// 

using Colyseus.Schema;
#if UNITY_5_3_OR_NEWER
using UnityEngine.Scripting;
#endif

public partial class MinionState : Schema {
#if UNITY_5_3_OR_NEWER
[Preserve]
#endif
public MinionState() { }
	[Type(0, "uint8")]
	public byte team = default(byte);

	[Type(1, "float32")]
	public float x = default(float);

	[Type(2, "float32")]
	public float y = default(float);

	[Type(3, "uint8")]
	public byte maxHp = default(byte);

	[Type(4, "uint8")]
	public byte hp = default(byte);

	[Type(5, "uint8")]
	public byte attacks = default(byte);
}

