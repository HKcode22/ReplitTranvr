#!/usr/bin/env python3
"""Bound one original Linux process; never signal a process group or retry."""
import hashlib
import json
import os
import select
import signal
import stat
import sys
import time


def require(value, reason):
    if not value:
        raise RuntimeError(reason)


def emit(value):
    print(json.dumps(value, separators=(",", ":")), flush=True)


def receive(timeout=30):
    require(bool(select.select([sys.stdin], [], [], timeout)[0]), "CONTROL_TIMEOUT")
    line = sys.stdin.readline()
    require(bool(line) and len(line) <= 16384, "CONTROL_DISCONNECTED")
    return json.loads(line)


def process_identity(pid):
    root = "/proc/" + str(pid)
    raw = open(root + "/stat", encoding="utf-8").read()
    fields = raw[raw.rfind(") ") + 2:].split()
    argv = open(root + "/cmdline", "rb").read().decode().rstrip("\0").split("\0")
    return {"uid": os.stat(root).st_uid, "startToken": fields[19], "state": fields[0], "argv": argv}


def capabilities():
    require(hasattr(os, "pidfd_open") and hasattr(signal, "pidfd_send_signal"), "PIDFD_UNAVAILABLE")
    fd = os.pidfd_open(os.getpid(), 0)
    try:
        signal.pidfd_send_signal(fd, 0, None, 0)
    finally:
        os.close(fd)


def run():
    capabilities()
    if sys.argv[1:] == ["--capabilities"]:
        emit({"status": "PIDFD_CAPABILITY_VERIFIED", "processSignals": 0})
        return
    require(not sys.argv[1:], "ARGUMENTS")
    expected = receive()
    pid = expected.get("pid")
    require(isinstance(pid, int) and pid > 1 and expected.get("uid") == os.getuid(), "IDENTITY_INPUT")
    fd = os.pidfd_open(pid, 0)
    stopped = False
    exited = False
    def interrupted(signum, frame):
        raise RuntimeError("GUARD_INTERRUPTED")
    for name in ("SIGTERM", "SIGHUP", "SIGINT"):
        signal.signal(getattr(signal, name), interrupted)
    try:
        def verify():
            current = process_identity(pid)
            require(current["uid"] == expected["uid"] and current["startToken"] == expected["startToken"] and current["argv"] == expected["argv"], "PROCESS_IDENTITY_CHANGED")
            path = current["argv"][1]
            info = os.lstat(path)
            require(stat.S_ISREG(info.st_mode) and info.st_uid == expected["uid"] and info.st_size <= 131072, "SCRIPT_FILE")
            content = open(path, "rb").read()
            digest = hashlib.sha1(b"blob " + str(len(content)).encode() + b"\0" + content).hexdigest()
            require(digest == expected["scriptBlob"], "SCRIPT_BLOB_CHANGED")
            return current
        require(verify()["state"] in ["R", "S"], "PROCESS_NOT_IDLE")
        emit({"status": "PIDFD_BOUND", "pid": pid, "startToken": expected["startToken"]})
        require(receive().get("command") == "STOP", "STOP_REQUIRED")
        require(verify()["state"] in ["R", "S"], "PROCESS_NOT_IDLE")
        stopped = True
        signal.pidfd_send_signal(fd, signal.SIGSTOP, None, 0)
        until = time.monotonic() + 5
        while time.monotonic() < until:
            if verify()["state"] == "T":
                break
            time.sleep(0.01)
        require(verify()["state"] == "T", "STOP_UNCONFIRMED")
        emit({"status": "EXACT_ORIGINAL_STOPPED", "pid": pid})
        command = receive(30).get("command")
        if command == "ABORT":
            signal.pidfd_send_signal(fd, signal.SIGCONT, None, 0)
            stopped = False
            emit({"status": "EXACT_ORIGINAL_RESUMED_NO_HANDOFF"})
            return
        require(command == "TERMINATE", "TERMINATE_REQUIRED")
        require(verify()["state"] == "T", "STOP_IDENTITY_CHANGED")
        signal.pidfd_send_signal(fd, signal.SIGTERM, None, 0)
        signal.pidfd_send_signal(fd, signal.SIGCONT, None, 0)
        stopped = False
        poller = select.poll()
        poller.register(fd, select.POLLIN)
        require(bool(poller.poll(15000)), "EXACT_EXIT_UNCONFIRMED")
        exited = True
        emit({"status": "EXACT_ORIGINAL_EXIT_VERIFIED", "pid": pid, "startToken": expected["startToken"]})
    finally:
        for name in ("SIGTERM", "SIGHUP", "SIGINT"):
            signal.signal(getattr(signal, name), signal.SIG_IGN)
        if stopped and not exited:
            try:
                signal.pidfd_send_signal(fd, signal.SIGCONT, None, 0)
            except ProcessLookupError:
                pass
        os.close(fd)


if __name__ == "__main__":
    try:
        run()
    except BaseException as error:
        reason = str(error) if isinstance(error, RuntimeError) and str(error).replace("_", "").isalnum() else "UNAVAILABLE"
        emit({"status": "PIDFD_GUARD_HOLD", "reason": reason})
        sys.exit(2)
