
let input = 'foo ${BAR} baz'
let pattern = '${BAR}'
let replacement = 'REPLACED'
print ($input | str replace $pattern $replacement)
