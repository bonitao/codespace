const std = @import("std");
const builtin = @import("builtin");
const fs = std.fs;
const io = std.io;
const process = std.process;
const mem = std.mem;
const embedded = @import("embedded_scripts.zig");

const MISE_VERSION = "2025.10.2";

pub fn main() !void {
    var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
    defer arena.deinit();
    const allocator = arena.allocator();

    // Determine paths
    const home = std.posix.getenv("HOME") orelse ".";
    const say_root = try fs.path.join(allocator, &[_][]const u8{ home, ".local", "share", "say" });
    const bin_dir = try fs.path.join(allocator, &[_][]const u8{ say_root, "bin" });
    const scripts_dir = try fs.path.join(allocator, &[_][]const u8{ say_root, "scripts" });
    const mise_path = try fs.path.join(allocator, &[_][]const u8{ bin_dir, "mise" });

    // Ensure directories exist
    try fs.cwd().makePath(bin_dir);
    try fs.cwd().makePath(scripts_dir);

    // Install mise if needed
    if (!try fileExists(mise_path)) {
        try downloadMise(allocator, mise_path);
        try makeExecutable(mise_path);
    }

    // Install/Update scripts from bundled directory
    inline for (std.meta.fields(@TypeOf(embedded.scripts))) |field| {
        const filename = field.name;
        const content = @field(embedded.scripts, filename);
        const file_path = try fs.path.join(allocator, &[_][]const u8{ scripts_dir, filename });

        const file = try fs.createFileAbsolute(file_path, .{});
        defer file.close();
        try file.writeAll(content);
    }

    // Prepare arguments for exec
    const args = try process.argsAlloc(allocator);

    // We assume the main entry point is "say.nu"
    const say_nu_path = try fs.path.join(allocator, &[_][]const u8{ scripts_dir, "say.nu" });

    // Command: mise x github:nushell/nushell@0.107.0 -- nu say.nu "$@"
    var exec_args = std.ArrayList([]const u8).init(allocator);
    defer exec_args.deinit();

    try exec_args.append(mise_path);
    try exec_args.append("x");
    try exec_args.append("github:nushell/nushell@0.107.0");
    try exec_args.append("--");
    try exec_args.append("nu");
    try exec_args.append(say_nu_path);

    // Append user arguments (skip argv[0])
    for (args[1..]) |arg| {
        try exec_args.append(arg);
    }

    const argv = try exec_args.toOwnedSlice();

    return process.execv(allocator, argv);
}

fn fileExists(path: []const u8) !bool {
    fs.accessAbsolute(path, .{}) catch |err| {
        if (err == error.FileNotFound) return false;
        return err;
    };
    return true;
}

fn getMiseUrl(allocator: std.mem.Allocator) ![]const u8 {
    const arch = switch (builtin.cpu.arch) {
        .x86_64 => "x64",
        .aarch64 => "arm64",
        else => @compileError("Unsupported architecture"),
    };

    const os = switch (builtin.os.tag) {
        .linux => "linux",
        .macos => "macos",
        else => @compileError("Unsupported OS"),
    };

    const libc = if (builtin.os.tag == .linux) "-musl" else "";

    return std.fmt.allocPrint(allocator, "https://github.com/jdx/mise/releases/download/v{s}/mise-v{s}-{s}-{s}{s}", .{
        MISE_VERSION,
        MISE_VERSION,
        os,
        arch,
        libc,
    });
}

fn downloadMise(allocator: std.mem.Allocator, path: []const u8) !void {
    var url = try getMiseUrl(allocator);
    var redirects: usize = 0;
    const max_redirects = 5;

    var client = std.http.Client{ .allocator = allocator };
    defer client.deinit();

    while (redirects < max_redirects) {
        // std.debug.print("Downloading from: {s}\n", .{url});
        const uri = try std.Uri.parse(url);

        var buf: [16384]u8 = undefined;
        var req = try client.open(.GET, uri, .{ .server_header_buffer = &buf });
        defer req.deinit();

        try req.send();
        try req.wait();

        if (req.response.status == .moved_permanently or req.response.status == .found or req.response.status == .see_other or req.response.status == .temporary_redirect or req.response.status == .permanent_redirect) {
            if (req.response.location) |loc| {
                url = try allocator.dupe(u8, loc); // Use dupe to ensure we own the string for next iteration if needed
                redirects += 1;
                continue;
            } else {
                 return error.RedirectMissingLocation;
            }
        }

        if (req.response.status != .ok) {
            std.debug.print("Failed to download mise from {s}: status {d}\n", .{ url, req.response.status });
            return error.DownloadFailed;
        }

        const file = try fs.createFileAbsolute(path, .{});
        defer file.close();

        var reader = req.reader();
        var writer = file.writer();
        var buffer: [8192]u8 = undefined;

        while (true) {
            const n = try reader.read(&buffer);
            if (n == 0) break;
            try writer.writeAll(buffer[0..n]);
        }

        return;
    }

    return error.TooManyRedirects;
}

fn makeExecutable(path: []const u8) !void {
    const file = try fs.openFileAbsolute(path, .{});
    defer file.close();
    try file.chmod(0o755);
}
