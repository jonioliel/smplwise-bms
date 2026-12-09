#!/usr/bin/env python3
"""Run ONE command inside an unprivileged Linux sandbox (WISKEY-HA-ACCEPT-2600). stdlib only, no root, no user namespaces.

Why not bubblewrap / unshare / systemd ProtectHome= in the user manager: Ubuntu 24.04 sets
kernel.apparmor_restrict_unprivileged_userns=1, so an unprivileged process cannot build mount namespaces. Landlock and seccomp
need no namespace and no privilege, and every child inherits them; nothing can lift them again.

What the sandbox applies, in this order, and then execve()s the command:
  1. RLIMIT_CORE = 0 (no core files with secrets in them).
  2. PR_SET_NO_NEW_PRIVS: setuid binaries (sudo, su, pkexec) cannot raise privileges any more.
  3. seccomp filter: socket(AF_UNIX, ...) -> EACCES (no docker.sock, no systemd/D-Bus user bus, no ssh-agent, no abstract
     sockets; socketpair() stays allowed, asyncio needs it), io_uring_* -> EPERM (io_uring could bypass the socket filter),
     x32 system calls -> EPERM, a foreign audit architecture -> the process is killed.
  4. Landlock (ABI 1..5): a FILESYSTEM ALLOW-LIST. Only --ro paths (read + execute) and --rw paths (everything) are
     reachable; every other path (the home directory with the Arx checkouts, the gate, ~/.ssh, secrets) is EACCES.
     With --net no-low-ports (ABI >= 4) a TCP connect() is allowed only to ports 1024..65535: no HTTP(S)/SSH/git egress.
     Port-based only - Landlock cannot tell localhost from the LAN (see the doc, "Residual gaps").

usage:
  sandbox_exec.py [--ro PATH]... [--rw PATH]... [--net any|no-low-ports] [--env K=V]... [--chdir DIR] -- CMD [ARG...]
  sandbox_exec.py --probe --rw DIR --deny DIR     # prints a JSON self-check (a forked child tries what must fail)

The environment of CMD is exactly the --env pairs (nothing is inherited). Exit codes: CMD's own, 120 = sandbox could not be
applied (never runs CMD unsandboxed), 64 = usage.
"""
import argparse
import ctypes
import errno
import json
import os
import platform
import socket
import struct
import sys

# --- Landlock -------------------------------------------------------------------------------------------------------------
NR = {"x86_64": {"create": 444, "add": 445, "restrict": 446, "socket": 41, "io_uring": (425, 426, 427),
                 "audit_arch": 0xC000003E, "x32": True},
      "aarch64": {"create": 444, "add": 445, "restrict": 446, "socket": 198, "io_uring": (425, 426, 427),
                  "audit_arch": 0xC00000B7, "x32": False}}

FS_EXECUTE, FS_WRITE_FILE, FS_READ_FILE, FS_READ_DIR = 1 << 0, 1 << 1, 1 << 2, 1 << 3
FS_REMOVE_DIR, FS_REMOVE_FILE, FS_MAKE_CHAR, FS_MAKE_DIR = 1 << 4, 1 << 5, 1 << 6, 1 << 7
FS_MAKE_REG, FS_MAKE_SOCK, FS_MAKE_FIFO, FS_MAKE_BLOCK = 1 << 8, 1 << 9, 1 << 10, 1 << 11
FS_MAKE_SYM, FS_REFER, FS_TRUNCATE, FS_IOCTL_DEV = 1 << 12, 1 << 13, 1 << 14, 1 << 15
NET_BIND_TCP, NET_CONNECT_TCP = 1 << 0, 1 << 1
RULE_PATH_BENEATH, RULE_NET_PORT = 1, 2
FILE_ONLY = FS_EXECUTE | FS_WRITE_FILE | FS_READ_FILE | FS_TRUNCATE | FS_IOCTL_DEV
RO = FS_EXECUTE | FS_READ_FILE | FS_READ_DIR

# Read-only system paths every Python / git / bash / ffmpeg run needs. Missing ones are skipped.
DEFAULT_RO = ["/usr", "/bin", "/sbin", "/lib", "/lib32", "/lib64", "/libx32", "/etc", "/opt", "/proc", "/sys",
              "/run/systemd/resolve", "/dev"]
