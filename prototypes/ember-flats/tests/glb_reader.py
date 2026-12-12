"""Small binary glTF reader shared by the structural and Blender import gates."""
import json
import struct


def glb(path):
    raw = path.read_bytes()
    assert struct.unpack_from('<4sII', raw) == (b'glTF', 2, len(raw))
    size, tag = struct.unpack_from('<I4s', raw, 12)
    assert tag == b'JSON'
    payload = json.loads(raw[20:20 + size])
    header = 20 + size
    length, tag = struct.unpack_from('<I4s', raw, header)
    assert tag == b'BIN\0' and length == len(raw) - header - 8
    return payload, raw[header + 8:]


def values(doc, binary, index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    shape = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[acc['type']]
    fmt = '<' + str(shape) + {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}[acc['componentType']]
    size = struct.calcsize(fmt)
    stride = view.get('byteStride', size)
    assert acc.get('byteOffset', 0) + (acc['count'] - 1) * stride + size <= view['byteLength']
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return [struct.unpack_from(fmt, binary, start + i * stride) for i in range(acc['count'])]
