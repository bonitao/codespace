def main [arg?] {
    if ($arg == null) {
        print "Hello from zigsay! No arguments provided."
    } else {
        print $"Hello from zigsay! Argument: ($arg)"
    }
}