# Device files a test run may open for writing.
DEFAULT_DEV_RW = ["/dev/null", "/dev/zero", "/dev/full", "/dev/random", "/dev/urandom", "/dev/tty", "/dev/shm", "/dev/pts"]

_libc = None


def _lib():
    global _libc
    if _libc is None:
        _libc = ctypes.CDLL(None, use_errno=True)
        _libc.syscall.restype = ctypes.c_long
        _libc.prctl.restype = ctypes.c_int
        _libc.prctl.argtypes = [ctypes.c_int, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_ulong]
    return _libc


def _arch():
    a = NR.get(platform.machine())
    if a is None:
        raise OSError(errno.ENOSYS, f"unsupported architecture {platform.machine()}")
    return a


def _syscall(nr, *args):
    r = _lib().syscall(ctypes.c_long(nr), *args)
    if r < 0:
        e = ctypes.get_errno()
        raise OSError(e, os.strerror(e))
    return r


def landlock_abi():
    """0 when Landlock is missing or disabled, else the ABI version."""
    if sys.platform != "linux":
        return 0
    try:
        return int(_syscall(_arch()["create"], ctypes.c_void_p(None), ctypes.c_size_t(0), ctypes.c_uint32(1)))
    except OSError:
        return 0


def handled_fs(abi):
    mask = (1 << 13) - 1          # ABI 1: bits 0..12
    if abi >= 2:
        mask |= FS_REFER
    if abi >= 3:
        mask |= FS_TRUNCATE
    if abi >= 5:
        mask |= FS_IOCTL_DEV
    return mask


def apply_landlock(ro, rw, dev_rw, net_mode, abi):
    a = _arch()
    fs = handled_fs(abi)
    net = NET_CONNECT_TCP if (net_mode == "no-low-ports") else 0
    if net and abi < 4:
        raise OSError(errno.ENOTSUP, "--net no-low-ports needs Landlock ABI >= 4 (Linux 6.7)")
    attr = struct.pack("<QQ", fs, net) if abi >= 4 else struct.pack("<Q", fs)
    buf = ctypes.create_string_buffer(attr, len(attr))
    rfd = _syscall(a["create"], ctypes.cast(buf, ctypes.c_void_p), ctypes.c_size_t(len(attr)), ctypes.c_uint32(0))
    applied = []

    def add_path(path, access, must_exist):
        try:
            fd = os.open(path, os.O_PATH | os.O_CLOEXEC)
        except FileNotFoundError:
            if must_exist:
                raise
            return
        try:
            allowed = access & fs
            if not os.path.isdir(path):
                allowed &= FILE_ONLY
            rule = struct.pack("<Qi", allowed, fd)   # struct landlock_path_beneath_attr is packed: 12 bytes
            rb = ctypes.create_string_buffer(rule, len(rule))
            _syscall(a["add"], ctypes.c_int(rfd), ctypes.c_int(RULE_PATH_BENEATH), ctypes.cast(rb, ctypes.c_void_p),
                     ctypes.c_uint32(0))
            applied.append(path)
        finally:
            os.close(fd)

    for p in ro:
        add_path(p, RO, must_exist=p not in DEFAULT_RO)
    for p in dev_rw:
        add_path(p, RO | FS_WRITE_FILE | FS_TRUNCATE | FS_IOCTL_DEV | (fs if os.path.isdir(p) else 0), must_exist=False)
    for p in rw:
        add_path(p, fs, must_exist=True)
    if net:
        for port in range(1024, 65536):
            rule = struct.pack("<QQ", NET_CONNECT_TCP, port)
            rb = ctypes.create_string_buffer(rule, len(rule))
            _syscall(a["add"], ctypes.c_int(rfd), ctypes.c_int(RULE_NET_PORT), ctypes.cast(rb, ctypes.c_void_p),
                     ctypes.c_uint32(0))
    _syscall(a["restrict"], ctypes.c_int(rfd), ctypes.c_uint32(0))
    os.close(rfd)
    return applied


# --- seccomp ----------------------------------------------------------------------------------------------------------------
class _SockFilter(ctypes.Structure):
    _fields_ = [("code", ctypes.c_ushort), ("jt", ctypes.c_ubyte), ("jf", ctypes.c_ubyte), ("k", ctypes.c_uint32)]


class _SockFprog(ctypes.Structure):
    _fields_ = [("len", ctypes.c_ushort), ("filter", ctypes.POINTER(_SockFilter))]


