const std = @import("std");

pub fn build(b: *std.Build) !void {
    const target = b.standardTargetOptions(.{});
    const optimize = b.standardOptimizeOption(.{});

    // Ensure scripts are copied to bundle dir
    // We used to have copy_step here but it was unused.

    // Actually, we need to copy to src/scripts_bundle BEFORE gen_step.
    // std.Build doesn't have a simple "copy folder to source" step because it's discouraged.
    // However, for this task, we can just read from "scripts/" and write the absolute paths or copy them in the Make step.

    // Let's modify WriteEmbeddedScriptsStep to read from "scripts/" and verify valid files.
    // And to solve "outside package path", we will generate the file with @embedFile using "scripts/..." relative to root? No, has to be relative to the source file.
    // The source file is src/embedded_scripts.zig.
    // So we need "../scripts/..." which failed.

    // The failure "embed of file outside package path" is strict.
    // The only way is to put files inside the package root (src/).
    // So we MUST copy files to src/scripts_bundle/ or similar.

    // I'll add a step to execute `cp -r` or similar via `SystemCommand`.

    // We need to clean up the destination first to avoid nesting (cp -r source dest -> dest/source if dest exists)
    // and to ensure stale files are removed.
    const rm_cmd = b.addSystemCommand(&[_][]const u8{ "rm", "-rf", "src/scripts_bundle" });
    const cp_cmd = b.addSystemCommand(&[_][]const u8{ "cp", "-r", "scripts", "src/scripts_bundle" });
    cp_cmd.step.dependOn(&rm_cmd.step);

    // Let's use a custom write step.
    const gen_step = WriteEmbeddedScriptsStep.create(b, "src/scripts_bundle", "src/embedded_scripts.zig");
    gen_step.step.dependOn(&cp_cmd.step);

    const exe = b.addExecutable(.{
        .name = "say",
        .root_source_file = b.path("src/main.zig"),
        .target = target,
        .optimize = optimize,
    });

    exe.step.dependOn(&gen_step.step);

    b.installArtifact(exe);
}

const WriteEmbeddedScriptsStep = struct {
    step: std.Build.Step,
    b: *std.Build,
    src_dir: []const u8,
    dest_path: []const u8,

    pub fn create(b: *std.Build, src_dir: []const u8, dest_path: []const u8) *WriteEmbeddedScriptsStep {
        const self = b.allocator.create(WriteEmbeddedScriptsStep) catch @panic("OOM");
        self.* = .{
            .step = std.Build.Step.init(.{
                .id = .custom,
                .name = "write_embedded_scripts",
                .owner = b,
                .makeFn = make,
            }),
            .b = b,
            .src_dir = src_dir,
            .dest_path = dest_path,
        };
        return self;
    }

    fn make(step: *std.Build.Step, _: std.Progress.Node) !void {
        const self: *WriteEmbeddedScriptsStep = @fieldParentPtr("step", step);

        var buffer = std.ArrayList(u8).init(self.b.allocator);
        defer buffer.deinit();

        try buffer.appendSlice("pub const scripts = .{\n");

        var dir = try std.fs.cwd().openDir(self.src_dir, .{ .iterate = true });
        defer dir.close();

        var it = dir.iterate();
        while (try it.next()) |entry| {
            if (entry.kind == .file) {
                // We use scripts_bundle inside src/ so relative path is just "scripts_bundle/filename" relative to src/.
                // src/embedded_scripts.zig is in src/.
                // So path should be "scripts_bundle/filename".
                try buffer.writer().print("    .@\"{s}\" = @embedFile(\"scripts_bundle/{s}\"),\n", .{ entry.name, entry.name });
            }
        }
        try buffer.appendSlice("};\n");

        try std.fs.cwd().writeFile(.{ .sub_path = self.dest_path, .data = buffer.items });
    }
};
