#!/usr/bin/env nu

# --- PART 1: INTERPOLATION LOGIC ---
def interpolate-env [content: string, config_dir: string] {
    mut final_text = $content

    # Parse regex for ${VAR} or ${VAR:-default}
    # We use a simple regex that assumes no nested brackets for simplicity
    # Corrected regex from provided truncated code
    let matches = ($content | parse --regex '\$\{(?P<full>(?P<inner>[^}]+))\}')

    for row in ($matches | uniq) {
        let token_inner = $row.inner
        let token_full = $"${($token_inner)}"

        # Split for defaults: VAR:-default
        let parts = ($token_inner | split row ':-' -n 2)
        let var_name = ($parts | first)
        let default_val = (if ($parts | length) > 1 { $parts | last } else { null })

        # Resolve logic
        let resolved = if $var_name == "CONFIG_DIR" {
            $config_dir
        } else if ($var_name in $env) {
            $env | get $var_name
        } else if $default_val != null {
            $default_val
        } else {
            # Optional: Panic if missing. For now, leave distinct marker or error.
            error make { msg: $"Missing Env Var: ($var_name)" }
        }

        # Replace in text (literal string replacement)
        $final_text = ($final_text | str replace --all $token_full $resolved)
    }

    $final_text
}

# --- PART 2: RECURSIVE LOADER ---
def load-layers [file_path: string] {
    let abs_path = ($file_path | path expand)
    let config_dir = ($abs_path | path dirname)

    if not ($abs_path | path exists) {
        error make { msg: $"File not found: ($abs_path)" }
    }

    # 1. Read & Interpolate
    let raw = (open --raw $abs_path | into string) # Force read as text
    let content_str = (interpolate-env $raw $config_dir)
    # print $"DEBUG: content for ($abs_path):\n($content_str)"
    let data = ($content_str | from yaml)

    mut layers = []

    # 2. Process Includes (PREPEND as Defaults)
    if ("include" in $data) {
        # Resolve path relative to THIS config_dir
        # Nushell path expand lacks --base, so we join manually
        let inc_path = ([$config_dir $data.include] | path join | path expand)
        # Recurse!
        $layers = ($layers | append (load-layers $inc_path))
    }

    # 3. Process Current File (Concrete but check if it acts as default later)
    # Remove keywords so they don't appear in final config
    let clean_data = ($data | reject -i include override recurse)

    # We tag it. If it came from an 'include' call up the stack,
    # the parent logic handles the weakness.
    # Here we just return the raw data block.
    # However, for the `merge.cue` logic, we need to know if *this specific file*
    # was loaded via an 'include' or is the 'main' file.
    # The simpler strategy: The CUE script treats specific list items as defaults.

    # Logic: The `load-layers` returns a flat list.
    # Inside this function, `include` returns a list.
    # We want: [ ...IncludedLayers, CurrentFile, ...OverrideLayers ]

    # We explicitly mark the *Include* results as 'is_default: true'
    # But wait, the included file might have its own overrides.
    # Simplified Strategy: "Everything coming from 'include' is a default."

    # Let's adjust the return type. We return a list of objects:
    # { is_default: bool, content: any }

    # Fix Includes (recursive result needs to be marked as default if not already?)
    # Actually, if A includes B. B is default relative to A.
    # If B includes C. C is default relative to B.
    # So C is default relative to A.
    # So ALL layers from 'include' branch are defaults.

    # Map over the included layers to enforce is_default = true
    mut inc_layers = []
    if ("include" in $data) {
        let p = ([$config_dir $data.include] | path join | path expand)
        $inc_layers = (load-layers $p | each {|l| {is_default: true, content: $l.content} })
    }

    # Current Layer (Initially Concrete)
    let current_layer = [{is_default: false, content: $clean_data}]

    # Override Layer (Recursively Concrete)
    mut ovr_layers = []
    if ("override" in $data) {
        let p = ([$config_dir $data.override] | path join | path expand)
        # Overrides remain concrete
        $ovr_layers = (load-layers $p)
    }

    # 4. Process Recurse (Side Effects only)
    if ("recurse" in $data) {
        let rec_path = ([$config_dir $data.recurse] | path join | path expand)
        print $"(ansi cyan)Recursing into batch: ($rec_path)(ansi reset)"
        # Isolate environment for the cd
        do {
            cd ($rec_path | path dirname)
            # In a real app, you might call 'main' here.
            # For this demo, we just print.
            print $"(ansi yellow)>> Executing nested context in ($env.PWD)(ansi reset)"
        }
    }

    # Flatten return
    $inc_layers | append $current_layer | append $ovr_layers
}

# --- PART 3: MAIN ENTRYPOINT ---
def main [config_file: path] {
    # 1. Load all layers into a flat JSON list
    let stack = (load-layers $config_file)

    # 2. Convert to JSON for CUE
    # Wrap in { input: ... } to match merge.cue structure
    let json_payload = ({ input: $stack } | to json)

    # 3. Pipe to CUE
    # We pass the JSON string into CUE's stdin
    # We use 'cue export' to see the final result

    $json_payload | cue export merge.cue - --out yaml -e final
}