LD_W_ABS, JEQ_K, JGE_K, RET_K = 0x20, 0x15, 0x35, 0x06
RET_ALLOW, RET_KILL_PROCESS = 0x7FFF0000, 0x80000000
RET_ERRNO = 0x00050000


def seccomp_program():
    """BPF: wrong arch -> kill; x32 -> EPERM; io_uring_* -> EPERM; socket(AF_UNIX, ...) -> EACCES; else allow."""
    a = _arch()
    eperm, eacces = RET_ERRNO | errno.EPERM, RET_ERRNO | errno.EACCES
    prog = []
    # 0: arch check
    prog.append((LD_W_ABS, 0, 0, 4))
    body = []
    body.append((LD_W_ABS, 0, 0, 0))                     # nr
    if a["x32"]:
        body.append(("JGE", 0x40000000, "EPERM", None))
    for n in a["io_uring"]:
        body.append(("JEQ", n, "EPERM", None))
    body.append(("JEQ", a["socket"], None, "ALLOW"))     # not socket -> allow
    body.append((LD_W_ABS, 0, 0, 16))                    # args[0] low 32 bits (little endian)
    body.append(("JEQ", 1, "EACCES", "ALLOW"))      # 1 = AF_UNIX on Linux
    tail = {"ALLOW": (RET_K, 0, 0, RET_ALLOW), "EPERM": (RET_K, 0, 0, eperm), "EACCES": (RET_K, 0, 0, eacces),
            "KILL": (RET_K, 0, 0, RET_KILL_PROCESS)}
    order = ["ALLOW", "EPERM", "EACCES", "KILL"]
    # layout: [arch load][arch jeq][body...][ALLOW][EPERM][EACCES][KILL]
    n_body = len(body)
    base = 2                                             # index of first body instruction
    label_at = {name: base + n_body + i for i, name in enumerate(order)}
    out = [prog[0]]
    # arch jeq at index 1: match -> next (body), else KILL
    out.append((JEQ_K, 0, label_at["KILL"] - 2, a["audit_arch"]))
    for i, ins in enumerate(body):
        idx = base + i
        if ins[0] == LD_W_ABS:
            out.append(ins)
            continue
        op, k, jt, jf = ins
        code = JEQ_K if op == "JEQ" else JGE_K
        t = 0 if jt is None else label_at[jt] - idx - 1
        f = 0 if jf is None else label_at[jf] - idx - 1
        out.append((code, t, f, k))
    for name in order:
        out.append(tail[name])
    for c, t, f, k in out:
        if not (0 <= t < 256 and 0 <= f < 256):
            raise ValueError("BPF jump out of range")
    return out


def apply_seccomp():
    prog = seccomp_program()
    arr = (_SockFilter * len(prog))(*[_SockFilter(c, t, f, k) for c, t, f, k in prog])
    fprog = _SockFprog(len(prog), ctypes.cast(arr, ctypes.POINTER(_SockFilter)))
    PR_SET_SECCOMP, SECCOMP_MODE_FILTER = 22, 2
    if _lib().prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, ctypes.addressof(fprog), 0, 0) != 0:
        e = ctypes.get_errno()
        raise OSError(e, "seccomp: " + os.strerror(e))


def no_new_privs():
    if _lib().prctl(38, 1, 0, 0, 0) != 0:       # PR_SET_NO_NEW_PRIVS
        e = ctypes.get_errno()
        raise OSError(e, "no_new_privs: " + os.strerror(e))


def enter(ro, rw, net_mode, dev_rw=None):
    """Apply every layer to the CURRENT process. Irreversible."""
    abi = landlock_abi()
    if abi < 1:
        raise OSError(errno.ENOTSUP, "Landlock is not available (kernel or LSM list)")
    import resource          # POSIX only; imported here so the module loads on Windows for the self-test
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    no_new_privs()
    apply_seccomp()
    applied = apply_landlock(list(DEFAULT_RO) + list(ro), list(rw), DEFAULT_DEV_RW if dev_rw is None else dev_rw,
                             net_mode, abi)
    return {"landlock_abi": abi, "paths": applied}


