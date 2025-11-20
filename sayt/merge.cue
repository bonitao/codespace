package main

// The Input Schema expected from Nushell
input: [...{
    is_default: bool
    content: _
}]

// --- LOGIC: Recursive Defaultifier ---
// Recursively turns concrete values into CUE defaults (*val | _)
#ToDefaults: {
    in: _
    out: {
        // If it is a Struct (Map), recurse
        if (in & {...}) != _|_ {
            for k, v in in {
                (k): (#ToDefaults & { "in": v }).out
            }
        }
        // If it is a Leaf (int, string, list), wrap it
        // Note: This replaces Lists entirely.
        if (in & {...}) == _|_ {
            *in | _
        }
    }
}

// --- LOGIC: The Unifier ---
// Reduces the list of layers into a single object
#UnifyLayers: {
    layers: [...]

    // Iterative approach using comprehension embedding
    result: {
        for l in layers {
            if l.is_default {
                (#ToDefaults & { "in": l.content }).out
            }
            if !l.is_default {
                l.content
            }
        }
    }
}

// --- OUTPUT ---
// Calculate the final config
final: (#UnifyLayers & { "layers": input }).result

// We output 'final' as the root of the YAML
final
