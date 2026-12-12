import socket
import time
from ..validators import is_safe_probe_target

try:
    from icmplib import ping as icmp_ping
except ImportError:  # pragma: no cover
    icmp_ping = None  # type: ignore[assignment]


def probe_host_reachability(
    target: str,
    timeout_sec: float = 1.5,
    allow_private: bool = True,
) -> dict:
    """
    Safely check target reachability without invoking shell commands.
    Uses icmplib when CAP_NET_RAW is permitted and falls back to non-blocking TCP probes.
    """
    if not is_safe_probe_target(target, allow_private=allow_private):
        return {
            "target": target,
            "reachable": False,
            "latencyMs": 0.0,
            "packetLossPct": 100.0,
            "method": "rejected",
            "error": "Target blocked by probe safety policy.",
        }

    # Try ICMP echo first (unprivileged or CAP_NET_RAW depending on host kernel)
    if icmp_ping is not None:
        try:
            host = icmp_ping(target, count=2, interval=0.2, timeout=timeout_sec, privileged=False)
            return {
                "target": target,
                "reachable": bool(host.is_alive),
                "latencyMs": round(float(host.avg_rtt), 2) if host.is_alive else 0.0,
                "packetLossPct": round(float(host.packet_loss) * 100, 2),
                "method": "icmp",
                "error": None,
            }
        except Exception:
            # Unprivileged ICMP sockets may be restricted inside containers; fall back to TCP probe
            pass

    # Safe TCP socket reachability check (ports 443 / 80 / 22)
    for port in (443, 80, 22):
        start = time.monotonic()
        try:
            with socket.create_connection((target, port), timeout=timeout_sec):
                elapsed_ms = (time.monotonic() - start) * 1000.0
                return {
                    "target": target,
                    "reachable": True,
                    "latencyMs": round(elapsed_ms, 2),
                    "packetLossPct": 0.0,
                    "method": f"tcp:{port}",
                    "error": None,
                }
        except (TimeoutError, OSError):
            continue

    return {
        "target": target,
        "reachable": False,
        "latencyMs": 0.0,
        "packetLossPct": 100.0,
        "method": "tcp-timeout",
        "error": "Host unreachable on ICMP and standard management ports.",
    }