# --- probe ------------------------------------------------------------------------------------------------------------------
def probe(rw, deny):
    """Fork a child, sandbox it, try what must fail and what must work. Returns a dict; never raises."""
    out = {"platform": sys.platform, "landlock_abi": landlock_abi()}
    if sys.platform != "linux":
        out["ok"] = False
        out["error"] = "not Linux"
        return out
    r, w = os.pipe()
    pid = os.fork()
    if pid == 0:
        os.close(r)
        res = {}
        try:
            info = enter([], [rw], "no-low-ports")
            res["entered"] = True
            res["landlock_abi"] = info["landlock_abi"]
            try:
                os.listdir(deny)
                res["deny_listdir"] = "ALLOWED"
            except PermissionError:
                res["deny_listdir"] = "denied"
            try:
                p = os.path.join(rw, ".probe")
                with open(p, "w") as fh:
                    fh.write("x")
                os.unlink(p)
                res["rw_write"] = "ok"
            except OSError as e:
                res["rw_write"] = f"FAILED {e}"
            try:
                socket.socket(socket.AF_UNIX, socket.SOCK_STREAM).close()
                res["af_unix_socket"] = "ALLOWED"
            except PermissionError:
                res["af_unix_socket"] = "denied"
            try:
                a, b = socket.socketpair()
                a.close()
                b.close()
                res["socketpair"] = "ok"
            except OSError as e:
                res["socketpair"] = f"FAILED {e}"
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                s.settimeout(2)
                s.connect(("127.0.0.1", 443))
                res["tcp_443"] = "ALLOWED"
            except PermissionError:
                res["tcp_443"] = "denied"
            except OSError as e:
                res["tcp_443"] = f"ALLOWED (connect error {e.errno})"
            res["no_new_privs"] = open("/proc/self/status").read().split("NoNewPrivs:")[1].split()[0]
        except Exception as e:  # noqa: BLE001 - reported to the parent
            res["error"] = f"{type(e).__name__}: {e}"
        os.write(w, json.dumps(res).encode())
        os._exit(0)
    os.close(w)
    data = b""
    while True:
        chunk = os.read(r, 65536)
        if not chunk:
            break
        data += chunk
    os.close(r)
    os.waitpid(pid, 0)
    try:
        out.update(json.loads(data.decode() or "{}"))
    except ValueError:
        out["error"] = "child sent no result"
    out["ok"] = (out.get("entered") is True and out.get("deny_listdir") == "denied" and out.get("rw_write") == "ok"
                 and out.get("af_unix_socket") == "denied" and out.get("socketpair") == "ok"
                 and out.get("tcp_443") == "denied" and out.get("no_new_privs") == "1")
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--ro", action="append", default=[])
    ap.add_argument("--rw", action="append", default=[])
    ap.add_argument("--net", choices=["any", "no-low-ports"], default="no-low-ports")
    ap.add_argument("--env", action="append", default=[])
    ap.add_argument("--chdir")
    ap.add_argument("--probe", action="store_true")
    ap.add_argument("--deny")
    ap.add_argument("cmd", nargs=argparse.REMAINDER)
    a = ap.parse_args(argv)
    if a.probe:
        if not a.rw or not a.deny:
            print("--probe needs --rw DIR and --deny DIR", file=sys.stderr)
            return 64
        res = probe(a.rw[0], a.deny)
        print(json.dumps(res, sort_keys=True))
        return 0 if res.get("ok") else 1
    cmd = a.cmd[1:] if a.cmd and a.cmd[0] == "--" else a.cmd
    if not cmd:
        print("no command", file=sys.stderr)
        return 64
    env = {}
    for kv in a.env:
        if "=" not in kv:
            print(f"bad --env {kv!r}", file=sys.stderr)
            return 64
        k, v = kv.split("=", 1)
        env[k] = v
    try:
        info = enter(a.ro, a.rw, a.net)
    except Exception as e:  # noqa: BLE001
        print(f"sandbox_exec: cannot apply the sandbox, command NOT run: {type(e).__name__}: {e}", file=sys.stderr)
        return 120
    print(f"sandbox_exec: landlock ABI {info['landlock_abi']}, net={a.net}, rw={a.rw}, "
          f"seccomp(no AF_UNIX socket, no io_uring), no_new_privs", file=sys.stderr, flush=True)
    if a.chdir:
        os.chdir(a.chdir)
    try:
        os.execvpe(cmd[0], cmd, env)
    except OSError as e:
        print(f"sandbox_exec: exec failed: {e}", file=sys.stderr)
        return 127


if __name__ == "__main__":
    sys.exit(main())
