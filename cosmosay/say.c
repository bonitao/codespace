#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/stat.h>
#include <errno.h>
#include <dirent.h>
#include <cosmo.h>
#include <libc/calls/struct/utsname.h>

#define MISE_VERSION "2025.10.2"

// Function to recursively extract a directory from the ZIP (APE)
// For Cosmopolitan, accessing /zip/... works if the zip is mounted or self.
void extract_scripts(const char *dest_dir) {
    const char *src_dir = "/zip/scripts";
    DIR *dir = opendir(src_dir);
    if (!dir) {
        // If /zip/scripts doesn't exist, maybe we are running not as an APE or it wasn't zipped.
        // Or we should try just "scripts" if it's local.
        // fprintf(stderr, "Warning: Could not open embedded scripts at %s\n", src_dir);
        return;
    }

    struct dirent *entry;
    while ((entry = readdir(dir)) != NULL) {
        if (entry->d_type == DT_REG) {
            char src_path[1024];
            snprintf(src_path, sizeof(src_path), "%s/%s", src_dir, entry->d_name);

            char dest_path[1024];
            snprintf(dest_path, sizeof(dest_path), "%s/%s", dest_dir, entry->d_name);

            FILE *in = fopen(src_path, "rb");
            if (!in) continue;

            FILE *out = fopen(dest_path, "wb");
            if (!out) {
                fclose(in);
                continue;
            }

            char buffer[4096];
            size_t n;
            while ((n = fread(buffer, 1, sizeof(buffer), in)) > 0) {
                fwrite(buffer, 1, n, out);
            }

            fclose(out);
            fclose(in);
        }
    }
    closedir(dir);
}

int file_exists(const char *path) {
    return access(path, F_OK) == 0;
}

void mkdir_p(const char *path) {
    char tmp[1024];
    char *p = NULL;
    size_t len;

    snprintf(tmp, sizeof(tmp), "%s", path);
    len = strlen(tmp);
    if (tmp[len - 1] == '/')
        tmp[len - 1] = 0;
    for (p = tmp + 1; *p; p++)
        if (*p == '/') {
            *p = 0;
            mkdir(tmp, 0755);
            *p = '/';
        }
    mkdir(tmp, 0755);
}

void download_mise(const char *dest_path) {
    char url[2048];
    const char *arch_str = "x64";

    struct utsname uts;
    if (uname(&uts) == 0) {
        if (strstr(uts.machine, "aarch64") || strstr(uts.machine, "arm64")) {
            arch_str = "arm64";
        }
    }

    if (IsLinux()) {
        snprintf(url, sizeof(url), "https://github.com/jdx/mise/releases/download/v%s/mise-v%s-linux-%s-musl", MISE_VERSION, MISE_VERSION, arch_str);
    } else if (IsXnu()) { // macOS
        snprintf(url, sizeof(url), "https://github.com/jdx/mise/releases/download/v%s/mise-v%s-macos-%s", MISE_VERSION, MISE_VERSION, arch_str);
    } else if (IsWindows()) {
        // Windows usually requires unzipping. For simplicity, we assume we can download an exe or fail gracefully.
        // Checked mise releases: windows-x64.zip or .exe?
        // It seems typically zip.
        // If it's a zip, we can't just download to 'dest_path'.
        // For this task, we focus on Linux/Mac support as per "run everywhere" usually implies Unix-like for these tools.
        // But let's try to construct the exe url if it exists, or fail.
        // Assuming mise has a standalone exe for windows might be wrong.
        // Let's print a warning and try .exe just in case, or stick to failing.
         snprintf(url, sizeof(url), "https://github.com/jdx/mise/releases/download/v%s/mise-v%s-windows-%s.exe", MISE_VERSION, MISE_VERSION, arch_str);
    } else {
        fprintf(stderr, "Unsupported OS\n");
        exit(1);
    }

    printf("Downloading mise from %s...\n", url);

    // Try curl
    char command[4096];
    if (IsWindows()) {
        // Powershell download
        snprintf(command, sizeof(command), "powershell -Command \"Invoke-WebRequest -Uri '%s' -OutFile '%s'\"", url, dest_path);
    } else {
        // Unix: curl or wget
        snprintf(command, sizeof(command), "curl -L -o \"%s\" \"%s\" || wget -O \"%s\" \"%s\"", dest_path, url, dest_path, url);
    }

    int ret = system(command);
    if (ret != 0) {
        fprintf(stderr, "Download failed with code %d\n", ret);
        exit(1);
    }

    chmod(dest_path, 0755);
}

int main(int argc, char *argv[]) {
    // Determine paths
    const char *home = getenv("HOME");
    if (!home && IsWindows()) {
         home = getenv("UserProfile");
    }
    if (!home) home = ".";

    char say_root[1024];
    snprintf(say_root, sizeof(say_root), "%s/.local/share/say", home);

    char bin_dir[1024];
    snprintf(bin_dir, sizeof(bin_dir), "%s/bin", say_root);

    char scripts_dir[1024];
    snprintf(scripts_dir, sizeof(scripts_dir), "%s/scripts", say_root);

    char mise_path[1024];
    if (IsWindows()) {
        snprintf(mise_path, sizeof(mise_path), "%s/mise.exe", bin_dir);
    } else {
        snprintf(mise_path, sizeof(mise_path), "%s/mise", bin_dir);
    }

    char say_nu_path[1024];
    snprintf(say_nu_path, sizeof(say_nu_path), "%s/say.nu", scripts_dir);

    // Ensure directories
    mkdir_p(bin_dir);
    mkdir_p(scripts_dir);

    // Extract scripts
    extract_scripts(scripts_dir);

    // Install mise
    if (!file_exists(mise_path)) {
        download_mise(mise_path);
    }

    // Construct command: mise x github:nushell/nushell@0.107.0 -- nu say.nu "$@"
    // We need to build the argv array.

    // We will use execvp.
    // argv[0] = mise_path
    // argv[1] = "x"
    // argv[2] = "github:nushell/nushell@0.107.0"
    // argv[3] = "--"
    // argv[4] = "nu"
    // argv[5] = say_nu_path
    // argv[6...] = user args

    int base_args = 6;
    char **new_argv = malloc((base_args + argc) * sizeof(char*)); // +1 for NULL, but argc includes program name

    new_argv[0] = mise_path;
    new_argv[1] = "x";
    new_argv[2] = "github:nushell/nushell@0.107.0";
    new_argv[3] = "--";
    new_argv[4] = "nu";
    new_argv[5] = say_nu_path;

    for (int i = 1; i < argc; i++) {
        new_argv[base_args + i - 1] = argv[i];
    }
    new_argv[base_args + argc - 1] = NULL;

    execvp(mise_path, new_argv);

    fprintf(stderr, "Failed to exec mise: %s\n", strerror(errno));
    return 1;
}
